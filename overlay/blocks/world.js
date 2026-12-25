// The world as numbers: blocks, saving, starter scenes and picking. No screen code here.
import { AIR, GRASS, DIRT, STONE, SAND, LOG, LEAVES, PLANKS, BRICK, SNOW, GLASS, WATER, LAMP, FLOWER, PINK, BLUE,
  YELLOW, PINE, FENCE, LANTERN, STAIR, RUG, TABLE, MUSHROOM, BERRY, CRYSTAL, CHEST, COBBLE, CHAIR, DOOR, BED, COUNT, FIRST_COUNT,
  SHAPE, solid, touchOf, needsFloor, canHold, isDoor, isBed, DIRS } from './blocks.js';
export * from './blocks.js';

// Islands come in two sizes. The sizes here are those of the island that is open now.
export const SMALL = [32, 16, 32], BIG = [64, 24, 64];
export const SEA = 3;
export let W = 32, H = 16, D = 32, SIZE = W * H * D;
export function setSize([w, h, d]) { W = w; H = h; D = d; SIZE = w * h * d; }

export const index = (x, y, z) => x + W * (z + D * y);
export const inside = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < W && y < H && z < D;
export const createCells = () => new Uint8Array(SIZE);
export const get = (cells, x, y, z) => (inside(x, y, z) ? cells[index(x, y, z)] : AIR);

export function topSolid(cells, x, z) {
  for (let y = H - 1; y >= 0; y--) if (solid(cells[index(x, y, z)])) return y;
  return -1;
}

// ---------- saving ----------
// Runs of the same block: a base-36 count (left out when it is 1), then a capital letter.
// Each dot before the letter adds 26, for the blocks that came later.
const letter = (b) => '.'.repeat(Math.floor(b / 26)) + String.fromCharCode(65 + (b % 26));
export function encodeCells(cells) {
  let out = '';
  for (let i = 0; i < cells.length;) {
    const b = cells[i];
    let n = 1;
    while (i + n < cells.length && cells[i + n] === b) n++;
    out += (n > 1 ? n.toString(36) : '') + letter(b);
    i += n;
  }
  return out;
}

export function decodeCells(text, size = SIZE, count = COUNT) {
  if (typeof text !== 'string' || !/^(?:[0-9a-z]*\.*[A-Z])+$/.test(text)) return null;
  const cells = new Uint8Array(size);
  let at = 0;
  for (const [, many, dots, last] of text.matchAll(/([0-9a-z]*)(\.*)([A-Z])/g)) {
    const n = many ? parseInt(many, 36) : 1, block = dots.length * 26 + last.charCodeAt(0) - 65;
    if (!(n > 0) || block >= count || at + n > size) return null;
    cells.fill(block, at, at + n);
    at += n;
  }
  return at === size ? cells : null;
}

// Version 1 is a small island made of the first 18 blocks. It is still written whenever it can
// hold everything, so an island only moves to version 2 once something newer is built on it.
export const VERSION = 1, NEWEST = 2;
const versionFor = (cells) => (String([W, H, D]) === String(SMALL) && cells.every((b) => b < FIRST_COUNT) ? 1 : 2);
const wrap = (v, time, text) => JSON.stringify({ v, size: [W, H, D], time: Math.round(time * 1000) / 1000 % 1, cells: text });
export const encodeWorld = (cells, time = 0.2) => wrap(versionFor(cells), time, encodeCells(cells));

// null means "I can't read this", which is different from there being nothing saved.
export function decodeWorld(text) {
  let data;
  try { data = JSON.parse(text); } catch (e) { return null; }
  if (!data || (data.v !== 1 && data.v !== 2)) return null;
  const size = [SMALL, ...(data.v === 2 ? [BIG] : [])].find((s) => String(s) === String(data.size));
  if (!size) return null;
  const cells = decodeCells(data.cells, size[0] * size[1] * size[2], data.v === 1 ? FIRST_COUNT : COUNT);
  if (!cells) return null;
  const time = Number(data.time);
  return { cells, size, v: data.v, time: time >= 0 && time < 1 ? time : 0.2 };
}

// A save that can't be read is never written over: the next free name is used instead.
export function openSlot(storage, base, decode) {
  for (let n = 1; n <= 9; n++) {
    const key = n === 1 ? base : `${base}.${n}`;
    let text;
    try { text = storage.getItem(key); } catch (e) { return { key: null, data: null, skipped: false }; }
    if (text == null) return { key, data: null, skipped: n > 1 };
    const data = decode(text);
    if (data) return { key, data, skipped: n > 1 };
  }
  return { key: null, data: null, skipped: true };
}

