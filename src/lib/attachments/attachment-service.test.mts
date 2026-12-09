import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { developerTestEnv, seedApprovedDeveloper } from "../../../tests/fixtures/developer-dossier.ts";
import { deleteProjects, projectService, type ProjectActor } from "../conversation/project-service.mts";
import { matchingService } from "../matching/matching-service.ts";
import { publicationService } from "../publication/publication-service.ts";
import { attachmentService, purgeAbandonedAttachments } from "./attachment-service.ts";

const databaseUrl = process.env.CONVERSATION_TEST_DATABASE_URL;
const integration = { skip: databaseUrl ? false : "Requires a disposable, migrated PostgreSQL database." };
Object.assign(process.env, developerTestEnv);
const pdf = Buffer.from("%PDF-1.7 CV fictif");
const values = {
  activite: "Commerce de fleurs", probleme: "Les commandes sont oubliées", utilisateurs: "L’équipe du magasin",
  objectif: "Ne plus oublier de commandes", actuel: "Un cahier", perimetre: "Un registre partagé",
  contraintes: "Un ordinateur existant", reussite: "Aucune commande oubliée",
};

async function fixture() {
  assert.ok(databaseUrl);
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(new URL(databaseUrl).hostname));
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl, max: 4 }) });
  const users: string[] = [];
  const projectIds: string[] = [];
  const projects = projectService(db, { env: { COMPANION_ENGINE: "rules" } });
  const files = attachmentService(db);
  async function user(role: "entrepreneur" | "developer") {
    const row = await db.user.create({
      data: { name: "Camille Test", email: `${randomUUID()}@example.test`, passwordHash: "unused-test-hash", role },
    });
    users.push(row.id);
    if (role === "developer") await seedApprovedDeveloper(db, row.id);
    return { kind: "user", userId: row.id } as const;
  }
  async function project(owner: ProjectActor | null) {
    const created = await projects.create(owner, new Date(Date.now() + 300_000));
    projectIds.push(created.projectId);
    return { projectId: created.projectId, actor: owner ?? { kind: "guest", secret: created.issuedSecret! } as const };
  }
  async function upload(actor: ProjectActor, target: Record<string, unknown>, name: string, data: Buffer) {
    const begun = await files.begin(actor, { ...target, name, size: data.byteLength });
    if (begun.status !== "created") return begun;
    for (let index = 0; index < begun.chunks; index += 1) {
      const stored = await files.putChunk(actor, begun.id, index, data.subarray(index * begun.chunkSize, (index + 1) * begun.chunkSize));
      assert.equal(stored.status, "stored");
    }
    return files.finish(actor, begun.id);
  }
  return {
    db, files, user, project, upload, matching: matchingService(db), publications: publicationService(db),
    async close() {
      await db.$transaction((tx) => deleteProjects(tx, projectIds));
      await db.user.deleteMany({ where: { id: { in: users } } });
      await db.$disconnect();
    },
  };
}

test("attachments: private project documents, chunks, real format and concurrent limit", integration, async () => {
  const f = await fixture();
  try {
    const guest = await f.project(null);
    const other = await f.user("entrepreneur");
    const target = { context: "project", projectId: guest.projectId };

    assert.deepEqual(await f.upload(guest.actor, target, "virus.exe", pdf), { status: "error", error: "invalid_type" });
    assert.deepEqual(await f.upload(guest.actor, target, "faux.pdf", Buffer.from("MZ binary")), { status: "error", error: "invalid_content" });
    assert.equal(await f.db.attachment.count({ where: { projectId: guest.projectId } }), 0, "refused content is not kept");
    assert.deepEqual(await f.upload(other, target, "intrus.pdf", pdf), { status: "error", error: "not_found" });

    const big = Buffer.concat([Buffer.from("%PDF-"), Buffer.alloc(7_000_000, 0x41)]);
    const ready = await f.upload(guest.actor, target, "Étude.pdf", big);
    assert.equal(ready.status, "ready");
    const id = (ready as { id: string }).id;
    const downloaded = await f.files.download(guest.actor, id);
    assert.ok(downloaded && Buffer.compare(downloaded.data, big) === 0, "the file is rebuilt from its blocks");
    assert.equal(await f.files.download(other, id), null);
    assert.equal(await f.files.list(other, { context: "project", projectId: guest.projectId }), null);

    const begun = await Promise.all(Array.from({ length: 12 }, (_, index) =>
      f.files.begin(guest.actor, { ...target, name: `note-${index}.txt`, size: 4 })));
    assert.equal(begun.filter(({ status }) => status === "created").length, 9, "the limit of 10 holds under concurrent additions");
    assert.equal(begun.filter((result) => "error" in result && result.error === "limit_reached").length, 3);

    await f.db.attachment.updateMany({ where: { projectId: guest.projectId, status: "uploading" }, data: { createdAt: new Date(Date.now() - 2 * 86_400_000) } });
    assert.equal(await purgeAbandonedAttachments(f.db), 9);
    assert.equal((await f.files.list(guest.actor, { context: "project", projectId: guest.projectId }))?.length, 1);
  } finally {
    await f.close();
  }
});

