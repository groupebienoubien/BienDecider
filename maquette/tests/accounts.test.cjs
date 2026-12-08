// Comptes, droits et mise en relation, sans navigateur.
// Lancer : node --test tests/accounts.test.cjs (depuis maquette/)
const test = require('node:test'), assert = require('node:assert/strict');
const load = require('./load.cjs');

async function readyProject(BA) {
  const p = BA.store.project();
  BA.store.commit(p);
  for (const t of ['Je veux une application de réservation pour mon club de padel.', 'Les adhérents appellent le club, et on note sur un cahier.',
    'On a des doubles réservations.', 'Les adhérents et l’équipe du club.', 'Que les adhérents réservent seuls.', 'Avant la saison de printemps.',
    'Zéro double réservation.', 'Oui']) await BA.conversation.send(p, t);
  return p;
}

test('inscription : validations, unicité de l’adresse, rôle obligatoire', () => {
  const {auth} = load();
  assert.equal(auth.signup({role:'entrepreneur', name:'A', email:'a@b.fr', password:'12345678'}).field, 'name');
  assert.equal(auth.signup({role:'entrepreneur', name:'Alix', email:'pas-un-email', password:'12345678'}).field, 'email');
  assert.equal(auth.signup({role:'entrepreneur', name:'Alix', email:'alix@exemple.fr', password:'court'}).field, 'password');
  assert.equal(auth.signup({role:'dev', name:'Alix', email:'alix@exemple.fr', password:'12345678'}).field, 'skills');
  assert.equal(auth.signup({role:'admin', name:'Alix', email:'alix@exemple.fr', password:'12345678'}).field, 'role');
  assert.equal(auth.signup({role:'entrepreneur', name:'Camille', email:'CAMILLE@demo.fr', password:'12345678'}).field, 'email');
  assert.ok(auth.signup({role:'entrepreneur', name:'Alix', email:'Alix@Exemple.fr', password:'12345678'}).ok);
  assert.equal(auth.user().email, 'alix@exemple.fr');
});

test('connexion : mauvais mot de passe refusé, comptes de démonstration utilisables', () => {
  const {auth, demo} = load();
  assert.equal(auth.login('camille@demo.fr', 'mauvais').ok, false);
  assert.equal(auth.user(), null);
  assert.ok(auth.login('Camille@demo.fr', demo.PASSWORD).ok);
  assert.equal(auth.user().role, 'entrepreneur');
  auth.logout();
  assert.equal(auth.user(), null);
});

test('le projet commencé sans compte est rattaché au compte créé ensuite', async () => {
  const BA = load(), p = await readyProject(BA);
  assert.equal(p.ownerId, null);
  assert.equal(BA.matching.canPublish(p).ok, false, 'pas de publication sans compte');
  const res = BA.auth.signup({role:'entrepreneur', name:'Alix Dupont', email:'alix@exemple.fr', password:'12345678'});
  assert.equal(res.attached, p);
  assert.equal(p.ownerId, BA.auth.user().id);
  assert.ok(BA.matching.publish(p, 'Réseau de démonstration'));
  assert.equal(p.interests.length, 3);
  assert.equal(JSON.stringify(BA.store.projectsOf(BA.auth.user().id).map(x => x.id)), JSON.stringify([p.id]));
});

test('un projet n’est visible que par son propriétaire ; la déconnexion le referme', async () => {
  const BA = load(), p = await readyProject(BA);
  BA.auth.signup({role:'entrepreneur', name:'Alix Dupont', email:'alix@exemple.fr', password:'12345678'});
  BA.auth.logout();
  assert.notEqual(BA.store.project().id, p.id);
  assert.equal(BA.store.open(p.id), null);
  BA.auth.login('camille@demo.fr', BA.demo.PASSWORD);
  assert.equal(BA.store.open(p.id), null, 'un autre entrepreneur n’y accède pas');
  BA.auth.logout();
  BA.auth.login('alix@exemple.fr', '12345678');
  assert.equal(BA.store.open(p.id), p);
});

test('développeur : intérêt unique, échange après acceptation, prénom du porteur révélé', () => {
  const BA = load(), {auth, matching: MT, store: S} = BA;
  auth.login('ines@demo.fr', BA.demo.PASSWORD);
  const inès = auth.user();
  assert.equal(MT.express(inès.id, 'demo-fleuriste', 'Encore moi'), false, 'déjà manifestée dans les données de démonstration');
  assert.ok(MT.express(inès.id, 'demo-kine', 'Intéressée par les rappels'));
  assert.equal(MT.express(inès.id, 'demo-kine', 'Doublon'), false);
  assert.equal(MT.applications(inès.id).length, 2);
  const p = S.find('demo-fleuriste'), it = MT.interestOf(inès.id, p.id);
  assert.equal(MT.post(p, it.id, 'dev', 'Bonjour'), false, 'pas de message avant acceptation');
  auth.logout(); auth.login('camille@demo.fr', BA.demo.PASSWORD);
  assert.ok(MT.decide(p, it.id, 'accepted'));
  assert.ok(MT.post(p, it.id, 'owner', 'Bonjour Inès'));
  assert.equal(p.threads[it.id].length, 2, 'réponse simulée unique du compte de démonstration');
  assert.equal(MT.ownerName(p), 'Camille');
});

test('mot de passe : changement, réinitialisation par lien, suppression de compte', () => {
  const {auth} = load();
  auth.signup({role:'dev', name:'Sam', email:'sam@exemple.fr', password:'12345678', skills:'Web'});
  assert.equal(auth.changePassword('faux', 'nouveau-mdp').field, 'current');
  assert.ok(auth.changePassword('12345678', 'nouveau-mdp').ok);
  auth.logout();
  assert.ok(auth.login('sam@exemple.fr', 'nouveau-mdp').ok);
  auth.logout();
  const {token} = auth.requestReset('sam@exemple.fr');
  assert.ok(token);
  assert.equal(auth.requestReset('inconnu@exemple.fr').token, null);
  assert.ok(auth.resetPassword(token, 'encore-un-autre').ok);
  assert.equal(auth.resetPassword(token, 'encore-un-autre').ok, false, 'lien à usage unique');
  assert.ok(auth.login('sam@exemple.fr', 'encore-un-autre').ok);
  assert.ok(auth.deleteAccount());
  assert.equal(auth.login('sam@exemple.fr', 'encore-un-autre').ok, false);
});

test('le projet invité survit à une connexion développeur et reste rattachable', async () => {
  const BA = load(), p = await readyProject(BA);
  BA.auth.login('ines@demo.fr', BA.demo.PASSWORD);
  assert.notEqual(BA.store.project().id, p.id, 'un développeur ne voit pas le projet invité');
  BA.auth.logout();
  assert.equal(BA.store.project().id, p.id, 'l’invité retrouve son projet');
  const res = BA.auth.login('camille@demo.fr', BA.demo.PASSWORD);
  assert.equal(res.attached, p);
});

test('supprimer un compte développeur retire ses intérêts et ses échanges', () => {
  const BA = load(), p = BA.store.find('demo-fleuriste');
  BA.auth.login('theo@demo.fr', BA.demo.PASSWORD);
  assert.ok(p.interests.some(i => i.devId === 'dev-theo'));
  BA.auth.deleteAccount();
  assert.ok(!p.interests.some(i => i.devId === 'dev-theo'));
  assert.equal(p.threads['seed-i1'], undefined);
});
