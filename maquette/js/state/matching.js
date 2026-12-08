'use strict';
// Mise en relation : publication, intérêts, décisions et messages. Aucun accès au DOM.
BA.matching = (() => {
  const {uid, now} = BA.util, M = BA.model, D = BA.demo, S = BA.store;

  // Repère les formats courants (courriel, téléphone, lien, adresse) : ce n'est pas une anonymisation.
  const CONTACT = /[\w.+-]+@[\w-]+\.[\w.-]{2,}|(?:\+33\s?|0)[1-9](?:[ .-]?\d{2}){4}\b|https?:\/\/\S+|\b(?:[Rr]ue|[Aa]venue|[Bb]oulevard|[Bb]d|[Pp]lace|[Cc]hemin|[Aa]llée|[Ii]mpasse|[Qq]uai|[Rr]oute)\s+(?:de\s+|du\s+|des\s+|de la\s+|d['’]\s*)?\p{Lu}/u;
  const sensitive = p => M.FIELDS.flatMap(f => p.facts[f.key].map(x => x.value)).concat(p.title || '').filter(v => CONTACT.test(v));

  function canPublish(p) {
    const m = M.maturity(p), leaks = sensitive(p);
    return {ok:m.level === 2 && !leaks.length && !!p.ownerId, maturity:m, leaks};
  }
  // Publier exige un compte : la fiche doit pouvoir recevoir des réponses.
  function publish(p, visibility) {
    if (!canPublish(p).ok) return false;
    const first = !p.publication;
    p.publication = {brief:M.brief(p), visibility, publishedAt:now(), version:(p.publication?.version || 0) + 1};
    BA.conversation.checkpoint(p);
    // Simulation : les trois développeurs de démonstration se manifestent à la première publication.
    if (first) D.DEVELOPERS.forEach((d, i) => p.interests.push({id:uid(), devId:d.id, simulated:true, status:'pending',
      message:d.message(p.publication.brief.title), at:new Date(Date.now() - (3 - i) * 60000).toISOString()}));
    return true;
  }
  const changedSincePublication = p => !!p.publication && JSON.stringify(M.brief(p).fields) !== JSON.stringify(p.publication.brief.fields);

  function profileOf(devId) {
    const u = S.state.users.find(x => x.id === devId);
    if (!u) return {name:'Compte supprimé', headline:'Ce développeur a supprimé son compte.', skills:[], gone:true};
    const pr = u.profile || {};
    return {id:u.id, name:u.name, headline:pr.headline || 'Développeur indépendant', location:pr.location || 'Non précisé', experience:pr.experience || 'Non précisé',
      availability:pr.availability || 'Non précisé', approach:pr.approach || '', skills:String(pr.skills || '').split(',').map(s => s.trim()).filter(Boolean), demo:!!u.demo};
  }
  const ownerName = p => (S.state.users.find(u => u.id === p.ownerId)?.name || 'Porteur du projet').split(' ')[0];

  function decide(p, id, status) {
    const it = p.interests.find(x => x.id === id); if (!it) return false;
    if (status === 'accepted' && it.status === 'pending') it.status = 'accepted';
    else if (status === 'declined' && (it.status === 'pending' || it.status === 'accepted')) { it.status = 'declined'; if (p.selected === id) p.selected = null; }
    else if (status === 'selected' && it.status === 'accepted') p.selected = id;
    else return false;
    it.decidedAt = now(); return true;
  }
  function post(p, id, from, text) {
    const it = p.interests.find(x => x.id === id);
    if (!it || it.status !== 'accepted' || !String(text).trim()) return false;
    const t = (p.threads[id] = p.threads[id] || []);
    t.push({id:uid(), from, text:String(text).trim(), at:now()});
    // Un développeur de démonstration répond une fois, avec un message marqué comme simulé.
    if (from === 'owner' && it.simulated && !t.some(m => m.simulated) && S.user()?.id !== it.devId) {
      t.push({id:uid(), from:'dev', text:D.developer(it.devId)?.reply || 'Merci, je reviens vers vous rapidement.', at:now(), simulated:true});
    }
    return true;
  }

  // Côté développeur : fiches visibles (publiées sur ce navigateur et exemples), un intérêt par fiche.
  function feed() {
    const own = S.published().map(p => ({...p.publication.brief, id:p.id, publishedAt:p.publication.publishedAt, visibility:p.publication.visibility}));
    return [...own, ...D.showcase()].sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt)));
  }
  function interestOf(devId, projectId) {
    const p = S.find(projectId);
    if (p?.publication) return p.interests.find(i => i.devId === devId) || null;
    return S.state.demoInterests[devId]?.[projectId] || null;
  }
  function express(devId, projectId, message) {
    if (interestOf(devId, projectId) || !String(message).trim()) return false;
    const p = S.find(projectId), it = {id:uid(), devId, simulated:false, status:'pending', message:String(message).trim(), at:now()};
    if (p?.publication) { p.interests.push(it); return true; }
    (S.state.demoInterests[devId] = S.state.demoInterests[devId] || {})[projectId] = it; return true;
  }
  function withdraw(devId, projectId) {
    const p = S.find(projectId);
    if (p?.publication) {
      const it = p.interests.find(i => i.devId === devId); if (!it || it.status === 'declined') return false;
      p.interests = p.interests.filter(i => i !== it); delete p.threads[it.id]; if (p.selected === it.id) p.selected = null; return true;
    }
    return !!S.state.demoInterests[devId] && delete S.state.demoInterests[devId][projectId];
  }
  // Toutes les candidatures d'un développeur, avec la fiche concernée.
  function applications(devId) {
    const list = S.published().flatMap(p => p.interests.filter(i => i.devId === devId).map(i => ({it:i, brief:p.publication.brief, project:p})));
    for (const [pid, it] of Object.entries(S.state.demoInterests[devId] || {})) {
      const b = D.showcase().find(x => x.id === pid); if (b) list.push({it, brief:b, project:null});
    }
    return list.sort((a, b) => String(b.it.at).localeCompare(String(a.it.at)));
  }
  const pendingFor = uid2 => S.projectsOf(uid2).reduce((n, p) => n + p.interests.filter(i => i.status === 'pending').length, 0);

  return {sensitive, canPublish, publish, changedSincePublication, profileOf, ownerName, decide, post, feed, interestOf, express, withdraw, applications, pendingFor};
})();