export function writeSlot(storage, key, text) {
  if (!key) return false;
  try { storage.setItem(key, text); return true; } catch (e) { return false; }
}

const read = (storage, key) => { try { return storage.getItem(key); } catch (e) { return null; } };
// Opens an island. If its save is damaged, it stays where it is and the last copy that opened is used instead.
export function openWorld(storage, scene) {
  const base = worldKey(scene), slot = openSlot(storage, base, decodeWorld);
  if (!slot.data && slot.skipped) {
    // If even the copy can't be looked at, nothing is saved: a new island here would hide hers for good.
    try { slot.data = decodeWorld(storage.getItem(base + '.bak')); } catch (e) { slot.key = null; }
    slot.rescued = !!slot.data;
  }
  if (slot.data && slot.key && !slot.rescued) {
    const text = read(storage, slot.key);
    if (read(storage, base + '.bak') !== text) writeSlot(storage, base + '.bak', text);
  }
  return slot;
}

// Saves an island the moment something changes. Only the changed layers are worked out again, so it
// takes a slow tablet a few thousandths of a second. Every new layer is read back before it is trusted.
export function makeKeeper(storage, slot, cells) {
  const area = W * D, layers = new Array(H).fill(''), fresh = new Uint8Array(H).fill(1), newer = new Uint8Array(H);
  let copied = !(slot.data && slot.data.v === 1);
  return {
    touch(y) { fresh[y] = 1; },
    // Works the changed layers out. Done once as an island opens, so her first block is as quick as the rest.
    ready() {
      for (let y = 0; y < H; y++) {
        if (!fresh[y]) continue;
        const layer = cells.subarray(y * area, (y + 1) * area), text = encodeCells(layer), back = decodeCells(text, area);
        if (!back || back.some((b, i) => b !== layer[i])) return false;
        layers[y] = text; fresh[y] = 0;
        newer[y] = layer.some((b) => b >= FIRST_COUNT) ? 1 : 0;
      }
      return true;
    },
    save(time) {
      if (!slot.key || !this.ready()) return false;
      const v = String([W, H, D]) === String(SMALL) && !newer.includes(1) ? 1 : 2;
      // Moving on from version 1: the old island is set aside first, as it was.
      if (v === 2 && !copied) {
        const old = read(storage, slot.key);
        if (old != null && read(storage, slot.key + '.v1') == null && !writeSlot(storage, slot.key + '.v1', old)) return false;
        copied = true;
      }
      return writeSlot(storage, slot.key, wrap(v, time, layers.join('')));
    },
  };
}

export const worldKey = (scene) => `blocks.v1.${scene}`;
export const META_KEY = 'blocks.v1';

export function decodeMeta(text) {
  let data;
  try { data = JSON.parse(text); } catch (e) { return null; }
  if (!data || data.v !== VERSION || !Array.isArray(data.goals)) return null;
  return { v: VERSION, scene: typeof data.scene === 'string' ? data.scene : '', goals: data.goals.filter((g) => typeof g === 'string'), block: Number(data.block) || GRASS };
}

// What she has found, picked and made friends with. Kept apart from the islands and from the goals.
export const CARE_KEY = 'blocks.v1.friends';
const amount = (n, most) => Math.max(0, Math.min(most, Math.floor(Number(n)) || 0));
export function decodeCare(text) {
  let data;
  try { data = JSON.parse(text); } catch (e) { return null; }
  if (!data || data.v !== 1) return null;
  const good = (b) => Number.isInteger(b) && b > 0 && b < COUNT, pets = {}, at = {};
  for (const [scene, spot] of Object.entries(data.at || {})) if (Array.isArray(spot) && spot.length === 4 && spot.every(Number.isFinite)) at[scene] = spot;
  for (const [scene, list] of Object.entries(data.pets || {})) {
    if (Array.isArray(list)) pets[scene] = list.filter((p) => Array.isArray(p) && typeof p[0] === 'string').slice(0, 14).map((p) => [p[0], amount(p[1], 5), amount(p[2], 9)]);
  }
  return { v: 1, bar: (Array.isArray(data.bar) ? data.bar : []).filter(good), berries: amount(data.berries, 99), found: amount(data.found, 99), pin: typeof data.pin === 'string' ? data.pin : '', pets, at };
}

