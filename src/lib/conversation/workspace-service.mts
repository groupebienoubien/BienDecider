import { randomUUID } from "node:crypto";
import { Prisma, type PrismaClient } from "@prisma/client";
import { z } from "zod";
import type { ProjectFieldRef } from "./contracts.ts";
import { canonicalStoredFacts, conversationEngine } from "./engine.mts";
import { getMaturity, resumeConversation } from "./maquette-engine.mts";
import { accessConversation, readFacts, readMessages, type ProjectActor } from "./project-service.mts";
import { encodeDialogue, recordedResult, restoreDialogue } from "./storage.mts";
import { projectMaturity } from "../companion/apply.ts";
import { llmDialogueSchema } from "../companion/schema.ts";
import { universalLabels } from "./web-presentation.mts";

const undoSchema = z.object({
  turnNumber: z.int(),
  projectVersionBefore: z.int(),
  projectVersionAfter: z.int(),
  maturityBefore: z.enum(["exploration", "need_clarified", "ready_to_share"]),
  summaryValidatedBefore: z.boolean(),
  dialogueBefore: z.json(),
  lastChannelBefore: z.enum(["web", "whatsapp"]).nullable(),
});

export const fieldRefSchema = z.discriminatedUnion("scope", [
  z.object({ scope: z.literal("universal"), key: z.enum(Object.keys(universalLabels) as [keyof typeof universalLabels, ...(keyof typeof universalLabels)[]]) }).strict(),
  z.object({ scope: z.literal("specialized"), blockId: z.uuid(), key: z.string().trim().min(1).max(80) }).strict(),
]);
export const editSchema = z.object({
  field: fieldRefSchema,
  lines: z.array(z.string().trim().max(500)).max(20).transform((lines) => [...new Set(lines.filter(Boolean))]),
  expectedProjectVersion: z.int().nonnegative(),
}).strict();
export const renameSchema = z.object({
  title: z.string().transform((value) => value.trim().replace(/\s+/g, " ")).pipe(z.string().max(90)).nullable(),
  blockId: z.uuid().optional(),
  expectedProjectVersion: z.int().nonnegative(),
}).strict();
export const versionSchema = z.object({ expectedProjectVersion: z.int().nonnegative() }).strict();

function remapIds(value: Prisma.JsonValue, ids: Map<string, string>): Prisma.InputJsonValue | null {
  if (typeof value === "string") return ids.get(value) ?? value;
  if (Array.isArray(value)) return value.map((item) => remapIds(item, ids));
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, remapIds(item ?? null, ids)]));
  }
  return value;
}

async function newVersion(tx: Prisma.TransactionClient, projectId: string, version: number, actorId: string, cause: string) {
  await tx.projectVersion.create({
    data: { projectId, number: version + 1, previousNumber: version, actorId, cause },
  });
}

async function dialogueAfterEdit(tx: Prisma.TransactionClient, conversationId: string, data: Prisma.JsonValue, field: ProjectFieldRef) {
  const row = await tx.conversation.findUniqueOrThrow({ where: { id: conversationId } });
  const fields = await readFacts(tx, row.projectId);
  if (conversationEngine(data) === "llm") {
    const dialogue = llmDialogueSchema.parse(data);
    const active = new Set(fields.map((fact) => fact.id));
    dialogue.memory.awaiting = dialogue.memory.awaiting.filter((item) => active.has(item.factId));
    dialogue.memory.pending = null;
    dialogue.quickActions = [];
    return { dialogue, maturity: projectMaturity(canonicalStoredFacts(fields), dialogue.memory.summaryValidated) };
  }
  const state = restoreDialogue(data, [], fields);
  const unknown = { ...state.unknown };
  if (field.scope === "universal") delete unknown[field.key];
  const awaitingEdited = field.scope === "universal" && state.awaiting !== null &&
    typeof state.awaiting === "object" && !Array.isArray(state.awaiting) &&
    (("key" in state.awaiting && state.awaiting.key === field.key) ||
      ("valueKey" in state.awaiting && state.awaiting.valueKey === field.key));
  const updated = {
    ...state, unknown, awaiting: awaitingEdited ? null : state.awaiting,
    pending: field.scope === "universal" && state.pending === field.key ? null : state.pending, quick: [],
  };
  const maturity = getMaturity(updated);
  return {
    dialogue: { ...encodeDialogue(updated), engine: "rules" },
    maturity: (["exploration", "need_clarified", "ready_to_share"] as const)[maturity.level],
  };
}

