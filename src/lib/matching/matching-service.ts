import { Prisma, type PrismaClient } from "@prisma/client";
import { z } from "zod";
import { profileDocuments } from "../attachments/attachment-service.ts";
import { maxFilesPerContext } from "../attachments/rules.ts";
import { developerEligibility, lockDeveloper } from "../auth/developer-dossier.ts";
import type { DeveloperEligibility } from "../auth/developer-policy.ts";
import { projectBriefSchema, type ProjectBrief } from "../publication/brief.ts";
import { messageEmailDue, notify, type MatchingNotifier, type Notification } from "./notifications.ts";
import { allowedActions, firstName, threadOpen, transition, type InterestAction, type InterestState } from "./transitions.ts";

export const feedPageSize = 20;
export const dailyInterestLimit = 20;
const day = 24 * 60 * 60 * 1000;
const textSchema = z.string().trim().min(1).max(2000);
const optionalTextSchema = z.string().trim().max(2000);
const clientKeySchema = z.string().min(8).max(128);
const maxFilesPerMessage = maxFilesPerContext;
const idSchema = z.uuid();
const tokenPattern = /^[A-Za-z0-9_-]{43}$/;

export type PostInput = { text: string; attachmentIds?: string[]; projectDocumentIds?: string[]; clientKey?: string };

class AttachmentRaceError extends Error {}

const latestVersion = {
  orderBy: { number: "desc" }, take: 1, select: { brief: true, publishedAt: true },
} satisfies Prisma.Publication$versionsArgs;

function briefOf(versions: { brief: Prisma.JsonValue }[]): ProjectBrief {
  const version = versions[0];
  if (!version) throw new Error("Published project has no brief version.");
  return projectBriefSchema.parse(version.brief);
}

const developerProfile = {
  name: true, headline: true, skills: true, location: true, experience: true, availability: true, approach: true,
} satisfies Prisma.UserSelect;

const interestSelect = {
  id: true,
  status: true,
  selected: true,
  message: true,
  createdAt: true,
  decidedAt: true,
  lastNotifiedAt: true,
  developerId: true,
  developer: { select: { ...developerProfile, email: true, notifyByEmail: true } },
  publication: {
    select: {
      id: true,
      status: true,
      projectId: true,
      versions: latestVersion,
      project: { select: { ownerId: true, owner: { select: { name: true, email: true, notifyByEmail: true } } } },
    },
  },
} satisfies Prisma.InterestSelect;

type InterestRow = Prisma.InterestGetPayload<{ select: typeof interestSelect }>;
type Viewer = "owner" | "developer";

function viewerOf(row: InterestRow, userId: string): Viewer | null {
  if (row.publication.project.ownerId === userId) return "owner";
  if (row.developerId === userId) return "developer";
  return null;
}

function stateOf(row: { status: InterestState["status"]; selected: boolean }): InterestState {
  return { status: row.status, selected: row.selected };
}

function ownerPath(row: InterestRow) {
  return `/projets/${row.publication.projectId}/developpeurs/${row.id}`;
}

function developerPath(row: InterestRow) {
  return `/developpeurs/echanges/${row.id}`;
}

async function lockInterest(tx: Prisma.TransactionClient, interestId: string) {
  const locked = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Interest" WHERE id = ${interestId} FOR UPDATE`;
  if (!locked.length) return null;
  return tx.interest.findUnique({ where: { id: interestId }, select: interestSelect });
}