// ---------- picking ----------
// The nearest of a block's own boxes that a ray meets: fences, doors and flowers don't fill their cell.
function touchBoxes(boxes, cell, p, v) {
  let best = null;
  for (const box of boxes) {
    let near = 0, far = Infinity, axis = 1;
    for (let i = 0; i < 3 && near <= far; i++) {
      const lo = cell[i] + box[i] - p[i], hi = cell[i] + box[i + 3] - p[i];
      if (!v[i]) { if (lo > 0 || hi < 0) far = -1; continue; }
      const a = Math.min(lo / v[i], hi / v[i]), b = Math.max(lo / v[i], hi / v[i]);
      if (a > near) { near = a; axis = i; }
      far = Math.min(far, b);
    }
    if (near <= far && (!best || near < best.t)) best = { t: near, axis };
  }
  return best;
}
// Walks a ray through the grid and returns the first cell holding something, with the empty
// neighbour it was entered from (where a new block would go).
export function raycast(cells, origin, dir, reach = 200) {
  const size = [W, H, D], p = [origin.x, origin.y, origin.z], v = [dir.x, dir.y, dir.z];
  let near = 0, far = reach, axis = -1;
  for (let i = 0; i < 3; i++) {
    if (!v[i]) { if (p[i] < 0 || p[i] >= size[i]) return null; continue; }
    let a = -p[i] / v[i], b = (size[i] - p[i]) / v[i];
    if (a > b) [a, b] = [b, a];
    if (a > near) { near = a; axis = i; }
    far = Math.min(far, b);
  }
  if (near > far) return null;
  const cell = [0, 1, 2].map((i) => Math.min(size[i] - 1, Math.max(0, Math.floor(p[i] + v[i] * (near + 1e-6)))));
  const step = v.map((n) => (n > 0 ? 1 : -1));
  const delta = v.map((n) => (n ? Math.abs(1 / n) : Infinity));
  const next = v.map((n, i) => (n ? (cell[i] + (n > 0 ? 1 : 0) - p[i]) / n : Infinity));
  let t = near;
  while (t <= far) {
    const block = cells[index(...cell)];
    const thin = block === AIR || SHAPE[block] === 1 || SHAPE[block] === 4 ? null : touchOf(block, (dx, dz) => get(cells, cell[0] + dx, cell[1], cell[2] + dz));
    const met = thin && thin.length ? touchBoxes(thin, cell, p, v) : null;
    if (block !== AIR && (!thin || met)) {
      const before = cell.slice();
      if (met) { t = met.t; before[met.axis] += v[met.axis] > 0 ? -1 : 1; }
      else if (axis >= 0) before[axis] -= step[axis];
      else before[1] += 1;
      return { x: cell[0], y: cell[1], z: cell[2], block, t, place: { x: before[0], y: before[1], z: before[2] } };
    }
    axis = next[0] < next[1] ? (next[0] < next[2] ? 0 : 2) : (next[1] < next[2] ? 1 : 2);
    t = next[axis];
    next[axis] += delta[axis];
    cell[axis] += step[axis];
    if (cell[axis] < 0 || cell[axis] >= size[axis]) break;
  }
  // Nothing hit, but the ray came down onto the floor of the world.
  return null;
}

// ---------- changing blocks ----------
const other = (b) => (isDoor(b) ? [0, (b - DOOR) & 8 ? -1 : 1, 0] : (() => { const [dx, dz] = DIRS[(b - BED) & 3], way = (b - BED) & 4 ? -1 : 1; return [dx * way, 0, dz * way]; })());
// Works out everything a change brings with it: flowers and lanterns go when their floor does, and
// a door or a bed goes as a whole. list is [[x, y, z, block]]. Nothing is changed here.
export function ripple(cells, list) {
  const after = new Map();
  const now = (x, y, z) => (inside(x, y, z) ? after.get(index(x, y, z)) ?? cells[index(x, y, z)] : AIR);
  const queue = list.map((c) => [...c, true]);
  while (queue.length) {
    const [x, y, z, block, asked] = queue.shift();
    if (!inside(x, y, z)) continue;
    const i = index(x, y, z), was = now(x, y, z);
    if (was === block || (!asked && after.has(i))) continue;
    after.set(i, block);
    // The other half, unless it is being changed on purpose too.
    if ((isDoor(was) && !isDoor(block)) || (isBed(was) && !isBed(block))) {
      const [dx, dy, dz] = other(was), half = now(x + dx, y + dy, z + dz);
      if (isDoor(was) ? isDoor(half) : isBed(half)) queue.push([x + dx, y + dy, z + dz, AIR]);
    }
    const above = now(x, y + 1, z);
    if (!canHold(block) && needsFloor(above) && !(isDoor(above) && (above - DOOR) & 8)) queue.push([x, y + 1, z, AIR]);
  }
  return [...after].filter(([i, b]) => cells[i] !== b);
}
// The cells a block fills when it is put down facing a way, or null (and why) when it can't go there.
export function fits(cells, x, y, z, block, face) {
  const free = (a, b, c) => { const at = get(cells, a, b, c); return inside(a, b, c) && (at === AIR || at === WATER || at === FLOWER || at === MUSHROOM); };
  if (!inside(x, y, z)) return { why: y >= H ? 'As high as the sky!' : 'That is the edge of the island.' };
  if (!free(x, y, z) && get(cells, x, y, z) !== block) return { why: 'Something is there already.' };
  if (needsFloor(block) && !canHold(get(cells, x, y - 1, z))) return { why: 'That needs a flat floor under it.' };
  if (isDoor(block)) return free(x, y + 1, z) ? { list: [[x, y, z, DOOR + face], [x, y + 1, z, DOOR + 8 + face]] } : { why: 'A door needs more room above.' };
  if (isBed(block)) {
    const [dx, dz] = DIRS[face], a = x + dx, c = z + dz;
    return free(a, y, c) && canHold(get(cells, a, y - 1, c)) ? { list: [[x, y, z, BED + face], [a, y, c, BED + 4 + face]] } : { why: 'A bed needs 2 flat spaces.' };
  }
  const turns = (block >= STAIR && block < DOOR);
  return { list: [[x, y, z, turns ? block + face : block]] };
}

