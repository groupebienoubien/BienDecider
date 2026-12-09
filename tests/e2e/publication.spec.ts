import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

async function openSheet(page: Page) {
  await page.getByRole("button", { name: "Voir ma fiche", exact: true }).click();
  const sidebar = page.getByRole("complementary", { name: "Fiche du projet" });
  return await sidebar.isVisible() ? sidebar : page.getByRole("dialog", { name: "Fiche du projet" });
}

async function say(page: Page, text: string) {
  const count = await page.locator(".web-message.assistant").count();
  await page.getByLabel("Votre réponse", { exact: true }).fill(text);
  await page.getByRole("button", { name: "Envoyer votre réponse" }).click();
  await expect(page.locator(".web-message.assistant")).toHaveCount(count + 1);
}

async function rename(page: Page, title: string) {
  await expect(page.locator(".web-message.assistant").first()).toBeVisible();
  const sheet = await openSheet(page);
  await sheet.getByRole("button", { name: "Renommer le projet" }).click();
  await sheet.getByRole("textbox", { name: "Titre du projet" }).fill(title);
  await sheet.getByRole("button", { name: "Enregistrer le titre" }).click();
  await expect(sheet.getByRole("heading", { name: title, exact: true })).toBeVisible();
  await sheet.getByRole("link", { name: "Proposer à des développeurs" }).click();
  await expect(page).toHaveURL(/\/partager/);
}

async function preparePublication(page: Page) {
  await page.goto("/");
  await page.getByRole("textbox").fill("Je veux une application de réservation pour mon club de padel avec paiement.");
  await page.getByRole("button", { name: /Commencer/ }).click();
  await expect(page.locator(".web-message.assistant")).toHaveCount(1);
  const workspaceUrl = page.url();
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
  await expect(page.locator(".web-recap").last()).toBeVisible();
  await say(page, "Oui, c’est fidèle");
  await rename(page, "Réservations contact@example.fr");
  await expect(page.getByRole("alert", { name: "Coordonnées détectées" })).toContainText("Titre du projet");
  const email = `publication-${randomUUID()}@example.test`;
  const registration = page.getByRole("form", { name: "Créer un compte", exact: true });
  await registration.getByLabel("Nom ou pseudonyme").fill("Identité à garder privée");
  await registration.getByLabel("Adresse e-mail").fill(email);
  await registration.getByLabel("Mot de passe", { exact: true }).fill("publication-test-123");
  await registration.getByRole("checkbox").check();
  await registration.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(page.getByRole("form", { name: "Publier la fiche" })).toBeVisible();
  let publication = page.getByRole("form", { name: "Publier la fiche" });
  await expect(publication.getByRole("checkbox")).not.toBeChecked();
  await expect(publication.getByRole("button", { name: "Publier", exact: true })).toBeDisabled();
  await page.getByRole("link", { name: "Corriger titre du projet", exact: true }).click();
  const sheet = page.viewportSize()!.width < 1024
    ? page.getByRole("dialog", { name: "Fiche du projet" })
    : page.getByRole("complementary", { name: "Fiche du projet" });
  await sheet.getByRole("textbox", { name: "Titre du projet" }).fill("Réservations du club");
  await sheet.getByRole("button", { name: "Enregistrer le titre" }).click();
  await expect(sheet.getByRole("heading", { name: "Réservations du club", exact: true })).toBeVisible();
  await sheet.getByRole("link", { name: "Proposer à des développeurs" }).click();
  publication = page.getByRole("form", { name: "Publier la fiche" });
  await expect(publication.getByRole("radio", { name: /^Public/ })).toBeChecked();
  await expect(publication.getByRole("checkbox")).not.toBeChecked();
  return { publication, workspaceUrl, email };
}

