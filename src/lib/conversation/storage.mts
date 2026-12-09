import { z } from "zod";
import type { ProjectFact, UniversalFieldKey } from "./contracts.ts";
import {
  createConversationState,
  type ConversationState,
  type DialogueFactStatus,
  type DialogueMessage,
} from "./maquette-engine.mts";

const universalKey = z.enum([
  "activite", "probleme", "utilisateurs", "objectif", "actuel", "perimetre",
  "contraintes", "reussite", "exclusions", "hypotheses",
] satisfies UniversalFieldKey[]);
const action = z.object({ id: z.string(), label: z.string() });
const display = z.object({
  notes: z.array(z.object({
    label: z.string(),
    value: z.string(),
    status: z.enum(["confirmed", "inferred", "to_confirm"]),
  })),
  card: z.discriminatedUnion("type", [
    z.object({
      type: z.literal("ideas"), lead: z.string(), intro: z.string(), ask: z.string(),
      items: z.array(z.object({
        n: z.number(), title: z.string(), kind: z.string(), why: z.string(), limit: z.string(),
      })),
    }),
    z.object({
      type: z.literal("recap"), lead: z.string(), intro: z.string(), ask: z.string(),
      rows: z.array(z.object({ label: z.string(), values: z.array(z.string()), section: z.string().optional() })),
    }),
  ]).nullable(),
});
const fact = z.object({
  id: z.string(),
  field: z.discriminatedUnion("scope", [
    z.object({ scope: z.literal("universal"), key: universalKey }),
    z.object({ scope: z.literal("specialized"), blockId: z.string(), key: z.string() }),
  ]),
  value: z.json(),
  status: z.enum(["confirmed", "inferred", "to_confirm", "unknown", "conflicted"]),
  source: z.union([
    z.object({ kind: z.enum(["user", "ai"]), messageId: z.string() }),
    z.object({ kind: z.literal("sheet") }),
  ]),
});

export const recordedResult = z.object({
  status: z.literal("processed"),
  // `display` is absent from turns recorded before it existed; those render as plain text.
  response: z.object({ messageId: z.string(), text: z.string(), display: display.optional() }),
  changes: z.array(z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("add_fact"), fact }),
    z.object({ kind: z.literal("replace_fact"), previousFactId: z.string(), fact }),
    z.object({ kind: z.literal("remove_fact"), factId: z.string() }),
  ])),
  projectVersion: z.int().nonnegative(),
  maturity: z.enum(["exploration", "need_clarified", "ready_to_share"]),
  quickActions: z.array(action),
  consentEvents: z.array(z.object({
    type: z.literal("whatsapp_session"),
    subject: z.discriminatedUnion("kind", [
      z.object({ kind: z.literal("anonymous_session"), anonymousSessionId: z.string() }),
      z.object({ kind: z.literal("channel_identity"), channelIdentityId: z.string() }),
    ]),
    textVersion: z.string(),
    decision: z.enum(["granted", "refused", "revoked"]),
    recordedAt: z.string(),
  })),
  summaryValidated: z.boolean(),
  blockChanges: z.array(z.discriminatedUnion("kind", [
    z.object({
      kind: z.literal("create_block"),
      block: z.object({
        id: z.string(), type: z.enum(["application", "automation", "ai", "site", "integration", "business_tool", "other"]).nullable(),
        title: z.string(), active: z.boolean(), position: z.int(), schemaVersion: z.int(),
      }),
    }),
    z.object({ kind: z.literal("rename_block"), blockId: z.string(), title: z.string(), previousTitle: z.string() }),
    z.object({ kind: z.literal("remove_block"), blockId: z.string() }),
  ])).optional(),
  engineMetrics: z.object({
    promptVersion: z.string(), model: z.string(), inputTokens: z.number(), outputTokens: z.number(), latencyMs: z.number(),
  }).optional(),
});

const dialogueMetadata = z.object({
  fieldIds: z.array(z.string()),
  unknown: z.record(z.string(), z.boolean()),
  path: z.string(),
  sector: z.string(),
  topic: z.string(),
  awaiting: z.json(),
  pending: z.string().nullable(),
  asked: z.record(z.string(), z.number()),
  lastField: z.string(),
  ideasOffered: z.boolean(),
  choiceOffered: z.boolean(),
  unknownTries: z.record(z.string(), z.number()),
  approach: z.string(),
  recapAt: z.string().nullable(),
  quick: z.array(z.object({
    label: z.string(),
    send: z.string().optional(),
    go: z.string().optional(),
    action: z.string().optional(),
  })),
  changedAt: z.string().nullable(),
});

export function encodeDialogue(state: ConversationState) {
  const fieldIds = Object.values(state.facts).flatMap((items) => items.map(({ id }) => id));
  return dialogueMetadata.parse({ ...state, fieldIds });
}

const legacyStatus = {
  confirmed: "confirmé",
  inferred: "déduit",
  to_confirm: "à confirmer",
} satisfies Partial<Record<ProjectFact["status"], DialogueFactStatus>>;

export function restoreDialogue(
  data: unknown,
  messages: readonly DialogueMessage[],
  fields: readonly {
    id: string;
    key: string;
    blockId: string | null;
    status: ProjectFact["status"];
    value: unknown;
    sourceMessageId: string | null;
    createdAt: Date;
  }[],
): ConversationState {
  if (data === null && !messages.length && !fields.length) return createConversationState();

  const { fieldIds, ...metadata } = dialogueMetadata.parse(data);
  const facts = { ...createConversationState().facts };
  const rows = new Map(fields.map((row) => [row.id, row]));
  for (const id of [...fieldIds, ...fields.filter((row) => !fieldIds.includes(row.id)).map((row) => row.id)]) {
    const row = rows.get(id);
    if (!row || row.blockId !== null || row.status === "unknown" || row.status === "conflicted") continue;
    if (typeof row.value !== "string") throw new Error("Incomplete stored dialogue facts.");
    const key = universalKey.parse(row.key);
    facts[key] = [...facts[key], {
      id,
      value: row.value,
      status: legacyStatus[row.status],
      source: row.sourceMessageId,
      at: row.createdAt.toISOString(),
    }];
    rows.delete(id);
  }
  return { ...metadata, facts, conversation: messages };
}
