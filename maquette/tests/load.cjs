// Charge les scripts du navigateur dans un contexte Node isolé, dans l'ordre de index.html.
// Le stockage du navigateur est remplacé par une table en mémoire.
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const FILES = ['core/util.js', 'data/lexicon.js', 'data/demo.js', 'engine/model.js', 'engine/understand.js', 'engine/companion.js', 'engine/adapter.js',
  'state/store.js', 'state/auth.js', 'state/matching.js'];
const memory = () => { const m = new Map(); return {getItem:k => m.has(k) ? m.get(k) : null, setItem:(k, v) => m.set(k, String(v)), removeItem:k => m.delete(k)}; };
module.exports = function load() {
  const ctx = vm.createContext({crypto:require('node:crypto'), structuredClone, console, localStorage:memory(), sessionStorage:memory()});
  for (const f of FILES) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), ctx, {filename:f});
  const BA = vm.runInContext('BA', ctx);
  BA.store.load();
  return BA;
};
