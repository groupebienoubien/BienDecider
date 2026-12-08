'use strict';
// Espace de noms unique : l'application s'ouvre en file://, sans modules ES ni build.
var BA = globalThis.BA = globalThis.BA || {};

BA.util = (() => {
  const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const uid = () => (globalThis.crypto?.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
  const now = () => new Date().toISOString();
  const clone = x => JSON.parse(JSON.stringify(x));

  // Repli 1 caractère pour 1 caractère : les index trouvés sur le texte replié valent pour l'original.
  const FOLD = {'à':'a','á':'a','â':'a','ã':'a','ä':'a','ç':'c','è':'e','é':'e','ê':'e','ë':'e','ì':'i','í':'i','î':'i','ï':'i','ò':'o','ó':'o','ô':'o','õ':'o','ö':'o','ù':'u','ú':'u','û':'u','ü':'u','ÿ':'y','œ':'o','æ':'a','’':"'",'‘':"'",'`':"'",'«':'"','»':'"','\u00a0':' '};
  const fold = s => Array.from(String(s ?? '')).map(c => { const l = c.toLowerCase(); return l.length === 1 ? (FOLD[l] ?? l) : c; }).join('');

  const cap = s => { s = String(s ?? '').trim(); return s ? s[0].toUpperCase() + s.slice(1) : s; };
  const clean = s => String(s ?? '').replace(/\s+/g, ' ').replace(/^[\s,;:–—-]+|[\s,;:–—-]+$/g, '').replace(/[.!]+$/, '').trim();
  const short = (s, n = 90) => { s = clean(s); if (s.length <= n) return s; const cut = s.slice(0, n); return cut.slice(0, Math.max(cut.lastIndexOf(' '), n - 15)) + '…'; };
  const words = s => (fold(s).match(/[a-z0-9]+/g) || []);
  const joinFr = list => list.length < 2 ? (list[0] || '') : list.slice(0, -1).join(', ') + ' et ' + list.at(-1);

  // Passage de la première à la deuxième personne pour de courts groupes nominaux (« mes clients » → « vos clients »).
  const SWAP = [[/\bmes\b/g,'vos'],[/\bmon\b/g,'votre'],[/\bma\b/g,'votre'],[/\bnos\b/g,'vos'],[/\bnotre\b/g,'votre'],[/\bmoi-même\b/g,'vous-même'],[/\bmoi\b/g,'vous'],[/\bMes\b/g,'Vos'],[/\bMon\b/g,'Votre'],[/\bMa\b/g,'Votre'],[/\bNos\b/g,'Vos'],[/\bNotre\b/g,'Votre'],[/\bMoi\b/g,'Vous']];
  const toYou = s => SWAP.reduce((t, [re, v]) => t.replace(re, v), String(s ?? ''));

  // Similarité grossière entre deux formulations, pour relier une exclusion à une fonctionnalité.
  const STOP = new Set('un une des les le la de du d l a au aux et ou en pour par sur avec sans que qui ce cette ces mon ma mes vos votre nos notre je on nous vous il elle ils elles est sont etre plus moins tres pas ne n y'.split(' '));
  const keywords = s => words(s).filter(w => w.length > 2 && !STOP.has(w)).map(w => w.replace(/s$/, ''));
  const overlap = (a, b) => { const A = new Set(keywords(a)); return keywords(b).filter(w => A.has(w)).length; };

  const ago = iso => {
    const m = Math.round((Date.now() - new Date(iso)) / 60000);
    if (m < 1) return 'à l’instant'; if (m < 60) return `il y a ${m} min`;
    const h = Math.round(m / 60); if (h < 24) return `il y a ${h} h`;
    return new Date(iso).toLocaleDateString('fr-FR', {day:'numeric', month:'long'});
  };

  return {esc, uid, now, clone, fold, cap, clean, short, words, joinFr, toYou, keywords, overlap, ago};
})();
