import { createHash } from "node:crypto";
import { Prisma, type PrismaClient } from "@prisma/client";
import { z } from "zod";
import { developerEligibility } from "../auth/developer-dossier.ts";
import type { ProjectActor } from "../conversation/project-service.mts";
import {
  abandonedAfterMs, checkDeclaration, chunkBytes, chunkCount, contentMatches, expectedChunkSize, extensionOf, formats,
  maxFilesPerContext, type AttachmentError,
} from "./rules.ts";

const idSchema = z.uuid();
const draftWindowMs = 60 * 60 * 1000;
const beginSchema = z.discriminatedUnion("context", [
  z.object({ context: z.literal("project"), projectId: z.uuid(), name: z.string().max(1000), size: z.number() }),
  z.object({ context: z.literal("profile"), name: z.string().max(1000), size: z.number(), confirmShared: z.boolean().optional() }),
  z.object({ context: z.literal("thread"), interestId: z.uuid(), name: z.string().max(1000), size: z.number() }),
]);

export type AttachmentScope = { context: "project"; projectId: string } | { context: "profile" };
export type DocumentSummary = { id: string; name: string; size: number; createdAt: Date; sharedCopies?: number };

type Row = Prisma.AttachmentGetPayload<{
  select: typeof attachmentSelect;
}>;

const attachmentSelect = {
  id: true, context: true, status: true, projectId: true, userId: true, interestId: true, author: true,
  threadMessageId: true, name: true, mimeType: true, size: true,
} satisfies Prisma.AttachmentSelect;

function failure(error: AttachmentError) {
  return { status: "error" as const, error };
}

function digest(secret: string) {
  return createHash("sha256").update(secret).digest("hex");
}

async function ownsProject(tx: Prisma.TransactionClient, actor: ProjectActor, projectId: string, now: Date) {
  if (actor.kind === "user") {
    return Boolean(await tx.project.count({ where: { id: projectId, ownerId: actor.userId, owner: { role: "entrepreneur" } } }));
  }
  return Boolean(await tx.project.count({
    where: {
      id: projectId, ownerId: null,
      anonymousSession: { secretHash: digest(actor.secret), invalidatedAt: null, expiresAt: { gt: now } },
    },
  }));
}

async function participant(tx: Prisma.TransactionClient, userId: string, interestId: string) {
  const interest = await tx.interest.findUnique({
    where: { id: interestId },
    select: { status: true, developerId: true, publication: { select: { project: { select: { ownerId: true } } } } },
  });
  if (!interest) return null;
  const author = interest.publication.project.ownerId === userId ? "owner" as const
    : interest.developerId === userId ? "developer" as const : null;
  return author && { author, open: interest.status === "accepted", developerId: interest.developerId };
}

