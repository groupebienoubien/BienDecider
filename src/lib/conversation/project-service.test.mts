import assert from "node:assert/strict";
import { test } from "node:test";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { InvalidQuickReplyError } from "./maquette-engine.mts";
import { projectService } from "./project-service.mts";
import { workspaceService } from "./workspace-service.mts";

const guest = (secret: string) => ({ kind: "guest", secret }) as const;
import type { CompanionTransport } from "../companion/client.ts";
import type { CompanionOutput } from "../companion/schema.ts";
import { PROMPT_VERSION } from "../companion/prompt.ts";

const databaseUrl = process.env.CONVERSATION_TEST_DATABASE_URL;

test("persists LLM operations and block history atomically, isolates context, replays and rolls back failed turns", {
  skip: databaseUrl ? false : "Requires a disposable, migrated PostgreSQL database.",
}, async () => {
  assert.ok(databaseUrl);
  assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(new URL(databaseUrl).hostname));
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
  let output: CompanionOutput = {
    reply: "Votre atelier est noté.", intent: "answer", quickReplies: [],
    operations: [
      { op: "create_block", ref: "atelier", type: "other", title: "Atelier partagé" },
      { op: "set_fact", field: { scope: "specialized", block: "atelier", key: "places" }, value: "12", status: "confirmed" },
    ],
  };
  let fail = false;
  const contexts: string[] = [];
  const transport: CompanionTransport = {
    async create(request) {
      contexts.push(JSON.stringify(request.messages));
      if (fail) throw new Error("provider payload must never be logged");
      return {
        model: "simulated-model", stop_reason: "end_turn", usage: { input_tokens: 40, output_tokens: 20 },
        content: [{ type: "text", text: JSON.stringify(output), citations: null }],
      };
    },
  };
  const env = { COMPANION_ENGINE: "llm", ANTHROPIC_API_KEY: "placeholder-never-used" };
  const service = projectService(db, { env, transport });
  try {
    const expiresAt = new Date(Date.now() + 300_000);
    const owner = await service.create(null, expiresAt);
    assert.ok(owner.issuedSecret);
    const sibling = await service.create(guest(owner.issuedSecret), expiresAt);
    await db.projectBlock.create({ data: {
      projectId: sibling.projectId, type: "other", title: "sibling-private-content", position: 0,
    } });
    const siblingBlock = await db.projectBlock.findFirstOrThrow({ where: { projectId: sibling.projectId } });
    // The configuration may change, but this conversation must retain its LLM.
    env.COMPANION_ENGINE = "rules";
    const submission = {
      content: { kind: "text", text: "12 places" }, expectedProjectVersion: 0, idempotencyKey: "create-block",
    } as const;
    const accepted = await service.submit(guest(owner.issuedSecret), owner.conversationId, submission);
    assert.equal(accepted.status, "processed");
    if (accepted.status !== "processed") assert.fail();
    assert.equal(accepted.projectVersion, 1);
    assert.equal(accepted.engineMetrics?.promptVersion, PROMPT_VERSION);
    const created = accepted.blockChanges?.[0];
    assert.equal(created?.kind, "create_block");
    if (created?.kind !== "create_block") assert.fail();
    const blockId = created.block.id;
    const read = await service.read(guest(owner.issuedSecret), owner.conversationId);
    assert.equal(read.status, "resumed");
    if (read.status !== "resumed") assert.fail();
    assert.equal(read.blocks[0].id, blockId);
    assert.equal(read.facts[0].field.scope, "specialized");
    assert.equal(read.facts[0].source.messageId, read.messages[0].id);
    assert.deepEqual(await service.submit(guest(owner.issuedSecret), owner.conversationId, submission), accepted);
    assert.equal(contexts.length, 1, "idempotent replay never calls the model again");

    output = {
      ...output, operations: [
        { op: "rename_block", blockId, title: "Fabrique" },
        { op: "rename_block", blockId: siblingBlock.id, title: "illegal-rename" },
        { op: "set_fact", field: { scope: "specialized", block: siblingBlock.id, key: "secret" }, value: "illegal-value", status: "confirmed" },
      ],
    };
    const renamed = await service.submit(guest(owner.issuedSecret), owner.conversationId, {
      ...submission, idempotencyKey: "rename-block", expectedProjectVersion: 1,
    });
    assert.equal(renamed.status, "processed");
    if (renamed.status !== "processed") assert.fail();
    assert.equal(renamed.projectVersion, 2);
    assert.equal(renamed.blockChanges?.length, 1);
    assert.doesNotMatch(contexts.join(" "), /sibling-private-content|anonymousSessionId|externalIdHash|channelIdentityId/);
    assert.ok(contexts.every((context) => !context.includes(siblingBlock.id)));
    assert.equal((await db.projectBlock.findFirstOrThrow({ where: { projectId: sibling.projectId } })).title, "sibling-private-content");

    const retryable = { ...submission, idempotencyKey: "retryable", expectedProjectVersion: 2 };
    fail = true;
    const before = await service.read(guest(owner.issuedSecret), owner.conversationId);
    const dialogueBefore = await db.conversation.findUniqueOrThrow({ where: { id: owner.conversationId } });
    assert.deepEqual(await service.submit(guest(owner.issuedSecret), owner.conversationId, retryable), { status: "engine_unavailable" });
    assert.deepEqual(await service.read(guest(owner.issuedSecret), owner.conversationId), before);
    assert.deepEqual(await db.conversation.findUniqueOrThrow({ where: { id: owner.conversationId } }), dialogueBefore);
    assert.equal(await db.projectVersion.count({ where: { projectId: owner.projectId } }), 3);
    fail = false;
    output = { ...output, operations: [{ op: "remove_block", blockId }] };
    const removed = await service.submit(guest(owner.issuedSecret), owner.conversationId, retryable);
    assert.equal(removed.status, "processed", "the failed idempotency key is reusable");
    if (removed.status !== "processed") assert.fail();
    assert.equal(removed.projectVersion, 3);
    const storedBlock = await db.projectBlock.findUniqueOrThrow({
      where: { projectId_id: { projectId: owner.projectId, id: blockId } },
    });
    assert.equal(storedBlock.active, false);
    assert.equal(storedBlock.title, "Fabrique");
    assert.equal(storedBlock.schemaVersion, 3);
    const history = await db.projectVersion.findMany({ where: { projectId: owner.projectId }, orderBy: { number: "asc" } });
    assert.deepEqual(history.slice(1).map(({ blockChanges }) => blockChanges), [
      accepted.blockChanges, renamed.blockChanges, removed.blockChanges,
    ]);
    const workspace = workspaceService(db);
    const callsBeforeWelcome = contexts.length;
    const welcome = await workspace.welcomeBack(guest(owner.issuedSecret), owner.conversationId);
    assert.equal(welcome.status, "welcome");
    if (welcome.status !== "welcome") assert.fail();
    assert.match(welcome.text ?? "", /Bon retour/);
    assert.equal(contexts.length, callsBeforeWelcome, "LLM welcome is deterministic without a provider call");
    assert.equal((await workspace.undoLastTurn(guest(owner.issuedSecret), owner.conversationId, {
      expectedProjectVersion: 3,
    })).status, "undone");
    const restored = await service.read(guest(owner.issuedSecret), owner.conversationId);
    if (restored.status !== "resumed") assert.fail();
    assert.equal(restored.blocks[0].active, true);
    assert.equal(restored.blocks[0].title, "Fabrique");
    assert.ok(restored.facts.some((fact) => fact.value === "12"));
    assert.equal((await workspace.editField(guest(owner.issuedSecret), owner.projectId, {
      field: { scope: "specialized", blockId, key: "places" }, lines: ["14"],
      expectedProjectVersion: restored.projectVersion,
    })).status, "updated");
    const sheet = await service.read(guest(owner.issuedSecret), owner.conversationId);
    if (sheet.status !== "resumed") assert.fail();
    assert.ok(sheet.facts.some((fact) => fact.value === "14" && fact.source.kind === "sheet"));
  } finally {
    await db.$disconnect();
  }
});

