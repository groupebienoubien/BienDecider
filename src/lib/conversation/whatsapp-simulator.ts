import type { NextRequest } from "next/server";
import { z } from "zod";
import { channelHashKey, channelLinkService, hashChannelIdentity } from "@/lib/auth/channel-link";
import { getPrisma } from "@/lib/prisma";
import { InvalidQuickReplyError } from "./maquette-engine.mts";
import { projectService, type ProjectActor } from "./project-service.mts";
import { toShortReply } from "./short-output.mts";
import { allowsWrite, getSecret, json, reportFailure, submitBody, submitStatus, uuid } from "./web-api";

const notice = "Simulation : aucun message WhatsApp réel n'est envoyé ni reçu.";
export const WHATSAPP_SESSION_CONSENT = {
  textVersion: "whatsapp-session-v1",
  text: "J’accepte que les messages saisis dans cette session de simulation WhatsApp soient associés aux projets de cette session BienDecider. Cette simulation locale n’envoie ni ne reçoit de vrai message WhatsApp. Le numéro fictif n’est pas stocké en clair et ne donne aucun accès aux projets.",
} as const;
const simulatedBody = z.object({
  conversationId: uuid.optional(),
  idempotencyKey: submitBody.shape.idempotencyKey,
  expectedProjectVersion: submitBody.shape.expectedProjectVersion.optional(),
  content: submitBody.shape.content,
  // Fictitious E.164 number typed in the test tool; only its keyed hash is stored.
  from: z.string().regex(/^\+[1-9][0-9]{6,14}$/),
}).strict();
const consentBody = z.object({
  conversationId: uuid,
  from: z.string().regex(/^\+[1-9][0-9]{6,14}$/),
  textVersion: z.string().min(1).max(64),
  decision: z.enum(["granted", "refused", "revoked"]),
}).strict();
const linkBody = z.object({
  from: z.string().regex(/^\+[1-9][0-9]{6,14}$/),
  text: z.string().trim().min(1).max(64),
}).strict();

export function simulatorEnabled(env: NodeJS.ProcessEnv = process.env) {
  return env.WHATSAPP_SIMULATOR_ENABLED === "1" && env.VERCEL_ENV !== "production";
}

export async function submitSimulatedWhatsApp(request: NextRequest) {
  const key = channelHashKey();
  if (!simulatorEnabled() || !key) return json({ status: "not_found" }, 404);
  if (!allowsWrite(request)) return json({ status: "forbidden", simulated: true }, 403);
  let body: unknown;
  try {
    body = await request.json();
  } catch (error) {
    if (error instanceof SyntaxError) return json({ status: "invalid_input", simulated: true, notice }, 400);
    return reportFailure("parse_simulated_whatsapp", error);
  }
  const input = simulatedBody.safeParse(body);
  if (!input.success) return json({ status: "invalid_input", simulated: true, notice }, 400);
  const { conversationId, from, ...submission } = input.data;
  try {
    const externalIdHash = hashChannelIdentity(from, key);
    const db = getPrisma();
    const linked = await channelLinkService(db).linkedUser(externalIdHash);
    let actor: ProjectActor;
    if (linked?.status === "linked") {
      if (!linked.userId) return json({ status: "not_found", simulated: true, notice }, 404);
      actor = { kind: "user", userId: linked.userId };
    } else {
      if (linked?.status === "revoked") return json({ status: "not_found", simulated: true, notice }, 404);
      const secret = getSecret(request);
      if (!secret || !conversationId || submission.expectedProjectVersion === undefined) {
        return json({ status: "not_found", simulated: true, notice }, 404);
      }
      actor = { kind: "guest", secret };
    }

    const service = projectService(db);
    const target = conversationId
      ? { conversationId }
      : await service.latestFor(actor).then((project) => project && ({ conversationId: project.conversationId }));
    if (!target) return json({ status: "not_found", simulated: true, notice }, 404);
    const snapshot = await service.read(actor, target.conversationId);
    if (snapshot.status !== "resumed") {
      return json({ status: snapshot.status, simulated: true, notice }, snapshot.status === "expired" ? 410 : 404);
    }
    const prior = submission.expectedProjectVersion === undefined ? await db.conversationMessage.findUnique({
      where: { conversationId_channel_idempotencyKey: {
        conversationId: target.conversationId, channel: "whatsapp", idempotencyKey: submission.idempotencyKey,
      } },
      select: { coreResult: true },
    }) : null;
    const priorRequest = prior
      ? z.object({ requestProjectVersion: z.int().nonnegative() }).parse(prior.coreResult)
      : null;
    const result = await service.submit(actor, target.conversationId, {
      ...submission,
      expectedProjectVersion: submission.expectedProjectVersion ?? priorRequest?.requestProjectVersion ?? snapshot.projectVersion,
    }, { channel: "whatsapp", externalIdHash });
    const reply = result.status === "processed" ? toShortReply({
      text: result.response.text, quickActions: result.quickActions,
    }) : undefined;
    return json({
      simulated: true, channel: "whatsapp", notice, status: result.status,
      ...(result.status === "processed" ? { projectVersion: result.projectVersion, reply } : {}),
      ...(result.status === "version_conflict" ? { currentProjectVersion: result.currentProjectVersion } : {}),
      ...(result.status === "consent_required" ? { consent: WHATSAPP_SESSION_CONSENT } : {}),
      ...(result.status === "engine_unavailable" ? {
        reply: toShortReply({
          text: result.reason === "turn_limit"
            ? "Cette conversation a atteint la limite de 80 tours du compagnon. Vous pouvez relire votre fiche sur le Web."
            : "Le compagnon n'a pas pu répondre. Votre message est conservé, vous pouvez le renvoyer.",
          quickActions: [],
        }),
      } : {}),
    }, submitStatus[result.status]);
  } catch (error) {
    if (error instanceof InvalidQuickReplyError) return json({ status: "invalid_action", simulated: true, notice }, 400);
    return reportFailure("submit_simulated_whatsapp", error);
  }
}

