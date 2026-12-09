import assert from "node:assert/strict";
import { test } from "node:test";
import { createHash } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { projectService, deleteProjects } from "./project-service.mts";
import { workspaceService } from "./workspace-service.mts";
import { allowsPurge, purgeExpiredWhatsApp } from "./purge.mts";

const databaseUrl = process.env.CONVERSATION_TEST_DATABASE_URL;

test("cron authentication rejects absent and incorrect credentials", () => {
  assert.equal(allowsPurge(null, "local-secret"), false);
  assert.equal(allowsPurge("Bearer local-secret", undefined), false);
  assert.equal(allowsPurge("Bearer wrong-secret", "local-secret"), false);
  assert.equal(allowsPurge("Bearer local-secret", "local-secret"), true);
});

test("edits preserve facts and recap, next rules turn uses the sheet, undo restores audit and dialogue", {
  skip: databaseUrl ? false : "Requires a disposable, migrated PostgreSQL database.",
}, async () => {
  assert.ok(databaseUrl);
  assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(new URL(databaseUrl).hostname));
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
  const projects = projectService(db, { env: { COMPANION_ENGINE: "rules" } });
  const workspace = workspaceService(db);
  const projectIds: string[] = [];
  let projectId: string | undefined;
  try {
    const created = await projects.create(null, new Date(Date.now() + 60_000));
    projectId = created.projectId;
    projectIds.push(created.projectId);
    assert.ok(created.issuedSecret);
    const actor = { kind: "guest", secret: created.issuedSecret } as const;
    await db.anonymousSession.update({
      where: { secretHash: createHash("sha256").update(actor.secret).digest("hex") },
      data: { lastUsedAt: new Date(Date.now() - 2 * 60 * 60 * 1000) },
    });
    const other = await projects.create(null, new Date(Date.now() + 60_000));
    projectIds.push(other.projectId);
    assert.ok(other.issuedSecret);
    const submission = {
      content: { kind: "text", text: "Je suis plombier et je perds du temps sur mes devis." },
      expectedProjectVersion: 0, idempotencyKey: "workspace-1",
    } as const;
    await projects.submit(actor, created.conversationId, submission);
    let read = await projects.read(actor, created.conversationId);
    if (read.status !== "resumed") assert.fail();
    const first = read.facts.find((fact) => fact.field.key === "activite");
    assert.ok(first);
    const input = {
      field: { scope: "universal", key: "activite" }, lines: [String(first.value), "Chauffagiste"],
      expectedProjectVersion: read.projectVersion,
    };
    assert.deepEqual(await workspace.editField({ kind: "guest", secret: other.issuedSecret }, projectId, input), { status: "not_found" });
    await db.project.update({ where: { id: projectId }, data: { summaryValidated: true } });
    assert.equal((await workspace.editField(actor, projectId, input)).status, "updated");
    read = await projects.read(actor, created.conversationId);
    if (read.status !== "resumed") assert.fail();
    assert.ok(read.facts.some((fact) => fact.id === first.id), "unchanged fact retains its id and source");
    assert.ok(read.facts.some((fact) => fact.source.kind === "sheet" && fact.value === "Chauffagiste"));
    assert.equal(read.summaryValidated, true);
    assert.equal(read.canUndo, false);
    assert.deepEqual(read.quickActions, [], "sheet edits remove obsolete confirmation actions");
    assert.equal((await workspace.editField(actor, projectId, input)).status, "version_conflict");
    const editedVersion = read.projectVersion;
    const factsBeforeTurn = read.facts.map(({ field, value, status, source }) => ({ field, value, status, source }));
    await projects.submit(actor, created.conversationId, {
      content: { kind: "text", text: "Je prépare mes devis sur papier." }, expectedProjectVersion: editedVersion, idempotencyKey: "workspace-2",
    });
    read = await projects.read(actor, created.conversationId);
    if (read.status !== "resumed") assert.fail();
    assert.ok(read.facts.some((fact) => fact.value === "Chauffagiste"), "rules must preserve sheet changes");
    assert.doesNotMatch(read.messages.at(-1)?.content ?? "", /quelle est votre activité/i);
    const beforeUndoCount = read.messages.length;
    assert.ok(read.projectVersion > editedVersion, "the undone turn must actually modify the sheet");
    const undo = await workspace.undoLastTurn(actor, created.conversationId, { expectedProjectVersion: read.projectVersion });
    assert.equal(undo.status, "undone");
    if (undo.status !== "undone") assert.fail();
    assert.equal(undo.text, "Je prépare mes devis sur papier.");
    read = await projects.read(actor, created.conversationId);
    if (read.status !== "resumed") assert.fail();
    assert.equal(read.messages.length, beforeUndoCount - 2);
    assert.deepEqual(read.facts.map(({ field, value, status, source }) => ({ field, value, status, source })), factsBeforeTurn);
    assert.equal(await db.conversationMessage.count({ where: { conversationId: created.conversationId, undoneAt: { not: null } } }), 2);
    assert.equal((await workspace.undoLastTurn(actor, created.conversationId, { expectedProjectVersion: read.projectVersion })).status, "nothing_to_undo");
    assert.equal((await projects.submit(actor, created.conversationId, {
      ...submission, idempotencyKey: "workspace-3", expectedProjectVersion: read.projectVersion,
    })).status, "processed", "next turn keeps a fresh turn number");
    read = await projects.read(actor, created.conversationId);
    if (read.status !== "resumed") assert.fail();
    const automaticTitle = read.title;
    assert.equal((await workspace.rename(actor, projectId, { title: "  Mon   projet  ", expectedProjectVersion: read.projectVersion })).status, "updated");
    assert.equal((await db.project.findUniqueOrThrow({ where: { id: projectId } })).title, "Mon projet");
    read = await projects.read(actor, created.conversationId);
    if (read.status !== "resumed") assert.fail();
    assert.equal((await projects.latestFor(actor))?.title, "Mon projet");
    assert.equal((await workspace.rename(actor, projectId, { title: "", expectedProjectVersion: read.projectVersion })).status, "updated");
    read = await projects.read(actor, created.conversationId);
    if (read.status !== "resumed") assert.fail();
    assert.equal(read.title, automaticTitle);
    assert.equal((await projects.latestFor(actor))?.title, automaticTitle);
    assert.equal((await db.project.findUniqueOrThrow({ where: { id: projectId } })).title, null);
    const welcome = await workspace.welcomeBack(actor, created.conversationId);
    assert.equal(welcome.status, "welcome");
    const session = await db.anonymousSession.findUniqueOrThrow({ where: { secretHash: createHash("sha256").update(created.issuedSecret).digest("hex") } });
    assert.ok(session.expiresAt > new Date(Date.now() + 6 * 24 * 60 * 60 * 1000), "authorized access renews old sessions");
  } finally {
    await db.$transaction((tx) => deleteProjects(tx, projectIds));
    await db.$disconnect();
  }
});

