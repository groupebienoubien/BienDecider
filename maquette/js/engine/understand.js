'use strict';
// Compréhension par règles : intention du message et faits extraits par proposition.
// Toutes les détections portent sur le texte replié ; les valeurs conservées viennent du texte original.
BA.understand = (() => {
  const {fold, clean} = BA.util;
  const L = BA.lexicon;

  const NOISE = /^(?:ok|okay|d'accord|daccord|oui|ouais|non|merci|super|parfait|top|cool|bien|tres bien|bonjour|salut|hello|bonsoir|coucou|hey|hmm+|euh+|test|ah|oh|bof|voila)(?:[ ,]+(?:merci|beaucoup|a vous|bonjour|madame|monsieur))*[\s.!?…]*$|^[\s?!.…]*$/;
  const UNKNOWN = /^(?:euh+[ ,.]*)?(?:je ne sais pas|je sais pas|j'en sais rien|aucune idee|pas d'idee|je n'ai pas d'idee|pas (?:trop )?sure?|bonne question|je ne vois pas|je vois pas|difficile a dire|aucune idee pour l'instant|je n'en ai aucune idee|je ne suis pas sure?|ne sais pas|sais pas|je n'en sais rien|aucun avis)\b/;
  const NONE = /^(?:non[ ,.]*)?(?:aucune?|rien|pas vraiment|rien de (?:special|particulier)|aucune contrainte|pas de contrainte(?:s)?(?: particuliere(?:s)?)?|non,? (?:aucune?|rien)|pas a ma connaissance|non pas vraiment|non)\b[\s.!]*$/;
  const IDEAS = /donnez[- ]moi (?:des |une )?(?:idees?|pistes?)|des (?:idees|pistes)|qu'(?:est-ce que vous|en) (?:proposez|conseillez|pensez)|que (?:me )?(?:proposez|conseillez|suggerez)|quelles? (?:solutions?|options?|pistes?)|vous feriez comment|proposez-moi|une piste|des suggestions|aidez-moi a trouver/;
  const EXAMPLE = /^(?:donnez[- ]moi |vous avez |avez-vous )?(?:un |des )?exemples?\b|^pour exemple|^c'est-a-dire|^c'est a dire|pas compris|je ne comprends pas|je comprends pas|comment ca \?|qu'entendez-vous|que voulez-vous dire|reformulez/;
  const YES = /^(?:oui|ouais|exact|exactement|c'est (?:ca|bien ca|correct|juste|fidele|bon|parfait)|tout a fait|parfait|d'accord|ok|valide|je valide|ca me va|bien sur|correct|voila|absolument|yes|c'est fidele|tres bien|nickel)\b/;
  const NO = /^(?:non|pas (?:tout a fait|vraiment|exactement|du tout)|pas ca|c'est faux|incorrect|il y a une erreur|je corrige|je voudrais corriger|je corrige quelque chose|pas encore)\b/;
  const STOP = /\b(?:c'est (?:bon|tout)|ca suffit|on peut (?:s'arreter|publier|passer a la suite)|je veux (?:publier|trouver un developpeur|un developpeur|partager)|trouver un dev\w*|publier mon projet|proposer (?:mon projet )?a des developpeurs)\b/;
  const QUESTION_START = /^(?:est-ce|combien|comment|pourquoi|quand|quel|quelle|quels|quelles|que |qu'|vous |pouvez|peut-on|puis-je|c'est quoi|ca coute|faut-il|dois-je|etes-vous|y a-t-il|tu )/;

  const CHANGE = /^(?:(?:non|ah|oh|ok|bon|euh)[ ,]+)?(?:en fait|finalement|plutot|tout compte fait|a la reflexion|je me suis trompe\w*|correction|je corrige|je rectifie|pardon|ce n'est pas ca|je change d'avis|j'ai change d'avis)\b[ ,:]*(?:non[ ,]+)?(?:plutot[ ,]+)?/;
  const HEDGE = /peut[- ]etre|je pense|il me semble|probablement|sans doute|eventuellement|j'hesite|pas sure?\b|je crois|a voir/;

  const PAIN = /je perds|on perd|nous perdons|perte de temps|(?:ca|cela) (?:me |nous )?prend|trop de temps|des heures|j'y passe|on y passe|on s'y perd|je m'y perds|on oublie|ils oublient|elles oublient|oubli|erreurs?|on se trompe|galere|me tue|penible|complique|bazar|bordel|on court|je cours|ressais|recopi|en double|doublons?|je n'arrive pas|on n'arrive pas|impossible de|difficile|on se perd|perdu|perdent|ratent|\brates?\b|\bmanque|pas de visibilite|on ne sait (?:jamais|pas)|\blente?s?\b|stress|debord|surcharg|j'en ai marre|probleme|souci|frein|coince|bloque|retards?|impayes?|lapins?|annulations? de derniere minute|gaspill|s'accumul|noye|submerge|me prend la tete|perte|perdre (?:du|un|beaucoup de|enormement de) temps|temps fou|font perdre|fait perdre|casse-tete|cauchemar|prise de tete|on n'en peut plus|usant|epuisant|chronophage|fastidieu|interromp|on est derange/;
  const WANT = /je veux|je voudrais|j'aimerais|je souhaite|nous voulons|nous voudrions|nous aimerions|nous souhaitons|on voudrait|on aimerait|on veut|il (?:me|nous) faut|il faudrait|j'ai besoin d|nous avons besoin d|on a besoin d|\bcreer\b|developper|faire faire|mettre en place|plutot|\bun simple\b|\bune simple\b|l'idee (?:serait|est) d/;
  const SOLUTION = /\b(?:application|appli|app|site(?: web| internet)?|logiciel|outil|plateforme|portail|crm|extranet|tableau de bord|dashboard|automatisation|chatbot|formulaire|espace client|module|systeme|base de donnees|agenda en ligne|boutique en ligne)\b/;
  const FEATURE = /pour commencer|premiere version|en priorite|qu'on puisse|que (?:mes|nos|les) \w+ puissent|pouvoir (?:reserver|payer|commander|suivre|envoyer|generer|consulter|prendre|annuler|gerer|voir|retrouver|exporter|imprimer|partager|deposer|valider|recevoir)/;
  const GOAL = /^que\s|afin de|afin que|pour pouvoir|pour que|(?:mon |notre |l')?objectif|le but|j'aimerais (?:que|pouvoir|ne plus|gagner|avoir|arreter)|je voudrais (?:que|pouvoir|ne plus|gagner|avoir|arreter)|ce que je veux,? c'est|gagner du temps|ne plus\b|\bmoins d(?:e |')|plus de (?:temps|clients|visibilite|ventes|reservations|chiffre)|eviter (?:de|les|des)|reduire|arreter de|en finir avec|que (?:mes|nos|les) \w+ (?:aient|soient)/;
  const SUCCESS = /je saurai|ca marchera si|reussi si|ce serait reussi|reussite|si (?:on|j') arrive a|\d+ ?%|divis\w+ par|\bzero \w+|plus aucun|moins de \d|passer de \d|de \d+ ?\w* a \d|\d+ ?(?:min|minutes|h|heures?|jours?)\b.*\b(?:au lieu|contre|par (?:jour|semaine|mois))/;
  const CONSTRAINT = /budget|€|\beuros?\b|\bdelais?\b|avant (?:le |la |l'|fin |septembre|octobre|novembre|decembre|janvier|fevrier|mars|avril|mai|juin|juillet|aout|l'ete|la rentree|la saison|noel)|d'ici (?:la|le|fin|\d)|rgpd|donnees (?:de sante|personnelles|sensibles|medicales)|hors[- ]ligne|sans (?:connexion|internet|reseau)|en ligne uniquement|toujours connecte|compatible avec|(?:garder|conserver) (?:mon|notre|le|nos|mes|ma)|doit (?:fonctionner|marcher|etre|rester)|contraintes?|imperatif|obligatoire|pas a l'aise avec|peu a l'aise|facile a utiliser|simple a utiliser|uniquement sur (?:mobile|telephone|smartphone|tablette)|sur (?:mobile|telephone|smartphone|tablette) uniquement/;
  const CURRENT = /aujourd'hui|actuellement|pour l'instant|en ce moment|pour le moment|on utilise|j'utilise|nous utilisons|on note|je note|nous notons|on passe par|je passe par|(?:on|je) fai[st] (?:tout )?(?:a la main|sur|par|avec)|sur (?:un |une |des |du )?(?:papier|carnets?|cahiers?|excel|tableur|whatsapp|post-it|agenda papier|feuilles?)|a la main|par (?:telephone|mail|e-mail|sms|whatsapp|courrier)|avec (?:excel|un tableur|google|word|un logiciel)|(?:mon|notre) logiciel|dans ma tete|de tete|\b(?:appellent|telephonent|ecrivent|envoient|passent par|viennent en boutique|nous appellent|m'appellent)\b/;
  const IDENTITY = /^(?:bonjour[ ,!]*)?(?:je suis|nous sommes|on est|je dirige|nous dirigeons|je gere|nous gerons|je tiens|nous tenons|(?:j'ai|on a|nous avons) (?:un|une) (?:cabinet|salon|restaurant|boutique|commerce|entreprise|atelier|agence|societe|club|magasin|garage|boulangerie|bar|hotel|gite|ecole|centre|institut|ferme|exploitation|association|camion|petite entreprise|tpe|pme)|je travaille (?:dans|comme|en|chez)|je m'occupe d|mon entreprise|notre entreprise|ma societe|notre societe|mon (?:cabinet|salon|restaurant|club|atelier|commerce|magasin)|notre (?:cabinet|salon|restaurant|club|atelier|commerce|magasin|association))/;
  const IDENTITY_LEAD = /^(?:bonjour[ ,!]*)?(?:je suis|nous sommes|on est|je dirige|nous dirigeons|je gere|nous gerons|je tiens|nous tenons|j'ai|on a|nous avons|je travaille (?:dans|comme|en|chez)|je m'occupe d(?:e |'))\s+(?:(?:un|une)\s+(?=\S+\s+\S))?/;
  const PEOPLE_WORDS = 'clients?|clientes?|patients?|patientes?|adherents?|adherentes?|membres|eleves|etudiants|parents|familles|salaries?|employes?|equipes?|collegues|collaborat\\w*|associes?|associees?|secretaires?|secretariat|assistant\\w*|techniciens?|commerciaux|livreurs?|chauffeurs?|benevoles|locataires|proprietaires|voyageurs|fournisseurs|partenaires|comptables?|apprentis?|compagnons|vendeu\\w+|serveu\\w+|cuisiniers?|personnel|stagiaires?|joueurs|utilisateurs|visiteurs|prospects|formateurs|coachs?|moi|moi-meme';
  const PEOPLE = new RegExp(`\\b(?:${PEOPLE_WORDS})\\b`);
  const USERS_IN = new RegExp(`\\b(?:pour|par|avec|utilisee?s? par|destinee?s? a|a destination de) ((?:mes|nos|les|des|mon|ma|notre|leurs?|tous les|toutes les) (?:[\\w'-]+ ){0,2}?(?:${PEOPLE_WORDS})(?: (?:et|ou) (?:mes|nos|les|des|mon|ma|notre) (?:[\\w'-]+ ){0,1}?(?:${PEOPLE_WORDS}))?)\\b`);
  const USERS_CLAUSE = new RegExp(`^(?:principalement |surtout |seulement |uniquement |juste |d'abord |plutot )?(?:moi|mes|nos|les|des|mon|ma|notre|toute|tous|l'equipe|la secretaire|le secretariat|\\d+|deux|trois|quatre|cinq)\\b`);
  const FEATURE_NOUN = /\b(?:paiement|payer|compte|inscription|application mobile|appli|abonnement|installation|notifications?|sms|mot de passe|carte bancaire|acompte|site|espace client|publicite|messagerie|chat|ia|intelligence artificielle|facturation|statistiques|geolocalisation|signature)\b/;
  const EXCLUDE = /(?:pas besoin d(?:e |')|(?:je|on|nous) ne (?:veux|voulons|souhaite|souhaitons|veut) pas (?:de |d'|que )?|surtout pas (?:de |d')?|je ne veux plus (?:de |d')?)(.+)/;
  const SOFT_EXCLUDE = /(?:^|\b)(?:sans|pas de|pas d'|aucun|aucune)\s+(.+)/;
  const WANT_LEAD = /^.*?(?:je veux|je voudrais|j'aimerais|je souhaite|nous voulons|nous voudrions|nous aimerions|nous souhaitons|on voudrait|on aimerait|on veut|il (?:me|nous) faut|il faudrait|j'ai besoin d(?:e |')|nous avons besoin d(?:e |')|on a besoin d(?:e |')|plutot)\s*(?:(?:creer|developper|mettre en place|faire faire|faire|avoir)\s+)?/;
  const PAIN_START = /^(?:je perds|on perd|nous perdons|j'en ai marre|on oublie|ils oublient|elles oublient|le probleme|mon probleme|notre probleme|le souci)/;
  const LABELLED = /^(regles?(?: de gestion)?|contraintes?|budget|delai|outils?|donnees|utilisateurs|hors perimetre|exclusions?|recette|criteres? (?:de reussite|d'acceptation)|objectifs?|premiere version|pour commencer|probleme)\s*:\s*/;
  const LABEL_KEYS = [[/^regle|^contrainte|^budget|^delai/, 'contraintes'], [/^outil|^donnees/, 'actuel'], [/^utilisateur/, 'utilisateurs'], [/^hors|^exclusion/, 'exclusions'],
    [/^recette|^critere/, 'reussite'], [/^objectif/, 'objectif'], [/^premiere|^pour commencer/, 'perimetre'], [/^probleme/, 'probleme']];
  const IDEA_PATH = /\bidee\b|explorer|faire de l'ia|utiliser l'ia|\bl'ia\b|intelligence artificielle|digitalis|numeris|moderniser|automatiser/;

  // Découpe en propositions en conservant les index pour relire le texte original.
  function clauses(text) {
    const f = fold(text), cuts = [0];
    const re = /[.!?;\n]+|,\s*(?=(?:et|mais|donc|alors|du coup|parce que|car|sinon)\b)|\s+(?=(?:afin de|afin que|pour pouvoir|parce que|car)\b)|\s+et\s+(?=(?:je|j'|on|nous|ils|elles|c'est|ca|mes|nos)\b)|,\s*(?=(?:je|j'|on|nous)\b)|\s+(?=(?:mais |et )?(?:sans|pas de|pas d')\s+(?:paiement|compte|inscription|abonnement|application mobile|appli|notifications?|sms|acompte|messagerie|publicite)\b)/g;
    let m; while ((m = re.exec(f))) { cuts.push(m.index, m.index + m[0].length); }
    cuts.push(f.length);
    const out = [];
    for (let i = 0; i < cuts.length; i += 2) {
      const raw = text.slice(cuts[i], cuts[i + 1]), lead = raw.length - raw.trimStart().length;
      const o = raw.trim(); if (o) out.push({o, f: f.slice(cuts[i] + lead, cuts[i] + lead + o.length)});
    }
    return out;
  }
  const strip = (c, re) => { const m = c.f.match(re); if (!m || m.index !== 0) return c; return {o:c.o.slice(m[0].length).trim(), f:c.f.slice(m[0].length).trim()}; };
  const after = (c, re) => { const m = c.f.match(re); return m ? clean(c.o.slice(m.index + m[0].length)) : ''; };
  const vague = c => c.f.split(' ').length <= 5 && /^(?:j'ai|nous avons|on a) (?:un|une) (?:probleme|idee|projet|question|besoin)\b/.test(c.f);

  function analyze(text, ctx = {}) {
    const t = String(text).trim(), f = fold(t);
    const res = {text:t, kind:'info', change:false, facts:[], exclusions:[], sector:L.sector(f), topic:L.topic(f), path:''};
    if (NOISE.test(f)) res.kind = YES.test(f) ? 'yes' : NO.test(f) ? 'no' : 'noise';
    else if (UNKNOWN.test(f) && f.split(' ').length <= 9) res.kind = 'unknown';
    else if (ctx.pending === 'contraintes' && NONE.test(f)) res.kind = 'none';
    else if (EXAMPLE.test(f) && f.split(' ').length <= 8) res.kind = 'example';
    else if (IDEAS.test(f)) res.kind = 'ideas';
    else if (STOP.test(f) && f.split(' ').length <= 10) res.kind = 'stop';
    else if (/\?\s*$/.test(f) && (QUESTION_START.test(f) || L.FAQ.some(q => q.re.test(f)))) res.kind = 'question';
    if (res.kind === 'info' || res.kind === 'yes' || res.kind === 'no') {
      res.yes = YES.test(f); res.no = NO.test(f) && !YES.test(f);
    }
    if (res.kind !== 'info') return res;

    res.path = SOLUTION.test(f) && WANT.test(f) ? 'solution' : IDEA_PATH.test(f) ? 'idée' : 'problème';
    res.change = CHANGE.test(f);
    for (let c of clauses(t)) {
      if (CHANGE.test(c.f)) { res.change = true; c = strip(c, CHANGE); }
      c = strip(c, /^(?:et|mais|donc|alors|du coup|sinon|bonjour|franchement|en gros|bref)[ ,]+/);
      c = strip(c, /^(?:et|mais|donc|alors|franchement)[ ,]+/);
      if (ctx.awaiting === 'recap' || ctx.awaiting === 'correct') c = strip(c, /^(?:oui|non|ok|d'accord)[ ,]+(?:mais[ ,]+|et[ ,]+)?/);
      if (!c.f || c.f.length < 3 || NOISE.test(c.f) || vague(c)) continue;
      const status = HEDGE.test(c.f) ? 'à confirmer' : 'confirmé';
      const add = (key, value, st = status) => { value = clean(value).replace(/^(?:peut-être|peut être|éventuellement|sans doute|probablement|je pense|je crois)\s+/i, ''); if (value.length > 1) res.facts.push({key, value, status:st}); };

      const labelled = c.f.match(LABELLED);
      if (labelled) {
        const key = LABEL_KEYS.find(([re]) => re.test(labelled[1]))[1], v = c.o.slice(labelled[0].length);
        add(key, /^regle/.test(labelled[1]) ? 'Règle : ' + v.trim() : v); continue;
      }
      const users = c.f.match(USERS_IN);
      if (users && !USERS_CLAUSE.test(c.f)) add('utilisateurs', c.o.substr(users.index + users[0].length - users[1].length, users[1].length), 'déduit');

      const ex = c.f.match(EXCLUDE) || (!PAIN.test(c.f) && FEATURE_NOUN.test(c.f.match(SOFT_EXCLUDE)?.[1] || '') ? c.f.match(SOFT_EXCLUDE) : null);
      if (ex) { res.exclusions.push(clean(c.o.slice(c.o.length - ex[1].length))); continue; }
      // Pendant la relecture du récapitulatif, « il manque X » signale un élément à ajouter, pas une difficulté.
      const missing = (ctx.awaiting === 'recap' || ctx.awaiting === 'correct') && c.f.match(/^il (?:manque|faudrait aussi|faut aussi)\s+/);
      if (missing && !CONSTRAINT.test(c.f)) { add('perimetre', c.o.slice(missing[0].length)); continue; }
      if (SUCCESS.test(c.f) && !(WANT.test(c.f) && SOLUTION.test(c.f))) { add('reussite', c.o); continue; }
      if (CONSTRAINT.test(c.f)) { add('contraintes', c.o.replace(/^contraintes?\s*:\s*/i, '')); continue; }
      if (/^(?:afin de|afin que|pour pouvoir|pour que)\b/.test(c.f)) { add('objectif', after(c, /^(?:afin de|afin que|pour pouvoir|pour que)\s*/)); continue; }
      if ((WANT.test(c.f) && (SOLUTION.test(c.f) || (FEATURE_NOUN.test(c.f) && !IDEA_PATH.test(c.f)))) || FEATURE.test(c.f)) {
        const lead = c.f.match(WANT_LEAD) || c.f.match(/^.*?(?:pour commencer|premiere version|en priorite)\s*[:,]?\s*/);
        add('perimetre', (lead ? c.o.slice(lead[0].length) : c.o).replace(/^aussi\s+/i, ''));
        continue;
      }
      if (GOAL.test(c.f) && !PAIN_START.test(c.f)) {
        const m = c.f.match(/(?:mon |notre |l')?objectif\s*(?:est de|est d'|serait de|:)?\s*|le but (?:est|serait) de\s*|ce que je veux,? c'est\s*/);
        add('objectif', m ? c.o.slice(m.index + m[0].length) : c.o); continue;
      }
      if (PAIN.test(c.f)) {
        // « on s'y perd » n'a de sens qu'avec la proposition précédente.
        const prev = res.facts.at(-1);
        if (prev && !prev.key && c.f.split(' ').length <= 5) { prev.key = 'probleme'; prev.value = clean(prev.value + ' et ' + c.o.charAt(0).toLowerCase() + c.o.slice(1)); continue; }
        add('probleme', c.o); continue;
      }
      if (CURRENT.test(c.f)) { add('actuel', c.o); continue; }
      if (IDENTITY.test(c.f)) { add('activite', c.o.slice((c.f.match(IDENTITY_LEAD) || [''])[0].length)); continue; }
      if (PEOPLE.test(c.f) && (USERS_CLAUSE.test(c.f) || c.f.split(' ').length <= 6)) { add('utilisateurs', c.o); continue; }
      res.facts.push({key:null, value:clean(c.o), status});
    }
    return res;
  }

  // Une réponse sans indice explicite peut-elle raisonnablement remplir la rubrique demandée ?
  function plausible(key, value) {
    const f = fold(value), n = f.split(/\s+/).filter(Boolean).length;
    if (n < 1 || NOISE.test(f)) return false;
    if (WANT.test(f) && key !== 'perimetre' && key !== 'objectif') return false;
    if (key === 'utilisateurs') return PEOPLE.test(f) || n <= 6;
    if (key === 'activite') return n <= 10 && !PAIN.test(f);
    return n >= 2;
  }
  const opposites = [[/hors[- ]ligne|sans (?:connexion|internet|reseau)/, /en ligne uniquement|toujours connecte/],
    [/uniquement sur (?:mobile|telephone)|sur (?:mobile|telephone) uniquement/, /uniquement sur ordinateur|sur ordinateur uniquement/]];
  const opposed = (a, b) => opposites.some(([x, y]) => (x.test(fold(a)) && y.test(fold(b))) || (y.test(fold(a)) && x.test(fold(b))));

  const TOOLS = /\b(?:excel|tableur|papier|carnets?|cahiers?|post-it|logiciel|fichier|whatsapp|sms|mails?|e-mails?|telephone|agenda|google|word|classeur|tableau blanc)\b/;
  const mentionsTool = v => TOOLS.test(fold(v));

  return {analyze, clauses, plausible, opposed, mentionsTool, PEOPLE};
})();
