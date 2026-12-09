'use strict';
// Orchestration : routage par ancre, droits d'accès, navigation, formulaires et actions.
(() => {
  const S = BA.store, A = BA.auth, C = BA.conversation, M = BA.model, MT = BA.matching, V = BA.views, D = BA.demo;
  const {ICON, ROLE, avatar, badge} = BA.ui, {clean, cap, now, esc} = BA.util;
  const app = document.getElementById('app'), nav = document.getElementById('navlinks');
  const live = document.getElementById('announce'), noticeEl = document.getElementById('notice');
  const query = new URLSearchParams(location.search);
  const DELAY = query.has('delai') ? Number(query.get('delai')) : null;

  const ui = {draft:'', tab:'owner', editing:null, editingTitle:false, typing:false, pendingText:null, panelOpen:false, fresh:new Set(), freshMsg:null,
    visibility:'Réseau de démonstration', form:{}, errors:null, gate:'signup', authReason:'', resetSent:null, saved:null, returnTo:null};
  let current = null, lastRaw = null, noticeTimer, noticeAt = 0;

  S.load();
  if (S.newSession() && S.project().conversation.length && C.resume(S.project())) S.save();

  // ---------- Utilitaires d'affichage ----------
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const factIds = p => new Set(M.FIELDS.flatMap(f => p.facts[f.key].map(x => x.id)));
  const narrow = () => matchMedia('(max-width:1023px)').matches;
  const firstName = u => u.name.split(' ')[0];
  function say(text) { live.textContent = ''; setTimeout(() => { live.textContent = text; }, 30); }
  function notice(text) {
    clearTimeout(noticeTimer);
    noticeEl.innerHTML = `<span>${esc(text)}</span><button type="button" data-action="notice-close">Fermer</button>`;
    noticeEl.hidden = false; noticeAt = Date.now();
    noticeTimer = setTimeout(() => { noticeEl.hidden = true; }, 6000);
  }
  function autosize(t) { if (!t) return; t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 180) + 'px'; }

  // ---------- Routage ----------
  // Accès requis par écran : user (tout compte), entrepreneur, dev, owner (entrepreneur propriétaire du projet courant).
  const ACCESS = {'mes-projets':'entrepreneur', compte:'user', 'compte/supprimer':'user', 'dev/echanges':'dev', 'dev/echange':'dev', contacts:'owner', profil:'owner', echange:'owner'};
  const AUTH_PAGES = ['connexion', 'inscription', 'mot-de-passe'];

  function parse() {
    let raw = location.hash.replace(/^#\/?/, '');
    try { raw = decodeURIComponent(raw); } catch { raw = ''; }
    const parts = raw.split('/').filter(Boolean);
    if (parts[0] === 'contacts' && parts.length > 1) return {name:'profil', params:parts.slice(1)};
    for (let n = parts.length; n > 0; n--) {
      const k = parts.slice(0, n).join('/');
      if (typeof V[k] === 'function' && k !== 'thread' && k !== 'profil') return {name:k, params:parts.slice(n)};
    }
    return {name:'home', params:[]};
  }
  function guard(r) {
    const user = S.user(), need = ACCESS[r.name];
    if (user && (r.name === 'connexion' || r.name === 'inscription')) return {name:user.role === 'dev' ? 'dev' : 'home', params:[]};
    if (r.name === 'conversation' && (user?.role === 'dev' || (!S.project().conversation.length && !ui.pendingText))) return {name:user?.role === 'dev' ? 'interdit' : 'home', params:[]};
    if (!need) return r;
    if (!user) {
      ui.returnTo = location.hash.replace(/^#\/?/, '');
      ui.authReason = 'Connectez-vous pour accéder à cette page.';
      return {name:'connexion', params:[]};
    }
    if ((need === 'entrepreneur' || need === 'owner') && user.role !== 'entrepreneur') return {name:'interdit', params:[]};
    if (need === 'dev' && user.role !== 'dev') return {name:'interdit', params:[]};
    return r;
  }
  // Affichage immédiat ; le bouton Précédent du navigateur passe par l'événement hashchange.
  function navigate(target) {
    const h = '#/' + target;
    if (location.hash !== h && !(!target && (!location.hash || location.hash === '#/'))) history.pushState(null, '', h);
    render();
  }

  function render({focus = 'main'} = {}) {
    const raw = parse();
    // Changement d'écran demandé : on repart de formulaires vierges (la redirection d'accès ne compte pas).
    if (raw.name !== lastRaw) {
      Object.assign(ui, {errors:null, saved:null, form:{}, editing:null});
      if (raw.name !== 'connexion') ui.authReason = '';
      if (raw.name !== 'mot-de-passe') ui.resetSent = null;
      if (Date.now() - noticeAt > 400) noticeEl.hidden = true;
    }
    lastRaw = raw.name;
    const r = guard(raw), name = r.name, changed = name !== current;
    current = name;
    if (name !== 'conversation') ui.panelOpen = false;
    document.body.classList.toggle('is-chat', name === 'conversation');
    document.body.classList.toggle('panel-open', name === 'conversation' && ui.panelOpen);
    app.className = name === 'conversation' ? 'full' : '';
    app.innerHTML = V[name]({state:S.state, ui, params:r.params, user:S.user(), project:S.project()});
    renderNav(name);
    if (name === 'conversation') {
      const s = document.getElementById('stream'); s.scrollTop = s.scrollHeight;
      autosize(document.getElementById('entry'));
    } else if (changed) window.scrollTo(0, 0);
    const invalid = app.querySelector('[aria-invalid="true"]');
    if (invalid) invalid.focus();
    else if (focus === 'entry' && !narrow()) document.getElementById('entry')?.focus({preventScroll:true});
    else if (focus === 'panel') document.getElementById('panel')?.querySelector('h2, button')?.focus({preventScroll:true});
    else if (focus === 'main' && changed) app.focus({preventScroll:true});
    ui.fresh.clear(); ui.freshMsg = null;
    for (const t of S.takeNotices()) notice(t);
  }

  // ---------- Barre de navigation selon le rôle ----------
  function renderNav(name) {
    const user = S.user(), p = S.project(), lvl = M.maturity(p).level;
    const cur = (...names) => names.includes(name) ? 'aria-current="page"' : '';
    const link = (label, route, names, attrs = '') => `<button type="button" class="navlink" data-go="${route}" ${attrs} ${cur(...names)}>${label}</button>`;
    const projectLink = (!user || user.role === 'entrepreneur') && p.conversation.length
      ? `<button type="button" class="navlink" id="projectNav" data-action="open-project" ${cur('conversation')}><span class="dot l${lvl}" aria-hidden="true"></span>Mon projet<span class="sr-only">, ${M.LEVELS[lvl]}</span></button>` : '';
    if (!user) {
      nav.innerHTML = projectLink + link('<span class="long">Espace développeurs</span><span class="short">Développeurs</span>', 'dev', ['dev', 'dev/projet'], 'id="devNav"')
        + `<button type="button" class="btn btn-secondary btn-sm nav-login" data-go="connexion" ${cur('connexion', 'inscription')}>${ICON.user}<span>Se connecter</span></button>`;
      return;
    }
    const pending = user.role === 'entrepreneur' ? MT.pendingFor(user.id) : 0;
    const links = user.role === 'entrepreneur'
      ? projectLink + link('Mes projets' + badge(pending), 'mes-projets', ['mes-projets', 'contacts', 'profil', 'echange'], 'data-wide-only')
      : link('Projets', 'dev', ['dev', 'dev/projet']) + link('Mes échanges', 'dev/echanges', ['dev/echanges', 'dev/echange']);
    nav.innerHTML = links + `<details class="account-menu"><summary aria-label="Mon compte : ${esc(user.name)}">${avatar(user.name)}${badge(pending)}</summary>
      <div class="menu" role="menu"><div class="menu-head"><b>${esc(user.name)}</b><small>${ROLE[user.role]} · ${esc(user.email)}</small></div>
        ${user.role === 'entrepreneur' ? `<button type="button" data-go="mes-projets">Mes projets${badge(pending)}</button>` : '<button type="button" data-go="dev/echanges">Mes échanges</button>'}
        <button type="button" data-go="compte">Mon compte</button><button type="button" data-action="logout">Se déconnecter</button></div></details>`;
  }

  // ---------- Conversation ----------
  async function send(text) {
    text = String(text || '').trim();
    if (ui.typing) return;
    if (!text) { notice('Écrivez quelques mots avant d’envoyer.'); return; }
    const p = S.project(), before = factIds(p), t0 = performance.now();
    S.commit(p);
    ui.draft = ''; ui.pendingText = text; ui.typing = true; ui.editing = null;
    if (current !== 'conversation') navigate('conversation'); else render({focus:false});
    try {
      const r = await C.send(p, text);
      await sleep(Math.max(0, (DELAY ?? Math.min(1400, 450 + r.reply.length * 4)) - (performance.now() - t0)));
      ui.fresh = new Set([...factIds(p)].filter(id => !before.has(id)));
      ui.freshMsg = p.conversation.at(-1)?.id;
      S.commit(p);
      if (!S.save()) for (const t of S.takeNotices()) notice(t);
      ui.pendingText = null; ui.typing = false;
      render({focus:'entry'}); say('BienDecider : ' + r.reply);
    } catch {
      ui.pendingText = null; ui.typing = false; ui.draft = text;
      render({focus:'entry'}); notice('Votre message n’a pas pu être traité. Réessayez.');
    }
  }

  function saveField(form) {
    const p = S.project(), key = form.dataset.key, f = M.field(key), wasValid = M.maturity(p).recapValid;
    let lines = form.elements.value.value.split('\n').map(clean).filter(Boolean);
    if (f.single) lines = lines.length ? [lines.join(' ')] : [];
    const before = factIds(p), old = p.facts[key];
    p.facts[key] = lines.map(v => old.find(x => x.value === cap(clean(v))) || M.item(v, 'confirmé', 'edit'));
    if (lines.length) delete p.unknown[key];
    p.changedAt = now();
    // Corriger soi-même sa fiche vaut validation : le récapitulatif reste valable.
    if (wasValid) p.recapAt = now();
    if (p.pending === key && lines.length) { p.pending = null; p.quick = []; }
    C.checkpoint(p); S.commit(p);
    ui.editing = null; ui.fresh = new Set([...factIds(p)].filter(id => !before.has(id)));
    S.save(); render({focus:false}); say(`${f.owner} : rubrique mise à jour.`);
  }

  function openProject(id, route = 'conversation') {
    const p = S.open(id); if (!p) return;
    const last = p.conversation.at(-1);
    if (route === 'conversation' && last && Date.now() - new Date(last.at) > 10 * 60000) C.resume(p);
    S.save(); ui.tab = 'owner'; navigate(route);
  }

  // ---------- Comptes ----------
  function afterAuth(res, returnTo) {
    if (!res.ok) { ui.errors = {[res.field || '_']:res.error}; render({focus:false}); return; }
    ui.errors = null; ui.form = {};
    const user = res.user;
    const dest = returnTo ?? ui.returnTo ?? (user.role === 'dev' ? 'dev' : res.attached ? 'conversation' : S.projectsOf(user.id).length ? 'mes-projets' : '');
    ui.returnTo = null;
    navigate(dest);
    notice(res.attached ? `Compte prêt. « ${M.title(res.attached)} » est enregistré dans votre espace.` : `Bonjour ${firstName(user)}, vous êtes connecté.`);
  }
  // Conserve la saisie (hors mots de passe) quand le formulaire est réaffiché avec une erreur.
  function keep(f) {
    ui.form = {};
    for (const el of f.elements) if (el.name && el.type !== 'password') ui.form[el.name] = el.type === 'checkbox' ? el.checked : el.type === 'radio' ? (el.checked ? el.value : ui.form[el.name]) : el.value;
  }
  function result(res, savedKey) {
    if (!res.ok) { ui.errors = {[res.field || '_']:res.error}; ui.saved = null; }
    else { ui.errors = null; ui.saved = savedKey; say('Modifications enregistrées.'); }
    render({focus:false});
  }

  // ---------- Clics ----------
  const ACTIONS = {
    example(arg) { const t = document.getElementById('entry'); ui.draft = D.examples[Number(arg)]; t.value = ui.draft; autosize(t); t.focus(); t.setSelectionRange(t.value.length, t.value.length); },
    say(arg) { send(arg); },
    panel() { if (narrow()) { ui.panelOpen = true; render({focus:'panel'}); } else document.getElementById('panel')?.querySelector('h2')?.scrollIntoView({behavior:'smooth'}); },
    'panel-close'() { ui.panelOpen = false; render({focus:false}); },
    'open-project'() { ui.panelOpen = narrow() && current === 'conversation'; ui.tab = 'owner'; navigate('conversation'); },
    open(arg) { const [id, route] = arg.split(':'); openProject(id, route); },
    'new-project'() {
      if (!S.user() && S.guestProject()) { navigate('nouveau'); return; }
      S.startNew(); Object.assign(ui, {draft:'', editing:null, panelOpen:false, tab:'owner'}); navigate(''); setTimeout(() => document.getElementById('entry')?.focus(), 0);
    },
    'replace-project'() { const g = S.guestProject(); if (g) S.remove(g.id); S.save(); ACTIONS['new-project'](); },
    tab(arg) { ui.tab = arg; render({focus:false}); document.querySelector(`[data-action="tab:${arg}"]`)?.focus(); },
    edit(arg) { ui.editing = arg; ui.tab = 'owner'; if (narrow()) ui.panelOpen = true; render({focus:false}); document.getElementById('edit-' + arg)?.focus(); },
    'cancel-edit'() { ui.editing = null; render({focus:false}); },
    'edit-title'() { ui.editingTitle = true; render({focus:false}); document.getElementById('ptitle')?.select(); },
    source(arg) {
      if (narrow()) { ui.panelOpen = false; render({focus:false}); }
      const m = document.getElementById('m-' + arg); if (!m) return;
      m.scrollIntoView({block:'center', behavior:'smooth'}); m.classList.remove('flash'); void m.offsetWidth; m.classList.add('flash');
    },
    undo() { const p = S.project(); if (C.undo(p)) { S.save(); render({focus:'entry'}); say('Dernier échange annulé.'); } },
    fix() { ui.panelOpen = true; ui.tab = 'owner'; navigate('conversation'); },
    erase() { S.remove(S.project().id); S.save(); Object.assign(ui, {draft:'', editing:null, panelOpen:false, tab:'owner'}); navigate(S.user() ? 'mes-projets' : ''); notice('Projet supprimé.'); },
    decide(arg) {
      const [status, id] = arg.split(':'), p = S.project();
      if (MT.decide(p, id, status)) { S.commit(p); S.save(); render({focus:false}); say({accepted:'Échange ouvert.', declined:'Contact décliné.', selected:'Développeur retenu.'}[status]); }
    },
    withdraw(arg) { const u = S.user(); if (u && MT.withdraw(u.id, arg)) { S.save(); render({focus:false}); say('Intérêt retiré.'); } },
    gate(arg) { ui.gate = arg; ui.errors = null; render({focus:false}); app.querySelector('form[data-form="login"], form[data-form="signup"]')?.querySelector('input:not([type=hidden])')?.focus(); },
    'demo-login'(arg) { afterAuth(A.login(arg, D.PASSWORD)); },
    logout() { A.logout(); Object.assign(ui, {draft:'', editing:null, panelOpen:false, tab:'owner', returnTo:null}); navigate(''); notice('Vous êtes déconnecté.'); },
    'delete-account'() { A.deleteAccount(); navigate(''); notice('Votre compte a été supprimé.'); },
    'reset-demo'() { S.resetAll(); Object.assign(ui, {draft:'', editing:null, panelOpen:false, tab:'owner', returnTo:null}); navigate(''); notice('Démonstration réinitialisée.'); },
    'notice-close'() { noticeEl.hidden = true; }
  };

  document.addEventListener('click', e => {
    for (const d of document.querySelectorAll('details[open]')) if (!d.contains(e.target)) d.open = false;
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.go !== undefined) {
      const target = b.dataset.go;
      if (b.closest('#panel') && narrow()) ui.panelOpen = false;
      b.closest('details')?.removeAttribute('open');
      // Après connexion ou inscription, retour à la page d'où l'on vient.
      if (/^(connexion|inscription)/.test(target) && !AUTH_PAGES.includes(current) && !['home', 'a-propos', 'dev'].includes(current)) ui.returnTo = location.hash.replace(/^#\/?/, '');
      navigate(target); return;
    }
    const a = b.dataset.action; if (!a) return;
    b.closest('details')?.removeAttribute('open');
    const [verb, ...rest] = a.split(':');
    ACTIONS[verb]?.(rest.join(':'));
  });

  document.addEventListener('change', e => {
    if (e.target.name === 'role' && e.target.type === 'radio') { keep(e.target.form); ui.errors = null; render({focus:false}); app.querySelector(`input[name=role][value=${e.target.value}]`)?.focus(); }
  });

  // ---------- Formulaires ----------
  const FORMS = {
    start: (f, v) => send(v('text')),
    send: (f, v) => send(v('text')),
    field: f => saveField(f),
    title(f, v) { const p = S.project(); p.title = v('title').slice(0, 90); ui.editingTitle = false; S.commit(p); S.save(); render({focus:false}); },
    publish(f, v) {
      const p = S.project();
      if (!f.elements.consent.checked) { notice('Cochez la case de consentement pour publier.'); f.elements.consent.focus(); return; }
      ui.visibility = v('visibility');
      if (!MT.publish(p, ui.visibility)) { notice('La fiche ne peut pas être publiée : vérifiez sa maturité et retirez toute coordonnée.'); return; }
      S.commit(p); S.save(); navigate('contacts'); notice('Fiche publiée. Trois développeurs de démonstration se sont manifestés.');
    },
    interest(f, v) {
      const u = S.user();
      if (!v('message')) { notice('Écrivez un court message au porteur.'); return; }
      if (u?.role === 'dev' && MT.express(u.id, f.dataset.id, v('message'))) { S.save(); render({focus:false}); say('Intérêt envoyé.'); }
    },
    message(f, v) {
      const p = S.find(f.dataset.project), u = S.user(), side = f.dataset.side;
      const allowed = p && u && (side === 'dev' ? MT.interestOf(u.id, p.id)?.id === f.dataset.id : S.canAccess(p));
      if (allowed && MT.post(p, f.dataset.id, side, v('text'))) { S.save(); render({focus:false}); document.getElementById('msg')?.focus(); }
    },
    login(f, v) { keep(f); afterAuth(A.login(v('email'), f.elements.password.value), f.dataset.return); },
    signup(f, v) {
      keep(f);
      if (f.elements.terms && !f.elements.terms.checked) { ui.errors = {terms:'Acceptez les conditions pour créer un compte.'}; render({focus:false}); return; }
      const role = f.querySelector('[name=role]:checked, input[type=hidden][name=role]')?.value;
      afterAuth(A.signup({role, name:v('name'), email:v('email'), password:f.elements.password.value, headline:v('headline'), skills:v('skills')}), f.dataset.return);
    },
    forgot(f, v) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v('email'))) { ui.errors = {email:'Cette adresse e-mail n’est pas valide.'}; render({focus:false}); return; }
      ui.resetSent = {email:v('email'), token:A.requestReset(v('email')).token}; ui.errors = null; render({focus:false});
    },
    reset(f) {
      const res = A.resetPassword(f.dataset.token, f.elements.next.value);
      if (!res.ok) { ui.errors = {[res.field]:res.error}; render({focus:false}); return; }
      navigate('connexion');
      ui.form = {email:res.email}; render({focus:false});
      document.querySelector('[name=password]')?.focus();
      notice('Mot de passe modifié. Vous pouvez vous connecter.');
    },
    account: (f, v) => result(A.update({name:v('name'), email:v('email')}), 'account'),
    devprofile: (f, v) => result(A.update({profile:{headline:v('headline'), skills:v('skills'), location:v('location'), experience:v('experience'), availability:v('availability'), approach:v('approach')}}), 'devprofile'),
    prefs: f => result(A.update({prefs:{notify:f.elements.notify.checked}}), 'prefs'),
    password(f) { const res = A.changePassword(f.elements.current.value, f.elements.next.value); result(res, 'password'); }
  };

  document.addEventListener('submit', e => {
    const f = e.target, kind = f.dataset.form; if (!FORMS[kind]) return;
    e.preventDefault();
    FORMS[kind](f, n => String(f.elements[n]?.value || '').trim());
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && ui.panelOpen) { ui.panelOpen = false; render({focus:false}); return; }
    if (e.key === 'Escape') document.querySelectorAll('details[open]').forEach(d => d.removeAttribute('open'));
    const t = e.target;
    if ((t.id === 'entry' || t.id === 'msg') && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); t.form.requestSubmit(); }
  });
  document.addEventListener('input', e => { if (e.target.id === 'entry') { ui.draft = e.target.value; autosize(e.target); } });
  window.addEventListener('hashchange', () => render());
  // Un autre onglet a modifié les données : on les relit plutôt que de les écraser à la prochaine sauvegarde.
  window.addEventListener('storage', e => {
    if (e.key !== 'bienaider.v4' || ui.typing) return;
    S.load(); render({focus:false});
  });

  render();
})();
