'use strict';
// Politique de dialogue : que faire de chaque message, quoi reformuler, quand questionner et quand s'arrêter.
// respond() modifie l'état conversationnel reçu (une copie fournie par l'adaptateur).
BA.companion = (() => {
  const M = BA.model, U = BA.understand, L = BA.lexicon;
  const {uid, now, fold, short, joinFr, overlap, cap} = BA.util;

  const ORDER = {
    'problème':['probleme','activite','actuel','utilisateurs','objectif','perimetre','contraintes','reussite'],
    'idée':['activite','probleme','actuel','utilisateurs','objectif','perimetre','contraintes','reussite'],
    'solution':['activite','actuel','probleme','utilisateurs','objectif','perimetre','contraintes','reussite']
  };
  // Une réponse à la question posée peut être détectée dans une rubrique voisine.
  const NEIGHBORS = {reussite:['objectif'], objectif:['reussite'], perimetre:['objectif']};
  const OPENERS = {'solution':'Partons de votre projet tel que vous le voyez.', 'problème':'Merci, c’est un bon point de départ.', 'idée':'Explorons cette idée à partir de votre quotidien.'};
  const q = s => `« ${short(s, 80)} »`;
  const lower = s => s ? s[0].toLowerCase() + s.slice(1) : s;

  const say = (p, who, text, meta = {}) => { const m = {id:uid(), who, text, at:now(), ...meta}; p.conversation.push(m); return m.id; };
  const topicOf = p => L.TOPICS.find(t => t.id === p.topic);
  const sectorOf = p => L.SECTORS.find(s => s.id === p.sector);

  function question(p, key) {
    const n = p.asked[key] || 0, t = topicOf(p), s = sectorOf(p);
    p.asked[key] = n + 1; p.pending = key;
    if (n === 0 && t?.q?.[key]) return t.q[key];
    if (n === 0 && key === 'utilisateurs' && s?.users) return s.users;
    if (key === 'contraintes' && n === 0 && s?.sensitive) return 'Votre activité touche à la santé : si des données de patients sont concernées, un hébergement adapté sera nécessaire. Y a-t-il des contraintes à connaître : budget, délai, outil à conserver ?';
    const v = L.QUESTIONS[key].q; return v[n % v.length];
  }
  function quickFor(key) {
    if (key === 'perimetre') return [{label:'Proposez-moi des pistes', send:'Proposez-moi des pistes'}, {label:'Je ne sais pas', send:'Je ne sais pas'}];
    if (key === 'contraintes') return [{label:'Aucune contrainte', send:'Aucune contrainte particulière'}, {label:'Je ne sais pas', send:'Je ne sais pas'}];
    return [{label:'Donnez-moi un exemple', send:'Donnez-moi un exemple'}, {label:'Je ne sais pas', send:'Je ne sais pas'}];
  }

  // Ce qui a été compris : les modifications sont dites dans la réponse, les ajouts deviennent des notes affichées à part.
  function acknowledge(ops) {
    const changes = [];
    for (const o of ops.filter(o => o.op === 'replace')) changes.push(`J’ai remplacé ${q(o.old)} par ${q(o.value)}.`);
    for (const o of ops.filter(o => o.op === 'remove')) changes.push(`J’ai retiré ${q(o.value)} de la première version.`);
    const seen = new Set(), notes = [];
    for (const o of ops.filter(o => o.op === 'add' && o.key !== 'hypotheses')) {
      // Une même phrase rangée dans deux rubriques n'est montrée qu'une fois.
      if (seen.has(o.value)) continue;
      seen.add(o.value);
      notes.push({key:o.key, label:M.field(o.key).owner, value:short(o.value, 90), status:o.status || 'confirmé'});
    }
    return {changes, notes};
  }
  const NODS = ['Noté.', 'Merci, c’est clair.', 'Très bien.', 'D’accord.', 'Entendu.'];

  function ideasFor(p) {
    const t = topicOf(p);
    if (t?.ideas) return t.ideas;
    const goal = p.facts.objectif[0]?.value || p.facts.probleme[0]?.value;
    return goal ? L.GENERIC_IDEAS(lower(short(goal, 60))) : null;
  }
  function offerIdeas(p, r) {
    const ideas = ideasFor(p);
    if (!ideas) { r.lead.push('Pour vous proposer des pistes concrètes, j’ai besoin d’un cas précis.'); r.ask = 'probleme'; return; }
    p.ideasOffered = true; p.pending = 'perimetre';
    p.awaiting = {type:'ideas', ideas};
    const intro = 'Voici trois façons d’aborder le sujet, de la plus légère à la plus ambitieuse.', ask = 'Laquelle vous parle le plus ? Vous pouvez aussi décrire votre propre idée.';
    r.text = intro + '\n\n' + ideas.map((x, i) => `${i + 1}. ${x.title} (${lower(L.KIND[x.kind])}). ${x.why} Limite : ${lower(x.tradeoff)}`).join('\n') + '\n\n' + ask;
    r.card = {type:'ideas', intro, ask, items:ideas.map((x, i) => ({n:i + 1, title:x.title, kind:L.KIND[x.kind], why:x.why, limit:x.tradeoff}))};
    p.quick = [{label:'Aucune ne me convient', send:'Aucune ne me convient'}];
  }

  function recap(p, r) {
    const rows = M.FIELDS.filter(f => f.key !== 'hypotheses').map(f => {
      const vals = M.values(p, f.key);
      if (vals.length) return [f.owner, vals.map(v => short(v, 90))];
      if (p.unknown[f.key]) return [f.owner, ['À préciser avec le développeur']];
      return null;
    }).filter(Boolean);
    p.awaiting = {type:'recap'};
    const intro = 'Je pense que nous avons l’essentiel. Voici ce que j’ai compris :', ask = 'Est-ce fidèle à votre besoin ?';
    r.text = intro + '\n\n' + rows.map(([l, v]) => `• ${l} : ${v.join(' ; ')}`).join('\n') + '\n\n' + ask;
    r.card = {type:'recap', intro, ask, rows};
    p.quick = [{label:'Oui, c’est fidèle', send:'Oui, c’est fidèle'}, {label:'Je corrige quelque chose', send:'Je voudrais corriger quelque chose'}];
  }

  // Choix de l'étape suivante. Aucune question n'est posée deux fois de suite sous la même forme.
  function nextMove(p, r) {
    if (p.awaiting) return;
    const m = M.maturity(p);
    if (m.contentReady && !m.recapValid) return recap(p, r);
    if (m.level === 2) {
      r.text = (r.text ? r.text + ' ' : '') + 'Votre fiche reste prête à être partagée. Vous pouvez la relire ou continuer à la compléter.';
      p.pending = null; p.quick = [{label:'Relire et partager', go:'partager'}]; return;
    }
    const order = [...ORDER[p.path || 'problème']].sort((x, y) => (p.asked[x] >= 2) - (p.asked[y] >= 2));
    const missing = order.find(k => !M.filled(p, k) && !p.unknown[k]);
    if (missing === 'perimetre' && p.path !== 'solution' && !p.ideasOffered && !p.choiceOffered && ideasFor(p)) {
      p.choiceOffered = true; p.pending = 'perimetre';
      r.text = 'Je vois mieux la situation. Avez-vous déjà une idée de solution, ou préférez-vous que je vous propose quelques pistes ?';
      p.quick = [{label:'Proposez-moi des pistes', send:'Proposez-moi des pistes'}, {label:'J’ai déjà une idée', send:'J’ai déjà une idée'}];
      return;
    }
    if (missing) { r.text = question(p, missing); p.quick = quickFor(missing); return; }
    const unsure = order.map(k => [k, p.facts[k].find(x => x.status === 'à confirmer')]).find(([, x]) => x);
    if (unsure) {
      p.awaiting = {type:'confirm', key:unsure[0], id:unsure[1].id}; p.pending = unsure[0];
      r.text = `Vous évoquiez ${q(unsure[1].value)} avec une hésitation. Je le retiens tel quel ?`;
      p.quick = [{label:'Oui, je le retiens', send:'Oui'}, {label:'Non, je retire', send:'Non'}]; return;
    }
    const gaps = m.checks.filter(c => !c.ok).map(c => c.gap);
    p.pending = null;
    r.text = `Je ne vais pas vous poser davantage de questions pour l’instant. Pour qu’un développeur puisse évaluer le projet, il manque encore : ${joinFr(gaps)}. Vous pouvez y revenir quand vous voulez, ou compléter directement la fiche.`;
    p.quick = [{label:'Voir ma fiche', action:'panel'}];
  }

  // Applique les faits extraits : remplacements explicites, contradictions, exclusions.
  function absorb(p, a, src, r, {firstTurn}) {
    if (!p.path) p.path = a.path;
    if (a.sector && !p.sector) {
      p.sector = a.sector.id;
      if (!M.filled(p, 'activite') && !a.facts.some(f => f.key === 'activite')) { const op = M.put(p, 'activite', a.sector.label, {status:'déduit', source:src}); if (op) r.ops.push({...op, status:'déduit'}); }
    }
    let facts = a.facts.filter(f => f.key);
    const loose = a.facts.filter(f => !f.key).map(f => f.value).join('. ');
    if (loose) {
      const target = a.change ? (p.lastField || p.pending) : p.pending;
      if (target && U.plausible(target, loose)) facts.push({key:target, value:loose, status:a.facts.find(f => !f.key).status});
      else if (firstTurn && p.path === 'problème' && !facts.some(f => f.key === 'probleme') && loose.split(' ').length >= 3) facts.push({key:'probleme', value:loose, status:'confirmé'});
      else if (!facts.length && !a.exclusions.length && !firstTurn) r.unclear = true;
    }
    if (p.pending && !M.filled(p, p.pending) && !facts.some(f => f.key === p.pending)) {
      const firm = facts.filter(f => f.status !== 'déduit');
      const nb = firm.find(f => NEIGHBORS[p.pending]?.includes(f.key));
      if (nb && firm.length === 1) nb.key = p.pending;
    }
    // La difficulté décrite en citant l'outil utilisé renseigne aussi « comment faites-vous aujourd'hui ».
    const tool = !M.filled(p, 'actuel') && !facts.some(f => f.key === 'actuel') && facts.find(f => f.key === 'probleme' && U.mentionsTool(f.value));
    if (tool) facts.push({...tool, key:'actuel'});
    // Premier message d'un problème : la description de la situation tient lieu de difficulté.
    if (firstTurn && p.path === 'problème' && !M.filled(p, 'probleme') && !facts.some(f => f.key === 'probleme')) {
      const situation = facts.find(f => f.key === 'actuel');
      if (situation) facts.push({...situation, key:'probleme'});
    }
    for (const ex of a.exclusions) {
      for (const feat of [...p.facts.perimetre]) {
        if (overlap(ex, feat.value) < 1) continue;
        const stripped = feat.value.replace(new RegExp(`\\s*(?:avec|et|,)\\s+(?:le |la |les |un |une |du |de la |des )?${ex.split(' ')[0]}[^,;]*`, 'i'), '');
        if (stripped !== feat.value && stripped.length > 3) { r.ops.push({op:'replace', key:'perimetre', old:feat.value, value:stripped}); feat.value = cap(stripped); feat.source = src; }
        else { M.remove(p, 'perimetre', feat.id); r.ops.push({op:'remove', key:'perimetre', value:feat.value}); }
      }
      const op = M.put(p, 'exclusions', ex, {source:src}); if (op) r.ops.push(op);
    }
    for (const f of facts) {
      const list = p.facts[f.key], field = M.field(f.key);
      const opposed = f.key === 'contraintes' && list.find(x => U.opposed(x.value, f.value));
      const excluded = f.key === 'perimetre' && p.facts.exclusions.find(x => overlap(x.value, f.value) >= 1);
      const clash = field.single && list.length && list[0].status !== 'déduit' && overlap(list[0].value, f.value) === 0 && fold(list[0].value) !== fold(f.value);
      if (!a.change && (opposed || excluded || clash)) {
        // Une seule contradiction est arbitrée à la fois ; les autres informations du message sont tout de même appliquées.
        if (p.awaiting) continue;
        const old = opposed || excluded || list[0];
        p.awaiting = {type:'conflict', key:excluded ? 'exclusions' : f.key, oldId:old.id, old:old.value, value:f.value, valueKey:f.key, status:f.status, source:src};
        p.quick = [{label:`Garder « ${short(old.value, 28)} »`, send:'Je garde la première version'}, {label:`Retenir « ${short(f.value, 28)} »`, send:'Je retiens la nouvelle'}];
        r.conflict = `Vous aviez indiqué ${q(old.value)}${excluded ? ' comme hors périmètre' : ''}. Vous parlez maintenant de ${q(cap(f.value))}. Lequel dois-je retenir ?`;
        continue;
      }
      let op;
      const wasDeduced = field.single && list[0]?.status === 'déduit';
      if (opposed) { M.remove(p, 'contraintes', opposed.id); op = M.put(p, 'contraintes', f.value, {status:f.status, source:src}); if (op) op = {...op, op:'replace', old:opposed.value}; }
      else op = M.put(p, f.key, f.value, {status:f.status, source:src, replace:a.change && list.length > 0 && f.key !== 'utilisateurs'});
      if (op && wasDeduced) op = {...op, op:'add'};
      if (op) r.ops.push({...op, status:f.status});
    }
    // Le sujet suit la difficulté la plus récente ; une solution évoquée ne le fixe que s'il est encore inconnu.
    const latest = [...facts].reverse().find(f => f.key === 'probleme') || (!p.topic || p.topic === 'ia' ? facts.find(f => f.key === 'perimetre') : null);
    const t = (latest && L.topic(fold(latest.value))) || a.topic;
    if (t && (!p.topic || p.topic === 'ia' || (latest && latest.key === 'probleme'))) p.topic = t.id;
  }

  function settle(p, choice, src, r) {
    const c = p.awaiting; p.awaiting = null;
    if (choice === 'new') {
      if (c.key === 'exclusions') { M.remove(p, 'exclusions', c.oldId); const op = M.put(p, c.valueKey, c.value, {status:c.status, source:src}); if (op) r.ops.push(op); }
      else { M.remove(p, c.key, c.oldId); const op = M.put(p, c.key, c.value, {status:c.status, source:src}); if (op) r.ops.push({...op, op:'replace', old:c.old}); }
      r.lead.push('C’est noté, je retiens la nouvelle formulation.');
    } else r.lead.push(`Je garde ${q(c.old)}.`);
  }

  // Typographie française : espaces insécables avant ? ! : ; » et après «.
  const typo = s => s.replace(/« /g, '«\u00a0').replace(/ ([?!:;»])/g, '\u00a0$1');

  function respond(p, text) {
    const src = say(p, 'user', text);
    const firstTurn = p.conversation.filter(m => m.who === 'user').length === 1;
    for (const f of M.FIELDS) for (const x of p.facts[f.key]) if (x.status === 'déduit') x.status = 'confirmé';
    const a = U.analyze(text, {pending:p.pending, awaiting:p.awaiting?.type});
    const r = {ops:[], lead:[], text:'', conflict:'', unclear:false};
    const aw = p.awaiting;
    let done = false;
    p.quick = [];

    if (aw?.type === 'recap') {
      // Seule une confirmation simple valide ; « oui, mais… » ou « oui, et aussi… » apportent une correction.
      const extra = a.facts.some(f => f.key) || a.exclusions.length || /\b(?:mais|aussi|sauf|par contre|cependant|il manque|en plus|j'ajoute)\b/.test(fold(text));
      if (a.yes && !a.no && !extra) { p.awaiting = null; p.recapAt = now(); p.pending = null;
        r.text = 'Merci. Votre projet est prêt à être partagé.' + (p.approach === 'organisation' ? ' Vous pouvez aussi commencer par essayer la piste retenue, sans développement : la fiche restera disponible.' : '') +
          ' Vous décidez de la suite : relire la fiche et la proposer à des développeurs, ou continuer à l’affiner. Rien n’est publié sans votre accord.';
        p.quick = [{label:'Relire et partager', go:'partager'}, {label:'Voir ma fiche', action:'panel'}]; done = true;
      } else if (!extra && (a.kind !== 'info' || a.no || !a.facts.length)) { p.awaiting = {type:'correct'}; p.pending = null;
        r.text = 'D’accord. Que faut-il corriger ? Dites-le-moi simplement, ou modifiez directement la fiche.'; done = true;
      } else { p.awaiting = null; a.change = a.change || a.no; }
    } else if (aw?.type === 'correct') { p.awaiting = null; a.change = a.change || (a.kind === 'info' && !/\b(?:aussi|en plus|j'ajoute|ajouter|il manque)\b/.test(fold(text))); }
    else if (aw?.type === 'conflict') {
      const f = fold(text);
      const choice = /nouvelle|deuxieme|seconde|retiens|retenir|la 2\b|nouveau|plutot la|maintenant/.test(f) ? 'new' : /premiere|ancienne|garde|l'ancien|la 1\b|avant|pas de changement/.test(f) ? 'old' : null;
      if (choice) { settle(p, choice, src, r); done = 'next'; }
      else { r.text = `Je ne change rien pour le moment. Gardez-vous ${q(aw.old)} ou retenez-vous ${q(aw.value)} ?`; p.quick = [{label:'Garder la première', send:'Je garde la première version'}, {label:'Retenir la nouvelle', send:'Je retiens la nouvelle'}]; done = true; }
    } else if (aw?.type === 'ideas') {
      const f = fold(text), picks = [];
      if (/\b(?:1|premiere|la un)\b|sans developpement|organisation/.test(f)) picks.push(0);
      if (/\b(?:2|deuxieme|seconde)\b|outil existant|existant/.test(f)) picks.push(1);
      if (/\b(?:3|troisieme)\b|sur mesure|developpement sur/.test(f)) picks.push(2);
      if (/aucune|rien|non\b/.test(f) && !picks.length) {
        p.awaiting = null; p.pending = 'perimetre'; p.asked.perimetre = 1;
        r.text = 'Entendu, aucune piste ne s’impose. Qu’imaginiez-vous plutôt, même grossièrement ?'; p.quick = [{label:'Je ne sais pas', send:'Je ne sais pas'}]; done = true;
      } else if (picks.length) {
        const ideas = aw.ideas; p.awaiting = null;
        for (const i of picks) for (const feat of ideas[i].features) { const op = M.put(p, 'perimetre', feat, {source:src}); if (op) r.ops.push(op); }
        p.approach = ideas[picks.at(-1)].kind;
        r.lead.push(picks.length > 1 ? 'Combiner ces pistes est tout à fait possible.' : {organisation:'Bonne option pour tester vite, sans dépense.', outil:'Un outil existant permet de valider le besoin rapidement.', mesure:'Le sur-mesure se justifie si vos règles sont spécifiques ; gardons une première version réduite.'}[p.approach]);
        done = 'next';
      } else p.awaiting = null;
    } else if (aw?.type === 'confirm') {
      const it = p.facts[aw.key].find(x => x.id === aw.id); p.awaiting = null;
      if (a.yes && it) { it.status = 'confirmé'; it.source = src; p.changedAt = now(); r.lead.push('C’est confirmé.'); done = 'next'; }
      else if ((a.no || a.kind === 'noise') && it) { M.remove(p, aw.key, it.id); r.lead.push('Je le retire.'); done = 'next'; }
    }

    if (!done) {
      switch (a.kind) {
        case 'yes': case 'no':
        case 'noise':
          if (firstTurn) { r.text = 'Bonjour ! Racontez-moi ce qui vous amène : une idée, un problème à régler, un projet déjà en tête ?'; break; }
          if (M.maturity(p).level === 2) { r.text = 'Avec plaisir. Je reste disponible si vous souhaitez compléter la fiche.'; p.quick = [{label:'Relire et partager', go:'partager'}]; break; }
          if (p.pending) { r.lead.push('Je vous écoute.'); r.text = question(p, p.pending); p.quick = quickFor(p.pending); break; }
          r.lead.push('Je vous écoute.'); nextMove(p, r); break;
        case 'example': {
          const key = p.pending || 'probleme';
          r.lead.push(L.QUESTIONS[key].help);
          if (key === 'perimetre') { offerIdeas(p, r); break; }
          r.text = question(p, key); p.quick = [{label:'Je ne sais pas', send:'Je ne sais pas'}]; break;
        }
        case 'unknown': {
          const key = p.pending;
          if (!key) { r.lead.push('Pas de souci.'); nextMove(p, r); break; }
          if (key === 'perimetre' && !p.ideasOffered) { r.lead.push('C’est normal : c’est justement le rôle de cette étape.'); offerIdeas(p, r); if (!p.awaiting) nextMove(p, r); break; }
          const tries = (p.unknownTries = p.unknownTries || {})[key] = (p.unknownTries[key] || 0) + 1;
          if (tries === 1 && L.QUESTIONS[key].help && key !== 'perimetre') {
            r.lead.push('Pas de souci, prenons un exemple. ' + L.QUESTIONS[key].help);
            r.text = question(p, key); p.quick = [{label:'Je ne sais toujours pas', send:'Je ne sais pas'}]; break;
          }
          p.unknown[key] = true; p.changedAt = now();
          const op = M.put(p, 'hypotheses', `${M.field(key).owner} : à préciser`, {source:src}); if (op) r.ops.push(op);
          r.lead.push('Laissons ce point ouvert : je le note dans « À vérifier ensemble ».');
          nextMove(p, r); break;
        }
        case 'none': {
          const op = M.put(p, 'contraintes', 'Aucune contrainte particulière signalée', {source:src}); if (op) r.ops.push(op);
          nextMove(p, r); break;
        }
        case 'ideas': offerIdeas(p, r); if (!p.awaiting && r.ask) { r.text = question(p, r.ask); p.quick = quickFor(r.ask); } break;
        case 'question': {
          const f = fold(text), hit = L.FAQ.find(x => x.re.test(f));
          if (hit) r.lead.push(hit.a);
          else { const op = M.put(p, 'hypotheses', 'Question à poser au développeur : ' + text.replace(/\?+\s*$/, ''), {source:src}); if (op) r.ops.push(op); r.lead.push('Bonne question. Je la note pour en parler avec le développeur.'); }
          if (firstTurn) { r.text = 'Pour commencer, racontez-moi ce qui vous amène : une idée, un problème à régler, un projet déjà en tête ?'; break; }
          if (p.pending && !p.awaiting) { r.text = 'Pour revenir à votre projet : ' + lower(question(p, p.pending)); p.quick = quickFor(p.pending); }
          else nextMove(p, r);
          break;
        }
        case 'stop': {
          const m = M.maturity(p);
          if (m.level === 2) { r.text = 'Votre fiche est prête. Relisez-la, puis décidez si vous la proposez à des développeurs.'; p.quick = [{label:'Relire et partager', go:'partager'}]; }
          else if (m.contentReady) recap(p, r);
          else { r.text = `Votre projet est au stade « ${m.label} ». Pour qu’un développeur puisse l’évaluer, il manque encore : ${joinFr(m.checks.filter(c => !c.ok).map(c => c.gap))}. Voulez-vous que nous les voyions ensemble ? Rien ne presse : la conversation est enregistrée.`;
            p.quick = [{label:'Continuons', send:'Continuons'}, {label:'Voir ma fiche', action:'panel'}]; }
          break;
        }
        default: {
          if (/^continuons|^on continue|^j'ai deja une idee/.test(fold(text))) {
            if (/idee/.test(fold(text))) { p.pending = 'perimetre'; r.text = 'Je vous écoute : décrivez-la simplement, comme vous l’expliqueriez à un collègue.'; break; }
            nextMove(p, r); break;
          }
          absorb(p, a, src, r, {firstTurn});
          if (r.conflict) break;
          if (r.unclear && !r.ops.length) {
            r.lead.push('Je ne suis pas certain de bien comprendre.');
            if (p.pending) { r.text = question(p, p.pending); p.quick = quickFor(p.pending); } else nextMove(p, r);
            break;
          }
          if (firstTurn) r.lead.unshift(OPENERS[p.path]);
          if (p.recapAt && r.ops.length) p.recapAt = null;
          nextMove(p, r);
        }
      }
    } else if (done === 'next') nextMove(p, r);

    const ack = acknowledge(r.ops);
    // Une transition brève quand des informations ont été notées sans autre commentaire.
    if (ack.notes.length && !r.lead.length && !ack.changes.length && !r.conflict && !r.card) r.lead.push(NODS[p.conversation.length % NODS.length]);
    const lead = [...r.lead, ...ack.changes, r.conflict].filter(Boolean).join(' ');
    const reply = typo([lead, r.conflict ? '' : r.text].filter(Boolean).join(' ').replace(/\s+\n/g, '\n').trim());
    const meta = {};
    if (ack.notes.length) meta.notes = ack.notes;
    if (r.card && !r.conflict) meta.card = {...r.card, lead:typo(lead)};
    say(p, 'assistant', reply, meta);
    return {reply, action:p.awaiting?.type || (M.maturity(p).level === 2 ? 'prêt' : p.pending ? 'question' : 'pause')};
  }

  // Message de reprise après une interruption : où en est-on, et quelle est la prochaine étape.
  function resume(p) {
    if (!p.conversation.length || p.conversation.at(-1).kind === 'resume') return null;
    const m = M.maturity(p), subject = p.facts.probleme[0]?.value || p.facts.perimetre[0]?.value || p.facts.objectif[0]?.value;
    let next;
    if (p.awaiting?.type === 'recap') next = 'Vous n’aviez pas encore validé le récapitulatif ci-dessus : est-il fidèle ?';
    else if (p.awaiting?.type === 'conflict') next = `Il reste un choix à faire : ${q(p.awaiting.old)} ou ${q(p.awaiting.value)} ?`;
    else if (p.awaiting?.type === 'ideas') next = 'Vous hésitiez entre les trois pistes proposées : laquelle retenez-vous ?';
    else if (m.level === 2) next = 'Votre fiche est prête : vous pouvez la relire et décider de la partager.';
    else if (p.pending) { p.asked[p.pending] = Math.max(1, p.asked[p.pending] || 0); next = question(p, p.pending); p.quick = quickFor(p.pending); }
    else { const r = {lead:[], text:''}; nextMove(p, r); next = r.text; }
    const text = typo(`Bon retour. ${subject ? `Nous parlions de ${q(subject)}. ` : ''}Votre projet en est au stade « ${m.label} » (${m.done} points essentiels sur ${m.total}). ${next}`.trim());
    p.conversation.push({id:uid(), who:'assistant', text, at:now(), kind:'resume'});
    return text;
  }

  return {respond, resume};
})();