export function workspaceService(db: PrismaClient) {
  return {
    async editField(actor: ProjectActor, projectId: string, input: unknown) {
      const parsed = editSchema.safeParse(input);
      if (!parsed.success) return { status: "invalid_input" } as const;
      return db.$transaction(async (tx) => {
        const conversation = await tx.conversation.findUnique({ where: { projectId }, select: { id: true } });
        if (!conversation) return { status: "not_found" } as const;
        const access = await accessConversation(tx, actor, conversation.id, true);
        if (access.status !== "authorized") return access;
        const { row, session } = access;
        const { field, lines, expectedProjectVersion } = parsed.data;
        if (row.project.version !== expectedProjectVersion) {
          return { status: "version_conflict", currentProjectVersion: row.project.version } as const;
        }
        if (field.scope === "specialized" && !await tx.projectBlock.findFirst({
          where: { projectId, id: field.blockId, active: true },
        })) return { status: "invalid_input" } as const;
        const blockId = field.scope === "specialized" ? field.blockId : null;
        const previous = await tx.projectField.findMany({
          where: { projectId, blockId, key: field.key, retiredInVersion: null },
        });
        const retained = previous.filter((fact) => typeof fact.value === "string" && lines.includes(fact.value) &&
          fact.status !== "conflicted" && fact.status !== "unknown");
        const added = lines.filter((line) => !retained.some((fact) => fact.value === line));
        const removed = previous.filter((fact) => !retained.some(({ id }) => id === fact.id));
        if (!added.length && !removed.length) return { status: "unchanged" } as const;
        const version = row.project.version + 1;
        await newVersion(tx, projectId, row.project.version, session.id, "sheet_edit");
        await tx.projectField.updateMany({
          where: { id: { in: removed.map(({ id }) => id) } }, data: { retiredInVersion: version },
        });
        await tx.projectField.createMany({
          data: added.map((value) => ({
            projectId, blockId, key: field.key, value, status: "confirmed", source: "sheet", createdInVersion: version,
          })),
        });
        const updated = await dialogueAfterEdit(tx, conversation.id, row.dialogue, field);
        await tx.conversation.update({
          where: { id: row.id }, data: { dialogue: updated.dialogue, undo: Prisma.DbNull },
        });
        await tx.project.update({
          where: { id: projectId }, data: { version, maturity: updated.maturity },
        });
        return { status: "updated", projectVersion: version } as const;
      });
    },

    async rename(actor: ProjectActor, projectId: string, input: unknown) {
      const parsed = renameSchema.safeParse(input);
      if (!parsed.success) return { status: "invalid_input" } as const;
      return db.$transaction(async (tx) => {
        const conversation = await tx.conversation.findUnique({ where: { projectId }, select: { id: true } });
        if (!conversation) return { status: "not_found" } as const;
        const access = await accessConversation(tx, actor, conversation.id, true);
        if (access.status !== "authorized") return access;
        const { row, session } = access;
        if (row.project.version !== parsed.data.expectedProjectVersion) {
          return { status: "version_conflict", currentProjectVersion: row.project.version } as const;
        }
        const title = parsed.data.title || null;
        if (parsed.data.blockId) {
          if (!title) return { status: "invalid_input" } as const;
          const block = await tx.projectBlock.findFirst({
            where: { projectId, id: parsed.data.blockId, active: true },
          });
          if (!block) return { status: "not_found" } as const;
          if (block.title === title) return { status: "unchanged" } as const;
          await newVersion(tx, projectId, row.project.version, session.id, "rename_block");
          await tx.projectBlock.update({
            where: { projectId_id: { projectId, id: block.id } }, data: { title, schemaVersion: { increment: 1 } },
          });
          await tx.project.update({ where: { id: projectId }, data: { version: { increment: 1 } } });
          await tx.conversation.update({ where: { id: row.id }, data: { undo: Prisma.DbNull } });
          return { status: "updated", projectVersion: row.project.version + 1 } as const;
        }
        if (title === row.project.title) return { status: "unchanged" } as const;
        await newVersion(tx, projectId, row.project.version, session.id, "rename");
        await tx.project.update({ where: { id: projectId }, data: { title, version: { increment: 1 } } });
        await tx.conversation.update({ where: { id: row.id }, data: { undo: Prisma.DbNull } });
        return { status: "updated", projectVersion: row.project.version + 1 } as const;
      });
    },

    async undoLastTurn(actor: ProjectActor, conversationId: string, input: unknown) {
      const parsed = versionSchema.safeParse(input);
      if (!parsed.success) return { status: "invalid_input" } as const;
      return db.$transaction(async (tx) => {
        const access = await accessConversation(tx, actor, conversationId, true);
        if (access.status !== "authorized") return access;
        const { row, session, now } = access;
        if (row.project.version !== parsed.data.expectedProjectVersion) {
          return { status: "version_conflict", currentProjectVersion: row.project.version } as const;
        }
        if (!row.undo) return { status: "nothing_to_undo" } as const;
        const undo = undoSchema.parse(row.undo);
        if (undo.projectVersionAfter !== row.project.version) return { status: "nothing_to_undo" } as const;
        const message = await tx.conversationMessage.findFirstOrThrow({
          where: { conversationId, turnNumber: undo.turnNumber, role: "user", undoneAt: null },
        });
        const version = row.project.version + 1;
        await newVersion(tx, row.projectId, row.project.version, session.id, "undo");
        const ids = new Map<string, string>();
        if (undo.projectVersionAfter !== undo.projectVersionBefore) {
          const removed = await tx.projectField.findMany({
            where: { projectId: row.projectId, retiredInVersion: undo.projectVersionAfter },
          });
          await tx.projectField.updateMany({
            where: { projectId: row.projectId, createdInVersion: undo.projectVersionAfter, retiredInVersion: null },
            data: { retiredInVersion: version },
          });
          for (const fact of removed) {
            const id = randomUUID();
            ids.set(fact.id, id);
            await tx.projectField.create({
              data: {
                id, projectId: row.projectId, blockId: fact.blockId, key: fact.key,
                value: fact.value === null ? Prisma.JsonNull : fact.value,
                status: fact.status, source: fact.source, sourceMessageId: fact.sourceMessageId, createdInVersion: version,
              },
            });
          }
          const result = recordedResult.parse(message.coreResult);
          for (const change of [...result.blockChanges ?? []].reverse()) {
            await tx.projectBlock.update({
              where: { projectId_id: { projectId: row.projectId, id: change.kind === "create_block" ? change.block.id : change.blockId } },
              data: change.kind === "rename_block"
                ? { title: change.previousTitle, schemaVersion: { increment: 1 } }
                : { active: change.kind === "remove_block", schemaVersion: { increment: 1 } },
            });
          }
        }
        await tx.conversationMessage.updateMany({
          where: { conversationId, turnNumber: undo.turnNumber }, data: { undoneAt: now },
        });
        await tx.conversation.update({
          where: { id: conversationId },
          data: { undo: Prisma.DbNull, dialogue: remapIds(undo.dialogueBefore, ids) ?? Prisma.DbNull },
        });
        await tx.project.update({
          where: { id: row.projectId },
          data: {
            version, maturity: undo.maturityBefore, summaryValidated: undo.summaryValidatedBefore,
            lastChannel: undo.lastChannelBefore,
          },
        });
        return { status: "undone", text: message.content, projectVersion: version } as const;
      });
    },

    async welcomeBack(actor: ProjectActor, conversationId: string) {
      return db.$transaction(async (tx) => {
        const access = await accessConversation(tx, actor, conversationId, false);
        if (access.status !== "authorized") return access;
        const { row } = access;
        const messages = await readMessages(tx, row.id);
        if (!messages.length) return { status: "welcome", text: null } as const;
        if (conversationEngine(row.dialogue) === "rules") {
          const state = restoreDialogue(row.dialogue, messages.map(({ id, role, content, createdAt }) => ({
            id, who: role === "user" ? "user" : "assistant", text: content, at: createdAt.toISOString(),
          })), await readFacts(tx, row.projectId));
          return { status: "welcome", text: resumeConversation(state).text } as const;
        }
        const labels = { exploration: "Exploration", need_clarified: "Besoin clarifié", ready_to_share: "Prêt à relire" };
        const facts = await readFacts(tx, row.projectId);
        const essentials = facts.filter((fact) => fact.status === "confirmed" && typeof fact.value === "string")
          .slice(0, 3).map((fact) => fact.value).join(" · ");
        const question = [...messages].reverse().find((message) => message.role === "assistant")?.content.match(/[^.!?\n]*\?/g)?.at(-1)?.trim();
        return {
          status: "welcome",
          text: `Bon retour ! Votre projet est au stade « ${labels[row.project.maturity]} ».${essentials ? ` ${essentials}.` : ""}${question ? ` ${question}` : ""}`,
        } as const;
      });
    },
  };
}
