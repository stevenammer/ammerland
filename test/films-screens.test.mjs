// Her side of the movie center: the questions, the way back, taking a film away, and the time limit during a film.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { boot } from './parent-harness.mjs';
import { films } from './films-kit.mjs';

const root = fileURLToPath(new URL('..', import.meta.url)), src = (p) => readFileSync(path.join(root, 'films/overlay/films', p), 'utf8');
const L = createRequire(import.meta.url)('../films/overlay/films/logic.js');
const k = await films(), whole = JSON.stringify(k.library.forHer()); await k.stop();
const without = (title, text = whole) => { const d = JSON.parse(text); d.films = d.films.filter((f) => f.title !== title); const left = new Set(d.films.flatMap((f) => f.cast.map((c) => c.actor))); d.actors = d.actors.filter((a) => left.has(a.id)); d.rev = createHash('md5').update(title + text).digest('hex'); return JSON.stringify(d); };
const seeded = (n) => () => { n = (n * 1103515245 + 12345) % 2147483648; return n / 2147483648; };

test('every question has one right answer by the checked credits, and says how we know', () => {
  const d = L.open(whole), seen = new Set(), titled = (t) => d.films.find((f) => f.title === t), named = (n) => d.actors.find((a) => a.name === n);
  const isIn = (f, a) => f.cast.some((c) => c.actor === a.id);
  for (let s = 1; s < 40; s++) for (const q of L.all(d, null, seeded(s))) {
    seen.add(q.kind);
    assert.ok(q.source && q.choices.length >= 2 && q.choices.filter((c) => c === q.right).length === 1, q.text);
    assert.equal(new Set(q.choices.map((c) => c.label.toLowerCase())).size, q.choices.length);
    for (const c of q.choices) {
      const right = c === q.right;
      if (q.kind === 'both') assert.equal(q.films.every((id) => isIn(L.film(d, id), named(c.label))), right, q.text);
      if (q.kind === 'other') assert.equal(isIn(titled(c.label), L.actor(d, q.star)), right, q.text);
      if (q.kind === 'who') assert.equal(L.film(d, q.films[0]).cast.some((x) => x.actor === named(c.label).id && q.text.startsWith(`Who plays ${x.as} in `)), right, q.text);
    }
    assert.ok(L.stands(d, q), q.text);
  }
  assert.deepEqual([...seen].sort(), ['both', 'fact', 'other', 'role', 'who']);
});
test('someone with an unchecked credit is never offered as a wrong answer', () => {
  const d = L.open(whole), dot = d.actors.find((a) => a.name === 'Dot Marigoldby'), moon = d.films.find((f) => f.title === 'The Moon Bakery');
  assert.deepEqual(moon.unsure, [dot.id]);
  for (let s = 1; s < 60; s++) for (const q of L.all(d, null, seeded(s))) {
    if (q.kind === 'who' && q.films[0] === moon.id) assert.ok(!q.choices.some((c) => c.actor === dot.id));
    if (q.kind === 'other' && q.star === dot.id) assert.ok(!q.choices.some((c) => c.film === moon.id));
  }
});
test('nothing approved, or nonsense, makes no questions and no quiz', () => {
  for (const t of ['', '{', 'null', '{"films":[],"actors":[]}', '{"films":[{"id":1}],"actors":[{}]}', '{"films":7}']) assert.deepEqual(L.round(L.open(t), null, 5), [], t);
});
test('a fact with no source is dropped even if one arrives', () => {
  const d = JSON.parse(whole); d.films[0].facts = [{ text: 'x', source: '' }, { text: 'y' }, { text: 'z', source: 'A book' }];
  assert.deepEqual(L.open(JSON.stringify(d)).films[0].facts.map((f) => f.text), ['z']);
});
test('minutes left follow the shorter of the daily limit and closing time', () => {
  const at = new Date(2026, 11, 24, 18, 30);
  assert.equal(L.minutesLeft({ minutes: 60 }, 1800, at), 30); assert.equal(L.minutesLeft({ minutes: 600, to: 19 }, 0, at), 30);
  assert.equal(L.minutesLeft({ minutes: 0 }, 0, at), null); assert.equal(L.minutesLeft({ minutes: 10 }, 9999, at), 0);
});

