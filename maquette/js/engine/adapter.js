'use strict';
// Point d'extension du compagnon. L'interface reste asynchrone pour accueillir un LLM sans changer l'interface.
//
// Contrat d'un adaptateur : respond(state, text) → Promise<{state, reply, action}>
//   state  : copie de l'état conversationnel (BA.model.conversationState) ; jamais les publications, profils ou messages privés.
//   reply  : texte affiché, au vouvoiement ; action : 'question' | 'ideas' | 'conflict' | 'recap' | 'prêt' | 'pause'.
// Un adaptateur LLM devra renvoyer le même état structuré (faits, statuts, provenance) et être appelé côté serveur.
BA.conversation = (() => {
  const M = BA.model;
  const KEYS = Object.keys(M.conversationState());
  const HISTORY = 30;

  const adapters = {
    local: {name:'Simulation à base de règles', simulated:true,
      respond: async (state, text) => { const r = BA.companion.respond(state, text); return {state, reply:r.reply, action:r.action}; }},
    llm: {name:'LLM (non connecté)', simulated:false,
      respond: async () => { throw new Error('Aucun LLM n’est connecté dans cette maquette.'); }}
  };
  let active = adapters.local;

  const snapshot = p => JSON.parse(JSON.stringify(Object.fromEntries(KEYS.map(k => [k, p[k]]))));

  async function send(p, text) {
    const before = snapshot(p);
    const result = await active.respond(snapshot(p), text);
    p.history.push(JSON.stringify({...before, conversation:before.conversation.length}));
    if (p.history.length > HISTORY) p.history.shift();
    Object.assign(p, result.state);
    return result;
  }
  function undo(p) {
    if (!p.history.length) return false;
    const prev = JSON.parse(p.history.pop());
    prev.conversation = p.conversation.slice(0, prev.conversation);
    Object.assign(p, M.conversationState(), prev);
    return true;
  }
  // Les modifications faites à la main dans la fiche ne sont pas annulables depuis la conversation.
  const checkpoint = p => { p.history = []; };
  const resume = p => BA.companion.resume(p);
  const use = name => { active = adapters[name] || adapters.local; return active; };

  return {send, undo, checkpoint, resume, use, adapters, get active() { return active; }};
})();
