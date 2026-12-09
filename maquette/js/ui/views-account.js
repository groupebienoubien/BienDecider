'use strict';
// Écrans de compte : connexion, inscription, mot de passe, compte, tableau de bord entrepreneur, à propos.
(() => {
  const {ICON, ROLE, go, act, back, eyebrow, avatar, field, formError, levelTag, esc, ago} = BA.ui;
  const M = BA.model, MT = BA.matching, D = BA.demo, S = BA.store;
  const errs = ui => ui.errors || {};

  // ---------- Connexion ----------
  BA.views.connexion = ({ui}) => {
    const e = errs(ui);
    return `<section class="page narrow">${eyebrow('Connexion')}<h1>Bon retour</h1>
      ${ui.authReason ? `<p class="note">${esc(ui.authReason)}</p>` : ''}
      <form class="card" data-form="login" novalidate>${formError(e._)}
        ${field({name:'email', label:'Adresse e-mail', type:'email', value:ui.form.email || '', required:true, attrs:'autocomplete="email"', error:e.email})}
        ${field({name:'password', label:'Mot de passe', type:'password', required:true, attrs:'autocomplete="current-password"', error:e.password})}
        <div class="row between"><button class="btn btn-primary">Se connecter</button>${go('Mot de passe oublié ?', 'mot-de-passe', 'btn-link')}</div></form>
      <p class="center">Pas encore de compte ? ${go('Créer un compte', 'inscription', 'btn-link')}</p>
      <div class="card flat demo-accounts"><h2 class="h3">Comptes de démonstration</h2><p class="small muted">Mot de passe commun : <code>${D.PASSWORD}</code>. Un clic suffit.</p>
        <div class="list tight">${D.ACCOUNTS.map(a => `<button type="button" class="account-pick" data-action="demo-login:${esc(a.email)}">${avatar(a.label)}<span><b>${esc(a.label)}</b><small>${esc(a.role)}</small></span><span aria-hidden="true">→</span></button>`).join('')}</div></div>
    </section>`;
  };

  // ---------- Inscription ----------
  BA.views.inscription = ({ui, params, project}) => {
    const role = ui.form.role || (params[0] === 'dev' ? 'dev' : 'entrepreneur'), e = errs(ui), dev = role === 'dev';
    const attach = !dev && project.conversation.length && !project.ownerId;
    const choice = (value, title, text) => `<label class="role-card ${role === value ? 'on' : ''}"><input type="radio" name="role" value="${value}" ${role === value ? 'checked' : ''} data-action="role:${value}"><b>${title}</b><span>${text}</span></label>`;
    return `<section class="page narrow">${eyebrow('Créer un compte')}<h1>${dev ? 'Rejoignez les développeurs' : 'Votre espace BienDecider'}</h1>
      <form class="card" data-form="signup" novalidate>${formError(e._)}
        <fieldset class="roles"><legend>Vous êtes</legend>${choice('entrepreneur', 'Entrepreneur', 'Je veux clarifier et confier un projet.')}${choice('dev', 'Développeur', 'Je veux proposer mes services.')}</fieldset>
        ${attach ? `<p class="note">Votre projet « ${esc(M.title(project))} » sera rattaché à ce compte.</p>` : ''}
        ${field({name:'name', label:dev ? 'Nom ou nom de studio' : 'Votre nom', value:ui.form.name || '', required:true, attrs:'autocomplete="name"', error:e.name})}
        ${field({name:'email', label:'Adresse e-mail', type:'email', value:ui.form.email || '', required:true, attrs:'autocomplete="email"', error:e.email})}
        ${field({name:'password', label:'Mot de passe', type:'password', required:true, attrs:'autocomplete="new-password" minlength="8"', error:e.password, hint:'8 caractères minimum.'})}
        ${dev ? field({name:'headline', label:'Accroche', value:ui.form.headline || '', hint:'Par exemple : développeuse indépendante, outils pour commerces.'})
          + field({name:'skills', label:'Compétences', value:ui.form.skills || '', required:true, error:e.skills, hint:'Séparées par des virgules.'}) : ''}
        <label class="check"><input type="checkbox" name="terms" ${ui.form.terms ? 'checked' : ''}> <span>J’accepte les conditions d’utilisation <span class="muted">(fictives dans cette démonstration)</span>.</span></label>
        ${e.terms ? `<small class="error">${esc(e.terms)}</small>` : ''}
        <button class="btn btn-primary" style="width:100%">Créer mon compte</button></form>
      <p class="center">Déjà inscrit ? ${go('Se connecter', 'connexion', 'btn-link')}</p></section>`;
  };

  // ---------- Mot de passe oublié (lien simulé) ----------
  BA.views['mot-de-passe'] = ({ui, params}) => {
    const e = errs(ui);
    if (params[0]) {
      return `<section class="page narrow">${eyebrow('Nouveau mot de passe')}<h1>Choisissez un nouveau mot de passe</h1>
        <form class="card" data-form="reset" data-token="${esc(params[0])}" novalidate>${formError(e._ || e.token)}
          ${field({name:'next', label:'Nouveau mot de passe', type:'password', required:true, attrs:'autocomplete="new-password" minlength="8"', error:e.next, hint:'8 caractères minimum.'})}
          <button class="btn btn-primary">Enregistrer</button></form></section>`;
    }
    const sent = ui.resetSent;
    return `<section class="page narrow">${back('connexion', 'Connexion')}${eyebrow('Mot de passe oublié')}<h1>Réinitialiser votre mot de passe</h1>
      ${sent ? `<div class="card"><p>Si un compte existe pour <b>${esc(sent.email)}</b>, un lien de réinitialisation vient d’être envoyé.</p>
          ${sent.token ? `<p class="note sim">Simulation : aucun e-mail n’est envoyé. Voici le lien que vous auriez reçu. ${go('Ouvrir le lien', 'mot-de-passe/' + sent.token, 'btn-link')}</p>` : '<p class="note sim">Simulation : aucun compte ne correspond à cette adresse.</p>'}</div>`
        : `<form class="card" data-form="forgot" novalidate>${field({name:'email', label:'Adresse e-mail du compte', type:'email', required:true, attrs:'autocomplete="email"', error:e.email})}
          <button class="btn btn-primary">Recevoir un lien</button></form>`}</section>`;
  };

  // ---------- Mon compte ----------
  BA.views.compte = ({ui, user}) => {
    const e = errs(ui), pr = user.profile || {}, dev = user.role === 'dev', saved = ui.saved;
    const ok = k => saved === k ? '<span class="tag ok" role="status">Enregistré</span>' : '';
    return `<section class="page">${eyebrow('Mon compte')}
      <div class="account-head">${avatar(user.name, 'lg')}<div><h1>${esc(user.name)}</h1>
        <p class="muted" style="margin:0"><span class="tag">${ROLE[user.role]}</span> ${esc(user.email)} · membre depuis ${esc(new Date(user.createdAt).toLocaleDateString('fr-FR', {month:'long', year:'numeric'}))}${user.demo ? ' · <span class="tag sim">Compte de démonstration</span>' : ''}</p></div></div>

      <div class="settings">
      <form class="card" data-form="account" novalidate><div class="row between"><h2>Informations</h2>${ok('account')}</div>
        ${field({name:'name', label:dev ? 'Nom ou nom de studio' : 'Nom', value:user.name, required:true, error:e.name})}
        ${field({name:'email', label:'Adresse e-mail', type:'email', value:user.email, required:true, error:e.email})}
        <button class="btn btn-secondary">Enregistrer</button></form>

      ${dev ? `<form class="card" data-form="devprofile" novalidate><div class="row between"><h2>Profil public</h2>${ok('devprofile')}</div>
        <p class="small muted">Visible par les entrepreneurs à qui vous manifestez votre intérêt.</p>
        ${field({name:'headline', label:'Accroche', value:pr.headline || ''})}
        ${field({name:'skills', label:'Compétences', value:pr.skills || '', hint:'Séparées par des virgules.'})}
        <div class="split">${field({name:'location', label:'Localisation', value:pr.location || ''})}${field({name:'experience', label:'Expérience', value:pr.experience || '', hint:'Par exemple : 5 ans.'})}</div>
        <label class="field"><span>Disponibilité</span><select name="availability">${['Disponible', 'Disponible dans un mois', 'Indisponible'].map(v => `<option ${v === pr.availability ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        ${field({name:'approach', label:'Votre façon de travailler', value:pr.approach || '', textarea:true})}
        <button class="btn btn-secondary">Enregistrer le profil</button></form>` : ''}

      <form class="card" data-form="prefs"><div class="row between"><h2>Notifications</h2>${ok('prefs')}</div>
        <label class="check"><input type="checkbox" name="notify" ${user.prefs?.notify ? 'checked' : ''}> <span>${dev ? 'M’avertir par e-mail quand un porteur accepte un échange' : 'M’avertir par e-mail quand un développeur se manifeste'}</span></label>
        <p class="small muted">Simulation : aucun e-mail n’est envoyé.</p><button class="btn btn-secondary">Enregistrer</button></form>

      <form class="card" data-form="password" novalidate><div class="row between"><h2>Mot de passe</h2>${ok('password')}</div>
        ${field({name:'current', label:'Mot de passe actuel', type:'password', required:true, attrs:'autocomplete="current-password"', error:e.current})}
        ${field({name:'next', label:'Nouveau mot de passe', type:'password', required:true, attrs:'autocomplete="new-password" minlength="8"', error:e.next, hint:'8 caractères minimum.'})}
        <button class="btn btn-secondary">Modifier le mot de passe</button></form>

      <div class="card danger-zone"><h2>Session et suppression</h2>
        <div class="row">${act('Se déconnecter', 'logout', 'btn btn-secondary')}${go('Supprimer mon compte', 'compte/supprimer', 'btn btn-ghost danger')}</div></div>
      </div></section>`;
  };

  BA.views['compte/supprimer'] = ({user}) => `<section class="page narrow">${back('compte', 'Mon compte')}<h1>Supprimer votre compte ?</h1>
    <p class="lead">${user.role === 'dev' ? 'Votre profil, vos manifestations d’intérêt et vos échanges seront supprimés.' : 'Vos projets, leurs publications et tous les échanges associés seront supprimés.'} Cette action est définitive.</p>
    <div class="row">${act('Supprimer définitivement', 'delete-account', 'btn btn-danger')}${go('Annuler', 'compte', 'btn btn-secondary')}</div></section>`;

  // ---------- Tableau de bord entrepreneur ----------
  BA.views['mes-projets'] = ({user}) => {
    const projects = S.projectsOf(user.id), pending = MT.pendingFor(user.id);
    const card = p => {
      const m = M.maturity(p), pub = p.publication, waiting = p.interests.filter(i => i.status === 'pending').length;
      const status = pub ? `Publié ${ago(pub.publishedAt)} · ${p.interests.length} développeur${p.interests.length > 1 ? 's' : ''} intéressé${p.interests.length > 1 ? 's' : ''}` : 'Brouillon privé';
      return `<article class="card pcard"><div class="row">${levelTag(m.level)}${pub ? '<span class="tag">Publié</span>' : '<span class="tag neutral">Brouillon</span>'}${waiting ? `<span class="tag warn">${waiting} réponse${waiting > 1 ? 's' : ''} à donner</span>` : ''}</div>
        <h2>${esc(M.title(p))}</h2><p class="small muted">${esc(status)} · modifié ${esc(ago(p.updatedAt || p.createdAt))}</p>
        <div class="foot"><span></span><div class="row">${pub ? act('Développeurs intéressés', 'open:' + p.id + ':contacts', 'btn btn-secondary btn-sm') : ''}${act('Ouvrir →', 'open:' + p.id + ':conversation', 'btn btn-primary btn-sm')}</div></div></article>`;
    };
    return `<section class="page">${eyebrow('Mon espace')}<div class="row between"><h1>Mes projets</h1>${act(ICON.plus + 'Nouveau projet', 'new-project', 'btn btn-primary')}</div>
      ${pending ? `<p class="note">${pending} développeur${pending > 1 ? 's attendent' : ' attend'} votre réponse.</p>` : ''}
      <div class="list">${projects.map(card).join('') || `<div class="card empty-state"><h2>Aucun projet pour l’instant</h2><p class="muted">Décrivez une idée ou un problème : la fiche se construit pendant la conversation.</p>${act('Commencer un projet', 'new-project', 'btn btn-primary')}</div>`}</div></section>`;
  };

  // ---------- Accès refusé et à propos ----------
  BA.views.interdit = ({user}) => `<section class="page narrow">${eyebrow('Accès')}<h1>Cette page n’est pas disponible avec ce compte</h1>
    <p class="lead">Vous êtes connecté en tant que ${esc(ROLE[user?.role] || 'invité').toLowerCase()}.</p>
    <div class="row">${go('Accueil', '', 'btn btn-primary')}${act('Changer de compte', 'logout', 'btn btn-secondary')}</div></section>`;

  BA.views['a-propos'] = () => `<section class="page">${back('', 'Accueil')}${eyebrow('À propos de cette démonstration')}<h1>Ce qui est réel, ce qui est simulé</h1>
    <div class="card stack">
      <h2>Fonctionnel</h2><p>Conversation, fiche construite en direct, corrections, récapitulatif, plusieurs projets par compte, création de compte, connexion, mot de passe oublié, réglages du compte, publication avec consentement, décisions et échanges entre entrepreneur et développeur.</p>
      <h2>Simulé</h2><p>Le compagnon applique des règles : ce n’est pas une IA. Les comptes, mots de passe et projets sont stockés dans ce navigateur, sans serveur ni chiffrement : c’est une démonstration, pas un système sécurisé. Aucun e-mail n’est envoyé. Les comptes de démonstration répondent automatiquement une fois.</p>
      <h2>Absent</h2><p>Serveur, vraie mise en relation, pièces jointes, paiement, contrats et canal WhatsApp.</p>
      <p class="note warn">N’indiquez pas de données personnelles réelles ni de mot de passe que vous utilisez ailleurs.</p>
      <div><h2>Repartir de zéro</h2><p class="small muted">Efface tous les comptes et projets de ce navigateur et restaure les comptes de démonstration.</p>${act('Réinitialiser la démonstration', 'reset-demo', 'btn btn-ghost danger')}</div>
    </div></section>`;
})();
