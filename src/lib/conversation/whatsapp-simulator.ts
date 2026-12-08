import { createHmac } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { getPrisma } from "@/lib/prisma";
import { InvalidQuickReplyError } from "./maquette-engine.mts";
import { projectService } from "./project-service.mts";
import { toShortReply } from "./short-output.mts";
import { allowsWrite, getSecret, json, reportFailure, submitBody, submitStatus, uuid } from "./web-api";

const notice = "Simulation : aucun message WhatsApp réel n'est envoyé ni reçu.";
const simulatedBody = submitBody.extend({
  conversationId: uuid,
  // Fictitious E.164 number typed in the test tool; only its keyed hash is stored.
  from: z.string().regex(/^\+[1-9][0-9]{6,14}$/),
});

function hashKey() {
  const key = process.env.CHANNEL_IDENTITY_HASH_KEY;
  return key && key.length >= 32 ? key : undefined;
}

export function simulatorEnabled(env: NodeJS.ProcessEnv = process.env) {
  return env.WHATSAPP_SIMULATOR_ENABLED === "1" && env.VERCEL_ENV !== "production";
}

export async function submitSimulatedWhatsApp(request: NextRequest) {
  const key = hashKey();
  if (!simulatorEnabled() || !key) return json({ status: "not_found" }, 404);
  if (!allowsWrite(request)) return json({ status: "forbidden", simulated: true }, 403);
  const secret = getSecret(request);
  if (!secret) return json({ status: "not_found", simulated: true, notice }, 404);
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
    const result = await projectService(getPrisma()).submit(secret, conversationId, submission, {
      channel: "whatsapp",
      externalIdHash: createHmac("sha256", key).update(from).digest("hex"),
    });
    const reply = result.status === "processed" ? toShortReply({
      text: result.response.text, quickActions: result.quickActions,
    }) : undefined;
    return json({
      simulated: true, channel: "whatsapp", notice, status: result.status,
      ...(result.status === "processed" ? { projectVersion: result.projectVersion, reply } : {}),
      ...(result.status === "version_conflict" ? { currentProjectVersion: result.currentProjectVersion } : {}),
    }, submitStatus[result.status]);
  } catch (error) {
    if (error instanceof InvalidQuickReplyError) return json({ status: "invalid_action", simulated: true, notice }, 400);
    return reportFailure("submit_simulated_whatsapp", error);
  }
}
