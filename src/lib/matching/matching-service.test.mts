import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { developerTestEnv, seedApprovedDeveloper } from "../../../tests/fixtures/developer-dossier.ts";
import { deleteProjects, projectService, type ProjectActor } from "../conversation/project-service.mts";
import type { EmailMessage } from "../email/transport.ts";
import { publicationService } from "../publication/publication-service.ts";
import { matchingService } from "./matching-service.ts";

const databaseUrl = process.env.CONVERSATION_TEST_DATABASE_URL;
const integration = { skip: databaseUrl ? false : "Requires a disposable, migrated PostgreSQL database." };
Object.assign(process.env, developerTestEnv);
const values = {
  activite: "Commerce de fleurs", probleme: "Les commandes sont oubliées", utilisateurs: "L’équipe du magasin",
  objectif: "Ne plus oublier de commandes", actuel: "Un cahier", perimetre: "Un registre partagé",
  contraintes: "Un ordinateur existant", reussite: "Aucune commande oubliée",
};

async function fixture() {
  assert.ok(databaseUrl);
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(new URL(databaseUrl).hostname));
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl, max: 1 }) });
  const users: string[] = [];
  const projectIds: string[] = [];
  const projects = projectService(db, { env: { COMPANION_ENGINE: "rules" } });
  const publications = publicationService(db);
  const sent: EmailMessage[] = [];
  const notifier = { transport: { async send(message: EmailMessage) { sent.push(message); } }, appUrl: new URL("https://app.test") };
  async function user(role: "entrepreneur" | "developer", name = "Camille Secrète", approved = role === "developer") {
    const row = await db.user.create({
      data: { name, email: `${randomUUID()}@example.test`, passwordHash: "unused-test-hash", role, skills: ["React"] },
    });
    users.push(row.id);
    if (approved) await seedApprovedDeveloper(db, row.id);
    return row;
  }
  async function published(owner: ProjectActor, visibility: "link" | "public", title: string) {
    const created = await projects.create(owner, new Date(Date.now() + 300_000));
    projectIds.push(created.projectId);
    await db.projectField.createMany({
      data: Object.entries(values).map(([key, value]) => ({
        projectId: created.projectId, key, value, status: "confirmed", source: "sheet", createdInVersion: 0,
      })),
    });
    await db.project.update({ where: { id: created.projectId }, data: { title, maturity: "ready_to_share", summaryValidated: true } });
    const result = await publications.publish(owner, created.projectId, visibility, true, 0);
    assert.equal(result.status, "published");
    const publication = await db.publication.findUniqueOrThrow({ where: { projectId: created.projectId } });
    return { projectId: created.projectId, publicationId: publication.id, token: publication.shareToken };
  }
  return {
    db, user, published, publications, sent, projectIds, matching: matchingService(db, notifier),
    async close() {
      await db.$transaction((tx) => deleteProjects(tx, projectIds));
      await db.user.deleteMany({ where: { id: { in: users } } });
      await db.$disconnect();
    },
  };
}

test("matching: an incomplete dossier cannot express interest, open an exchange, send or be selected", integration, async () => {
  const f = await fixture();
  try {
    const owner = await f.user("entrepreneur");
    const dev = await f.user("developer", "Profil non éligible", false);
    const actor = { kind: "user", userId: owner.id } as const;
    const project = await f.published(actor, "link", "Projet privé");
    const target = { token: project.token! };
    assert.equal((await f.matching.readPublication(target, dev.id))?.eligibility, "incomplete");
    assert.equal((await f.matching.express(dev.id, target, "Mon intérêt")).status, "incomplete");
    assert.equal(await f.db.interest.count({ where: { developerId: dev.id } }), 0);
    assert.equal(f.sent.length, 0);
    await seedApprovedDeveloper(f.db, dev.id);
    const result = await f.matching.express(dev.id, target, "Mon intérêt");
    assert.ok(result.status === "expressed");
    const id = result.interestId;
    const state = (value: "restricted" | "approved") => f.db.developerDossier.update({ where: { userId: dev.id }, data: { state: value } });
    await state("restricted");
    assert.equal((await f.matching.decide(owner.id, id, "accept")).status, "developer_ineligible");
    assert.equal((await f.matching.thread(dev.id, id))?.ownerFirstName, null);
    await state("approved");
    assert.equal((await f.matching.decide(owner.id, id, "accept")).status, "decided");
    assert.equal((await f.matching.post(dev.id, id, "Échange à conserver")).status, "posted");
    await state("restricted");
    assert.equal((await f.matching.decide(owner.id, id, "select")).status, "developer_ineligible");
    assert.equal((await f.matching.post(owner.id, id, "Ne doit pas partir")).status, "developer_ineligible");
    const thread = await f.matching.thread(owner.id, id);
    assert.equal(thread?.developerEligible, false);
    assert.deepEqual(thread?.actions, ["decline"]);
    assert.deepEqual(thread?.messages.map(({ text }) => text), ["Échange à conserver"]);
    assert.equal((await f.matching.decide(owner.id, id, "decline")).status, "decided");
  } finally {
    await f.close();
  }
});

