// Little things to try. Nothing runs out, nothing is taken away, and any of them can be left alone.
import { W, H, D, get } from './world.js';
import { CRYSTAL, FLOWER, WATER, TABLE, CHAIR, isDoor, isBed, keepsIn, cube, solid, LIGHT } from './blocks.js';

export const QUESTS = [
  { id: 'house', icon: '🏠', text: 'Build a cosy house', hint: 'A bed with a roof over it, a door and a light.' },
  { id: 'pen', icon: '🐑', text: 'Make an animal pen', hint: 'Put a fence all the way round an animal.' },
  { id: 'friend', icon: '💛', text: 'Make a best friend', hint: 'Pick berries, then feed one animal until it has 5 hearts.' },
  { id: 'picnic', icon: '🧺', text: 'Set a picnic table', hint: 'A table with 2 chairs beside it.' },
  { id: 'garden', icon: '🌷', text: 'Grow a water garden', hint: '6 flowers close to some water.' },
  { id: 'glow', icon: '✨', text: 'Light up the night', hint: 'Put 6 lights on one island.' },
  { id: 'treasure', icon: '💎', text: 'Find a treasure chest', hint: 'There are 5 on Wander Isle.' },
  { id: 'dream', icon: '🌙', text: 'Sleep until morning', hint: 'Tap a bed.' },
  { id: 'high', icon: '☁️', text: 'Stand somewhere very high', hint: 'Build stairs, or climb the mountain on Wander Isle.' },
];

const all = (cells, want) => { const out = []; for (let i = 0; i < cells.length; i++) if (want(cells[i])) out.push([i % W, Math.floor(i / (W * D)), Math.floor(i / W) % D]); return out; };
const close = (a, b, r) => Math.abs(a[0] - b[0]) <= r && Math.abs(a[2] - b[2]) <= r && Math.abs(a[1] - b[1]) <= 4;
const isLight = (b) => LIGHT[b] > 0 && b !== CRYSTAL;

// Beds with a roof over them and a door and a light near by.
export function cosyHouses(cells) {
  const doors = all(cells, isDoor), lights = all(cells, isLight);
  return all(cells, (b) => isBed(b) && b < 68).filter((bed) => {
    let roof = false;
    for (let y = bed[1] + 1; y < H; y++) if (cube(get(cells, bed[0], y, bed[2]))) roof = true;
    return roof && doors.some((d) => close(d, bed, 8)) && lights.some((l) => close(l, bed, 8));
  }).length;
}
// Walks outward from the animal: if it runs into fence, door or wall everywhere, it is a pen.
export function penned(cells, at) {
  const start = [Math.floor(at.x), Math.round(at.y), Math.floor(at.z)], seen = new Set([start[0] + ',' + start[2]]), queue = [start];
  let fences = 0;
  while (queue.length) {
    if (seen.size > 160) return false;
    const [x, y, z] = queue.pop();
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = x + dx, c = z + dz, key = a + ',' + c;
      if (seen.has(key)) continue;
      if (a < 0 || c < 0 || a >= W || c >= D) return false;
      let stop = false, to = y;
      for (let k = y + 1; k >= y - 1; k--) if (keepsIn(get(cells, a, k, c))) { stop = true; fences++; break; }
      if (stop) continue;
      if (solid(get(cells, a, y, c))) { if (solid(get(cells, a, y + 1, c))) continue; to = y + 1; } else if (!solid(get(cells, a, y - 1, c)) && get(cells, a, y - 1, c) !== WATER) to = y - 1;
      seen.add(key); queue.push([a, to, c]);
    }
  }
  return fences >= 6 && seen.size >= 2;
}
export const picnics = (cells) => all(cells, (b) => b === TABLE).filter(([x, y, z]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dz]) => { const b = get(cells, x + dx, y, z + dz); return b >= CHAIR && b < CHAIR + 4; }).length >= 2).length;
// Flowers with water no more than 3 blocks away.
export const pondFlowers = (cells) => all(cells, (b) => b === FLOWER).filter(([x, y, z]) => {
  for (let dy = -2; dy <= 1; dy++) for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) if (get(cells, x + dx, y + dy, z + dz) === WATER) return true;
  return false;
}).length;
export const lights = (cells) => all(cells, isLight).length;

// What an island has now. An island can start with a cottage or lights, so only what is more than
// it started with counts as hers.
export const countUp = (cells) => ({ house: cosyHouses(cells), picnic: picnics(cells), garden: pondFlowers(cells), glow: lights(cells) });
const NEED = { house: 1, picnic: 1, garden: 6, glow: 6 };
export function finished(cells, start, done, pets = []) {
  const now = countUp(cells), out = Object.keys(NEED).filter((id) => !done.includes(id) && now[id] >= (start[id] || 0) + NEED[id]);
  if (!done.includes('pen') && pets.some((p) => penned(cells, p))) out.push('pen');
  return out;
}