test("commits and resumes a versioned project, with rollback and guest isolation", {
  skip: databaseUrl ? false : "Requires a disposable, migrated PostgreSQL database.",
}, async () => {
  assert.ok(databaseUrl);
  assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(new URL(databaseUrl).hostname));
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
  const service = projectService(db, { env: { COMPANION_ENGINE: "rules" } });
  try {
    const expiresAt = new Date(Date.now() + 60_000);
    const { projectId, conversationId, issuedSecret } = await service.create(null, expiresAt);
    assert.ok(issuedSecret);
    const other = await service.create(null, expiresAt);
    assert.ok(other.issuedSecret);
    assert.deepEqual(await service.read(guest(other.issuedSecret), conversationId), { status: "not_found" });
    const secondProject = await service.create(guest(issuedSecret), expiresAt);
    assert.equal(secondProject.issuedSecret, undefined);

    const intro = {
      content: { kind: "text", text: "Bonjour" },
      expectedProjectVersion: 0,
      idempotencyKey: "intro",
    } as const;
    const first = await service.submit(guest(issuedSecret), conversationId, intro);
    assert.equal(first.status, "processed");
    assert.equal(first.projectVersion, 0);

    const ask = {
      content: { kind: "text", text: "Je veux une application mobile pour commander en ligne." },
      expectedProjectVersion: 0,
      idempotencyKey: "ask",
    } as const;
    assert.deepEqual(await service.submit(guest(other.issuedSecret), conversationId, ask), { status: "not_found" });
    const accepted = await service.submit(guest(issuedSecret), conversationId, ask);
    assert.equal(accepted.status, "processed");
    assert.equal(accepted.projectVersion, 1);

    const correction = await service.submit(guest(issuedSecret), conversationId, {
      content: { kind: "text", text: "En fait non, plutôt un simple site web" },
      expectedProjectVersion: 1,
      idempotencyKey: "correction",
    });
    assert.equal(correction.status, "processed");
    assert.equal(correction.projectVersion, 2);
    const replacement = correction.changes.find((change) =>
      change.kind === "replace_fact" && change.fact.field.key === "perimetre",
    );
    assert.ok(replacement && replacement.kind === "replace_fact");
    const retired = await db.projectField.findUniqueOrThrow({ where: { id: replacement.previousFactId } });
    assert.equal(retired.createdInVersion, 1);
    assert.equal(retired.retiredInVersion, 2);

    assert.deepEqual(await service.submit(guest(issuedSecret), conversationId, ask), accepted);
    assert.deepEqual(await service.submit(guest(issuedSecret), conversationId, { ...ask, expectedProjectVersion: 2 }), {
      status: "idempotency_conflict",
    });
    assert.deepEqual(await service.submit(guest(issuedSecret), conversationId, { ...ask, idempotencyKey: "stale" }), {
      status: "version_conflict", currentProjectVersion: 2,
    });
    await assert.rejects(service.submit(guest(issuedSecret), conversationId, {
      content: { kind: "quick_reply", actionId: "not-issued" },
      expectedProjectVersion: 2,
      idempotencyKey: "invalid-action",
    }), InvalidQuickReplyError);
    const resumed = await service.read(guest(issuedSecret), conversationId);
    assert.equal(resumed.status, "resumed");
    assert.deepEqual(resumed.messages.map(({ role }) => role), ["user", "assistant", "user", "assistant", "user", "assistant"]);
    assert.ok(accepted.response.display?.notes.length, "the submitted assistant reply contains a note");
    const reply = resumed.messages.find(({ id }) => id === accepted.response.messageId);
    assert.ok(reply && "display" in reply);
    assert.deepEqual(reply.display, accepted.response.display);
    assert.ok(resumed.facts.some((fact) => fact.id === replacement.fact.id &&
      fact.source.messageId === resumed.messages.at(-2)?.id));
    const untouched = await service.read(guest(issuedSecret), secondProject.conversationId);
    assert.equal(untouched.status, "resumed");
    assert.deepEqual(untouched.messages, []);

    const history = await db.projectVersion.findMany({ where: { projectId }, orderBy: { number: "asc" } });
    assert.deepEqual(history.map(({ number, previousNumber }) => [number, previousNumber]), [[0, null], [1, 0], [2, 1]]);
    await db.conversation.update({ where: { id: conversationId }, data: { expiresAt: new Date(0) } });
    assert.deepEqual(await service.submit(guest(issuedSecret), conversationId, ask), { status: "expired" });
  } finally {
    await db.$disconnect();
  }
});