test("matching: public feed, interest rules, decisions, thread rights, name reveal and e-mails", integration, async () => {
  const f = await fixture();
  try {
    const owner = await f.user("entrepreneur");
    const ownerActor = { kind: "user", userId: owner.id } as const;
    const otherOwner = await f.user("entrepreneur", "Autre Porteur");
    const dev1 = await f.user("developer", "Alex Dev");
    const dev2 = await f.user("developer", "Alex Dev");
    const dev3 = await f.user("developer", "Alex Dev");
    const dev4 = await f.user("developer", "Alex Dev");
    const pub = await f.published(ownerActor, "public", "Registre public");
    const link = await f.published(ownerActor, "link", "Registre privé");
    const m = f.matching;

    const feed = await m.feed();
    assert.ok(feed.items.some(({ publicationId }) => publicationId === pub.publicationId));
    assert.ok(!feed.items.some(({ publicationId }) => publicationId === link.publicationId), "private links never listed");
    assert.equal(await m.readPublication({ publicationId: link.publicationId }, null), null);
    assert.ok(await m.readPublication({ token: link.token! }, null));

    assert.equal((await m.express(dev1.id, { publicationId: pub.publicationId }, " ")).status, "invalid_input");
    assert.equal((await m.express(dev1.id, { publicationId: pub.publicationId }, "x".repeat(2001))).status, "invalid_input");
    assert.equal((await m.express(otherOwner.id, { publicationId: pub.publicationId }, "Bonjour")).status, "not_developer");
    const first = await m.express(dev1.id, { publicationId: pub.publicationId }, "Message confidentiel de dev1");
    assert.equal(first.status, "expressed");
    assert.equal((await m.express(dev1.id, { publicationId: pub.publicationId }, "Encore")).status, "already_expressed");
    assert.equal(f.sent.length, 1);
    assert.equal(f.sent[0]!.to, owner.email);
    assert.doesNotMatch(f.sent[0]!.text + f.sent[0]!.html, /confidentiel|Camille|commandes sont oubliées/);
    assert.match(f.sent[0]!.text, /Registre public/);

    const viaLink = await m.express(dev2.id, { token: link.token! }, "Vu par lien privé");
    assert.equal(viaLink.status, "expressed");
    assert.equal((await m.readPublication({ publicationId: link.publicationId }, dev2.id))?.interest?.status, "pending");

    assert.ok(first.status === "expressed");
    let thread = await m.thread(dev1.id, first.interestId);
    assert.equal(thread?.ownerFirstName, null, "no owner name before acceptance");
    assert.equal((await m.listForDeveloper(dev1.id))[0]?.ownerFirstName, null);
    assert.equal((await m.post(dev1.id, first.interestId, "Trop tôt")).status, "thread_closed");
    assert.equal(await m.thread(dev2.id, first.interestId), null);
    assert.equal(await m.thread(otherOwner.id, first.interestId), null);
    assert.equal((await m.post(otherOwner.id, first.interestId, "Intrus")).status, "not_found");
    assert.equal((await m.decide(otherOwner.id, first.interestId, "accept")).status, "not_found");

    assert.equal((await m.withdraw(dev1.id, first.interestId)).status, "withdrawn");
    const again = await m.express(dev1.id, { publicationId: pub.publicationId }, "Je reviens");
    assert.ok(again.status === "expressed");
    assert.equal((await f.db.interest.count({ where: { id: first.interestId } })), 0);

    f.sent.length = 0;
    assert.equal((await m.decide(owner.id, again.interestId, "accept")).status, "decided");
    assert.equal(f.sent.length, 1);
    assert.equal(f.sent[0]!.to, dev1.email);
    assert.doesNotMatch(f.sent[0]!.text + f.sent[0]!.html, /Camille/, "accepted e-mail never names the owner");
    thread = await m.thread(dev1.id, again.interestId);
    assert.equal(thread?.ownerFirstName, "Camille");
    assert.equal((await m.listForDeveloper(dev1.id))[0]?.ownerFirstName, "Camille");

    f.sent.length = 0;
    assert.equal((await m.post(dev1.id, again.interestId, "Bonjour, quand échanger ?")).status, "posted");
    assert.equal((await m.post(owner.id, again.interestId, "Demain")).status, "posted");
    assert.equal(f.sent.length, 1, "one message e-mail per thread and per hour");
    assert.doesNotMatch(f.sent[0]!.text, /quand échanger/);
    assert.deepEqual((await m.thread(owner.id, again.interestId))?.messages.map(({ author }) => author), ["developer", "owner"]);

    const third = await m.express(dev3.id, { publicationId: pub.publicationId }, "dev3");
    assert.ok(third.status === "expressed");
    assert.equal((await m.decide(owner.id, third.interestId, "select")).status, "invalid_transition");
    await m.decide(owner.id, third.interestId, "accept");
    await m.decide(owner.id, third.interestId, "select");
    await m.decide(owner.id, again.interestId, "select");
    const selected = await f.db.interest.findMany({ where: { publicationId: pub.publicationId, selected: true }, select: { id: true } });
    assert.deepEqual(selected.map(({ id }) => id), [again.interestId], "a single selected developer");
    assert.equal((await f.db.interest.findUniqueOrThrow({ where: { id: third.interestId } })).status, "accepted");
    assert.equal((await m.withdraw(dev1.id, again.interestId)).status, "invalid_transition");
    assert.equal((await m.decide(owner.id, again.interestId, "decline")).status, "decided");
    assert.equal((await m.post(dev1.id, again.interestId, "Et maintenant ?")).status, "thread_closed");
    thread = await m.thread(dev1.id, again.interestId);
    assert.equal(thread?.status, "declined");
    assert.equal(thread?.ownerFirstName, null);
    assert.equal(thread?.messages.length, 0);

    assert.equal((await m.pendingCounts(owner.id)).get(link.projectId), 1);
    assert.equal((await m.listForProject(otherOwner.id, pub.projectId)), null);

    assert.equal((await f.publications.withdraw(ownerActor, pub.projectId)).status, "withdrawn");
    assert.equal((await m.express(dev4.id, { publicationId: pub.publicationId }, "Trop tard")).status, "withdrawn");
    assert.ok(!(await m.feed()).items.some(({ publicationId }) => publicationId === pub.publicationId));
    assert.equal((await m.post(dev3.id, third.interestId, "On continue")).status, "posted", "open exchanges continue");

    const filler: { id: string }[] = [];
    for (let index = 0; index < 20; index += 1) {
      const project = await f.db.project.create({ data: { ownerId: otherOwner.id }, select: { id: true } });
      f.projectIds.push(project.id);
      filler.push(await f.db.publication.create({
        data: { projectId: project.id, visibility: "public", status: "withdrawn", currentNumber: 0 }, select: { id: true },
      }));
    }
    await f.db.interest.createMany({ data: filler.map(({ id }) => ({ publicationId: id, developerId: dev4.id, message: "x" })) });
    assert.equal((await m.express(dev4.id, { token: link.token! }, "Une de trop")).status, "rate_limited");
  } finally {
    await f.close();
  }
});