test("purges only old guest WhatsApp projects, not recent, owned, or Web-only projects", {
  skip: databaseUrl ? false : "Requires a disposable, migrated PostgreSQL database.",
}, async () => {
  assert.ok(databaseUrl);
  assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(new URL(databaseUrl).hostname));
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
  const projects = projectService(db, { env: { COMPANION_ENGINE: "rules" } });
  const ids: string[] = [];
  let ownerId: string | undefined;
  try {
    const owner = await db.user.create({ data: {
      email: `purge-${crypto.randomUUID()}@example.org`, passwordHash: "not-used", name: "Purge test", role: "entrepreneur",
    } });
    ownerId = owner.id;
    for (let i = 0; i < 4; i++) {
      const created = await projects.create(null, new Date(Date.now() + 60_000));
      ids.push(created.projectId);
      assert.ok(created.issuedSecret);
      await projects.submit({ kind: "guest", secret: created.issuedSecret }, created.conversationId, {
        content: { kind: "text", text: "Bonjour" }, expectedProjectVersion: 0, idempotencyKey: "purge-turn",
      });
      if (i !== 1) await db.conversationMessage.updateMany({ where: { conversationId: created.conversationId }, data: { channel: "whatsapp" } });
      if (i !== 2) await db.conversation.update({ where: { id: created.conversationId }, data: { lastActivityAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000) } });
      if (i === 3) await db.project.update({ where: { id: created.projectId }, data: { ownerId, anonymousSessionId: null } });
    }
    await purgeExpiredWhatsApp(db);
    assert.equal(await db.project.count({ where: { id: ids[0] } }), 0);
    assert.equal(await db.project.count({ where: { id: { in: ids.slice(1) } } }), 3);
  } finally {
    await db.$transaction((tx) => deleteProjects(tx, ids));
    if (ownerId) await db.user.delete({ where: { id: ownerId } });
    await db.$disconnect();
  }
});
