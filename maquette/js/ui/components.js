'use strict';
// Fragments HTML réutilisables. Toute donnée saisie passe par esc().
BA.ui = (() => {
  const {esc, ago, short} = BA.util, M = BA.model;

  const svg = (d, w = 1.8) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ICON = {
    logo:'<svg viewBox="0 0 42 38" aria-hidden="true"><path d="M5 26C1 17 10 5 19 7c10 2 6 16-2 17-8 1-3-15 9-16 12-1 14 12 7 19-4 4-10 5-15 4l-8 4 2-7"/></svg>',
    send:svg('<path d="M12 19V5M5 12l7-7 7 7"/>', 2.2),
    close:svg('<path d="M6 6l12 12M18 6 6 18"/>', 2),
    check:svg('<path d="m5 12 4.5 4.5L19 7"/>', 2),
    lock:svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
    user:svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>'),
    spark:svg('<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>'),
    quote:svg('<path d="M7 7h4v4c0 3-2 5-4 6M15 7h4v4c0 3-2 5-4 6"/>'),
    pen:svg('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m14 6 4 4"/>'),
    plus:svg('<path d="M12 5v14M5 12h14"/>', 2)
  };

  const go = (label, route, cls = 'btn btn-secondary', extra = '') => `<button type="button" class="${cls}" data-go="${esc(route)}" ${extra}>${label}</button>`;
  const act = (label, action, cls = 'btn btn-secondary', extra = '') => `<button type="button" class="${cls}" data-action="${esc(action)}" ${extra}>${label}</button>`;
  const back = (route, label) => `<button type="button" class="back" data-go="${esc(route)}"><span aria-hidden="true">←</span> ${esc(label)}</button>`;
  const eyebrow = t => `<div class="eyebrow">${esc(t)}</div>`;
  const initials = n => esc(String(n || '?').trim().split(/\s+/).filter(w => /^\p{L}/u.test(w)).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?');
  const avatar = (name, cls = '') => `<span class="face ${cls}" aria-hidden="true">${initials(name)}</span>`;
  const badge = n => n ? `<span class="badge" aria-label="${n} en attente">${n}</span>` : '';  const ROLE = {entrepreneur:'Entrepreneur', dev:'Développeur'};

  // Champ de formulaire avec message d'erreur associé.
  function field({name, label, type = 'text', value = '', hint = '', error = '', required = false, attrs = '', textarea = false}) {
    const id = 'f-' + name, err = error ? `<small class="error" id="${id}-err">${esc(error)}</small>` : '';
    const common = `id="${id}" name="${name}" ${required ? 'required' : ''} ${error ? `aria-invalid="true" aria-describedby="${id}-err"` : ''} ${attrs}`;
    const input = textarea ? `<textarea ${common}>${esc(value)}</textarea>` : `<input type="${type}" ${common} value="${esc(value)}">`;
    return `<label class="field" for="${id}"><span>${esc(label)}</span>${input}${hint ? `<small>${esc(hint)}</small>` : ''}${err}</label>`;
  }
  const formError = msg => msg ? `<p class="note warn" role="alert">${esc(msg)}</p>` : '';

  function meter(m) {
    return `<div class="meter l${m.level}" role="img" aria-label="Maturité : ${esc(m.label)}, ${m.done} points essentiels sur ${m.total}">${[0, 1, 2].map(i => `<span class="${i <= m.level && (i < m.level || m.level === 2 || m.done > 0) ? 'on' : ''}"></span>`).join('')}</div>
      <div class="meter-labels">${M.LEVELS.map((l, i) => i === m.level ? `<b>${l}</b>` : `<span>${l}</span>`).join('')}</div>`;
  }
  const levelTag = level => `<span class="tag ${level === 2 ? 'ok' : level === 1 ? '' : 'neutral'}">${esc(M.LEVELS[level])}</span>`;
  const statusTag = s => s === 'déduit' ? '<span class="tag neutral">Déduit</span>' : s === 'à confirmer' ? '<span class="tag warn">À confirmer</span>' : '';

  // Fiche côté entrepreneur : ce qui est acquis d'abord, puis ce qui reste à aborder.
  function ownerBlocks(p, {editing = null, fresh = new Set()} = {}) {
    const checks = Object.fromEntries(M.maturity(p).checks.map(c => [c.key, c]));
    const filled = [], missing = [];
    for (const f of M.FIELDS) {
      const items = p.facts[f.key], c = checks[f.key];
      if (editing === f.key) { filled.push(editor(f, items)); continue; }
      if (!items.length && !c?.unknown) { if (f.essential) missing.push(f); continue; }
      const body = items.length
        ? `<ul>${items.map(x => `<li class="${fresh.has(x.id) ? 'new' : ''}"><span>${esc(x.value)}</span>${statusTag(x.status)}${sourceLink(x)}</li>`).join('')}</ul>`
        : '<p class="empty">À préciser avec le développeur.</p>';
      filled.push(`<section class="fblock" aria-label="${esc(f.owner)}"><header><h3>${c ? `<span class="st ${c.unknown ? 'unknown' : c.ok ? 'ok' : ''}">${c.unknown ? '?' : c.ok ? '✓' : ''}</span>` : ''}${esc(f.owner)}</h3>
        ${act(ICON.pen + '<span class="sr-only">Modifier : ' + esc(f.owner) + '</span>', 'edit:' + f.key, 'icon-btn sm', 'title="Modifier"')}</header>${body}</section>`);
    }
    const todo = missing.length ? `<section class="todo" aria-label="Encore à aborder"><h3>Encore à aborder</h3><div class="chips">${missing.map(f =>
      act(ICON.plus + esc(f.owner), 'edit:' + f.key, 'chip soft')).join('')}</div><p class="small muted">Répondez dans la conversation ou complétez directement.</p></section>` : '';
    return (filled.join('') || '<p class="empty">Votre fiche se remplira au fil de la conversation.</p>') + todo;
  }
  function sourceLink(x) {
    if (x.source === 'edit') return '<span class="tag neutral">Modifié</span>';
    if (!x.source || String(x.source).startsWith('seed')) return '';
    return `<button type="button" class="src" data-action="source:${esc(x.source)}" title="Voir le message d’origine" aria-label="Voir le message d’origine">${ICON.quote}</button>`;
  }
  function editor(f, items) {
    return `<section class="fblock editing" aria-label="${esc(f.owner)}"><header><h3>${esc(f.owner)}</h3></header>
      <form data-form="field" data-key="${f.key}"><label class="sr-only" for="edit-${f.key}">${esc(f.owner)}</label>
        <textarea id="edit-${f.key}" name="value" placeholder="${f.single ? 'Une phrase suffit.' : 'Une idée par ligne.'}">${esc(items.map(x => x.value).join('\n'))}</textarea>
        <div class="row" style="margin-top:8px"><button class="btn btn-primary btn-sm">Enregistrer</button>${act('Annuler', 'cancel-edit', 'btn btn-ghost btn-sm')}</div></form></section>`;
  }

  // Brief côté développeur : formulations du porteur, relues et validées par lui.
  function brief(b) {
    const fields = b.fields.filter(f => f.items.length || f.unknown || M.field(f.key).essential);
    const open = b.fields.filter(f => f.unknown || (!f.items.length && M.field(f.key).essential)).length;
    return `<div class="brief">${open ? `<p class="small muted">${open} point${open > 1 ? 's' : ''} à préciser lors du premier échange.</p>` : ''}<dl>${fields.map(f => `<dt>${esc(f.label)}</dt><dd>${f.items.length
      ? (f.items.length > 1 ? `<ul>${f.items.map(x => `<li>${esc(x.value)}${x.status === 'à confirmer' ? ' <span class="tag warn">à confirmer</span>' : ''}</li>`).join('')}</ul>` : esc(f.items[0].value))
      : `<span class="muted">${f.unknown ? 'À préciser lors du premier échange.' : 'Non renseigné.'}</span>`}</dd>`).join('')}</dl></div>`;
  }

  // Message : notes « ajouté à votre fiche », texte ou carte structurée (pistes, récapitulatif).
  function bubble(m, {name = '', fresh = false, active = false} = {}) {
    const mine = m.who === 'user' || m.mine;
    const notes = m.notes?.length ? `<ul class="notes" aria-label="Ajouté à votre fiche">${m.notes.map(n =>
      `<li>${ICON.check}<b>${esc(n.label)}</b><span>${esc(n.value)}</span>${n.status === 'déduit' ? '<em>déduit</em>' : n.status === 'à confirmer' ? '<em>à confirmer</em>' : ''}</li>`).join('')}</ul>` : '';
    const body = m.card ? card(m.card, active) : `<div class="bubble">${esc(m.text)}</div>`;
    return `<article class="msg ${mine ? 'user' : 'assistant'} ${m.kind === 'resume' ? 'resume' : ''} ${fresh ? 'new' : ''}" id="m-${esc(m.id)}">
      ${mine ? '' : name ? avatar(name) : `<span class="avatar" aria-hidden="true">${ICON.logo}</span>`}
      <div class="msg-body"><div class="sr-only">${mine ? 'Vous' : esc(name || 'BienDecider')} :</div>${name ? `<div class="who">${esc(name)}</div>` : ''}${notes}${body}</div></article>`;
  }
  function card(c, active) {
    const lead = c.lead ? `<p>${esc(c.lead)}</p>` : '';
    const content = c.type === 'ideas'
      ? `<ol class="ideas">${c.items.map(x => `<li><div class="row between"><span class="tag ${x.n === 1 ? 'ok' : x.n === 2 ? '' : 'neutral'}">${esc(x.kind)}</span>${active ? act('Choisir', `say:La piste ${x.n}`, 'btn btn-secondary btn-sm') : ''}</div>
          <h4>${esc(x.title)}</h4><p>${esc(x.why)}</p><p class="limit"><b>Limite :</b> ${esc(x.limit)}</p></li>`).join('')}</ol>`
      : `<dl class="recap">${c.rows.map(([l, v]) => `<dt>${esc(l)}</dt><dd>${v.map(esc).join('<br>')}</dd>`).join('')}</dl>`;
    return `<div class="bubble rich">${lead}<p>${esc(c.intro)}</p>${content}<p class="ask">${esc(c.ask)}</p></div>`;
  }

  function person(d, extra = '') {
    return `<div class="person">${avatar(d.name)}<div><h3>${esc(d.name)}</h3><p>${esc(d.headline || '')}</p>${extra}</div></div>`;
  }
  const interestStatus = {pending:['En attente de votre réponse', 'neutral'], accepted:['Échange ouvert', 'ok'], declined:['Décliné', 'danger']};
  const devStatus = {pending:['Intérêt envoyé', 'neutral'], accepted:['Échange ouvert', 'ok'], declined:['Décliné par le porteur', 'danger']};

  return {ICON, ROLE, go, act, back, eyebrow, avatar, badge, field, formError, meter, levelTag, statusTag, ownerBlocks, brief, bubble, person,
    interestStatus, devStatus, esc, ago, short};
})();
