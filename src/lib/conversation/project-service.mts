import { createHash, randomBytes } from "node:crypto";
import { Prisma, type PrismaClient } from "@prisma/client";
import type { CommandOrigin, CoreCommand, CoreResult, ProjectMaturity } from "./contracts.ts";
import { prepareSubmission, resumeConversation, type VerifiedSession } from "./lifecycle.mts";
import {
  createEngineDialogue, encodeEngineDialogue, EngineUnavailableError, sendEngineTurn, type EngineOptions,
} from "./engine.mts";
import { recordedResult } from "./storage.mts";

type WebSubmission = Pick<CoreCommand, "content" | "idempotencyKey" | "expectedProjectVersion">;
// The external identifier never reaches this layer in clear: only its keyed hash.
export type SubmissionChannel = { channel: "web" } | { channel: "whatsapp"; externalIdHash: string };
type ConsentDecision = "granted" | "refused" | "revoked";
const absent = { status: "not_found" } as const;
const expired = { status: "expired" } as const;

export type ProjectSummary = {
  projectId: string;
  conversationId: string;
  title: string | null;
  maturity: ProjectMaturity;
  lastActivityAt: Date;
  hasExchange: boolean;
};

function digest(secret: string) {
  return createHash("sha256").update(secret).digest("hex");
}

function verifySession(db: Prisma.TransactionClient, secret: string): Promise<VerifiedSession | null> {
  return db.anonymousSession.findUnique({
    where: { secretHash: digest(secret) },
    select: { id: true, expiresAt: true, invalidatedAt: true },
  });
}

function accessible(session: VerifiedSession | null, now: Date) {
  if (!session || session.invalidatedAt) return absent;
  if (session.expiresAt <= now) return expired;
  return { status: "verified", session } as const;
}

const projectContext = {
  project: {
    select: {
      anonymousSessionId: true, maturity: true, version: true,
      summaryValidated: true, lastChannel: true,
    },
  },
} satisfies Prisma.ConversationInclude;

type Conversation = Prisma.ConversationGetPayload<{ include: typeof projectContext }>;

function targetOf(row: Conversation) {
  return {
    conversationId: row.id,
    projectId: row.projectId,
    anonymousSessionId: row.project.anonymousSessionId,
    projectVersion: row.project.version,
    maturity: row.project.maturity,
    expiresAt: row.expiresAt,
  };
}

async function readFacts(db: Prisma.TransactionClient, projectId: string) {
  return db.projectField.findMany({
    where: { projectId, retiredInVersion: null },
    select: { id: true, key: true, blockId: true, status: true, value: true, source: true, sourceMessageId: true, createdAt: true },
  });
}

async function readMessages(db: Prisma.TransactionClient, conversationId: string) {
  return db.conversationMessage.findMany({
    where: { conversationId, role: { in: ["user", "assistant"] } },
    orderBy: [{ turnNumber: "asc" }, { role: "asc" }],
    select: { id: true, role: true, content: true, createdAt: true },
  });
}

