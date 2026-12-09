import { createHash, randomBytes } from "node:crypto";
import { Prisma, type PrismaClient } from "@prisma/client";
import type { CommandOrigin, CoreCommand, CoreResult, ProjectMaturity } from "./contracts.ts";
import { prepareSubmission, resumeConversation, type VerifiedSession } from "./lifecycle.mts";
import {
  conversationEngine, createEngineDialogue, encodeEngineDialogue, EngineUnavailableError, sendEngineTurn, type EngineOptions,
} from "./engine.mts";
import { encodeDialogue, recordedResult, restoreDialogue } from "./storage.mts";
import { createConversationState, getProjectTitle } from "./maquette-engine.mts";
import { llmDialogueSchema } from "../companion/schema.ts";
import { guestSessionLifetime } from "./guest-session.mts";
import { canonicalStoredFacts } from "./engine.mts";
import { guestIdOf, recordTurnUsage, type TurnUsage } from "../admin/usage.ts";

type WebSubmission = Pick<CoreCommand, "content" | "idempotencyKey" | "expectedProjectVersion">;
// The external identifier never reaches this layer in clear: only its keyed hash.
export type SubmissionChannel = { channel: "web" } | { channel: "whatsapp"; externalIdHash: string };
// A user actor is built only from an account session the caller has already verified.
export type ProjectActor = { kind: "guest"; secret: string } | { kind: "user"; userId: string };
type ConsentDecision = "granted" | "refused" | "revoked";
type Principal = VerifiedSession & { kind: ProjectActor["kind"] };
const absent = { status: "not_found" } as const;
const expired = { status: "expired" } as const;
const accountSessionChecked = new Date(8.64e15);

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

async function resolvePrincipal(db: Prisma.TransactionClient, actor: ProjectActor): Promise<Principal | null> {
  if (actor.kind === "user") return { kind: "user", id: actor.userId, expiresAt: accountSessionChecked, invalidatedAt: null };
  const session = await verifySession(db, actor.secret);
  return session && { kind: "guest", ...session };
}

function ownedBy(principal: Principal) {
  return principal.kind === "user"
    ? { ownerId: principal.id }
    : { anonymousSessionId: principal.id, ownerId: null };
}

const projectContext = {
  project: {
    select: {
      anonymousSessionId: true, ownerId: true, title: true, maturity: true, version: true,
      summaryValidated: true, lastChannel: true,
    },
  },
} satisfies Prisma.ConversationInclude;

type Conversation = Prisma.ConversationGetPayload<{ include: typeof projectContext }>;

function targetOf(row: Conversation) {
  const ownerId = row.project.ownerId ?? row.project.anonymousSessionId;
  if (!ownerId) throw new Error("The project has no owner.");
  return {
    conversationId: row.id,
    projectId: row.projectId,
    ownerId,
    projectVersion: row.project.version,
    maturity: row.project.maturity,
    expiresAt: row.expiresAt,
  };
}

const factSelect = {
  id: true, key: true, blockId: true, status: true, value: true, source: true, sourceMessageId: true, createdAt: true,
} satisfies Prisma.ProjectFieldSelect;

const summarySelect = {
  id: true, projectId: true, lastActivityAt: true, version: true, dialogue: true,
  project: { select: { title: true, maturity: true, fields: {
    where: { retiredInVersion: null }, select: factSelect,
  } } },
} satisfies Prisma.ConversationSelect;

export function automaticTitle(dialogue: Prisma.JsonValue, fields: Parameters<typeof restoreDialogue>[2]) {
  const metadata = conversationEngine(dialogue) === "rules" ? dialogue : encodeDialogue(createConversationState());
  return getProjectTitle(restoreDialogue(metadata, [], fields));
}

function summaryOf(row: Prisma.ConversationGetPayload<{ select: typeof summarySelect }>): ProjectSummary {
  return {
    projectId: row.projectId, conversationId: row.id, title: row.project.title ?? automaticTitle(row.dialogue, row.project.fields),
    maturity: row.project.maturity, lastActivityAt: row.lastActivityAt, hasExchange: row.version > 0,
  };
}

