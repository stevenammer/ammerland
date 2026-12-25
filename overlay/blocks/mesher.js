// Turns one 8x8 column of the world into triangles: only faces you can see, with soft corner
// shading, a baked sun shadow, and shade under roofs and in caves.
import { W, H, D } from './world.js';
import { AIR, WATER, GLASS, GRASS, SNOW, SAND, FLOWER, COUNT, SHAPE, OPAQUE, LIGHT, tilesOf, boxesOf, isDoor } from './blocks.js';

export const CHUNK = 8;
// The pictures: 8 across, each with a border of itself around it so neighbours never bleed in.
export const ATLAS_COLS = 8, ATLAS_ROWS = 8, TILE = 128, GUTTER = 8;
const TOP = new Uint8Array(COUNT), SIDE = new Uint8Array(COUNT), UNDER = new Uint8Array(COUNT);
for (let b = 1; b < COUNT; b++) [TOP[b], SIDE[b], UNDER[b]] = tilesOf(b);

// normal, then four corners counter-clockwise seen from outside, with their picture corners.
const FACES = [
  { n: [0, 1, 0], c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], shade: 1 },
  { n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], shade: 0.55 },
  { n: [0, 0, 1], c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], shade: 0.9 },
  { n: [0, 0, -1], c: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], shade: 0.78 },
  { n: [1, 0, 0], c: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], shade: 0.84 },
  { n: [-1, 0, 0], c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], shade: 0.72 },
];
export const SUN = [0.45, 0.8, 0.4];

