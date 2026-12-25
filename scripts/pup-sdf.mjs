// Soft shapes melted into one skin: a few rounded lumps go in, one seamless mesh comes out,
// already tied to the bones each lump belongs to.

export const ball = (bone, c, r, k) => ({ bone, c, r: Array.isArray(r) ? r : [r, r, r], k, round: true });
export const limb = (bone, a, b, ra, rb, k) => ({ bone, a, b, ra, rb, k });

function far(s, x, y, z) {
  if (s.round) {
    let dx = x - s.c[0], dy = y - s.c[1], dz = z - s.c[2];
    if (s.tilt) { const c = Math.cos(s.tilt), n = Math.sin(s.tilt), t = dx * c + dy * n; dy = dy * c - dx * n; dx = t; }
    const [a, b, c] = s.r, k0 = Math.hypot(dx / a, dy / b, dz / c), k1 = Math.hypot(dx / (a * a), dy / (b * b), dz / (c * c));
    return k1 < 1e-6 ? -Math.min(a, b, c) : (k0 * (k0 - 1)) / k1;
  }
  const [ax, ay, az] = s.a, bx = s.b[0] - ax, by = s.b[1] - ay, bz = s.b[2] - az, px = x - ax, py = y - ay, pz = z - az;
  const t = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (s.ra + (s.rb - s.ra) * t);
}
export function field(shapes) {
  return (x, y, z) => {
    let d = 9;
    for (const s of shapes) {
      const e = far(s, x, y, z), k = s.k || 0.1, h = Math.max(k - Math.abs(d - e), 0) / k;
      d = Math.min(d, e) - h * h * k * 0.25;
    }
    return d;
  };
}
function bounds(shapes, pad) {
  const lo = [9, 9, 9], hi = [-9, -9, -9];
  const grow = (p, r) => { for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i] - (r[i] ?? r)); hi[i] = Math.max(hi[i], p[i] + (r[i] ?? r)); } };
  for (const s of shapes) if (s.round) { const m = s.tilt ? Math.max(...s.r) : 0; grow(s.c, m ? [m, m, m] : s.r); } else { grow(s.a, s.ra); grow(s.b, s.rb); }
  return [lo.map((v) => v - pad), hi.map((v) => v + pad)];
}

// Surface nets: one corner per cell the skin passes through, joined up into quads.
export function skin(shapes, cell, bones) {
  const f = field(shapes), [lo, hi] = bounds(shapes, cell * 2), n = lo.map((v, i) => Math.ceil((hi[i] - v) / cell) + 1);
  const [nx, ny, nz] = n, grid = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) grid[at(i, j, k)] = f(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
  const ids = new Int32Array(grid.length).fill(-1), pos = [], index = [];
  const E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]], v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let inside = 0;
    for (let c = 0; c < 8; c++) { v[c] = grid[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; if (v[c] < 0) inside++; }
    if (!inside || inside === 8) continue;
    let x = 0, y = 0, z = 0, m = 0;
    for (const [a, b] of E) {
      if (v[a] < 0 === v[b] < 0) continue;
      const t = v[a] / (v[a] - v[b]), mix = (p, q) => p + (q - p) * t;
      x += mix(a & 1, b & 1); y += mix((a >> 1) & 1, (b >> 1) & 1); z += mix(a >> 2, b >> 2); m++;
    }
    ids[at(i, j, k)] = pos.length / 3;
    pos.push(lo[0] + (i + x / m) * cell, lo[1] + (j + y / m) * cell, lo[2] + (k + z / m) * cell);
  }
  const quad = (a, b, c, d, flip) => { if (flip) index.push(a, c, b, a, d, c); else index.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const here = grid[at(i, j, k)] < 0;
    if (here !== grid[at(i + 1, j, k)] < 0) quad(ids[at(i, j - 1, k - 1)], ids[at(i, j, k - 1)], ids[at(i, j, k)], ids[at(i, j - 1, k)], !here);
    if (here !== grid[at(i, j + 1, k)] < 0) quad(ids[at(i - 1, j, k - 1)], ids[at(i - 1, j, k)], ids[at(i, j, k)], ids[at(i, j, k - 1)], !here);
    if (here !== grid[at(i, j, k + 1)] < 0) quad(ids[at(i - 1, j - 1, k)], ids[at(i, j - 1, k)], ids[at(i, j, k)], ids[at(i - 1, j, k)], !here);
  }
  const count = pos.length / 3, nor = new Float32Array(pos.length), who = new Uint16Array(count * 4), much = new Float32Array(count * 4), e = cell * 0.35;
  for (let p = 0; p < count; p++) {
    const o = p * 3;
    let gx, gy, gz;
    // Slide each corner onto the true surface, so nothing looks faceted.
    for (let pass = 0; pass < 3; pass++) {
      const x = pos[o], y = pos[o + 1], z = pos[o + 2];
      gx = f(x + e, y, z) - f(x - e, y, z); gy = f(x, y + e, z) - f(x, y - e, z); gz = f(x, y, z + e) - f(x, y, z - e);
      const len = Math.hypot(gx, gy, gz) || 1; gx /= len; gy /= len; gz /= len;
      if (pass < 2) { const d = Math.max(-cell, Math.min(cell, f(x, y, z))) * 0.9; pos[o] -= gx * d; pos[o + 1] -= gy * d; pos[o + 2] -= gz * d; }
    }
    nor.set([gx, gy, gz], o);
    const sum = new Map();
    let near = 9;
    const all = shapes.map((s) => { const d = far(s, pos[o], pos[o + 1], pos[o + 2]); near = Math.min(near, d); return d; });
    shapes.forEach((s, i) => { const w = Math.exp(-(all[i] - near) * (s.stiff || 13)); if (w > 0.02) sum.set(s.bone, Math.max(sum.get(s.bone) || 0, w)); });
    const top = [...sum].sort((a, b) => b[1] - a[1]).slice(0, 4), total = top.reduce((s, t) => s + t[1], 0);
    top.forEach(([bone, w], i) => { who[p * 4 + i] = bones.indexOf(bone); much[p * 4 + i] = w / total; });
  }
  return { pos: new Float32Array(pos), nor, who, much, index };
}

