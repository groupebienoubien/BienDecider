import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { projectService } from "../conversation/project-service.mts";
import type { EmailMessage } from "../email/transport.ts";
import { accountService } from "./account-service.ts";
import { digestAccountSecret, readSession, renewSession, revokeSession } from "./session.ts";

const databaseUrl = process.env.CONVERSATION_TEST_DATABASE_URL;

test("enforces case-insensitive registration, throttling, and single-use password reset", {
  skip: databaseUrl ? false : "Requires a disposable, migrated PostgreSQL database.",
}, async () => {
  assert.ok(databaseUrl);
  assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(new URL(databaseUrl).hostname));
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
  const service = accountService(db);
  const email = `account-${randomUUID()}@example.org`;
  const password = "Mot de passe initial";
  const registration = { email, password, name: "Test", role: "entrepreneur", termsAccepted: true };
  const sent: EmailMessage[] = [];
  const delivery = {
    transport: { async send(message: EmailMessage) { sent.push(message); } },
    appUrl: new URL("https://example.org"),
  };
  try {
    const user = await service.register(registration);
    assert.equal(user.status, "authenticated");
    assert.deepEqual(await service.register({ ...registration, email: email.toUpperCase() }), {
      status: "duplicate_email",
    });
    const firstUse = new Date(user.session.expiresAt.getTime() - 30 * 24 * 60 * 60 * 1000);
    assert.ok(await readSession(db, user.session.secret, firstUse));
    assert.equal(await renewSession(db, user.session.secret, firstUse), null);
    const later = new Date(firstUse.getTime() + 60 * 60 * 1000);
    const renewed = await renewSession(db, user.session.secret, later);
    assert.ok(renewed && renewed > user.session.expiresAt);
    assert.equal(await renewSession(db, user.session.secret, later), null);
    assert.equal(await readSession(db, user.session.secret, renewed), null);

    for (let attempt = 1; attempt <= 5; attempt++) {
      const result = await service.login({ email, password: "wrong" });
      assert.equal(result.status, attempt === 5 ? "blocked" : "invalid_credentials");
    }
    const blocked = await service.login({ email: email.toUpperCase(), password });
    assert.equal(blocked.status, "blocked");
    assert.ok(blocked.until.getTime() - Date.now() > 14 * 60 * 1000);
    await db.authThrottle.update({
      where: { keyHash: digestAccountSecret(email) },
      data: { blockedUntil: new Date(0), windowStart: new Date(0) },
    });
    const another = await service.login({ email, password });
    assert.equal(another.status, "authenticated");

    const unknown = await service.requestReset(`unknown-${email}`, delivery);
    assert.deepEqual(await service.requestReset(email, delivery), unknown);
    assert.equal(sent.length, 1);
    const token = sent[0].text.match(/jeton=([\w-]+)/)?.[1];
    assert.ok(token);
    const passwordAfterReset = "Mot de passe modifié";
    const attempts = await Promise.all([
      service.resetPassword(token, passwordAfterReset), service.resetPassword(token, passwordAfterReset),
    ]);
    assert.deepEqual(attempts.map(({ status }) => status).sort(), ["authenticated", "invalid_token"]);
    assert.equal(await readSession(db, user.session.secret, new Date()), null);
    assert.equal(await readSession(db, another.session.secret, new Date()), null);
    assert.equal((await service.login({ email, password })).status, "invalid_credentials");
    const current = await service.login({ email, password: passwordAfterReset });
    assert.equal(current.status, "authenticated");
    await revokeSession(db, current.session.secret, new Date());
    assert.equal(await readSession(db, current.session.secret, new Date()), null);
  } finally {
    try {
      await db.user.deleteMany({ where: { email } });
      await db.authThrottle.deleteMany({ where: { keyHash: digestAccountSecret(email) } });
    } finally {
      await db.$disconnect();
    }
  }
});

