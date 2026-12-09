import { expect, test, type Page } from "@playwright/test";

async function start(page: Page, text: string) {
  await page.goto("/");
  await page.getByRole("textbox").fill(text);
  await page.getByRole("button", { name: /Commencer/ }).click();
  await expect(page).toHaveURL(/\/projets\/.+conversation=/);
  await expect(page.locator(".web-message.assistant")).toHaveCount(1);
}

async function say(page: Page, text: string) {
  const count = await page.locator(".web-message.assistant").count();
  await page.getByLabel("Votre réponse", { exact: true }).fill(text);
  await page.getByRole("button", { name: "Envoyer votre réponse" }).click();
  await expect(page.locator(".web-message.assistant")).toHaveCount(count + 1);
}

async function openSheet(page: Page) {
  await expect(page.locator(".web-message.assistant").first()).toBeVisible();
  await page.getByRole("button", { name: "Voir ma fiche", exact: true }).click();
  const sidebar = page.getByRole("complementary", { name: "Fiche du projet" });
  return await sidebar.isVisible() ? sidebar : page.getByRole("dialog", { name: "Fiche du projet" });
}

test("Les accès à la fiche et au dernier récapitulatif restent visibles après validation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const createdAt = "2026-01-01T00:00:00Z";
  const recap = (id: string, value: string) => ({
    id, role: "assistant", createdAt, content: value,
    display: { notes: [], card: { type: "recap", lead: "", intro: "", ask: "", rows: [{ label: "Activité", values: [value] }] } },
  });
  await page.route("**/api/conversations/demo", (route) => route.fulfill({ json: {
    status: "resumed", projectId: "demo", conversationId: "demo", projectVersion: 1, title: "Mes devis",
    canUndo: true, engine: "rules", maturity: "ready_to_share", summaryValidated: true, lastChannel: "web",
    facts: [], blocks: [], quickActions: [],
    messages: [recap("ancien", "Ancien texte"), recap("actuel", "Artisan plombier"),
      ...Array.from({ length: 20 }, (_, index) => ({
        id: `suite-${index}`, role: "assistant", createdAt, content: `Suite de la conversation ${index}`,
      }))],
  } }));
  await page.route("**/api/conversations/demo/resume", (route) => route.fulfill({ json: { text: null } }));
  await page.route("**/api/fichiers?**", (route) => route.fulfill({ json: { documents: [] } }));
  await page.goto("/projets/demo?conversation=demo");

  const sheetButton = page.getByRole("button", { name: "Voir ma fiche", exact: true });
  const recapButton = page.getByRole("button", { name: "Voir le récapitulatif", exact: true });
  await expect(sheetButton).toBeInViewport();
  await expect(recapButton).toBeInViewport();
  const sheet = await openSheet(page);
  await expect(sheet.getByRole("heading", { name: "Mes devis" })).toBeInViewport();
  if (await page.getByRole("dialog").isVisible()) {
    await page.keyboard.press("Escape");
    await expect(sheetButton).toBeFocused();
  } else {
    await expect(sheet).toBeFocused();
    expect((await sheet.boundingBox())?.width).toBeGreaterThan(420);
  }

  const currentRecap = page.locator("#message-actuel");
  await expect(currentRecap).not.toBeInViewport();
  await recapButton.press("Enter");
  await expect(currentRecap).toBeFocused();
  await expect(currentRecap.getByRole("button", { name: "Copier le récapitulatif" })).toBeInViewport();
});

