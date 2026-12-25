// The family's side: watch, send a heart, comment, answer. Everything is put on the page as plain text.
(function () {
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const button = (text, run, cls) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = run; return b; };
  const WORDS = { drawing: 'A drawing', book: 'A book', outfit: 'An outfit', note: 'A message', video: 'An episode', voice: 'A listening episode' };
  const WHY = { link: "Links and addresses can't be sent here.", length: 'Write something first, up to 200 letters.', wait: "That's a lot of comments. Try again later.", gone: 'That was taken down.' };
  async function ask(url, value) {
    const res = await fetch(url, value ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) } : {}).catch(() => null);
    const out = res && await res.json().catch(() => ({}));
    return { ok: !!res && res.ok, status: res ? res.status : 0, out: out || {} };
  }
  const when = (at) => new Date(at).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
  const names = (list) => (list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1]);

  // The code comes off the address bar at once, so it isn't kept in the history.
  const given = (/^#join=([A-Za-z0-9-]{8,24})$/.exec(location.hash) || [])[1];
  if (location.hash) history.replaceState(null, '', '/');
  if (given) $('code').value = given;

  const cards = new Map();
  let last = '', showing = '';
  // Everything seen so far leaves the page: pictures, words, and the film that was playing.
  function empty() {
    for (const m of document.querySelectorAll('video,audio')) { m.pause(); m.removeAttribute('src'); m.load(); }
    cards.clear(); last = ''; $('posts').replaceChildren(); wall.clear(); $('hello').textContent = ''; $('name').textContent = 'FamilyTube'; document.title = 'FamilyTube';
  }
  function gate(title, words, canJoin) {
    empty(); showing = canJoin ? 'join' : title;
    $('gateTitle').textContent = title; $('gateWords').textContent = words;
    $('join').hidden = $('codeForm').hidden = !canJoin; $('gate').hidden = false; $('inside').hidden = true;
  }
  // Pressed by a person: a mail program that opens links to check them can't use up the invite.
  async function join() {
    $('join').disabled = true;
    const r = await ask('/api/join', { code: $('code').value });
    $('join').disabled = false;
    if (r.ok) { $('code').value = ''; return load(); }
    if (r.status === 401) { $('code').value = ''; gate('That code did not work', 'It may have been used already, or be too old. Ask for a new one.', true); }
    else gate('That did not work', 'Wait a few minutes and press the button again.', true);
  }
  $('join').onclick = join;
  $('codeForm').onsubmit = (e) => { e.preventDefault(); join(); };
  $('leave').onclick = async () => { await ask('/api/leave', {}); gate('You are signed out', 'To come back you need a new invite code.', true); };

  // One place to write. The same comment keeps the same number until it is stored, so trying again never doubles it.
  function writer(label, where, small) {
    const form = el('form', small ? 'reply' : ''), lab = el('label', '', label), field = el('textarea'), said = el('p', 'said'), send = el('button', '', 'Send');
    field.id = 'w' + newId().slice(0, 10); lab.htmlFor = field.id; field.maxLength = 200; field.rows = 2; said.setAttribute('role', 'status');
    form.append(lab, field, send, said);
    let id = newId();
    form.onsubmit = async (event) => {
      event.preventDefault();
      send.disabled = true;
      const r = await ask('/api/comment', { id, text: field.value, ...where });
      send.disabled = false;
      if (r.ok) { field.value = ''; said.textContent = ''; id = newId(); form.dispatchEvent(new Event('sent')); }
      else said.textContent = WHY[r.out.error] || 'That did not send. Your words are still here, try again.';
      if (r.ok || r.status === 401 || r.status === 423) load();
    };
    return form;
  }
  function talk(label, post) {
    const box = el('div', 'talk'), list = el('div', 'notes'), open = new Map();
    let shown = '';
    box.append(list, writer(label, { post }));
    function one(c) {
      const b = el('div', 'note' + (c.star ? ' star' : '') + (c.parent ? ' under' : ''));
      b.append(el('b', '', c.mine ? 'You' : c.star ? '⭐ ' + c.from : c.from), el('p', '', c.text));
      if (c.held) {
        b.append(el('p', 'small', 'Only you can see this one. It was written before and never shown.'),
          button('Send it now', async () => { const r = await ask('/api/comment', { id: newId(), post: c.post, text: c.text }); if (r.ok) await ask('/api/uncomment', { id: c.id }); load(); }, 'quiet'),
          button('Delete', async () => { await ask('/api/uncomment', { id: c.id }); load(); }, 'quiet'));
        return b;
      }
      if (c.hearts.length) b.append(el('p', 'small', '♥ ' + names(c.hearts)));
      const row = el('div', 'row');
      if (!c.mine) {
        const h = button(c.loved ? '♥ Loved' : '♡ Love', async () => { h.disabled = true; await ask('/api/heart', { comment: c.id, on: !c.loved }); load(); }, 'quiet');
        h.setAttribute('aria-pressed', c.loved); h.setAttribute('aria-label', (c.loved ? 'Loved: ' : 'Love: ') + c.text.slice(0, 40)); row.append(h);
      }
      row.append(button('Reply', () => {
        if (open.has(c.id)) { open.get(c.id).remove(); open.delete(c.id); return; }
        const w = writer('Reply to ' + (c.mine ? 'this' : c.from), { parent: c.id }, true); open.set(c.id, w);
        w.addEventListener('sent', () => { open.delete(c.id); w.remove(); });
        b.after(w); w.querySelector('textarea').focus();
      }, 'quiet'));
      if (c.mine) row.append(button('Delete', async () => { await ask('/api/uncomment', { id: c.id }); load(); }, 'quiet'));
      b.append(row);
      return b;
    }
    return {
      box,
      clear() { shown = ''; open.clear(); list.replaceChildren(); },
      draw(comments) {
        const as = JSON.stringify(comments);
        if (as === shown) return;
        shown = as;
        // A reply being written keeps its words and its place.
        const at = document.activeElement, out = [];
        for (const c of comments.filter((x) => !x.parent)) {
          for (const x of [c, ...comments.filter((y) => y.parent === c.id)]) { out.push(one(x)); if (open.has(x.id)) out.push(open.get(x.id)); }
        }
        for (const id of [...open.keys()]) if (!comments.some((c) => c.id === id)) open.delete(id);
        list.replaceChildren(...out);
        if (at && at !== document.activeElement && list.contains(at)) at.focus();
      },
    };
  }

  function film(post) {
    const box = el('div', 'film'), src = '/api/media/' + post.media, poster = '/api/media/' + post.pages[0].image;
    const play = el(post.kind === 'voice' ? 'audio' : 'video');
    play.controls = true; play.preload = 'none'; play.setAttribute('controlslist', 'nodownload noremoteplayback'); play.disableRemotePlayback = true;
    play.playsInline = true; play.setAttribute('aria-label', post.title || WORDS[post.kind]);
    if (post.kind === 'voice') { const img = el('img'); img.src = poster; img.alt = ''; img.loading = 'lazy'; box.append(img); } else play.poster = poster;
    play.addEventListener('contextmenu', (e) => e.preventDefault());
    play.addEventListener('error', () => load());
    play.src = src;
    box.append(play);
    return box;
  }
  function pages(post) {
    const box = el('div', 'page');
    const show = (i) => {
      const p = post.pages[i]; box.replaceChildren();
      if (p.image) { const img = el('img'); img.src = '/api/media/' + p.image; img.alt = p.text ? '' : (WORDS[post.kind] || 'A picture'); img.loading = 'lazy'; box.append(img); }
      if (p.text) box.append(el('p', 'words', p.text));
      for (const c of p.choices || []) { const b = button(c.label || 'Go on', () => show(c.page - 1), 'choice'); b.disabled = !c.page; box.append(b); }
      if (post.pages.length > 1) {
        const bar = el('div', 'turn'), back = button('Back', () => show(i - 1)), next = button('Next', () => show(i + 1));
        back.disabled = i === 0; next.disabled = i === post.pages.length - 1;
        bar.append(back, el('span', '', `Page ${i + 1} of ${post.pages.length}`), next); box.append(bar);
      }
    };
    show(0);
    return box;
  }
  function card(first) {
    let post = first;
    const box = el('article', 'card'), heart = button('', async () => {
      heart.disabled = true;
      const r = await ask('/api/heart', { post: post.id, on: !post.loved });
      heart.disabled = false;
      if (r.ok) heart.classList.add('pop');
      load();
    }, 'heart'), by = el('p', 'small'), t = talk('Leave a comment', post.id);
    box.append(post.media ? film(post) : pages(post), el('h2', '', post.title || WORDS[post.kind]), el('p', 'when', `${WORDS[post.kind] || 'A post'} · ${when(post.at)}`), heart, by, t.box);
    return { box, draw(now, comments) {
      post = now;
      heart.setAttribute('aria-pressed', post.loved); heart.textContent = post.loved ? '♥ Loved' : '♡ Love it';
      by.textContent = post.hearts.length ? 'Loved by ' + names(post.hearts) : '';
      t.draw(comments);
    } };
  }
  const wall = talk('A message for the whole channel', null);
  $('wall').append(wall.box);

  let busy = false, again = false;
  async function load() {
    if (busy) { again = true; return; }
    busy = true;
    const r = await ask('/api/feed');
    busy = false;
    if (again) { again = false; return load(); }
    if (r.status === 401) { if (showing !== 'join') gate(given ? 'You are invited' : 'This is a private family page', given ? 'Press the button to come in. This device will be remembered.' : 'You need an invite code from the family to come in.', true); return; }
    if (r.status === 423) return gate('The channel is having a rest', 'A grown-up paused it. It comes back by itself.', false);
    if (!r.ok) { if ($('inside').hidden) gate("The channel can't be reached", 'It will try again by itself.', false); return; }
    const as = JSON.stringify(r.out);
    if (as === last) return;
    last = as;
    $('name').textContent = document.title = r.out.title; $('hello').textContent = `Hi, ${r.out.me}!`;
    $('gate').hidden = true; $('inside').hidden = false; showing = 'inside';
    const live = new Set(r.out.posts.map((p) => p.id));
    for (const [id, c] of cards) if (!live.has(id)) { for (const m of c.box.querySelectorAll('video,audio')) { m.pause(); m.removeAttribute('src'); m.load(); } c.box.remove(); cards.delete(id); }
    let before = null;
    // New posts go in without moving the others, so nothing stops playing.
    for (const p of [...r.out.posts].reverse()) {
      if (!cards.has(p.id)) { cards.set(p.id, card(p)); $('posts').insertBefore(cards.get(p.id).box, before || null); }
      cards.get(p.id).draw(p, r.out.comments.filter((c) => c.post === p.id));
      before = cards.get(p.id).box;
    }
    wall.draw(r.out.comments.filter((c) => c.post === null));
    $('none').hidden = r.out.posts.length > 0;
  }
  // New things arrive by themselves, and a person who was removed loses the page within seconds.
  setInterval(() => { if (document.visibilityState === 'visible') load(); }, 8000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') load(); });
  // A page brought back by the Back button is emptied first and asks again.
  addEventListener('pagehide', empty);
  addEventListener('pageshow', (e) => { if (e.persisted) { gate('One moment', '', false); load(); } });
  load();
})();