test("protects e-mail changes and keeps only the current session after a password change", {
  skip: databaseUrl ? false : "Requires a disposable, migrated PostgreSQL database.",
}, async () => {
  assert.ok(databaseUrl);
  assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(new URL(databaseUrl).hostname));
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
  const service = accountService(db);
  const email = `dev-${randomUUID()}@example.org`;
  const other = `other-${randomUUID()}@example.org`;
  const moved = `moved-${randomUUID()}@example.org`;
  const password = "Mot de passe initial";
  const base = { password, name: "Dev", role: "developer", skills: ["React"], termsAccepted: true };
  try {
    const dev = await service.register({ ...base, email });
    const taken = await service.register({ ...base, email: other });
    assert.equal(dev.status, "authenticated");
    assert.equal(taken.status, "authenticated");
    const userId = dev.user.id;
    const profile = { name: "Dev renommé", email, headline: "Accroche", skills: ["React", "Node"] };
    assert.equal((await service.updateProfile(userId, profile, "")).status, "updated");
    assert.deepEqual((await db.user.findUniqueOrThrow({ where: { id: userId } })).skills, ["React", "Node"]);
    assert.equal((await service.updateProfile(userId, { ...profile, skills: [] }, "")).status, "invalid_input");
    assert.equal((await service.updateProfile(userId, { ...profile, email: moved }, "faux")).status, "invalid_credentials");
    assert.equal((await service.updateProfile(userId, { ...profile, email: other }, password)).status, "duplicate_email");
    assert.equal((await service.updateProfile(userId, { ...profile, email: moved }, password)).status, "updated");
    assert.equal((await service.updateNotifications(userId, false)).status, "updated");

    const second = await service.login({ email: moved, password });
    assert.equal(second.status, "authenticated");
    assert.equal((await service.changePassword(userId, dev.session.id, "faux", "Nouveau mot de passe")).status, "invalid_credentials");
    assert.equal((await service.changePassword(userId, dev.session.id, password, "Nouveau mot de passe")).status, "updated");
    assert.ok(await readSession(db, dev.session.secret, new Date()));
    assert.equal(await readSession(db, second.session.secret, new Date()), null);
    assert.equal((await service.login({ email: moved, password: "Nouveau mot de passe" })).status, "authenticated");
  } finally {
    try {
      await db.user.deleteMany({ where: { email: { in: [email, other, moved] } } });
    } finally {
      await db.$disconnect();
    }
  }
});

