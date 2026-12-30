'use strict';
/* The phone's Back button. The same file can be used in every app.
   Back.start({ back, depth })  back() goes back one step inside the app and answers true, or false on the first screen. depth() is how many screens deep the app is
   Back.need(n)                 call it after opening a screen, so Back has a place to return to
   Back.ask(leave)              asks before losing something typed */
const Back = (() => {
  let app = null, at = 0, top = 0, moving = 0, want = 0, timer = 0, box = null;
  const here = () => history.state?.back ?? 0;
  const hop = n => { if (n) { moving++; at += n; history.go(n); } };
  // Entries are added, or reused when they're already there. The browser only counts one if the person has tapped something.
  function need(n) {
    if (!app) return; if (moving) { want = n; return; } if (at >= n) return;
    if (top >= n) return hop(n - at);
    while (at < n) history.pushState({ back: ++at }, ''); top = at;
  }
  /* Something typed or chosen in a box that is still on the screen. Searches don't count. */
  const first = new WeakMap(), touched = new Set(), val = i => i.type === 'checkbox' || i.type === 'radio' ? String(i.checked) : i.value;
  const counts = i => i.matches?.('input:not([type=search]):not([type=file]), textarea, select') && !i.readOnly && !(i.closest('#ksheet') && !i.matches('textarea, input[type=text], input:not([type])'));
  addEventListener('focusin', e => { const i = e.target; if (counts(i) && !first.has(i)) first.set(i, val(i)); }, true);
  addEventListener('input', e => { if (counts(e.target)) touched.add(e.target); }, true);
  const dirty = d => { for (const i of touched) if (!i.isConnected) touched.delete(i); return [...touched].some(i => d.contains(i) && (i.type === 'radio' || val(i) !== first.get(i))); };
  function ask(leave) {
    if (!box) {
      box = document.createElement('dialog'); box.id = 'leave'; box.setAttribute('aria-labelledby', 'leaveT');
      box.innerHTML = '<h2 id="leaveT" tabindex="-1">Leave without saving?</h2><p>What you entered here hasn’t been saved.</p><button type="button" class="main">Keep going</button><button type="button" class="stop">Leave without saving</button>'; document.body.append(box);
    }
    const [stay, go] = box.querySelectorAll('button'); stay.onclick = () => box.close(); go.onclick = () => { box.close(); leave(); };
    if (!box.open) box.showModal(); box.querySelector('h2').focus();
  }
  // On Android, Back closes the top pop-up by itself and sends this first. On a computer, Esc does.
  addEventListener('cancel', e => { const d = e.target; if (d instanceof HTMLDialogElement && d !== box && !d.matches('.working') && dirty(d)) { e.preventDefault(); ask(() => { if (d.open) d.close(); }); } }, true);
  function pressed(was) {
    clearTimeout(timer); const d = [...document.querySelectorAll('dialog[open]')].pop();
    if (Working.on) return need(was);
    if (d) { if (d === box || d.matches('.working') || !dirty(d)) d.matches('.working') ? Working.off() : d.close(); else ask(() => { if (d.open) d.close(); }); return need(was); }
    if (app.back()) return need(app.depth());
    // The first screen: the next press leaves, unless the person carries on
    app.say('Press back again to leave.'); hop(-at); timer = setTimeout(stay, 3000);
  }
  function stay() { clearTimeout(timer); app.say(''); need(1); }
  function start(a) {
    if (app) return; app = a; if (history.state?.back === undefined) history.replaceState({ back: 0 }, ''); at = top = here();
    addEventListener('popstate', () => {
      const was = at; at = here(); if (moving) { moving--; at = here(); if (!moving && want) { const n = want; want = 0; need(n); } return; }
      if (at > was) return hop(was - at); pressed(was);
    });
    addEventListener('pointerdown', () => { if (at < 1) stay(); }, true); need(1);
  }
  return { start, need, ask, dirty };
})();
