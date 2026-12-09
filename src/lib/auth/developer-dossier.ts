import type { Prisma, PrismaClient } from "@prisma/client";
import { z } from "zod";
import { developerConfirmationEmail } from "../email/templates.ts";
import type { EmailTransport } from "../email/transport.ts";
import { developerDossierPath, developerPolicy, requiredDeveloperAcceptances, type DeveloperEligibility, type DeveloperPolicy } from "./developer-policy.ts";
import { digestAccountSecret, newAccountSecret } from "./session.ts";

const identifierLimit = 60;
const challengeLifetime = 60 * 60_000;
const challengeInterval = 60_000;
const idSchema = z.uuid();
const shortText = z.string().trim().max(160).transform((value) => value || null);
const businessKeys = ["country", "professionalStatus", "businessIdentifier", "businessName", "legalForm", "representsCompany", "employmentCompatible"] as const;
const businessSchema = z.object({
  revision: z.number().int().nonnegative(),
  country: z.string().trim().max(80),
  professionalStatus: z.enum(["none", "independent", "company", "foreign"]),
  businessIdentifier: z.string().trim().max(identifierLimit).transform((value) => value || null),
  businessName: shortText,
  legalForm: shortText,
  representsCompany: z.boolean(),
  employmentCompatible: z.boolean().nullable(),
  insurance: z.enum(["yes", "no", "pending"]).nullable(),
}).superRefine(({ professionalStatus, businessIdentifier, country }, context) => {
  if ((professionalStatus === "independent" || professionalStatus === "company") &&
    businessIdentifier && !/^\d{14}$/.test(businessIdentifier.replace(/\s/g, ""))) {
    context.addIssue({ code: "custom", path: ["businessIdentifier"], message: "Saisissez un SIRET de 14 chiffres (SIREN et code établissement)." });
  }
  if (professionalStatus === "foreign" && /^(fr|france)$/i.test(country)) {
    context.addIssue({ code: "custom", path: ["country"], message: "Pour une activité établie en France, choisissez un statut français." });
  }
});

const selection = {
  userId: true, revision: true, state: true, country: true, professionalStatus: true, businessIdentifier: true,
  businessName: true, legalForm: true, representsCompany: true, employmentCompatible: true, insurance: true,
  emailConfirmedAt: true, submittedAt: true,
  acceptances: { select: { document: true, version: true, acceptedAt: true } },
  user: { select: { name: true, headline: true, skills: true } },
} satisfies Prisma.DeveloperDossierSelect;

export type DeveloperDossierView = Prisma.DeveloperDossierGetPayload<{ select: typeof selection }>;
type ReviewDecision = "approved" | "needs_changes" | "restricted";

export function hasMinimalDeveloperProfile(user: DeveloperDossierView["user"]) {
  return Boolean(user.name.trim() && user.headline?.trim() && user.skills.some((value) => value.trim()));
}

export function missingDossierRequirements(dossier: DeveloperDossierView, policy: DeveloperPolicy) {
  const missing: ("email" | "business" | "profile" | "acceptances")[] = [];
  if (!dossier.emailConfirmedAt) missing.push("email");
  if (dossier.professionalStatus === "none" || !dossier.country || !dossier.businessIdentifier ||
      !dossier.businessName || !dossier.legalForm || dossier.employmentCompatible === false ||
      (dossier.professionalStatus === "company" && !dossier.representsCompany)) missing.push("business");
  if (!hasMinimalDeveloperProfile(dossier.user)) missing.push("profile");
  if (requiredDeveloperAcceptances(policy).some((required) => !dossier.acceptances.some(
    (accepted) => accepted.document === required.document && accepted.version === required.version,
  ))) missing.push("acceptances");
  return missing;
}

export async function lockDeveloper(tx: Prisma.TransactionClient, userId: string) {
  const [row] = await tx.$queryRaw<{ email: string }[]>`
    SELECT email FROM "User" WHERE id = ${userId} AND role = 'developer' FOR NO KEY UPDATE
  `;
  return row;
}

export async function developerEligibility(db: Prisma.TransactionClient, userId: string, policy = developerPolicy()): Promise<DeveloperEligibility> {
  if (!policy) return "unavailable";
  const dossier = await db.developerDossier.findUnique({ where: { userId }, select: selection });
  return dossier?.state === "approved" && !missingDossierRequirements(dossier, policy).length ? "eligible" : "incomplete";
}

