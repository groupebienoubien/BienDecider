'use strict';
// Écrans de l'entrepreneur. Chaque vue reçoit le contexte {state, ui, params, user, project} et renvoie du HTML.
BA.views = BA.views || {};
(() => {
  const {ICON, go, act, back, eyebrow, field, formError, meter, levelTag, ownerBlocks, brief, bubble, person, interestStatus, esc, ago, short} = BA.ui;
  const M = BA.model, MT = BA.matching, D = BA.demo, S = BA.store;
  const joinFr = BA.util.joinFr;

  // ---------- Accueil ----------
  function startBlock({ui, user, project}) {
    if (user?.role === 'dev') {
      return `<div class="card resume-card"><div>${eyebrow('Espace développeur')}<h2>Bonjour ${esc(user.name.split(' ')[0])}</h2>
        <p class="muted" style="margin:0">Consultez les projets publiés et suivez vos échanges.</p></div>
        <div class="row">${go('Voir les projets →', 'dev', 'btn btn-primary')}${go('Mes échanges', 'dev/echanges', 'btn btn-ghost')}</div></div>`;
    }
    if (project.conversation.length) {
      const m = M.maturity(project);
      return `<div class="card resume-card"><div>${eyebrow('Votre projet en cours')}<h2>${esc(M.title(project))}</h2>
        <div class="row">${levelTag(m.level)}<span class="small muted">${m.done} points essentiels sur ${m.total}</span></div></div>
        <div class="row">${go('Reprendre →', 'conversation', 'btn btn-primary')}${act('Nouveau projet', 'new-project', 'btn btn-ghost')}</div></div>`;
    }
    const others = user ? S.projectsOf(user.id).length : 0;
    return `<form class="composer big" data-form="start"><label for="entry" class="sr-only">Décrivez votre idée ou votre problème</label>
        <textarea id="entry" name="text" rows="3" placeholder="Par exemple : je passe mes soirées à préparer mes devis…">${esc(ui.draft)}</textarea>
        <div class="bar"><small>Quelques mots suffisent. Vous pourrez tout corriger.</small><button class="btn btn-primary">Commencer ${ICON.send}</button></div></form>
      <div class="starters"><p>Ou partez d’un exemple, modifiable avant l’envoi :</p><div class="chips">${['J’ai un problème à régler', 'J’ai une idée à explorer', 'J’ai déjà un projet précis'].map((l, i) => act(l, 'example:' + i, 'chip')).join('')}</div></div>
      ${others ? `<p class="small" style="margin-top:16px">${go(`Retrouver mes projets (${others}) →`, 'mes-projets', 'btn-link')}</p>` : ''}`;
  }

  BA.views.home = ctx => {
    const sample = D.PROJECTS[0], f = k => sample.facts[k];
    return `<section class="home">
      <div class="hero"><div>${eyebrow('Pour les entrepreneurs et les petites entreprises')}
        <h1>Décrivez votre idée.<br><em>Repartez avec un projet clair.</em></h1>
        <p class="lead">Racontez votre besoin avec vos mots. BienDecider pose les bonnes questions, construit la fiche de votre projet, puis vous présente des développeurs, seulement si vous le décidez.</p>
        ${startBlock(ctx)}
        <div class="promise"><span>${ICON.spark} Sans inscription pour commencer</span><span>${ICON.lock} Conversation privée</span><span>${ICON.check} Rien n’est publié sans votre accord</span></div>
      </div>
      <figure style="margin:0"><img class="decor" src="fil.svg" alt="">
        <div class="sample" aria-label="Exemple de fiche obtenue"><div class="head"><span class="tag sim">Exemple fictif</span>${levelTag(2)}</div>
          <h2>${esc(sample.title)}</h2>
          ${[['Ce qui vous freine', f('probleme')], ['Pour commencer', f('perimetre')], ['Comment saurez-vous que ça marche', f('reussite')]].map(([l, v]) =>
            `<section class="fblock"><header><h3><span class="st ok">✓</span>${l}</h3></header><ul>${v.map(x => `<li><span>${esc(x)}</span></li>`).join('')}</ul></section>`).join('')}
        </div><figcaption>Ce que vous obtenez : une fiche claire, construite pendant la conversation, que vous relisez avant tout partage.</figcaption></figure>
      </div>
      <div class="steps">
        <div class="step"><h3>Vous racontez</h3><p>Une idée, un problème, une intuition floue : écrivez comme vous parlez. Aucun compte n’est demandé.</p></div>
        <div class="step"><h3>Nous clarifions ensemble</h3><p>Des questions utiles, des pistes concrètes, et votre fiche qui se construit en direct.</p></div>
        <div class="step"><h3>Vous décidez de la suite</h3><p>Essayer une solution simple, ou créer votre compte et proposer la fiche à des développeurs.</p></div>
      </div>
      ${ctx.user?.role === 'dev' ? '' : `<div class="home-dev"><span>Vous êtes développeur ? Consultez des projets déjà clarifiés.</span>${go('Espace développeurs →', 'dev', 'btn btn-secondary btn-sm')}</div>`}
    </section>`;
  };

  // ---------- Conversation et fiche vivante ----------
  function chips(p) {
    if (!p.quick?.length) return '';
    return `<div class="chips" role="group" aria-label="Réponses suggérées">${p.quick.map(c =>
      c.go ? go(esc(c.label), c.go, 'chip') : c.action ? act(esc(c.label), c.action, 'chip') : act(esc(c.label), 'say:' + c.send, 'chip')).join('')}</div>`;
  }

  function panelCta(p, m, user) {
    if (m.level === 2) {
      if (p.publication) {
        const changed = MT.changedSincePublication(p);
        return `${go(`Développeurs intéressés (${p.interests.length})`, 'contacts', 'btn btn-primary')}
          ${changed ? `<p class="small muted" style="margin:8px 0 0">Votre fiche a changé depuis la publication. ${go('Publier la nouvelle version', 'partager', 'btn-link')}</p>` : ''}`;
      }
      return `${go('Proposer à des développeurs →', 'partager', 'btn btn-primary')}
        ${user ? '' : '<p class="small muted" style="margin:8px 0 0">Un compte vous sera demandé à cette étape seulement.</p>'}`;
    }
    if (m.contentReady) {
      return `<p class="small" style="margin:0 0 8px">Il reste à valider le récapitulatif dans la conversation.</p>${p.awaiting?.type === 'recap' ? '' : act('Faire le point', 'say:C’est bon, on peut faire le point', 'btn btn-secondary')}`;
    }
    return `<p class="small muted" style="margin:0">Pour partager votre projet, il reste à préciser ${esc(joinFr(m.checks.filter(c => !c.ok).map(c => c.gap)))}.</p>`;
  }

  function panel({ui, user, project: p}) {
    const m = M.maturity(p), owner = ui.tab !== 'dev';
    const title = ui.editingTitle
      ? `<form class="panel-title-edit" data-form="title"><label for="ptitle" class="sr-only">Titre du projet</label><input class="input" id="ptitle" name="title" value="${esc(M.title(p))}" maxlength="90"><button class="btn btn-primary btn-sm">OK</button></form>`
      : `<h2 class="panel-title">${esc(M.title(p))} ${act(ICON.pen + '<span class="sr-only">Renommer le projet</span>', 'edit-title', 'icon-btn sm', 'title="Renommer"')}</h2>`;
    return `<aside class="panel" id="panel" aria-label="Fiche du projet" ${ui.panelOpen ? 'aria-modal="true" role="dialog"' : ''}>
      <div class="panel-head"><div style="flex:1">${eyebrow('Votre projet')}${title}</div>${act(ICON.close + '<span class="sr-only">Fermer la fiche</span>', 'panel-close', 'icon-btn panel-close')}</div>
      ${meter(m)}
      <div class="tabs" role="tablist"><button role="tab" aria-selected="${owner}" data-action="tab:owner">Votre synthèse</button><button role="tab" aria-selected="${!owner}" data-action="tab:dev">Ce que lira le développeur</button></div>
      <div role="tabpanel">${owner ? ownerBlocks(p, {editing:ui.editing, fresh:ui.fresh})
        : `<p class="small muted">Exactement ce qu’un développeur lira si vous publiez. Ni la conversation, ni votre nom, ni vos coordonnées n’en font partie.</p>${brief(M.brief(p))}`}</div>
      ${p.publication ? `<p class="note small" style="margin-top:16px">Version publiée ${esc(ago(p.publication.publishedAt))}.</p>` : ''}
      <div class="panel-cta">${panelCta(p, m, user)}</div>
    </aside>`;
  }

  BA.views.conversation = ctx => {
    const {ui, project: p} = ctx, m = M.maturity(p), lastId = p.conversation.at(-1)?.id;
    const pending = ui.pendingText ? bubble({id:'pending', who:'user', text:ui.pendingText}, {fresh:true}) : '';
    const typing = ui.typing ? `<article class="msg assistant new" aria-hidden="true"><span class="avatar">${ICON.logo}</span><div class="typing"><i></i><i></i><i></i></div></article>` : '';
    const messages = p.conversation.map(x => bubble(x, {fresh:x.who === 'assistant' && ui.freshMsg === x.id,
      active:x.id === lastId && p.awaiting?.type === 'ideas' && !ui.typing})).join('');
    return `<div class="workspace">
      <section class="convo" aria-label="Conversation">
        <div class="stream" id="stream" tabindex="0" aria-label="Historique de la conversation"><div class="stream-inner"><h1 class="sr-only">Conversation avec BienDecider</h1>
          ${messages}${pending}${typing}</div></div>
        <div class="dock">${ui.typing ? '' : chips(p)}
          <form class="composer" data-form="send"><label for="entry" class="sr-only">Votre message</label>
            <textarea id="entry" name="text" rows="1" placeholder="Votre réponse…" autocomplete="off">${esc(ui.draft)}</textarea>
            <button class="send" aria-label="Envoyer" ${ui.typing ? 'disabled' : ''}>${ICON.send}</button></form>
          <div class="dock-tools"><span class="sim-line" title="Les réponses viennent de règles préparées à l’avance">Conversation simulée<span class="hint"> · Entrée pour envoyer</span></span>
            ${act(`Voir ma fiche · ${esc(m.label)}`, 'panel', 'btn-link panel-toggle')}
            <details><summary>Options <span aria-hidden="true">▾</span></summary><div class="menu">
              ${act('Annuler mon dernier message', 'undo', '', p.history.length ? '' : 'disabled')}
              ${act('Commencer un nouveau projet', 'new-project', '')}
              ${go('Supprimer ce projet', 'effacer', 'danger')}</div></details></div>
        </div>
      </section>
      ${panel(ctx)}
    </div>`;
  };

  // ---------- Partage : le compte n'est demandé qu'ici ----------
  function accountGate(ui, p) {
    const login = ui.gate === 'login';
    const e = ui.errors || {};
    const form = login
      ? `<form class="card" data-form="login" data-return="partager" novalidate><h3>Se connecter</h3>
          ${formError(e._)}${field({name:'email', label:'Adresse e-mail', type:'email', value:ui.form.email || '', required:true, attrs:'autocomplete="email"', error:e.email})}
          ${field({name:'password', label:'Mot de passe', type:'password', required:true, attrs:'autocomplete="current-password"', error:e.password})}
          <button class="btn btn-primary" style="width:100%">Se connecter et continuer</button>
          <p class="small" style="margin:12px 0 0">${act('Créer un compte plutôt', 'gate:signup', 'btn-link')}</p></form>`
      : `<form class="card" data-form="signup" data-return="partager" novalidate><input type="hidden" name="role" value="entrepreneur"><h3>Créer mon compte</h3>
          ${formError(e._)}${field({name:'name', label:'Votre nom', value:ui.form.name || '', required:true, attrs:'autocomplete="name"', error:e.name})}
          ${field({name:'email', label:'Adresse e-mail', type:'email', value:ui.form.email || '', required:true, attrs:'autocomplete="email"', error:e.email, hint:'Pour être prévenu des réponses. Jamais transmise aux développeurs.'})}
          ${field({name:'password', label:'Mot de passe', type:'password', required:true, attrs:'autocomplete="new-password" minlength="8"', error:e.password, hint:'8 caractères minimum.'})}
          <button class="btn btn-primary" style="width:100%">Créer mon compte et continuer</button>
          <p class="small" style="margin:12px 0 0">Déjà inscrit ? ${act('Se connecter', 'gate:login', 'btn-link')}</p></form>`;
    return `<div class="note">${ICON.lock} <strong>Dernière étape avant de publier :</strong> un compte, pour recevoir les réponses des développeurs et retrouver « ${esc(short(M.title(p), 50))} » à tout moment. Votre projet y sera rattaché tel quel.</div>${form}`;
  }

  BA.views.partager = ({ui, user, project: p}) => {
    const check = MT.canPublish(p), m = check.maturity, b = M.brief(p);
    const head = `${back('conversation', 'Retour à la conversation')}${eyebrow('Partager mon projet')}<h1>Relisez ce que verront les développeurs</h1>
      <p class="lead">Rien n’est publié tant que vous ne l’avez pas confirmé.</p>`;
    if (m.level < 2) return `<section class="page">${head}<div class="card"><h2>Votre projet n’est pas encore prêt à être partagé</h2>
      <p class="muted">Un développeur a besoin de ces éléments pour l’évaluer sérieusement :</p>
      <ul class="checklist">${m.checks.map(c => `<li class="${c.ok ? 'ok' : c.unknown ? 'unknown' : ''}">${esc(c.label)}</li>`).join('')}${m.contentReady ? '<li>Récapitulatif validé dans la conversation</li>' : ''}</ul>
      <div class="row" style="margin-top:20px">${go('Continuer la conversation', 'conversation', 'btn btn-primary')}</div></div></section>`;
    const pub = p.publication, same = pub && !MT.changedSincePublication(p);
    let side;
    if (!user) side = accountGate(ui, p);
    else if (user.role !== 'entrepreneur') side = '<div class="note warn">Vous êtes connecté avec un compte développeur : seul un compte entrepreneur peut publier un projet.</div>';
    else if (same) side = `<div class="note">Cette version est déjà publiée (${esc(ago(pub.publishedAt))}). ${go('Voir les développeurs intéressés', 'contacts', 'btn-link')}</div>`;
    else side = `<form class="card" data-form="publish" novalidate>
        ${check.leaks.length ? `<p class="note warn" role="alert"><strong>Coordonnée ou adresse repérée.</strong> Retirez-la de la fiche avant de partager : ${esc(short(check.leaks[0], 60))}</p>` : ''}
        <label class="field"><span>Qui peut voir cette fiche ?</span><select name="visibility">${['Réseau de démonstration', 'Développeurs invités uniquement'].map(v => `<option ${v === (pub?.visibility || ui.visibility) ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        <label class="check"><input type="checkbox" name="consent" required> <span>J’ai relu cette fiche et j’accepte de la partager avec ce public.</span></label>
        <button class="btn btn-primary" style="width:100%" ${check.leaks.length ? 'disabled' : ''}>${pub ? 'Remplacer la version publiée' : 'Publier ma fiche'}</button>
        <p class="small muted" style="margin:10px 0 0">Publication simulée : aucun développeur réel n’est contacté.</p></form>`;
    return `<section class="page wide">${head}
      <div class="share-grid"><div class="card"><div class="row between"><h2>${esc(b.title)}</h2>${levelTag(2)}</div>${brief(b)}
        <div class="row" style="margin-top:20px">${act('Corriger dans ma fiche', 'fix', 'btn btn-secondary')}</div></div>
      <div class="share-side stack">${side}
        <div class="card flat"><h3>Partagé</h3><ul><li>La fiche ci-contre, telle quelle</li><li>Votre secteur d’activité</li></ul>
          <h3 style="margin-top:14px">Privé</h3><ul><li>La conversation</li><li>Votre nom et votre e-mail, jusqu’à ce que vous acceptiez un échange</li></ul>
          <p class="small muted" style="margin:12px 0 0">Courriels, téléphones, liens et adresses sont repérés automatiquement ; vérifiez qu’aucun nom d’entreprise ne figure dans la fiche.</p></div>
      </div></div></section>`;
  };

  // ---------- Mise en relation ----------
  BA.views.contacts = ({project: p}) => {
    const pub = p.publication;
    if (!pub) return `<section class="page">${back('conversation', 'Retour à la conversation')}<h1>Aucune fiche publiée</h1><p class="lead">Publiez d’abord votre fiche pour recevoir des manifestations d’intérêt.</p>${go('Préparer le partage', 'partager', 'btn btn-primary')}</section>`;
    const list = p.interests.map(it => {
      const d = MT.profileOf(it.devId), [label, cls] = interestStatus[it.status];
      return `<article class="card pcard">${person(d)}<p>« ${esc(short(it.message, 180))} »</p>
        <div class="foot"><div class="row"><span class="tag ${cls}">${label}</span>${p.selected === it.id ? '<span class="tag ok">Retenu</span>' : ''}${d.demo ? '<span class="tag sim">Compte de démonstration</span>' : ''}</div>
        ${go('Voir le profil →', 'contacts/' + it.id, 'btn btn-secondary btn-sm')}</div></article>`;
    }).join('');
    return `<section class="page">${back('mes-projets', 'Mes projets')}${eyebrow('Mise en relation')}<h1>Développeurs intéressés</h1>
      <div class="banner"><span class="muted">« ${esc(pub.brief.title)} » · publié ${esc(ago(pub.publishedAt))} · ${esc(pub.visibility)}</span>
        <span class="row">${go('Ouvrir le projet', 'conversation', 'btn btn-ghost btn-sm')}${MT.changedSincePublication(p) ? go('Publier la nouvelle version', 'partager', 'btn btn-secondary btn-sm') : ''}</span></div>
      <div class="list">${list || '<div class="card"><h2>Aucun intérêt pour le moment</h2><p class="muted">Les développeurs qui se manifestent apparaîtront ici.</p></div>'}</div></section>`;
  };

  BA.views.profil = ({project: p, params}) => {
    const it = p.interests.find(x => x.id === params[0]);
    if (!it) return BA.views.contacts({project:p});
    const d = MT.profileOf(it.devId), [label, cls] = interestStatus[it.status], selected = p.selected === it.id;
    const actions = it.status === 'pending' ? act('Accepter l’échange', 'decide:accepted:' + it.id, 'btn btn-primary') + act('Décliner', 'decide:declined:' + it.id, 'btn btn-ghost')
      : it.status === 'accepted' ? go('Ouvrir l’échange', 'echange/' + it.id, 'btn btn-primary') + (selected ? '' : act('Retenir pour mon projet', 'decide:selected:' + it.id, 'btn btn-secondary')) + act('Décliner', 'decide:declined:' + it.id, 'btn btn-ghost') : '';
    return `<section class="page">${back('contacts', 'Tous les développeurs intéressés')}
      <div class="card">${person(d)}<div class="row" style="margin-top:12px"><span class="tag ${cls}">${label}</span>${d.demo ? '<span class="tag sim">Compte de démonstration</span>' : ''}${selected ? '<span class="tag ok">Retenu pour le projet</span>' : ''}</div>
        <dl class="kv"><dt>Expérience</dt><dd>${esc(d.experience)}</dd><dt>Localisation</dt><dd>${esc(d.location)}</dd><dt>Disponibilité</dt><dd>${esc(d.availability)}</dd></dl>
        ${d.skills.length ? `<div class="skills">${d.skills.map(s => `<span class="tag neutral">${esc(s)}</span>`).join('')}</div>` : ''}
        ${d.approach ? `<h3 style="margin-top:20px">Sa façon de travailler</h3><p>${esc(d.approach)}</p>` : ''}
        <h3 style="margin-top:20px">Son message</h3><p>« ${esc(it.message)} »</p>
        ${it.status === 'pending' ? '<p class="small muted">Accepter ouvre un échange privé ; votre prénom lui devient visible.</p>' : ''}
        ${selected ? '<p class="note">Vous avez retenu ce développeur. Devis, contrat et démarrage se font en dehors de cette maquette.</p>' : ''}
        ${it.status === 'declined' ? '<p class="note">Vous avez décliné ce contact. Il n’a plus accès à l’échange.</p>' : ''}
        <div class="row" style="margin-top:16px">${actions}</div></div></section>`;
  };

  // Fil de messages partagé par les deux rôles.
  BA.views.thread = (p, it, side) => {
    const msgs = p.threads[it.id] || [], other = side === 'owner' ? MT.profileOf(it.devId).name : MT.ownerName(p);
    return `<div class="thread" aria-label="Messages">${msgs.map(x => bubble({id:x.id, text:x.text + (x.simulated ? '\n(réponse simulée)' : ''), mine:x.from === side},
        {name:x.from === side ? 'Vous' : other})).join('') || '<p class="muted" style="padding:16px 0">Aucun message pour l’instant. Posez une première question.</p>'}</div>
      <form class="composer" data-form="message" data-project="${esc(p.id)}" data-id="${esc(it.id)}" data-side="${side}"><label for="msg" class="sr-only">Votre message</label>
        <textarea id="msg" name="text" rows="1" placeholder="Votre message…" required></textarea><button class="send" aria-label="Envoyer le message">${ICON.send}</button></form>`;
  };

  BA.views.echange = ({project: p, params}) => {
    const it = p.interests.find(x => x.id === params[0]);
    if (!it || it.status !== 'accepted') return BA.views.contacts({project:p});
    const d = MT.profileOf(it.devId);
    return `<section class="page">${back('contacts/' + it.id, 'Profil de ' + d.name)}${eyebrow('Échange')}<h1>Échange avec ${esc(d.name)}</h1>
      ${d.demo ? '<p class="note sim">Compte de démonstration : il répond une fois automatiquement. Connectez-vous avec ce compte pour lui répondre vous-même.</p>' : ''}
      ${BA.views.thread(p, it, 'owner')}</section>`;
  };

  // Sans compte, un seul projet est conservé : on le dit avant de le remplacer.
  BA.views.nouveau = ({project: p}) => `<section class="page narrow">${back('conversation', 'Retour')}${eyebrow('Nouveau projet')}<h1>Garder « ${esc(short(M.title(p), 60))} » ?</h1>
    <p class="lead">Sans compte, un seul projet est conservé sur cet appareil. Créez un compte pour garder celui-ci et en commencer d’autres.</p>
    <div class="stack">${go('Créer un compte et garder ce projet', 'inscription', 'btn btn-primary')}
      <div class="row">${act('Remplacer par un nouveau projet', 'replace-project', 'btn btn-ghost danger')}${go('Annuler', 'conversation', 'btn btn-secondary')}</div></div></section>`;

  BA.views.effacer = ({project: p}) => `<section class="page">${back('conversation', 'Retour')}<h1>Supprimer ce projet ?</h1>
    <p class="lead">« ${esc(M.title(p))} » : la conversation, la fiche, sa publication et les échanges associés seront effacés. Cette action est définitive.</p>
    <div class="row">${act('Supprimer définitivement', 'erase', 'btn btn-danger')}${go('Conserver mon projet', p.conversation.length ? 'conversation' : '', 'btn btn-secondary')}</div></section>`;
})();
