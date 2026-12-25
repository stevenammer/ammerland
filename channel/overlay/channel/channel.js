// My Channel: her studio. What she makes, what's on its way, what the family said. No numbers to chase.
(function () {
  const C = window.Channel, T = window.Tape, door = window.DeviceChannel, $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const button = (text, run, cls) => { const b = el('button', cls || 'btn', text); b.type = 'button'; b.onclick = run; return b; };
  const WORDS = { drawing: 'My drawing', book: 'My book', outfit: 'My outfit', note: 'My message', video: 'My episode', voice: 'My listening episode' };
  const THANKS = ['Thank you! 💖', 'I love you!', 'More soon! 🎬', 'Ha ha! 😄'];
  const film = (kind) => kind === 'video' || kind === 'voice';
  const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  let feed = C.seen(), open = null, playing = null, last = '', why = '';

  function speak(text) {
    if (!window.speechSynthesis || (window.WOW && window.WOW.muted())) return;
    speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  }
  function say(words) { $('said').textContent = words; }
  function panel(...inside) { $('panel').replaceChildren(...inside); $('panel').hidden = !inside.length; }
  // Two taps for anything that can't be undone.
  function sure(b, words, run) { b.onclick = () => { b.textContent = words; b.classList.add('danger'); b.onclick = run; }; return b; }

  function face(post, title, kind, seconds) {
    const box = el('article', 'card post'), art = el('div', 'art'), first = post && post.pages && post.pages.find((p) => p.image);
    if (first) { const i = el('img'); i.src = first.image; i.alt = ''; art.append(i); } else art.append(el('span', 'blank', { video: '🎬', voice: '🎙️', book: '📖', outfit: '👗', note: '💬' }[kind] || '🖍️'));
    if (film(kind)) { art.append(el('span', 'play', kind === 'voice' ? '🎧' : '▶')); if (seconds) art.append(el('span', 'long', T.clock(seconds))); }
    box.append(art, el('h3', '', title || WORDS[kind] || 'My post'));
    if (post && kind === 'note') box.append(el('p', 'message', post.pages[0].text));
    return box;
  }
  const mine = () => C.state().sent.map((id) => { const p = C.item(id); return p && { id, kind: p.kind, title: p.title, hearts: [], seconds: p.seconds }; }).filter(Boolean);
  // What she said that hasn't reached the family yet is shown in its place, marked.
  function comments() {
    const list = (feed && C.state().paired ? feed.comments : []).slice(), have = new Set(list.map((c) => c.id));
    for (const id of C.state().replies) {
      if (have.has(id)) continue;
      const c = C.reply(id); if (!c) continue;
      const above = list.find((x) => x.id === c.parent);
      list.push({ id, post: above ? above.post : c.post || null, parent: above ? above.parent || above.id : null, from: '', star: true, text: c.text, hearts: [], going: true });
    }
    return list;
  }

  // ---------- what the family said ----------
  function comment(c) {
    const box = el('div', 'fan' + (c.star ? ' me' : '') + (c.parent ? ' under' : ''));
    const words = el('span'); words.append(el('b', '', c.star ? 'You' : c.from), document.createTextNode(c.text));
    if (c.hearts.length) words.append(el('small', '', '💖 ' + C.names(c.hearts)));
    if (c.going) words.append(el('small', '', '📮 On its way'));
    const row = el('div', 'acts');
    const hear = button('🔊', () => speak((c.star ? 'You' : c.from) + ' said: ' + c.text), 'round'); hear.setAttribute('aria-label', 'Read it to me'); row.append(hear);
    if (!c.star) {
      const love = button(c.loved ? '💖' : '🤍', async () => { love.disabled = true; const r = await C.ask('heart', c.id, !c.loved); if (!r.ok) say("That didn't go through. Try again in a bit."); refresh(); }, 'round');
      love.setAttribute('aria-label', c.loved ? 'You love this' : 'Love this'); love.setAttribute('aria-pressed', !!c.loved); row.append(love);
      const back = button('↩️', () => answer(box, { parent: c.id }, c.from), 'round'); back.setAttribute('aria-label', 'Answer ' + c.from); row.append(back);
    } else {
      const bin = sure(button('🗑️', null, 'round'), 'Sure?', () => {
        door.takeBack('comment', c.id); if (feed) feed.comments = feed.comments.filter((x) => x.id !== c.id && x.parent !== c.id);
        draw(true); C.ask('send').then(refresh);
      });
      bin.setAttribute('aria-label', 'Delete what I said'); row.append(bin);
    }
    box.append(words, row);
    return box;
  }
  const writing = (where) => !!(where && where.querySelector('.answer'));
  function answer(after, where, name) {
    const old = document.querySelector('.answer'); if (old) old.remove();
    const box = el('div', 'answer'), field = el('textarea'), told = el('p', 'told'), quick = el('div', 'quick'); field.maxLength = 200; field.rows = 2;
    field.setAttribute('aria-label', name ? 'Answer ' + name : 'Say something'); field.placeholder = name ? 'Answer ' + name + '…' : 'Say something…';
    const send = (text) => { const how = C.say(where, text); if (how !== 'ok') { told.textContent = how === 'off' ? 'A grown-up needs to connect your channel first.' : C.SAID[how]; return; } box.remove(); draw(true); setTimeout(refresh, 1200); };
    quick.append(...THANKS.map((t) => button(t, () => send(t), 'chip')));
    box.append(quick, field, told, button('Send', () => send(field.value)), button('Not now', () => { box.remove(); draw(true); }, 'btn plain'));
    after.after(box); box.scrollIntoView({ block: 'nearest' });
  }
  function thread(list) {
    const out = [];
    for (const c of list.filter((x) => !x.parent)) out.push(comment(c), ...list.filter((x) => x.parent === c.id).map(comment));
    return out;
  }

  // ---------- one post, up close ----------
  async function look(p) {
    shut();
    open = p.id;
    const post = C.item(p.id), box = $('show'), stage = el('div', 'stage'), away = 'This one is on your family page. The tablet no longer keeps a copy.';
    $('watch').hidden = false; document.body.classList.add('still');
    box.replaceChildren(stage, el('h2', '', p.title || WORDS[p.kind]), el('div', 'talk'));
    talk(p.id);
    if (post && film(p.kind)) {
      stage.append(el('p', '', 'Getting it ready…'));
      const bytes = await T.open(p.id).catch(() => null);
      if (open !== p.id) return;
      stage.replaceChildren();
      if (!bytes || !bytes.length) { stage.append(el('p', '', away)); return; }
      const pic = post.pages[0].image;
      if (p.kind === 'voice') { const i = el('img'); i.src = pic; i.alt = ''; stage.append(i); }
      playing = T.player(bytes, p.kind, pic); stage.append(playing);
      if (window.WOW && window.WOW.muted()) stage.append(el('p', '', '🔇 Sound is off. Turn it on from the home screen.'));
    } else if (post) for (const x of post.pages) { if (x.image) { const i = el('img'); i.src = x.image; i.alt = ''; stage.append(i); } if (x.text) stage.append(el('p', 'message', x.text)); }
    else stage.append(el('p', '', away));
  }
  function talk(id) {
    const box = document.querySelector('#show .talk');
    if (!box || writing(box)) return;
    const p = feed && feed.posts.find((x) => x.id === id), row = el('div', 'row');
    row.append(button('💬 Say something', () => answer(row, { post: id }, ''), 'btn plain'), sure(button('🗑️ Delete', null, 'btn plain'), 'Delete it for everyone?', () => {
      if (!door.takeBack('post', id)) return;
      if (feed) feed.posts = feed.posts.filter((x) => x.id !== id);
      shut(); say('Deleted. It comes off the family page too.'); draw(true); C.ask('send').then(refresh);
    }));
    box.replaceChildren(...(p && p.hearts.length ? [el('p', 'love', '💖 Loved by ' + C.names(p.hearts))] : []), ...thread(comments().filter((c) => c.post === id)), row);
  }
  function shut() {
    open = null; if (playing) { playing.done(); playing = null; }
    $('watch').hidden = true; $('show').replaceChildren(); document.body.classList.remove('still');
    if (window.speechSynthesis) speechSynthesis.cancel();
  }
  $('shut').onclick = shut;
  $('watch').onclick = (e) => { if (e.target === $('watch')) shut(); };
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) shut(); });
  addEventListener('pagehide', shut);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refresh(); });

  // ---------- the page ----------
  function draw(force) {
    const now = C.state(), as = JSON.stringify([now, feed, why]);
    if (as === last && !force) return;
    last = as;
    const line = !now.paired ? 'Record and make things now. They stay in your drafts until a grown-up connects your family.' : now.paused ? 'A grown-up paused sharing. Your posts wait here and go out later.' : why;
    $('off').hidden = !line; $('off').textContent = line;
    $('name').textContent = (feed && feed.title) || 'My Channel'; $('rename').hidden = !now.paired;
    $('fans').textContent = feed && feed.people.length ? '👀 ' + C.names(feed.people) : '';

    $('drafts').replaceChildren(...now.drafts.map((id) => {
      const p = C.item(id), box = face(p, p && p.title, p && p.kind, p && p.seconds), row = el('div', 'row');
      if (now.why[id]) box.append(el('p', 'told', C.why(now.why[id])));
      if (p && film(p.kind)) { const a = el('a', 'btn', '✂️ Finish it'); a.href = 'record.html?draft=' + id; row.append(a); }
      else if (p) row.append(button('📺 Post it', () => preview(id, p)));
      const bin = sure(button('🗑️', null, 'btn plain'), 'Throw away?', () => { door.drop(id); draw(true); }); bin.setAttribute('aria-label', 'Throw this draft away');
      row.append(bin); box.append(row);
      return box;
    }));
    $('draftBox').hidden = !now.drafts.length;

    $('going').replaceChildren(...now.outbox.map((id) => {
      const p = C.item(id), box = face(p, p && p.title, p && p.kind, p && p.seconds);
      box.append(el('p', '', '📮 Safe on this tablet until it gets there.'), button('Never mind', () => { door.takeBack('post', id); draw(true); C.ask('send'); }, 'btn plain'));
      return box;
    }));
    $('goingBox').hidden = !now.outbox.length;

    const posts = now.paired && feed ? feed.posts : mine(), all = comments();
    $('posts').replaceChildren(...posts.map((p) => {
      const box = face(C.item(p.id), p.title, p.kind, p.seconds), said = all.filter((c) => c.post === p.id && !c.star);
      if (p.hearts.length) box.append(el('p', 'love', '💖 ' + C.names(p.hearts)));
      if (said.length) box.append(el('p', 'peek', '💬 ' + said[said.length - 1].from + ': ' + said[said.length - 1].text));
      const go = button('', () => look(p), 'cover'); go.setAttribute('aria-label', 'Open ' + (p.title || WORDS[p.kind] || 'my post')); box.append(go);
      return box;
    }));
    $('none').hidden = posts.length > 0;
    const wall = all.filter((c) => c.post === null);
    if (!writing($('wall'))) $('wall').replaceChildren(...thread(wall));
    $('wallBox').hidden = !wall.length;
    if (open) talk(open);
    news(posts, all);
  }
  // What's new since she last looked, by name. Never how many.
  function news(posts, all) {
    if (!feed) return;
    const old = read('channel.seen') || { hearts: [], comments: [] }, fresh = [];
    const hearts = [...posts.flatMap((p) => p.hearts.map((h) => [p.id + h, h + ' loved ' + (p.title || (WORDS[p.kind] || 'My post').replace('My', 'your')) + '!', p])),
      ...all.filter((c) => c.star).flatMap((c) => c.hearts.map((h) => [c.id + h, h + ' loved what you said!', posts.find((p) => p.id === c.post)]))];
    for (const [k, words, p] of hearts) if (!old.hearts.includes(k)) fresh.push(['💖 ' + words, p]);
    const said = all.filter((c) => !c.star);
    for (const c of said) if (!old.comments.includes(c.id)) fresh.push(['💬 ' + c.from + ': ' + c.text, posts.find((p) => p.id === c.post)]);
    if (!fresh.length) return;
    try { localStorage.setItem('channel.seen', JSON.stringify({ hearts: hearts.map((h) => h[0]), comments: said.map((c) => c.id) })); } catch (e) { return; }
    $('news').prepend(...fresh.slice(-6).reverse().map(([words, p]) => button(words, () => (p ? look(p) : $('wallBox').scrollIntoView()), 'new')));
    while ($('news').children.length > 6) $('news').lastChild.remove();
    $('newsBox').hidden = false;
    if (window.WOW) window.WOW.celebrate('Your fans said hi!');
  }

  // ---------- making a post ----------
  function finish(how) { say(C.SAID[how]); panel(); draw(true); setTimeout(refresh, 1200); }
  // The last look before it goes: the picture, its name, and who will see it.
  function preview(id, p) {
    const title = el('input'), lab = el('label', '', 'What is it called?'), told = el('p', 'told'), art = p.pages.find((x) => x.image), row = el('div', 'row');
    title.maxLength = 60; title.value = p.title || ''; title.autocomplete = 'off'; lab.append(title);
    title.oninput = () => door.redraft(id, C.pack(p.kind, title.value, p.pages));
    row.append(button('📺 Post it', () => { const how = C.post(id, p.kind, title.value, p.pages); if (how === 'link') told.textContent = C.SAID.link; else finish(how); }), button('Not now', () => { panel(); draw(true); }, 'btn plain'));
    const show = art ? el('img', 'big') : el('p', 'message', (p.pages[0] || {}).text); if (art) { show.src = art.image; show.alt = ''; }
    panel(show, ...(p.kind === 'note' ? [] : [lab]), el('p', 'who', '👀 ' + C.who()), told, row);
    $('panel').scrollIntoView({ block: 'center' });
  }
  $('write').onclick = () => {
    const box = el('textarea'), told = el('p', 'told'), row = el('div', 'row'); box.maxLength = 300; box.rows = 3; box.setAttribute('aria-label', 'My message');
    row.append(button('📺 Post it', () => { const words = box.value.trim(), how = words ? C.share('note', '', [{ text: words }]) : 'empty'; if (how === 'link' || how === 'empty') told.textContent = C.SAID[how]; else finish(how); }), button('Not now', () => panel(), 'btn plain'));
    panel(box, el('p', 'who', '👀 ' + C.who()), told, row);
    box.focus();
  };
  $('pickBook').onclick = () => {
    const books = window.BookStore.list(localStorage).books, list = el('div', 'choose');
    if (!books.length) { const a = el('a', 'btn', '✏️ Make a book first'); a.href = '/book-maker/index.html'; panel(a); return; }
    list.append(...books.map((b) => button('📖 ' + (b.title || 'No name yet'), async (event) => {
      event.currentTarget.disabled = true; say('Packing your book…');
      const pages = await C.book(b, localStorage).catch(() => null), id = pages && C.draft('book', b.title, pages);
      say(id ? '' : pages ? C.SAID.full : C.SAID.big);
      if (id) { draw(true); preview(id, { kind: 'book', title: b.title, pages }); }
    })), button('Not now', () => panel(), 'btn plain'));
    panel(list);
  };
  $('rename').onclick = () => {
    const box = el('input'), lab = el('label', '', 'What is your channel called?'), row = el('div', 'row'), told = el('p', 'told'); box.maxLength = 30; box.value = (feed && feed.title) || ''; lab.append(box);
    row.append(button('Save', async () => { const r = await C.ask('title', box.value.trim()); if (r.ok) { panel(); refresh(); } else told.textContent = r.out.error === 'link' ? C.SAID.link : 'That needs wifi. Try again in a bit.'; }), button('Not now', () => panel(), 'btn plain'));
    panel(lab, told, row); box.focus();
  };

  let busy = false;
  async function refresh() {
    const now = C.state();
    if (busy || !now.paired) { draw(); return; }
    busy = true;
    if (now.outbox.length || now.replies.length) C.ask('send');
    const r = await C.ask('feed');
    busy = false;
    if (r.ok && Array.isArray(r.out.posts) && Array.isArray(r.out.comments)) {
      feed = r.out; why = '';
      const sent = C.state().sent; for (const id of feed.gone || []) if (sent.includes(id)) door.forget(id);
      if (open && !feed.posts.some((p) => p.id === open)) { shut(); say('A grown-up took that one down.'); }
    } else {
      why = r.status === 401 ? 'A grown-up needs to connect your channel again. Your posts are safe here.' : r.status === 423 ? 'A grown-up paused sharing. Your posts wait here and go out later.' : "Your channel can't be reached right now. Your things are safe here.";
      if (r.status === 401 || r.status === 423) { feed = null; if (open) shut(); $('news').replaceChildren(); $('newsBox').hidden = true; }
    }
    draw();
  }
  draw();
  refresh();
  setInterval(() => { if (document.visibilityState === 'visible') refresh(); }, 10000);
})();
