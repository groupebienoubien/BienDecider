import assert from "node:assert/strict";
import { test } from "node:test";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { guestCookieName, guestSecret } from "./guest-session.mts";
import { projectService } from "./project-service.mts";

const guest = (secret: string) => ({ kind: "guest", secret }) as const;

test("only reads a valid anonymous session cookie", () => {
  const secret = "a".repeat(43);
  assert.equal(guestSecret(new Map([[guestCookieName, { value: secret }]])), secret);
  assert.equal(guestSecret(new Map([[guestCookieName, { value: `${secret}=` }]])), undefined);
  assert.equal(guestSecret(new Map()), undefined);
});

const databaseUrl = process.env.CONVERSATION_TEST_DATABASE_URL;

test("selects the most recently active and accessible project of the guest", {
  skip: databaseUrl ? false : "Requires a disposable, migrated PostgreSQL database.",
}, async () => {
  assert.ok(databaseUrl);
  assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(new URL(databaseUrl).hostname));
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
  const service = projectService(db);
  try {
    const expiresAt = new Date(Date.now() + 60_000);
    assert.equal(await service.latestFor(guest(crypto.randomUUID())), null);
    const first = await service.create(null, expiresAt);
    assert.ok(first.issuedSecret);
    const secret = first.issuedSecret;
    const newer = await service.create(guest(secret), expiresAt);
    const stranger = await service.create(null, expiresAt);
    assert.ok(stranger.issuedSecret);
    await db.conversation.update({
      where: { id: first.conversationId },
      data: { lastActivityAt: new Date(0) },
    });
    assert.equal((await service.latestFor(guest(secret)))?.projectId, newer.projectId);
    assert.equal((await service.latestFor(guest(stranger.issuedSecret)))?.projectId, stranger.projectId);

    const result = await service.submit(guest(secret), first.conversationId, {
      content: { kind: "text", text: "Bonjour" }, expectedProjectVersion: 0, idempotencyKey: "resume-intro",
    });
    assert.equal(result.status, "processed");
    await db.conversation.update({
      where: { id: newer.conversationId }, data: { lastActivityAt: new Date(0) },
    });
    const { lastActivityAt } = await db.conversation.findUniqueOrThrow({ where: { id: first.conversationId } });
    assert.deepEqual(await service.latestFor(guest(secret)), {
      projectId: first.projectId, conversationId: first.conversationId, title: "Projet en cours de définition",
      maturity: "exploration", lastActivityAt, hasExchange: true,
    });

    await db.conversation.update({ where: { id: first.conversationId }, data: { expiresAt: new Date(0) } });
    assert.equal((await service.latestFor(guest(secret)))?.projectId, newer.projectId);
    await db.conversation.update({ where: { id: newer.conversationId }, data: { status: "closed" } });
    assert.equal(await service.latestFor(guest(secret)), null);
    const { anonymousSessionId } = await db.project.findUniqueOrThrow({ where: { id: stranger.projectId } });
    assert.ok(anonymousSessionId);
    await db.anonymousSession.update({ where: { id: anonymousSessionId }, data: { invalidatedAt: new Date() } });
    assert.equal(await service.latestFor(guest(stranger.issuedSecret)), null);
    await db.anonymousSession.update({
      where: { id: anonymousSessionId }, data: { invalidatedAt: null, expiresAt: new Date(0) },
    });
    assert.equal(await service.latestFor(guest(stranger.issuedSecret)), null);
  } finally {
    await db.$disconnect();
  }
});
