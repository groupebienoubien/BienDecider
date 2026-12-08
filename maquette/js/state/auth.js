'use strict';
// Comptes et sessions, simulés côté navigateur. Deux rôles : entrepreneur et développeur.
BA.auth = (() => {
  const S = BA.store, {uid, now} = BA.util;
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const norm = e => String(e || '').trim().toLowerCase();
  const fail = (field, error) => ({ok:false, field, error});
  const byEmail = email => S.state.users.find(u => u.email === norm(email));

  function checkPassword(pw) { return String(pw || '').length >= 8 ? null : 'Le mot de passe doit contenir au moins 8 caractères.'; }

  // Le projet commencé en invité est rattaché au compte entrepreneur qui se connecte.
  function attachGuestProject(user) {
    if (user.role !== 'entrepreneur') return null;
    const p = S.project();
    if (p.ownerId || !p.conversation.length) return null;
    p.ownerId = user.id; S.commit(p);
    return p;
  }
  function startSession(user) {
    S.state.session = {userId:user.id, at:now()};
    const attached = attachGuestProject(user);
    if (!attached && user.role === 'dev') S.state.currentId = null;
    S.save();
    return {ok:true, user, attached};
  }

  function signup({role, name, email, password, headline = '', skills = ''}) {
    if (role !== 'entrepreneur' && role !== 'dev') return fail('role', 'Choisissez un type de compte.');
    if (String(name || '').trim().length < 2) return fail('name', 'Indiquez votre nom ou un pseudonyme.');
    if (!EMAIL.test(norm(email))) return fail('email', 'Cette adresse e-mail n’est pas valide.');
    if (byEmail(email)) return fail('email', 'Un compte existe déjà avec cette adresse. Connectez-vous plutôt.');
    const weak = checkPassword(password); if (weak) return fail('password', weak);
    if (role === 'dev' && !String(skills).trim()) return fail('skills', 'Indiquez au moins une compétence.');
    const user = {id:'usr-' + uid().slice(0, 8), role, name:String(name).trim(), email:norm(email), pass:S.hash(password), createdAt:now(), prefs:{notify:true}};
    if (role === 'dev') user.profile = {headline:String(headline).trim(), skills:String(skills).trim(), location:'', experience:'', approach:'', availability:'Disponible'};
    S.state.users.push(user);
    return startSession(user);
  }

  function login(email, password) {
    const user = byEmail(email);
    if (!user || user.pass !== S.hash(password)) return fail('password', 'Adresse e-mail ou mot de passe incorrect.');
    return startSession(user);
  }
  function logout() { S.state.session = null; S.state.currentId = null; S.save(); }

  function update(fields) {
    const user = S.user(); if (!user) return fail('', 'Session expirée.');
    if (fields.name !== undefined && String(fields.name).trim().length < 2) return fail('name', 'Indiquez votre nom ou un pseudonyme.');
    if (fields.email !== undefined) {
      if (!EMAIL.test(norm(fields.email))) return fail('email', 'Cette adresse e-mail n’est pas valide.');
      const other = byEmail(fields.email); if (other && other !== user) return fail('email', 'Cette adresse est déjà utilisée.');
      user.email = norm(fields.email);
    }
    if (fields.name !== undefined) user.name = String(fields.name).trim();
    if (fields.profile) user.profile = {...user.profile, ...fields.profile};
    if (fields.prefs) user.prefs = {...user.prefs, ...fields.prefs};
    S.save(); return {ok:true};
  }
  function changePassword(current, next) {
    const user = S.user(); if (!user) return fail('', 'Session expirée.');
    if (user.pass !== S.hash(current)) return fail('current', 'Le mot de passe actuel est incorrect.');
    const weak = checkPassword(next); if (weak) return fail('next', weak);
    user.pass = S.hash(next); S.save(); return {ok:true};
  }

  // Réinitialisation simulée : le « lien reçu par e-mail » est affiché dans la page.
  function requestReset(email) {
    const user = byEmail(email);
    if (!user) return {ok:true, token:null};
    const token = uid().slice(0, 12); S.state.resets[token] = {userId:user.id, at:now()}; S.save();
    return {ok:true, token};
  }
  function resetPassword(token, next) {
    const r = S.state.resets[token]; if (!r) return fail('token', 'Ce lien n’est plus valable. Faites une nouvelle demande.');
    const weak = checkPassword(next); if (weak) return fail('next', weak);
    const user = S.state.users.find(u => u.id === r.userId); if (!user) return fail('token', 'Compte introuvable.');
    user.pass = S.hash(next); delete S.state.resets[token]; S.save();
    return {ok:true, email:user.email};
  }

  // Suppression : les projets d'un entrepreneur disparaissent ; les intérêts d'un développeur aussi.
  function deleteAccount() {
    const user = S.user(); if (!user) return false;
    const st = S.state;
    if (user.role === 'entrepreneur') st.projects = st.projects.filter(p => p.ownerId !== user.id);
    for (const p of st.projects) {
      const gone = p.interests.filter(i => i.devId === user.id).map(i => i.id);
      p.interests = p.interests.filter(i => i.devId !== user.id);
      for (const id of gone) delete p.threads[id];
      if (gone.includes(p.selected)) p.selected = null;
    }
    delete st.demoInterests[user.id];
    st.users = st.users.filter(u => u !== user);
    logout(); return true;
  }

  return {signup, login, logout, update, changePassword, requestReset, resetPassword, deleteAccount, user:() => S.user()};
})();
