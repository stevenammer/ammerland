// Runs the real Dress Up screen over the app's private save files, then "kills" it by starting again from the files alone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { boot } from './parent-harness.mjs';

const src = (f) => readFileSync(new URL('../overlay/dress-to-impress/' + f, import.meta.url), 'utf8');
const body = src('index.html').match(/<body>[\s\S]*<\/body>/)[0].replace(/<script[\s\S]*?<\/script>/g, '');
function open(files, store = {}) {
  const device = { put: (k, v) => (files.set(k, v), true), get: (k) => files.get(k) ?? null, remove: (k) => (files.delete(k), true), keys: () => JSON.stringify([...files.keys()]) };
  const env = boot({ page: '/dress-to-impress/index.html', html: body, device, store: { 'parent.pin': 'h', 'parent.settings': '{"minutes":0}', ...store }, before: (w) => { w.matchMedia = () => ({ matches: true }); Object.defineProperty(w.document, 'hidden', { get: () => false }); } });
  for (const f of ['logic.js', 'looks3d.js', 'show.js', 'saves.js', 'sounds.js', 'voice.js']) env.window.eval(src(f));
  // The 3D picture is left out: everything here must hold without it.
  env.window.eval(src('game.js').replace("import('./stage.js')", 'Promise.resolve()'));
  const $ = (q) => env.doc.querySelector(q);
  return { ...env, $, tap: (q) => { assert.ok($(q), q); $(q).click(); }, saved: () => JSON.parse(files.get('dress.now')).look, worn: () => [...env.doc.querySelectorAll('#wearing img')].map((i) => i.getAttribute('src').split('/').pop().replace('.png', '')) };
}

test('every kind of change is on disk before the tap is over, and comes back after a kill', () => {
  const files = new Map(), steps = [
    ['a piece', (g) => { g.tap('#tabs [data-category=top]'); g.tap('[data-item=top_sunflower_dress]'); }, (l) => l.items.top === 'top_sunflower_dress'],
    ['a jacket over it', (g) => { g.tap('#tabs [data-category=top]'); g.tap('[data-item=top_denim_jacket]'); }, (l) => l.items.over === 'top_denim_jacket' && l.items.top === 'top_sunflower_dress'],
    ['a color', (g) => { g.tap('#swatches [data-color="#4dabf7"]'); }, (l) => l.colors.top === '#4dabf7'],
    ['a pattern', (g) => { g.tap('#patterns [data-type="4"]'); }, (l) => l.patterns.top.type === 4],
    ['the skirt', (g) => { [...g.doc.querySelectorAll('#parts button')].find((b) => b.textContent === 'Skirt').click(); g.tap('#swatches [data-color="#e63946"]'); }, (l) => l.parts.top.skirt.color === '#e63946'],
    ['the trim', (g) => { [...g.doc.querySelectorAll('#parts button')].find((b) => b.textContent === 'Trim').click(); g.tap('#swatches [data-color="#222831"]'); }, (l) => l.parts.top.trim === '#222831'],
    ['face paint', (g) => { g.tap('#tabs [data-category=me]'); g.tap('[aria-label="Face paint 7"]'); }, (l) => l.paint.art === 7],
    ['skin', (g) => { g.tap('#tabs [data-category=me]'); g.tap('[aria-label="Skin 4"]'); }, (l) => l.me.skin === 3],
    ['socks', (g) => { g.tap('#tabs [data-category=shoes]'); g.tap('[data-item=legs_striped_socks]'); }, (l) => l.items.legs === 'legs_striped_socks'],
  ];
  let game = open(files);
  for (const [what, act, holds] of steps) {
    act(game);
    assert.ok(holds(game.saved()), `${what}: saved during the tap`);
    const before = game.saved();
    game = open(new Map(files)); // killed: no timers, no goodbye, only the files are left
    const { id, saved_at, ...now } = game.saved(), { id: _, saved_at: __, ...was } = before;
    assert.deepEqual(now, was, `${what}: the same after a kill`);
    game = open(files);
  }
});

test('undo, surprise, theme and take-off are saved too', () => {
  const files = new Map(), g = open(files), first = g.saved().items;
  g.tap('#surprise');
  assert.notDeepEqual(g.saved().items, first);
  g.tap('#undo');
  assert.deepEqual(g.saved().items, first);
  g.tap('#tabs [data-category=shoes]');
  g.tap('.wear[title=None]');
  assert.equal(g.saved().items.shoes, undefined);
  g.tap('#themeButton');
  [...g.doc.querySelectorAll('#modalBody .choices button')].find((b) => /Superhero/.test(b.textContent)).click();
  assert.equal(JSON.parse(files.get('dress.now')).theme, 'Superhero');
});

