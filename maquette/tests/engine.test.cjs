// Banc du moteur conversationnel : décisions, faits et maturité, sans navigateur.
// Lancer : node --test tests/engine.test.cjs (depuis maquette/)
const test = require('node:test'), assert = require('node:assert/strict');
const BA = require('./load.cjs')();
const M = BA.model, replies = [];

async function talk(turns, p = M.project()) {
  for (const t of turns) { const r = await BA.conversation.send(p, t); replies.push(r.reply); }
  return p;
}
const vals = (p, k) => p.facts[k].map(x => x.value).join(' | ');
const last = p => p.conversation.at(-1).text;

test('le bruit et les accusés de réception ne remplissent jamais la fiche', async () => {
  const p = await talk(['ok', 'oui', 'merci', '?', 'Bonjour']);
  assert.equal(M.FIELDS.reduce((n, f) => n + p.facts[f.key].length, 0), 0);
  assert.equal(M.maturity(p).level, 0);
  assert.match(p.conversation[1].text, /Racontez-moi ce qui vous amène/);
});

test('A · idée précise : changement d’avis, récapitulatif validé, projet prêt', async () => {
  const p = await talk(['Je veux une application de réservation pour mon club de padel avec paiement.',
    'Les adhérents appellent le club ou envoient un SMS, et on note sur un cahier.',
    'On rate des réservations et on a des doubles réservations.', 'Les adhérents et l’équipe du club.',
    'Que les adhérents réservent seuls, sans appeler.', 'Finalement sans paiement.']);
  assert.equal(p.path, 'solution');
  assert.match(vals(p, 'actuel'), /appellent le club/);
  assert.doesNotMatch(vals(p, 'utilisateurs'), /appellent/);
  assert.doesNotMatch(vals(p, 'perimetre'), /paiement/i);
  assert.match(vals(p, 'exclusions'), /paiement/i);
  assert.match(last(p), /J’ai remplacé/);
  await talk(['Avant la saison de printemps.', 'Zéro double réservation et moitié moins d’appels.'], p);
  assert.equal(p.awaiting?.type, 'recap', 'le récapitulatif doit être proposé quand le contenu est complet');
  assert.equal(M.maturity(p).level, 1, 'pas prêt sans validation du récapitulatif');
  await talk(['Oui, c’est fidèle'], p);
  assert.equal(M.maturity(p).level, 2);
  await talk(['Contrainte : budget de 3 000 euros maximum.'], p);
  assert.equal(p.awaiting?.type, 'recap', 'une nouvelle information invalide le récapitulatif');
  assert.equal(M.maturity(p).level, 1);
});

test('B · problème flou : activité comprise, pistes adaptées au vrai sujet', async () => {
  const p = await talk(['Bonjour', 'Je suis kiné, et franchement l’administratif me tue', 'Les relances de patients qui oublient leurs rendez-vous',
    'Moi et ma secrétaire', 'Moins de rendez-vous ratés']);
  assert.equal(vals(p, 'activite'), 'Kiné');
  assert.equal(p.topic, 'rdv');
  assert.equal(M.maturity(p).level, 1);
  assert.match(last(p), /pistes/);
  await talk(['Proposez-moi des pistes'], p);
  assert.equal(p.awaiting?.type, 'ideas');
  assert.match(last(p), /rappels/i);
  await talk(['La 2'], p);
  assert.match(vals(p, 'perimetre'), /Réservation en ligne/);
  assert.equal(p.approach, 'outil');
});

test('C · solution inconnue : « je ne sais pas » déclenche des pistes, pas un abandon', async () => {
  const p = await talk(['On reçoit 50 mails par jour de clients et on s’y perd', 'Nous sommes une agence immobilière de 4 personnes',
    'Tout arrive dans une seule boîte mail que tout le monde lit', 'Toute l’équipe', 'Répondre à chaque client dans la journée', 'Je ne sais pas']);
  assert.match(vals(p, 'probleme'), /50 mails.*s’y perd/);
  assert.equal(p.awaiting?.type, 'ideas');
  assert.match(last(p), /boîte de réception partagée/);
  await talk(['Aucune ne me convient'], p);
  assert.equal(p.pending, 'perimetre');
  assert.equal(p.awaiting, null);
});

test('D · changement d’avis explicite et contradiction implicite', async () => {
  const p = await talk(['Je veux une application mobile pour mes clients afin de commander en ligne.', 'En fait non, plutôt un simple site web']);
  assert.equal(vals(p, 'perimetre'), 'Un simple site web');
  await talk(['Je tiens une pizzeria', 'Je suis traiteur'], p);
  assert.equal(p.awaiting?.type, 'conflict', 'une activité contradictoire est soumise à arbitrage');
  assert.match(vals(p, 'activite'), /pizzeria/, 'rien n’est remplacé en silence');
  await talk(['Je retiens la nouvelle'], p);
  assert.equal(vals(p, 'activite'), 'Traiteur');
  assert.equal(p.awaiting, null);
});

test('D · une exclusion puis une demande contraire déclenchent un arbitrage', async () => {
  const p = await talk(['Je veux un site pour mes clients afin de prendre des réservations. Je ne veux pas de paiement en ligne.']);
  assert.match(vals(p, 'exclusions'), /Paiement en ligne/);
  await talk(['Je veux aussi le paiement en ligne'], p);
  assert.equal(p.awaiting?.type, 'conflict');
  await talk(['La nouvelle'], p);
  assert.equal(p.facts.exclusions.length, 0);
  assert.match(vals(p, 'perimetre'), /paiement en ligne/i);
});

