import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { projectService, deleteProjects, type ProjectActor } from "../conversation/project-service.mts";
import { workspaceService } from "../conversation/workspace-service.mts";
import { accountService } from "../auth/account-service.ts";
import { publicationService } from "./publication-service.ts";
import { PUBLICATION_CONSENT_VERSION } from "./consent.ts";

const databaseUrl = process.env.CONVERSATION_TEST_DATABASE_URL;
const integration = { skip: databaseUrl ? false : "Requires a disposable, migrated PostgreSQL database." };
const values = {
  activite: "Commerce de fleurs",
  probleme: "Les commandes sont oubliées",
  utilisateurs: "L’équipe du magasin",
  objectif: "Ne plus oublier de commandes",
  actuel: "Un cahier",
  perimetre: "Un registre partagé",
  contraintes: "Un ordinateur existant",
  reussite: "Aucune commande oubliée",
};

async function fixture() {
  assert.ok(databaseUrl);
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(new URL(databaseUrl).hostname));
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl, max: 1 }) });
  const users: string[] = [];
  const projectIds: string[] = [];
  const projects = projectService(db, { env: { COMPANION_ENGINE: "rules" } });
  async function user(role: "entrepreneur" | "developer" = "entrepreneur") {
    const row = await db.user.create({
      data: { name: "Identité privée", email: `${randomUUID()}@example.test`, passwordHash: "unused-test-hash", role },
    });
    users.push(row.id);
    return { kind: "user", userId: row.id } as const;
  }
  async function ready(actor: ProjectActor | null) {
    const created = await projects.create(actor, new Date(Date.now() + 300_000));
    projectIds.push(created.projectId);
    await db.projectField.createMany({
      data: Object.entries(values).map(([key, value]) => ({
        projectId: created.projectId, key, value, status: "confirmed", source: "sheet", createdInVersion: 0,
      })),
    });
    await db.project.update({
      where: { id: created.projectId }, data: { title: "Registre des commandes", maturity: "ready_to_share", summaryValidated: true },
    });
    return created;
  }
  return {
    db, user, ready, publications: publicationService(db), workspace: workspaceService(db),
    async close() {
      await db.$transaction((tx) => deleteProjects(tx, projectIds));
      await db.user.deleteMany({ where: { id: { in: users } } });
      await db.$disconnect();
    },
  };
}

test("publication enforces owner, account, maturity, contacts, consent and preview version on the server", integration, async () => {
  const f = await fixture();
  try {
    const owner = await f.user();
    const stranger = await f.user();
    const developer = await f.user("developer");
    const created = await f.ready(owner);
    const id = created.projectId;
    assert.equal((await f.publications.canPublish(owner, id)).status, "found");
    assert.equal((await f.publications.publish(stranger, id, "link", true, 0)).status, "not_found");
    assert.equal((await f.publications.read(developer, id)).status, "not_found");
    assert.equal((await f.publications.publish(owner, id, "link", false, 0)).status, "blocked");
    assert.equal((await f.publications.publish(owner, id, "link", true, 1)).status, "version_conflict");
    await f.db.project.update({ where: { id }, data: { maturity: "need_clarified" } });
    assert.equal((await f.publications.publish(owner, id, "link", true, 0)).status, "blocked");
    await f.db.project.update({ where: { id }, data: { maturity: "ready_to_share", title: "Contact contact@example.fr" } });
    assert.equal((await f.publications.publish(owner, id, "link", true, 0)).status, "blocked");
    await f.db.project.update({ where: { id }, data: { title: "Registre des commandes" } });
    const block = await f.db.projectBlock.create({ data: { projectId: id, title: "www.example.fr", position: 0, type: "other" } });
    assert.equal((await f.publications.publish(owner, id, "link", true, 0)).status, "blocked", "block titles are also checked");
    assert.equal((await f.workspace.rename(owner, id, { blockId: block.id, title: "Application", expectedProjectVersion: 0 })).status, "updated");
    await f.db.projectField.create({ data: {
      projectId: id, blockId: block.id, key: "fonctionnalites", value: "06 12 34 56 78", status: "confirmed", source: "sheet", createdInVersion: 1,
    } });
    assert.equal((await f.publications.publish(owner, id, "link", true, 1)).status, "blocked", "specialized facts are checked");
    await f.db.projectBlock.update({ where: { projectId_id: { projectId: id, id: block.id } }, data: { active: false } });
    assert.equal((await f.publications.publish(owner, id, "link", true, 1)).status, "published", "inactive block data is not published");

    const guestProject = await f.ready(null);
    assert.ok(guestProject.issuedSecret);
    const guest = { kind: "guest", secret: guestProject.issuedSecret } as const;
    assert.equal((await f.publications.read(guest, guestProject.projectId)).status, "found");
    assert.equal((await f.publications.publish(guest, guestProject.projectId, "public", true, 0)).status, "account_required");
    const attached = await accountService(f.db).register({
      role: "entrepreneur", name: "Porteur", email: `${randomUUID()}@example.test`, password: "test-password-123", termsAccepted: true,
    }, { guestSecret: guest.secret });
    assert.equal(attached.status, "authenticated");
    if (attached.status !== "authenticated") assert.fail();
    assert.equal((await f.publications.read(guest, guestProject.projectId)).status, "not_found");
    const attachedActor = { kind: "user", userId: attached.user.id } as const;
    assert.equal((await f.publications.publish(attachedActor, guestProject.projectId, "link", false, 1)).status, "blocked",
      "account creation never counts as publication consent");
    await f.db.$transaction((tx) => deleteProjects(tx, [guestProject.projectId]));
    await f.db.user.delete({ where: { id: attached.user.id } });
    assert.equal(await f.db.consent.count({ where: { projectId: id, type: "publication" } }), 1, "failed attempts never record consent");
  } finally { await f.close(); }
});

