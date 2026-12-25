// Her room is home. Every picture is ready-painted; this puts them in place, shows her own things in them and opens the doors.
(function () {
  const $ = (id) => document.getElementById(id), MAP = window.ROOM_MAP, HOME = window.HOME, THINGS = window.RoomThings, W = window.WOW;
  const KEY = 'kid.myroom.v1', PICS = '/ammerland/pics/';
  const el = (tag, cls, props) => Object.assign(document.createElement(tag), cls ? { className: cls } : {}, props || {});
  const name = window.appNames ? window.appNames() : {}, me = window.myName ? window.myName() : '';

  // ---------- what the room remembers ----------
  const FRIENDS = { floofers: 'Floofers', chammy: 'Chammy', kitty: 'Biscuit' };
  function load() {
    let s = null;
    try { s = localStorage.getItem(KEY); } catch (e) { s = '{"seen":1}'; } // it would not open: she has been here before
    try { s = JSON.parse(s); } catch (e) { s = null; }
    s = s && typeof s === 'object' && !Array.isArray(s) ? s : {};
    const names = s.names && typeof s.names === 'object' ? s.names : {};
    return { ...s, theme: Object.hasOwn(MAP.themes, s.theme) ? s.theme : 'rosy', lamp: s.lamp !== false, sky: ['day', 'sunset', 'night'].includes(s.sky) ? s.sky : 'auto', friend: Object.hasOwn(FRIENDS, s.friend) ? s.friend : 'floofers', names, seen: Number(s.seen) || 0 };
  }
  const state = load();
  // False when the tablet is full, so nothing on screen claims to be kept when it isn't.
  function save(change) {
    const before = { ...state };
    Object.assign(state, change);
    try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch (e) { Object.assign(state, before); return false; }
  }
  const friendName = (id = state.friend) => String(state.names[id] || FRIENDS[id]).slice(0, 16);

  // ---------- putting things in place ----------
  window.OPEN_DOORS = () => window.DOORS.filter((d) => !d.when || d.when());
  let doors = new Map(), watch = [];
  // Things that do something else than open a door. The panels add theirs.
  const acts = {}, LABEL = { calendar: name.calendar, clipboard: name.clipboard, notebook: name.notebook, toybox: name.toybox, chest: name.chest };
  const parts = {};
  let layout = null;
  // Lays a flat picture onto four corners seen at an angle.
  function pin(node, w, h, c) {
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = c;
    const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3, det = dx1 * dy2 - dx2 * dy1 || 1;
    const g = (dx3 * dy2 - dx2 * dy3) / det, k = (dx1 * dy3 - dx3 * dy1) / det;
    node.style.width = `${w}px`; node.style.height = `${h}px`;
    node.style.transform = `matrix3d(${[(x1 - x0 + g * x1) / w, (y1 - y0 + g * y1) / w, 0, g / w, (x3 - x0 + k * x3) / h, (y3 - y0 + k * y3) / h, 0, k / h, 0, 0, 1, 0, x0, y0, 0, 1].map((v) => +v.toFixed(7)).join(',')})`;
  }
  const corners = (t, key) => [0, 1, 2, 3].map((i) => t.spots[`${key}.${i}`]);
  function build() {
    const next = innerWidth > innerHeight ? 'wide' : 'tall';
    const L = MAP[next], unit = Math.min(innerWidth / L.W, innerHeight / L.H);
    const stage = $('stage');
    stage.style.width = `${L.W}px`; stage.style.height = `${L.H}px`;
    stage.style.transform = `translate(-50%,-50%) scale(${unit})`;
    // Words stay readable on a small screen: they shrink less than the room does.
    stage.style.setProperty('--word', String(Math.max(1, Math.min(1.4, 0.8 / unit))));
    const plate = $('plate');
    plate.style.width = `${L.PW * unit}px`; plate.style.height = `${L.PH * unit}px`;
    if (layout === next) return;
    layout = next;
    const open = window.OPEN_DOORS();
    doors = new Map(open.filter((d) => d.thing).map((d) => [d.thing, d]));
    watch = open.filter((d) => d.thing === 'tv');
    plate.src = `${PICS}room-${next}-${state.theme}.webp`;
    stage.replaceChildren();
    for (const k of Object.keys(parts)) delete parts[k];
    const sky = el('div', 'sky', { id: 'sky' });
    pin(sky, 200, 226, corners(L.things.window, 'glass')); stage.append(sky);
    const tags = [];
    for (const [id, t] of Object.entries(L.things)) {
      if (id === 'floofers' || id === 'lampoff') continue;
      const b = el('button', 'thing', { type: 'button', id: `t-${id}` });
      b.style.cssText = `left:${t.x}px;top:${t.y}px;width:${t.w}px;height:${t.h}px;z-index:${t.z}`;
      b.append(el('img', 'pic', { src: `${PICS}${next}-${id}.webp`, alt: '', draggable: false }));
      const door = doors.get(id), label = id === 'tv' && watch.length > 1 ? 'TV' : door ? name[door.name] : LABEL[id];
      if (id === 'curtains') { b.tabIndex = -1; b.setAttribute('aria-hidden', 'true'); b.classList.add('through'); }
      else b.setAttribute('aria-label', label || { window: 'Window', cat: 'Cat', lamp: 'Lamp', armchair: name.reading }[id] || id);
      if (label) tags.push([b, tagged(label, t), t]);
      stage.append(b);
      parts[id] = { button: b, t };
    }
    friend(L); tags.push([parts.buddy.button, Object.assign(tagged(friendName(), L.things.floofers), { id: 'friendtag' }), L.things.floofers]);
    hers(L);
    dress();
    names(tags, L);
  }
  const tagged = (text, t) => { const tag = el('span', 'tag'); tag.append(...lines(text, t.w)); return tag; };
  // A name in short lines, so its label is no wider than it needs to be.
  function lines(text, wide) {
    const words = text.split(' '), rows = Math.min(3, Math.ceil(text.length * 8.3 / (wide + 14))), long = text.length / rows, out = [];
    while (words.length) { let row = words.shift(); while (words.length && (out.length === rows - 1 || (row + ' ' + words[0]).length <= long + 3)) row += ' ' + words.shift(); out.push(row + (words.length ? ' ' : '')); }
    return out.map((t) => el('span', '', { textContent: t }));
  }
  // Every name sits on its own thing, where it hides the least of the others, and opens that thing.
  function names(tags, L) {
    const word = Number($('stage').style.getPropertyValue('--word')) || 1, put = [];
    const box = (b, t) => (b.id === 'buddy' ? { x: t.x + t.w * 0.23, y: t.y + t.h * 0.12, w: t.w * 0.54, h: t.h * 0.82 } : t);
    const all = Object.values(parts).filter((p) => !p.button.classList.contains('through')).map((p) => ({ b: p.button, ...box(p.button, p.t) }));
    const over = (p, w, h, o, gap = 0) => Math.max(0, Math.min(p.x + w / 2, o.x + o.w) - Math.max(p.x - w / 2, o.x) + gap) * Math.max(0, Math.min(p.y + h / 2, o.y + o.h) - Math.max(p.y - h / 2, o.y) + gap);
    for (const [b, tag, t] of tags.sort((x, y) => x[2].y + x[2].h - y[2].y - y[2].h)) {
      b.tag = tag; $('stage').append(tag); tag.setAttribute('aria-hidden', 'true'); tag.onclick = () => b.click();
      const w = (tag.offsetWidth || 90) * word, h = (tag.offsetHeight || 24) * word, own = box(b, t), foot = own.y + own.h - h / 2 + 4;
      let best = null;
      for (let up = 0; up <= Math.max(0, own.h - h); up += 6) for (const side of [0, -8, 8, -16, 16, -28, 28, -42, 42]) {
        const p = { x: Math.min(L.W - w / 2 - 5, Math.max(w / 2 + 5, own.x + own.w / 2 + side)), y: Math.min(L.H - h / 2 - 4, foot - up) };
        p.cost = up * 6 + Math.abs(side) * 5;
        for (const o of all) if (o.b !== b) p.cost += over(p, w, h, o);
        for (const o of put) { const hit = over(p, w, h, o, 3); if (hit) p.cost += 4000 + hit * 20; }
        if (!best || p.cost < best.cost) best = p;
      }
      put.push({ x: best.x - w / 2, y: best.y - h / 2, w, h }); tag.style.left = `${best.x}px`; tag.style.top = `${best.y}px`;
    }
  }
  function friend(L) {
    const f = L.things.floofers, b = el('button', 'thing friend', { type: 'button', id: 'buddy' });
    b.style.cssText = `left:${f.x}px;top:${f.y}px;width:${f.w}px;height:${f.h}px;z-index:${f.z}`;
    // Only the friend itself takes a tap, not the empty corners of the picture.
    b.append(el('span', 'faces'), el('span', 'body'));
    const say = el('div', 'say', { id: 'say', hidden: true }); say.setAttribute('role', 'status');
    say.style.left = `${f.x + f.w / 2}px`; say.style.top = `${f.y + 6}px`;
    $('stage').append(b, say);
    parts.buddy = { button: b, t: f };
    face('smile');
  }
  let mood = 0;
  function face(which, back) {
    const holder = document.querySelector('#buddy .faces'); if (!holder) return;
    if (holder.dataset.who !== state.friend) {
      holder.dataset.who = state.friend;
      holder.replaceChildren(...['smile', 'happy', 'wow', 'sleep'].map((m) => { const i = el('img', '', { src: `${PICS}${state.friend}-${m}.webp`, alt: '', draggable: false }); i.dataset.mood = m; return i; }));
    }
    for (const i of holder.children) i.classList.toggle('on', i.dataset.mood === which);
    $('buddy').setAttribute('aria-label', friendName());
    if ($('friendtag')) $('friendtag').textContent = friendName();
    clearTimeout(mood);
    if (back) mood = setTimeout(() => face(state.lamp ? 'smile' : 'sleep'), back);
  }
  let talk = 0;
  function say(words, stay = 4200) {
    const s = $('say'); if (!s) return;
    s.textContent = words; s.hidden = false; s.classList.remove('pop'); void s.offsetWidth; s.classList.add('pop');
    clearTimeout(talk); talk = setTimeout(() => { s.hidden = true; }, stay);
  }

  // ---------- her own things ----------
  function hers(L) {
    const stage = $('stage'), lay = (id, node) => { node.style.zIndex = String(L.things[id].z); node.classList.add('hers'); parts[id].button.after(node); return node; };
    const picture = (src) => el('img', '', { src, alt: '', draggable: false });
    // squishies on the shelf
    const shelf = L.things.shelf, toys = THINGS.squishies(localStorage), step = shelf.spots['toy.1'][0] - shelf.spots['toy.0'][0];
    toys.forEach((toy, i) => {
      const at = shelf.spots[`toy.${i}`]; if (!at) return;
      const img = lay('shelf', picture(toy.src)); img.classList.add('toy');
      Object.assign(img.style, { left: `${at[0] - step * 0.47}px`, top: `${at[1] - step * 0.9}px`, width: `${step * 0.94}px`, height: `${step * 0.94}px`, filter: toy.turn ? `hue-rotate(${toy.turn}deg)` : '' });
      img.onerror = () => img.remove();
    });
    // the last look she saved hangs in the wardrobe; until then, two things from the shop rail
    const look = THINGS.outfit(localStorage), rail = look.length ? look : [{ src: '/dress-to-impress/thumbs/top/top_starry_party_dress.png' }, { src: '/dress-to-impress/thumbs/top/top_pink_striped_tshirt.png' }];
    rail.forEach((piece, i) => { const img = lay('wardrobe', picture(piece.src)); img.style.objectFit = 'contain'; img.style.objectPosition = 'top'; pin(img, 100, 172, corners(L.things.wardrobe, `hang${i}`)); img.onerror = () => img.remove(); });
    // on the easel: the art she chose to hang, or her newest
    const free = THINGS.drawing(localStorage), art = THINGS.artwork(localStorage);
    const drawn = () => { const c = el('canvas'); c.width = c.height = 240; sketch(c.getContext && c.getContext('2d'), free, 240); return c; };
    const first = art.hung || art.newest ? picture(art.hung || art.newest) : free.length && drawn();
    if (first) { const sheet = lay('easel', el('div', 'sheet')); sheet.append(first); pin(sheet, 142, 120, corners(L.things.easel, 'canvas')); }
    // a book she made, facing out on the bookcase
    THINGS.books(localStorage, window.BookStore, 1).forEach((book) => {
      const cover = lay('bookcase', el('div', 'book')); cover.style.background = book.color;
      if (book.src) cover.append(picture(book.src));
      cover.append(el('b', '', { textContent: book.title })); pin(cover, 100, 136, corners(L.things.bookcase, 'book0'));
    });
    const now = new Date(), day = lay('calendar', el('div', 'today')), month = lay('calendar', el('div', 'month', { textContent: now.toLocaleDateString('en-US', { month: 'long' }) }));
    day.append(el('b', '', { textContent: now.getDate() })); pin(day, 98, 84, corners(L.things.calendar, 'day')); pin(month, 100, 24, corners(L.things.calendar, 'month'));
    marks();
  }
  function sketch(x, strokes, size) {
    if (!x) return;
    x.fillStyle = '#fff'; x.fillRect(0, 0, size, size); x.scale(size / 720, size / 720); x.strokeStyle = '#4a2a66'; x.lineCap = x.lineJoin = 'round';
    for (const s of strokes) {
      const turns = Math.min(24, Math.max(1, Math.floor(s.sym) || 1)), r = Math.abs(Number(s.r)) || 1; x.lineWidth = Math.max(7, (s.lw || 3) * 1.5);
      for (let k = 0; k < turns; k++) for (const flip of s.shape === 'line' && turns > 1 ? [1, -1] : [1]) {
        x.save(); x.translate(360, 360); x.rotate((2 * Math.PI * k) / turns); x.scale(1, flip); x.translate(-360, -360); x.beginPath();
        if (s.shape === 'line') (Array.isArray(s.pts) ? s.pts : []).forEach((p, i) => p && x[i ? 'lineTo' : 'moveTo'](p.x, p.y));
        else if (s.shape === 'star') { for (let i = 0; i < 10; i++) { const a = (Math.PI / 5) * i - Math.PI / 2, q = i % 2 ? r * 0.45 : r; x[i ? 'lineTo' : 'moveTo'](s.x + Math.cos(a) * q, s.y + Math.sin(a) * q); } x.closePath(); }
        else if (s.shape === 'heart') { x.moveTo(s.x, s.y + r * 0.3); x.bezierCurveTo(s.x + r, s.y - r * 0.6, s.x + r * 0.5, s.y - r, s.x, s.y - r * 0.3); x.bezierCurveTo(s.x - r * 0.5, s.y - r, s.x - r, s.y - r * 0.6, s.x, s.y + r * 0.3); }
        else if (s.shape === 'petal') x.ellipse(s.x, s.y, r * 0.5, r, 0, 0, 7);
        else x.arc(s.x, s.y, r, 0, 7);
        x.stroke(); x.restore();
      }
    }
  }
  // Little counts and glows that say something is waiting.
  function marks() {
    const N = window.RoomNotes, lists = N.read(localStorage), left = lists.todo.filter((e) => !e.done).length;
    const badge = (id, text) => { const b = parts[id] && parts[id].button; if (!b) return; let s = b.querySelector('.badge'); if (!text) { if (s) s.remove(); return; } if (!s) { s = el('span', 'badge'); b.append(s); } s.textContent = text; };
    badge('clipboard', left ? String(left) : ''); badge('calendar', (lists.days[N.dayKey(new Date())] || []).some((e) => !e.done) ? '!' : '');
    badge('chest', HOME.ready() ? '!' : '');
    if (parts.chest) parts.chest.button.classList.toggle('glow', HOME.ready());
    const at = HOME.level(); $('level').textContent = at ? `Level ${at.level}` : ''; $('bar').parentElement.style.visibility = at ? '' : 'hidden'; $('bar').style.width = `${at ? Math.max(6, at.part * 100) : 0}%`;
  }

  // ---------- light ----------
  const skyNow = () => { if (state.sky !== 'auto') return state.sky; const h = new Date().getHours(); return h >= 19 || h < 6 ? 'night' : h >= 17 || h < 7 ? 'sunset' : 'day'; };
  function dress() {
    $('sky').dataset.sky = skyNow();
    parts.lamp.button.querySelector('.pic').src = `${PICS}${layout}-${state.lamp ? 'lamp' : 'lampoff'}.webp`;
    document.body.classList.toggle('dark', !state.lamp);
    face(state.lamp ? 'smile' : 'sleep');
  }

  // ---------- opening a door ----------
  let going = false;
  function go(door, x, y) {
    if (going) return; // rapid taps open one door
    going = true;
    if (!door.idle) HOME.played(door.app);
    try { sessionStorage.setItem('kid.from', door.name); } catch (e) {}
    const leave = () => { location.href = door.href; }, art = window.ART[door.app] ? door.app : door.pic;
    W.sound.open();
    // The heavy one: give the room's memory back before it loads. Coming back paints the room again.
    if (door.app === 'dress-to-impress') { const cover = W.card(art, true); cover.classList.add('still'); cover.children[1].textContent = name[door.name]; document.body.replaceChildren(cover); setTimeout(leave, 30); return; }
    const card = W.card(art, false); card.children[1].textContent = name[door.name];
    if (card.animate) card.animate([{ clipPath: `circle(0 at ${x}px ${y}px)` }, { clipPath: `circle(150% at ${x}px ${y}px)` }], { duration: 300, easing: 'ease-out' });
    document.body.append(card);
    setTimeout(leave, 300);
  }
  const middle = (node) => { const r = node.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  function bounce(b) { b.classList.remove('boing'); void b.offsetWidth; b.classList.add('boing'); }

  Object.assign(acts, {
    window() { const order = ['day', 'sunset', 'night'], next = order[(order.indexOf(skyNow()) + 1) % 3]; save({ sky: next }); $('sky').dataset.sky = skyNow(); W.sound.tap(); say({ day: 'Good morning, sunshine!', sunset: 'Look at those colors!', night: 'Make a wish on a star.' }[next]); },
    cat(b) { W.bits(...middle(b), 14, 70, 40); say(['Purrrrrr.', 'Mrrow? Oh. It’s you. Purrrr.', 'The cat has decided you are very comfortable.'][Math.floor(Math.random() * 3)]); },
    lamp() { save({ lamp: !state.lamp }); dress(); say(state.lamp ? 'Bright and cozy!' : 'Shh. Sleepy time.'); },
    armchair(b) { go(doors.get('bookcase'), ...middle(b)); },
  });
  const HELLO = ['I saved you the cozy spot.', 'Tap anything. Everything does something!', 'Your room is my favorite room.', 'I counted my rainbow. Still six colors.', 'Want to trade a squishy? I want to watch.', 'I practiced my sparkle all morning.', 'What should we do first?'];
  let line = Math.floor(Math.random() * HELLO.length), pokes = 0, last = -1e9;
  acts.buddy = (b) => {
    const now = performance.now(); pokes = now - last < 1600 ? pokes + 1 : 1; last = now;
    if (!state.lamp) { face('wow', 900); say('Oh! I was only resting my eyes.'); return; }
    face(pokes % 2 ? 'happy' : 'wow', 2600);
    line = (line + 1) % HELLO.length; say(pokes === 3 ? 'That tickles!' : HELLO[line]);
    W.bits(...middle(b), 18, 120, 80);
  };
  $('stage').addEventListener('click', (event) => {
    const b = event.target.closest('.thing'); if (!b || going) return;
    const id = b.id === 'buddy' ? 'buddy' : b.id.slice(2);
    bounce(b);
    if (acts[id]) acts[id](b);
    else if (id === 'tv' && watch.length > 1) window.RoomPanels.doors('What’s on?', watch);
    else if (doors.has(id)) go(doors.get(id), event.clientX || middle(b)[0], event.clientY || middle(b)[1]);
  });

  // ---------- the sign at the top ----------
  $('hello').textContent = name.home || 'My Room';
  const mute = $('mute'), label = () => { const off = W.muted(); mute.textContent = off ? '🔇' : '🔊'; mute.setAttribute('aria-label', off ? 'Turn sounds on' : 'Turn sounds off'); };
  label();
  mute.addEventListener('click', () => { W.setMuted(!W.muted()); label(); W.sound.tap(); if (W.muted() && window.speechSynthesis) speechSynthesis.cancel(); });

  let resized = 0;
  addEventListener('resize', () => { cancelAnimationFrame(resized); resized = requestAnimationFrame(() => { if (!going) build(); }); });
  addEventListener('movies:changed', () => { if (!going) { layout = null; build(); } });
  addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });
  build();
  // A new day while the room is on screen.
  setInterval(() => { if (document.visibilityState === 'visible' && !going) { marks(); if (state.sky === 'auto') $('sky').dataset.sky = skyNow(); } }, 60000);

  // Back from an activity: a word about it.
  let from = ''; try { from = sessionStorage.getItem('kid.from') || ''; sessionStorage.removeItem('kid.from'); } catch (e) {}
  if (HOME.ready()) setTimeout(() => say('Psst! There’s a sticker in the Treasure Chest!'), 900);
  else if (from) setTimeout(() => say('You’re back! What’s next?'), 700);

  // In the app, the opening picture stays up until the room has been painted.
  const splash = window.DeviceSplash;
  if (splash) {
    let told = false;
    const ready = () => { if (!told) { told = true; splash.ready(); } }, painted = () => requestAnimationFrame(() => requestAnimationFrame(ready));
    const pics = [$('plate'), ...document.querySelectorAll('#stage img')].map((i) => (i.complete ? null : new Promise((r) => { i.addEventListener('load', r); i.addEventListener('error', r); })));
    Promise.all([...pics, document.fonts && document.fonts.load('700 20px Fredoka')]).then(painted, painted);
    setTimeout(ready, 4000);
  }

  window.ROOM = { state, save, acts, el, name, me, say, face, marks, go, FRIENDS, friendName, PICS, MAP, repaint() { layout = null; build(); } };
})();