// Callers lock the projects first. Fields go first because they reference messages, blocks and
// versions with NoAction keys; the project delete then cascades to the rest.
export async function deleteProjects(db: Prisma.TransactionClient, projectIds: string[]) {
  if (!projectIds.length) return;
  await db.projectField.deleteMany({ where: { projectId: { in: projectIds } } });
  await db.project.deleteMany({ where: { id: { in: projectIds } } });
}

// Runs inside the sign-in transaction of an entrepreneur: the guest session stops granting access
// to its projects as soon as the transaction commits. Expired or revoked sessions attach nothing.
export async function attachGuestProjects(db: Prisma.TransactionClient, guestSecret: string, userId: string, now: Date) {
  const [session] = await db.$queryRaw<Array<{ id: string }>>`
    SELECT id FROM "AnonymousSession"
    WHERE "secretHash" = ${digest(guestSecret)} AND "invalidatedAt" IS NULL AND "expiresAt" > ${now}
    FOR UPDATE`;
  if (!session) return 0;
  const projects = await db.$queryRaw<Array<{ id: string; version: number }>>`
    SELECT id, version FROM "Project"
    WHERE "anonymousSessionId" = ${session.id} AND "ownerId" IS NULL
    ORDER BY id FOR UPDATE`;
  for (const { id, version } of projects) {
    await db.projectVersion.create({
      data: { projectId: id, number: version + 1, previousNumber: version, cause: "attached_to_account", actorId: userId },
    });
    await db.project.update({
      where: { id }, data: { ownerId: userId, anonymousSessionId: null, version: version + 1 },
    });
  }
  await db.anonymousSession.update({
    where: { id: session.id }, data: { invalidatedAt: now, invalidationReason: "attached_to_account" },
  });
  return projects.length;
}

export async function readFacts(db: Prisma.TransactionClient, projectId: string) {
  return db.projectField.findMany({
    where: { projectId, retiredInVersion: null },
    select: factSelect,
  });
}

export async function readMessages(db: Prisma.TransactionClient, conversationId: string) {
  return db.conversationMessage.findMany({
    where: { conversationId, undoneAt: null, role: { in: ["user", "assistant"] } },
    orderBy: [{ turnNumber: "asc" }, { role: "asc" }],
    select: { id: true, role: true, content: true, createdAt: true },
  });
}

