// Walking around inside a room: which squares of floor are free, and the way round the furniture.
export const HALF_X = 4.6, FRONT = 3.2, BACK = -3.1, CELL = 0.25;
const NX = Math.round(HALF_X * 2 / CELL), NZ = Math.round((FRONT - BACK) / CELL);
const cellX = (x) => Math.max(0, Math.min(NX - 1, Math.floor((x + HALF_X) / CELL)));
const cellZ = (z) => Math.max(0, Math.min(NZ - 1, Math.floor((z - BACK) / CELL)));
const midX = (i) => -HALF_X + (i + 0.5) * CELL, midZ = (j) => BACK + (j + 0.5) * CELL;

// boxes: [{ x0, x1, y0, y1, z0, z1 }]. Rugs and shelves above head height never block.
export function makeFloor(boxes, room = 0.28) {
  const full = new Uint8Array(NX * NZ);
  for (const b of boxes) {
    if (b.y1 < 0.3 || b.y0 > 1.9 || b.x1 - b.x0 > 9 || b.z1 - b.z0 > 6) continue;
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      if (midX(i) > b.x0 - room && midX(i) < b.x1 + room && midZ(j) > b.z0 - room && midZ(j) < b.z1 + room) full[j * NX + i] = 1;
    }
  }
  // Only floor she can really reach from where she starts counts as free.
  const seen = new Uint8Array(NX * NZ), start = nearestFree(full, 0, 2.9);
  const line = [start];
  seen[start] = 1;
  for (let k = 0; k < line.length; k++) for (const n of around(line[k])) if (!full[n] && !seen[n]) { seen[n] = 1; line.push(n); }
  const free = (x, z) => x > -HALF_X && x < HALF_X && z > BACK && z < FRONT && seen[cellZ(z) * NX + cellX(x)] === 1;
  return {
    free, start: { x: midX(start % NX), z: midZ(Math.floor(start / NX)) },
    cells: line.map((c) => ({ x: midX(c % NX), z: midZ(Math.floor(c / NX)) })),
    // Moves as far as it can, sliding along whatever is in the way.
    move(p, dx, dz) {
      const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.12));
      for (let s = 0; s < steps; s++) {
        const x = p.x + dx / steps, z = p.z + dz / steps;
        if (free(x, z)) { p.x = x; p.z = z; } else if (free(x, p.z)) p.x = x; else if (free(p.x, z)) p.z = z;
      }
      return p;
    },
    // Corner points of a walk toward a place, stopping at the closest free floor.
    path(from, to) {
      const a = closest(line, from.x, from.z), b = closest(line, to.x, to.z), back = new Int32Array(NX * NZ).fill(-1), todo = [b];
      back[b] = b;
      for (let k = 0; k < todo.length && back[a] < 0; k++) for (const n of around(todo[k])) if (seen[n] && back[n] < 0) { back[n] = todo[k]; todo.push(n); }
      const out = [];
      for (let c = a; c !== b; c = back[c]) out.push({ x: midX(back[c] % NX), z: midZ(Math.floor(back[c] / NX)) });
      return out;
    },
  };
}
function around(c) {
  const i = c % NX, j = Math.floor(c / NX), out = [];
  if (i) out.push(c - 1); if (i < NX - 1) out.push(c + 1); if (j) out.push(c - NX); if (j < NZ - 1) out.push(c + NX);
  return out;
}
function closest(cells, x, z) {
  let best = cells[0], far = Infinity;
  for (const c of cells) { const d = Math.hypot(midX(c % NX) - x, midZ(Math.floor(c / NX)) - z); if (d < far) { far = d; best = c; } }
  return best;
}
function nearestFree(full, x, z) {
  const cells = [];
  for (let c = 0; c < full.length; c++) if (!full[c]) cells.push(c);
  return cells.length ? closest(cells, x, z) : cellZ(z) * NX + cellX(x);
}
