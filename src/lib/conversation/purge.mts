import { timingSafeEqual } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { deleteProjects } from "./project-service.mts";
import { guestSessionLifetime } from "./guest-session.mts";

export function allowsPurge(authorization: string | null, secret: string | undefined) {
  if (!secret || !authorization) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(authorization);
  return expected.length === received.length && timingSafeEqual(expected, received);
}

export function purgeExpiredWhatsApp(db: PrismaClient, now = new Date()) {
  const cutoff = new Date(now.getTime() - guestSessionLifetime);
  return db.$transaction(async (tx) => {
    const projects = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT p.id FROM "Project" p JOIN "Conversation" c ON c."projectId" = p.id
      WHERE p."ownerId" IS NULL AND c."lastActivityAt" <= ${cutoff}
        AND EXISTS (SELECT 1 FROM "ConversationMessage" m WHERE m."conversationId" = c.id AND m.channel = 'whatsapp')
      ORDER BY p.id LIMIT 100 FOR UPDATE OF p, c SKIP LOCKED
    `;
    await deleteProjects(tx, projects.map(({ id }) => id));
    return { deleted: projects.length };
  });
}
