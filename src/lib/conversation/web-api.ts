import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma } from "@/lib/prisma";
import { InvalidQuickReplyError } from "./maquette-engine.mts";
import { projectService } from "./project-service.mts";

const cookieName = "bienaider_guest";
const sessionLifetime = 7 * 24 * 60 * 60 * 1000;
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
} as const;

export function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export function getSecret(request: NextRequest) {
  const value = request.cookies.get(cookieName)?.value;
  return value && /^[A-Za-z0-9_-]{43}$/.test(value) ? value : undefined;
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
    const { issuedSecret, expiresAt, ...project } = await projectService(getPrisma())
      .create(getSecret(request), new Date(Date.now() + sessionLifetime));
    const response = json(project, 201);
    if (issuedSecret) {
      response.cookies.set(cookieName, issuedSecret, {
        httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", expires: expiresAt,
      });
    }
    return response;
  } catch (error) {
    return reportFailure("create", error);
  }
}

export async function readConversation(request: NextRequest, id: string) {
  const secret = getSecret(request);
  if (!secret || !uuid.safeParse(id).success) return json({ status: "not_found" }, 404);
  try {
    const result = await projectService(getPrisma()).read(secret, id);
    return json(result, result.status === "resumed" ? 200 : result.status === "expired" ? 410 : 404);
  } catch (error) {
    return reportFailure("read", error);
  }
}

export async function submitMessage(request: NextRequest, id: string) {
  if (!allowsWrite(request)) return json({ status: "forbidden" }, 403);
  const secret = getSecret(request);
  if (!secret || !uuid.safeParse(id).success) return json({ status: "not_found" }, 404);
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
    const result = await projectService(getPrisma()).submit(secret, id, input.data);
    return json(result, submitStatus[result.status]);
  } catch (error) {
    if (error instanceof InvalidQuickReplyError) return json({ status: "invalid_action" }, 400);
    return reportFailure("submit", error);
  }
}
