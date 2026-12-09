import { createHash, randomUUID } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import type { EngineCall } from "../conversation/engine.mts";

export type TurnUsage = {
  context?: {
    projectId: string;
    channel: "web" | "whatsapp";
    engine: "rules" | "llm";
    userId: string | null;
    guestId: string | null;
  };
  calls: EngineCall[];
};

// Short, non-reversible label grouping a guest's turns without exposing the session identifier.
export function guestIdOf(anonymousSessionId: string) {
  return createHash("sha256").update(`guest:${anonymousSessionId}`).digest("hex").slice(0, 8);
}

export function usageRows({ context, calls }: TurnUsage, turnStatus: string, turnId: string = randomUUID(), now = new Date()) {
  if (!context) return [];
  const { engine, ...owner } = context;
  const base = { ...owner, turnId, engine, turnStatus, createdAt: now };
  if (!calls.length) {
    return [{ ...base, model: null, promptVersion: null, inputTokens: 0, outputTokens: 0, latencyMs: 0, callStatus: "none" }];
  }
  return calls.map((call) => ({ ...base, ...call }));
}

// Written outside the turn transaction so failed turns keep their consumed tokens; never breaks the turn.
export async function recordTurnUsage(db: PrismaClient, usage: TurnUsage, turnStatus: string) {
  const data = usageRows(usage, turnStatus);
  if (!data.length) return;
  try {
    await db.llmCall.createMany({ data });
  } catch (error) {
    console.error("LLM usage logging failed", { errorType: error instanceof Error ? error.name : typeof error });
  }
}