test("publication freezes briefs, versions consent, rotates links, withdraws and cascades with the project and account", integration, async () => {
  const f = await fixture();
  try {
    const owner = await f.user();
    const created = await f.ready(owner);
    const id = created.projectId;
    const preview = await f.publications.read(owner, id);
    if (preview.status !== "found") assert.fail();
    const published = await f.publications.publish(owner, id, "link", true, 0);
    if (published.status !== "published" || !published.shareToken) assert.fail();
    const token = published.shareToken;
    assert.match(token, /^[A-Za-z0-9_-]{43}$/);
    assert.deepEqual(await f.publications.readPrivateLink(token), preview.project.brief, "preview equals actual published data");
    const consent = await f.db.consent.findFirstOrThrow({ where: { projectId: id, type: "publication" } });
    assert.equal(consent.textVersion, PUBLICATION_CONSENT_VERSION);
    assert.equal(consent.publicationVisibility, "link");
    assert.equal(consent.publicationVersion, 1);
    assert.equal((await f.publications.republish(owner, id, true, 0)).status, "unchanged");
    assert.equal((await f.publications.listOwnedPublications(owner.userId))[0].changedSincePublication, false);
    await f.workspace.rename(owner, id, { title: "Nouveau titre", expectedProjectVersion: 0 });
    assert.deepEqual(await f.publications.readPrivateLink(token), preview.project.brief, "draft edits never alter published brief");
    assert.equal((await f.publications.listOwnedPublications(owner.userId))[0].changedSincePublication, true);
    assert.equal((await f.publications.republish(owner, id, false, 1)).status, "blocked");
    assert.equal((await f.publications.republish(owner, id, true, 0)).status, "version_conflict");
    assert.equal((await f.publications.republish(owner, id, true, 1)).status, "republished");
    assert.equal((await f.publications.readPrivateLink(token))?.title, "Nouveau titre");
    const rotated = await f.publications.regenerateLink(owner, id);
    if (rotated.status !== "link_regenerated") assert.fail();
    assert.equal(await f.publications.readPrivateLink(token), null);
    assert.ok(await f.publications.readPrivateLink(rotated.shareToken));
    assert.equal((await f.publications.changeVisibility(owner, id, "public", false, 1)).status, "blocked");
    assert.equal((await f.publications.changeVisibility(owner, id, "public", true, 1)).status, "visibility_changed");
    assert.equal(await f.publications.readPrivateLink(rotated.shareToken), null, "private routes do not leak public publications");
    assert.equal((await f.publications.changeVisibility(owner, id, "link", true, 1)).status, "visibility_changed");
    assert.ok(await f.publications.readPrivateLink(rotated.shareToken));
    assert.equal((await f.publications.withdraw(owner, id)).status, "withdrawn");
    assert.equal(await f.publications.readPrivateLink(rotated.shareToken), null);
    assert.deepEqual(await f.publications.listOwnedPublications(owner.userId), []);
    assert.equal((await f.publications.republish(owner, id, true, 1)).status, "republished");
    const publication = await f.db.publication.findUniqueOrThrow({ where: { projectId: id } });
    assert.equal(await f.db.publicationVersion.count({ where: { publicationId: publication.id } }), 3);
    assert.equal(await f.db.consent.count({ where: { projectId: id, type: "publication" } }), 5);
    await f.db.$transaction((tx) => deleteProjects(tx, [id]));
    assert.equal(await f.db.publication.count({ where: { projectId: id } }), 0);
    assert.equal(await f.db.publicationVersion.count({ where: { publicationId: publication.id } }), 0);
    assert.equal(await f.db.consent.count({ where: { projectId: id } }), 0);

    const account = await accountService(f.db).register({
      role: "entrepreneur", name: "Porteur", email: `${randomUUID()}@example.test`, password: "test-password-456", termsAccepted: true,
    });
    if (account.status !== "authenticated") assert.fail();
    const accountActor = { kind: "user", userId: account.user.id } as const;
    const accountProject = await f.ready(accountActor);
    await f.publications.publish(accountActor, accountProject.projectId, "public", true, 0);
    assert.equal((await accountService(f.db).deleteAccount(account.user.id, "test-password-456")).status, "deleted");
    assert.equal(await f.db.publication.count({ where: { projectId: accountProject.projectId } }), 0);
    assert.equal(await f.db.consent.count({ where: { projectId: accountProject.projectId } }), 0);
  } finally { await f.close(); }
});
