// The tester checklist: one screen for any app that is still being tested. Copy this file as it is.
// The app needs "testing: true" in version.js, and a list of things to try for every version in checks.js.
// Marks stay on the phone. Only an issue is sent, through the same feedback outbox as everything else.
self.Beta = (() => {
  const { ACTIONS, open, icon, store, row, esc, say, toast, newId, phoneId, sendBox, sheet } = Kit, $ = (s, el = document) => el.querySelector(s);
  const on = () => !!APP.testing && !!APP.tests, all = () => store.get('beta') || {}, key = (v, i) => v + '/' + i, list = v => APP.tests[v] || [];
  const versions = () => on() ? APP.notes.map(n => n.version).filter(v => list(v).length) : [];
  const count = v => { const m = all(), c = { good: 0, issue: 0, of: list(v).length }; for (const [i] of list(v)) if (m[key(v, i)]) c[m[key(v, i)].s]++; c.left = c.of - c.good - c.issue; return c; };
  const left = () => versions().reduce((n, v) => n + count(v).left, 0);
  const tally = v => { const c = count(v), n = `${c.good} of ${c.of} good`; return c.good === c.of ? 'All good' : n + (c.issue ? `, ${c.issue} ${c.issue === 1 ? 'issue' : 'issues'}` : ''); };
  const text = t => t.replace(/<\/?b>/g, ''); let shown = null, now = null;
  function item(v, [i, t, want]) {
    const m = all()[key(v, i)] || {}, d = `data-v="${v}" data-i="${i}"`, name = `<span class="sr">: ${text(t)}</span>`;
    return `<li class="chk ${m.s ? 'is-' + m.s : ''}" id="chk-${v}-${i}" data-read="${esc(text(t))} ${esc(text(want || ''))} ${{ good: 'Marked good.', issue: 'Issue reported.' }[m.s] || 'Not tested yet.'}"><p>${t}</p>${want ? `<p class="soft small">${want}</p>` : ''}${m.s === 'issue' && m.said ? `<p class="small"><b>You reported:</b> ${esc(m.said)}</p>` : ''}
      <div class="two"><button class="btn" type="button" data-k="betagood" ${d} aria-pressed="${m.s === 'good'}">${icon('tick')}<span>${m.s === 'issue' ? 'Works now' : 'Looks good'}${name}</span></button><button class="btn" type="button" data-k="betabad" ${d} aria-pressed="${m.s === 'issue'}">${icon('flag')}<span>${m.s === 'issue' ? 'Add more' : 'Issue'}${name}</span></button></div></li>`;
  }
  const block = v => { const n = APP.notes.find(x => x.version === v); return `<details name="beta" data-v="${v}" ${v === shown ? 'open' : ''}><summary><span class="grow">Version ${v}${v === APP.version ? ' <span class="tag">Newest</span>' : ''}</span><small class="tally">${tally(v)}</small></summary><p class="soft small">${esc(n.main)}</p><ul class="chks">${list(v).map(c => item(v, c)).join('')}</ul></details>`; };
  function show(v, to) {
    const L = versions(); if (!L.length) return; shown = v || shown || L.find(x => count(x).left) || L[0]; const n = left();
    open('Tester checklist', `<p>Try each thing, then tap <b>Looks good</b> or <b>Issue</b>. Do as many as you like, in any order. Your marks are kept on this phone.</p><p id="betaleft" class="ver">${n ? `${n} left to try` : 'Everything has been tried. Thank you!'}</p>${L.map(block).join('')}`, 'Done'); sheet.dataset.at = 'beta';
    for (const d of sheet.querySelectorAll('details[data-v]')) d.addEventListener('toggle', () => { if (d.open) shown = d.dataset.v; });
    if (to) document.getElementById(to)?.scrollIntoView({ block: 'center' });
  }
  function mark(v, i, m) { const a = all(); if (m) a[key(v, i)] = m; else delete a[key(v, i)]; if (!store.set('beta', a)) toast('This phone wouldn’t save it. Check that private browsing is off.'); }
  function refresh(v, i, word) { // changes one item in place, so the list never jumps
    const el = document.getElementById(`chk-${v}-${i}`), had = document.activeElement?.dataset?.k; if (!el) return; el.outerHTML = item(v, list(v).find(c => c[0] === i));
    sheet.querySelector(`details[data-v="${v}"] .tally`).textContent = tally(v); const n = left(); $('#betaleft').textContent = n ? `${n} left to try` : 'Everything has been tried. Thank you!'; if (had) document.querySelector(`#chk-${CSS.escape(v + '-' + i)} [data-k=${had}]`)?.focus({ preventScroll: true }); say(word);
    if (count(v).good === count(v).of) toast(`Version ${v} is all good. Thank you!`);
  }
  ACTIONS.beta = () => show(); ACTIONS.betanew = () => { $('#update').innerHTML = ''; show(APP.version); };
  ACTIONS.betagood = b => { const { v, i } = b.dataset, m = all()[key(v, i)], off = m?.s === 'good'; mark(v, i, off ? null : { s: 'good', at: Date.now(), in: APP.version }); refresh(v, i, off ? 'Not tested yet' : 'Marked good'); };
  ACTIONS.betabad = b => {
    const { v, i } = b.dataset, c = list(v).find(x => x[0] === i), back = () => show(v, `chk-${v}-${i}`); now = null;
    open('Report an issue', `<form id="bi"><p class="soft">Version ${v}</p><p>${c[1]}</p>${c[2] ? `<p class="soft small">${c[2]}</p>` : ''}<label class="field">What happened?<textarea name="said" rows="4" maxlength="700" placeholder="What you saw, and what you expected"></textarea></label><p class="err" role="alert"></p><button class="btn main" type="submit">Send the issue</button><p class="soft small">Sends this test, your words and the app’s version. No name or email.${APP.careful ? ' ' + APP.careful() : ''}</p></form>`, 'Back to the checklist'); sheet.dataset.at = 'betabad'; Kit.whenClosed(() => setTimeout(back));
    const f = $('#bi'); f.onsubmit = async e => {
      e.preventDefault(); const said = f.elements.said.value.trim(); if (!said) { $('.err', f).textContent = 'Write a few words about what happened.'; f.elements.said.focus(); return; }
      const box = store.get('outbox') || []; box.push({ app: APP.id, id: newId(), phone: phoneId(), version: APP.version, stars: 0, kind: 'Problem', comment: `Test for version ${v}: ${text(c[1])}\nWhat happened: ${said}`.slice(0, 1000), admin: self.ROLE === 'admin' });
      if (!store.set('outbox', box.slice(-20))) { $('.err', f).textContent = 'This phone wouldn’t save it. Check that private browsing is off.'; return; }
      mark(v, i, { s: 'issue', at: Date.now(), in: APP.version, said: said.slice(0, 200) }); $('.main', f).disabled = true; Working.show('Sending the issue…'); const wait = await sendBox(); if (f.isConnected) back(); Working.done(wait ? 'Saved. It will be sent later, by itself.' : 'Sent. Thank you for testing!');
    };
  };
  return { on, left, menu: () => on() ? row('tick', 'Tester checklist', 'beta', left() ? `${left()} to try` : 'All tried') : '', button: () => on() && list(APP.version).length ? '<button class="btn" type="button" data-k="betanew">What to test</button>' : '' };
})();
