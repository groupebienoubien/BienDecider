'use strict';
// Persistance locale : simule le serveur (comptes, projets, intérêts). Seul module à toucher au stockage.
BA.store = (() => {
  const KEY = 'bienaider.v4', V3 = 'bienaider.v3', LEGACY = ['bienaider.atelier.v1'], SESSION = 'bienaider.session';
  const M = BA.model;
  let state, writable = true, draft = null;
  const notices = [];

  // Empreinte non cryptographique : suffisante pour une démonstration, jamais pour la production.
  const hash = s => { let h = 0x811c9dc5; for (const c of 'bienaider:' + s) { h ^= c.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16); };

  function fresh() {
    const seed = BA.demo.seed(hash);
    return {version:4, users:seed.users, session:null, projects:seed.projects, currentId:null, guestId:null, demoInterests:{}, resets:{}};
  }
  const valid = s => s && s.version === 4 && Array.isArray(s.users) && Array.isArray(s.projects) && s.demoInterests;

  // La version précédente n'avait qu'un projet anonyme : il est conservé comme projet invité.
  function migrateV3(old) {
    const s = fresh();
    if (old?.project?.conversation?.length) {
      const p = {...M.project(), ...old.project, ownerId:null};
      p.interests = (p.interests || []).filter(i => i.devId !== 'local');
      s.projects.push(p); s.currentId = p.id; s.guestId = p.id;
    }
    return s;
  }

  function load() {
    state = null;
    try {
      for (const k of LEGACY) if (localStorage.getItem(k) !== null) {
        localStorage.removeItem(k);
        notices.push('BienDecider a été repensé : la conversation de la toute première version a été effacée.');
      }
      const raw = localStorage.getItem(KEY), v3 = localStorage.getItem(V3);
      if (raw) {
        const s = JSON.parse(raw);
        if (valid(s)) state = s; else notices.push('Votre sauvegarde locale était illisible : la démonstration a été réinitialisée.');
      } else if (v3) {
        state = migrateV3(JSON.parse(v3)); localStorage.removeItem(V3);
        notices.push('Les comptes arrivent dans BienDecider : votre projet en cours a été conservé.');
      }
    } catch {
      writable = false;
      notices.push('La sauvegarde locale est inaccessible : votre travail sera perdu à la fermeture de la page.');
    }
    state = state || fresh();
    return state;
  }
  function save() {
    if (!writable) return false;
    // Les projets ouverts mais jamais commencés ne sont pas conservés.
    state.projects = state.projects.filter(p => p.conversation.length || p.publication || p.id === state.currentId || p.id === state.guestId);
    try { localStorage.setItem(KEY, JSON.stringify(state)); return true; }
    catch { notices.push('La sauvegarde a échoué. Gardez cette page ouverte pour conserver votre travail.'); return false; }
  }
  function newSession() {
    try { if (sessionStorage.getItem(SESSION)) return false; sessionStorage.setItem(SESSION, '1'); return true; } catch { return false; }
  }

  const user = () => state.users.find(u => u.id === state.session?.userId) || null;
  const find = id => state.projects.find(p => p.id === id) || null;
  // Un projet n'est accessible qu'à son propriétaire, ou à l'invité tant qu'il n'est rattaché à aucun compte.
  const canAccess = p => !!p && (p.ownerId ? p.ownerId === user()?.id : !user() || user().role === 'entrepreneur');

  // Projet courant ; à défaut, le projet de l'invité, puis un brouillon en mémoire enregistré au premier message.
  function project() {
    const p = find(state.currentId);
    if (canAccess(p)) return p;
    const guest = find(state.guestId);
    if (!user() && guest && !guest.ownerId) { state.currentId = guest.id; return guest; }
    if (!draft || draft.ownerId !== (user()?.id || null)) draft = {...M.project(), ownerId:user()?.id || null};
    return draft;
  }
  const guestProject = () => { const g = find(state.guestId); return g && !g.ownerId && g.conversation.length ? g : null; };
  function commit(p) {
    if (!find(p.id)) { state.projects.push(p); state.currentId = p.id; if (p === draft) draft = null; }
    // Sans compte, un seul projet est conservé : celui-ci sera rattaché au compte créé plus tard.
    if (!p.ownerId) state.guestId = p.id;
    p.updatedAt = new Date().toISOString();
  }
  function open(id) { const p = find(id); if (!canAccess(p)) return null; state.currentId = id; return p; }
  function startNew() { state.currentId = null; draft = null; return project(); }
  function remove(id) {
    state.projects = state.projects.filter(p => p.id !== id);
    if (state.currentId === id) state.currentId = null;
    if (state.guestId === id) state.guestId = null;
  }
  const projectsOf = uid => state.projects.filter(p => p.ownerId === uid && (p.conversation.length || p.publication))
    .sort((a, b) => String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt)));
  const published = () => state.projects.filter(p => p.publication);
  function resetAll() { try { localStorage.removeItem(KEY); } catch { /* stockage indisponible */ } state = fresh(); draft = null; save(); }
  const takeNotices = () => notices.splice(0);

  return {load, save, newSession, hash, user, find, canAccess, project, guestProject, commit, open, startNew, remove, projectsOf, published, resetAll, takeNotices,
    get state() { return state; }, get writable() { return writable; }};
})();