test("matching: deleting a developer or a project removes its interests and threads only", integration, async () => {
  const f = await fixture();
  try {
    const owner = await f.user("entrepreneur");
    const actor = { kind: "user", userId: owner.id } as const;
    const dev = await f.user("developer");
    const leaving = await f.user("developer");
    const a = await f.published(actor, "public", "Projet A");
    const b = await f.published(actor, "public", "Projet B");
    const onA = await f.matching.express(dev.id, { publicationId: a.publicationId }, "A");
    const onB = await f.matching.express(dev.id, { publicationId: b.publicationId }, "B");
    const gone = await f.matching.express(leaving.id, { publicationId: b.publicationId }, "B");
    assert.ok(onA.status === "expressed" && onB.status === "expressed" && gone.status === "expressed");
    await f.matching.decide(owner.id, gone.interestId, "accept");
    await f.matching.post(leaving.id, gone.interestId, "Bonjour");

    await f.db.user.delete({ where: { id: leaving.id } });
    assert.equal(await f.db.interest.count({ where: { id: gone.interestId } }), 0);
    assert.equal(await f.db.threadMessage.count({ where: { interestId: gone.interestId } }), 0);

    await f.db.$transaction((tx) => deleteProjects(tx, [a.projectId]));
    assert.equal(await f.db.interest.count({ where: { id: onA.interestId } }), 0);
    assert.equal(await f.db.interest.count({ where: { id: onB.interestId } }), 1, "other projects are untouched");
  } finally {
    await f.close();
  }
});
