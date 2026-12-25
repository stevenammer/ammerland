// Everything the squishy game knows that isn't pictures: saves, sparks, packs, shop, trading, drawers.
import { FIDGETS, FOOTPRINTS, inPack, likeness } from './catalog.js';

export const SAVE_KEY = 'fidgetTradeSave_v1';
export const RARITY_ORDER = ['common', 'rare', 'epic', 'legendary'];
export const RARITY_WEIGHT = { common: 60, rare: 27, epic: 11, legendary: 2 };
export const BUILD_COST = { common: 0, rare: 15, epic: 40, legendary: 90 };
export const SELL_VALUE = { common: 4, rare: 10, epic: 25, legendary: 60 };
export const PACK_COST = 10, COLS = 6, ROWS = 4, SLIME_LIMIT = 40;
export const DEFAULT_DRAWERS = ['🌀 Spinners & Cubes', '🫧 Pop & Squish', '🟣 Slime & Putty', '💎 Rare Finds', '🧸 Favorites', '✨ Everything Else'];

const plain = (v) => v && typeof v === 'object' && !Array.isArray(v);

// Reads any save the older game could have written. Fields it doesn't know are kept.
export function loadSave(raw, now = Date.now()) {
  let s = null;
  try { s = raw ? JSON.parse(raw) : null; } catch (e) { s = null; }
  if (!plain(s)) s = {};
  return {
    ...s,
    sparks: Number.isFinite(s.sparks) ? s.sparks : 30,
    owned: plain(s.owned) ? { ...s.owned } : {},
    lastTick: s.lastTick || now,
    drawers: Array.isArray(s.drawers) && s.drawers.length ? s.drawers : null,
    placement: plain(s.placement) ? { ...s.placement } : {},
    custom: Array.isArray(s.custom) ? s.custom.filter((c) => plain(c) && typeof c.id === 'string') : [],
    totalPops: Number.isFinite(s.totalPops) && s.totalPops >= 0 ? Math.floor(s.totalPops) : 0,
    slimes: Array.isArray(s.slimes) ? s.slimes.slice(-SLIME_LIMIT) : [],
  };
}
export const serialize = (state) => JSON.stringify(state);

