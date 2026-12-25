// A save that will not open, in the real games, in a real browser. Not part of the ordinary run:
//   npm run build && node test/saves-browser.mjs [saves.js to try] [part/of]
// For each save: its read fails once (her things must be there), then every time (its bytes must not change, whatever is tapped).
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const root = process.env.WWW || fileURLToPath(new URL('../www/', import.meta.url)), [swap, part = '1/1'] = process.argv.slice(2), [mine, of] = part.split('/').map(Number);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json' };
const server = http.createServer(async (q, r) => { const at = decodeURIComponent(q.url.split('?')[0]); try { const b = await readFile(swap && swap !== '-' && at === '/shared/saves.js' ? swap : path.join(root, path.normalize(at))); r.writeHead(200, { 'content-type': TYPES[path.extname(at)] || 'application/octet-stream' }); r.end(b); } catch (e) { r.writeHead(404); r.end(); } }).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const base = `http://127.0.0.1:${server.address().port}`, today = new Date().toDateString();
// page, key, what is in it, and a word of hers that must still be there
const ISLAND = JSON.parse(await readFile(new URL('./fixtures/island-v1.json', import.meta.url), 'utf8'));
const CASES = [
  ['fidget-trade', 'fidgetTradeSave_v1', { owned: { 'berry-foam': 3, 'boba-squish': 2 }, custom: [] }, 'boba-squish'],
  ['slime-maker', 'kids_slime_maker_v1', [{ id: 's1', name: 'Glimmer Goo', color: '#ff5fa8' }], 'Glimmer Goo'],
  ['slime-maker', 'fidgetTradeSave_v1', { owned: { 'berry-foam': 3, 'boba-squish': 2 }, custom: [] }, 'boba-squish'],
  ['hide3d', 'hide3d.v1', { v: 1, stars: { playroom: 3 }, found: 41 }, null],
  ['dress-to-impress', 'dress.lookbook', [{ id: 'k1', name: 'Moon Look', items: { top: 'top_galaxy_hoodie' }, date: '2026-12-01' }], 'Moon Look'],
// These two are what the game itself writes. An outfit in any other shape is not hers to find, failed read or not.
  // see: one small change, or a look at the screen, that shows the game really has her save after a failed read.
  ['dress-to-impress', 'dress.now', { look: { id: 'look_1', body_type: 'girl', items: { top: 'top_pink_striped_tshirt', bottom: 'bottom_pink_tutu' }, theme: 'Unicorn Party', colors: {}, patterns: {}, stars: 3 }, theme: 'Unicorn Party' }, 'top_pink_striped_tshirt', {}, () => { document.querySelector('#tabs [data-category=shoes]').click(); document.querySelectorAll('#grid .cell button')[3].click(); const now = JSON.parse(window.__raw()['dress.now']); return now.look.items.shoes && now.look.items.top === 'top_pink_striped_tshirt' && now.look.items.bottom === 'bottom_pink_tutu' && now.theme === 'Unicorn Party'; }],
  ['dress-to-impress', 'dress.career', { shows: 7, fans: 321, firsts: 2, ribbons: {}, last: [] }, '321', {}, () => /321 fans/.test(document.getElementById('fans').textContent)],
  ['dress-to-impress', 'dress.designs', [{ id: 'd1', name: 'Star Top', category: 'top', base_item_id: 'top_pink_striped_tshirt', color: '#ff00aa', pattern_type: 0 }], 'Star Top', {}, () => { document.querySelector('#tabs [data-category=top]').click(); return !!document.querySelector('[data-design=d1]'); }],
  ['coloring', 'coloring.gallery.v1', { v: 1, imported: 1, current: 'hers', items: [{ id: 'hers', page: null, at: 5 }] }, 'hers'],
  ['coloring', 'coloring.work.hers.v1', { v: 1, page: null, from: 0, ops: [{ b: 'pen', c: '#ff0000', w: 9, p: [100, 100, 300, 300] }] }, '#ff0000'],
  ['nova', 'kid.nova.v1', { v: 1, certName: 'Robin', stickers: ['a'] }, null],
  ['journal', 'kid.journal.entries.v1', [{ id: 'j1', date: '2026-12-01', text: 'My secret page' }], 'My secret page'],
  ['book-maker', 'kid.books.v2.mine', { v: 2, id: 'mine', title: 'The Brave Sock', done: false, backdrop: '#fff3d6', made: '2026-12-01', updated: '2026-12-01', pages: [{ id: 'p1', text: 'Once' }] }, 'The Brave Sock'],
  ['hide3d', 'hide3d.mine.v1', { look: { c1: '#ff5fa8', c2: '#33ccee', pat: 'stripes' }, gear: {}, paint: '' }, '#ff5fa8'],
  ['hide3d', 'hide3d.album.v1', [{ img: 'data:image/png;base64,iVBORw0KGgo=', room: 'playroom', blend: 80 }], 'iVBORw0KGgo'],
  ['chores', 'kid.tasks.v1', [{ id: 't1', text: 'Water the cactus', icon: '🌵' }], 'cactus'],
  ['chores', 'kid.state.v1', { day: '2026-12-01', done: [], streak: 4, lastComplete: '2026-12-01' }, 'streak'],
  ['room', 'kid.room.v1', { days: { '2026-12-01': { steps: ['trash'], done: false, seconds: 9 } }, stickers: [{ icon: '🦄', day: '2026-12-01' }], streak: 1, lastDone: '2026-12-01' }, '🦄'],
  ['decorate', 'room.decor.v1', null], ['schedule', null], ['reading', null],
  // An island from the first version, made and saved by the ADVANCED-2 build itself.
  ['blocks', 'blocks.v1.meadow', ISLAND, null, { 'blocks.v1': '{"v":1,"scene":"meadow","goals":[],"block":7}' }],
  // The same island damaged, and the copy it would be rescued from is the one that will not open.
  ['blocks', 'blocks.v1.meadow.bak', ISLAND, null, { 'blocks.v1': '{"v":1,"scene":"meadow","goals":[],"block":7}', 'blocks.v1.meadow': '{"v":1,"cut' }],
  ['', 'kid.myroom.v1', { seen: 5, theme: 'mint', names: { floofers: 'Zippy' } }, 'Zippy'],
  ['', 'kid.mylists.v1', { todo: [{ id: 'a', text: 'Feed the fish' }], wishes: [], days: {} }, 'Feed the fish'],
  ['', 'wow.stickers', ['🦄', '🐙'], '🐙'],
  // 240, and the welcome gift of 30 that every purse gets once.
  ['reading', 'kid.coins.v1', { balance: 240, earnedTotal: 250, day: today, log: [] }, '"earnedTotal":250', {}, () => window.KidCoins.known() && window.KidCoins.balance() === 270],
  ['blocks', 'BLOCKS'],
];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const out = [];
// One visit: seeded saves, a read that fails, a look, and a flurry of taps with whatever covers the page taken away.
async function visit(app, seed, key, mode, taps = 14, see = null) {
  const c = await browser.newContext({ viewport: { width: 800, height: 1280 }, hasTouch: true }), p = await c.newPage(); p.setDefaultTimeout(9000);
  p.on('dialog', (d) => d.accept('hello').catch(() => {}));
  await p.route('**/seed', (r) => r.fulfill({ contentType: 'text/html', body: 'x' })); await p.goto(base + '/seed');
  await p.evaluate((s) => { for (const [k, v] of Object.entries({ 'parent.pin': 'h', 'wow.muted': '1', 'kid.myroom.v1': '{"seen":1}', ...s })) localStorage.setItem(k, v); }, seed);
  await p.addInitScript(([k, how]) => {
    const get = Storage.prototype.getItem, L = localStorage; let left = how === 'once' ? 1 : how === 'always' ? Infinity : 0;
    window.__raw = () => { const o = {}; for (let i = 0; i < L.length; i++) o[L.key(i)] = get.call(L, L.key(i)); return o; };
    Storage.prototype.getItem = function (key) { if (this === L && key === k && left-- > 0) throw new DOMException('broken for the test', 'UnknownError'); return get.call(this, key); };
  }, [key, mode]);
  const at = `${base}/${app ? app + '/' : ''}index.html`;
  await p.goto(at); await p.waitForTimeout(app === 'dress-to-impress' ? 3500 : 1800);
  const told = await p.evaluate(() => (document.getElementById('save-stuck') ? 'dialog' : document.getElementById('save-warning') ? 'note' : 'nothing'));
  if (mode === 'always' && key === 'kid.journal.entries.v1') await p.screenshot({ path: process.env.SHOT || '/dev/null', type: 'png' }).catch(() => {});
  await p.evaluate(() => document.getElementById('save-stuck')?.remove());
  const seen = see ? await p.evaluate(see).catch((e) => String(e)) : null;
  let n = 7; const random = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < taps && p.url() === at; i++) {
    await p.evaluate((r) => { const all = [...document.querySelectorAll('button,[role=button],input[type=text],textarea')].filter((b) => b.offsetWidth && !b.disabled && !/home|back/i.test(b.id + (b.getAttribute('aria-label') || ''))); const b = all[Math.floor(r * all.length)]; if (!b) return; if (/INPUT|TEXTAREA/.test(b.tagName)) { b.value = 'words'; b.dispatchEvent(new Event('input', { bubbles: true })); b.dispatchEvent(new Event('change', { bubbles: true })); } else b.click(); }, random()).catch(() => {});
    if (i % 3 === 0) await p.touchscreen.tap(120 + random() * 560, 300 + random() * 600).catch(() => {});
    await p.waitForTimeout(110);
  }
  // A tap may have opened another page: let it start (saves.js is the first script on every page).
  await p.waitForFunction(() => document.readyState === 'complete', null, { timeout: 8000 }).catch(() => {});
  // Whatever the taps didn't reach: a plain save by the game, any time during this visit.
  if (mode === 'always') await p.evaluate((k) => { try { localStorage.setItem(k, '[]'); } catch (e) { /* refused */ } try { localStorage.removeItem(k); } catch (e) { /* refused */ } }, key).catch(() => {});
  const raw = await p.evaluate(() => window.__raw()).catch(() => null); await c.close();
  return { told, raw, seen };
}
try {
  for (const [i, [app, key, value, word, extra = {}, see = null]] of CASES.entries()) {
    if (process.env.ONLY ? `${app}:${key || ''}` !== process.env.ONLY : i % of !== mine - 1) continue;
    let list = [[key, value && JSON.stringify(value), word]], seed = extra;
    if (!value) { // let the page make its own saves first
      const made = (await visit(app, {}, 'none', 'never', 26)).raw || {};
      list = Object.entries(made).filter(([k]) => !/^(parent\.|wow\.muted|kid\.myroom)/.test(k)).map(([k, v]) => [k, v, null]); seed = made;
    }
    for (const [k, text, hers] of list) {
      const all = { ...seed, [k]: text };
      const once = await visit(app, all, k, 'once', see ? 0 : 14, see), always = await visit(app, all, k, 'always');
      const kept = !!once.raw && once.raw[k] != null && (hers == null || once.raw[k].includes(hers)) && once.told !== 'dialog' && (!see || once.seen === true), same = !!always.raw && always.raw[k] === text;
      if (see && once.seen !== true) console.log('     seen:', once.seen, once.raw && once.raw[k]);
      out.push([kept, same]); console.log(`${kept && same ? 'ok  ' : 'FAIL'} ${app || 'her room'} ${k}  once: ${kept ? 'her things are there' : 'LOST'}  always: ${same ? 'untouched' : 'WRITTEN OVER'}, told by ${always.told}`);
    }
  }
} finally { await browser.close(); server.close(); }
const bad = out.filter(([a, b]) => !(a && b)).length;
console.log(`${out.length} saves, ${bad} failed`); process.exitCode = bad ? 1 : 0;