export function isDeveloperReviewer(userId: string, env = process.env) {
  return Boolean(env.DEVELOPER_REVIEWER_IDS?.split(",").some((id) => id.trim() === userId));
}

export function developerDossierService(db: PrismaClient, policy: DeveloperPolicy, now = () => new Date()) {
  const required = requiredDeveloperAcceptances(policy);
  const latestReview = { orderBy: [{ reviewedAt: "desc" }, { id: "desc" }], take: 1, select: { reason: true, decision: true } } as const;
  const dossierFor = (client: Prisma.TransactionClient, userId: string) =>
    client.developerDossier.findUnique({ where: { userId }, select: selection });

  return {
    async read(userId: string) {
      return db.developerDossier.findUnique({
        where: { userId }, select: { ...selection, reviews: { ...latestReview, orderBy: [...latestReview.orderBy] } },
      });
    },
    async saveBusiness(userId: string, input: unknown) {
      const result = businessSchema.safeParse(input);
      if (!result.success) {
        return { status: "invalid_input", fields: z.flattenError(result.error).fieldErrors } as const;
      }
      const { revision, ...fields } = result.data;
      const professional = fields.professionalStatus !== "none";
      const domestic = fields.professionalStatus === "company" || fields.professionalStatus === "independent";
      const normalized = {
        ...fields,
        country: domestic ? "France" : fields.country,
        businessIdentifier: professional ? (domestic ? fields.businessIdentifier?.replace(/\s/g, "") ?? null : fields.businessIdentifier) : null,
        businessName: professional ? fields.businessName : null,
        legalForm: professional ? fields.legalForm : null,
        representsCompany: fields.professionalStatus === "company" && fields.representsCompany,
      };
      return db.$transaction(async (tx) => {
        if (!await lockDeveloper(tx, userId)) return { status: "not_found" } as const;
        const current = await dossierFor(tx, userId);
        if (current?.state === "restricted") return { status: "restricted" } as const;
        if ((current?.revision ?? 0) !== revision) return { status: "conflict" } as const;
        const changed = Boolean(current && businessKeys.some((key) => current[key] !== normalized[key]));
        await tx.developerDossier.upsert({
          where: { userId },
          create: { userId, ...normalized, revision: 1 },
          update: {
            ...normalized, revision: { increment: 1 },
            ...(changed ? { state: "draft", submittedAt: null } : {}),
          },
        });
        return { status: "saved" } as const;
      });
    },
    async saveAcceptances(userId: string, documents: string[], versions: DeveloperPolicy) {
      if (versions.terms !== policy.terms || versions.commitments !== policy.commitments) return { status: "conflict" } as const;
      const accepted = required.filter(({ document }) => documents.includes(document));
      if (!accepted.length) return { status: "invalid_input" } as const;
      return db.$transaction(async (tx) => {
        if (!await lockDeveloper(tx, userId)) return { status: "not_found" } as const;
        const current = await dossierFor(tx, userId);
        if (current?.state === "restricted") return { status: "restricted" } as const;
        await tx.developerDossier.upsert({ where: { userId }, create: { userId }, update: {} });
        await tx.developerAcceptance.createMany({ data: accepted.map((row) => ({ userId, ...row })), skipDuplicates: true });
        return { status: "saved" } as const;
      });
    },
    async requestEmail(userId: string, delivery: { transport: EmailTransport; appUrl: URL } | null) {
      if (!delivery) return { status: "unavailable" } as const;
      const token = newAccountSecret();
      const tokenHash = digestAccountSecret(token);
      const result = await db.$transaction(async (tx) => {
        const account = await lockDeveloper(tx, userId);
        if (!account) return { status: "not_found" } as const;
        const current = await dossierFor(tx, userId);
        if (current?.emailConfirmedAt) return { status: "already_confirmed" } as const;
        const at = now();
        const existing = await tx.developerEmailChallenge.findUnique({ where: { userId }, select: { requestedAt: true } });
        if (existing && at.getTime() - existing.requestedAt.getTime() < challengeInterval) return { status: "rate_limited" } as const;
        await tx.developerDossier.upsert({ where: { userId }, create: { userId }, update: {} });
        const challenge = { tokenHash, requestedAt: at, expiresAt: new Date(at.getTime() + challengeLifetime) };
        await tx.developerEmailChallenge.upsert({ where: { userId }, create: { userId, ...challenge }, update: challenge });
        return { status: "ready", email: account.email } as const;
      });
      if (result.status !== "ready") return result;
      const link = new URL(`${developerDossierPath}/email`, delivery.appUrl);
      link.searchParams.set("jeton", token);
      try {
        await delivery.transport.send(developerConfirmationEmail(result.email, link));
      } catch {
        console.error("[dossier développeur] Envoi du lien de confirmation impossible.");
        await db.developerEmailChallenge.deleteMany({ where: { userId, tokenHash } });
        return { status: "unavailable" } as const;
      }
      return { status: "sent" } as const;
    },
    async confirmEmail(userId: string, token: string) {
      if (!/^[\w-]{43}$/.test(token)) return { status: "invalid_token" } as const;
      return db.$transaction(async (tx) => {
        if (!await lockDeveloper(tx, userId)) return { status: "invalid_token" } as const;
        const at = now();
        const removed = await tx.developerEmailChallenge.deleteMany({
          where: { userId, tokenHash: digestAccountSecret(token), expiresAt: { gt: at } },
        });
        if (removed.count !== 1) return { status: "invalid_token" } as const;
        await tx.developerDossier.update({ where: { userId }, data: { emailConfirmedAt: at } });
        return { status: "confirmed" } as const;
      });
    },
    async submit(userId: string, revision: number) {
      return db.$transaction(async (tx) => {
        if (!await lockDeveloper(tx, userId)) return { status: "not_found" } as const;
        const dossier = await dossierFor(tx, userId);
        if (!dossier || missingDossierRequirements(dossier, policy).length) return { status: "incomplete" } as const;
        if (dossier.revision !== revision) return { status: "conflict" } as const;
        if (dossier.state !== "draft" && dossier.state !== "needs_changes") return { status: "invalid_state" } as const;
        await tx.developerDossier.update({
          where: { userId }, data: { state: "pending", submittedAt: now(), revision: { increment: 1 } },
        });
        return { status: "submitted" } as const;
      });
    },
    async reviewQueue(reviewerId: string, after?: string) {
      if (!isDeveloperReviewer(reviewerId)) return null;
      const rows = await db.developerDossier.findMany({
        where: { userId: { not: reviewerId }, state: { not: "draft" } },
        orderBy: [{ state: "asc" }, { submittedAt: "desc" }, { userId: "asc" }], take: 51,
        ...(after && idSchema.safeParse(after).success ? { cursor: { userId: after }, skip: 1 } : {}),
        select: { userId: true, submittedAt: true, state: true, user: { select: { name: true } } },
      });
      const items = rows.slice(0, 50);
      return { items, next: rows.length > items.length ? items.at(-1)?.userId : undefined };
    },
    async readForReview(reviewerId: string, userId: string) {
      if (!isDeveloperReviewer(reviewerId) || reviewerId === userId || !idSchema.safeParse(userId).success) return null;
      return db.developerDossier.findUnique({
        where: { userId, state: { not: "draft" } },
        select: { ...selection, reviews: { orderBy: [{ reviewedAt: "desc" }, { id: "desc" }], take: 50 } },
      });
    },
    async review(reviewerId: string, userId: string, revision: number, decision: ReviewDecision, input: unknown) {
      if (!isDeveloperReviewer(reviewerId) || reviewerId === userId || !idSchema.safeParse(userId).success) {
        return { status: "not_found" } as const;
      }
      const result = z.object({
        reason: z.string().trim().min(1).max(600), source: shortText, reference: shortText,
      }).safeParse(input);
      if (!result.success || decision === "approved" && (!result.data.source || !result.data.reference)) {
        return { status: "invalid_input" } as const;
      }
      return db.$transaction(async (tx) => {
        if (!await lockDeveloper(tx, userId)) return { status: "not_found" } as const;
        const dossier = await dossierFor(tx, userId);
        if (!dossier) return { status: "not_found" } as const;
        if (dossier.revision !== revision) return { status: "conflict" } as const;
        if (decision === "approved" && (dossier.state !== "pending" || missingDossierRequirements(dossier, policy).length) ||
          dossier.state === "draft") return { status: "invalid_state" } as const;
        await tx.developerReview.create({ data: { userId, reviewerId, revision, decision, ...result.data, reviewedAt: now() } });
        await tx.developerDossier.update({ where: { userId }, data: { state: decision, revision: { increment: 1 } } });
        return { status: "reviewed" } as const;
      });
    },
  };
}