test("A : idée précise, correction, récapitulatif et validation", async ({ page }) => {
  await start(page, "Je veux une application de réservation pour mon club de padel avec paiement.");
  await expect(page.getByRole("button", { name: "Voir le récapitulatif" })).toHaveCount(0);
  await page.getByRole("button", { name: /^Confirmer/ }).click();
  await expect(page.locator(".web-message.assistant")).toHaveCount(2);
  for (const text of [
    "Les adhérents appellent le club ou envoient un SMS, et on note sur un cahier.",
    "On rate des réservations et on a des doubles réservations.", "Les adhérents et l’équipe du club.",
    "Que les adhérents réservent seuls, sans appeler.", "Finalement sans paiement.",
    "Avant la saison de printemps.", "Zéro double réservation et moitié moins d’appels.",
  ]) await say(page, text);
  await expect(page.locator(".web-recap").last()).toBeVisible();
  await say(page, "Oui, c’est fidèle");
  const sheet = await openSheet(page);
  await expect(sheet.getByText("Prêt à relire", { exact: true })).toBeVisible();
  await sheet.getByRole("button", { name: "Modifier Votre activité", exact: true }).click();
  await sheet.getByRole("textbox", { name: /Votre activité — une idée par ligne/ }).fill("Gestion d’un club de padel");
  await sheet.getByRole("button", { name: "Enregistrer la rubrique" }).click();
  await expect(sheet.getByText("Modifié", { exact: true })).toBeVisible();
  await expect(sheet.getByText("Prêt à relire", { exact: true })).toBeVisible();
  if (await page.getByRole("dialog").isVisible()) await page.keyboard.press("Escape");
  await say(page, "Le budget est limité à 3000 euros.");
  const updatedSheet = await openSheet(page);
  await expect(updatedSheet.getByText("Besoin clarifié", { exact: true })).toBeVisible();
});

test("B : problème flou, trois pistes et choix", async ({ page }) => {
  await start(page, "Bonjour");
  for (const text of ["Je suis kiné, et franchement l’administratif me tue",
    "Les relances de patients qui oublient leurs rendez-vous", "Moi et ma secrétaire",
    "Moins de rendez-vous ratés", "Proposez-moi des pistes"]) await say(page, text);
  await expect(page.locator(".web-ideas").last().locator("li")).toHaveCount(3);
  await page.getByRole("button", { name: /^Choisir la piste 2/ }).click();
  await expect(page.locator(".web-message.user").last()).toContainText("La piste 2");
});

test("C : solution inconnue et rejet des pistes", async ({ page }) => {
  await start(page, "On reçoit 50 mails par jour de clients et on s’y perd");
  for (const text of ["Nous sommes une agence immobilière de 4 personnes",
    "Tout arrive dans une seule boîte mail que tout le monde lit", "Toute l’équipe",
    "Répondre à chaque client dans la journée", "Je ne sais pas"]) await say(page, text);
  await expect(page.locator(".web-ideas").last().locator("li")).toHaveCount(3);
  await say(page, "Aucune ne me convient");
  await expect(page.getByRole("button", { name: /^Choisir la piste/ })).toHaveCount(0);
});

test("D : correction puis arbitrage d’une contradiction", async ({ page }) => {
  await start(page, "Je veux une application mobile pour mes clients afin de commander en ligne.");
  for (const text of ["En fait non, plutôt un simple site web", "Je tiens une pizzeria", "Je suis traiteur"]) await say(page, text);
  await expect(page.locator(".web-message.assistant").last()).toContainText("?");
  await say(page, "Je retiens la nouvelle");
  const sheet = await openSheet(page);
  await expect(sheet.getByText("Traiteur", { exact: true })).toBeVisible();
  await expect(sheet.getByText("Une pizzeria", { exact: true })).toHaveCount(0);
});