// Pointing at the ground right under a door, a bed or a fence means the thing standing there.
export function whole(cells, hit) {
  if (!hit) return hit;
  const { x, y, z } = hit.place, block = get(cells, x, y, z);
  return SHAPE[hit.block] !== 3 && SHAPE[block] === 3 && block !== RUG ? { ...hit, x, y, z, block } : hit;
}

// ---------- starter scenes ----------
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function tools(cells) {
  const set = (x, y, z, b) => { if (inside(x, y, z)) cells[index(x, y, z)] = b; };
  const box = (x0, y0, z0, x1, y1, z1, b) => { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) set(x, y, z, b); };
  const ground = (x, z) => topSolid(cells, x, z) + 1;
  const tree = (x, z, leaf = LEAVES, tall = 3) => {
    const y = ground(x, z);
    for (let i = 0; i < tall; i++) set(x, y + i, z, LOG);
    const top = y + tall;
    for (let dy = -1; dy <= 1; dy++) {
      const r = dy === 1 ? 1 : 2;
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) + Math.abs(dz) > r + (dy === 0 ? 1 : 0)) continue;
        if (get(cells, x + dx, top + dy, z + dz) === AIR) set(x + dx, top + dy, z + dz, leaf);
      }
    }
    set(x, top + 1, z, leaf);
  };
  const pine = (x, z) => {
    const y = ground(x, z);
    set(x, y, z, LOG); set(x, y + 1, z, LOG);
    for (const [dy, r] of [[2, 2], [3, 1], [4, 1]]) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (Math.abs(dx) + Math.abs(dz) <= r + (r > 1 ? 1 : 0)) set(x + dx, y + dy, z + dz, PINE);
    set(x, y + 5, z, PINE);
  };
  return { set, box, ground, tree, pine };
}

// An island: sand round the edge, grass inside, sea all about.
function island(cells, { top = GRASS, seed = 1, reach = 13.6, wave = 1 } = {}) {
  const random = rng(seed), wob = [random() * 6, random() * 6];
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const dx = x - (W - 1) / 2, dz = z - (D - 1) / 2, a = Math.atan2(dz, dx);
    const edge = reach + (Math.sin(a * 3 + wob[0]) * 1.2 + Math.sin(a * 5 + wob[1]) * 0.7) * wave;
    const r = Math.hypot(dx, dz);
    cells[index(x, 0, z)] = STONE;
    let height = 1;
    if (r < edge) height = SEA;
    if (r < edge - 2) height = SEA + 1;
    for (let y = 1; y < height; y++) cells[index(x, y, z)] = y >= height - 1 ? (r < edge - 2 ? top : SAND) : DIRT;
    for (let y = height; y < SEA; y++) cells[index(x, y, z)] = WATER;
  }
  return random;
}

function pond(t, cells, cx, cz, r) {
  for (let z = cz - r; z <= cz + r; z++) for (let x = cx - r; x <= cx + r; x++) {
    if (Math.hypot(x - cx, z - cz) > r + 0.3) continue;
    t.set(x, SEA, z, WATER);
    t.set(x, SEA - 1, z, Math.hypot(x - cx, z - cz) < r - 1 ? WATER : SAND);
  }
}

