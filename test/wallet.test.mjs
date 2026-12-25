// One wallet: what she had comes across once, every game pays in, nothing is farmed and nothing is lost.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const NOON = new Date(2026, 11, 24, 12).getTime(), DAY = 86400000;
function tablet(saves = {}, page = '/index.html') {
  const files = new Map(Object.entries(saves).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
  const env = { files, now: NOON, full: false };
  env.storage = {
    getItem: (k) => (files.has(k) ? files.get(k) : null),
    setItem: (k, v) => { if (env.full) throw new Error('full'); files.set(k, String(v)); },
  };
  env.open = (scripts = ['overlay/shared/coins.js']) => {
    class Clock extends Date { constructor(...a) { super(...(a.length ? a : [env.now])); } static now() { return env.now; } }
    const w = { localStorage: env.storage, document: {}, location: { pathname: page }, addEventListener() {}, setTimeout() {}, Date: Clock, Math, JSON, Object, Number, String, Array };
    w.window = w; w.globalThis = w;
    vm.createContext(w);
    for (const s of scripts) vm.runInContext(read(s), w);
    return w;
  };
  env.save = (k, v) => files.set(k, JSON.stringify(v));
  env.wallet = () => JSON.parse(files.get('kid.coins.v1'));
  return env;
}
const plain = (v) => JSON.parse(JSON.stringify(v));

test('every spark, point and star is one coin, moved once, and the old saves are not touched', () => {
  const was = {
    fidgetTradeSave_v1: { sparks: 412, owned: { a: 1 }, lastTick: NOON - 3 * 60000 }, 'kid.reading.state.v1': { points: 9, readIds: ['x'] },
    'hide3d.v1': { hide: { a: 3, b: 2 }, seek: { a: 1 }, two: { a: 2 } }, 'kid.coins.v1': { v: 1, balance: 40, earnedTotal: 55, spentTotal: 15, ledger: [] },
  };
  const env = tablet(was), before = new Map(env.files);
  assert.equal(env.open().KidCoins.balance(), 40 + 412 + 3 + 9 + 8);
  for (const [k, v] of before) if (k !== 'kid.coins.v1') assert.equal(env.files.get(k), v);
  assert.equal(env.wallet().earnedTotal, 55, 'moving in is not earning');
  const again = env.open().KidCoins;
  assert.equal(again.balance(), 472);
  assert.deepEqual(plain(again.news()), [{ id: 'sparks', word: 'spark', coins: 415 }, { id: 'points', word: 'reading point', coins: 9 }, { id: 'stars', word: 'hiding star', coins: 8 }]);
  assert.deepEqual(plain(again.news()), []);
  // The squishy game still has its old number in its save; it is not paid again whatever it says.
  env.save('fidgetTradeSave_v1', { sparks: 9999 });
  assert.equal(env.open().KidCoins.balance(), 472);
});
test('a brand new player gets the same thirty to start with, once', () => {
  const env = tablet();
  assert.equal(env.open().KidCoins.balance(), 30);
  assert.equal(env.open().KidCoins.balance(), 30);
});
test('games are paid from what they save: once for each new best, never for making and binning', () => {
  const env = tablet({ kids_slime_maker_v1: [1, 2] });
  const start = env.open().KidCoins.balance();
  assert.equal(start, 36);
  env.save('kids_slime_maker_v1', [1]); env.open();
  env.save('kids_slime_maker_v1', [1, 2]); env.open();
  assert.equal(env.wallet().balance, 36);
  env.save('kids_slime_maker_v1', [1, 2, 3]); env.open();
  assert.equal(env.wallet().balance, 39);
  env.save('blocks.v1', { goals: ['a', 'b'] }); env.open();
  assert.equal(env.wallet().balance, 45);
});
test('spending reading points on a family reward costs no coins, and later points still pay', () => {
  const env = tablet({ 'kid.reading.state.v1': { points: 25 } });
  assert.equal(env.open().KidCoins.balance(), 55);
  env.save('kid.reading.state.v1', { points: 5 }); env.open();
  assert.equal(env.wallet().balance, 55);
  env.save('kid.reading.state.v1', { points: 8 }); env.open();
  assert.equal(env.wallet().balance, 58);
});
test('past the daily limit it waits for tomorrow instead of vanishing', () => {
  const env = tablet({ 'kid.spell.words.v1': [1] });
  const C = env.open().KidCoins, start = C.balance();
  assert.equal(C.earn(50, 'x', 'x').granted, 50);
  env.save('kid.spell.words.v1', Array(26).fill(1)); env.open();
  assert.equal(env.wallet().balance, start + 60);
  env.open();
  assert.equal(env.wallet().balance, start + 60);
  env.now += DAY; env.open();
  assert.equal(env.wallet().balance, start + 75);
});
test('a job done after the day is full is paid the next day, once, even if the app is killed', () => {
  const env = tablet(), C = env.open().KidCoins;
  C.earn(52, 'x', 'x', { key: 'x' });
  const chore = C.earn(10, 'chore', 'chores', { key: 'chore:3' });
  assert.deepEqual([chore.granted, chore.waiting, chore.capped], [8, 2, true]);
  const late = C.earn(6, 'journal', 'journal', { key: 'journal' });
  assert.deepEqual([late.granted, late.waiting], [0, 6]);
  assert.equal(C.earn(6, 'journal', 'journal', { key: 'journal' }).repeat, true, 'once a day still means once');
  assert.equal(C.waiting(), 8);
  // Nothing more is run on this page: the app is gone. Opening it again today pays nothing yet.
  env.open(); env.open();
  assert.equal(env.wallet().balance, 90);
  env.now += DAY;
  assert.equal(env.open().KidCoins.balance(), 98);
  const again = env.open().KidCoins;
  again.settle();
  assert.equal(again.balance(), 98);
  assert.equal(again.waiting(), 0);
  assert.equal(again.todayEarned(), 8);
  assert.ok(plain(again.news()).some((n) => n.id === 'later' && n.coins === 8));
  env.now += DAY; env.open();
  assert.equal(env.wallet().balance, 98);
});
test('moving the clock back gives no new day, and tomorrow still comes', () => {
  const env = tablet(), C = env.open().KidCoins;
  C.earn(60, 'x', 'x', { key: 'x' }); C.earn(5, 'chore', 'chores', { key: 'chore' });
  env.now -= 3 * DAY;
  const back = env.open().KidCoins;
  assert.equal(back.balance(), 90);
  assert.equal(back.earn(5, 'chore', 'chores', { key: 'chore' }).repeat, true);
  assert.equal(back.earn(5, 'other', 'chores', { key: 'other' }).granted, 0);
  assert.equal(back.canSell(60), true);
  env.now += DAY; env.open(); env.open();
  assert.equal(env.wallet().balance, 100);
});
test('what waits is never more than two days, and is not kept when it could not be saved', () => {
  const env = tablet(), C = env.open().KidCoins;
  C.earn(60, 'x', 'x');
  for (let i = 0; i < 40; i++) C.earn(10, 'book', 'story', { key: 'book:' + i });
  assert.equal(C.waiting(), 120);
  env.full = true;
  const lost = C.earn(5, 'y', 'y', { key: 'y' });
  assert.deepEqual([lost.waiting, lost.error], [0, true]);
  env.full = false;
  for (const more of [60, 60, 0]) { const had = env.wallet().balance; env.now += DAY; env.open(); assert.equal(env.wallet().balance, had + more); }
});
test('one thing cannot be earned over and over, and selling has a limit of its own', () => {
  const env = tablet(), C = env.open().KidCoins;
  for (let i = 0; i < 9; i++) C.earn(2, 'pop', 'squishies', { key: 'pop', max: 5 });
  assert.equal(C.todayEarned(), 10);
  let sold = 0;
  for (let i = 0; i < 20; i++) sold += C.sell(25, 'toy').granted || 0;
  assert.equal(sold, 50);
  assert.equal(C.canSell(25), false);
  assert.equal(C.canSell(10), true);
  assert.equal(C.todayEarned(), 10);
  env.now += DAY;
  assert.equal(C.canSell(60), true);
});
test('a wallet from before still opens with its history and sale receipts', () => {
  const old = { v: 1, balance: 12, earnedTotal: 20, spentTotal: 8, saleReceipts: ['receipt-1'], ledger: [{ t: 1, amt: 20, type: 'earn' }, { t: 2, amt: -8, type: 'spend', id: 's1' }], day: { d: '2026-12-24', earned: 20, keys: { a: 1 } } };
  const env = tablet({ 'kid.coins.v1': old }), C = env.open().KidCoins;
  assert.equal(C.balance(), 42);
  assert.equal(C.ledger().length, 3);
  assert.equal(C.claimSale({ id: 'receipt-1', amount: 5 }).repeat, true);
  assert.equal(C.earn(1, 'a', 'a', { key: 'a' }).repeat, true);
  assert.equal(C.earn(45, 'b', 'b').granted, 40);
});
test('a damaged wallet is kept aside and what the games remember comes back', () => {
  const env = tablet({ 'kid.coins.v1': '{"bal', 'kid.reading.state.v1': { points: 9 } });
  assert.equal(env.open().KidCoins.balance(), 39);
  assert.equal(env.files.get('kid.coins.v1.corrupt'), '{"bal');
});
test('when nothing can be saved, nothing is paid or taken', () => {
  const env = tablet(), C = env.open().KidCoins;
  env.full = true;
  assert.equal(C.spend(10, 'x').ok, false);
  assert.equal(C.sell(10, 'x').ok, false);
  assert.ok(C.earn(10, 'x', 'x').error);
  env.full = false;
  assert.equal(C.balance(), 30);
});

test('moving in twice is impossible: many screens, a day later, a restored old wallet, or a kill before the save', () => {
  const was = { fidgetTradeSave_v1: { sparks: 100, lastTick: NOON }, 'kid.reading.state.v1': { points: 9 }, 'hide3d.v1': { hide: { a: 3 } }, 'kid.coins.v1': { balance: 40 } };
  const env = tablet(was);
  env.full = true; env.open(); // the tablet was full, or was switched off before anything was written
  assert.equal(env.wallet().balance, 40);
  env.full = false;
  for (let i = 0; i < 5; i++) { const w = env.open(); w.KidCoins.settle(); w.KidCoins.settle(); }
  env.now += 3 * DAY; env.open();
  assert.equal(env.wallet().balance, 152);
  assert.equal(env.wallet().ledger.filter((e) => e.type === 'moved').length, 3);
  // All her saves put back from a backup made after the move: still once.
  const after = tablet(Object.fromEntries(env.files)); after.open(); after.open();
  assert.equal(after.wallet().balance, 152);
  // And from one made before it: the old wallet and old numbers come back together and move once.
  const before = tablet(was); before.open(); before.open();
  assert.equal(before.wallet().balance, 152);
});
test('moving in is told once, not cheered as a win', () => {
  const env = tablet({ fidgetTradeSave_v1: { sparks: 5 } }), told = [];
  const w = env.open(); w.CustomEvent = class { constructor(n, o) { this.detail = o.detail; } }; w.dispatchEvent = (e) => told.push(e.detail.type);
  env.files.delete('kid.coins.v1'); w.KidCoins.settle();
  assert.deepEqual(told, ['moved']);
  env.save('kids_slime_maker_v1', [1]); w.KidCoins.settle();
  env.save('kids_slime_maker_v1', [1, 2]); w.KidCoins.settle();
  assert.deepEqual(told, ['moved', 'moved', 'earn']);
});
test('the money is called Ammer Bucks', () => {
  const C = tablet().open().KidCoins;
  assert.equal(C.label(1), '1 Ammer Buck');
  assert.equal(C.label(30), '30 Ammer Bucks');
  for (const f of ['rewards', 'dress-sparkle', 'wow', 'shop-logic', 'shop-catalog', 'unlocks', 'jokes']) assert.doesNotThrow(() => new vm.Script(read(`${shared}/shared/${f}.js`)), f);
  assert.match(read(`${shared}/shared/rewards.js`), /info\.waiting \+ " more tomorrow!/);
  assert.doesNotMatch(read(`${shared}/chores/index.html`), /day streak/);
  for (const f of ['rewards', 'dress-sparkle']) assert.doesNotMatch(read(`${shared}/shared/${f}.js`), /" coins?\b|\bcoins (for|to)\b| coins[.!"]|the shop\b/i, f);
});

const shared = process.env.OUT || 'www';
// ---------- the shop, with the real catalogue ----------
const SHOP = ['overlay/shared/coins.js', `${shared}/shared/unlocks.js`, `${shared}/shared/shop-catalog.js`, `${shared}/shared/shop-logic.js`];
test('buying takes the price once, and giving it back within a minute is exact', () => {
  const env = tablet({ 'kid.coins.v1': { balance: 100 }, fidgetTradeSave_v1: { sparks: 0, owned: { a: 2 } } }), w = env.open(SHOP), item = w.KidShopCatalog.SPARKLES[0];
  const got = w.KidShopLogic.buy('sparkle', item.id);
  assert.equal(got.ok, true);
  assert.equal(w.KidCoins.balance(), 100 - item.cost);
  assert.equal(w.KidShopLogic.buy('sparkle', item.id).reason, 'owned');
  assert.equal(w.KidShopLogic.undo(got.purchase).ok, true);
  assert.equal(w.KidCoins.balance(), 100);
  assert.equal(w.KidUnlocks.has(item.id), false);
  const box = w.KidShopLogic.buy('box', 'box.mystery', () => 0.1).purchase;
  const toys = () => JSON.parse(env.files.get('fidgetTradeSave_v1'));
  assert.equal(toys().custom.length, 1);
  assert.equal(toys().owned.a, 2);
  env.now += 61000;
  assert.equal(w.KidShopLogic.undo(box).reason, 'too_late');
  assert.equal(toys().custom.length, 1);
});
test('no box can be opened and sold at a profit', () => {
  const env = tablet(), K = env.open(SHOP).KidShopCatalog, SELL = { common: 4, rare: 10, epic: 25, legendary: 60 };
  for (const box of K.BOXES) {
    const total = Object.values(box.odds).reduce((a, b) => a + b, 0);
    assert.ok(Object.entries(box.odds).reduce((n, [r, p]) => n + SELL[r] * p / total, 0) < box.cost, box.id);
  }
});
test('every shop squishy and box has its picture, and nothing asks for money', () => {
  const K = tablet().open(SHOP).KidShopCatalog;
  for (const s of K.SQUISHIES) assert.ok(readFileSync(new URL(`../overlay/shop/pics/sq-${s.id}.webp`, import.meta.url)).length > 500, s.id);
  for (const b of K.BOXES) assert.ok(read(`overlay/shop/pics/${b.id.replace('.', '-')}.svg`));
  assert.doesNotMatch(read('overlay/shop/shop.js') + read('overlay/shop/index.html'), /[$€£]\d|checkout|streak/i);
});
test('tap magic can be bought, wished for, and given back like everything else', () => {
  const env = tablet({ 'kid.coins.v1': { balance: 100 } }), w = env.open(SHOP);
  w.WOW = { TAPS: [{ id: 'tp.hearts', name: 'Heart Taps', cost: 15 }] };
  vm.runInContext(read('overlay/shop/taps.js'), w);
  const L = w.KidShopLogic, start = w.KidCoins.balance();
  L.toggleWish('tp.hearts');
  assert.deepEqual(plain(L.wishList()), ['tp.hearts']);
  const got = L.buy('tap', 'tp.hearts');
  assert.equal(w.KidCoins.balance(), start - 15);
  assert.equal(L.owned()[0].item.id, 'tp.hearts');
  w.TapShop.set('tp.hearts');
  assert.equal(env.files.get('kid.taps.v1'), 'tp.hearts');
  assert.equal(L.undo(got.purchase).ok, true);
  assert.equal(w.KidCoins.balance(), start);
  assert.ok(w.KidShopCatalog.lookup('sp.bow'));
});

// ---------- a purse that will not open ----------
test('a purse that cannot be read is never called empty, never pays and never says it did', () => {
  const t = tablet({ 'kid.coins.v1': { v: 1, balance: 240, earnedTotal: 250 }, 'blocks.v1': { goals: ['a', 'b'] } }), kept = t.files.get('kid.coins.v1'), get = t.storage.getItem, told = [];
  let shut = true; t.storage.getItem = (k) => { if (shut && k === 'kid.coins.v1') throw new Error('broken'); return get(k); };
  const w = t.open(), C = w.KidCoins; w.dispatchEvent = (e) => told.push(e); w.CustomEvent = class { constructor(type, o) { Object.assign(this, o, { type }); } };
  assert.equal(C.known(), false); assert.equal(C.shown(), '?');
  assert.equal(C.earn(5, 'a swap', 'x').granted, 0); assert.equal(C.earn(5, 'a swap', 'x').error, true);
  assert.equal(C.spend(5, 'x').ok, false); assert.equal(C.sell(5, 'x').ok, false); assert.equal(C.canSell(1), false); assert.equal(C.refund(5).ok, false); assert.equal(C.settle(), 0); assert.deepEqual(plain(C.news()), []);
  assert.deepEqual(told, []); assert.equal(t.files.get('kid.coins.v1'), kept);
  shut = false; assert.equal(C.known(), true); assert.equal(C.shown(), '240');
  assert.equal(tablet().open().KidCoins.shown(), '30'); // a first start is still a first start
});
