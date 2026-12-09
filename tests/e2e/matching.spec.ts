import { randomUUID } from "node:crypto";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { seedApprovedDeveloper } from "../fixtures/developer-dossier";

async function say(page: Page, text: string) {
  const count = await page.locator(".web-message.assistant").count();
  await page.getByLabel("Votre réponse", { exact: true }).fill(text);
  await page.getByRole("button", { name: "Envoyer votre réponse" }).click();
  await expect(page.locator(".web-message.assistant")).toHaveCount(count + 1);
}

async function register(page: Page, name: string, developer: boolean) {
  const form = page.getByRole("form", { name: "Créer un compte", exact: true });
  const email = `matching-${randomUUID()}@example.test`;
  await form.getByLabel("Nom ou pseudonyme").fill(name);
  await form.getByLabel("Adresse e-mail").fill(email);
  await form.getByLabel("Mot de passe", { exact: true }).fill("matching-test-123");
  if (developer) await form.getByLabel("Compétences").fill("React, Node");
  await form.getByRole("checkbox").check();
  await form.getByRole("button", { name: "Créer mon compte" }).click();
  return email;
}

async function express(page: Page, message: string) {
  const form = page.getByRole("form", { name: "Se manifester" });
  await form.getByLabel("Message de présentation").fill(message);
  await form.getByRole("button", { name: "Se manifester" }).click();
  await expect(page.getByText("Votre intérêt a été transmis au porteur.")).toBeVisible();
}

async function developer(browser: Browser, origin: string, link: string, name: string, viaReturn: boolean) {
  const context = await browser.newContext({ baseURL: origin });
  const page = await context.newPage();
  if (viaReturn) {
    await page.goto(link);
    await page.getByRole("link", { name: "Créer un compte développeur" }).click();
  } else await page.goto("/inscription?role=developpeur");
  const email = await register(page, name, true);
  if (!viaReturn) {
    await expect(page).not.toHaveURL(/\/inscription/);
    await page.goto(link);
  }
  await expect(page).toHaveURL(new RegExp(link));
  await expect(page.getByRole("link", { name: "Voir mon dossier" })).toBeVisible();
  await expect(page.getByRole("form", { name: "Se manifester" })).toHaveCount(0);
  const connectionString = process.env.E2E_DATABASE_URL;
  if (!connectionString || !["localhost", "127.0.0.1", "[::1]"].includes(new URL(connectionString).hostname)) {
    throw new Error("La recette requiert une base jetable locale.");
  }
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString, max: 1 }) });
  try {
    const user = await db.user.findUniqueOrThrow({ where: { email }, select: { id: true } });
    await seedApprovedDeveloper(db, user.id);
  } finally {
    await db.$disconnect();
  }
  await page.reload();
  return { context, page };
}

test("G : manifestation, retrait, acceptation, échange, sélection et refus", async ({ page, browser }) => {
  test.setTimeout(180_000);
  await page.goto("/");
  await page.getByRole("textbox").fill("Je veux une application de réservation pour mon club de padel avec paiement.");
  await page.getByRole("button", { name: /Commencer/ }).click();
  await expect(page.locator(".web-message.assistant")).toHaveCount(1);
  await page.getByRole("button", { name: /^Confirmer/ }).click();
  await expect(page.locator(".web-message.assistant")).toHaveCount(2);
  for (const text of [
    "Les adhérents appellent le club ou envoient un SMS, et on note sur un cahier.",
    "On rate des réservations et on a des doubles réservations.",
    "Les adhérents et l’équipe du club.",
    "Que les adhérents réservent seuls, sans appeler.",
    "Finalement sans paiement.",
    "Avant la saison de printemps.",
    "Zéro double réservation et moitié moins d’appels.",
  ]) await say(page, text);
  await say(page, "Oui, c’est fidèle");
  const projectId = new URL(page.url()).pathname.split("/")[2];
  await page.goto(`/projets/${projectId}/partager`);
  await register(page, "Camille Martin", false);
  const publication = page.getByRole("form", { name: "Publier la fiche" });
  await publication.getByRole("radio", { name: /^Lien privé/ }).check();
  await publication.getByRole("checkbox").check();
  await publication.getByRole("button", { name: "Publier", exact: true }).click();
  const link = (await page.getByRole("link", { name: /^\/fiches\// }).getAttribute("href"))!;
  const origin = new URL(page.url()).origin;

  const alex = await developer(browser, origin, link, "Alex Dev", true);
  const sam = await developer(browser, origin, link, "Sam Dev", false);
  try {
    await express(alex.page, "Bonjour, j’ai déjà fait une application de réservation.");
    await expect(alex.page.locator("body")).not.toContainText("Camille");
    await alex.page.getByText("Retirer mon intérêt").click();
    await alex.page.getByRole("button", { name: "Confirmer le retrait" }).click();
    await expect(alex.page.getByText("Intérêt retiré.")).toBeVisible();
    await alex.page.goto(link);
    await express(alex.page, "Je reviens : disponible au printemps.");
    const alexThread = alex.page.url();
    await express(sam.page, "Je propose une approche sans code.");

    await page.goto("/projets");
    await expect(page.getByText("2 en attente")).toBeVisible();
    await page.goto(`/projets/${projectId}/developpeurs`);
    await expect(page.getByRole("heading", { name: "Alex Dev" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Sam Dev" })).toBeVisible();
    await page.getByRole("link", { name: "Voir le profil de Alex Dev" }).click();
    await expect(page.getByText("Profil déclaratif, non vérifié")).toBeVisible();
    await page.getByRole("button", { name: "Accepter l’échange" }).click();
    await expect(page.getByText("Échange accepté : le développeur voit désormais votre prénom.")).toBeVisible();
    await page.getByRole("textbox", { name: "Votre message" }).fill("Bonjour Alex, parlons du calendrier.");
    await page.getByRole("button", { name: "Envoyer", exact: true }).click();
    await expect(page.getByRole("list", { name: "Messages" })).toContainText("parlons du calendrier");

    await alex.page.goto(alexThread);
    await expect(alex.page.getByText("Porteur : Camille")).toBeVisible();
    await expect(alex.page.locator("body")).not.toContainText("Martin");
    await expect(alex.page.getByRole("list", { name: "Messages" })).toContainText("parlons du calendrier");
    await alex.page.getByRole("textbox", { name: "Votre message" }).fill("Avec plaisir, je suis libre jeudi.");
    await alex.page.getByRole("button", { name: "Envoyer", exact: true }).click();
    await expect(alex.page.getByRole("list", { name: "Messages" })).toContainText("libre jeudi");

    await page.reload();
    await expect(page.getByRole("list", { name: "Messages" })).toContainText("libre jeudi");
    await page.getByRole("button", { name: "Retenir pour ce projet" }).click();
    await expect(page.getByText("Développeur retenu pour ce projet.")).toBeVisible();
    await page.goto(`/projets/${projectId}/developpeurs`);
    await page.getByRole("link", { name: "Voir le profil de Sam Dev" }).click();
    await page.getByRole("button", { name: "Décliner" }).click();
    await expect(page.getByText("Développeur décliné.")).toBeVisible();

    await sam.page.goto("/developpeurs/echanges");
    await expect(sam.page.getByText("Pas de suite")).toBeVisible();
    await alex.page.goto("/developpeurs/echanges");
    await expect(alex.page.getByText("Retenu pour ce projet")).toBeVisible();
  } finally {
    await alex.context.close();
    await sam.context.close();
  }
});
