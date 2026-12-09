import { createHash, randomBytes } from "node:crypto";
import { Prisma, type PrismaClient } from "@prisma/client";
import { z } from "zod";
import { canonicalStoredFacts, conversationEngine } from "../conversation/engine.mts";
import type { ProjectActor } from "../conversation/project-service.mts";
import { automaticTitle } from "../conversation/project-service.mts";
import type { ProjectBlock, ProjectFact } from "../conversation/contracts.ts";
import { getSectorLabel } from "../conversation/maquette-engine.mts";
import { restoreDialogue } from "../conversation/storage.mts";
import { detectContacts } from "./contacts.ts";
import { buildBrief, projectBriefSchema, type ProjectBrief } from "./brief.ts";
import { PUBLICATION_CONSENT_VERSION } from "./consent.ts";

const tokenBytes = 32;
const visibilitySchema = z.enum(["link", "public"]);

const fieldsSelect = {
  id: true, key: true, blockId: true, status: true, value: true, source: true, sourceMessageId: true, createdAt: true,
} satisfies Prisma.ProjectFieldSelect;

const projectSelect = {
  id: true,
  ownerId: true,
  anonymousSessionId: true,
  title: true,
  maturity: true,
  version: true,
  summaryValidated: true,
  fields: { where: { retiredInVersion: null }, orderBy: [{ createdAt: "asc" }, { id: "asc" }], select: fieldsSelect },
  blocks: { orderBy: [{ position: "asc" }, { id: "asc" }] },
  conversation: { select: { id: true, dialogue: true } },
  publication: {
    select: {
      id: true,
      visibility: true,
      status: true,
      shareToken: true,
      currentNumber: true,
      versions: {
        orderBy: { number: "desc" },
        take: 1,
        select: { number: true, projectVersion: true, brief: true, publishedAt: true },
      },
    },
  },
} satisfies Prisma.ProjectSelect;

type ProjectRow = Prisma.ProjectGetPayload<{ select: typeof projectSelect }>;

function visibleFacts(row: ProjectRow) {
  const active = new Set(row.blocks.filter(({ active }) => active).map(({ id }) => id));
  return canonicalStoredFacts(row.fields).filter((fact) =>
    fact.field.scope === "universal" || active.has(fact.field.blockId));
}

function hashGuestSecret(secret: string) {
  return createHash("sha256").update(secret).digest("hex");
}