function flowers(t, cells, random, n) {
  for (let i = 0; i < n; i++) {
    const x = 3 + Math.floor(random() * (W - 6)), z = 3 + Math.floor(random() * (D - 6)), y = t.ground(x, z);
    if (get(cells, x, y - 1, z) === GRASS && get(cells, x, y, z) === AIR) t.set(x, y, z, FLOWER);
  }
}

function hill(t, cx, cz, r, h) {
  for (let i = 0; i < h; i++) {
    const rr = r - i * 1.6;
    for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) if (Math.hypot(x - cx, z - cz) <= rr) { t.set(x, SEA + i, z, DIRT); t.set(x, SEA + 1 + i, z, GRASS); }
  }
}

function scatter(t, cells, random, n, block) {
  for (let i = 0, put = 0; i < 400 && put < n; i++) {
    const x = 5 + Math.floor(random() * (W - 10)), z = 5 + Math.floor(random() * (D - 10)), y = t.ground(x, z);
    if (get(cells, x, y - 1, z) === GRASS && get(cells, x, y, z) === AIR && Math.hypot(x - 31, z - 39) > 5) { t.set(x, y, z, block); put++; }
  }
}

// The big one to explore: a mountain with a cave through it, a wood, a lake, an old tower,
// a cottage to live in, and a little island that needs a bridge.
function wander(cells) {
  const t = tools(cells), random = island(cells, { seed: 5, reach: 27.5, wave: 2 }), y = SEA + 1;
  const smooth = (x, z) => Math.sin(x * 0.21 + 1) * Math.cos(z * 0.17) + Math.sin((x + z) * 0.11);
  const far = (x, z, cx, cz) => Math.hypot(x - cx, z - cz);
  // Soft rises, flat where the cottage and the lake go.
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    if (get(cells, x, SEA, z) !== GRASS) continue;
    const calm = Math.min(1, Math.max(0, Math.min(far(x, z, 31, 34) - 8, far(x, z, 18, 41) - 7, far(x, z, 31.5, 31.5) < 24 ? 9 : 0) / 5));
    const up = Math.max(0, Math.round((smooth(x, z) + 0.4) * 1.3 * calm));
    for (let i = 0; i < up; i++) { t.set(x, SEA + i, z, DIRT); t.set(x, SEA + 1 + i, z, GRASS); }
    // The mountain: grass, then stone, then snow.
    const peak = 15 - far(x, z, 43, 19) * 1.18 + smooth(x * 2.1, z * 2.3) * 0.9;
    for (let i = 0; i < peak && SEA + 1 + i < H - 2; i++) {
      const top = i + 1 >= peak;
      t.set(x, SEA + 1 + i, z, i > 10 ? (top ? SNOW : STONE) : i > 4 || !top ? STONE : GRASS);
    }
  }
  // A cave from the south side to the west side, with a crystal room in the middle.
  const tunnel = (cx, cz) => t.box(cx - 1, y, cz - 1, cx + 1, y + 2, cz + 1, AIR);
  const dig = (cx, cy, cz, r) => { for (let dy = 0; dy <= r * 1.6; dy++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (Math.hypot(dx, dy * 0.75, dz) <= r + 0.2 && get(cells, cx + dx, cy + dy, cz + dz) !== AIR) t.set(cx + dx, cy + dy, cz + dz, AIR); };
  for (let z = 33; z >= 19; z--) tunnel(43 + Math.round(Math.sin(z * 0.5)), z);
  for (let x = 43; x >= 29; x--) tunnel(x, 19 + Math.round(Math.sin(x * 0.6)));
  dig(43, y, 19, 3);
  for (let z = 14; z <= 24; z++) for (let x = 38; x <= 48; x++) if (get(cells, x, y, z) === AIR) t.set(x, SEA, z, STONE);
  for (const [x, z] of [[41, 17], [45, 21], [45, 17], [41, 22]]) if (get(cells, x, y, z) === AIR) t.set(x, y, z, CRYSTAL);
  t.set(43, y, 17, CHEST);
  for (const [x, z] of [[42, 30], [33, 20]]) if (get(cells, x, y, z) === AIR) t.set(x, y, z, LANTERN);
  // A chest at the very top.
  t.set(43, t.ground(43, 19), 19, CHEST);
  // The lake.
  pond(t, cells, 18, 41, 5);
  // The wood, with a ring of mushrooms round a chest.
  for (const [x, z] of [[10, 22], [14, 18], [19, 15], [24, 13], [12, 27], [18, 21], [25, 19], [21, 10], [15, 12], [22, 26]]) t.tree(x, z, LEAVES, 3 + ((x + z) % 3));
  t.set(15, t.ground(15, 23), 23, CHEST);
  for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const g = t.ground(15 + dx, 23 + dz); if (g < SEA + 6 && get(cells, 15 + dx, g, 23 + dz) === AIR) t.set(15 + dx, g, 23 + dz, MUSHROOM); }
  // The old tower, stairs winding up inside to a chest and a view.
  const tx = 47, tz = 43, base = SEA + 1;
  for (let z = tz - 3; z <= tz + 3; z++) for (let x = tx - 3; x <= tx + 3; x++) {
    t.box(x, base, z, x, H - 1, z, AIR); t.set(x, SEA, z, COBBLE);
    const wall = Math.abs(x - tx) === 3 || Math.abs(z - tz) === 3;
    if (wall) t.box(x, base, z, x, base + 8 + ((x + z) % 2 ? 0 : 1), z, COBBLE);
    else t.set(x, base + 7, z, PLANKS);
  }
  t.box(tx, base, tz + 3, tx, base + 1, tz + 3, AIR);
  t.set(tx, base, tz + 3, DOOR); t.set(tx, base + 1, tz + 3, DOOR + 8);
  for (const [x, z] of [[tx - 3, tz], [tx + 3, tz], [tx, tz - 3]]) t.set(x, base + 4, z, GLASS);
  // Up the west side, along the north, down the east side: facing north, east, then south.
  const climb = [[-2, 1, 0], [-2, 0, 0], [-2, -1, 0], [-1, -2, 3], [0, -2, 3], [1, -2, 3], [2, -1, 2], [2, 0, 2]];
  climb.forEach(([dx, dz, face], i) => {
    t.set(tx + dx, base + i, tz + dz, STAIR + face);
    for (let up = 1; up <= 3; up++) if (get(cells, tx + dx, base + i + up, tz + dz) === PLANKS) t.set(tx + dx, base + i + up, tz + dz, AIR);
  });
  t.set(tx - 2, base + 2, tz - 2, PLANKS); t.set(tx + 2, base + 5, tz - 2, PLANKS);
  t.box(tx + 2, base + 7, tz - 1, tx + 2, base + 7, tz - 1, AIR); t.box(tx + 1, base + 7, tz - 2, tx + 2, base + 7, tz - 2, AIR);
  t.set(tx - 1, base + 8, tz, CHEST); t.set(tx - 2, base + 8, tz + 2, LANTERN); t.set(tx + 1, base, tz + 1, LANTERN);
  // The cottage.
  const hx = 28, hz = 31;
  t.box(hx, y, hz, hx + 6, y + 2, hz + 5, PLANKS); t.box(hx + 1, y, hz + 1, hx + 5, y + 2, hz + 4, AIR);
  for (const [x, z] of [[hx, hz], [hx + 6, hz], [hx, hz + 5], [hx + 6, hz + 5]]) t.box(x, y, z, x, y + 2, z, LOG);
  for (let i = 0; i < 3; i++) t.box(hx - 1, y + 3 + i, hz - 1 + i, hx + 7, y + 3 + i, hz + 6 - i, BRICK);
  t.box(hx + 1, y + 3, hz + 1, hx + 5, y + 3, hz + 4, AIR); t.box(hx + 1, y + 4, hz + 2, hx + 5, y + 4, hz + 3, AIR);
  t.set(hx + 3, y, hz + 5, DOOR); t.set(hx + 3, y + 1, hz + 5, DOOR + 8);
  for (const [x, z] of [[hx + 1, hz + 5], [hx + 5, hz + 5], [hx, hz + 2], [hx + 6, hz + 2], [hx + 3, hz]]) t.set(x, y + 1, z, GLASS);
  t.set(hx + 1, y, hz + 2, BED); t.set(hx + 1, y, hz + 1, BED + 4);
  t.set(hx + 5, y, hz + 1, TABLE); t.set(hx + 5, y, hz + 2, CHAIR); t.set(hx + 5, y + 1, hz + 1, LANTERN);
  t.box(hx + 1, SEA, hz + 1, hx + 5, SEA, hz + 4, PLANKS);
  t.box(hx + 2, y, hz + 3, hx + 4, y, hz + 3, RUG);
  for (const x of [hx + 1, hx + 5]) t.set(x, y, hz + 6, LANTERN);
  // A path to the lake and a pen beside the cottage.
  for (let x = 24; x <= hx + 3; x++) t.set(x, SEA, hz + 7, SAND);
  t.set(hx + 3, SEA, hz + 6, SAND);
  for (let x = 37; x <= 43; x++) for (let z = 35; z <= 40; z++) {
    t.box(x, y, z, x, y + 3, z, AIR);
    if (get(cells, x, SEA, z) !== GRASS) t.set(x, SEA, z, GRASS);
    if (x === 37 || x === 43 || z === 35 || z === 40) t.set(x, y, z, FENCE);
  }
  t.box(37, y, 37, 37, y, 37, AIR);
  // The little island across the water, and what is left of its bridge.
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) if (far(x, z, 57, 57) <= 4.4) { const top = far(x, z, 57, 57) <= 2.8; t.box(x, 1, z, x, SEA - 1, z, SAND); if (top) t.set(x, SEA, z, GRASS); }
  t.set(57, y, 57, CHEST); t.tree(58, 59);
  for (let i = 0; i < 9; i++) if (i < 2 || i > 6) t.set(47 + i, SEA, 53 + Math.floor(i / 3), PLANKS);
  flowers(t, cells, random, 110);
  scatter(t, cells, random, 14, BERRY);
  scatter(t, cells, random, 8, MUSHROOM);
}