// The same number for the same spot every time, for little differences between one block and the next.
export const speckle = (x, z, k = 0) => { let h = (x * 374761393 + z * 668265263 + k * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// The highest block in each column that stops the light.
export function findRoofs(cells) {
  const roof = new Int8Array(W * D);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) roof[x + W * z] = roofAt(cells, x, z);
  return roof;
}
export function roofAt(cells, x, z) {
  for (let y = H - 1; y >= 0; y--) if (OPAQUE[cells[x + W * (z + D * y)]]) return y;
  return -1;
}
export function findLamps(cells) {
  const lamps = [];
  for (let i = 0; i < cells.length; i++) if (LIGHT[cells[i]]) lamps.push([i % W + 0.5, Math.floor(i / (W * D)) + 0.5, Math.floor(i / W) % D + 0.5, LIGHT[cells[i]]]);
  return lamps;
}

// Room to write a piece in. It grows when it has to and is used again for the next piece.
class Bag {
  constructor(size) { this.size = 0; this.make(size); }
  make(size) {
    const old = this.position;
    this.position = new Float32Array(size * 12); this.normal = new Int8Array(size * 16); this.uv = new Uint16Array(size * 8);
    this.color = new Uint8Array(size * 16); this.glow = new Uint8Array(size * 16); this.flip = new Uint8Array(size);
    if (old) return old;
  }
  room() {
    if (this.size < this.flip.length) return;
    const was = { ...this };
    this.make(this.flip.length * 2);
    for (const k of ['position', 'normal', 'uv', 'color', 'glow', 'flip']) this[k].set(was[k]);
  }
  take() {
    const n = this.size, index = new Uint16Array(n * 6);
    for (let i = 0, k = 0, v = 0; i < n; i++, v += 4) {
      // Split along the brighter diagonal so corner shading has no creases.
      const s = this.flip[i];
      index[k++] = v + s; index[k++] = v + 1 + s; index[k++] = v + 2 + s; index[k++] = v + s; index[k++] = v + 2 + s; index[k++] = v + (3 + s) % 4;
    }
    this.size = 0;
    return { count: n, position: this.position.slice(0, n * 12), normal: this.normal.slice(0, n * 16), uv: this.uv.slice(0, n * 8), color: this.color.slice(0, n * 16), glow: this.glow.slice(0, n * 16), index };
  }
}
const land = new Bag(3000), wet = new Bag(600);

const U0 = GUTTER / TILE / ATLAS_COLS, US = (1 - 2 * GUTTER / TILE) / ATLAS_COLS;
const p4 = new Float32Array(12), t4 = new Float32Array(8), s4 = new Float32Array(4), g4 = new Float32Array(4);
// Writes one square. p4 holds its corners, t4 its picture corners, s4 how bright and g4 how lamplit each is.
function put(bag, nx, ny, nz, tile, r, g, b, inner, sway0 = 0, sway1 = 0, tall = 0) {
  bag.room();
  r = Math.min(1, r); g = Math.min(1, g); b = Math.min(1, b);
  const i = bag.size++, col = (tile % ATLAS_COLS) / ATLAS_COLS + U0, row = 1 - (Math.floor(tile / ATLAS_COLS) + 1) / ATLAS_ROWS + U0;
  for (let k = 0; k < 4; k++) {
    const p = i * 12 + k * 3, q = i * 16 + k * 4, u = i * 8 + k * 2, s = Math.min(1, s4[k]) * 255;
    bag.position[p] = p4[k * 3]; bag.position[p + 1] = p4[k * 3 + 1]; bag.position[p + 2] = p4[k * 3 + 2];
    bag.normal[q] = nx * 127; bag.normal[q + 1] = ny * 127; bag.normal[q + 2] = nz * 127;
    bag.uv[u] = (col + t4[k * 2] * US) * 65535; bag.uv[u + 1] = (row + t4[k * 2 + 1] * US) * 65535;
    bag.color[q] = s * r; bag.color[q + 1] = s * g; bag.color[q + 2] = s * b; bag.color[q + 3] = 255;
    bag.glow[q] = Math.min(1, g4[k]) * 255; bag.glow[q + 1] = inner * 255; bag.glow[q + 2] = (k > 1 ? sway1 : sway0) * 255; bag.glow[q + 3] = (k > 1 ? tall : 0) * 255;
  }
  bag.flip[i] = s4[0] + s4[2] >= s4[1] + s4[3] ? 0 : 1;
}

export function buildChunk(cells, cx, cz, lamps = findLamps(cells), roof = findRoofs(cells)) {
  const area = W * D, x0 = cx * CHUNK, z0 = cz * CHUNK;
  const at = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= D ? AIR : cells[x + W * z + area * y]);
  const near = lamps.filter((l) => l[0] > x0 - 8 && l[0] < x0 + CHUNK + 8 && l[2] > z0 - 8 && l[2] < z0 + CHUNK + 8);
  const lit = (x, y, z) => {
    let best = 0;
    for (let i = 0; i < near.length; i++) {
      const l = near[i], dx = l[0] - x, dy = l[1] - y, dz = l[2] - z, d = dx * dx + dy * dy + dz * dz;
      if (d < 64) { const v = (1 - Math.sqrt(d) / 8) * l[3]; if (v > best) best = v; }
    }
    return best;
  };
  const shadow = (x, y, z) => {
    for (let t = 0.6; t < 16; t += 0.55) {
      const py = Math.floor(y + SUN[1] * t);
      if (py >= H) return 0;
      const px = Math.floor(x + SUN[0] * t), pz = Math.floor(z + SUN[2] * t);
      if (px >= W || pz >= D || px < 0 || pz < 0) return 0;
      if (roof[px + W * pz] >= py && OPAQUE[cells[px + W * pz + area * py]]) return 1;
    }
    return 0;
  };
  // Shadows on the ground are shared between neighbours, which gives them soft edges.
  const memo = new Map();
  const onTop = (x, y, z) => {
    if (x < 0 || z < 0 || x >= W || z >= D || OPAQUE[at(x, y + 1, z)] || !SHAPE[at(x, y, z)]) return -1;
    const key = x + 1 + (W + 2) * (z + 1 + (D + 2) * y);
    let s = memo.get(key);
    if (s === undefined) memo.set(key, s = shadow(x + 0.5, y + 1.05, z + 0.5));
    return s;
  };
  // How much sky is overhead: 1 out in the open, less under a roof, least deep in a cave.
  const sky = (x, y, z) => {
    let open = 0;
    for (let dz = -2; dz <= 2; dz += 2) for (let dx = -2; dx <= 2; dx += 2) {
      const px = x + dx, pz = z + dz;
      if (px < 0 || pz < 0 || px >= W || pz >= D || roof[px + W * pz] <= y) open += dx || dz ? 1 : 3;
    }
    return Math.min(1, open / 7);
  };

  for (let y = 0; y < H; y++) for (let z = z0; z < z0 + CHUNK; z++) for (let x = x0; x < x0 + CHUNK; x++) {
    const b = cells[x + W * z + area * y];
    if (b === AIR) continue;
    const shape = SHAPE[b];
    if (shape === 2) { cross(x, y, z, b === FLOWER ? [14, 44, 45][Math.floor(speckle(x, z) * 3)] : TOP[b], b === FLOWER ? 0.52 : 0.42, 0.2 + speckle(x, z, 3) * 0.12); continue; }
    if (shape === 3) { made(x, y, z, b); continue; }
    if ((b === GRASS || b === SAND) && at(x, y + 1, z) === AIR && y > 1) {
      // Tufts, daisies and shells: only drawn, never in the way and never saved.
      const h = speckle(x, z, y);
      if (b === GRASS && h < 0.3) cross(x, y + 1, z, h < 0.045 ? 52 : 51, h < 0.045 ? 0.24 : 0.2 + h * 0.5, 0.3);
      else if (b === SAND && h < 0.05) cross(x, y + 1, z, 53, 0.16, 0.36);
    }
    const water = b === WATER;
    for (let f = 0; f < 6; f++) {
      const face = FACES[f], n = face.n, nx = x + n[0], ny = y + n[1], nz = z + n[2], other = at(nx, ny, nz);
      if (OPAQUE[other] || (water && (other === WATER || f === 1)) || (b === GLASS && other === GLASS)) continue;
      // The sea carries on past the edge of the world, so no walls of water there.
      if (water && f > 1 && (nx < 0 || nz < 0 || nx >= W || nz >= D)) continue;
      if (y === 0 && f === 1) continue;
      const bag = water || b === GLASS ? wet : land, top = water && other !== WATER ? 0.84 : 1;
      const light = LIGHT[b], open = light ? 1 : sky(nx, ny, nz), dark = light || water || f === 1 || f === 0 ? 0 : shadow(x + 0.5 + n[0] * 0.55, y + 0.5, z + 0.5 + n[2] * 0.55);
      for (let i = 0; i < 4; i++) {
        const c = face.c[i];
        p4[i * 3] = x + c[0]; p4[i * 3 + 1] = y + (c[1] ? top : 0); p4[i * 3 + 2] = z + c[2];
        t4[i * 2] = i === 1 || i === 2 ? 1 : 0; t4[i * 2 + 1] = i > 1 ? 1 : 0;
        let ao = 0, dim = dark;
        if (bag === land && !light) {
          const du = c[0] ? 1 : -1, dv = c[1] ? 1 : -1, dw = c[2] ? 1 : -1;
          let s1, s2, s3;
          if (f < 2) { s1 = OPAQUE[at(x + du, ny, z)]; s2 = OPAQUE[at(x, ny, z + dw)]; s3 = OPAQUE[at(x + du, ny, z + dw)]; }
          else if (f < 4) { s1 = OPAQUE[at(x + du, y, nz)]; s2 = OPAQUE[at(x, y + dv, nz)]; s3 = OPAQUE[at(x + du, y + dv, nz)]; }
          else { s1 = OPAQUE[at(nx, y + dv, z)]; s2 = OPAQUE[at(nx, y, z + dw)]; s3 = OPAQUE[at(nx, y + dv, z + dw)]; }
          ao = s1 && s2 ? 3 : s1 + s2 + s3;
          if (f === 0) {
            let sum = 0, many = 0;
            for (let k = 0; k < 4; k++) { const v = onTop(x + (k & 1 ? du : 0), y, z + (k & 2 ? dw : 0)); if (v >= 0) { sum += v; many++; } }
            dim = many ? sum / many : 0;
          }
        }
        s4[i] = light ? 1 : face.shade * (1 - ao * 0.13) * (1 - dim * 0.3) * (0.42 + 0.58 * open);
        g4[i] = light ? 1 : near.length ? lit(x + c[0] + n[0] * 0.3, y + c[1] + n[1] * 0.3, z + c[2] + n[2] * 0.3) : 0;
      }
      let tile = f === 0 ? TOP[b] : f === 1 ? UNDER[b] : SIDE[b], r = 1, g = 1, bl = 1;
      // Grass and snow show their green or white fringe only when open to the sky side.
      if ((b === GRASS || b === SNOW) && f > 1 && OPAQUE[at(x, y + 1, z)]) tile = 2;
      // Stacked snow is snow all through: snow friends are white.
      if (b === SNOW && f > 1 && (at(x, y + 1, z) === SNOW || at(x, y - 1, z) === SNOW)) tile = 10;
      // Meadows are never one flat green, nor beaches one flat yellow.
      if ((b === GRASS || b === SAND) && f === 0) {
        const v = Math.sin(x * 0.55 + 2) * Math.cos(z * 0.47) * 0.5 + Math.sin((x - z) * 0.23) * 0.5, one = (speckle(x, z, 7) - 0.5) * 0.06;
        r = 0.86 + v * 0.1 + one; g = 0.9 + v * 0.03 + one; bl = 0.84 - v * 0.12 + one;
      } else if (f > 1 || b === 3) { r = g = bl = 0.95 + speckle(x + y * 7, z + f, 5) * 0.05; }
      put(bag, n[0], n[1], n[2], tile, r, g, bl, light ? 1 : 1 - open);
    }
  }
  return { solid: land.take(), water: wet.take() };

  // Two crossed pictures standing on the ground, swaying a little.
  function cross(x, y, z, tile, tall, inset) {
    const glow = near.length ? lit(x + 0.5, y + 0.4, z + 0.5) : 0, open = sky(x, y, z), s = (0.5 + 0.5 * open) * (1 - 0.28 * shadow(x + 0.5, y + 0.3, z + 0.5));
    const jx = (speckle(x, z, 1) - 0.5) * 0.3, jz = (speckle(x, z, 2) - 0.5) * 0.3, a = inset, c = 1 - inset;
    for (let k = 0; k < 4; k++) {
      const back = k > 1, one = k % 2 === 0 ? [a, a, c, c] : [a, c, c, a], [ax, az, bx, bz] = back ? [one[2], one[3], one[0], one[1]] : one;
      const px = [ax, bx, bx, ax], pz = [az, bz, bz, az];
      for (let i = 0; i < 4; i++) {
        p4[i * 3] = x + px[i] + jx; p4[i * 3 + 1] = y + (i > 1 ? tall : 0); p4[i * 3 + 2] = z + pz[i] + jz;
        t4[i * 2] = i === 1 || i === 2 ? 1 : 0; t4[i * 2 + 1] = i > 1 ? 1 : 0;
        s4[i] = i > 1 ? s : s * 0.8; g4[i] = glow;
      }
      put(land, 0, 1, 0, tile, 1, 1, 1, 1 - open, 0, 1, tall);
    }
  }
  // Furniture, fences, stairs: each made of a few boxes.
  function made(x, y, z, b) {
    const boxes = boxesOf(b, (dx, dz) => at(x + dx, y, z + dz)), light = LIGHT[b] ? 1 : 0, open = sky(x, y, z);
    const dim = light ? 0 : shadow(x + 0.5, y + 0.6, z + 0.5), base = (1 - dim * 0.26) * (0.42 + 0.58 * open);
    for (const box of boxes) for (let f = 0; f < 6; f++) {
      const face = FACES[f], n = face.n, axis = f < 2 ? 1 : f < 4 ? 2 : 0, out = f % 2 === 0;
      const edge = box[axis + (out ? 3 : 0)];
      // A side flush against a whole block can't be seen.
      if (edge === (out ? 1 : 0) && OPAQUE[at(x + n[0], y + n[1], z + n[2])]) continue;
      const glow = light || (near.length ? lit(x + 0.5 + n[0] * 0.4, y + (box[1] + box[4]) / 2, z + 0.5 + n[2] * 0.4) : 0);
      const tile = f === 0 ? box[6] : f === 1 ? box[8] : box[7], self = light && tile !== 50 ? 1 : 0;
      for (let i = 0; i < 4; i++) {
        const c = face.c[i], lx = c[0] ? box[3] : box[0], ly = c[1] ? box[4] : box[1], lz = c[2] ? box[5] : box[2];
        p4[i * 3] = x + lx; p4[i * 3 + 1] = y + ly; p4[i * 3 + 2] = z + lz;
        // The picture is laid over the whole cell and each box shows its own part of it.
        t4[i * 2] = f < 2 ? lx : f === 2 ? lx : f === 3 ? 1 - lx : f === 4 ? 1 - lz : lz;
        t4[i * 2 + 1] = f < 2 ? 1 - lz : ly;
        if (isDoor(b) && ((b - 48) & 1) === 0 && f === 3) t4[i * 2] = lx;
        s4[i] = self ? 1 : face.shade * base * (c[1] ? 1 : 0.88);
        g4[i] = glow;
      }
      put(land, n[0], n[1], n[2], tile, 1, 1, 1, self || 1 - open);
    }
  }
}