// Prices here are in coins from the one wallet (shared/coins.js), which the page takes and pays; these
// rules only move toys. `sparks` is the old money: it became coins, and the number is left in the save.
// One pack a day is a present, so there is always something to open.
const today = (now) => { const d = new Date(now); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
export const freePack = (state, now = Date.now()) => state.freeDay !== today(now);
export const useFreePack = (state, now = Date.now()) => { state.freeDay = today(now); };
export const packCost = (state, now = Date.now()) => (freePack(state, now) ? 0 : PACK_COST);

export const allToys = (state) => FIDGETS.concat(state.custom);
export const findToy = (state, id) => FIDGETS.find((f) => f.id === id) || state.custom.find((f) => f.id === id) || null;
export const count = (state, id) => Math.max(0, Number(state.owned[id]) || 0);
export const owned = (state) => allToys(state).filter((f) => count(state, f.id) > 0);
export const total = (state) => Object.values(state.owned).reduce((s, n) => s + (Number(n) || 0), 0);
const rank = (f) => Math.max(0, RARITY_ORDER.indexOf(f.rarity));

export function weightedPick(rng = Math.random, from = FIDGETS) {
  const sum = from.reduce((s, f) => s + RARITY_WEIGHT[f.rarity], 0);
  let roll = rng() * sum;
  for (const f of from) { roll -= RARITY_WEIGHT[f.rarity]; if (roll <= 0) return f; }
  return from[0];
}
// After one repeat the next pack is always something new. If the chosen pack is finished, the new toy comes from another one.
export function openPack(state, rng = Math.random, pack = null) {
  const all = pack ? inPack(pack) : FIDGETS, missing = all.filter((f) => !count(state, f.id));
  const owed = !state.repeat ? all : missing.length ? missing : FIDGETS.filter((f) => !count(state, f.id));
  const toy = weightedPick(rng, owed.length ? owed : all), isNew = count(state, toy.id) === 0;
  state.owned[toy.id] = count(state, toy.id) + 1;
  state.repeat = !isNew;
  return { toy, isNew, guest: !all.includes(toy) };
}
function take(state, id) {
  state.owned[id] = count(state, id) - 1;
  if (state.owned[id] > 0) return;
  delete state.owned[id];
  delete state.placement[id];
}
export const priceOf = (toy) => SELL_VALUE[toy.rarity] || SELL_VALUE.common;
export function sell(state, id) {
  const toy = findToy(state, id);
  if (!toy || !count(state, id)) return 0;
  take(state, id);
  if (toy.custom && !count(state, id)) state.custom = state.custom.filter((c) => c.id !== id);
  return priceOf(toy);
}
export function build(state, draft, now = Date.now(), rng = Math.random) {
  if (BUILD_COST[draft.rarity] === undefined) return null;
  const toy = {
    id: `custom-${now}-${rng().toString(36).slice(2, 7)}`, name: String(draft.name || 'My Squishy').slice(0, 40),
    rarity: draft.rarity, emoji: draft.emoji, hue: draft.hue, category: draft.cat, custom: true,
  };
  state.custom.push(toy);
  state.owned[toy.id] = 1;
  return toy;
}

// Trading. Every friend is made up, lives in the tablet, and has a shelf she can see and choose from.
// Nothing is left to luck: the same offer always gets the same answer, and the friend says what would make it fair.
export const GIFT_AT = [5, 12, 22, 35, 50, 70, 95];
export const feels = (friend, toy) => { const l = likeness(toy); return l.some((t) => friend.loves.includes(t)) ? 2 : l.some((t) => friend.shrugs.includes(t)) ? 0 : 1; };
const value = (friend, toy) => rank(toy) + [0.5, 1, 2][feels(friend, toy)];
function dice(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619) >>> 0;
  return () => { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return h / 4294967296; };
}
export const friendship = (state, id) => { const f = plain(state.friends) && plain(state.friends[id]) ? state.friends[id] : {}; return { hearts: Math.max(0, Math.floor(Number(f.hearts) || 0)), swaps: Math.max(0, Math.floor(Number(f.swaps) || 0)), gifts: Math.max(0, Math.floor(Number(f.gifts) || 0)) }; };
function note(state, id, patch) { state.friends = { ...(plain(state.friends) ? state.friends : {}), [id]: { ...friendship(state, id), ...patch } }; }
// Four toys on the friend's shelf, mostly ones she hasn't got. A new set each day and after each swap.
export function shelfOf(state, friend, now = Date.now()) {
  const d = new Date(now), roll = dice(`${friend.id}/${d.getFullYear()}-${d.getMonth()}-${d.getDate()}/${friendship(state, friend.id).swaps}`), out = [];
  for (const tier of [[0], [0, 1], [1], [2, 3]]) {
    let pool = FIDGETS.filter((f) => tier.includes(rank(f)) && !out.includes(f));
    const fresh = pool.filter((f) => !count(state, f.id));
    if (fresh.length) pool = fresh;
    out.push(pool[Math.floor(roll() * pool.length)]);
  }
  return out;
}
// What the friend thinks of an offer: 'ask' (nothing yet), 'more', 'keep' (hers is worth too much), 'yes' or 'love'.
export function judge(friend, give, want) {
  if (!give.length || !want) return 'ask';
  if (give.some((t) => rank(t) > rank(want))) return 'keep';
  if (give.reduce((s, t) => s + value(friend, t), 0) < rank(want) + 1) return 'more';
  return give.some((t) => feels(friend, t) === 2) ? 'love' : 'yes';
}
// What the friend puts on the table themselves: one of their own shelf. With something offered it is the
// best toy that is a fair swap for it (their counteroffer); with nothing offered, a modest one to start the talk.
// `turn` steps through the other fair choices. Null when nothing on the shelf is fair yet.
export function friendPick(state, friend, give, turn = 0, now = Date.now()) {
  const shelf = shelfOf(state, friend, now);
  const fair = give.length ? shelf.filter((t) => ['yes', 'love'].includes(judge(friend, give, t))).sort((a, b) => rank(b) - rank(a)) : shelf;
  return fair.length ? fair[turn % fair.length] : null;
}
export function trade(state, friend, give, want) {
  const mood = judge(friend, give, want);
  if ((mood !== 'yes' && mood !== 'love') || !swap(state, give, [want])) return null;
  const was = friendship(state, friend.id);
  note(state, friend.id, { hearts: was.hearts + (mood === 'love' ? 2 : 1), swaps: was.swaps + 1 });
  return mood;
}
// Good friends give presents. It waits as long as it needs to.
export const giftReady = (state, friend) => { const f = friendship(state, friend.id); return f.gifts < GIFT_AT.length && f.hearts >= GIFT_AT[f.gifts]; };
export const nextGift = (state, friend) => GIFT_AT[friendship(state, friend.id).gifts] ?? null;
export function takeGift(state, friend, rng = Math.random) {
  if (!giftReady(state, friend)) return null;
  const mine = FIDGETS.filter((f) => feels(friend, f) === 2), fresh = mine.filter((f) => !count(state, f.id)), any = FIDGETS.filter((f) => !count(state, f.id));
  const pool = fresh.length ? fresh : any.length ? any : mine, toy = pool[Math.floor(rng() * pool.length)];
  state.owned[toy.id] = count(state, toy.id) + 1;
  note(state, friend.id, { gifts: friendship(state, friend.id).gifts + 1 });
  return toy;
}
export function swap(state, yours, theirs) {
  if (!yours.length || !theirs.length) return false;
  const need = Math.max(...yours.map(rank));
  if (!yours.every((f) => count(state, f.id) > 0) || !theirs.every((f) => rank(f) >= need)) return false;
  for (const f of yours) take(state, f.id);
  for (const f of theirs) state.owned[f.id] = count(state, f.id) + 1;
  return true;
}