test("F : compte sur place, coordonnées, lien figé, republication, régénération et retrait", async ({ page, browser }) => {
  const { publication, workspaceUrl, email } = await preparePublication(page);
  const shareUrl = new URL(page.url());
  const confirmationUrl = new URL(`${shareUrl.pathname}/confirmation`, shareUrl);
  await publication.getByRole("button", { name: "Publier", exact: true }).click();
  await expect(publication.getByText("Cochez votre accord", { exact: false })).toBeVisible();
  await expect(page).toHaveURL(shareUrl.href);
  await publication.getByRole("radio", { name: /^Lien privé/ }).check();
  await publication.getByRole("checkbox").check();
  await publication.getByRole("button", { name: "Publier", exact: true }).click();
  await expect(page).toHaveURL(confirmationUrl.href);
  await expect(page.getByRole("heading", { name: "Bravo, votre idée sort du brouillon !" })).toBeVisible();
  await expect(page.getByText("Fiche publiée · Lien privé")).toBeVisible();
  await expect(page.getByRole("button", { name: "Copier le lien" })).toBeVisible();
  const href = await page.getByRole("link", { name: /^\/fiches\// }).getAttribute("href");
  expect(href).toMatch(/^\/fiches\/[\w-]{43}$/);
  await page.getByRole("link", { name: "Gérer ma publication" }).click();
  await expect(page.getByText("Publié · lien privé", { exact: true })).toBeVisible();
  await expect(page.getByRole("form", { name: "Modifier la visibilité" }).getByRole("radio", { name: /^Lien privé/ })).toBeChecked();
  const readerContext = await browser.newContext({ baseURL: shareUrl.origin });
  const reader = await readerContext.newPage();
  try {
    expect((await reader.goto(confirmationUrl.href))?.status()).toBe(404);
    const response = await reader.goto(href!);
    expect(response?.headers()["referrer-policy"]).toBe("no-referrer");
    await expect(reader.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expect(reader.getByRole("heading", { name: "Réservations du club", exact: true })).toBeVisible();
    await expect(reader.locator("body")).not.toContainText("Identité à garder privée");
    await expect(reader.locator("body")).not.toContainText(email);
    await page.goto(workspaceUrl);
    await rename(page, "Réservations nouvelle version");
    await expect(page.getByText("Votre fiche a changé depuis la publication.", { exact: true })).toBeVisible();
    await reader.reload();
    await expect(reader.getByRole("heading", { name: "Réservations du club", exact: true })).toBeVisible();
    const republish = page.getByRole("form", { name: "Republier la fiche" });
    await republish.getByRole("checkbox").check();
    await republish.getByRole("button", { name: "Publier cette nouvelle version" }).click();
    await expect(page.getByText("Votre fiche a changé depuis la publication.", { exact: true })).toHaveCount(0);
    await reader.reload();
    await expect(reader.getByRole("heading", { name: "Réservations nouvelle version", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Régénérer le lien", exact: true }).click();
    await expect(page.getByRole("link", { name: /^\/fiches\// })).not.toHaveAttribute("href", href!);
    const regenerated = await page.getByRole("link", { name: /^\/fiches\// }).getAttribute("href");
    expect((await reader.goto(href!))?.status()).toBe(404);
    expect((await reader.goto(regenerated!))?.status()).toBe(200);
    await page.getByRole("button", { name: "Retirer la publication", exact: true }).click();
    await expect(page.getByText("Brouillon privé", { exact: true })).toBeVisible();
    expect((await reader.goto(regenerated!))?.status()).toBe(404);
    await page.goto("/projets");
    await expect(page.getByText("Brouillon privé", { exact: true })).toBeVisible();
    await page.goto("/compte/securite");
    const deletion = page.getByRole("form", { name: "Supprimer mon compte" });
    await deletion.getByLabel("Mot de passe").fill("publication-test-123");
    await deletion.getByRole("button", { name: "Supprimer définitivement" }).click();
    await expect(page).toHaveURL(/\/\?compte=supprime/);
  } finally { await readerContext.close(); }
});

test("F : confirmation après la première publication publique", async ({ page }) => {
  const { publication } = await preparePublication(page);
  await publication.getByRole("checkbox").check();
  await publication.getByRole("button", { name: "Publier", exact: true }).click();
  await expect(page).toHaveURL(/\/partager\/confirmation$/);
  await expect(page.getByRole("heading", { name: "Bravo, votre idée sort du brouillon !" })).toBeVisible();
  await expect(page.getByText("Les développeurs intéressés peuvent maintenant se manifester", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "Copier le lien" })).toHaveCount(0);
  await page.getByRole("link", { name: "Voir les développeurs intéressés" }).click();
  await expect(page).toHaveURL(/\/projets\/[^/]+\/developpeurs$/);
});

test("F : fiche immature, page protégée et lecture privée introuvable", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("textbox").fill("Je suis fleuriste et je perds des commandes.");
  await page.getByRole("button", { name: /Commencer/ }).click();
  await expect(page.locator(".web-message.assistant")).toHaveCount(1);
  const sheet = await openSheet(page);
  await sheet.getByRole("link", { name: "Proposer à des développeurs" }).click();
  await expect(page.getByRole("heading", { name: "Votre projet n’est pas encore prêt à être partagé" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Avant de partager" })).toContainText("récapitulatif");
  await page.setViewportSize({ width: 320, height: 780 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect((await page.goto(`/fiches/${"a".repeat(43)}`))?.status()).toBe(404);
});
