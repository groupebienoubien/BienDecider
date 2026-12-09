import { Prisma, type PrismaClient } from "@prisma/client";
import { z } from "zod";
import { attachGuestProjects, deleteProjects } from "../conversation/project-service.mts";
import { passwordResetEmail } from "../email/templates.ts";
import type { EmailTransport } from "../email/transport.ts";
import { hashPassword, validPasswordLength, verifyPassword } from "./password.ts";
import { createSession, digestAccountSecret, newAccountSecret, revokeUserSessions } from "./session.ts";
import { blockedUntil, lockLoginKey, recordLoginFailure, resetLoginFailures } from "./throttle.ts";

const termsVersion = "terms-poc-v1";
const resetLifetime = 60 * 60 * 1000;
const dummyHash = `scrypt$15$8$1$${Buffer.alloc(16).toString("base64url")}$${Buffer.alloc(64).toString("base64url")}`;
const emailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email("Saisissez une adresse e-mail valide."));
const passwordSchema = z.string().refine(validPasswordLength, "Le mot de passe doit comporter entre 8 et 200 caractères.");
const nameSchema = z.string().trim().min(1, "Saisissez votre nom ou pseudonyme.").max(100);
const developerSkills = z.array(z.string().trim().min(1).max(80)).min(1, "Saisissez au moins une compétence.").max(30);
const loginSchema = z.object({ email: emailSchema, password: z.string().max(800) });
const profileText = z.string().trim().max(200).optional();
const profileSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  headline: profileText,
  skills: z.array(z.string()).optional(),
  location: profileText,
  experience: profileText,
  availability: profileText,
  approach: profileText,
});

export const credentialsSchema = z.object({ email: emailSchema, password: passwordSchema });
export const registrationSchema = z.discriminatedUnion("role", [
  credentialsSchema.extend({
    role: z.literal("entrepreneur"), name: nameSchema, termsAccepted: z.literal(true, "Acceptez les conditions pour continuer."),
  }),
  credentialsSchema.extend({
    role: z.literal("developer"), name: nameSchema, termsAccepted: z.literal(true, "Acceptez les conditions pour continuer."),
    headline: z.string().trim().max(200).optional(), skills: developerSkills,
  }),
]);

function isDuplicateEmail(error: unknown) {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") return false;
  const { target, driverAdapterError } = error.meta ?? {};
  if (target === "User_email_key" || (Array.isArray(target) && target.includes("email"))) return true;
  const constraint = z.union([
    z.object({ index: z.literal("User_email_key") }),
    z.object({ fields: z.tuple([z.literal("email")]) }),
  ]);
  return z.object({ cause: z.object({ table: z.literal("User"), constraint }) }).safeParse(driverAdapterError).success;
}

export type SignInOptions = { guestSecret?: string; device?: string | null };