test("attaches guest projects to an entrepreneur only, isolates owners and deletes in cascade", {
  skip: databaseUrl ? false : "Requires a disposable, migrated PostgreSQL database.",
}, async () => {
  assert.ok(databaseUrl);
  assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(new URL(databaseUrl).hostname));
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
  const service = accountService(db);
  const projects = projectService(db, { env: { COMPANION_ENGINE: "rules" } });
  const emails = ["owner", "rival", "dev"].map((name) => `${name}-${randomUUID()}@example.org`);
  const [ownerEmail, rivalEmail, devEmail] = emails;
  const password = "Mot de passe initial";
  const terms = { password, termsAccepted: true };
  const expiresAt = new Date(Date.now() + 60_000);
  const hello = (key: string, version = 0) => ({
    content: { kind: "text", text: "Bonjour" }, expectedProjectVersion: version, idempotencyKey: key,
  }) as const;
  try {
    const guestProject = await projects.create(null, expiresAt);
    const secret = guestProject.issuedSecret;
    assert.ok(secret);
    const guest = { kind: "guest", secret } as const;
    assert.equal((await projects.submit(guest, guestProject.conversationId, hello("guest-1"))).status, "processed");

    const dev = await service.register({ ...terms, email: devEmail, name: "Dev", role: "developer", skills: ["React"] }, { guestSecret: secret });
    assert.equal(dev.status, "authenticated");
    assert.equal(dev.attached, 0, "a developer attaches nothing");
    assert.equal((await projects.read(guest, guestProject.conversationId)).status, "resumed");

    const owner = await service.register({ ...terms, email: ownerEmail, name: "Owner", role: "entrepreneur" }, { guestSecret: secret });
    assert.equal(owner.status, "authenticated");
    assert.equal(owner.attached, 1);
    const ownerActor = { kind: "user", userId: owner.user.id } as const;
    assert.deepEqual(await projects.read(guest, guestProject.conversationId), { status: "not_found" });
    assert.equal(await projects.latestFor(guest), null);
    const attached = await projects.read(ownerActor, guestProject.conversationId);
    assert.equal(attached.status, "resumed");
    if (attached.status !== "resumed") assert.fail();
    assert.equal(attached.messages.length, 2, "the conversation follows the project");
    const stored = await db.project.findUniqueOrThrow({ where: { id: guestProject.projectId } });
    assert.deepEqual([stored.ownerId, stored.anonymousSessionId], [owner.user.id, null]);
    const version = await db.projectVersion.findFirstOrThrow({
      where: { projectId: guestProject.projectId, cause: "attached_to_account" },
    });
    assert.deepEqual([version.actorId, version.number, version.previousNumber], [owner.user.id, stored.version, stored.version - 1]);
    const again = await service.login({ email: ownerEmail, password }, { guestSecret: secret });
    assert.equal(again.status === "authenticated" && again.attached, 0, "the guest session is no longer usable");

    const created = await projects.create(ownerActor, expiresAt);
    assert.equal(created.issuedSecret, undefined);
    assert.equal(created.expiresAt, null);
    assert.equal((await projects.submit(ownerActor, created.conversationId, hello("owner-1"))).status, "processed");
    assert.deepEqual((await projects.listOwned(owner.user.id)).map(({ projectId }) => projectId).sort(),
      [guestProject.projectId, created.projectId].sort());

    const rival = await service.register({ ...terms, email: rivalEmail, name: "Rival", role: "entrepreneur" });
    assert.equal(rival.status, "authenticated");
    const rivalActor = { kind: "user", userId: rival.user.id } as const;
    const otherGuest = await projects.create(null, expiresAt);
    assert.ok(otherGuest.issuedSecret);
    for (const intruder of [rivalActor, { kind: "guest", secret: otherGuest.issuedSecret } as const]) {
      assert.deepEqual(await projects.read(intruder, created.conversationId), { status: "not_found" });
      assert.deepEqual(await projects.submit(intruder, created.conversationId, hello("intrusion", 1)), { status: "not_found" });
    }
    assert.deepEqual(await projects.read(rivalActor, otherGuest.conversationId), { status: "not_found" });
    assert.deepEqual(await projects.listOwned(rival.user.id), []);
    assert.deepEqual(await projects.deleteOwned(rival.user.id, created.projectId), { status: "not_found" });

    assert.deepEqual(await projects.deleteOwned(owner.user.id, created.projectId), { status: "deleted" });
    assert.equal(await db.conversation.count({ where: { projectId: created.projectId } }), 0);
    assert.equal(await db.projectField.count({ where: { projectId: created.projectId } }), 0);

    assert.deepEqual(await service.deleteAccount(owner.user.id, "faux"), { status: "invalid_credentials" });
    assert.deepEqual(await service.deleteAccount(owner.user.id, password), { status: "deleted" });
    assert.equal(await db.project.count({ where: { id: guestProject.projectId } }), 0);
    assert.equal(await db.conversationMessage.count({ where: { conversationId: guestProject.conversationId } }), 0);
    assert.equal(await db.userSession.count({ where: { userId: owner.user.id } }), 0);
    assert.equal(await db.consent.count({ where: { userId: owner.user.id } }), 0);
    assert.equal(await readSession(db, owner.session.secret, new Date()), null);
  } finally {
    try {
      await db.user.deleteMany({ where: { email: { in: emails } } });
    } finally {
      await db.$disconnect();
    }
  }
});