test("E : reprise, édition clavier, origine, renommage, conflit et annulation", async ({ page: initialPage, context }) => {
  await start(initialPage, "Je suis plombier et je perds trop de temps à préparer mes devis.");
  const url = initialPage.url();
  const page = await context.newPage();
  await page.goto(url);
  await expect(page.getByRole("status")).toContainText("Bon retour");
  await page.reload();
  await expect(page.getByText(/^Bon retour/)).toHaveCount(0);
  let sheet = await openSheet(page);
  await sheet.getByRole("button", { name: /^Voir l’origine/ }).first().click();
  await expect(page.locator("[id^='message-']:focus")).toHaveCount(1);
  sheet = await openSheet(page);
  await sheet.getByRole("button", { name: "Modifier Votre activité", exact: true }).click();
  await sheet.getByRole("textbox", { name: /Votre activité — une idée par ligne/ }).fill("Artisan plombier");
  await sheet.getByRole("textbox", { name: /Votre activité — une idée par ligne/ }).press("Tab");
  await sheet.getByRole("button", { name: "Enregistrer la rubrique" }).press("Enter");
  await expect(sheet.getByText("Modifié", { exact: true })).toBeVisible();
  await sheet.getByRole("button", { name: "Renommer le projet" }).click();
  await sheet.getByRole("textbox", { name: "Titre du projet" }).fill("Mes devis");
  await sheet.getByRole("button", { name: "Enregistrer le titre" }).click();
  await expect(sheet.getByRole("heading", { name: "Mes devis" })).toBeVisible();
  if (await page.getByRole("dialog").isVisible()) await page.keyboard.press("Escape");
  const other = await context.newPage();
  await other.goto(url);
  await expect(other.locator(".web-message.assistant")).toHaveCount(1);
  await say(page, "Je les prépare sur papier puis je recopie tout.");
  await other.getByLabel("Votre réponse", { exact: true }).fill("Ma réponse conservée");
  await other.getByRole("button", { name: "Envoyer votre réponse" }).click();
  await expect(other.getByRole("alert").filter({ hasText: "autre onglet" })).toBeVisible();
  await expect(other.getByLabel("Votre réponse", { exact: true })).toHaveValue("Ma réponse conservée");
  await page.getByRole("button", { name: "Annuler mon dernier message" }).click();
  await expect(page.getByLabel("Votre réponse", { exact: true })).toHaveValue("Je les prépare sur papier puis je recopie tout.");
  await expect(page.locator(".web-message.assistant")).toHaveCount(1);
  sheet = await openSheet(page);
  await sheet.getByRole("button", { name: "Modifier Votre activité", exact: true }).click();
  await sheet.getByRole("textbox", { name: /Votre activité — une idée par ligne/ }).fill("");
  await sheet.getByRole("button", { name: "Enregistrer la rubrique" }).click();
  await expect(sheet.getByRole("button", { name: "Votre activité", exact: true })).toBeVisible();
  await other.close();
});

test("Accueil : la démonstration avance, se met en pause et reprend", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.install();
  await page.goto("/");
  const demo = page.getByRole("region", { name: "Voyez votre idée prendre forme" });
  await demo.scrollIntoViewIfNeeded();
  await expect(demo.getByRole("heading", { name: "Tout part d’une conversation" })).toBeVisible();
  await page.clock.runFor(8_500);
  await expect(demo.getByRole("button", { name: "Construisez", pressed: true })).toBeVisible();

  await demo.getByRole("button", { name: "Pause de la démonstration" }).click();
  await page.mouse.move(0, 0);
  await page.clock.runFor(8_500);
  await expect(demo.getByRole("heading", { name: "Votre projet se dessine" })).toBeVisible();

  await demo.getByRole("button", { name: "Reprendre la démonstration" }).click();
  await page.mouse.move(0, 0);
  await page.clock.runFor(8_500);
  await expect(demo.getByRole("button", { name: "Concrétisez", pressed: true })).toBeVisible();

  await demo.getByRole("button", { name: "Imaginez" }).click();
  await page.mouse.move(0, 0);
  await page.clock.runFor(8_500);
  await expect(demo.getByRole("button", { name: "Imaginez", pressed: true })).toBeVisible();
});

test("Accueil : étapes au clavier sans défilement en mouvement réduit", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await page.goto("/");
  const idea = page.getByRole("textbox", { name: "Décrivez votre idée ou votre problème" });
  const demo = page.getByRole("region", { name: "Voyez votre idée prendre forme" });
  await idea.fill("Mon idée à garder");
  await demo.scrollIntoViewIfNeeded();
  await page.clock.runFor(8_500);
  await expect(demo.getByRole("button", { name: /la démonstration/ })).toHaveCount(0);
  await expect(demo.getByRole("button", { name: "Imaginez", pressed: true })).toBeVisible();
  await demo.getByRole("button", { name: "Concrétisez" }).press("Enter");
  await expect(demo.getByRole("heading", { name: "Un expert peut vous aider" })).toBeVisible();
  await expect(demo.getByText(/utiliser l’IA pour créer plus vite un modèle de devis/)).toBeVisible();
  await expect(demo.getByRole("heading", { name: "Tout part d’une conversation" })).toHaveCount(0);
  await expect(idea).toHaveValue("Mon idée à garder");
  await expect(page).toHaveURL(/\/$/);
});

