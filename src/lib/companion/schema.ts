import { z } from "zod";

export const universalKey = z.enum([
  "activite", "probleme", "utilisateurs", "objectif", "actuel", "perimetre",
  "contraintes", "reussite", "exclusions", "hypotheses",
]);
export const blockType = z.enum([
  "application", "automation", "ai", "site", "integration", "business_tool", "other",
]);
const field = z.discriminatedUnion("scope", [
  z.object({ scope: z.literal("universal"), key: universalKey }).strict(),
  z.object({
    scope: z.literal("specialized"), block: z.string().min(1).max(128),
    key: z.string().regex(/^[a-z][a-z0-9_]{0,39}$/),
  }).strict(),
]);
const value = z.string().trim().min(1).max(500);
export const operationSchema = z.discriminatedUnion("op", [
  z.object({
    op: z.literal("set_fact"), field, value,
    status: z.enum(["confirmed", "inferred", "to_confirm"]),
    complementsFactId: z.string().optional(),
  }).strict(),
  z.object({ op: z.literal("retire_fact"), factId: z.string() }).strict(),
  z.object({ op: z.literal("flag_conflict"), factId: z.string(), value, field: field.optional() }).strict(),
  z.object({ op: z.literal("mark_unknown"), field }).strict(),
  z.object({
    op: z.literal("create_block"), ref: z.string().min(1).max(128),
    type: blockType, title: z.string().trim().min(1).max(120),
  }).strict(),
  z.object({
    op: z.literal("rename_block"), blockId: z.string(), title: z.string().trim().min(1).max(120),
  }).strict(),
  z.object({ op: z.literal("remove_block"), blockId: z.string() }).strict(),
]);
export const outputSchema = z.object({
  reply: z.string().trim().min(1),
  intent: z.enum(["ask", "ideas", "recap", "answer", "stop"]),
  operations: z.array(operationSchema).max(40),
  quickReplies: z.array(z.string().trim().min(1).max(120)).max(3),
  ideas: z.array(z.object({
    title: z.string().min(1).max(120), kind: z.string().min(1).max(80),
    why: value, limit: value,
  }).strict()).length(3).optional(),
}).strict();
export type Operation = z.infer<typeof operationSchema>;
export type CompanionOutput = z.infer<typeof outputSchema>;

export const memorySchema = z.object({
  asked: z.record(z.string(), z.number()),
  unknownTries: z.record(z.string(), z.number()),
  ideasOffered: z.boolean(),
  recapOffered: z.boolean(),
  pending: universalKey.nullable(),
  summaryValidated: z.boolean(),
  awaiting: z.array(z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("confirmation"), factId: z.string() }),
    z.object({ kind: z.literal("conflict"), factId: z.string(), previousFactId: z.string().optional() }),
  ])),
});
export const llmDialogueSchema = z.object({
  engine: z.literal("llm"),
  promptVersion: z.string(),
  turns: z.int().nonnegative(),
  memory: memorySchema,
  quickActions: z.array(z.object({ id: z.string(), label: z.string() })),
});
export type LlmDialogue = z.infer<typeof llmDialogueSchema>;
