import { createHmac, randomInt } from "node:crypto";
import { Prisma, type PrismaClient } from "@prisma/client";

const linkLifetime = 10 * 60 * 1000;
const attemptWindow = 15 * 60 * 1000;
const attemptLimit = 5;

export const CHANNEL_LINK_CONSENT = {
  textVersion: "channel-link-v1",
  text: "Je consens à associer à mon compte BienDecider le numéro de téléphone qui enverra le code de liaison. Je comprends que ce numéro pourra reprendre mes projets dans la simulation WhatsApp locale.",
} as const;

export function channelHashKey(env: NodeJS.ProcessEnv = process.env) {
  const key = env.CHANNEL_IDENTITY_HASH_KEY;
  return key && key.length >= 32 ? key : undefined;
}

export function hashChannelIdentity(value: string, key: string) {
  return createHmac("sha256", key).update(value).digest("hex");
}

function hashLinkCode(code: string, key: string) {
  return createHmac("sha256", key).update(`channel-link:${code}`).digest("hex");
}

export function channelLinkAttemptHash(externalIdHash: string, key: string) {
  return createHmac("sha256", key).update(`channel-link-attempt:${externalIdHash}`).digest("hex");
}

async function lockAttempts(tx: Prisma.TransactionClient, keyHash: string) {
  const key = Buffer.from(keyHash, "hex").readBigInt64BE();
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${key}::bigint)`;
}

async function recordAttempt(tx: Prisma.TransactionClient, keyHash: string, now: Date) {
  const row = await tx.authThrottle.findUnique({ where: { keyHash } });
  if (row?.blockedUntil && row.blockedUntil > now) return row.blockedUntil;

  const sameWindow = row && now.getTime() - row.windowStart.getTime() < attemptWindow;
  const failures = sameWindow ? row.failures + 1 : 1;
  const blockedUntil = failures >= attemptLimit ? new Date(now.getTime() + attemptWindow) : null;
  await tx.authThrottle.upsert({
    where: { keyHash },
    create: { keyHash, failures, windowStart: sameWindow ? row.windowStart : now, blockedUntil },
    update: { failures, windowStart: sameWindow ? row.windowStart : now, blockedUntil },
  });
  return blockedUntil;
}

export function channelLinkService(db: PrismaClient, env: NodeJS.ProcessEnv = process.env) {
  return {
    async issueCode(userId: string, consented: boolean) {
      if (!consented) return { status: "consent_required" } as const;
      const key = channelHashKey(env);
      if (!key) return { status: "unavailable" } as const;

      const now = new Date();
      const result = await db.$transaction(async (tx) => {
        await lockAttempts(tx, hashChannelIdentity("channel-link-code-allocation", key));
        const [user] = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE
        `;
        if (!user) return { status: "not_found" } as const;

        await tx.channelLinkCode.updateMany({
          where: { userId, usedAt: null },
          data: { usedAt: now },
        });
        const consent = await tx.consent.create({
          data: {
            userId,
            type: "channel_link",
            textVersion: CHANNEL_LINK_CONSENT.textVersion,
            decision: "granted",
            recordedAt: now,
          },
          select: { id: true },
        });
        let code: string | undefined;
        for (let attempt = 0; attempt < 20; attempt++) {
          const candidate = randomInt(0, 1_000_000).toString().padStart(6, "0");
          const existing = await tx.channelLinkCode.findUnique({ where: { codeHash: hashLinkCode(candidate, key) } });
          if (!existing) { code = candidate; break; }
        }
        if (!code) throw new Error("Unable to allocate a unique channel linking code.");
        await tx.channelLinkCode.create({
          data: {
            userId,
            consentId: consent.id,
            codeHash: hashLinkCode(code, key),
            expiresAt: new Date(now.getTime() + linkLifetime),
          },
        });
        return { status: "issued", code, expiresAt: new Date(now.getTime() + linkLifetime) } as const;
      });
      return result;
    },

    async confirmCode(externalIdHash: string, code: string) {
      const key = channelHashKey(env);
      if (!key) return { status: "unavailable" } as const;
      if (!/^\d{6}$/.test(code)) return { status: "invalid_code" } as const;

      const throttleKey = channelLinkAttemptHash(externalIdHash, key);
      return db.$transaction(async (tx) => {
        await lockAttempts(tx, throttleKey);
        const now = new Date();
        const throttle = await tx.authThrottle.findUnique({ where: { keyHash: throttleKey } });
        if (throttle?.blockedUntil && throttle.blockedUntil > now) return { status: "blocked" } as const;

        const codeHash = hashLinkCode(code, key);
        const owner = await tx.channelLinkCode.findUnique({ where: { codeHash }, select: { userId: true } });
        if (owner) await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${owner.userId} FOR UPDATE`;
        await tx.$queryRaw`SELECT id FROM "ChannelLinkCode" WHERE "codeHash" = ${codeHash} FOR UPDATE`;
        const link = await tx.channelLinkCode.findUnique({
          where: { codeHash },
          include: { consent: { select: { decision: true, textVersion: true } } },
        });
        if (!link || link.usedAt || link.expiresAt <= now ||
          link.consent.decision !== "granted" || link.consent.textVersion !== CHANNEL_LINK_CONSENT.textVersion) {
          const blockedUntil = await recordAttempt(tx, throttleKey, now);
          return blockedUntil ? { status: "blocked" } as const : { status: "invalid_code" } as const;
        }

        const knownIdentity = await tx.channelIdentity.findUnique({
          where: { provider_externalIdHash: { provider: "whatsapp", externalIdHash } },
          select: { id: true },
        });
        if (knownIdentity) {
          await tx.$queryRaw`SELECT id FROM "ChannelIdentity" WHERE id = ${knownIdentity.id} FOR UPDATE`;
        }
        const identity = knownIdentity
          ? await tx.channelIdentity.findUniqueOrThrow({
            where: { id: knownIdentity.id }, select: { id: true, status: true, userId: true },
          })
          : null;
        if (identity?.status === "linked" && identity.userId !== link.userId) {
          await tx.channelLinkCode.update({ where: { id: link.id }, data: { usedAt: now } });
          return { status: "already_linked" } as const;
        }

        const linkedIdentity = identity
          ? await tx.channelIdentity.update({
            where: { id: identity.id },
            data: { userId: link.userId, status: "linked", lastSeenAt: now },
            select: { id: true },
          })
          : await tx.channelIdentity.create({
            data: { provider: "whatsapp", externalIdHash, userId: link.userId, status: "linked" },
            select: { id: true },
          });
        await tx.consent.create({
          data: {
            userId: link.userId, channelIdentityId: linkedIdentity.id, type: "channel_link",
            textVersion: CHANNEL_LINK_CONSENT.textVersion, decision: "granted",
          },
        });
        await tx.channelLinkCode.update({ where: { id: link.id }, data: { usedAt: now } });
        await tx.authThrottle.deleteMany({ where: { keyHash: throttleKey } });
        return { status: "linked" } as const;
      });
    },

    async listLinked(userId: string) {
      return db.channelIdentity.findMany({
        where: { userId, provider: "whatsapp", status: "linked" },
        select: { id: true },
        orderBy: { lastSeenAt: "desc" },
      });
    },

    async revoke(userId: string, identityId: string) {
      return db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
        const identity = await tx.channelIdentity.findFirst({
          where: { id: identityId, userId, provider: "whatsapp", status: "linked" },
          select: { id: true },
        });
        if (!identity) return { status: "not_found" } as const;

        const now = new Date();
        await tx.channelIdentity.update({
          where: { id: identity.id },
          data: { status: "revoked", userId: null },
        });
        await tx.consent.create({
          data: {
            userId,
            channelIdentityId: identity.id,
            type: "channel_link",
            textVersion: CHANNEL_LINK_CONSENT.textVersion,
            decision: "revoked",
            recordedAt: now,
          },
        });
        await tx.channelLinkCode.updateMany({
          where: { userId, usedAt: null },
          data: { usedAt: now },
        });
        return { status: "revoked" } as const;
      });
    },

    async cancelCode(userId: string) {
      return db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
        await tx.channelLinkCode.updateMany({
          where: { userId, usedAt: null }, data: { usedAt: new Date() },
        });
        return { status: "cancelled" } as const;
      });
    },

    async linkedUser(externalIdHash: string) {
      return db.channelIdentity.findUnique({
        where: { provider_externalIdHash: { provider: "whatsapp", externalIdHash } },
        select: { status: true, userId: true },
      });
    },
  };
}
