'use strict';
// Écrans du développeur : projets publiés, fiche, candidatures et échanges.
(() => {
  const {go, act, back, eyebrow, levelTag, brief, devStatus, esc, ago, short} = BA.ui;
  const MT = BA.matching, S = BA.store;

  const values = (b, k) => b.fields.find(f => f.key === k)?.items.map(x => x.value) || [];
  const statusTag = it => it ? `<span class="tag ${devStatus[it.status][1]}">${devStatus[it.status][0]}</span>` : '';

  BA.views.dev = ({user}) => {
    const dev = user?.role === 'dev';
    const intro = dev ? '' : `<div class="card flat banner"><span>${user ? 'Vous êtes connecté avec un compte entrepreneur.' : 'Créez un compte développeur pour vous manifester auprès des porteurs.'}</span>
      ${user ? '' : `<span class="row">${go('Créer un compte', 'inscription/dev', 'btn btn-primary btn-sm')}${go('Se connecter', 'connexion', 'btn btn-ghost btn-sm')}</span>`}</div>`;
    return `<section class="page">${eyebrow('Espace développeurs')}<h1>Des projets clarifiés, prêts à discuter</h1>
      <p class="lead">Chaque fiche a été construite avec l’entrepreneur et relue par lui. Manifestez votre intérêt : il décide d’ouvrir l’échange.</p>
      ${intro}
      <div class="list">${MT.feed().map(b => {
        const it = dev ? MT.interestOf(user.id, b.id) : null, scope = values(b, 'perimetre').length;
        return `<article class="card pcard">
          <div class="row">${b.sector ? `<span class="tag neutral">${esc(b.sector)}</span>` : ''}${levelTag(b.level)}${b.demo ? '<span class="tag sim">Exemple fictif</span>' : ''}${statusTag(it)}</div>
          <h2>${esc(b.title)}</h2><p>${esc(short(values(b, 'probleme')[0] || values(b, 'objectif')[0] || '', 160))}</p>
          <div class="foot"><span class="small muted">Publié ${esc(ago(b.publishedAt))} · ${scope} élément${scope > 1 ? 's' : ''} pour commencer</span>${go('Consulter la fiche →', 'dev/projet/' + b.id, 'btn btn-secondary btn-sm')}</div></article>`;
      }).join('')}</div></section>`;
  };

  function interestBox(user, b) {
    if (!user) return `<div class="card"><h3>Ce projet vous intéresse ?</h3><p class="small muted">Créez votre compte développeur en une minute : le porteur verra votre profil et votre message.</p>
      <div class="row">${go('Créer un compte', 'inscription/dev', 'btn btn-primary')}${go('Se connecter', 'connexion', 'btn btn-ghost')}</div></div>`;
    if (user.role !== 'dev') return '<div class="note">Vous êtes connecté avec un compte entrepreneur : il faut un compte développeur pour se manifester.</div>';
    const it = MT.interestOf(user.id, b.id);
    if (!it) return `<form class="card" data-form="interest" data-id="${esc(b.id)}"><h3>Manifester mon intérêt</h3>
      <p class="small muted">Le porteur verra votre profil public et ce message, puis décidera d’ouvrir l’échange.</p>
      <label class="field"><span>Votre message au porteur</span><textarea name="message" required placeholder="Ce qui vous intéresse, une expérience proche, une première question…"></textarea></label>
      <button class="btn btn-primary" style="width:100%">Envoyer</button></form>`;
    return `<div class="card"><h3>Votre intérêt</h3><p>${statusTag(it)}</p><p class="small">« ${esc(short(it.message, 140))} »</p>
      ${it.status === 'accepted' ? go('Ouvrir l’échange', 'dev/echange/' + b.id, 'btn btn-primary') : ''}
      ${it.status === 'pending' && b.demo ? '<p class="small muted">Fiche d’exemple : son porteur fictif ne répond pas.</p>' : ''}
      ${it.status === 'pending' ? act('Retirer mon intérêt', 'withdraw:' + b.id, 'btn btn-ghost') : ''}</div>`;
  }

  BA.views['dev/projet'] = ({user, params}) => {
    const b = MT.feed().find(x => x.id === params[0]);
    if (!b) return BA.views.dev({user});
    return `<section class="page wide">${back('dev', 'Tous les projets')}${eyebrow('Fiche projet')}<h1>${esc(b.title)}</h1>
      <div class="row" style="margin-top:12px">${b.sector ? `<span class="tag neutral">${esc(b.sector)}</span>` : ''}${levelTag(b.level)}${b.demo ? '<span class="tag sim">Exemple fictif</span>' : ''}<span class="small muted">Publié ${esc(ago(b.publishedAt))} · ${esc(b.visibility)}</span></div>
      <div class="share-grid"><div class="card"><p class="small muted" style="margin:0">Formulations du porteur, relues et validées par lui.</p>${brief(b)}</div>
      <div class="share-side stack">${interestBox(user, b)}<p class="note small">Vous ne voyez ni la conversation ni l’identité du porteur. Son prénom apparaît s’il accepte l’échange.</p></div></div></section>`;
  };

  BA.views['dev/echanges'] = ({user}) => {
    const apps = MT.applications(user.id);
    return `<section class="page">${eyebrow('Mon espace')}<h1>Mes échanges</h1><p class="lead">Les projets auxquels vous vous êtes manifesté, et leur suite.</p>
      <div class="list">${apps.map(({it, brief: b, project}) => `<article class="card pcard"><div class="row">${statusTag(it)}${b.demo ? '<span class="tag sim">Exemple fictif</span>' : ''}</div>
        <h2>${esc(b.title)}</h2><p class="small">Votre message : « ${esc(short(it.message, 120))} »</p>
        <div class="foot"><span class="small muted">Envoyé ${esc(ago(it.at))}${project && it.status === 'accepted' ? ` · ${(project.threads[it.id] || []).length} message(s)` : ''}</span>
          <div class="row">${go('Fiche', 'dev/projet/' + b.id, 'btn btn-ghost btn-sm')}${it.status === 'accepted' && project ? go('Ouvrir l’échange →', 'dev/echange/' + b.id, 'btn btn-primary btn-sm') : ''}</div></div></article>`).join('')
        || `<div class="card empty-state"><h2>Aucune candidature</h2><p class="muted">Parcourez les projets et manifestez votre intérêt.</p>${go('Voir les projets', 'dev', 'btn btn-primary')}</div>`}</div></section>`;
  };

  BA.views['dev/echange'] = ({user, params}) => {
    const p = S.find(params[0]), it = p && MT.interestOf(user.id, p.id);
    if (!it || it.status !== 'accepted') return BA.views['dev/echanges']({user});
    return `<section class="page">${back('dev/echanges', 'Mes échanges')}${eyebrow('Échange')}<h1>Échange avec ${esc(MT.ownerName(p))}</h1>
      <p class="muted">À propos de « ${esc(p.publication.brief.title)} »</p>${BA.views.thread(p, it, 'dev')}</section>`;
  };
})();