function isUniqueViolation(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export type PublicationTarget = { publicationId: string } | { token: string };

export function matchingService(db: PrismaClient, notifier: MatchingNotifier | null = null, now = () => new Date()) {
  async function findPublication(target: PublicationTarget, developerId: string | null) {
    if ("token" in target) {
      if (!tokenPattern.test(target.token)) return null;
      return db.publication.findFirst({
        where: { shareToken: target.token, visibility: "link", status: "published" },
        select: { id: true, status: true, visibility: true, firstPublishedAt: true, versions: latestVersion },
      });
    }
    if (!idSchema.safeParse(target.publicationId).success) return null;
    // A developer keeps reading a brief he showed interest in, even when shared by private link or withdrawn.
    return db.publication.findFirst({
      where: {
        id: target.publicationId,
        OR: [
          { visibility: "public", status: "published" },
          ...(developerId ? [{ interests: { some: { developerId } } }] : []),
        ],
      },
      select: { id: true, status: true, visibility: true, firstPublishedAt: true, versions: latestVersion },
    });
  }

  return {
    async feed(cursor?: string) {
      const valid = cursor && idSchema.safeParse(cursor).success ? cursor : undefined;
      const rows = await db.publication.findMany({
        where: { visibility: "public", status: "published" },
        orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
        take: feedPageSize + 1,
        ...(valid ? { cursor: { id: valid }, skip: 1 } : {}),
        select: { id: true, versions: latestVersion },
      });
      const page = rows.slice(0, feedPageSize);
      return {
        items: page.map((row) => {
          const brief = briefOf(row.versions);
          return { publicationId: row.id, title: brief.title, sector: brief.sector, publishedAt: row.versions[0]!.publishedAt };
        }),
        nextCursor: rows.length > feedPageSize ? page.at(-1)!.id : null,
      };
    },

    async readPublication(target: PublicationTarget, viewerId: string | null) {
      const publication = await findPublication(target, viewerId);
      if (!publication) return null;
      const interest = viewerId ? await db.interest.findUnique({
        where: { publicationId_developerId: { publicationId: publication.id, developerId: viewerId } },
        select: { id: true, status: true, selected: true },
      }) : null;
      return {
        publicationId: publication.id,
        status: publication.status,
        brief: briefOf(publication.versions),
        publishedAt: publication.versions[0]!.publishedAt,
        interest: interest && { ...interest, actions: allowedActions(stateOf(interest), "developer") },
        eligibility: viewerId ? await developerEligibility(db, viewerId) : null,
      };
    },

    async express(developerId: string, target: PublicationTarget, message: string) {
      const text = textSchema.safeParse(message);
      if (!text.success) return { status: "invalid_input" as const };
      const publication = await findPublication(target, null);
      if (!publication) {
        const withdrawn = "publicationId" in target && idSchema.safeParse(target.publicationId).success &&
          await db.publication.count({ where: { id: target.publicationId, visibility: "public", status: "withdrawn" } });
        return { status: withdrawn ? "withdrawn" as const : "not_found" as const };
      }
      type Refusal = "not_developer" | "withdrawn" | "already_expressed" | "rate_limited" | Exclude<DeveloperEligibility, "eligible">;
      let created: { notification: Notification; interestId: string } | { status: Refusal };
      try {
        created = await db.$transaction(async (tx): Promise<typeof created> => {
          if (!await lockDeveloper(tx, developerId)) return { status: "not_developer" };
          const [current] = await tx.$queryRaw<{ status: string }[]>`
            SELECT status::text AS status FROM "Publication" WHERE id = ${publication.id} FOR SHARE
          `;
          if (current?.status !== "published") return { status: "withdrawn" };
          const existing = await tx.interest.findUnique({
            where: { publicationId_developerId: { publicationId: publication.id, developerId } }, select: { id: true },
          });
          if (existing) return { status: "already_expressed" };
          const eligibility = await developerEligibility(tx, developerId);
          if (eligibility !== "eligible") return { status: eligibility };
          const recent = await tx.interest.count({
            where: { developerId, createdAt: { gt: new Date(now().getTime() - day) } },
          });
          if (recent >= dailyInterestLimit) return { status: "rate_limited" };
          const { id } = await tx.interest.create({
            data: { publicationId: publication.id, developerId, message: text.data, createdAt: now() },
            select: { id: true },
          });
          const row = await tx.interest.findUniqueOrThrow({ where: { id }, select: interestSelect });
          const owner = row.publication.project.owner;
          if (!owner) throw new Error("A published project has no owner.");
          return {
            interestId: id,
            notification: {
              kind: "interest_created", recipient: owner, projectTitle: briefOf(row.publication.versions).title, path: ownerPath(row),
            },
          };
        });
      } catch (error) {
        if (isUniqueViolation(error)) return { status: "already_expressed" as const };
        throw error;
      }
      if (!("interestId" in created)) return { status: created.status };
      await notify(notifier, created.notification);
      return { status: "expressed" as const, interestId: created.interestId };
    },

    async withdraw(developerId: string, interestId: string) {
      if (!idSchema.safeParse(interestId).success) return { status: "not_found" as const };
      return db.$transaction(async (tx) => {
        const row = await lockInterest(tx, interestId);
        if (!row || row.developerId !== developerId) return { status: "not_found" as const };
        if (!transition(stateOf(row), "withdraw").ok) return { status: "invalid_transition" as const };
        await tx.interest.delete({ where: { id: interestId } });
        return { status: "withdrawn" as const };
      });
    },

    async decide(ownerId: string, interestId: string, action: Exclude<InterestAction, "withdraw">) {
      if (!idSchema.safeParse(interestId).success || !["accept", "decline", "select"].includes(action)) {
        return { status: "not_found" as const };
      }
      const { result, notification } = await db.$transaction(async (tx) => {
        const row = await lockInterest(tx, interestId);
        if (!row || row.publication.project.ownerId !== ownerId) return { result: { status: "not_found" as const }, notification: null };
        const next = transition(stateOf(row), action);
        if (!next.ok || !next.next) return { result: { status: "invalid_transition" as const }, notification: null };
        if (action !== "decline" && (!await lockDeveloper(tx, row.developerId) ||
          await developerEligibility(tx, row.developerId) !== "eligible")) {
          return { result: { status: "developer_ineligible" as const }, notification: null };
        }
        if (action === "select") {
          await tx.$queryRaw`SELECT id FROM "Publication" WHERE id = ${row.publication.id} FOR UPDATE`;
          await tx.interest.updateMany({
            where: { publicationId: row.publication.id, selected: true }, data: { selected: false },
          });
        }
        await tx.interest.update({
          where: { id: interestId },
          data: { ...next.next, ...(action === "select" ? {} : { decidedAt: now() }) },
        });
        const notification: Notification | null = action === "accept" ? {
          kind: "interest_accepted", recipient: row.developer,
          projectTitle: briefOf(row.publication.versions).title, path: developerPath(row),
        } : null;
        return { result: { status: "decided" as const, interest: next.next }, notification };
      });
      await notify(notifier, notification);
      return result;
    },

    async post(userId: string, interestId: string, input: string | PostInput) {
      const { text: rawText, attachmentIds = [], projectDocumentIds = [], clientKey } = typeof input === "string" ? { text: input } : input;
      const files = [...new Set(attachmentIds)];
      const documents = [...new Set(projectDocumentIds)];
      const withFiles = files.length + documents.length > 0;
      const text = (withFiles ? optionalTextSchema : textSchema).safeParse(rawText);
      if (!text.success || files.length + documents.length > maxFilesPerMessage
        || ![...files, ...documents].every((id) => idSchema.safeParse(id).success)
        || (clientKey !== undefined && !clientKeySchema.safeParse(clientKey).success)) return { status: "invalid_input" as const };
      if (!idSchema.safeParse(interestId).success) return { status: "not_found" as const };
      let outcome;
      try {
        outcome = await db.$transaction(async (tx) => {
          const row = await lockInterest(tx, interestId);
          const viewer = row && viewerOf(row, userId);
          if (!row || !viewer) return { result: { status: "not_found" as const }, notification: null };
          if (!threadOpen(stateOf(row))) return { result: { status: "thread_closed" as const }, notification: null };
          // A retry after an incident returns the first result instead of a duplicate.
          if (clientKey && await tx.threadMessage.count({ where: { interestId, clientKey } })) {
            return { result: { status: "posted" as const }, notification: null };
          }
          if (!await lockDeveloper(tx, row.developerId) || await developerEligibility(tx, row.developerId) !== "eligible") {
            return { result: { status: "developer_ineligible" as const }, notification: null };
          }
          if (documents.length && viewer !== "owner") return { result: { status: "attachment_unavailable" as const }, notification: null };
          const drafts = files.length ? await tx.attachment.findMany({
            where: { id: { in: files }, context: "thread", interestId, author: viewer, threadMessageId: null, status: "ready" },
            select: { id: true },
          }) : [];
          const sources = documents.length ? await tx.attachment.findMany({
            where: { id: { in: documents }, context: "project", projectId: row.publication.projectId, status: "ready" },
            select: { id: true, name: true, mimeType: true, size: true },
          }) : [];
          if (drafts.length !== files.length || sources.length !== documents.length) {
            return { result: { status: "attachment_unavailable" as const }, notification: null };
          }
          const at = now();
          const message = await tx.threadMessage.create({
            data: { interestId, author: viewer, text: text.data, createdAt: at, clientKey: clientKey ?? null }, select: { id: true },
          });
          if (files.length) {
            const attached = await tx.attachment.updateMany({
              where: { id: { in: files }, threadMessageId: null, status: "ready" }, data: { threadMessageId: message.id },
            });
            if (attached.count !== files.length) throw new AttachmentRaceError();
          }
          // A shared project document becomes an independent copy, readable only in this thread.
          for (const source of sources) {
            const copy = await tx.attachment.create({
              data: {
                context: "thread", status: "ready", interestId, author: viewer, threadMessageId: message.id, sourceId: source.id,
                name: source.name, mimeType: source.mimeType, size: source.size, createdAt: at, readyAt: at,
              },
              select: { id: true },
            });
            await tx.$executeRaw`
              INSERT INTO "AttachmentChunk" ("attachmentId", "index", "data")
              SELECT ${copy.id}, "index", "data" FROM "AttachmentChunk" WHERE "attachmentId" = ${source.id}
            `;
          }
          const recipient = viewer === "owner" ? row.developer : row.publication.project.owner;
          let notification: Notification | null = null;
          // At most one message e-mail per thread and per hour.
          if (recipient?.notifyByEmail && notifier && messageEmailDue(row.lastNotifiedAt, at)) {
            await tx.interest.update({ where: { id: interestId }, data: { lastNotifiedAt: at } });
            notification = {
              kind: "message_posted", recipient, projectTitle: briefOf(row.publication.versions).title,
              path: viewer === "owner" ? developerPath(row) : ownerPath(row),
            };
          }
          return { result: { status: "posted" as const }, notification };
        });
      } catch (error) {
        if (isUniqueViolation(error)) return { status: "posted" as const };
        if (error instanceof AttachmentRaceError) return { status: "attachment_unavailable" as const };
        throw error;
      }
      await notify(notifier, outcome.notification);
      return outcome.result;
    },

    async thread(userId: string, interestId: string) {
      if (!idSchema.safeParse(interestId).success) return null;
      const row = await db.interest.findUnique({
        where: { id: interestId },
        select: {
          ...interestSelect,
          messages: {
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
            select: {
              id: true, author: true, text: true, createdAt: true,
              attachments: { orderBy: [{ createdAt: "asc" }, { id: "asc" }], select: { id: true, name: true, size: true, status: true } },
            },
          },
        },
      });
      const viewer = row && viewerOf(row, userId);
      if (!row || !viewer) return null;
      const state = stateOf(row);
      const open = threadOpen(state);
      const developerEligible = row.status !== "declined" && await developerEligibility(db, row.developerId) === "eligible";
      const { name, headline, skills, location, experience, availability, approach } = row.developer;
      const projectDocuments = viewer === "owner" && open && developerEligible ? await db.attachment.findMany({
        where: { context: "project", projectId: row.publication.projectId, status: "ready" },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        select: { id: true, name: true, size: true },
      }) : [];
      return {
        id: row.id,
        viewer,
        status: row.status,
        selected: row.selected,
        message: row.message,
        createdAt: row.createdAt,
        publicationId: row.publication.id,
        projectId: viewer === "owner" ? row.publication.projectId : null,
        publicationWithdrawn: row.publication.status === "withdrawn",
        projectTitle: briefOf(row.publication.versions).title,
        // Revealed to the developer only once the owner has accepted.
        ownerFirstName: open && row.publication.project.owner ? firstName(row.publication.project.owner.name) : null,
        developer: viewer === "owner" ? { name, headline, skills, location, experience, availability, approach } : null,
        // Shared with the owner as long as the interest exists, even before acceptance (009).
        developerDocuments: viewer === "owner" ? await profileDocuments(db, row.developerId) : [],
        projectDocuments,
        open,
        developerEligible,
        actions: allowedActions(state, viewer).filter((action) => developerEligible || action !== "accept" && action !== "select"),
        messages: open ? row.messages : [],
      };
    },

    async listForDeveloper(developerId: string) {
      const rows = await db.interest.findMany({
        where: { developerId },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: interestSelect,
      });
      return rows.map((row) => ({
        id: row.id,
        status: row.status,
        selected: row.selected,
        createdAt: row.createdAt,
        projectTitle: briefOf(row.publication.versions).title,
        publicationWithdrawn: row.publication.status === "withdrawn",
        ownerFirstName: threadOpen(stateOf(row)) && row.publication.project.owner
          ? firstName(row.publication.project.owner.name) : null,
      }));
    },

    async listForProject(ownerId: string, projectId: string) {
      if (!idSchema.safeParse(projectId).success) return null;
      const project = await db.project.findFirst({
        where: { id: projectId, ownerId, owner: { role: "entrepreneur" } },
        select: {
          title: true,
          publication: {
            select: {
              id: true, status: true, versions: latestVersion,
              interests: {
                orderBy: [{ createdAt: "desc" }, { id: "desc" }],
                select: { id: true, status: true, selected: true, message: true, createdAt: true, developer: { select: developerProfile } },
              },
            },
          },
        },
      });
      if (!project) return null;
      const publication = project.publication;
      return {
        title: publication ? briefOf(publication.versions).title : project.title,
        publication: publication && { id: publication.id, status: publication.status },
        interests: publication?.interests ?? [],
      };
    },

    async projectSummary(ownerId: string, projectId: string) {
      if (!idSchema.safeParse(projectId).success) return null;
      const publication = await db.publication.findFirst({
        where: { projectId, project: { ownerId } },
        select: { _count: { select: { interests: { where: { status: "pending" } } } } },
      });
      return publication && { pending: publication._count.interests };
    },

    async pendingCounts(ownerId: string) {
      const rows = await db.interest.groupBy({
        by: ["publicationId"],
        where: { status: "pending", publication: { project: { ownerId } } },
        _count: { _all: true },
      });
      if (!rows.length) return new Map<string, number>();
      const publications = await db.publication.findMany({
        where: { id: { in: rows.map(({ publicationId }) => publicationId) } }, select: { id: true, projectId: true },
      });
      const projectOf = new Map(publications.map(({ id, projectId }) => [id, projectId]));
      return new Map(rows.map((row) => [projectOf.get(row.publicationId) ?? "", row._count._all]));
    },
  };
}