// Drawers: a 6 by 4 tray. Big toys take more squares.
const SHAPES = { '1x1': [[0, 0]], '1x2': [[0, 0], [0, 1]], '2x1': [[0, 0], [1, 0]], '2x2': [[0, 0], [1, 0], [0, 1], [1, 1]], L: [[0, 0], [0, 1], [1, 1]] };
export const footprint = (id) => SHAPES[FOOTPRINTS[id] || '1x1'];
export function fits(state, drawer, id, x, y) {
  const taken = new Set();
  for (const [other, p] of Object.entries(state.placement)) {
    if (other === id || !count(state, other) || !p || p.drawer !== drawer) continue;
    for (const [dx, dy] of footprint(other)) taken.add(`${p.x + dx},${p.y + dy}`);
  }
  return footprint(id).every(([dx, dy]) => x + dx >= 0 && y + dy >= 0 && x + dx < COLS && y + dy < ROWS && !taken.has(`${x + dx},${y + dy}`));
}
export function place(state, drawer, id) {
  if (!state.drawers || !state.drawers[drawer] || !count(state, id)) return false;
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    if (fits(state, drawer, id, x, y)) { state.placement[id] = { drawer, x, y }; return true; }
  }
  return false;
}
// Very old saves stored only the drawer number.
export function ensureDrawers(state) {
  let changed = false;
  if (!state.drawers) { state.drawers = DEFAULT_DRAWERS.map((label) => ({ label })); changed = true; }
  for (const [id, p] of Object.entries(state.placement)) {
    if (typeof p !== 'number' || !count(state, id)) continue;
    delete state.placement[id];
    place(state, p, id);
    changed = true;
  }
  return changed;
}
export const inDrawer = (state, i) => owned(state).filter((f) => state.placement[f.id]?.drawer === i);
export const loose = (state) => owned(state).filter((f) => typeof state.placement[f.id] !== 'object' || state.placement[f.id] === null);