test('how to play never opens by itself, and only one small hint is shown once', async () => {
  const files = new Map(), g = open(files);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(g.$('#modal').hidden, true);
  assert.equal(files.get('dress.tutorialSeen'), '1');
  const again = open(files);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(again.$('#modal').hidden, true);
  assert.equal(again.$('#toast').hidden, true);
  again.tap('#help');
  assert.match(again.$('#modalTitle').textContent, /How to play/);
  again.tap('#modalClose');
  assert.equal(again.$('#modal').hidden, true);
});

test('the clock counts only while she is dressing, turns off with a tap, and stays off', () => {
  const files = new Map(), g = open(files);
  g.doc.body.dataset.ready = '1';
  g.pass(10);
  assert.match(g.$('#clock').textContent, /4:5\d/);
  const shown = g.$('#clock').textContent;
  g.doc.documentElement.setAttribute('data-paused', ''); g.pass(30);
  assert.equal(g.$('#clock').textContent, shown, 'waits while the screen is covered');
  g.doc.documentElement.removeAttribute('data-paused');
  g.pass(300);
  assert.equal(g.$('#modal').hidden, false, 'asks, and does not push her on stage');
  assert.equal(g.$('#show').hidden, true);
  g.tap('#modalClose');
  g.tap('#clock');
  assert.equal(files.get('dress.clock'), 'off');
  const off = open(files); off.doc.body.dataset.ready = '1'; off.pass(900);
  assert.equal(off.$('#modal').hidden, true);
});

test('a piece that is still a present cannot be worn, and says when it comes', () => {
  const files = new Map(), g = open(files);
  g.tap('#tabs [data-category=top]');
  g.tap('[data-item=top_moonlight_gown]');
  assert.notEqual(g.saved().items.top, 'top_moonlight_gown');
  assert.match(g.$('#toast').textContent, /20 more shows/);
  files.set('dress.career', '{"shows":20}');
  const later = open(files);
  later.tap('#tabs [data-category=top]'); later.tap('[data-item=top_moonlight_gown]');
  assert.equal(later.saved().items.top, 'top_moonlight_gown');
});

test('her own old designs and looks still open from the wardrobe and the lookbook', () => {
  const design = { base_item_id: 'top_red_tshirt_PLACEHOLDER', category: 'top', color: '#7c5cff', id: 'design_35949500', name: 'My Red Tshirt', pattern_color: '#ffffff', pattern_type: 3 };
  const old = { id: 'look_9', body_type: 'boy', items: { hair: 'hair_red_spiky', top: 'top_green_hoodie', accessory: 'accessory_red_cap' }, theme: 'Beach Day', saved_at: 5, colors: { top: '#e63946' }, patterns: { top: { type: 2, color: '#ffffff' } }, stars: 3 };
  const files = new Map([['dress.designs', JSON.stringify([design])], ['dress.lookbook', JSON.stringify([old])]]), g = open(files);
  g.tap('#tabs [data-category=top]'); g.tap('[data-design=design_35949500]');
  assert.deepEqual([g.saved().colors.top, g.saved().patterns.top.type], ['#7c5cff', 3]);
  g.tap('#lookbook');
  [...g.doc.querySelectorAll('#modalBody button')].find((b) => /Wear this look/.test(b.textContent)).click();
  assert.deepEqual(g.saved().items, old.items);
  assert.deepEqual(JSON.parse(files.get('dress.lookbook')), [old], 'and is not rewritten');
});

test('every piece sits on exactly one shelf', () => {
  const { DressLogic: L, DressLooks: K } = open(new Map()).window;
  for (const body of ['girl', 'boy']) for (const c of L.CATEGORIES) {
    const shelved = L.shelves(body, c, (id) => K.SPEC[id].kind), ids = shelved.flatMap((s) => s.ids);
    assert.equal([...ids].sort().join(), [...L.ITEMS[body][c], ...(c === 'shoes' ? L.LEGS : [])].sort().join());
    assert.ok(!shelved.some((s) => s.name === 'More'), c);
  }
});
