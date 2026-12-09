import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { accountSecret } from "@/lib/auth/current";
import { accountSessionCookie, readSession, renewSession, sessionCookieOptions } from "@/lib/auth/session";
import { getPrisma } from "@/lib/prisma";
import { InvalidQuickReplyError } from "./maquette-engine.mts";
import { projectService, type ProjectActor } from "./project-service.mts";
import { EngineUnavailableError } from "./engine.mts";
import { guestCookieName, guestSecret, guestSessionLifetime } from "./guest-session.mts";
import { workspaceService } from "./workspace-service.mts";

export { guestSessionDays } from "./guest-session.mts";

export const uuid = z.uuid();
export const submitBody = z.object({
  idempotencyKey: z.string().trim().min(1).max(128),
  expectedProjectVersion: z.int().min(0).max(2_147_483_647),
  content: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("text"), text: z.string().trim().min(1).max(4000) }),
    z.object({ kind: z.literal("quick_reply"), actionId: z.string().min(1).max(512) }),
  ]),
}).strict();

export const submitStatus = {
  processed: 200, not_found: 404, expired: 410, version_conflict: 409, idempotency_conflict: 409,
  consent_required: 428,
  engine_unavailable: 503,
} as const;

export function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export function getSecret(request: NextRequest) {
  return guestSecret(request.cookies);
}

// The account cookie takes precedence over the guest cookie when its session is still valid.
export async function resolveActor(request: NextRequest): Promise<
  { actor: ProjectActor | null; role?: "entrepreneur" | "developer" }
> {
  const account = accountSecret(request.cookies);
  if (account) {
    const session = await readSession(getPrisma(), account, new Date());
    if (session) return { actor: { kind: "user", userId: session.userId }, role: session.user.role };
  }
  const secret = getSecret(request);
  return { actor: secret ? { kind: "guest", secret } : null };
}

// Sliding expiration: at most one database write per hour, from responses that can refresh the cookie.
async function renewAccount(request: NextRequest, response: NextResponse, actor: ProjectActor | null) {
  if (actor?.kind === "guest" && response.ok) {
    const session = await getPrisma().anonymousSession.findUnique({
      where: { secretHash: createHash("sha256").update(actor.secret).digest("hex") },
      select: { expiresAt: true },
    });
    if (session) response.cookies.set(guestCookieName, actor.secret, {
      httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", expires: session.expiresAt,
    });
    return response;
  }
  const secret = accountSecret(request.cookies);
  if (actor?.kind !== "user" || !secret) return response;
  const expiresAt = await renewSession(getPrisma(), secret, new Date());
  if (expiresAt) response.cookies.set(accountSessionCookie, secret, sessionCookieOptions(expiresAt));
  return response;
}

export async function workspaceAction(request: NextRequest, id: string, operation: "edit" | "rename" | "undo" | "resume") {
  if (!allowsWrite(request)) return json({ status: "forbidden" }, 403);
  if (!uuid.safeParse(id).success) return json({ status: "not_found" }, 404);
  let input: unknown;
  if (operation !== "resume") {
    try { input = await request.json(); } catch (error) {
      if (error instanceof SyntaxError) return json({ status: "invalid_input" }, 400);
      return reportFailure(`parse_${operation}`, error);
    }
  }
  try {
    const { actor } = await resolveActor(request);
    if (!actor) return json({ status: "not_found" }, 404);
    const service = workspaceService(getPrisma());
    const result = operation === "edit" ? await service.editField(actor, id, input)
      : operation === "rename" ? await service.rename(actor, id, input)
      : operation === "undo" ? await service.undoLastTurn(actor, id, input)
      : await service.welcomeBack(actor, id);
    const status = result.status === "not_found" ? 404 : result.status === "expired" ? 410
      : result.status === "invalid_input" ? 400 : ["version_conflict", "nothing_to_undo"].includes(result.status) ? 409 : 200;
    return renewAccount(request, json(result, status), actor);
  } catch (error) {
    return reportFailure(operation, error);
  }
}

export function allowsWrite(request: NextRequest) {
  const origin = request.headers.get("origin");
  // Next normalizes loopback hostnames in nextUrl, unlike the browser's Origin.
  const host = request.headers.get("host")?.toLowerCase();
  return request.headers.get("sec-fetch-site") !== "cross-site" &&
    (origin === null || (host !== undefined && origin === `${request.nextUrl.protocol}//${host}`));
}

export function reportFailure(operation: string, error: unknown) {
  console.error("Conversation API failed", {
    operation,
    errorType: error instanceof Error ? error.name : typeof error,
  });
  return json({ status: "internal_error" }, 500);
}

export async function createProject(request: NextRequest) {
  if (!allowsWrite(request)) return json({ status: "forbidden" }, 403);
  try {
    const { actor, role } = await resolveActor(request);
    if (role === "developer") return json({ status: "not_available" }, 403);
    const { issuedSecret, expiresAt, ...project } = await projectService(getPrisma())
      .create(actor, new Date(Date.now() + guestSessionLifetime));
    const response = json(project, 201);
    await renewAccount(request, response, actor);
    if (issuedSecret && expiresAt) {
      response.cookies.set(guestCookieName, issuedSecret, {
        httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", expires: expiresAt,
      });
    }
    return response;
  } catch (error) {
    if (error instanceof EngineUnavailableError) {
      console.error("Conversation engine configuration failed", { errorType: error.code });
      return json({ status: "engine_unavailable" }, 503);
    }
    return reportFailure("create", error);
  }
}

export async function readConversation(request: NextRequest, id: string) {
  if (!uuid.safeParse(id).success) return json({ status: "not_found" }, 404);
  try {
    const { actor } = await resolveActor(request);
    if (!actor) return json({ status: "not_found" }, 404);
    const result = await projectService(getPrisma()).read(actor, id);
    return renewAccount(request, json(result, result.status === "resumed" ? 200 : result.status === "expired" ? 410 : 404), actor);
  } catch (error) {
    return reportFailure("read", error);
  }
}

export async function submitMessage(request: NextRequest, id: string) {
  if (!allowsWrite(request)) return json({ status: "forbidden" }, 403);
  if (!uuid.safeParse(id).success) return json({ status: "not_found" }, 404);
  let body: unknown;
  try {
    body = await request.json();
  } catch (error) {
    if (error instanceof SyntaxError) return json({ status: "invalid_input" }, 400);
    return reportFailure("parse_message", error);
  }
  const input = submitBody.safeParse(body);
  if (!input.success) return json({ status: "invalid_input" }, 400);
  try {
    const { actor } = await resolveActor(request);
    if (!actor) return json({ status: "not_found" }, 404);
    const result = await projectService(getPrisma()).submit(actor, id, input.data);
    return renewAccount(request, json(result, submitStatus[result.status]), actor);
  } catch (error) {
    if (error instanceof InvalidQuickReplyError) return json({ status: "invalid_action" }, 400);
    return reportFailure("submit", error);
  }
}