export function projectService(db: PrismaClient, engineOptions: EngineOptions = {}) {
  return {
    create(secret: string | undefined, expiresAt: Date) {
      const dialogue = createEngineDialogue(engineOptions.env);
      return db.$transaction(async (tx) => {
        const now = new Date();
        const existing = secret ? accessible(await verifySession(tx, secret), now) : absent;
        if (expiresAt <= now) throw new Error("A new session requires a future expiration.");
        const issuedSecret = existing.status === "verified" ? undefined : randomBytes(32).toString("base64url");
        const session = issuedSecret
          ? await tx.anonymousSession.create({ data: { secretHash: digest(issuedSecret), expiresAt } })
          : existing.status === "verified" ? existing.session : null;
        if (!session) throw new Error("Could not resolve the anonymous session.");

        const project = await tx.project.create({
          data: {
            anonymousSessionId: session.id,
            conversation: { create: { dialogue } },
            versions: { create: { number: 0, cause: "creation", actorId: session.id } },
          },
          select: { id: true, version: true, conversation: { select: { id: true } } },
        });
        if (!project.conversation) throw new Error("The created project has no conversation.");
        return {
          projectId: project.id, conversationId: project.conversation.id, projectVersion: project.version,
          issuedSecret, expiresAt: session.expiresAt,
        };
      });
    },

    async latestForSession(secret: string): Promise<ProjectSummary | null> {
      const now = new Date();
      const current = await db.conversation.findFirst({
        where: {
          status: "active",
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          project: { anonymousSession: { secretHash: digest(secret), invalidatedAt: null, expiresAt: { gt: now } } },
        },
        orderBy: [{ lastActivityAt: "desc" }, { id: "asc" }],
        select: {
          id: true, projectId: true, lastActivityAt: true, version: true,
          project: { select: { title: true, maturity: true } },
        },
      });
      if (!current) return null;
      return {
        projectId: current.projectId, conversationId: current.id, title: current.project.title,
        maturity: current.project.maturity, lastActivityAt: current.lastActivityAt, hasExchange: current.version > 0,
      };
    },

    read(secret: string, conversationId: string) {
      return db.$transaction(async (tx) => {
        const access = await accessConversation(tx, secret, conversationId, false);
        if (access.status !== "authorized") return access;
        const { row } = access;
        const [fields, messages, results, blocks] = await Promise.all([
          readFacts(tx, row.projectId),
          readMessages(tx, row.id),
          tx.conversationMessage.findMany({
            where: { conversationId, role: "user" },
            orderBy: { turnNumber: "asc" },
            select: { coreResult: true },
          }),
          tx.projectBlock.findMany({ where: { projectId: row.projectId }, orderBy: { position: "asc" } }),
        ]);
        const recorded = results.map(({ coreResult }) => recordedResult.parse(coreResult));
        const displays = new Map(recorded.map(({ response }) => [response.messageId, response.display]));
        return {
          status: "resumed" as const,
          projectId: row.projectId,
          conversationId,
          projectVersion: row.project.version,
          maturity: row.project.maturity,
          summaryValidated: row.project.summaryValidated,
          lastChannel: row.project.lastChannel,
          blocks: blocks.map(({ id, type, title, active, position, schemaVersion }) => ({
            id, type, title, active, position, schemaVersion,
          })),
          facts: fields.map(({ id, key, blockId, status, value, source, sourceMessageId }) => ({
            id, field: blockId === null ? { scope: "universal", key } : { scope: "specialized", key, blockId },
            status, value, source: { kind: source, messageId: sourceMessageId },
          })),
          messages: messages.map((message) => {
            const display = message.role === "assistant" ? displays.get(message.id) : undefined;
            return display ? { ...message, display } : message;
          }),
          quickActions: recorded.at(-1)?.quickActions ?? [],
        };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
    },

    submit(
      secret: string, conversationId: string, input: WebSubmission, via: SubmissionChannel = { channel: "web" },
    ): Promise<CoreResult> {
      return db.$transaction(async (tx): Promise<CoreResult> => {
        const access = await accessConversation(tx, secret, conversationId, true);
        if (access.status !== "authorized") return access;
        const { row, session, now } = access;
        let origin: CommandOrigin = { channel: "web" };
        if (via.channel === "whatsapp") {
          await tx.$queryRaw`
            SELECT "id" FROM "AnonymousSession" WHERE "id" = ${session.id} FOR UPDATE
          `;
          const knownIdentity = await tx.channelIdentity.findUnique({
            where: { provider_externalIdHash: { provider: "whatsapp", externalIdHash: via.externalIdHash } },
            select: { id: true },
          });
          if (!knownIdentity) return { status: "consent_required" };
          await tx.$queryRaw`
            SELECT "id" FROM "ChannelIdentity" WHERE "id" = ${knownIdentity.id} FOR UPDATE
          `;
          const [identity, consent] = await Promise.all([
            tx.channelIdentity.findUniqueOrThrow({
              where: { id: knownIdentity.id }, select: { id: true, status: true },
            }),
            tx.consent.findFirst({
              where: { anonymousSessionId: session.id, type: "whatsapp_session" },
              orderBy: { recordedAt: "desc" },
              select: { decision: true },
            }),
          ]);
          if (identity.status === "revoked") return absent;
          if (consent?.decision !== "granted") return { status: "consent_required" };
          await tx.channelIdentity.update({ where: { id: identity.id }, data: { lastSeenAt: now } });
          origin = { channel: "whatsapp", channelIdentityId: identity.id };
        }
        const command: CoreCommand = {
          ...input, ...origin, anonymousSessionId: session.id, conversationId, projectId: row.projectId,
        };
        const prepared = await prepareSubmission(
          session, targetOf(row), command, now,
          async (key) => {
            const message = await tx.conversationMessage.findUnique({
              where: { conversationId_channel_idempotencyKey: key },
              select: { requestFingerprint: true, coreResult: true },
            });
            if (!message) return undefined;
            if (!message.requestFingerprint) throw new Error("Stored submission has no fingerprint.");
            return { fingerprint: message.requestFingerprint, result: recordedResult.parse(message.coreResult) };
          },
          async () => {
            const [fields, messages, blocks] = await Promise.all([
              readFacts(tx, row.projectId), readMessages(tx, row.id),
              tx.projectBlock.findMany({ where: { projectId: row.projectId }, orderBy: { position: "asc" } }),
            ]);
            const history = messages.flatMap((message) => message.role === "system" ? [] : [{
              id: message.id, who: message.role, text: message.content, at: message.createdAt.toISOString(),
            }]);
            const turn = await sendEngineTurn(row.dialogue, history, fields, blocks, input.content, engineOptions);
            const substantial = turn.changes.length > 0 || turn.blockChanges.length > 0 || turn.maturity !== row.project.maturity ||
              turn.summaryValidated !== row.project.summaryValidated;
            return {
              status: "processed", response: turn.response, changes: turn.changes,
              projectVersion: row.project.version + Number(substantial),
              maturity: turn.maturity, quickActions: turn.quickActions,
              consentEvents: [], summaryValidated: turn.summaryValidated, state: turn.state,
              ...(turn.engineMetrics ? { engineMetrics: turn.engineMetrics, blockChanges: turn.blockChanges } : {}),
            };
          },
        );
        if (prepared.kind !== "new") return prepared.result;
        const { state, ...processed } = prepared.result;
        const user = state.conversation.at(-2);
        const assistant = state.conversation.at(-1);
        if (user?.who !== "user" || assistant?.who !== "assistant") {
          throw new Error("The new turn has no ordered user and assistant messages.");
        }

        const result = recordedResult.parse(processed);
        const turnNumber = row.version + 1;
        await tx.conversationMessage.createMany({ data: [
          {
            id: user.id, conversationId, projectId: row.projectId, role: "user",
            content: user.text, channel: command.channel, turnNumber, idempotencyKey: input.idempotencyKey,
            channelIdentityId: origin.channel === "whatsapp" ? origin.channelIdentityId : null,
            requestFingerprint: prepared.fingerprint, coreResult: result, appliedVersion: result.projectVersion,
            createdAt: new Date(user.at), receivedAt: now, processedAt: now,
          },
          {
            id: result.response.messageId, conversationId, projectId: row.projectId, role: "assistant",
            content: result.response.text, channel: command.channel, turnNumber,
            appliedVersion: result.projectVersion, createdAt: new Date(assistant.at),
          },
        ] });
        if (result.projectVersion !== row.project.version) {
          await tx.projectVersion.create({
            data: {
              projectId: row.projectId, number: result.projectVersion, previousNumber: row.project.version,
              cause: "conversation_turn", actorId: session.id,
              ...(result.blockChanges?.length ? { blockChanges: result.blockChanges } : {}),
            },
          });
          for (const change of result.blockChanges ?? []) {
            if (change.kind === "create_block") {
              await tx.projectBlock.create({ data: { ...change.block, projectId: row.projectId } });
            } else {
              const updated = await tx.projectBlock.updateMany({
                where: { projectId: row.projectId, id: change.blockId, active: true },
                data: {
                  ...(change.kind === "rename_block" ? { title: change.title } : { active: false }),
                  schemaVersion: { increment: 1 },
                },
              });
              if (updated.count !== 1) throw new Error("A changed block was not active in this project.");
            }
          }
          for (const change of result.changes) {
            if (change.kind !== "add_fact") {
              const id = change.kind === "remove_fact" ? change.factId : change.previousFactId;
              const retired = await tx.projectField.updateMany({
                where: { id, projectId: row.projectId, retiredInVersion: null },
                data: { retiredInVersion: result.projectVersion },
              });
              if (retired.count !== 1) throw new Error("A retired fact was not active in this project.");
            }
            if (change.kind !== "remove_fact") {
              const { fact } = change;
              await tx.projectField.create({ data: {
                id: fact.id, projectId: row.projectId, key: fact.field.key,
                blockId: fact.field.scope === "specialized" ? fact.field.blockId : null,
                value: fact.value === null ? Prisma.JsonNull : fact.value,
                status: fact.status, source: fact.source.kind, sourceMessageId: fact.source.messageId,
                createdInVersion: result.projectVersion,
              } });
            }
          }
        }
        await tx.project.update({
          where: { id: row.projectId, version: row.project.version },
          data: {
            version: result.projectVersion, maturity: result.maturity,
            summaryValidated: result.summaryValidated, lastChannel: command.channel,
          },
        });
        await tx.conversation.update({
          where: { id: conversationId },
          data: { version: turnNumber, lastActivityAt: now, dialogue: encodeEngineDialogue(state) },
        });
        return result;
      }, { timeout: 30_000 }).catch((error: unknown): CoreResult => {
        if (!(error instanceof EngineUnavailableError)) throw error;
        return error.code === "turn_limit"
          ? { status: "engine_unavailable", reason: "turn_limit" }
          : { status: "engine_unavailable" };
      });
    },

    recordWhatsAppConsent(
      secret: string, conversationId: string, externalIdHash: string, decision: ConsentDecision,
    ) {
      return db.$transaction(async (tx) => {
        const access = await accessConversation(tx, secret, conversationId, true);
        if (access.status !== "authorized") return access;
        const { session, now } = access;
        await tx.$queryRaw`
          SELECT "id" FROM "AnonymousSession" WHERE "id" = ${session.id} FOR UPDATE
        `;
        const identity = await tx.channelIdentity.upsert({
          where: { provider_externalIdHash: { provider: "whatsapp", externalIdHash } },
          create: { provider: "whatsapp", externalIdHash },
          update: { lastSeenAt: now },
          select: { id: true, status: true },
        });
        if (identity.status === "revoked") return absent;
        const previous = await tx.consent.findFirst({
          where: { anonymousSessionId: session.id, type: "whatsapp_session" },
          orderBy: { recordedAt: "desc" },
          select: { recordedAt: true },
        });
        const recordedAt = previous && previous.recordedAt >= now
          ? new Date(previous.recordedAt.getTime() + 1)
          : now;
        const consent = await tx.consent.create({
          data: {
            anonymousSessionId: session.id,
            channelIdentityId: null,
            type: "whatsapp_session",
            textVersion: "whatsapp-session-v1",
            decision,
            recordedAt,
          },
          select: { decision: true, textVersion: true, recordedAt: true, channelIdentityId: true },
        });
        return {
          status: "recorded" as const,
          decision: consent.decision,
          textVersion: consent.textVersion,
          recordedAt: consent.recordedAt.toISOString(),
        };
      });
    },
  };
}

async function accessConversation(tx: Prisma.TransactionClient, secret: string, conversationId: string, lock: boolean) {
  const session = await verifySession(tx, secret);
  if (!session || session.invalidatedAt) return absent;
  if (lock) {
    const owned = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT c.id FROM "Conversation" c JOIN "Project" p ON p.id = c."projectId"
      WHERE c.id = ${conversationId} AND p."anonymousSessionId" = ${session.id}
      FOR UPDATE OF c, p`;
    if (!owned.length) return absent;
  }
  const row = await tx.conversation.findFirst({
    where: { id: conversationId, project: { anonymousSessionId: session.id } },
    include: projectContext,
  });
  if (!row) return absent;
  const now = new Date();
  const target = targetOf(row);
  const result = resumeConversation(session, target, target, now);
  if (result.status !== "resumed") return result;
  return { status: "authorized", row, session, now } as const;
}