export async function recordSimulatedWhatsAppConsent(request: NextRequest) {
  const key = channelHashKey();
  if (!simulatorEnabled() || !key) return json({ status: "not_found" }, 404);
  if (!allowsWrite(request)) return json({ status: "forbidden", simulated: true }, 403);
  const secret = getSecret(request);
  if (!secret) return json({ status: "not_found", simulated: true, notice }, 404);
  let body: unknown;
  try {
    body = await request.json();
  } catch (error) {
    if (error instanceof SyntaxError) return json({ status: "invalid_input", simulated: true, notice }, 400);
    return reportFailure("parse_simulated_whatsapp_consent", error);
  }
  const input = consentBody.safeParse(body);
  if (!input.success) return json({ status: "invalid_input", simulated: true, notice }, 400);
  if (input.data.textVersion !== WHATSAPP_SESSION_CONSENT.textVersion) {
    return json({
      status: "stale_consent_text", simulated: true, notice, consent: WHATSAPP_SESSION_CONSENT,
    }, 409);
  }
  try {
    const result = await projectService(getPrisma()).recordWhatsAppConsent(
      secret,
      input.data.conversationId,
      hashChannelIdentity(input.data.from, key),
      input.data.decision,
    );
    if (result.status !== "recorded") {
      return json(
        { simulated: true, notice, status: result.status },
        result.status === "expired" ? 410 : 404,
      );
    }
    return json({
      simulated: true, notice, status: result.status,
      decision: result.decision, textVersion: result.textVersion, recordedAt: result.recordedAt,
      consent: WHATSAPP_SESSION_CONSENT,
    });
  } catch (error) {
    return reportFailure("record_simulated_whatsapp_consent", error);
  }
}

export async function linkSimulatedWhatsApp(request: NextRequest) {
  const key = channelHashKey();
  if (!simulatorEnabled() || !key) return json({ status: "not_found" }, 404);
  if (!allowsWrite(request)) return json({ status: "forbidden", simulated: true }, 403);
  let body: unknown;
  try {
    body = await request.json();
  } catch (error) {
    if (error instanceof SyntaxError) return json({ status: "invalid_input", simulated: true, notice }, 400);
    return reportFailure("parse_simulated_whatsapp_link", error);
  }
  const input = linkBody.safeParse(body);
  if (!input.success) return json({ status: "invalid_input", simulated: true, notice }, 400);
  const command = /^LIER\s+(\d{6})$/i.exec(input.data.text);
  if (!command) return json({ status: "invalid_command", simulated: true, notice }, 400);

  try {
    const result = await channelLinkService(getPrisma()).confirmCode(
      hashChannelIdentity(input.data.from, key), command[1],
    );
    const statusCode = {
      linked: 200, invalid_code: 400, blocked: 429, already_linked: 409, unavailable: 404,
    }[result.status];
    return json({ ...result, simulated: true, notice }, statusCode);
  } catch (error) {
    return reportFailure("link_simulated_whatsapp", error);
  }
}