test("Accueil : une amorce garde le texte saisi et le brouillon survit au rechargement", async ({ page, context }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("BienDecider · De votre idée à un projet clair");
  const idea = page.getByRole("textbox", { name: "Décrivez votre idée ou votre problème" });
  await idea.fill("Je ressaisis tout dans Excel");
  await page.getByRole("button", { name: "J’ai une idée à explorer" }).click();
  await expect(idea).toHaveValue("J’ai une idée à explorer : Je ressaisis tout dans Excel");
  await page.getByRole("button", { name: "J’ai un problème à régler" }).click();
  await expect(idea).toHaveValue("J’ai un problème à régler : Je ressaisis tout dans Excel");
  await expect(idea).toBeFocused();

  await page.reload();
  await expect(idea).toHaveValue("J’ai un problème à régler : Je ressaisis tout dans Excel");
  const other = await context.newPage();
  await other.goto("/");
  await expect(other.getByRole("textbox", { name: "Décrivez votre idée ou votre problème" })).toHaveValue("");
  await other.close();

  await page.getByRole("button", { name: /Commencer/ }).click();
  await expect(page).toHaveURL(/\/projets\/.+conversation=/);
  await page.goto("/");
  await expect(idea).toHaveValue("");
});

test("Accueil : accroche avant la saisie et accès à l’espace développeurs et aux informations légales", async ({ page }, testInfo) => {
  if (testInfo.project.name === "mobile") await page.setViewportSize({ width: 320, height: 780 });
  await page.goto("/");
  const intro = page.getByText("BienDecider vous aide à y voir plus clair, à structurer votre projet et, si vous le souhaitez, à trouver le bon développeur pour le concrétiser rapidement avec le potentiel de l'IA.", { exact: true });
  const idea = page.getByRole("textbox", { name: "Décrivez votre idée ou votre problème" });
  await expect(intro).toBeInViewport({ ratio: 1 });
  const introBox = await intro.boundingBox();
  const ideaBox = await idea.boundingBox();
  expect(introBox && ideaBox && introBox.y + introBox.height <= ideaBox.y).toBe(true);
  await expect(page.getByText("Une idée, un besoin ou simplement une envie ?", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Ce qui est réel" })).toHaveCount(0);
  const developers = page.getByRole("navigation", { name: "Navigation principale" }).getByRole("link", { name: "Espace développeurs" });
  await expect(developers).toBeInViewport({ ratio: 1 });
  await developers.press("Enter");
  await expect(page.getByRole("heading", { name: "Projets publiés", exact: true })).toBeVisible();
  await page.goto("/");

  const legal = page.getByRole("navigation", { name: "Informations légales" });
  for (const [label, heading] of [
    ["Mentions légales", "Mentions légales"],
    ["Politique de confidentialité", "Politique de confidentialité"],
    ["CGU", "Conditions générales d’utilisation"],
  ]) {
    await legal.getByRole("link", { name: label, exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: heading, exact: true })).toBeVisible();
    await expect(page.getByText("Version provisoire du POC.", { exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
  }
  await page.goto("/a-propos");
  await expect(page).toHaveURL(/\/confidentialite$/);
});

test("320 px : pas de débordement, lien d’évitement et volet clavier", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  for (const route of ["/", "/a-propos", "/connexion"]) {
    await page.goto(route);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: /contenu/i })).toBeFocused();
  }
  await start(page, "Je suis plombier.");
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole("button", { name: "Voir ma fiche" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
});