// The real page scripts and the real time limit, with the app's side played by the test.
function page({ list = whole, store = {}, shelf = {}, session = {}, hash = '' } = {}) {
  const body = src('index.html').match(/<body>[\s\S]*<\/body>/)[0].replace(/<script[\s\S]*?<\/script>/g, ''), env = { list, shelf, awake: false, asked: [], rent: '' };
  const page = boot({ page: '/films/index.html' + hash, html: body, store, session, before: (w) => {
    const M = w.HTMLMediaElement.prototype;
    M.play = function () { this.on = true; this.dispatchEvent(new w.Event('play')); return Promise.resolve(); };
    M.pause = function () { if (this.on) { this.on = false; this.dispatchEvent(new w.Event('pause')); } };
    M.load = function () {};
    Object.defineProperty(M, 'paused', { get() { return !this.on; } }); Object.defineProperty(M, 'duration', { get: () => 600 });
    let now = new WeakMap(); Object.defineProperty(M, 'currentTime', { get() { return now.get(this) || 0; }, set(v) { now.set(this, v); } });
    w.matchMedia = () => ({ matches: true }); w.scrollTo = (x, y) => { w.scrollY = y; }; Object.defineProperty(w, 'scrollY', { value: 0, writable: true });
    w.WOW = { muted: () => w.localStorage.getItem('wow.muted') === '1', setMuted: (v) => w.localStorage.setItem('wow.muted', v ? '1' : '0'), bits() {}, celebrate() {} };
    w.DeviceFilms = { state: () => JSON.stringify({ ready: true, paired: true, cap: 4e9, used: 0, free: 9e9, shelf: env.shelf }), list: () => env.list, rent: () => env.rent, giveBack: (id) => { delete env.shelf[id]; return true; }, awake: (on) => { env.awake = on; }, ask: (n, what) => { env.asked.push({ n, what }); } };
  } });
  Object.assign(env, page);
  for (const f of ['logic.js', 'player.js', 'films.js']) env.window.eval(src(f));
  const main = env.doc.getElementById('main');
  env.text = () => main.textContent; env.video = () => env.doc.querySelector('video');
  env.tap = (label, where = env.doc) => { const b = [...where.querySelectorAll('button')].find((x) => (x.getAttribute('aria-label') || x.textContent).includes(label)); assert.ok(b, 'no button: ' + label); b.click(); };
  // The server's news arrives, as the app would hand it over.
  env.news = async (next) => { env.list = next; const a = env.asked.pop(); env.window.__films(a.n, 200, '{"changed":true}'); await new Promise((r) => setTimeout(r, 0)); };
  return env;
}
test('film to star to another film and back, each time on the same spot', () => {
  const e = page(), w = e.window;
  w.scrollY = 340; e.tap('The Moon Bakery'); assert.match(e.text(), /Who’s in it\?.*Juno Applewick.*as Pip/);
  w.scrollY = 120; e.tap('Juno Applewick'); assert.match(e.text(), /In 3 films here/);
  w.scrollY = 77; e.tap('Snow Day for Dragons'); assert.match(e.text(), /as Hazel/);
  e.tap('Back'); assert.match(e.text(), /In 3 films here/); assert.equal(w.scrollY, 77);
  e.tap('Back'); assert.match(e.text(), /as Grandpa Crumb/); assert.equal(w.scrollY, 120);
  e.tap('Back'); assert.match(e.text(), /Now showing/); assert.equal(w.scrollY, 340);
  // Closed part way and opened again: still on that star.
  e.tap('The Moon Bakery'); e.tap('Juno Applewick');
  const again = page({ session: { 'films.trail': w.sessionStorage.getItem('films.trail') } });
  assert.match(again.text(), /In 3 films here/); again.tap('Back'); assert.match(again.text(), /as Pip/);
});
test('nothing approved: no posters, no stars, no quiz, and no error', () => {
  const e = page({ list: '{"rev":"","films":[],"actors":[]}' });
  assert.match(e.text(), /No films yet/); assert.equal(e.doc.querySelectorAll('.quiz-door,.card,.face').length, 0);
});
test('a film taken away in the middle of a quiz ends that question at once', async () => {
  const e = page();
  e.tap('Movie Trivia');
  const film = JSON.parse(whole).films.find((f) => e.doc.querySelector('.ask h2').textContent.includes(f.title));
  if (!film) return; // a fact question that names no film; the next test covers those
  await e.news(without(film.title));
  assert.ok(!e.doc.getElementById('main').textContent.includes(film.title)); assert.match(e.doc.getElementById('say').textContent, /went away/);
});
test('the same for a fact question already answered, and for the last film there is', async () => {
  const one = JSON.parse(whole); const moon = one.films.find((f) => f.title === 'The Moon Bakery'); one.films = [moon]; one.actors = one.actors.filter((a) => moon.cast.some((c) => c.actor === a.id));
  const e = page({ list: JSON.stringify(one) });
  e.tap('Movie Trivia'); const q = e.doc.querySelector('.ask h2').textContent;
  e.doc.querySelector('.pick').click(); assert.match(e.text(), /How we know: Pretend Film Yearbook/);
  await e.news(without('The Moon Bakery', JSON.stringify(one)));
  assert.ok(!e.text().includes(q)); assert.match(e.text(), /Those questions went away/); assert.equal(e.doc.querySelectorAll('.pick').length, 0);
});
test('a film taken away while it plays stops there and then', async () => {
  const e = page(); e.tap('The Moon Bakery'); e.tap('▶ Watch'); const v = e.video();
  assert.equal(v.paused, false); assert.equal(e.awake, true); assert.match(v.src, /\/_films\/play\/[a-f0-9]{32}$/);
  await e.news(without('The Moon Bakery'));
  assert.equal(v.paused, true); assert.equal(v.getAttribute('src'), null); assert.equal(e.video(), null); assert.equal(e.awake, false); assert.match(e.text(), /Movie Trivia/);
});
test('time runs out during a film: it stops, stays stopped, lets the screen sleep, and keeps the place', () => {
  const e = page({ store: { 'parent.settings': JSON.stringify({ minutes: 1 }) } });
  e.tap('The Moon Bakery'); assert.match(e.text(), /About 1 minute left for today/);
  e.tap('▶ Watch'); const v = e.video(); v.currentTime = 42.5;
  e.pass(61);
  assert.ok(e.cover()); assert.equal(v.paused, true); assert.equal(e.awake, false);
  v.play(); assert.equal(v.paused, true, 'nothing under the cover can start it');
  const id = v.src.split('/').pop(); assert.equal(JSON.parse(e.get('films.place.v1'))[id].at, 42.5);
  assert.ok(!v.hasAttribute('controls')); assert.match(v.getAttribute('controlslist'), /nofullscreen/);
});
test('closing time during a film does the same', () => {
  const e = page({ store: { 'parent.settings': JSON.stringify({ to: 13 }) } });
  e.tap('The Moon Bakery'); e.tap('▶ Watch'); e.pass(3601); assert.ok(e.cover()); assert.equal(e.video().paused, true);
});
test('Home button: the film pauses and does not start by itself; mute covers films too', () => {
  const e = page({ store: { 'wow.muted': '1' } });
  e.tap('The Moon Bakery'); e.tap('▶ Watch'); const v = e.video(); assert.equal(v.muted, true); v.currentTime = 9;
  e.show(false); assert.equal(v.paused, true); assert.equal(e.awake, false); e.show(true); assert.equal(v.paused, true);
  e.tap('Turn sound on'); assert.equal(v.muted, false); assert.equal(e.get('wow.muted'), '0');
});
test('no wifi: only checked-out films offer to play', async () => {
  const moon = JSON.parse(whole).films.find((f) => f.title === 'The Moon Bakery'), e = page({ shelf: { [moon.id]: { have: 9, size: 9, stage: 'here' } } });
  const a = e.asked.pop(); e.window.__films(a.n, 0, ''); await new Promise((r) => setTimeout(r, 0));
  assert.match(e.text(), /only checked-out films play/);
  e.tap('Robot Picnic'); assert.ok(![...e.doc.querySelectorAll('main button')].some((b) => /Watch|Check it out/.test(b.textContent))); e.tap('Back');
  e.tap('The Moon Bakery'); e.tap('▶ Watch'); assert.ok(e.video());
});
test('a full shelf says so and checks nothing out', () => {
  const e = page(); e.rent = 'full'; e.tap('The Moon Bakery'); e.tap('Check it out'); assert.match(e.doc.getElementById('say').textContent, /shelf is full/);
});
test('names are shown as plain words, whatever is typed in the catalogue', () => {
  const d = JSON.parse(whole); d.films[0].title = '<img src=x onerror=alert(1)>'; d.films[0].facts = [{ text: '<b>hi</b>', source: '<script>1</script>' }];
  const e = page({ list: JSON.stringify(d) }); assert.equal(e.doc.querySelectorAll('main img[src=x],main script').length, 0);
  for (const f of readdirSync(path.join(root, 'films/overlay/films')).filter((x) => x.endsWith('.js'))) assert.doesNotMatch(src(f), /innerHTML|insertAdjacentHTML|fetch\(|XMLHttpRequest|WebSocket|https?:\/\/|requestFullscreen/, f);
});

function room(list, { nav = false, door = true } = {}) {
  const env = { list, asked: [] };
  Object.assign(env, boot({ page: '/index.html', html: `<body>${nav ? '<nav aria-label="Games"><a class="t" data-app="reading"></a></nav>' : '<main></main>'}</body>`, before: (w) => { if (door) w.DeviceFilms = { list: () => env.list, ask: (n, what) => env.asked.push([n, what]) }; } }));
  for (const f of ['logic.js', 'ready.js']) env.window.eval(src(f));
  return env;
}
test('the room asks one question: no approved films, no door', () => {
  const plain = JSON.parse(whole); plain.films = [{ ...plain.films[0], cast: [], facts: [] }]; plain.actors = [];
  for (const [list, watch, trivia] of [['', false, false], ['{"rev":"","films":[],"actors":[]}', false, false], ['{', false, false], [whole, true, true], [JSON.stringify(plain), true, false]]) { const w = room(list).window; assert.deepEqual([w.moviesReady(), w.moviesReady('trivia')], [watch, trivia]); }
  assert.equal(room(whole, { door: false }).window.moviesReady(), false);
  assert.equal(room('', { nav: true }).doc.querySelectorAll('[data-app=films]').length, 0);
  assert.equal(room(whole, { nav: true }).doc.querySelectorAll('[data-app=films]').length, 1);
});
test('the room hears about the first approval without Movie Night ever being opened', () => {
  const e = room(''); let told = 0; e.window.addEventListener('movies:changed', () => told++);
  const [n, what] = e.asked[0]; assert.equal(what, 'refresh');
  e.window.__films(n, 200, '{}'); assert.equal(told, 0);
  e.list = whole; e.window.__films(n, 200, '{"changed":true}'); assert.equal(told, 1); assert.equal(e.window.moviesReady(), true);
});
test('the trivia door goes straight to a question, and Back lands in the lobby', () => {
  const e = page({ hash: '#trivia' }); assert.ok(e.doc.querySelector('.pick')); e.tap('Back'); assert.match(e.text(), /Now showing/);
  assert.match(page({ hash: '#trivia', list: '' }).text(), /No films yet/);
});
test('without the flag no trace is built; with it every page is fenced and has the time limit first', () => {
  const out = mkdtempSync(path.join(os.tmpdir(), 'films-www-'));
  const build = (env) => { rmSync(out, { recursive: true, force: true }); execFileSync(process.execPath, ['scripts/build-www.mjs'], { cwd: root, env: { ...process.env, OUT: out, ...env }, stdio: 'pipe' }); return readdirSync(out, { recursive: true }).filter((f) => /\.(html|js|css|svg)$/.test(f) && !f.includes('vendor/')); };
  const words = (f) => readFileSync(path.join(out, f), 'utf8');
  try {
    for (const f of build({ FILMS: '' })) { assert.ok(!f.startsWith('films')); assert.doesNotMatch(words(f), /DeviceFilms|_films|\/films\//, f); }
    const all = build({ FILMS: '1' });
    for (const f of all) {
      if (f.endsWith('.html')) assert.match(words(f), /<head[^>]*>\n<meta http-equiv="Content-Security-Policy" content="default-src 'self'[^>]*>\n<script src="\/films\/guard\.js">/, f);
      assert.doesNotMatch(words(f), new RegExp(['hai', 'ley'].join(''), 'i'), f);
    }
    const p = words('films/index.html'); assert.ok(p.indexOf('/shared/saves.js') > 0 && p.indexOf('/shared/saves.js') < p.indexOf('/shared/parent.js') && p.indexOf('/shared/parent.js') < p.indexOf('/films/films.js'));
    assert.doesNotMatch(words('index.html'), /data-app="films"/, 'no door is written into the page');
    assert.match(words('index.html'), /films\/logic\.js"><\/script>\n<script src="\/films\/ready\.js"><\/script>\n<script src="\/shared\/home\.js/);
  } finally { rmSync(out, { recursive: true, force: true }); }
  assert.doesNotMatch(readFileSync(path.join(root, 'android/app/src/nofilms/java/org/effort/home/FilmDoor.java'), 'utf8'), /import|URL|Http/);
  assert.doesNotMatch(readFileSync(path.join(root, 'android/app/src/main/AndroidManifest.xml'), 'utf8'), /INTERNET/);
});
