// My Channel on this tablet: she makes a show out of her own things, picks its front picture and plays it.
// Every change is saved as she makes it. Nothing here sends anything anywhere.
(function () {
  const $ = (id) => document.getElementById(id), S = window.Shows, K = window.Craft;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const button = (text, run, cls, label) => { const b = el('button', cls || 'btn', text); b.type = 'button'; b.onclick = run; if (label) b.setAttribute('aria-label', label); return b; };
  const image = (src) => { const i = el('img'); i.src = src; i.alt = ''; return i; };
  const muted = () => !!(window.WOW && window.WOW.muted());
  const books = () => window.BookStore.list(localStorage).books;
  const packed = new Map();
  // A book is drawn when it is needed, so a show always has the newest version of it.
  function pages(id) {
    if (!packed.has(id)) { const b = books().find((x) => x.id === id); packed.set(id, b ? K.book(b, localStorage).catch(() => null) : Promise.resolve(null)); }
    return packed.get(id);
  }
  // front is 'pic:<id>' or 'book:<id>'.
  const nameOf = (scene) => (scene.pic ? 'pic:' + scene.pic : 'book:' + scene.book);
  async function face(name) {
    const [kind, id] = [name.slice(0, name.indexOf(':')), name.slice(name.indexOf(':') + 1)];
    if (kind === 'pic') return S.pic(id);
    const first = ((kind === 'book' && await pages(id)) || []).find((p) => p.image);
    return first ? first.image : '';
  }
  function art(name, icon) {
    const box = el('div', 'art'); box.append(el('span', 'blank', icon || '🎬'));
    face(name).then((src) => { if (src) box.replaceChildren(image(src)); });
    return box;
  }
  const frontOf = (s) => (s.scenes.some((x) => nameOf(x) === s.front) ? s.front : s.scenes[0] ? nameOf(s.scenes[0]) : '');

  let now = null;
  function kept(good, words) { $('kept').textContent = good ? words || '💾 Saved on this tablet. It has not been sent to anyone.' : 'That did not save. The tablet may be full. Ask a grown-up.'; $('kept').classList.toggle('bad', !good); }
  function keep() { now.at = Date.now(); kept(S.save(now)); }
  function sure(b, words, run) { b.onclick = () => { b.textContent = words; b.classList.add('danger'); b.onclick = run; }; }

  // ---------- the shelf ----------
  function shelf() {
    now = null; $('desk').hidden = true; $('shelf').hidden = false; $('name').textContent = 'My Channel';
    const list = S.shows();
    $('shows').replaceChildren(...list.map((s) => {
      const box = el('article', 'card'), go = button('', () => play(s), 'cover', 'Play ' + (s.title || 'my show')), pic = art(frontOf(s)), row = el('div', 'row');
      pic.append(el('span', 'tri', '▶')); go.append(pic); go.disabled = !s.scenes.length;
      row.append(button('✏️ Change it', () => desk(s)));
      if (window.showShare && s.scenes.length) row.append(button('📺 Post it', () => send(s)));
      box.append(go, el('h3', '', s.title || 'My show'), el('p', 'small', '💾 Saved on this tablet'), row);
      return box;
    }));
    $('none').hidden = list.length > 0;
  }
  $('fresh').onclick = () => { desk({ id: S.newId(), title: '', front: '', scenes: [], at: Date.now() }); };

  // ---------- the desk ----------
  function desk(s) {
    now = s; $('shelf').hidden = true; $('desk').hidden = false; $('name').textContent = 'Make a show'; $('title').value = s.title;
    $('bin').textContent = '🗑️ Throw away'; $('bin').classList.remove('danger');
    sure($('bin'), 'Really throw this show away?', () => { S.drop(now.id); shelf(); });
    $('kept').textContent = ''; scenes(); tray(); scrollTo(0, 0);
  }
  $('title').oninput = () => { now.title = $('title').value.trim(); keep(); };
  $('done').onclick = () => shelf();
  $('play').onclick = () => play(now);
  function move(i, by) { const [x] = now.scenes.splice(i, 1); now.scenes.splice(i + by, 0, x); keep(); scenes(); }
  function scenes() {
    const front = frontOf(now);
    $('scenes').replaceChildren(...now.scenes.map((x, i) => {
      const box = el('div', 'scene'), say = el('input'), row = el('div', 'tools'), name = nameOf(x);
      say.maxLength = 200; say.value = x.say; say.placeholder = 'Say something…'; say.setAttribute('aria-label', 'Words for scene ' + (i + 1)); say.oninput = () => { x.say = say.value; keep(); };
      const star = button(name === front ? '✔ Front picture' : '☆ Use as front', () => { now.front = name; keep(); scenes(); }, 'btn plain pickfront'); star.setAttribute('aria-pressed', name === front);
      const left = button('◀', () => move(i, -1), 'round', 'Move scene ' + (i + 1) + ' earlier'), right = button('▶', () => move(i, 1), 'round', 'Move scene ' + (i + 1) + ' later');
      left.disabled = i === 0; right.disabled = i === now.scenes.length - 1;
      row.append(left, right, button('✕', () => { now.scenes.splice(i, 1); keep(); scenes(); }, 'round', 'Take scene ' + (i + 1) + ' out'));
      box.append(art(name, x.book ? '📖' : '🖼️'), el('b', '', (i + 1) + '. ' + (x.book ? x.name || 'My book' : 'My picture')), say, star, row);
      return box;
    }));
    $('empty').hidden = now.scenes.length > 0; $('play').disabled = !now.scenes.length;
  }
  function add(scene) {
    if (now.scenes.length >= S.SCENES) { kept(true, 'That is a full show! Take a scene out to add another.'); return; }
    now.scenes.push({ ...scene, say: '' }); keep(); scenes();
  }
  function tray() {
    const things = S.pics().map((p) => {
      const box = el('div', 'thing'), go = button('', () => add({ pic: p.id }), 'cover', 'Add this ' + (p.from === 'look' ? 'look' : 'drawing')), used = S.usedBy(p.id).length > 0 || now.scenes.some((x) => x.pic === p.id);
      go.append(art('pic:' + p.id), el('b', '', p.from === 'look' ? '👗 My look' : '🖍️ My drawing')); box.append(go);
      if (!used) { const b = button('🗑️', null, 'round', 'Throw this picture away'); sure(b, 'Sure?', () => { if (!S.dropPic(p.id)) kept(true, 'That picture is in a show, so it stays.'); tray(); }); box.append(b); }
      return box;
    }).concat(books().map((b) => {
      const box = el('div', 'thing'), go = button('', () => add({ book: b.id, name: String(b.title || '').slice(0, 80) }), 'cover', 'Add the book ' + (b.title || ''));
      go.append(art('book:' + b.id, '📖'), el('b', '', '📖 ' + (b.title || 'My book'))); box.append(go); return box;
    }));
    $('tray').replaceChildren(...(things.length ? things : [el('p', 'soft', 'Nothing here yet. Draw a picture or make a look, then tap “Add to my show”. Your books show up by themselves.')]));
  }

  // ---------- turning scenes into pages ----------
  async function reel(s) {
    const out = [];
    for (const x of s.scenes) {
      if (x.pic) { const src = S.pic(x.pic); if (src) out.push({ image: src, text: x.say }); continue; }
      const made = await pages(x.book);
      if (x.say) out.push({ text: x.say, image: await face('book:' + x.book) });
      if (made) made.forEach((p) => out.push({ image: p.image || '', text: p.text || '' }));
      else if (!x.say) out.push({ image: '', text: 'The book “' + (x.name || 'My book') + '” is not on the shelf any more.' });
    }
    return out;
  }
  async function send(s) {
    const cover = await face(frontOf(s)), all = await reel(s), title = s.title || 'My show', out = [{ text: '', image: cover }, ...all].map((p) => ({ text: p.text, ...(p.image ? { image: p.image } : {}) })).filter((p) => p.text || p.image).slice(0, 60);
    window.showShare(title, out, (words) => { $('none').hidden = false; $('none').textContent = words; });
  }

  // ---------- the player ----------
  let on = null;
  const stopped = () => !!document.getElementById('parent-cover') || document.documentElement.hasAttribute('data-paused') || document.visibilityState !== 'visible';
  const quiet = () => { if (window.speechSynthesis) speechSynthesis.cancel(); };
  async function play(s) {
    const mine = on = { list: null, at: 0, left: 0, going: true, talking: null };
    $('stage').hidden = false; document.body.classList.add('still'); $('frame').replaceChildren(el('span', 'blank', '🎬')); $('words').textContent = '';
    const cover = await face(frontOf(s)), list = await reel(s);
    if (on !== mine) return;
    mine.list = [{ image: cover, text: s.title || 'My show', first: true }, ...list, { image: '', text: 'The End', last: true }];
    scene(0);
    mine.timer = setInterval(() => {
      if (on !== mine) return;
      if (stopped()) { if (mine.going) hold(false); return; }
      if (!mine.going || mine.talking) return;
      mine.left -= 200;
      if (mine.left <= 0) { if (mine.at < mine.list.length - 1) scene(mine.at + 1); else hold(false); }
    }, 200);
  }
  function scene(i) {
    const mine = on, p = mine.list[i], pic = p.image ? image(p.image) : el('span', 'blank', p.last ? '⭐' : '💬');
    mine.at = i; mine.talking = null; quiet();
    pic.classList.add('in'); $('frame').replaceChildren(pic); $('words').textContent = p.text; $('words').className = p.first || p.last || !p.image ? 'huge' : '';
    $('back').disabled = i === 0; $('next').disabled = i === mine.list.length - 1;
    mine.left = Math.max(3500, Math.min(12000, 1500 + p.text.length * 65));
    if (mine.going) talk(p);
  }
  // The tablet's own voice reads her words. The next scene waits for it, but never for ever.
  function talk(p) {
    const mine = on;
    if (!p.text || muted() || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
    const u = new SpeechSynthesisUtterance(p.text), token = mine.talking = {}; u.rate = 0.95;
    const end = () => { if (mine.talking === token) { mine.talking = null; mine.left = Math.min(mine.left, 1500); } };
    u.onend = u.onerror = end; setTimeout(end, 4000 + p.text.length * 130);
    speechSynthesis.speak(u);
  }
  function hold(going) {
    if (!on || !on.list) return;
    if (going && on.at === on.list.length - 1) { on.going = true; scene(0); } else { on.going = going; if (!going) { quiet(); on.talking = null; } else talk(on.list[on.at]); }
    $('hold').textContent = on.going ? '⏸' : '▶'; $('hold').setAttribute('aria-label', on.going ? 'Pause' : 'Play');
  }
  function shut() { if (!on) return; clearInterval(on.timer); on = null; quiet(); $('stage').hidden = true; $('frame').replaceChildren(); document.body.classList.remove('still'); $('hold').textContent = '⏸'; }
  $('hold').onclick = () => hold(!on.going);
  $('next').onclick = () => { if (on && on.list && on.at < on.list.length - 1) scene(on.at + 1); };
  $('back').onclick = () => { if (on && on.list && on.at) scene(on.at - 1); };
  $('shut').onclick = shut;
  addEventListener('keydown', (e) => { if (e.key === 'Escape') shut(); });
  addEventListener('pagehide', shut);
  document.addEventListener('visibilitychange', () => { if (on && document.visibilityState !== 'visible') hold(false); });

  shelf();
})();
