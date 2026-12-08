'use strict';
// Modèle du projet : rubriques, statuts, provenance et maturité. Aucun accès au DOM.
BA.model = (() => {
  const {uid, now, cap, clean, short} = BA.util;

  // essential : niveau de maturité auquel la rubrique devient obligatoire. unknownOk : « à préciser » accepté.
  const FIELDS = [
    {key:'activite',     owner:'Votre activité',                   dev:'Contexte de l’entreprise',          gap:'votre activité', single:true, essential:1},
    {key:'probleme',     owner:'Ce qui vous freine',               dev:'Problème à résoudre',               gap:'la difficulté à résoudre', essential:1},
    {key:'utilisateurs', owner:'Qui est concerné',                 dev:'Utilisateurs',                      gap:'les personnes concernées', essential:1},
    {key:'objectif',     owner:'Ce que vous voulez obtenir',       dev:'Objectifs métier',                  gap:'l’objectif', essential:1},
    {key:'actuel',       owner:'Comment vous faites aujourd’hui',  dev:'Fonctionnement et outils actuels',  gap:'votre façon de faire actuelle', essential:2, unknownOk:true},
    {key:'perimetre',    owner:'Pour commencer',                   dev:'Périmètre de la première version',  gap:'le point de départ', essential:2},
    {key:'contraintes',  owner:'Vos contraintes',                  dev:'Contraintes',                       gap:'les contraintes', essential:2, unknownOk:true},
    {key:'reussite',     owner:'Comment saurez-vous que ça marche', dev:'Critères de réussite',            gap:'les critères de réussite', essential:2, unknownOk:true},
    {key:'exclusions',   owner:'Pas pour l’instant',               dev:'Hors périmètre'},
    {key:'hypotheses',   owner:'À vérifier ensemble',              dev:'Hypothèses et questions ouvertes'}
  ];
  const field = key => FIELDS.find(f => f.key === key);
  const LEVELS = ['Exploration', 'Besoin clarifié', 'Prêt à partager'];
  // Statuts : confirmé (dit ou validé par l'entrepreneur), déduit (inféré, en attente d'un démenti), à confirmer (hésitation exprimée).
  const STATUS = {confirmé:'Confirmé', déduit:'Déduit de vos propos', 'à confirmer':'À confirmer'};

  function blankFacts() { return Object.fromEntries(FIELDS.map(f => [f.key, []])); }
  function conversationState() {
    return {conversation:[], facts:blankFacts(), unknown:{}, path:'', sector:'', topic:'', awaiting:null, pending:null,
      asked:{}, lastField:'', ideasOffered:false, choiceOffered:false, unknownTries:{}, approach:'', recapAt:null, quick:[], changedAt:null};
  }
  function project() {
    return {id:uid(), createdAt:now(), updatedAt:now(), ownerId:null, title:'', ...conversationState(), history:[], publication:null, interests:[], threads:{}, selected:null};
  }
  const item = (value, status = 'confirmé', source = null) => ({id:uid(), value:cap(clean(value)), status, source, at:now()});

  // Ajoute ou remplace une information ; renvoie l'opération effectuée pour la reformulation.
  function put(p, key, value, {status = 'confirmé', source = null, replace = false} = {}) {
    value = cap(clean(value));
    if (!value || value.length < 2) return null;
    const list = p.facts[key], f = field(key);
    if (list.some(x => x.value.toLowerCase() === value.toLowerCase())) {
      const same = list.find(x => x.value.toLowerCase() === value.toLowerCase());
      if (status === 'confirmé' && same.status !== 'confirmé') { same.status = 'confirmé'; same.source = source || same.source; }
      return null;
    }
    delete p.unknown[key];
    const it = item(value, status, source);
    if ((f.single || replace) && list.length) {
      const old = list.splice(replace && !f.single ? list.length - 1 : 0, f.single ? list.length : 1, it)[0];
      p.changedAt = now(); p.lastField = key;
      return {op:'replace', key, old:old.value, value};
    }
    list.push(it); p.changedAt = now(); p.lastField = key;
    return {op:'add', key, value};
  }
  function remove(p, key, id) {
    const i = p.facts[key].findIndex(x => x.id === id);
    if (i < 0) return null;
    p.changedAt = now();
    return p.facts[key].splice(i, 1)[0];
  }
  const filled = (p, key) => p.facts[key].length > 0;
  const values = (p, key) => p.facts[key].map(x => x.value);

  // Critères explicites : le nombre de questions posées n'intervient jamais.
  function maturity(p) {
    const checks = FIELDS.filter(f => f.essential).map(f => {
      const items = p.facts[f.key];
      const unsure = items.some(x => x.status === 'à confirmer');
      const ok = items.length > 0 && !unsure;
      const unknown = !items.length && !!p.unknown[f.key] && !!f.unknownOk;
      return {key:f.key, label:f.owner, gap:f.gap, level:f.essential, ok: ok || unknown, unknown, unsure};
    });
    const blockers = [];
    if (p.awaiting?.type === 'conflict') blockers.push('Une contradiction attend votre arbitrage');
    const l1 = checks.filter(c => c.level === 1).every(c => c.ok) && !blockers.length;
    const l2ok = checks.every(c => c.ok);
    const recapValid = !!p.recapAt && (!p.changedAt || p.recapAt >= p.changedAt);
    const level = l1 && l2ok && recapValid ? 2 : l1 ? 1 : 0;
    const missing = checks.filter(c => !c.ok && c.level <= Math.max(level + 1, 1)).map(c => c.label);
    return {level, label:LEVELS[level], checks, blockers, recapValid, contentReady: l1 && l2ok, missing,
      done: checks.filter(c => c.ok).length, total: checks.length};
  }

  // Titre lisible par un tiers : les possessifs de l'entrepreneur deviennent des articles.
  const neutral = s => s.replace(/\b(mon|ma|mes|notre|nos)\s+(\S)/gi, (m, w, c) => {
    const l = w.toLowerCase(), art = l === 'ma' ? 'la' : l === 'mes' || l === 'nos' ? 'les' : /[aeiouyhéèêàâîôû]/i.test(c) ? 'l’' : 'le';
    return (w[0] === w[0].toUpperCase() ? art[0].toUpperCase() + art.slice(1) : art) + (art.endsWith('’') ? '' : ' ') + c;
  });
  // Titre lisible : le sujet repéré et le secteur ; à défaut, le point de départ ou la difficulté.
  function title(p) {
    if (p.title) return p.title;
    const topic = BA.lexicon.TOPICS.find(t => t.id === p.topic && t.title), sector = BA.lexicon.SECTORS.find(s => s.id === p.sector);
    if (topic) return topic.title + (sector ? ' · ' + sector.label.replace(/ \(.*\)$/, '') : '');
    const base = p.facts.perimetre[0]?.value || p.facts.probleme[0]?.value || p.facts.objectif[0]?.value;
    return base ? short(neutral(base), 60) : 'Projet en cours de définition';
  }

  // Brief figé partagé avec les développeurs : jamais la conversation, jamais d'identité.
  function brief(p) {
    const m = maturity(p);
    return {id:p.id, title:title(p), sector:BA.lexicon.SECTORS.find(s => s.id === p.sector)?.label || '', approach:p.approach || '',
      level:m.level, levelLabel:m.label,
      fields:FIELDS.map(f => ({key:f.key, label:f.dev, items:p.facts[f.key].map(x => ({value:x.value, status:x.status})), unknown:!!p.unknown[f.key]}))};
  }

  return {FIELDS, LEVELS, STATUS, field, project, conversationState, item, put, remove, filled, values, maturity, title, brief};
})();