// Serializes concurrent additions to the same context so the limit holds.
async function lockContext(tx: Prisma.TransactionClient, key: string) {
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))::text`;
}

async function canWrite(tx: Prisma.TransactionClient, actor: ProjectActor, row: Row, now: Date, requireOpen: boolean) {
  if (row.context === "project") return ownsProject(tx, actor, row.projectId!, now);
  if (actor.kind !== "user") return false;
  if (row.context === "profile") return row.userId === actor.userId;
  const access = await participant(tx, actor.userId, row.interestId!);
  return Boolean(access && access.author === row.author && (!requireOpen ||
    access.open && await developerEligibility(tx, access.developerId) === "eligible"));
}

async function canRead(tx: Prisma.TransactionClient, actor: ProjectActor, row: Row, now: Date) {
  if (row.status !== "ready") return false;
  if (row.context === "project") return ownsProject(tx, actor, row.projectId!, now);
  if (actor.kind !== "user") return false;
  if (row.context === "profile") {
    return row.userId === actor.userId || await canSeeProfile(tx, actor.userId, row.userId!);
  }
  const access = await participant(tx, actor.userId, row.interestId!);
  if (!access?.open) return false;
  return row.threadMessageId !== null || access.author === row.author;
}

// An entrepreneur sees a developer's profile documents while that developer's interest in one of
// his projects exists (withdrawing it deletes the interest).
function canSeeProfile(tx: Prisma.TransactionClient, viewerId: string, developerId: string) {
  return tx.interest.count({ where: { developerId, publication: { project: { ownerId: viewerId } } } }).then(Boolean);
}

export async function profileDocuments(db: Prisma.TransactionClient, developerId: string) {
  return db.attachment.findMany({
    where: { context: "profile", userId: developerId, status: "ready" },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: { id: true, name: true, size: true, createdAt: true },
  });
}

export function attachmentService(db: PrismaClient, now = () => new Date()) {
  async function load(id: string) {
    if (!idSchema.safeParse(id).success) return null;
    return db.attachment.findUnique({ where: { id }, select: attachmentSelect });
  }

  return {
    async begin(actor: ProjectActor | null, input: unknown) {
      const parsed = beginSchema.safeParse(input);
      if (!parsed.success) return failure("invalid_input");
      const declared = checkDeclaration(parsed.data);
      if (!declared.ok) return failure(declared.error);
      if (!actor) return failure("not_found");
      const at = now();
      const recent = new Date(at.getTime() - abandonedAfterMs);
      const data = parsed.data;
      return db.$transaction(async (tx) => {
        let context: Pick<Prisma.AttachmentUncheckedCreateInput, "context" | "projectId" | "userId" | "interestId" | "author">;
        let active: Prisma.AttachmentWhereInput;
        if (data.context === "project") {
          if (!await ownsProject(tx, actor, data.projectId, at)) return failure("not_found");
          await lockContext(tx, `attachment:project:${data.projectId}`);
          context = { context: "project", projectId: data.projectId };
          active = { context: "project", projectId: data.projectId };
        } else if (data.context === "profile") {
          if (actor.kind !== "user") return failure("not_found");
          const user = await tx.user.findUnique({ where: { id: actor.userId }, select: { role: true } });
          if (user?.role !== "developer") return failure("not_found");
          if (data.confirmShared !== true) return failure("confirmation_required");
          await lockContext(tx, `attachment:profile:${actor.userId}`);
          context = { context: "profile", userId: actor.userId };
          active = { context: "profile", userId: actor.userId };
        } else {
          if (actor.kind !== "user") return failure("not_found");
          const access = await participant(tx, actor.userId, data.interestId);
          if (!access) return failure("not_found");
          if (!access.open || await developerEligibility(tx, access.developerId) !== "eligible") return failure("thread_closed");
          await lockContext(tx, `attachment:thread:${data.interestId}:${access.author}`);
          context = { context: "thread", interestId: data.interestId, author: access.author };
          // Unsent drafts only; sent attachments are limited per message.
          active = {
            context: "thread", interestId: data.interestId, author: access.author, threadMessageId: null,
            createdAt: { gt: new Date(at.getTime() - draftWindowMs) },
          };
        }
        const count = await tx.attachment.count({
          where: { AND: [active, { OR: [{ status: "ready" }, { status: "uploading", createdAt: { gt: recent } }] }] },
        });
        if (count >= maxFilesPerContext) return failure("limit_reached");
        const created = await tx.attachment.create({
          data: {
            ...context, name: declared.name, mimeType: formats[declared.extension].mimeType, size: data.size, createdAt: at,
          },
          select: { id: true },
        });
        return { status: "created" as const, id: created.id, chunkSize: chunkBytes, chunks: chunkCount(data.size) };
      });
    },

    async putChunk(actor: ProjectActor | null, id: string, index: number, data: Uint8Array) {
      const row = await load(id);
      if (!actor || !row || row.status !== "uploading" || !await canWrite(db, actor, row, now(), true)) return failure("not_found");
      if (expectedChunkSize(row.size, index) !== data.byteLength) return failure("invalid_input");
      const bytes = new Uint8Array(data);
      await db.attachmentChunk.upsert({
        where: { attachmentId_index: { attachmentId: id, index } },
        create: { attachmentId: id, index, data: bytes },
        update: { data: bytes },
      });
      return { status: "stored" as const };
    },

    async finish(actor: ProjectActor | null, id: string) {
      const row = await load(id);
      if (!actor || !row || row.status === "deleted" || !await canWrite(db, actor, row, now(), true)) return failure("not_found");
      if (row.status === "ready") return { status: "ready" as const, id };
      const chunks = await db.attachmentChunk.findMany({ where: { attachmentId: id }, orderBy: { index: "asc" }, select: { index: true, data: true } });
      const total = chunks.reduce((sum, chunk) => sum + chunk.data.byteLength, 0);
      if (chunks.length !== chunkCount(row.size) || total !== row.size || chunks.some((chunk, index) => chunk.index !== index)) {
        return failure("incomplete");
      }
      const extension = extensionOf(row.name);
      if (!extension || !contentMatches(extension, Buffer.concat(chunks.map((chunk) => chunk.data)))) {
        await db.attachment.deleteMany({ where: { id, status: "uploading" } });
        return failure("invalid_content");
      }
      const updated = await db.attachment.updateMany({ where: { id, status: "uploading" }, data: { status: "ready", readyAt: now() } });
      return updated.count ? { status: "ready" as const, id } : failure("not_found");
    },

    async list(actor: ProjectActor | null, scope: AttachmentScope): Promise<DocumentSummary[] | null> {
      if (!actor) return null;
      if (scope.context === "project") {
        if (!idSchema.safeParse(scope.projectId).success || !await ownsProject(db, actor, scope.projectId, now())) return null;
        const rows = await db.attachment.findMany({
          where: { context: "project", projectId: scope.projectId, status: "ready" },
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
          select: { id: true, name: true, size: true, createdAt: true },
        });
        const copies = rows.length ? await db.attachment.groupBy({
          by: ["sourceId"], where: { sourceId: { in: rows.map(({ id }) => id) }, status: "ready" }, _count: { _all: true },
        }) : [];
        const counts = new Map(copies.map((copy) => [copy.sourceId, copy._count._all]));
        return rows.map((row) => ({ ...row, sharedCopies: counts.get(row.id) ?? 0 }));
      }
      if (actor.kind !== "user") return null;
      const user = await db.user.findUnique({ where: { id: actor.userId }, select: { role: true } });
      return user?.role === "developer" ? profileDocuments(db, actor.userId) : null;
    },

    async download(actor: ProjectActor | null, id: string) {
      const row = await load(id);
      if (!actor || !row || !await canRead(db, actor, row, now())) return null;
      const chunks = await db.attachmentChunk.findMany({ where: { attachmentId: id }, orderBy: { index: "asc" }, select: { data: true } });
      const data = Buffer.concat(chunks.map((chunk) => chunk.data));
      if (data.byteLength !== row.size) return null;
      return { name: row.name, mimeType: row.mimeType, data };
    },

    async remove(actor: ProjectActor | null, id: string) {
      const row = await load(id);
      if (!actor || !row || row.status === "deleted" || !await canWrite(db, actor, row, now(), false)) return failure("not_found");
      if (row.context === "thread" && row.threadMessageId) {
        // A sent attachment stays listed as unavailable so the thread remains readable.
        await db.$transaction([
          db.attachmentChunk.deleteMany({ where: { attachmentId: id } }),
          db.attachment.update({ where: { id }, data: { status: "deleted", deletedAt: now() } }),
        ]);
        return { status: "deleted" as const, sharedCopies: 0 };
      }
      const sharedCopies = row.context === "project"
        ? await db.attachment.count({ where: { sourceId: id, status: "ready" } }) : 0;
      await db.attachment.deleteMany({ where: { id } });
      return { status: "deleted" as const, sharedCopies };
    },

    async profileDocumentCount(developerId: string) {
      return db.attachment.count({ where: { context: "profile", userId: developerId, status: "ready" } });
    },
  };
}

export async function purgeAbandonedAttachments(db: PrismaClient, now = new Date()) {
  const cutoff = new Date(now.getTime() - abandonedAfterMs);
  const { count } = await db.attachment.deleteMany({
    where: {
      createdAt: { lt: cutoff },
      OR: [{ status: "uploading" }, { context: "thread", threadMessageId: null }],
    },
  });
  return count;
}