export function accountService(db: PrismaClient) {
  async function openAccountSession(tx: Prisma.TransactionClient, user: { id: string; role: string }, now: Date, options: SignInOptions) {
    const attached = user.role === "entrepreneur" && options.guestSecret
      ? await attachGuestProjects(tx, options.guestSecret, user.id, now)
      : 0;
    await tx.monitoringEvent.create({ data: { type: "login_success", userId: user.id, device: options.device ?? null, createdAt: now } });
    return { session: await createSession(tx, user.id, now), attached };
  }

  return {
    async register(input: unknown, options: SignInOptions = {}) {
      const parsed = registrationSchema.safeParse(input);
      if (!parsed.success) return { status: "invalid_input", fields: z.flattenError(parsed.error).fieldErrors } as const;
      const data = parsed.data;
      const passwordHash = await hashPassword(data.password);
      try {
        return await db.$transaction(async (tx) => {
          const user = await tx.user.create({
            data: {
              name: data.name, email: data.email, role: data.role, passwordHash,
              ...(data.role === "developer" ? { headline: data.headline || null, skills: data.skills } : {}),
              consents: { create: { type: "terms", textVersion: termsVersion, decision: "granted" } },
            },
            select: { id: true, role: true },
          });
          return { status: "authenticated", user, ...await openAccountSession(tx, user, new Date(), options) } as const;
        });
      } catch (error) {
        if (isDuplicateEmail(error)) return { status: "duplicate_email" } as const;
        throw error;
      }
    },

    async login(input: unknown, options: SignInOptions = {}) {
      const parsed = loginSchema.safeParse(input);
      if (!parsed.success) return { status: "invalid_input", fields: z.flattenError(parsed.error).fieldErrors } as const;
      const { email, password } = parsed.data;
      return db.$transaction(async (tx) => {
        await lockLoginKey(tx, email);
        const now = new Date();
        const blocked = await blockedUntil(tx, email, now);
        if (blocked) {
          await tx.monitoringEvent.create({ data: { type: "login_failure", device: options.device ?? null, createdAt: now } });
          return { status: "blocked", until: blocked } as const;
        }

        const user = await tx.user.findUnique({
          where: { email }, select: { id: true, role: true, passwordHash: true },
        });
        const valid = await verifyPassword(password, user?.passwordHash ?? dummyHash);
        if (!user || !valid) {
          await tx.monitoringEvent.create({ data: { type: "login_failure", device: options.device ?? null, createdAt: now } });
          const until = await recordLoginFailure(tx, email, now);
          return until ? { status: "blocked", until } as const : { status: "invalid_credentials" } as const;
        }

        // Synchronize session creation with password changes and resets.
        const [current] = await tx.$queryRaw<{ passwordHash: string }[]>`
          SELECT "passwordHash" FROM "User" WHERE id = ${user.id} FOR UPDATE
        `;
        if (current?.passwordHash !== user.passwordHash) return { status: "invalid_credentials" } as const;
        await resetLoginFailures(tx, email);
        return {
          status: "authenticated", user: { id: user.id, role: user.role },
          ...await openAccountSession(tx, user, now, options),
        } as const;
      });
    },

    async requestReset(input: unknown, delivery: { transport: EmailTransport; appUrl: URL } | null) {
      const parsed = emailSchema.safeParse(input);
      if (!parsed.success) return { status: "invalid_email" } as const;
      if (!delivery) return { status: "unavailable" } as const;
      await db.monitoringEvent.create({ data: { type: "password_reset_requested" } });
      const token = newAccountSecret();
      const tokenHash = digestAccountSecret(token);
      const user = await db.$transaction(async (tx) => {
        const [account] = await tx.$queryRaw<{ id: string; email: string }[]>`
          SELECT id, email FROM "User" WHERE email = ${parsed.data} FOR UPDATE
        `;
        if (!account) return null;
        await tx.passwordResetToken.create({
          data: { userId: account.id, tokenHash, expiresAt: new Date(Date.now() + resetLifetime) },
        });
        return account;
      });
      if (user) {
        const resetUrl = new URL("/reinitialiser", delivery.appUrl);
        resetUrl.searchParams.set("jeton", token);
        try {
          await delivery.transport.send(passwordResetEmail(user.email, resetUrl));
        } catch {
          // A delivery error must not reveal that the account exists.
          console.error("[comptes] Réinitialisation : envoi de l’e-mail impossible.");
          await db.passwordResetToken.deleteMany({ where: { tokenHash } });
        }
      }
      return { status: "accepted" } as const;
    },

    async resetPassword(token: string, password: string) {
      if (!validPasswordLength(password)) return { status: "invalid_password" } as const;
      if (!/^[\w-]{43}$/.test(token)) return { status: "invalid_token" } as const;
      const tokenHash = digestAccountSecret(token);
      const reset = await db.passwordResetToken.findUnique({
        where: { tokenHash, usedAt: null, expiresAt: { gt: new Date() } },
        select: { userId: true },
      });
      if (!reset) return { status: "invalid_token" } as const;
      const passwordHash = await hashPassword(password);
      return db.$transaction(async (tx) => {
        const [user] = await tx.$queryRaw<{ id: string; role: "entrepreneur" | "developer"; email: string }[]>`
          SELECT id, role, email FROM "User" WHERE id = ${reset.userId} FOR UPDATE
        `;
        if (!user) return { status: "invalid_token" } as const;
        const now = new Date();
        const consumed = await tx.passwordResetToken.updateMany({
          where: { tokenHash, usedAt: null, expiresAt: { gt: now } }, data: { usedAt: now },
        });
        if (consumed.count !== 1) return { status: "invalid_token" } as const;
        await tx.user.update({ where: { id: user.id }, data: { passwordHash } });
        await tx.passwordResetToken.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: now } });
        await revokeUserSessions(tx, user.id, now);
        return { status: "authenticated", user, session: await createSession(tx, user.id, now) } as const;
      });
    },

    async updateProfile(userId: string, input: unknown, currentPassword: string) {
      const parsed = profileSchema.safeParse(input);
      if (!parsed.success) return { status: "invalid_input", fields: z.flattenError(parsed.error).fieldErrors } as const;
      const { name, email, headline, skills, location, experience, availability, approach } = parsed.data;
      const user = await db.user.findUnique({ where: { id: userId }, select: { email: true, role: true, passwordHash: true } });
      if (!user) return { status: "not_found" } as const;
      const changesEmail = user.email !== email;
      if (changesEmail && !await verifyPassword(currentPassword, user.passwordHash)) {
        return { status: "invalid_credentials" } as const;
      }
      const developer = user.role === "developer" ? developerSkills.safeParse(skills) : undefined;
      if (developer && !developer.success) {
        return { status: "invalid_input", fields: { skills: developer.error.issues.map(({ message }) => message) } } as const;
      }
      try {
        return await db.$transaction(async (tx) => {
          const updated = await tx.user.updateMany({
            where: { id: userId, email: user.email, ...(changesEmail ? { passwordHash: user.passwordHash } : {}) },
            data: {
              name, email,
              ...(developer ? {
                headline: headline || null, skills: developer.data, location: location || null,
                experience: experience || null, availability: availability || null, approach: approach || null,
              } : {}),
            },
          });
          if (updated.count !== 1) return { status: "conflict" } as const;
          if (changesEmail) {
            await tx.passwordResetToken.updateMany({
              where: { userId, usedAt: null }, data: { usedAt: new Date() },
            });
            if (user.role === "developer") {
              await tx.developerEmailChallenge.deleteMany({ where: { userId } });
              await tx.developerDossier.updateMany({
                where: { userId }, data: { emailConfirmedAt: null, revision: { increment: 1 } },
              });
            }
          }
          return { status: "updated" } as const;
        });
      } catch (error) {
        if (isDuplicateEmail(error)) return { status: "duplicate_email" } as const;
        throw error;
      }
    },

    async updateNotifications(userId: string, notifyByEmail: boolean) {
      const updated = await db.user.updateMany({ where: { id: userId }, data: { notifyByEmail } });
      return { status: updated.count === 1 ? "updated" : "not_found" } as const;
    },

    async changePassword(userId: string, sessionId: string, currentPassword: string, password: string) {
      if (!validPasswordLength(password)) return { status: "invalid_password" } as const;
      const user = await db.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
      if (!user || !await verifyPassword(currentPassword, user.passwordHash)) return { status: "invalid_credentials" } as const;
      const passwordHash = await hashPassword(password);
      return db.$transaction(async (tx) => {
        const updated = await tx.user.updateMany({
          where: { id: userId, passwordHash: user.passwordHash }, data: { passwordHash },
        });
        if (updated.count !== 1) return { status: "invalid_credentials" } as const;
        const now = new Date();
        await tx.passwordResetToken.updateMany({ where: { userId, usedAt: null }, data: { usedAt: now } });
        await revokeUserSessions(tx, userId, now, sessionId);
        return { status: "updated" } as const;
      });
    },

    async deleteAccount(userId: string, password: string) {
      const user = await db.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
      if (!user || !await verifyPassword(password, user.passwordHash)) return { status: "invalid_credentials" } as const;
      return db.$transaction(async (tx) => {
        const [locked] = await tx.$queryRaw<{ passwordHash: string }[]>`
          SELECT "passwordHash" FROM "User" WHERE id = ${userId} FOR UPDATE
        `;
        if (locked?.passwordHash !== user.passwordHash) return { status: "invalid_credentials" } as const;
        const projects = await tx.$queryRaw<{ id: string }[]>`
          SELECT id FROM "Project" WHERE "ownerId" = ${userId} ORDER BY id FOR UPDATE
        `;
        await deleteProjects(tx, projects.map(({ id }) => id));
        // Sessions, reset tokens and consents cascade with the user.
        await tx.user.delete({ where: { id: userId } });
        return { status: "deleted" } as const;
      });
    },
  };
}
