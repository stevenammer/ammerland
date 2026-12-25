// The grown-up's part of the movie center, on the Grown-ups page behind the PIN.
// The PIN just typed is checked a second time by the app itself, and only that check opens the full list.
(function () {
  const door = window.DeviceFilms, $ = (id) => document.getElementById(id);
  if (!door) return;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const button = (text, run, cls) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = run; return b; };
  let ticket = 0; const waiting = new Map();
  window.__films = (n, status, body) => { const f = waiting.get(n); waiting.delete(n); if (f) f({ status, body }); };
  const ask = (what, a = '', b = '', yes = false) => new Promise((r) => { const n = ++ticket; waiting.set(n, r); door.ask(n, what, a, b, yes); });
  const box = el('section'); box.id = 'films'; box.hidden = true; $('limits').after(box);
  let all = null, said = '', visit = 0, typed = '', open = new Set();

  $('gate').addEventListener('submit', () => { typed = $('pin').value; }, true);
  new MutationObserver(() => {
    const inside = !$('limits').hidden;
    if (inside === !box.hidden) return;
    visit++;
    if (!inside) { door.lock(); box.hidden = true; box.replaceChildren(); all = null; said = ''; return; }
    const ok = door.unlock(typed); typed = '';
    box.hidden = false;
    if (!ok) { box.replaceChildren(el('h2', '', 'Movies'), el('p', '', 'Locked after too many wrong PINs. Wait five minutes, then open this page again.')); return; }
    refresh();
  }).observe($('limits'), { attributes: true, attributeFilter: ['hidden'] });
  addEventListener('pagehide', () => door.lock());

  // "Make it new" also returns every film kept on the tablet. What you approved stays approved.
  const wipe = window.parentWipe;
  window.parentWipe = async () => { const cleared = door.clear(), done = await wipe(); if (!box.hidden) draw(); return cleared && done; };

  const why = (r) => (r.status === -1 ? 'Type the PIN again: leave this page and come back.' : r.status === 0 ? 'The movies at home can’t be reached. Nothing has changed.' : r.status === 401 ? 'The movie server does not know this tablet. Connect it again below.' : r.status === 409 ? 'That film changed since you looked. Look again, then decide.' : 'That did not work (' + r.status + ').');
  async function act(done, ...what) {
    const mine = visit, r = await ask(...what);
    if (mine !== visit) return;
    said = r.status === 200 ? done : why(r);
    await refresh(true);
  }
  async function refresh(keep) {
    const mine = visit; if (!keep) said = '';
    if (JSON.parse(door.state()).paired) {
      await ask('refresh'); const r = await ask('all');
      if (mine !== visit) return;
      try { all = r.status === 200 ? JSON.parse(r.body).films : null; } catch (e) { all = null; }
      if (r.status !== 200 && (!said || !keep)) said = why(r);
    }
    draw();
  }
  const flag = (x) => (x.checked ? 'Checked. Source: ' + x.source : x.source ? 'NOT checked, so she won’t see it. Source: ' + x.source : 'No source, so she won’t see it.');
  const face = (id) => { const i = el('img'); i.alt = ''; i.loading = 'lazy'; i.src = '/_films/look/' + id; i.onerror = () => i.remove(); return i; };
  // Everything she would see, so nothing is approved unseen.
  function whole(f) {
    const card = el('article');
    card.append(el('h3', '', f.title), el('small', '', [f.year, f.rating && 'Rated ' + f.rating, f.minutes && f.minutes + ' min', f.size && (f.size / 1e9).toFixed(2) + ' GB'].filter(Boolean).join(', ')));
    if (f.poster) card.append(face(f.id));
    if (f.about) card.append(el('p', '', f.about));
    if (f.cast.length || f.facts.length) {
      const d = el('details'); d.open = f.state === 'ask' || open.has(f.id); d.ontoggle = () => { if (d.open) open.add(f.id); else open.delete(f.id); };
      d.append(el('summary', '', 'Who’s in it, and facts'));
      for (const c of f.cast) { const row = el('div', 'crew'), t = el('div', '', c.name + (c.as ? ' as ' + c.as : '')); t.append(el('small', '', flag(c))); if (c.picture) row.append(face(c.id)); row.append(t); d.append(row); }
      for (const x of f.facts) { const p = el('p', '', x.text); if (x.ask) p.append(el('small', '', `Quiz: ${x.ask.question} Right: ${x.ask.right}. Wrong: ${x.ask.wrong.join(', ')}.`)); p.append(el('small', '', flag(x))); d.append(p); }
      card.append(d);
    }
    if (f.state === 'ask') card.append(button('Yes, she can watch it', () => act(f.title + ' is approved. It shows up once it has been read through.', 'approve', f.id, f.print, true), 'yes'));
    if (f.state === 'yes') card.append(el('p', '', f.why || (f.ready ? 'She can watch this.' : 'Approved. Being read through now.')), button('Take it back', () => act(f.title + ' is taken back.', 'approve', f.id, '', false), 'no'));
    if (f.state === 'no') card.append(el('p', '', f.why));
    return card;
  }
  function draw() {
    const now = JSON.parse(door.state()), out = [el('h2', '', 'Movies')], status = el('p', '', said); status.setAttribute('role', 'status'); out.push(status);
    if (!now.ready) { box.replaceChildren(...out, el('p', '', 'This app was built without a movie server.')); return; }
    if (!now.open) { box.replaceChildren(...out, el('p', '', 'Time ran out. Leave this page and type the PIN again.')); return; }
    if (all) {
      const some = (s) => all.filter((f) => f.state === s), group = (title, list) => { const d = el('details'); d.open = open.has(title); d.ontoggle = (e) => { if (e.target !== d) return; if (d.open) open.add(title); else open.delete(title); }; d.append(el('summary', '', `${title} (${list.length})`), ...list.map(whole)); return d; };
      out.push(el('h3', '', some('ask').length ? 'Waiting for you' : 'No films waiting'), ...some('ask').map(whole));
      if (some('yes').length) out.push(group('She can watch', some('yes')));
      if (some('no').length) out.push(group('Can’t be shown', some('no')));
      out.push(button('Look again', () => refresh()));
    }
    if (now.paired) {
      const label = el('label', '', `Space for checked-out films (using ${(now.used / 1e9).toFixed(1)} GB, tablet has ${(now.free / 1e9).toFixed(1)} GB to spare)`), pick = el('select');
      for (const gb of [...new Set([0, 1, 2, 4, 8, 16, 32, 64, now.cap / 1e9])].sort((a, b) => a - b)) { const o = el('option', '', gb ? gb + ' GB' : 'None'); o.value = String(gb * 1e9); o.selected = gb * 1e9 === now.cap; pick.append(o); }
      pick.onchange = () => { said = door.cap(pick.value) ? 'Saved.' : 'Not saved.'; draw(); };
      label.append(pick); out.push(label);
    }
    const field = el('input'); field.maxLength = 12; field.autocapitalize = 'characters'; field.autocomplete = 'off'; field.setAttribute('aria-label', 'Movie server code');
    const link = el('details'); link.open = !now.paired;
    link.append(el('summary', '', now.paired ? 'Movie server connection' : 'Connect to the movie server'), el('p', '', 'Type the 10 letter code from the movie server.'), field, button('Connect movies', () => act('Connected.', 'join', field.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))));
    if (now.paired) link.append(button('Disconnect and return every film', () => { said = door.unpair() ? 'Disconnected.' : 'That did not work.'; all = null; draw(); }));
    out.push(link); box.replaceChildren(...out);
  }
})();