test('E · reprise après interruption : point d’étape et prochaine question, sans doublon', async () => {
  const p = await talk(['Je suis plombier et je perds trop de temps à préparer mes devis.']);
  const text = BA.conversation.resume(p);
  assert.match(text, /Bon retour/);
  assert.match(text, /Exploration/);
  assert.match(text, /\?$/);
  assert.equal(BA.conversation.resume(p), null);
});

test('« je ne sais pas » : une aide d’abord, puis le point reste ouvert et tracé', async () => {
  const p = await talk(['Je suis plombier et je perds trop de temps à préparer mes devis.', 'Je ne sais pas']);
  assert.match(last(p), /prenons un exemple/);
  assert.ok(!p.unknown.actuel);
  await talk(['Je ne sais pas'], p);
  assert.ok(p.unknown.actuel);
  assert.match(vals(p, 'hypotheses'), /aujourd’hui : à préciser/);
});

test('une hésitation est marquée « à confirmer » et bloque la maturité jusqu’à confirmation', async () => {
  const p = await talk(['Je dois préparer des commandes pour mes collègues afin de suivre les départs. Première version : peut-être un registre.']);
  assert.equal(p.facts.perimetre[0].value, 'Un registre');
  assert.equal(p.facts.perimetre[0].status, 'à confirmer');
  assert.ok(!M.maturity(p).checks.find(c => c.key === 'perimetre').ok);
});

test('questions de l’entrepreneur : réponse honnête ou ajout aux points à voir', async () => {
  const p = await talk(['Je suis plombier et je perds trop de temps à préparer mes devis.', 'Combien ça va coûter ?']);
  assert.match(last(p), /aucun tarif/);
  assert.match(last(p), /Pour revenir à votre projet/);
  await talk(['Est-ce que l’outil pourra lire mes anciens devis ?'], p);
  assert.match(vals(p, 'hypotheses'), /anciens devis/);
});

test('annuler le dernier tour restaure l’état précédent', async () => {
  const p = await talk(['Je veux une application de réservation pour mon club de padel avec paiement.']);
  const before = JSON.stringify(p.facts);
  await talk(['Finalement sans paiement.'], p);
  assert.notEqual(JSON.stringify(p.facts), before);
  assert.ok(BA.conversation.undo(p));
  assert.equal(JSON.stringify(p.facts), before);
  assert.equal(p.conversation.length, 2);
});

test('le brief partagé ne contient ni conversation ni identité', async () => {
  const p = await talk(['Je suis plombier et je perds trop de temps à préparer mes devis.']);
  const b = JSON.stringify(M.brief(p));
  assert.doesNotMatch(b, /conversation|"who"/);
  assert.equal(M.brief(p).fields.length, M.FIELDS.length);
});

test('récapitulatif : « oui, mais… » ou « oui, et aussi… » corrigent au lieu de valider', async () => {
  const toRecap = ['Je veux une application de réservation pour mon club de padel.', 'Les adhérents appellent le club, et on note sur un cahier.',
    'On a des doubles réservations.', 'Les adhérents et l’équipe du club.', 'Que les adhérents réservent seuls.', 'Avant la saison de printemps.', 'Zéro double réservation.'];
  const p = await talk(toRecap);
  assert.equal(p.awaiting?.type, 'recap');
  await talk(['Oui mais il manque la gestion des cours collectifs'], p);
  assert.match(vals(p, 'perimetre'), /gestion des cours collectifs/);
  assert.equal(M.maturity(p).level, 1);
  assert.equal(p.awaiting?.type, 'recap', 'un nouveau récapitulatif est proposé');
  await talk(['Oui, et il faut aussi un budget de 3000 euros maximum.'], p);
  assert.match(vals(p, 'contraintes'), /3000 euros/);
  assert.match(vals(p, 'contraintes'), /printemps/, 'l’ajout ne remplace pas la contrainte existante');
  assert.equal(M.maturity(p).level, 1);
  await talk(['Oui'], p);
  assert.equal(M.maturity(p).level, 2);
  assert.ok(p.quick.some(q => q.go === 'partager'), 'la suggestion mène à l’écran de partage');
});

test('une contradiction n’efface pas les autres informations du même message', async () => {
  const p = await talk(['Je tiens une pizzeria', 'Je suis traiteur et je perds des heures à recopier les commandes.']);
  assert.equal(p.awaiting?.type, 'conflict');
  assert.match(vals(p, 'probleme'), /recopier les commandes/);
});

test('le brief partagé expose le secteur, jamais le nom ou l’adresse saisis ; les adresses sont repérées', async () => {
  const p = await talk(['Je tiens la pizzeria Chez Mario rue Victor Hugo à Lyon et je perds du temps au téléphone.']);
  assert.equal(M.brief(p).sector, 'Restauration');
  assert.ok(BA.matching.sensitive(p).length > 0);
});

test('toutes les réponses vouvoient et posent au plus une question', () => {
  assert.ok(replies.length > 40);
  for (const r of replies) {
    assert.doesNotMatch(r, /(?<!\p{L})(?:tu|toi|ton|ta|tes|t’|t')(?!\p{L})/iu, r);
    assert.ok((r.match(/\?/g) || []).length <= 1, 'Plusieurs questions : ' + r);
  }
});