export function projectService(db: PrismaClient, engineOptions: EngineOptions = {}) {
  return {
    create(actor: ProjectActor | null, expiresAt: Date) {
      const dialogue = createEngineDialogue(engineOptions.env);
      return db.$transaction(async (tx) => {
        const now = new Date();
        if (actor?.kind === "user") {
          const project = await tx.project.create({
            data: {
              ownerId: actor.userId,
              conversation: { create: { dialogue } },
              versions: { create: { number: 0, cause: "creation", actorId: actor.userId } },
            },
            select: { id: true, version: true, conversation: { select: { id: true } } },
          });
          if (!project.conversation) throw new Error("The created project has no conversation.");
          return {
            projectId: project.id, conversationId: project.conversation.id, projectVersion: project.version,
            issuedSecret: undefined, expiresAt: null,
          };
        }
        const existing = actor ? accessible(await verifySession(tx, actor.secret), now) : absent;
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

    async latestFor(actor: ProjectActor): Promise<ProjectSummary | null> {
      const now = new Date();
      const current = await db.conversation.findFirst({
        where: {
          status: "active",
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          project: actor.kind === "user" ? { ownerId: actor.userId } : {
            ownerId: null,
            anonymousSession: { secretHash: digest(actor.secret), invalidatedAt: null, expiresAt: { gt: now } },
          },
        },
        orderBy: [{ lastActivityAt: "desc" }, { id: "asc" }],
        select: summarySelect,
      });
      return current && summaryOf(current);
    },

    async listOwned(userId: string): Promise<ProjectSummary[]> {
      const rows = await db.conversation.findMany({
        where: { project: { ownerId: userId } },
        orderBy: [{ lastActivityAt: "desc" }, { id: "asc" }],
        select: summarySelect,
      });
      return rows.map(summaryOf);
    },

    // Explicit order: fields reference messages, blocks and versions with NoAction keys.
    deleteOwned(userId: string, projectId: string) {
      return db.$transaction(async (tx) => {
        const locked = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM "Project" WHERE id = ${projectId} AND "ownerId" = ${userId} FOR UPDATE`;
        if (!locked.length) return absent;
        await deleteProjects(tx, [projectId]);
        return { status: "deleted" } as const;
      });
    },

    read(actor: ProjectActor, conversationId: string) {
      return db.$transaction(async (tx) => {
        const access = await accessConversation(tx, actor, conversationId, false);
        if (access.status !== "authorized") return access;
        const { row } = access;
        const [fields, messages, results, blocks] = await Promise.all([
          readFacts(tx, row.projectId),
          readMessages(tx, row.id),
          tx.conversationMessage.findMany({
            where: { conversationId, role: "user", undoneAt: null },
            orderBy: { turnNumber: "asc" },
            select: { coreResult: true },
          }),
          tx.projectBlock.findMany({ where: { projectId: row.projectId }, orderBy: { position: "asc" } }),
        ]);
        const recorded = results.map(({ coreResult }) => recordedResult.parse(coreResult));
        const displays = new Map(recorded.map(({ response }) => [response.messageId, response.display]));
        const hasQuickActions = conversationEngine(row.dialogue) === "llm"
          ? llmDialogueSchema.parse(row.dialogue).quickActions.length > 0
          : restoreDialogue(row.dialogue, [], fields).quick.length > 0;
        return {
          status: "resumed" as const,
          projectId: row.projectId,
          conversationId,
          projectVersion: row.project.version,
          title: row.project.title ?? automaticTitle(row.dialogue, fields),
          canUndo: row.undo !== null,
          engine: conversationEngine(row.dialogue),
          maturity: row.project.maturity,
          summaryValidated: row.project.summaryValidated,
          lastChannel: row.project.lastChannel,
          blocks: blocks.map(({ id, type, title, active, position, schemaVersion }) => ({
            id, type, title, active, position, schemaVersion,
          })),
          facts: canonicalStoredFacts(fields),
          messages: messages.map((message) => {
            const display = message.role === "assistant" ? displays.get(message.id) : undefined;
            return display ? { ...message, display } : message;
          }),
          quickActions: hasQuickActions ? recorded.at(-1)?.quickActions ?? [] : [],
        };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
    },

    submit(
      actor: ProjectActor, conversationId: string, input: WebSubmission, via: SubmissionChannel = { channel: "web" },
    ): Promise<CoreResult> {
      const usage: TurnUsage = { calls: [] };
      let turnStatus = "error";
      return db.$transaction(async (tx): Promise<CoreResult> => {
        const access = await accessConversation(tx, actor, conversationId, true);
        if (access.status !== "authorized") return access;
        const { row, session, now } = access;
        let origin: CommandOrigin = { channel: "web" };
        if (via.channel === "whatsapp") {
          const knownIdentity = await tx.channelIdentity.findUnique({
            where: { provider_externalIdHash: { provider: "whatsapp", externalIdHash: via.externalIdHash } },
            select: { id: true },
          });
          if (!knownIdentity) return { status: "consent_required" };
          await tx.$queryRaw`
            SELECT "id" FROM "ChannelIdentity" WHERE "id" = ${knownIdentity.id} FOR UPDATE
          `;
          const identity = await tx.channelIdentity.findUniqueOrThrow({
            where: { id: knownIdentity.id }, select: { id: true, status: true, userId: true },
          });
          if (actor.kind === "user") {
            if (identity.status !== "linked" || identity.userId !== actor.userId) return absent;
          } else {
            await tx.$queryRaw`
              SELECT "id" FROM "AnonymousSession" WHERE "id" = ${session.id} FOR UPDATE
            `;
            if (identity.status !== "unlinked" || identity.userId !== null) return absent;
            const consent = await tx.consent.findFirst({
              where: { anonymousSessionId: session.id, type: "whatsapp_session" },
              orderBy: { recordedAt: "desc" },
              select: { decision: true },
            });
            if (consent?.decision !== "granted") return { status: "consent_required" };
          }
          await tx.channelIdentity.update({ where: { id: identity.id }, data: { lastSeenAt: now } });
          origin = { channel: "whatsapp", channelIdentityId: identity.id };
        }
        const command: CoreCommand = {
          ...input, ...origin, ownerId: session.id, conversationId, projectId: row.projectId,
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
            usage.context = {
              projectId: row.projectId, channel: command.channel, engine: conversationEngine(row.dialogue),
              userId: actor.kind === "user" ? actor.userId : null,
              guestId: actor.kind === "user" ? null : guestIdOf(session.id),
            };
            const turn = await sendEngineTurn(row.dialogue, history, fields, blocks, input.content, engineOptions,
              (call) => usage.calls.push(call));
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
            requestFingerprint: prepared.fingerprint,
            coreResult: { ...result, requestProjectVersion: input.expectedProjectVersion },
            appliedVersion: result.projectVersion,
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
                status: fact.status, source: fact.source.kind,
                sourceMessageId: fact.source.kind === "sheet" ? null : fact.source.messageId,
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
          data: {
            version: turnNumber, lastActivityAt: now, dialogue: encodeEngineDialogue(state),
            undo: {
              turnNumber, projectVersionBefore: row.project.version, projectVersionAfter: result.projectVersion,
              maturityBefore: row.project.maturity, summaryValidatedBefore: row.project.summaryValidated,
              dialogueBefore: row.dialogue, lastChannelBefore: row.project.lastChannel,
            },
          },
        });
        return result;
      }, { timeout: 30_000 }).then((result) => {
        turnStatus = "processed";
        return result;
      }, (error: unknown): CoreResult => {
        turnStatus = error instanceof EngineUnavailableError ? error.code : "error";
        if (!(error instanceof EngineUnavailableError)) throw error;
        return error.code === "turn_limit"
          ? { status: "engine_unavailable", reason: "turn_limit" }
          : { status: "engine_unavailable" };
      }).finally(() => recordTurnUsage(db, usage, turnStatus));
    },

    recordWhatsAppConsent(
      secret: string, conversationId: string, externalIdHash: string, decision: ConsentDecision,
    ) {
      return db.$transaction(async (tx) => {
        const access = await accessConversation(tx, { kind: "guest", secret }, conversationId, true);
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
        if (identity.status !== "unlinked") return absent;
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

export async function accessConversation(tx: Prisma.TransactionClient, actor: ProjectActor, conversationId: string, lock: boolean) {
  let session = await resolvePrincipal(tx, actor);
  if (!session || session.invalidatedAt) return absent;
  if (lock && session.kind === "guest") {
    await tx.$queryRaw`SELECT id FROM "AnonymousSession" WHERE id = ${session.id} FOR UPDATE`;
    session = await resolvePrincipal(tx, actor);
    if (!session || session.invalidatedAt) return absent;
  }
  if (lock) {
    const owner = session.kind === "user"
      ? Prisma.sql`p."ownerId" = ${session.id}`
      : Prisma.sql`p."anonymousSessionId" = ${session.id} AND p."ownerId" IS NULL`;
    const owned = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT c.id FROM "Conversation" c JOIN "Project" p ON p.id = c."projectId"
      WHERE c.id = ${conversationId} AND ${owner}
      FOR UPDATE OF c, p`;
    if (!owned.length) return absent;
  }
  const row = await tx.conversation.findFirst({
    where: { id: conversationId, project: ownedBy(session) },
    include: projectContext,
  });
  if (!row) return absent;
  const now = new Date();
  const target = targetOf(row);
  const result = resumeConversation(session, target, target, now);
  if (result.status !== "resumed") return result;
  if (session.kind === "guest") {
    await tx.anonymousSession.updateMany({
      where: { id: session.id, lastUsedAt: { lte: new Date(now.getTime() - 60 * 60 * 1000) } },
      data: { lastUsedAt: now, expiresAt: new Date(now.getTime() + guestSessionLifetime) },
    });
  }
  return { status: "authorized", row, session, now } as const;
}