test("routes simulated WhatsApp turns through the same Core without granting access by channel identity", {
  skip: databaseUrl ? false : "Requires a disposable, migrated PostgreSQL database.",
}, async () => {
  assert.ok(databaseUrl);
  assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(new URL(databaseUrl).hostname));
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
  const service = projectService(db, { env: { COMPANION_ENGINE: "rules" } });
  const whatsapp = { channel: "whatsapp", externalIdHash: `hash-${crypto.randomUUID()}` } as const;
  try {
    const expiresAt = new Date(Date.now() + 60_000);
    const owner = await service.create(null, expiresAt);
    assert.ok(owner.issuedSecret);
    const ownerSession = await db.project.findUniqueOrThrow({
      where: { id: owner.projectId }, select: { anonymousSessionId: true },
    });
    const sibling = await service.create(guest(owner.issuedSecret), expiresAt);
    const stranger = await service.create(null, expiresAt);
    assert.ok(stranger.issuedSecret);

    assert.deepEqual(await service.submit(guest(owner.issuedSecret), owner.conversationId, {
      content: { kind: "text", text: "Sans consentement, ce message ne doit pas être enregistré." },
      expectedProjectVersion: 0, idempotencyKey: "wamid-without-consent",
    }, whatsapp), { status: "consent_required" });
    const emptyBeforeConsent = await service.read(guest(owner.issuedSecret), owner.conversationId);
    assert.equal(emptyBeforeConsent.status, "resumed");
    if (emptyBeforeConsent.status === "resumed") assert.deepEqual(emptyBeforeConsent.messages, []);

    const refusal = await service.recordWhatsAppConsent(
      owner.issuedSecret, owner.conversationId, whatsapp.externalIdHash, "refused",
    );
    assert.equal(refusal.status, "recorded");
    if (refusal.status === "recorded") {
      assert.equal(refusal.decision, "refused");
      assert.equal(refusal.textVersion, "whatsapp-session-v1");
    }
    assert.deepEqual(await service.submit(guest(owner.issuedSecret), owner.conversationId, {
      content: { kind: "text", text: "Refus encore actif" },
      expectedProjectVersion: 0, idempotencyKey: "wamid-after-refusal",
    }, whatsapp), { status: "consent_required" });
    const grant = await service.recordWhatsAppConsent(
      owner.issuedSecret, owner.conversationId, whatsapp.externalIdHash, "granted",
    );
    assert.equal(grant.status, "recorded");

    const web = await service.submit(guest(owner.issuedSecret), owner.conversationId, {
      content: { kind: "text", text: "Je veux une application mobile pour commander en ligne." },
      expectedProjectVersion: 0, idempotencyKey: "web-1",
    });
    assert.equal(web.status, "processed");
    const fromPhone = {
      content: { kind: "text", text: "Les clients appellent et je perds des commandes" },
      expectedProjectVersion: web.projectVersion, idempotencyKey: "wamid-1",
    } as const;
    assert.deepEqual(await service.submit(guest(stranger.issuedSecret), owner.conversationId, fromPhone, whatsapp), {
      status: "not_found",
    });
    assert.deepEqual(await service.recordWhatsAppConsent(
      stranger.issuedSecret, owner.conversationId, whatsapp.externalIdHash, "granted",
    ), { status: "not_found" });
    const phone = await service.submit(guest(owner.issuedSecret), owner.conversationId, fromPhone, whatsapp);
    assert.equal(phone.status, "processed");
    assert.ok(phone.projectVersion > web.projectVersion);
    assert.deepEqual(await service.submit(guest(owner.issuedSecret), owner.conversationId, fromPhone, whatsapp), phone);
    assert.deepEqual(await service.submit(guest(owner.issuedSecret), owner.conversationId, {
      ...fromPhone, idempotencyKey: "web-stale",
    }), { status: "version_conflict", currentProjectVersion: phone.projectVersion });

    const resumed = await service.read(guest(owner.issuedSecret), owner.conversationId);
    assert.equal(resumed.status, "resumed");
    assert.equal(resumed.lastChannel, "whatsapp");
    assert.equal(resumed.messages.length, 4);
    const rows = await db.conversationMessage.findMany({
      where: { conversationId: owner.conversationId, role: "user" }, orderBy: { turnNumber: "asc" },
      select: { channel: true, channelIdentityId: true },
    });
    assert.deepEqual(rows.map(({ channel }) => channel), ["web", "whatsapp"]);
    assert.equal(rows[0].channelIdentityId, null);
    const identity = await db.channelIdentity.findUniqueOrThrow({
      where: { provider_externalIdHash: { provider: "whatsapp", externalIdHash: whatsapp.externalIdHash } },
    });
    assert.equal(rows[1].channelIdentityId, identity.id);
    const untouched = await service.read(guest(owner.issuedSecret), sibling.conversationId);
    assert.equal(untouched.status, "resumed");
    assert.deepEqual(untouched.messages, []);

    const corrected = await service.submit(guest(owner.issuedSecret), owner.conversationId, {
      content: { kind: "text", text: "En fait non, plutôt un simple site web" },
      expectedProjectVersion: phone.projectVersion, idempotencyKey: "web-2",
    });
    assert.equal(corrected.status, "processed");
    const afterCorrection = await service.submit(guest(owner.issuedSecret), owner.conversationId, {
      content: { kind: "text", text: "Mes clients habitués" },
      expectedProjectVersion: corrected.projectVersion, idempotencyKey: "wamid-2",
    }, whatsapp);
    assert.equal(afterCorrection.status, "processed");

    const revokedConsent = await service.recordWhatsAppConsent(
      owner.issuedSecret, owner.conversationId, whatsapp.externalIdHash, "revoked",
    );
    assert.equal(revokedConsent.status, "recorded");
    assert.deepEqual(await service.submit(guest(owner.issuedSecret), owner.conversationId, {
      content: { kind: "text", text: "Encore moi" },
      expectedProjectVersion: afterCorrection.projectVersion, idempotencyKey: "wamid-after-revocation",
    }, whatsapp), { status: "consent_required" });
    await db.channelIdentity.update({ where: { id: identity.id }, data: { status: "revoked" } });
    assert.deepEqual(await service.submit(guest(owner.issuedSecret), owner.conversationId, {
      content: { kind: "text", text: "Encore moi" },
      expectedProjectVersion: afterCorrection.projectVersion, idempotencyKey: "wamid-3",
    }, whatsapp), { status: "not_found" });
    const consentRows = await db.consent.findMany({
      where: { anonymousSessionId: ownerSession.anonymousSessionId },
      orderBy: { recordedAt: "asc" },
      select: { anonymousSessionId: true, channelIdentityId: true, decision: true, textVersion: true },
    });
    assert.deepEqual(consentRows.map(({ decision, textVersion }) => [decision, textVersion]), [
      ["refused", "whatsapp-session-v1"],
      ["granted", "whatsapp-session-v1"],
      ["revoked", "whatsapp-session-v1"],
    ]);
    assert.ok(consentRows.every(({ anonymousSessionId, channelIdentityId }) =>
      anonymousSessionId === ownerSession.anonymousSessionId && channelIdentityId === null));
    const messages = await db.conversationMessage.findMany({
      where: { conversationId: owner.conversationId },
      orderBy: [{ turnNumber: "asc" }, { role: "asc" }],
      select: { role: true, turnNumber: true, channel: true, sentAt: true },
    });
    assert.equal(messages.length, 8, "Only the four accepted user turns and their direct replies are stored.");
    for (const [index, channel] of ["web", "whatsapp", "web", "whatsapp"].entries()) {
      assert.deepEqual(messages.slice(index * 2, index * 2 + 2), [
        { role: "user", turnNumber: index + 1, channel, sentAt: null },
        { role: "assistant", turnNumber: index + 1, channel, sentAt: null },
      ]);
    }
  } finally {
    await db.$disconnect();
  }
});