import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { testDeveloperPolicy as policy } from "../../../tests/fixtures/developer-dossier.ts";
import type { EmailMessage } from "../email/transport.ts";
import { accountService } from "./account-service.ts";
import { developerDossierService, developerEligibility } from "./developer-dossier.ts";
import { requiredDeveloperAcceptances } from "./developer-policy.ts";

const databaseUrl = process.env.CONVERSATION_TEST_DATABASE_URL;
const integration = { skip: databaseUrl ? false : "Requires a disposable, migrated PostgreSQL database." };
const base = {
  revision: 0, country: "France", professionalStatus: "independent", businessIdentifier: "000 000 000 00000",
  businessName: "Activité fictive", legalForm: "EI", representsCompany: false, employmentCompatible: null, insurance: null,
};

test("developer dossier: email confirmation, versioned declarations, distinct review and revalidation", integration, async (t) => {
  assert.ok(databaseUrl);
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(new URL(databaseUrl).hostname));
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl, max: 1 }) });
  const ids: string[] = [];
  const reviewers = process.env.DEVELOPER_REVIEWER_IDS;
  t.after(async () => {
    if (reviewers === undefined) delete process.env.DEVELOPER_REVIEWER_IDS;
    else process.env.DEVELOPER_REVIEWER_IDS = reviewers;
    try {
      await db.user.deleteMany({ where: { id: { in: ids } } });
    } finally {
      await db.$disconnect();
    }
  });
  const accounts = accountService(db);
  const password = "Dossier fictif de test";
  const email = `${randomUUID()}@example.test`;
  const registered = await accounts.register({
    role: "developer", email, password, name: "Développeur fictif", headline: "Profil exemple", skills: ["TypeScript"], termsAccepted: true,
  });
  assert.ok(registered.status === "authenticated");
  const userId = registered.user.id;
  ids.push(userId);
  const reviewer = await db.user.create({
    data: { name: "Revue fictive", email: `${randomUUID()}@example.test`, passwordHash: "unused-test-hash", role: "entrepreneur" },
  });
  ids.push(reviewer.id);
  process.env.DEVELOPER_REVIEWER_IDS = `${reviewer.id},${userId}`;
  const service = developerDossierService(db, policy);
  assert.equal(await developerEligibility(db, userId, null), "unavailable");
  assert.equal(await developerEligibility(db, userId, policy), "incomplete");

  const bad = await service.saveBusiness(userId, { ...base, businessIdentifier: "1234" });
  assert.ok(bad.status === "invalid_input" && bad.fields.businessIdentifier?.length);
  assert.equal((await service.saveBusiness(userId, base)).status, "saved");
  assert.equal((await service.read(userId))?.businessIdentifier, "00000000000000");
  assert.equal((await service.submit(userId, 1)).status, "incomplete");

  const documents = requiredDeveloperAcceptances(policy).map(({ document }) => document);
  assert.equal((await service.saveAcceptances(userId, documents, { ...policy, terms: "ancienne-version" })).status, "conflict");
  assert.equal((await service.saveAcceptances(userId, documents, policy)).status, "saved");
  assert.equal((await service.read(userId))?.acceptances.length, documents.length);

  const sent: EmailMessage[] = [];
  const delivery = { transport: { async send(message: EmailMessage) { sent.push(message); } }, appUrl: new URL("https://mvp.example.test") };
  assert.equal((await service.requestEmail(userId, delivery)).status, "sent");
  assert.equal((await service.requestEmail(userId, delivery)).status, "rate_limited");
  assert.equal(sent[0]?.to, email);
  const url = sent[0]?.text.match(/https:\/\/\S+/)?.[0];
  assert.ok(url);
  const token = new URL(url).searchParams.get("jeton");
  assert.ok(token);
  assert.equal((await service.confirmEmail(reviewer.id, token)).status, "invalid_token");
  assert.equal((await service.confirmEmail(userId, token)).status, "confirmed");
  assert.equal((await service.confirmEmail(userId, token)).status, "invalid_token");
  assert.equal((await service.submit(userId, 1)).status, "submitted");
  assert.equal(await developerEligibility(db, userId, policy), "incomplete", "submission is not verification");
  assert.equal((await service.readForReview(reviewer.id, userId))?.revision, 2);

  const review = { reason: "Source fictive consultée", source: "Registre de recette", reference: "dossier-test" };
  assert.equal((await service.review(userId, userId, 2, "approved", review)).status, "not_found", "no self-approval");
  assert.equal((await service.review(reviewer.id, userId, 1, "approved", review)).status, "conflict");
  assert.equal((await service.review(reviewer.id, userId, 2, "approved", { ...review, reference: "" })).status, "invalid_input");
  assert.equal((await service.review(reviewer.id, userId, 2, "approved", review)).status, "reviewed");
  assert.equal(await developerEligibility(db, userId, policy), "eligible", "insurance is not required");
  assert.equal(await developerEligibility(db, userId, { ...policy, commitments: "nouvelle-version" }), "incomplete");

  const updated = await accounts.updateProfile(userId, {
    email: `${randomUUID()}@example.test`, name: "Développeur fictif", headline: "Exemple", skills: ["TypeScript"],
  }, password);
  assert.equal(updated.status, "updated");
  assert.equal((await service.read(userId))?.state, "approved", "the business verification is separate from the email");
  assert.equal((await service.read(userId))?.emailConfirmedAt, null);
  assert.equal(await developerEligibility(db, userId, policy), "incomplete");
  await service.requestEmail(userId, delivery);
  const nextUrl = sent[1]?.text.match(/https:\/\/\S+/)?.[0];
  assert.ok(nextUrl);
  const next = new URL(nextUrl).searchParams.get("jeton");
  assert.ok(next);
  assert.equal((await service.confirmEmail(userId, next)).status, "confirmed");
  assert.equal(await developerEligibility(db, userId, policy), "eligible");

  assert.equal((await service.saveBusiness(userId, {
    ...base, revision: 4, country: "Belgique", professionalStatus: "foreign", businessIdentifier: "LOCAL-TEST",
  })).status, "saved");
  assert.equal((await service.read(userId))?.state, "draft");
  assert.equal((await service.read(userId))?.emailConfirmedAt instanceof Date, true);
  assert.equal(await developerEligibility(db, userId, policy), "incomplete", "new company requires a new review");
});