test("attachments: profile documents, thread files, copies and deletions", integration, async () => {
  const f = await fixture();
  try {
    const owner = await f.user("entrepreneur");
    const stranger = await f.user("entrepreneur");
    const developer = await f.user("developer");
    const { projectId } = await f.project(owner);
    await f.db.projectField.createMany({
      data: Object.entries(values).map(([key, value]) => ({ projectId, key, value, status: "confirmed", source: "sheet", createdInVersion: 0 })),
    });
    await f.db.project.update({ where: { id: projectId }, data: { title: "Registre", maturity: "ready_to_share", summaryValidated: true } });
    assert.equal((await f.publications.publish(owner, projectId, "public", true, 0)).status, "published");
    const { id: publicationId } = await f.db.publication.findUniqueOrThrow({ where: { projectId } });

    assert.deepEqual(await f.upload(developer, { context: "profile" }, "CV.pdf", pdf), { status: "error", error: "confirmation_required" });
    assert.deepEqual(await f.upload(owner, { context: "profile", confirmShared: true }, "CV.pdf", pdf), { status: "error", error: "not_found" });
    const cv = await f.upload(developer, { context: "profile", confirmShared: true }, "CV.pdf", pdf) as { id: string };
    assert.equal(await f.files.download(owner, cv.id), null, "not visible before the developer expresses interest");

    const expressed = await f.matching.express(developer.userId, { publicationId }, "Bonjour");
    assert.equal(expressed.status, "expressed");
    const interestId = (expressed as { interestId: string }).interestId;
    assert.ok(await f.files.download(owner, cv.id), "visible to the solicited owner, before acceptance");
    assert.equal(await f.files.download(stranger, cv.id), null);
    assert.equal((await f.matching.thread(owner.userId, interestId))?.developerDocuments.length, 1);

    assert.deepEqual(await f.files.begin(developer, { context: "thread", interestId, name: "a.pdf", size: 5 }), { status: "error", error: "thread_closed" });
    assert.equal((await f.matching.decide(owner.userId, interestId, "accept")).status, "decided");

    const draft = await f.upload(developer, { context: "thread", interestId }, "devis.pdf", pdf) as { id: string };
    assert.equal(await f.files.download(owner, draft.id), null, "a draft is not shared before sending");
    const send = { text: " ", attachmentIds: [draft.id], clientKey: "cle-envoi-1" };
    assert.equal((await f.matching.post(developer.userId, interestId, send)).status, "posted");
    assert.equal((await f.matching.post(developer.userId, interestId, send)).status, "posted");
    assert.equal(await f.db.threadMessage.count({ where: { interestId } }), 1, "a retry does not duplicate the message");
    assert.ok(await f.files.download(owner, draft.id));
    assert.equal(await f.files.download(stranger, draft.id), null);
    assert.equal((await f.matching.post(developer.userId, interestId, { text: "", attachmentIds: [] })).status, "invalid_input");
    assert.equal((await f.matching.post(developer.userId, interestId, {
      text: "x", attachmentIds: Array.from({ length: 11 }, () => randomUUID()),
    })).status, "invalid_input");

    const source = await f.upload(owner, { context: "project", projectId }, "maquette.png", Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1])) as { id: string };
    assert.equal((await f.matching.post(developer.userId, interestId, { text: "x", projectDocumentIds: [source.id] })).status, "attachment_unavailable");
    assert.equal((await f.matching.post(owner.userId, interestId, { text: "Voici la maquette", projectDocumentIds: [source.id], clientKey: "cle-envoi-2" })).status, "posted");
    const thread = await f.matching.thread(developer.userId, interestId);
    const copy = thread!.messages.at(-1)!.attachments[0]!;
    assert.equal(copy.name, "maquette.png");
    assert.equal(await f.files.download(developer, source.id), null, "the project document itself stays private");
    assert.ok(await f.files.download(developer, copy.id));
    assert.deepEqual(await f.files.remove(owner, source.id), { status: "deleted", sharedCopies: 1 });
    assert.ok(await f.files.download(developer, copy.id), "deleting the source keeps the copy already sent");

    assert.deepEqual(await f.files.remove(owner, draft.id), { status: "error", error: "not_found" }, "cannot delete the other participant's file");
    assert.equal((await f.files.remove(developer, draft.id)).status, "deleted");
    assert.equal(await f.files.download(owner, draft.id), null);
    const after = await f.matching.thread(owner.userId, interestId);
    assert.equal(after!.messages[0]!.attachments[0]!.status, "deleted", "the message shows the file as unavailable");

    assert.equal((await f.matching.decide(owner.userId, interestId, "decline")).status, "decided");
    assert.equal(await f.files.download(developer, copy.id), null, "a declined thread is closed with its files");

    const second = await f.user("developer");
    const cv2 = await f.upload(second, { context: "profile", confirmShared: true }, "CV2.pdf", pdf) as { id: string };
    const interest2 = await f.matching.express(second.userId, { publicationId }, "Bonjour") as { interestId: string };
    assert.ok(await f.files.download(owner, cv2.id));
    assert.equal((await f.matching.withdraw(second.userId, interest2.interestId)).status, "withdrawn");
    assert.equal(await f.files.download(owner, cv2.id), null, "withdrawing cuts the owner's access");
  } finally {
    await f.close();
  }
});
