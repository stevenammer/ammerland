// Her room is home: the doors, the names, the present, the lists, and the lock over all of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { boot, parentPage } from './parent-harness.mjs';
const require = createRequire(import.meta.url), src = (p) => readFileSync(new URL('../overlay/' + p, import.meta.url), 'utf8');
const DOORS = require('../overlay/ammerland/doors.js'), names = require('../overlay/shared/names.js'), N = require('../overlay/ammerland/notes.js'), T = require('../overlay/ammerland/things.js');
const ROOM = 'kid.myroom.v1', SEEN = { [ROOM]: '{"seen":1}' };
const memory = (all = {}) => ({ getItem: (k) => (k in all ? all[k] : null), setItem(k, v) { all[k] = String(v); }, removeItem(k) { delete all[k]; }, all, get length() { return Object.keys(all).length; }, key: (i) => Object.keys(all)[i] });

// The real page and scripts in a fake browser. going: where a door sent her.
function room({ store = SEEN, wide = false, before, ...rest } = {}) {
  const html = src('index.html').match(/<body>[\s\S]*<\/body>/)[0].replace(/<script[\s\S]*?<\/script>/g, '');
  const env = boot({ page: '/index.html', html, store, ...rest, before(w) {
    w.innerWidth = wide ? 1280 : 800; w.innerHeight = wide ? 800 : 1280;
    w.matchMedia = () => ({ matches: false, addEventListener() {} });
    w.HTMLCanvasElement.prototype.getContext = () => null;
    w.HTMLElement.prototype.scrollIntoView = () => {};
    if (before) before(w);
  } }), w = env.window;
  env.later = []; w.setTimeout = (fn, ms = 0) => env.later.push({ fn, at: env.mono + ms }); w.clearTimeout = (id) => { if (env.later[id - 1]) env.later[id - 1].off = true; };
  env.wait = (ms) => { env.skip(ms / 1000); for (let i = 0; i < env.later.length; i++) { const t = env.later[i]; if (!t.off && t.at <= env.mono) { t.off = true; t.fn(); } } };
  env.said = [];
  const quiet = () => {};
  w.WOW = { bits: quiet, celebrate: (t) => env.said.push(t), muted: () => w.localStorage.getItem('wow.muted') === '1', setMuted: (v) => w.localStorage.setItem('wow.muted', v ? '1' : '0'), sound: { open: quiet, tap: quiet, win: quiet },
    card(app) { const d = env.doc.createElement('div'); d.className = 'wow-card'; d.dataset.app = app; d.innerHTML = '<span></span><b></b>'; return d; } };
  for (const f of ['shared/names.js', 'shared/art.js', 'shared/home.js', 'book-maker/store.js', 'ammerland/map.js', 'ammerland/doors.js', 'ammerland/notes.js', 'ammerland/things.js', 'ammerland/room.js', 'ammerland/panels.js', 'ammerland/opening.js']) w.eval(src(f));
  env.ready();
  env.$ = (s) => env.doc.querySelector(s);
  env.tap = (s) => { const b = typeof s === 'string' ? env.$(s) : s; assert.ok(b, `${s} is on screen`); b.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true })); };
  env.card = () => env.$('.wow-card');
  env.lists = () => JSON.parse(env.get(N.KEY));
  return env;
}