function stringValue(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function missingPublicationRequirements(facts: readonly ProjectFact[], summaryValidated: boolean) {
  const required: [string, string, readonly string[]][] = [
    ["activite", "Votre activité", ["confirmed", "inferred"]],
    ["probleme", "La difficulté à résoudre", ["confirmed", "inferred"]],
    ["utilisateurs", "Les personnes concernées", ["confirmed", "inferred"]],
    ["objectif", "L’objectif métier", ["confirmed", "inferred"]],
    ["actuel", "Le fonctionnement actuel", ["confirmed", "inferred", "unknown"]],
    ["perimetre", "Le périmètre de la première version", ["confirmed", "inferred"]],
    ["contraintes", "Les contraintes", ["confirmed", "inferred", "unknown"]],
    ["reussite", "Les critères de réussite", ["confirmed", "inferred", "unknown"]],
  ];
  const missing = required.flatMap(([key, label, accepted]) => {
    const items = facts.filter((fact) => fact.field.scope === "universal" && fact.field.key === key);
    return items.length && items.every(({ status }) => accepted.includes(status)) ? [] : [label];
  });
  if (facts.some(({ status }) => status === "conflicted")) missing.push("Une contradiction à arbitrer");
  if (!summaryValidated) missing.push("Le récapitulatif à valider");
  return missing;
}

function currentBrief(row: ProjectRow, facts: ProjectFact[], blocks: ProjectBlock[]) {
  if (!row.conversation) throw new Error("A project has no conversation.");
  const title = row.title ?? automaticTitle(row.conversation.dialogue, row.fields);
  let approach: string | null = null;
  let sector: string | null = stringValue(facts.find((fact) =>
    fact.field.scope === "universal" && fact.field.key === "activite")?.value);
  if (conversationEngine(row.conversation.dialogue) === "rules") {
    const dialogue = restoreDialogue(row.conversation.dialogue, [], row.fields);
    approach = stringValue(dialogue.approach);
    sector = getSectorLabel(dialogue) ?? sector;
  }
  return buildBrief({
    title,
    sector,
    approach,
    maturity: row.maturity,
    facts,
    blocks,
  });
}

function dataFor(row: ProjectRow, isOwner: boolean) {
  const facts = visibleFacts(row);
  const blocks = row.blocks.map(({ id, type, title, active, position, schemaVersion }) => ({
    id, type, title, active, position, schemaVersion,
  }));
  const title = row.title ?? (row.conversation ? automaticTitle(row.conversation.dialogue, row.fields) : "");
  const leaks = detectContacts({ title, facts, blocks });
  const missing = missingPublicationRequirements(facts, row.summaryValidated);
  const ready = row.maturity === "ready_to_share" && !missing.length;
  const brief = ready ? currentBrief(row, facts, blocks) : null;
  const version = row.publication?.versions[0];
  const publishedBrief = version ? projectBriefSchema.parse(version.brief) : null;
  const changedSincePublication = Boolean(version) && (
    !brief || JSON.stringify(brief) !== JSON.stringify(publishedBrief)
  );
  return {
    projectId: row.id,
    conversationId: row.conversation?.id ?? null,
    title,
    maturity: row.maturity,
    projectVersion: row.version,
    summaryValidated: row.summaryValidated,
    brief,
    leaks,
    missing,
    publication: row.publication ? {
      status: row.publication.status,
      visibility: row.publication.visibility,
      shareToken: isOwner ? row.publication.shareToken : null,
      currentNumber: row.publication.currentNumber,
      publishedAt: version?.publishedAt ?? null,
      publishedBrief,
      changedSincePublication,
    } : null,
  };
}

async function loadOwnedProject(
  tx: Prisma.TransactionClient, actor: ProjectActor, projectId: string, lock: boolean,
): Promise<ProjectRow | null> {
  if (actor.kind === "user") {
    const user = await tx.user.findUnique({ where: { id: actor.userId }, select: { role: true } });
    if (user?.role !== "entrepreneur") return null;
    if (lock) {
      const locked = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM "Project" WHERE id = ${projectId} AND "ownerId" = ${actor.userId} FOR UPDATE
      `;
      if (!locked.length) return null;
    }
    return tx.project.findFirst({ where: { id: projectId, ownerId: actor.userId }, select: projectSelect });
  }

  const secretHash = hashGuestSecret(actor.secret);
  if (lock) {
    await tx.$queryRaw`
      SELECT id FROM "AnonymousSession"
      WHERE "secretHash" = ${secretHash} AND "invalidatedAt" IS NULL AND "expiresAt" > NOW()
      FOR UPDATE
    `;
  }
  const session = await tx.anonymousSession.findUnique({
    where: { secretHash },
    select: { id: true, expiresAt: true, invalidatedAt: true },
  });
  if (!session || session.invalidatedAt || session.expiresAt <= new Date()) return null;
  if (lock) {
    const locked = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM "Project"
      WHERE id = ${projectId} AND "anonymousSessionId" = ${session.id} AND "ownerId" IS NULL
      FOR UPDATE
    `;
    if (!locked.length) return null;
  }
  return tx.project.findFirst({
    where: { id: projectId, anonymousSessionId: session.id, ownerId: null },
    select: projectSelect,
  });
}

function checkPublication(row: ProjectRow, actor: ProjectActor) {
  const facts = visibleFacts(row);
  const blocks = row.blocks.map(({ id, type, title, active, position, schemaVersion }) => ({
    id, type, title, active, position, schemaVersion,
  }));
  const title = row.title ?? (row.conversation ? automaticTitle(row.conversation.dialogue, row.fields) : "");
  const leaks = detectContacts({ title, facts, blocks });
  const missing = missingPublicationRequirements(facts, row.summaryValidated);
  const maturity = row.maturity;
  const needsAccount = actor.kind !== "user";
  return {
    ok: !needsAccount && maturity === "ready_to_share" && !missing.length && !leaks.length,
    maturity,
    missing,
    leaks,
    needsAccount,
  };
}

function newShareToken() {
  return randomBytes(tokenBytes).toString("base64url");
}

async function saveConsent(
  tx: Prisma.TransactionClient,
  projectId: string,
  userId: string,
  visibility: "link" | "public",
  version: number,
) {
  return tx.consent.create({
    data: {
      projectId,
      userId,
      type: "publication",
      textVersion: PUBLICATION_CONSENT_VERSION,
      decision: "granted",
      publicationVisibility: visibility,
      publicationVersion: version,
    },
    select: { id: true },
  });
}

function isPublishable(row: ProjectRow, actor: ProjectActor, consentAccepted: boolean) {
  const checked = checkPublication(row, actor);
  return consentAccepted === true && checked.ok ? { status: "ready" as const }
    : { status: "blocked" as const, checked: { ...checked, ok: false, consentRequired: consentAccepted !== true } };
}

export function publicationService(db: PrismaClient) {
  return {
    async listOwnedPublications(userId: string) {
      const rows = await db.project.findMany({
        where: { ownerId: userId, owner: { role: "entrepreneur" }, publication: { status: "published" } },
        select: projectSelect,
      });
      return rows.map((row) => {
        const data = dataFor(row, true);
        if (!data.publication) throw new Error("Missing publication in published projects.");
        return {
          projectId: row.id,
          visibility: data.publication.visibility,
          changedSincePublication: data.publication.changedSincePublication,
        };
      });
    },

    async read(actor: ProjectActor, projectId: string) {
      return db.$transaction(async (tx) => {
        const row = await loadOwnedProject(tx, actor, projectId, false);
        return row ? { status: "found" as const, project: dataFor(row, actor.kind === "user") }
          : { status: "not_found" as const };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
    },

    async canPublish(actor: ProjectActor, projectId: string) {
      return db.$transaction(async (tx) => {
        const row = await loadOwnedProject(tx, actor, projectId, false);
        return row ? { status: "found" as const, ...checkPublication(row, actor) }
          : { status: "not_found" as const };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
    },

    async publish(actor: ProjectActor, projectId: string, visibility: "link" | "public", consentAccepted: boolean, expectedProjectVersion: number) {
      if (!visibilitySchema.safeParse(visibility).success) return { status: "invalid_input" as const };
      if (actor.kind !== "user") return { status: "account_required" as const };
      return db.$transaction(async (tx) => {
        const row = await loadOwnedProject(tx, actor, projectId, true);
        if (!row) return { status: "not_found" as const };
        if (row.version !== expectedProjectVersion) return { status: "version_conflict" as const };
        if (row.publication) return { status: "already_published" as const };
        const checked = isPublishable(row, actor, consentAccepted);
        if (checked.status !== "ready") {
          return { status: "blocked" as const, ...checked.checked };
        }
        const facts = visibleFacts(row);
        const blocks = row.blocks.map(({ id, type, title, active, position, schemaVersion }) => ({
          id, type, title, active, position, schemaVersion,
        }));
        const brief = currentBrief(row, facts, blocks);
        const consent = await saveConsent(tx, projectId, actor.userId, visibility, 1);
        const publication = await tx.publication.create({
          data: {
            projectId,
            visibility,
            currentNumber: 1,
            shareToken: visibility === "link" ? newShareToken() : null,
            versions: {
              create: { number: 1, projectVersion: row.version, brief, consentId: consent.id },
            },
          },
          select: { visibility: true, shareToken: true, currentNumber: true },
        });
        return { status: "published" as const, ...publication };
      });
    },

    async republish(actor: ProjectActor, projectId: string, consentAccepted: boolean, expectedProjectVersion: number) {
      if (actor.kind !== "user") return { status: "account_required" as const };
      return db.$transaction(async (tx) => {
        const row = await loadOwnedProject(tx, actor, projectId, true);
        if (!row) return { status: "not_found" as const };
        if (row.version !== expectedProjectVersion) return { status: "version_conflict" as const };
        const publication = row.publication;
        if (!publication) return { status: "not_published" as const };
        const checked = isPublishable(row, actor, consentAccepted);
        if (checked.status !== "ready") return { status: "blocked" as const, ...checked.checked };
        const facts = visibleFacts(row);
        const blocks = row.blocks.map(({ id, type, title, active, position, schemaVersion }) => ({
          id, type, title, active, position, schemaVersion,
        }));
        const brief = currentBrief(row, facts, blocks);
        const previous = publication.versions[0];
        if (publication.status === "published" && previous &&
          JSON.stringify(brief) === JSON.stringify(projectBriefSchema.parse(previous.brief))) {
          return { status: "unchanged" as const };
        }
        const number = publication.currentNumber + 1;
        const consent = await saveConsent(tx, projectId, actor.userId, publication.visibility, number);
        await tx.publicationVersion.create({
          data: { publicationId: publication.id, number, projectVersion: row.version, brief, consentId: consent.id },
        });
        await tx.publication.update({
          where: { projectId },
          data: { currentNumber: number, status: "published" },
        });
        return { status: "republished" as const, number };
      });
    },

    async changeVisibility(actor: ProjectActor, projectId: string, visibility: "link" | "public", consentAccepted: boolean, expectedProjectVersion: number) {
      if (!visibilitySchema.safeParse(visibility).success) return { status: "invalid_input" as const };
      if (actor.kind !== "user") return { status: "account_required" as const };
      return db.$transaction(async (tx) => {
        const row = await loadOwnedProject(tx, actor, projectId, true);
        if (!row) return { status: "not_found" as const };
        if (row.version !== expectedProjectVersion) return { status: "version_conflict" as const };
        const publication = row.publication;
        if (!publication || publication.status !== "published") return { status: "not_published" as const };
        if (publication.visibility === visibility) return { status: "unchanged" as const };
        const checked = isPublishable(row, actor, consentAccepted);
        if (checked.status !== "ready") return { status: "blocked" as const, ...checked.checked };
        await saveConsent(tx, projectId, actor.userId, visibility, publication.currentNumber);
        const token = visibility === "link" ? publication.shareToken ?? newShareToken() : publication.shareToken;
        await tx.publication.update({
          where: { projectId },
          data: { visibility, shareToken: token },
        });
        return { status: "visibility_changed" as const, visibility, shareToken: token };
      });
    },

    async regenerateLink(actor: ProjectActor, projectId: string) {
      if (actor.kind !== "user") return { status: "account_required" as const };
      return db.$transaction(async (tx) => {
        const row = await loadOwnedProject(tx, actor, projectId, true);
        if (!row) return { status: "not_found" as const };
        if (row.publication?.status !== "published" || row.publication.visibility !== "link") {
          return { status: "not_link_published" as const };
        }
        const shareToken = newShareToken();
        await tx.publication.update({ where: { projectId }, data: { shareToken } });
        return { status: "link_regenerated" as const, shareToken };
      });
    },

    async withdraw(actor: ProjectActor, projectId: string) {
      if (actor.kind !== "user") return { status: "account_required" as const };
      return db.$transaction(async (tx) => {
        const row = await loadOwnedProject(tx, actor, projectId, true);
        if (!row) return { status: "not_found" as const };
        if (!row.publication || row.publication.status === "withdrawn") return { status: "not_published" as const };
        await tx.publication.update({ where: { projectId }, data: { status: "withdrawn" } });
        return { status: "withdrawn" as const };
      });
    },

    async readPrivateLink(token: string): Promise<ProjectBrief | null> {
      if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
      const publication = await db.publication.findFirst({
        where: { shareToken: token, visibility: "link", status: "published" },
        select: { versions: { orderBy: { number: "desc" }, take: 1, select: { brief: true } } },
      });
      if (!publication) return null;
      const version = publication.versions[0];
      if (!version) throw new Error("Published project has no brief version.");
      return projectBriefSchema.parse(version.brief);
    },
  };
}