export const SCENES = [
  { id: 'meadow', name: 'Flower Meadow', hint: 'Trees, a pond and a little bridge.', build(cells) {
    const t = tools(cells), random = island(cells, { seed: 7 });
    hill(t, 9, 8, 5.5, 3);
    pond(t, cells, 20, 18, 4);
    t.box(16, SEA + 1, 18, 24, SEA + 1, 18, PLANKS);
    for (const [x, z] of [[8, 9], [24, 8], [27, 14], [7, 22], [12, 25]]) t.tree(x, z);
    flowers(t, cells, random, 55);
    t.box(14, SEA + 1, 9, 14, SEA + 2, 9, LOG); t.set(14, SEA + 3, 9, LAMP);
  } },
  { id: 'castle', name: 'Castle Start', hint: 'Walls and towers for you to finish.', build(cells) {
    const t = tools(cells), random = island(cells, { seed: 21 }), y = SEA + 1;
    for (let x = 9; x <= 22; x++) for (const z of [8, 19]) t.box(x, y, z, x, y + 2 + (x % 2 ? 0 : 1) - 1, z, STONE);
    for (let z = 8; z <= 19; z++) for (const x of [9, 22]) t.box(x, y, z, x, y + 1 + (z % 2 ? 1 : 0), z, STONE);
    for (const [x, z, roof] of [[9, 8, PINK], [22, 8, BLUE], [9, 19, BLUE], [22, 19, PINK]]) {
      t.box(x - 1, y, z - 1, x + 1, y + 4, z + 1, STONE);
      t.box(x - 1, y + 5, z - 1, x + 1, y + 5, z + 1, roof); t.set(x, y + 6, z, roof); t.set(x, y + 7, z, LAMP);
    }
    t.box(14, y, 19, 17, y + 2, 19, AIR);
    t.box(14, SEA, 20, 17, SEA, 27, PLANKS);
    t.box(13, y, 20, 13, y + 1, 20, LOG); t.set(13, y + 2, 20, LAMP);
    t.box(18, y, 20, 18, y + 1, 20, LOG); t.set(18, y + 2, 20, LAMP);
    for (const [x, z] of [[5, 13], [26, 20], [25, 6]]) t.tree(x, z);
    flowers(t, cells, random, 30);
  } },
  { id: 'treehouse', name: 'Treehouse', hint: 'A big tree with a house up high.', build(cells) {
    const t = tools(cells), random = island(cells, { seed: 33 }), y = SEA + 1;
    t.box(15, y, 13, 16, y + 7, 14, LOG);
    for (let dy = 0; dy <= 3; dy++) for (let dz = -5; dz <= 5; dz++) for (let dx = -5; dx <= 5; dx++) if (Math.hypot(dx, dz, dy * 1.7) <= 5.2) t.set(15 + dx, y + 8 + dy, 13 + dz, LEAVES);
    t.box(12, y + 3, 11, 19, y + 3, 17, PLANKS);
    t.box(15, y, 13, 16, y + 7, 14, LOG);
    t.box(17, y + 4, 14, 19, y + 5, 16, BRICK); t.box(18, y + 4, 15, 18, y + 5, 15, AIR); t.box(18, y + 4, 16, 18, y + 5, 16, AIR);
    t.box(17, y + 6, 14, 19, y + 6, 16, YELLOW);
    t.set(12, y + 4, 17, LAMP); t.set(19, y + 4, 11, LAMP);
    // Stairs up, one block at a time.
    for (let i = 0; i < 4; i++) t.box(11 + i, y, 19, 11 + i, y + i, 19, PLANKS);
    t.box(14, y + 3, 18, 14, y + 3, 18, PLANKS);
    pond(t, cells, 23, 22, 3);
    for (const [x, z] of [[6, 10], [25, 9], [8, 24]]) t.tree(x, z);
    flowers(t, cells, random, 45);
  } },
  { id: 'snow', name: 'Snowy Christmas', hint: 'A cosy cabin and a sparkly tree.', time: 0.56, build(cells) {
    const t = tools(cells), random = island(cells, { top: SNOW, seed: 41 }), y = SEA + 1;
    t.box(8, y, 9, 14, y + 2, 14, PLANKS); t.box(9, y, 10, 13, y + 2, 13, AIR);
    t.box(11, y, 14, 11, y + 1, 14, AIR);
    for (const x of [9, 13]) t.set(x, y + 1, 14, GLASS);
    t.set(8, y + 1, 11, GLASS); t.set(14, y + 1, 11, GLASS);
    for (let i = 0; i < 4; i++) t.box(7 + i, y + 3 + i, 8, 15 - i, y + 3 + i, 15, i === 3 ? SNOW : BRICK);
    t.set(11, y + 2, 11, LAMP);
    // The big tree, hung with lights and baubles.
    t.box(21, y, 17, 21, y + 1, 17, LOG);
    [4, 3, 3, 2, 2, 1, 1].forEach((r, i) => {
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (Math.abs(dx) + Math.abs(dz) <= r + (r > 2 ? 1 : 0)) t.set(21 + dx, y + 2 + i, 17 + dz, PINE);
    });
    for (const [dx, dy, dz, b] of [[-4, 0, 0, PINK], [4, 0, 1, BLUE], [0, 0, 4, LAMP], [2, 1, 2, YELLOW], [-3, 2, 1, LAMP], [1, 2, 3, PINK], [2, 3, -1, BLUE], [-1, 4, 2, LAMP], [1, 5, 0, PINK], [0, 6, 1, BLUE]]) t.set(21 + dx, y + 2 + dy, 17 + dz, b);
    t.set(21, y + 9, 17, YELLOW); t.set(21, y + 10, 17, LAMP);
    t.box(18, y, 22, 19, y, 23, PINK); t.set(23, y, 22, BLUE);
    for (const [x, z] of [[24, 7], [6, 20], [27, 19], [10, 24]]) t.pine(x, z);
    pond(t, cells, 16, 23, 2);
    // A snow friend.
    t.box(14, y, 18, 14, y + 2, 18, SNOW);
    void random;
  } },
  { id: 'empty', name: 'My Own Island', hint: 'Just grass. Build anything!', build(cells) {
    const t = tools(cells), random = island(cells, { seed: 3 });
    for (const [x, z] of [[7, 9], [25, 22]]) t.tree(x, z);
    flowers(t, cells, random, 14);
  } },
  { id: 'wander', name: 'Wander Isle', hint: 'Big! A cave, a tower and 5 treasure chests.', size: BIG, spawn: [31, 41, 0], build: wander },
  { id: 'big', name: 'My Big Island', hint: 'Lots of room for a whole town.', size: BIG, build(cells) {
    const t = tools(cells), random = island(cells, { seed: 11, reach: 28, wave: 1.8 });
    hill(t, 16, 16, 9, 4);
    pond(t, cells, 45, 42, 5);
    for (const [x, z] of [[12, 34], [15, 38], [47, 14], [50, 18], [44, 11], [24, 50], [51, 33]]) t.tree(x, z);
    flowers(t, cells, random, 90);
    scatter(t, cells, random, 8, BERRY);
  } },
];

export const sceneById = (id) => SCENES.find((s) => s.id === id) || SCENES[0];

// Making an island also sets the size everything else works in.
export function buildScene(id) {
  const scene = sceneById(id), size = scene.size || SMALL;
  setSize(size);
  const cells = createCells();
  scene.build(cells);
  return { cells, size, time: scene.time ?? 0.2 };
}

// ---------- gentle goals ----------
export const GOALS = [
  { id: 'ten', icon: '🧱', text: 'Place 10 blocks', need: 10 },
  { id: 'flowers', icon: '🌼', text: 'Plant 3 flowers', need: 3 },
  { id: 'hello', icon: '🐾', text: 'Say hello to 3 animals', need: 3 },
  { id: 'tall', icon: '🗼', text: 'Build a tower 4 blocks tall', need: 4 },
  { id: 'lamp', icon: '💡', text: 'Put up 2 lamps', need: 2 },
  { id: 'splash', icon: '💧', text: 'Pour some water', need: 1 },
  { id: 'night', icon: '🌙', text: 'Watch the night come', need: 1 },
  { id: 'stroll', icon: '👣', text: 'Go for a walk', need: 12 },
];