// ---------- doors ----------
test('every door leads to a page that is really in the app, and has a picture and a name', () => {
  for (const d of DOORS.filter((x) => !x.when)) {
    assert.ok(existsSync('www/' + d.href.replace(/[?#].*/, '').slice(1)), d.href);
    assert.ok(names('')[d.name], d.name);
    const app = d.pic || d.app;
    assert.ok(d.app === 'channel' || d.cut ? d.app === 'channel' || existsSync(`overlay/ammerland/pics/tall-${d.cut}.webp`) : ['jpg', 'svg'].some((x) => existsSync(`overlay/shared/pics/tile-${app}.${x}`)), app);
  }
  assert.equal(new Set(DOORS.map((d) => d.name)).size, DOORS.length);
});
test('nothing that was on the old home screen has been lost', () => {
  const before = ['reading', 'typing', 'how-spell', 'hide3d', 'blocks', 'dress-to-impress', 'fidget-trade', 'coloring', 'slime-maker', 'book-maker', 'journal', 'chores', 'schedule', 'room', 'talk-practice', 'nova', 'decorate'];
  assert.deepEqual(before.filter((app) => !DOORS.some((d) => d.app === app)), []);
  const env = room(); env.tap('#t-toybox');
  assert.deepEqual([...env.doc.querySelectorAll('.door')].map((b) => b.dataset.name), DOORS.filter((d) => !d.when).map((d) => d.name));
  assert.ok(env.$('.grown[href="/parent/index.html"]'));
});
for (const wide of [false, true]) test(`everything in the ${wide ? 'wide' : 'tall'} room does something, and every picture is there`, () => {
  const ids = [...room({ wide }).doc.querySelectorAll('.thing:not(.through)')].map((b) => b.id);
  for (const d of DOORS) if (d.thing && !d.when) assert.ok(ids.includes('t-' + d.thing), d.thing);
  for (const id of ids) {
    const env = room({ wide }), before = env.doc.body.innerHTML;
    env.tap('#' + id);
    assert.ok(env.card() || !env.$('#panel').hidden || !env.$('#say').hidden, `${id} answers`);
    assert.notEqual(env.doc.body.innerHTML, before);
  }
  const env = room({ wide });
  for (const img of env.doc.querySelectorAll('#room img')) { const f = img.getAttribute('src'); if (f.startsWith('/ammerland/')) assert.ok(existsSync('overlay' + f), f); }
});
test('the TV opens My Channel; with Movie Night built in and something to watch, it asks which', () => {
  const env = room(); assert.equal(env.$('#t-tv').tag.textContent, 'My Channel'); env.tap('#t-tv'); assert.equal(env.card().dataset.app, 'channel');
  const more = (ready) => room({ before(w) { let d; Object.defineProperty(w, 'DOORS', { get: () => d, set(v) { d = [...v, { app: 'films', name: 'films', thing: 'tv', when: () => ready, href: '/films/index.html' }]; } }); } });
  const on = more(true); on.window.ART.films = ['Movie Night', '#000', '#000', '<svg></svg>']; on.tap('#t-tv');
  assert.deepEqual([...on.doc.querySelectorAll('.door')].map((b) => b.dataset.name), ['channel', 'films']);
  const none = more(false); none.tap('#t-toybox'); assert.equal(none.$('.door[data-name=films]'), null);
});
test('rapid taps open one door, once', () => {
  const env = room();
  for (let i = 0; i < 6; i++) { env.tap('#t-blocks'); env.tap('#t-easel'); }
  assert.equal(env.doc.querySelectorAll('.wow-card').length, 1);
  assert.equal(env.card().dataset.app, 'blocks');
  assert.deepEqual(JSON.parse(env.get('wow.quest')).played, ['blocks']);
});

// ---------- names ----------
test('with her name set, the room, the block world, the books and the art carry it; without it they say My', () => {
  const on = room({ store: { ...SEEN, 'kid.name': 'Robin' } });
  assert.equal(on.$('#hello').textContent, 'Robin’s Room');
  assert.equal(on.$('#t-blocks').tag.textContent, 'RobinCraft');
  assert.equal(on.$('#t-desk').tag.textContent, 'Authored by Robin');
  assert.equal(on.$('#t-easel').tag.textContent, 'Illustrated by Robin');
  assert.equal(on.window.ART.blocks[0], 'RobinCraft');
  const off = room();
  assert.deepEqual(['#hello', '#t-blocks', '#t-desk'].map((s) => (off.$(s).tag || off.$(s)).textContent), ['My Room', 'MyCraft', 'Authored by Me']);
  assert.deepEqual(['wardrobe', 'vanity', 'shelf', 'swapboard', 'slime', 'chameleon', 'letters', 'bookcase', 'clipboard', 'notebook', 'chest'].map((k) => off.$(`#t-${k}`).tag.textContent),
    ['Fashion Show', 'Glam Station', 'Fidget Collection', 'Fidget Trading', 'Slime Factory', 'Hide and Seek', 'How Do I Spell', 'My Favorite Part of the Day', 'What Was I Supposed to Be Doing?', 'Dad, Can You...', 'Treasure Chest']);
});

// ---------- the present ----------
test('the first time there is a present: three taps, her friend, then the room, and it never comes back by itself', () => {
  const env = room({ store: { 'kid.name': 'Robin' } });
  assert.match(env.$('.otitle').textContent, /^Merry Christmas, Robin!$/);
  assert.ok(env.$('#room').inert);
  for (let i = 0; i < 9; i++) env.tap('.gift'); // all in one instant: one tap
  assert.ok(!env.$('.gift').classList.contains('open'));
  env.wait(400); env.tap('.gift'); env.wait(400); env.tap('.gift');
  assert.ok(env.$('.gift').classList.contains('open'));
  env.wait(2000);
  assert.match(env.$('.otitle').textContent, /Floofers.*Ammerland/);
  assert.equal(JSON.parse(env.get(ROOM) || '{}').seen, undefined); // closed now, it would still be wrapped
  env.tap('.onext'); env.wait(1000);
  assert.equal(env.$('#opening'), null);
  assert.equal(env.$('#room').inert, false);
  assert.ok(JSON.parse(env.get(ROOM)).seen > 0);
  assert.equal(room({ store: { [ROOM]: env.get(ROOM) } }).$('#opening'), null);
});
test('Skip goes to the room, and the present can be opened again from Make it yours', () => {
  const env = room({ store: {} });
  env.tap('.oskip'); env.wait(1000);
  assert.equal(env.$('#opening'), null);
  env.tap('#style'); env.tap('.plain');
  assert.ok(env.$('#opening'));
  assert.equal(env.window.__back(), true); // Back leaves the replay
  env.wait(1000); assert.equal(env.$('#opening'), null);
});

// ---------- the lock ----------
test('hours and the time limit cover the room, an open panel and the present', () => {
  const night = { start: new Date(2026, 11, 22, 21, 30).getTime() }, limits = { 'parent.settings': '{"from":7,"to":20}' };
  const env = room({ store: { ...SEEN, ...limits }, ...night });
  env.pass(2);
  assert.ok(env.cover());
  assert.equal(env.doc.body.inert, true);
  assert.equal(env.window.__back(), false);
  // Not unwrapped yet: the present waits for morning, still wrapped.
  const gift = room({ store: { ...limits }, ...night });
  gift.pass(2);
  assert.ok(gift.cover());
  const open = room({ store: { ...SEEN, 'parent.settings': '{"minutes":1}' } });
  open.tap('#t-clipboard'); open.pass(120);
  assert.ok(open.cover());
});

// ---------- the lists ----------
test('the clipboard, the notebook and the calendar keep what she writes, at once', () => {
  const env = room(), write = (words) => { env.$('#pbody input').value = words; env.$('#pbody form').dispatchEvent(new env.window.Event('submit', { bubbles: true, cancelable: true })); };
  env.tap('#t-clipboard'); write('  Feed   the fish '); write('');
  assert.equal(env.$('.note').textContent, 'Write something first.');
  assert.deepEqual(env.lists().todo.map((e) => [e.text, e.done]), [['Feed the fish', false]]);
  env.tap('.tick'); assert.equal(env.lists().todo[0].done, true);
  env.tap('.off'); assert.equal(env.lists().todo.length, 1); // the first tap only asks
  env.tap('.off'); assert.equal(env.lists().todo.length, 0);
  assert.equal(env.window.__back(), true); assert.equal(env.$('#panel').hidden, true); assert.equal(env.window.__back(), false);
  env.tap('#t-notebook'); write('build a slime volcano'); env.tap('#pclose');
  env.tap('#t-calendar'); write('Sleepover');
  assert.equal(env.lists().days['2026-12-22'][0].text, 'Sleepover');
  assert.equal(env.lists().wishes[0].text, 'build a slime volcano');
  // killed and opened again
  const again = room({ store: { ...SEEN, [N.KEY]: env.get(N.KEY) } });
  again.tap('#t-notebook'); assert.equal(again.$('.words').textContent, 'build a slime volcano');
});
test('a full tablet says so and loses nothing', () => {
  const env = room(); env.full = true;
  env.tap('#t-clipboard'); env.$('#pbody input').value = 'Homework';
  env.$('#pbody form').dispatchEvent(new env.window.Event('submit', { bubbles: true, cancelable: true }));
  assert.match(env.$('.note').textContent, /did not save/); assert.equal(env.$('#pbody input').value, 'Homework');
});
for (const [where, id, key] of [['clipboard', '#t-clipboard', 'todo'], ['notebook', '#t-notebook', 'wishes'], ['calendar', '#t-calendar', '2026-12-22']]) test(`words left in the ${where} are still there after closing it any way, or playing a game, and are never called saved`, () => {
  const type = (env, words) => { const i = env.$('#pbody input'); i.value = words; i.dispatchEvent(new env.window.Event('input', { bubbles: true })); };
  const send = (env) => env.$('#pbody form').dispatchEvent(new env.window.Event('submit', { bubbles: true, cancelable: true }));
  const env = room(), ways = [() => env.tap('#pclose'), () => env.tap('#panel'), () => env.window.__back()];
  for (const [i, close] of ways.entries()) { env.tap(id); type(env, 'half a thought ' + i); close(); assert.equal(env.$('#panel').hidden, true); env.tap(id); assert.equal(env.$('#pbody input').value, 'half a thought ' + i); env.tap('#pclose'); }
  assert.equal(env.get(N.KEY), null); // not one of her saves until she adds it
  // Out to a game and back: a new page, the same visit.
  const typed = env.window.sessionStorage.getItem('room.typed.' + key), back = room({ session: { ['room.typed.' + key]: typed } });
  back.tap(id); assert.equal(back.$('#pbody input').value, 'half a thought 2');
  // The save fails, she closes it and looks again.
  back.full = true; send(back); assert.match(back.$('.note').textContent, /did not save/); back.tap('#pclose'); back.tap(id);
  assert.equal(back.$('#pbody input').value, 'half a thought 2'); assert.equal(back.$('.words'), null); assert.equal(back.get(N.KEY), null);
  back.full = false; send(back); assert.equal(back.$('.words').textContent, 'half a thought 2');
  back.tap('#pclose'); back.tap(id); assert.equal(back.$('#pbody input').value, ''); // added: the line is empty again
});
test('when her purse or stickers will not open the room shows no made-up number, level or prize', () => {
  const shut = (key) => (w) => { const get = w.Storage.prototype.getItem; w.Storage.prototype.getItem = function (k) { if (this === w.localStorage && k === key) throw new w.DOMException('broken', 'UnknownError'); return get.call(this, k); }; };
  const today = new Date(2026, 11, 22).toDateString(), store = { ...SEEN, 'kid.coins.v1': '{"balance":240,"earnedTotal":250}', 'wow.stickers': '["🦄"]', 'wow.quest': JSON.stringify({ day: today, played: ['a', 'b', 'c'], opened: false }) };
  const fine = room({ store }); assert.match(fine.$('#level').textContent, /^Level \d/); fine.tap('#t-chest'); assert.equal(fine.$('.bucks b').textContent, '240');
  const purse = room({ store, before: shut('kid.coins.v1') });
  assert.equal(purse.$('#level').textContent, ''); purse.tap('#t-chest');
  assert.doesNotMatch(purse.$('.bucks').textContent, /\d/); assert.match(purse.$('.bucks').textContent, /safe.*Try again/);
  const album = room({ store, before: shut('wow.stickers') }); album.tap('#t-chest');
  assert.match(album.$('.stickers').textContent, /wouldn’t open/); album.tap('.quest .go');
  assert.deepEqual(album.said, []); assert.equal(JSON.parse(album.get('wow.quest')).opened, false); // still hers to open next time
});
test('with a damaged room save the present and the room show the same friend', () => {
  for (const bad of ['{half', '[]', '{"friend":"toString"}', '{"friend":7,"names":3}', '{"friend":"kitty","names":{"kitty":"Socks"}}']) {
    const env = room({ store: { [ROOM]: bad } }), pal = env.$('.gpal').getAttribute('src').match(/(\w+)-happy/)[1];
    assert.equal(env.$('#buddy .faces').dataset.who, pal, bad); assert.equal(env.$('#friendtag').textContent, pal === 'kitty' ? 'Socks' : 'Floofers', bad);
  }
});
test('lists that will not open are put aside, not thrown away, and a page holds sixty', () => {
  const s = memory({ [N.KEY]: '{half' });
  assert.equal(N.add(s, 'todo', 'one'), 'ok'); assert.equal(s.all[N.KEY + '.broken'], '{half');
  for (let i = 1; i < N.MOST; i++) assert.equal(N.add(s, 'todo', 'x' + i), 'ok');
  assert.equal(N.add(s, 'todo', 'too many'), 'full');
});
test('the days everybody knows fall where they should', () => {
  const on = (y, m, d) => (N.holiday(new Date(y, m - 1, d)) || [])[1];
  assert.deepEqual([on(2026, 11, 26), on(2027, 5, 9), on(2027, 6, 20), on(2026, 12, 25), on(2026, 12, 26)], ['Thanksgiving', "Mother's Day", "Father's Day", 'Christmas Day', undefined]);
});

// ---------- the treasure chest ----------
test('three different activities open one sticker a day, exactly as before', () => {
  const day = new Date(2026, 11, 22).toDateString(), quest = (played) => ({ ...SEEN, 'wow.quest': JSON.stringify({ day, played, opened: false }), 'wow.stickers': '["🦄"]', 'kid.coins.v1': '{"balance":1250,"earnedTotal":50}' });
  const env = room({ store: quest(['blocks', 'reading']) });
  assert.equal(env.$('#level').textContent, 'Level 3');
  env.tap('#t-chest'); assert.equal(env.$('.quest .go').disabled, true); assert.equal(env.$('.bucks b').textContent, '1,250');
  const ready = room({ store: quest(['blocks', 'reading', 'nova']) });
  assert.ok(ready.$('#t-chest .badge')); ready.tap('#t-chest'); ready.tap('.quest .go'); ready.tap('.quest .go');
  assert.equal(JSON.parse(ready.get('wow.stickers')).length, 2);
});

// ---------- her own things ----------
test('the room shows her real squishies, look, drawing and book, and shrugs at damaged saves', () => {
  const s = memory({ fidgetTradeSave_v1: '{"owned":{"gummy-bear":2,"gone":0,"../x":1},"custom":[]}', 'dress.lookbook': '[{"items":{"top":"top_galaxy_hoodie","shoes":"shoes_star_boots"}}]', 'coloring.free.v1': '[{"shape":"star","x":300,"y":300,"r":80}]', 'coloring.gallery.v1': '{"items":[{"id":"a","at":1},{"id":"b","at":9}]}', 'coloring.pic.a.v1': 'data:image/jpeg;base64,QUFB', 'coloring.pic.b.v1': 'javascript:1', 'coloring.poster.v1': '{"img":"data:image/jpeg;base64,QkJC"}' });
  assert.deepEqual(T.squishies(s).map((x) => x.id), ['gummy-bear']);
  assert.deepEqual(T.outfit(s).map((x) => x.id), ['top_galaxy_hoodie', 'shoes_star_boots']);
  assert.equal(T.drawing(s).length, 1); assert.deepEqual(T.artwork(s), { newest: 'data:image/jpeg;base64,QUFB', hung: 'data:image/jpeg;base64,QkJC' });
  for (const bad of ['', '{', 'null', '7', '[]', '{"owned":[]}', '[null,3]']) {
    const env = room({ store: { ...SEEN, fidgetTradeSave_v1: bad || 'x', 'dress.lookbook': bad || 'x', 'coloring.free.v1': bad || 'x', 'coloring.gallery.v1': bad || 'x', 'coloring.poster.v1': bad || 'x', 'kid.coins.v1': bad || 'x', 'wow.quest': bad || 'x', 'wow.stickers': bad || 'x', [N.KEY]: bad || 'x' } });
    assert.ok(env.$('#t-shelf'), bad); env.tap('#t-chest'); assert.ok(env.$('.quest'));
  }
  assert.ok(room({ store: { [ROOM]: '{"theme":"__proto__","friend":"constructor","names":7,"seen":1}' } }).$('#buddy'));
});
test('colors, lamp, sky and a friend’s name are kept', () => {
  const env = room();
  env.tap('#t-lamp'); env.tap('#t-window'); env.tap('#style'); env.tap(env.doc.querySelectorAll('.wall')[1]); env.tap(env.doc.querySelectorAll('.pal')[1]);
  env.$('#pbody input').value = 'Zippy'; env.$('#pbody form').dispatchEvent(new env.window.Event('submit', { bubbles: true, cancelable: true }));
  const again = room({ store: { [ROOM]: env.get(ROOM) } });
  assert.equal(again.$('#buddy').getAttribute('aria-label'), 'Zippy');
  assert.match(again.$('#plate').getAttribute('src'), /room-tall-sky/);
  assert.ok(again.doc.body.classList.contains('dark')); assert.equal(again.$('#sky').dataset.sky, 'sunset');
});
test('a grown-up can wrap the present again, only with the PIN, and nothing else changes', async () => {
  const kept = JSON.stringify({ theme: 'mint', seen: 5 }), env = parentPage({ [ROOM]: kept });
  env.$('wrap').onclick(); assert.equal(env.get(ROOM), kept);
  await env.create('1234'); env.$('wrap').onclick();
  assert.deepEqual(JSON.parse(env.get(ROOM)), { theme: 'mint', seen: 0 });
  assert.ok(room({ store: { [ROOM]: env.get(ROOM) } }).$('#opening'));
});
