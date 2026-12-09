// Recette de bout en bout dans un vrai navigateur (Edge ou Chrome installés).
// Lancer depuis maquette/ : npm run test:e2e. CHROMIUM_PATH permet de désigner l'exécutable.
const {chromium} = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), {pathToFileURL} = require('node:url');

const ROOT = path.resolve(__dirname, '..'), SHOTS = path.join(__dirname, 'captures');
const URL = pathToFileURL(path.join(ROOT, 'index.html')).href + '?delai=0';
const BROWSERS = [process.env.CHROMIUM_PATH, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/chromium', '/usr/bin/google-chrome'].filter(Boolean);
const executablePath = BROWSERS.find(p => fs.existsSync(p));
const ALIX = {name:'Alix Dupont', email:'alix@exemple.fr', password:'motdepasse1'};
const results = [];

async function step(name, fn) {
  const t = Date.now();
  try { await fn(); results.push(['PASS', name]); console.log(`PASS  ${name} (${Date.now() - t} ms)`); }
  catch (e) { results.push(['FAIL', name]); console.log(`FAIL  ${name}\n      ${e.message.split('\n').filter(Boolean).slice(0, 6).join('\n      ')}`); process.exitCode = 1; }
}

(async () => {
  const browser = await chromium.launch({executablePath});
  fs.mkdirSync(SHOTS, {recursive:true});
  for (const f of fs.readdirSync(SHOTS)) fs.unlinkSync(path.join(SHOTS, f));
  const familiar = [], errors = [];

  async function open(viewport = {width:1366, height:900}) {
    const ctx = await browser.newContext({viewport});
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.exposeFunction('checkCopy', t => { if (/(?<!\p{L})(?:tu|toi|ton|ta|tes)(?!\p{L})/iu.test(t)) familiar.push(t.slice(0, 200)); });
    await page.addInitScript(() => addEventListener('DOMContentLoaded', () => new MutationObserver(() => window.checkCopy(document.body.innerText)).observe(document.body, {subtree:true, childList:true, characterData:true})));
    await page.goto(URL);
    return page;
  }
  const helpers = page => {
    const settled = n => page.waitForFunction(k => document.querySelectorAll('.msg.assistant:not([aria-hidden])').length > k && !document.querySelector('.typing'), n);
    return {
      async send(text) { const n = await page.locator('.msg.assistant').count(); await page.locator('#entry').fill(text); await page.locator('#entry').press('Enter'); await settled(n); },
      async start(text) { await page.locator('#entry').fill(text); await page.locator('#entry').press('Enter'); await settled(0); },
      async chip(label) { const n = await page.locator('.msg.assistant').count(); await page.locator('.dock .chip', {hasText:label}).first().click(); await settled(n); },
      last: () => page.locator('.msg.assistant:not([aria-hidden]) .msg-body').last().innerText(),
      panel: () => page.locator('#panel').innerText(),
      main: () => page.locator('main').innerText(),
      level: () => page.locator('.meter-labels b').innerText(),
      go: async route => { await page.goto(URL + '#/' + route); await page.waitForTimeout(50); },
      async noOverflow() {
        const r = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 ? null
          : location.hash + ' ' + [...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).slice(0, 3).map(e => e.tagName + '.' + e.className).join(' | '));
        assert.equal(r, null, 'débordement horizontal');
      },
      async login(email, password) { await this.go('connexion'); await page.locator('[name=email]').fill(email); await page.locator('[name=password]').fill(password); await page.locator('form[data-form=login] button.btn-primary').click(); await page.waitForTimeout(80); },
      async logout() { await page.locator('.account-menu summary').click(); await page.locator('.account-menu [data-action=logout]').click(); await page.waitForTimeout(80); },
      shot: async name => { await page.waitForTimeout(450); await page.screenshot({path:path.join(SHOTS, name + '.png')}); }
    };
  };
  const editField = async (page, key, value) => {
    await page.locator(`[data-action="edit:${key}"]`).first().click();
    await page.locator('#edit-' + key).fill(value);
    await page.locator('form[data-form="field"] button.btn-primary').click();
  };

  // ======== Parcours principal : invité → projet → compte → publication → mise en relation ========
  let page = await open(), u = helpers(page);
  await step('Accueil : promesse, mode d’emploi, sans inscription pour commencer', async () => {
    assert.match(await page.locator('h1').innerText(), /Repartez avec un projet clair/);
    assert.equal(await page.locator('.step').count(), 3);
    assert.match(await u.main(), /Sans inscription pour commencer/);
    assert.ok(await page.locator('.nav-login').isVisible());
    assert.equal(await page.locator('#projectNav').count(), 0);
    await u.shot('accueil');
  });
  await step('Accueil : un exemple pré-remplit la saisie sans l’envoyer', async () => {
    await page.locator('[data-action="example:2"]').click();
    assert.match(await page.locator('#entry').inputValue(), /padel/);
    assert.equal(await page.locator('.msg').count(), 0);
  });
  await step('A · idée précise : reformulation séparée de la question, fiche alimentée', async () => {
    await u.start('Je veux une application de réservation pour mon club de padel avec paiement.');
    assert.match(page.url(), /#\/conversation/);
    assert.match(await u.last(), /Partons de votre projet/);
    assert.ok(await page.locator('.msg.assistant .notes').last().isVisible(), 'notes « ajouté à votre fiche »');
    assert.match(await u.panel(), /Club sportif/);
    assert.match(await u.panel(), /Encore à aborder/);
  });
  await step('A · changement d’avis annoncé et visible dans le brief', async () => {
    for (const t of ['Les adhérents appellent le club ou envoient un SMS, et on note sur un cahier.', 'On rate des réservations et on a des doubles réservations.',
      'Les adhérents et l’équipe du club.', 'Que les adhérents réservent seuls, sans appeler.', 'Finalement sans paiement.']) await u.send(t);
    assert.match(await u.last(), /J’ai remplacé/);
    await page.locator('[data-action="tab:dev"]').click();
    assert.match(await u.panel(), /Hors périmètre\s*Paiement/);
    await page.locator('[data-action="tab:owner"]').click();
  });
  await step('A · partage impossible tant que le projet n’est pas mûr', async () => {
    await u.go('partager');
    assert.match(await u.main(), /pas encore prêt/);
    await page.locator('main [data-go="conversation"]').first().click();
  });
  await step('A · récapitulatif en carte, validé : « Prêt à partager »', async () => {
    await u.send('Avant la saison de printemps.');
    await u.send('Zéro double réservation et moitié moins d’appels.');
    assert.ok(await page.locator('.recap').last().isVisible());
    assert.match(await u.level(), /Besoin clarifié/);
    await u.chip('Oui, c’est fidèle');
    assert.match(await u.level(), /Prêt à partager/);
    assert.match(await u.panel(), /Un compte vous sera demandé à cette étape seulement/);
    assert.match(await page.locator('.panel-title').innerText(), /Mieux gérer rendez-vous et réservations · Club sportif/);
    await u.shot('conversation');
  });
  await step('Traçabilité et correction directe dans la fiche', async () => {
    await page.locator('#panel .src').first().click();
    await page.waitForSelector('.msg.flash');
    await editField(page, 'contraintes', 'Avant la saison de printemps\nBudget limité, à discuter');
    assert.match(await u.panel(), /Budget limité, à discuter\s*Modifié/);
    assert.match(await u.level(), /Prêt à partager/);
  });
  await step('F · le compte n’est demandé qu’au moment de publier, erreurs affichées', async () => {
    await page.locator('.dock .chip', {hasText:'Relire et partager'}).click();
    await page.waitForURL(/#\/partager/);
    assert.match(await u.main(), /Dernière étape avant de publier/);
    assert.equal(await page.locator('form[data-form=publish]').count(), 0);
    await u.shot('compte-avant-publication');
    await page.locator('form[data-form=signup] [name=name]').fill(ALIX.name);
    await page.locator('form[data-form=signup] [name=email]').fill('pas-une-adresse');
    await page.locator('form[data-form=signup] [name=password]').fill(ALIX.password);
    await page.locator('form[data-form=signup] button.btn-primary').click();
    assert.match(await page.locator('#f-email-err').innerText(), /pas valide/);
    assert.equal(await page.locator('form[data-form=signup] [name=name]').inputValue(), ALIX.name, 'la saisie est conservée');
    await page.locator('form[data-form=signup] [name=email]').fill(ALIX.email);
    await page.locator('form[data-form=signup] [name=password]').fill(ALIX.password);
    await page.locator('form[data-form=signup] button.btn-primary').click();
    await page.waitForSelector('form[data-form=publish]');
    assert.match(page.url(), /#\/partager/);
    assert.ok(await page.locator('.account-menu').isVisible());
  });
  await step('F · publication : coordonnée bloquée, consentement obligatoire, trois intéressés', async () => {
    await page.locator('[data-action="fix"]').click();
    await editField(page, 'contraintes', 'Avant la saison de printemps\nÉcrire à club@example.invalid');
    await u.go('partager');
    assert.ok(await page.locator('form[data-form="publish"] button.btn-primary').isDisabled());
    await u.go('conversation');
    await editField(page, 'contraintes', 'Avant la saison de printemps');
    await u.go('partager');
    await page.locator('form[data-form="publish"] button.btn-primary').click();
    assert.match(page.url(), /#\/partager/);
    await page.locator('input[name="consent"]').check();
    await page.locator('form[data-form="publish"] button.btn-primary').click();
    await page.waitForURL(/#\/contacts/);
    assert.equal(await page.locator('.pcard').count(), 3);
    assert.match(await page.locator('#notice').innerText(), /Fiche publiée/);
  });
  await step('F · accepter, échanger, retenir et décliner', async () => {
    await page.locator('.pcard', {hasText:'Inès'}).locator('[data-go^="contacts/"]').click();
    await page.locator('[data-action^="decide:accepted"]').click();
    await page.locator('[data-go^="echange/"]').click();
    await page.locator('#msg').fill('Bonjour Inès, pouvons-nous en parler cette semaine ?'); await page.locator('#msg').press('Enter');
    assert.match(await page.locator('.thread').innerText(), /réponse simulée/);
    await page.locator('.back').click();
    await page.locator('[data-action^="decide:selected"]').click();
    assert.match(await u.main(), /Retenu pour le projet/);
    await u.go('contacts');
    await page.locator('.pcard', {hasText:'Atelier'}).locator('[data-go^="contacts/"]').click();
    await page.locator('[data-action^="decide:declined"]').click();
    assert.match(await u.main(), /Décliné/);
    await u.go('contacts'); await u.shot('developpeurs-interesses');
  });
  await step('Le brouillon modifié après publication reste privé', async () => {
    await u.go('conversation');
    await editField(page, 'perimetre', 'Correction encore privée');
    await u.go('dev');
    await page.locator('.pcard', {hasText:'Mieux gérer rendez-vous'}).locator('[data-go^="dev/projet/"]').click();
    assert.doesNotMatch(await u.main(), /Correction encore privée/);
  });
  await step('Mes projets : badge, deuxième projet, liste à jour', async () => {
    await u.go('mes-projets');
    assert.equal(await page.locator('.pcard').count(), 1);
    assert.match(await u.main(), /réponse à donner/);
    await page.locator('main [data-action="new-project"]').first().click();
    await page.waitForSelector('form[data-form=start]');
    await u.start('Je perds du temps à relancer mes factures impayées.');
    await u.go('mes-projets');
    assert.equal(await page.locator('.pcard').count(), 2);
    assert.match(await u.main(), /Relancer les impayés/);
    await u.shot('mes-projets');
  });
  await step('Déconnexion, page protégée, reconnexion avec retour à la page demandée', async () => {
    await u.logout();
    assert.ok(await page.locator('.nav-login').isVisible());
    assert.equal(await page.locator('#projectNav').count(), 0, 'le projet du compte n’est plus visible');
    await u.go('mes-projets');
    assert.match(await u.main(), /Connectez-vous pour accéder à cette page/);
    await page.locator('[name=email]').fill(ALIX.email);
    await page.locator('[name=password]').fill('mauvais-mdp');
    await page.locator('form[data-form=login] button.btn-primary').click();
    assert.match(await u.main(), /incorrect/);
    await page.locator('[name=password]').fill(ALIX.password);
    await page.locator('form[data-form=login] button.btn-primary').click();
    await page.waitForFunction(() => /Mes projets/.test(document.querySelector('main h1')?.textContent || ''));
    assert.match(page.url(), /mes-projets/);
  });
  await step('Mon compte : nom, mot de passe, notifications', async () => {
    await page.locator('.account-menu summary').click();
    await page.locator('.account-menu [data-go=compte]').click();
    await page.locator('form[data-form=account] [name=name]').fill('Alix Durand');
    await page.locator('form[data-form=account] button').click();
    assert.match(await page.locator('h1').innerText(), /Alix Durand/);
    await page.locator('[name=current]').fill('faux-mdp-123');
    await page.locator('[name=next]').fill('nouveau-mdp-1');
    await page.locator('form[data-form=password] button').click();
    assert.match(await u.main(), /actuel est incorrect/);
    await page.locator('[name=current]').fill(ALIX.password);
    await page.locator('[name=next]').fill('nouveau-mdp-1');
    await page.locator('form[data-form=password] button').click();
    assert.match(await page.locator('form[data-form=password]').innerText(), /Enregistré/);
    await u.shot('mon-compte');
    await u.logout();
    await u.login(ALIX.email, 'nouveau-mdp-1');
    assert.ok(await page.locator('.account-menu').isVisible());
    await u.logout();
  });

  // ======== Scénario G : développeurs ========
  await step('G · compte de démonstration : candidatures et échange avec le porteur', async () => {
    await u.go('connexion');
    await page.locator('[data-action="demo-login:ines@demo.fr"]').click();
    await page.waitForURL(/#\/dev$/);
    assert.ok(await page.locator('.pcard').count() >= 3);
    await page.locator('.navlink[data-go="dev/echanges"]').click();
    await page.waitForURL(/dev\/echanges/);
    const apps = await u.main();
    assert.match(apps, /Mieux gérer rendez-vous/);
    assert.match(await page.locator('.pcard', {hasText:'Mieux gérer rendez-vous'}).innerText(), /Échange ouvert/);
    assert.match(await page.locator('.pcard', {hasText:'fleuriste'}).innerText(), /Intérêt envoyé/);
    await page.locator('.pcard', {hasText:'Mieux gérer rendez-vous'}).locator('[data-go^="dev/echange/"]').click();
    await page.waitForURL(/dev\/echange\//);
    assert.match(await page.locator('h1').innerText(), /Échange avec Alix/);
    assert.match(await page.locator('.thread').innerText(), /pouvons-nous en parler/);
    await page.locator('#msg').fill('Avec plaisir, jeudi matin ?'); await page.locator('#msg').press('Enter');
    assert.match(await page.locator('.thread').innerText(), /jeudi matin/);
    await u.shot('echange-developpeur');
    await u.go('mes-projets');
    assert.match(await u.main(), /pas disponible avec ce compte/);
    await u.logout();
  });
  await step('G · inscription développeur depuis une fiche, intérêt puis retrait', async () => {
    await u.go('dev/projet/demo-kine');
    await page.locator('main [data-go="inscription/dev"]').click();
    assert.ok(await page.locator('.role-card.on', {hasText:'Développeur'}).isVisible());
    await page.locator('[name=name]').fill('Sam Leroy');
    await page.locator('[name=email]').fill('sam@exemple.fr');
    await page.locator('[name=password]').fill('motdepasse2');
    await page.locator('[name=skills]').fill('Rappels SMS, applications web');
    await page.locator('form[data-form=signup] button.btn-primary').click();
    assert.match(await u.main(), /Acceptez les conditions/);
    await page.locator('[name=password]').fill('motdepasse2');
    await page.locator('[name=terms]').check();
    await page.locator('form[data-form=signup] button.btn-primary').click();
    await page.waitForURL(/dev\/projet\/demo-kine/);
    await page.locator('[name=message]').fill('Intéressé par les rappels SMS.');
    await page.locator('form[data-form="interest"] button').click();
    assert.match(await u.main(), /Intérêt envoyé/);
    await page.locator('[data-action^="withdraw:"]').click();
    assert.ok(await page.locator('form[data-form="interest"]').isVisible());
  });
  await step('Profil public développeur visible par le porteur', async () => {
    await u.go('compte');
    await page.locator('form[data-form=devprofile] [name=headline]').fill('Développeur indépendant, rappels et agendas');
    await page.locator('form[data-form=devprofile] [name=experience]').fill('6 ans');
    await page.locator('form[data-form=devprofile] button').click();
    assert.match(await page.locator('form[data-form=devprofile]').innerText(), /Enregistré/);
    await u.go('dev/projet/demo-fleuriste');
    await page.locator('[name=message]').fill('Je connais bien les registres partagés.');
    await page.locator('form[data-form="interest"] button').click();
    await u.logout();
    await page.locator('.nav-login').click();
    await page.locator('[data-action="demo-login:camille@demo.fr"]').click();
    await page.waitForURL(/mes-projets/);
    await page.locator('.pcard').first().locator('[data-action^="open:"]').first().click();
    await page.locator('.pcard', {hasText:'Sam Leroy'}).locator('[data-go^="contacts/"]').click();
    await page.waitForURL(/contacts\/./);
    assert.match(await u.main(), /rappels et agendas[\s\S]*6 ans/);
    await u.logout();
  });
  await step('Mot de passe oublié : lien simulé, nouveau mot de passe, connexion', async () => {
    await u.go('connexion');
    await page.locator('main [data-go="mot-de-passe"]').click();
    await page.locator('[name=email]').fill('sam@exemple.fr');
    await page.locator('form[data-form=forgot] button').click();
    await page.locator('main [data-go^="mot-de-passe/"]').click();
    await page.locator('[name=next]').fill('court');
    await page.locator('form[data-form=reset] button').click();
    assert.match(await u.main(), /8 caractères/);
    await page.locator('[name=next]').fill('motdepasse3');
    await page.locator('form[data-form=reset] button').click();
    await page.waitForURL(/connexion/);
    assert.equal(await page.locator('[name=email]').inputValue(), 'sam@exemple.fr');
    await page.locator('[name=password]').fill('motdepasse3');
    await page.locator('form[data-form=login] button.btn-primary').click();
    await page.waitForURL(/#\/dev$/);
  });
  await step('Suppression du compte développeur', async () => {
    await u.go('compte/supprimer');
    await page.locator('[data-action="delete-account"]').click();
    await page.waitForSelector('.nav-login');
    await u.login('sam@exemple.fr', 'motdepasse3');
    assert.match(await u.main(), /incorrect/);
  });
  await page.context().close();

  // ======== Scénarios B, C, E (invité) ========
  page = await open(); u = helpers(page);
  await step('B · problème flou : accueil poli, activité comprise, pistes en cartes', async () => {
    await u.start('Bonjour');
    assert.match(await u.last(), /Racontez-moi ce qui vous amène/);
    for (const t of ['Je suis kiné, et franchement l’administratif me tue', 'Les relances de patients qui oublient leurs rendez-vous', 'Moi et ma secrétaire', 'Moins de rendez-vous ratés']) await u.send(t);
    assert.match(await u.panel(), /Kiné/);
    await u.chip('Proposez-moi des pistes');
    assert.equal(await page.locator('.ideas li').count(), 3);
    assert.match(await u.last(), /Sans développement[\s\S]*Outil existant[\s\S]*Développement sur mesure/);
    await u.shot('pistes');
    const n = await page.locator('.msg.assistant').count();
    await page.locator('.ideas li').nth(1).locator('button').click();
    await page.waitForFunction(k => document.querySelectorAll('.msg.assistant:not([aria-hidden])').length > k && !document.querySelector('.typing'), n);
    assert.match(await u.panel(), /Réservation en ligne des créneaux/);
    assert.equal(await page.locator('.ideas button').count(), 0, 'les boutons d’une ancienne proposition disparaissent');
  });
  await step('Annuler le dernier message depuis les options', async () => {
    const n = await page.locator('.msg').count();
    await page.locator('.dock-tools summary').click();
    await page.locator('[data-action="undo"]').click();
    assert.equal(await page.locator('.msg').count(), n - 2);
    assert.doesNotMatch(await u.panel(), /Réservation en ligne des créneaux/);
  });
  await step('E · reprise après interruption : point d’étape et question en attente', async () => {
    await page.evaluate(() => sessionStorage.clear());
    await page.goto(URL); await page.reload();
    await page.locator('#projectNav').click();
    await page.waitForSelector('.msg.resume');
    assert.match(await u.last(), /Bon retour[\s\S]*Besoin clarifié/);
    await page.reload();
    assert.equal(await page.locator('.msg.resume').count(), 1);
  });
  await step('Invité : « Nouveau projet » prévient avant de remplacer le projet en cours', async () => {
    await page.locator('.dock-tools summary').click();
    await page.locator('.dock-tools [data-action="new-project"]').click();
    assert.match(await page.locator('h1').innerText(), /Garder/);
    await page.locator('main [data-go="conversation"]').last().click();
    assert.ok(await page.locator('#stream').isVisible(), 'le projet est intact');
  });
  await step('Deux onglets : les changements de l’un apparaissent dans l’autre', async () => {
    const other = await page.context().newPage();
    await other.goto(URL + '#/connexion');
    await other.locator('[data-action="demo-login:ines@demo.fr"]').click();
    await page.waitForFunction(() => !!document.querySelector('.account-menu'));
    await other.locator('.account-menu summary').click();
    await other.locator('.account-menu [data-action=logout]').click();
    await page.waitForFunction(() => !!document.querySelector('.nav-login'));
    assert.ok(await page.locator('#projectNav').isVisible(), 'le projet invité est toujours là');
    await other.close();
  });
  await page.context().close();

  page = await open(); u = helpers(page);
  await step('C · solution inconnue : « je ne sais pas » mène aux pistes', async () => {
    await u.start('On reçoit 50 mails par jour de clients et on s’y perd');
    for (const t of ['Nous sommes une agence immobilière de 4 personnes', 'Tout arrive dans une seule boîte mail que tout le monde lit', 'Toute l’équipe', 'Répondre à chaque client dans la journée']) await u.send(t);
    await u.send('Je ne sais pas');
    assert.equal(await page.locator('.ideas li').count(), 3);
    assert.match(await u.last(), /boîte de réception partagée/);
  });
  await page.context().close();

  // ======== Mobile ========
  page = await open({width:390, height:844}); u = helpers(page);
  await step('D · mobile : changement d’avis et contradiction arbitrée', async () => {
    await u.noOverflow();
    await u.shot('accueil-mobile');
    await u.start('Je veux une application mobile pour mes clients afin de commander en ligne.');
    await u.send('En fait non, plutôt un simple site web');
    assert.match(await u.last(), /J’ai remplacé «\s?Une application mobile pour mes clients\s?» par «\s?Un simple site web\s?»/);
    await u.send('Je tiens une pizzeria');
    await u.send('Je suis traiteur');
    assert.match(await u.last(), /Lequel dois-je retenir/);
    await u.chip('Retenir');
    await u.noOverflow();
    const box = await page.locator('#entry').boundingBox();
    assert.ok(box && box.y + box.height <= 844, 'la saisie reste visible');
    await u.shot('conversation-mobile');
  });
  await step('Mobile : fiche en volet, ouverture et fermeture', async () => {
    await page.locator('.panel-toggle').click();
    await page.waitForTimeout(400);
    assert.match(await page.locator('#panel').innerText(), /Traiteur/);
    await u.shot('fiche-mobile');
    await page.locator('[data-action="panel-close"]').click();
    await page.waitForTimeout(400);
    assert.ok(!(await page.locator('#panel').isVisible()));
  });
  await step('Sécurité d’affichage : le HTML saisi reste du texte', async () => {
    await u.send('<b>texte littéral</b>');
    assert.equal(await page.locator('.bubble b').count(), 0);
    assert.ok(await page.locator('.msg.user .bubble', {hasText:'<b>texte littéral</b>'}).isVisible());
  });
  await step('Mobile 320 px : aucune page ne déborde, menu du compte utilisable', async () => {
    await page.setViewportSize({width:320, height:700});
    for (const r of ['', 'dev', 'dev/projet/demo-kine', 'a-propos', 'inscription', 'mot-de-passe', 'connexion']) { await u.go(r); await u.noOverflow(); }
    await page.locator('[data-action="demo-login:camille@demo.fr"]').click();
    // Le projet commencé en invité est rattaché au compte : retour direct à la conversation.
    await page.waitForURL(/#\/conversation/);
    assert.match(await page.locator('#projectNav').innerText(), /Mon projet/);
    for (const r of ['mes-projets', 'compte', 'contacts']) { await u.go(r); await u.noOverflow(); }
    await page.locator('.account-menu summary').click();
    assert.ok(await page.locator('.account-menu [data-go=compte]').isVisible());
    await u.shot('menu-compte-mobile');
    await page.keyboard.press('Escape');
    await u.go('#/%'); await page.reload();
    assert.ok(await page.locator('main h1').isVisible(), 'adresse mal formée tolérée');
  });
  await page.context().close();

  // ======== Clavier ========
  page = await open(); u = helpers(page);
  await step('Clavier seul : saisie, envoi, annonce de la réponse', async () => {
    for (let i = 0; i < 15 && !(await page.locator('#entry').evaluate(e => e === document.activeElement)); i++) await page.keyboard.press('Tab');
    await page.keyboard.insertText('Je perds trop de temps à préparer mes devis.');
    await page.keyboard.press('Enter');
    await page.waitForSelector('.msg.assistant:not([aria-hidden])');
    await page.waitForFunction(() => document.activeElement?.id === 'entry');
    await page.waitForFunction(() => /BienDecider/.test(document.getElementById('announce').textContent));
  });
  await step('Réinitialisation de la démonstration', async () => {
    await u.go('a-propos');
    await page.locator('[data-action="reset-demo"]').click();
    await page.waitForSelector('form[data-form=start]');
    assert.equal(await page.locator('#projectNav').count(), 0);
  });
  await page.context().close();

  await step('Vouvoiement systématique et aucune erreur JavaScript', async () => {
    assert.deepEqual(familiar, []);
    assert.deepEqual(errors, []);
  });
  await browser.close();
  const fail = results.filter(r => r[0] === 'FAIL').length;
  console.log(`\n${results.length - fail}/${results.length} contrôles réussis · navigateur : ${executablePath || 'Chromium de Playwright'}`);
})().catch(e => { console.error(e); process.exitCode = 1; });
