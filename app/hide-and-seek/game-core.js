export const ARENA = { minX: -10, maxX: 10, minZ: -8, maxZ: 8 };
export const PAINTS = [
  { id: 'fern', name: 'Fern green', color: '#4e9b69', rgb: [78, 155, 105], zone: 'leafy' },
  { id: 'rose', name: 'Rose petal', color: '#e985aa', rgb: [233, 133, 170], zone: 'flower' },
  { id: 'violet', name: 'Blueberry', color: '#8278ce', rgb: [130, 120, 206], zone: 'flower' },
  { id: 'sun', name: 'Sunshine', color: '#e9be55', rgb: [233, 190, 85], zone: 'leafy' },
];
export const COVER = [
  { id: 'fern-patch', name: 'Fern patch', x: -6, z: -4, radius: 1.55, rgb: [76, 143, 91], zone: 'leafy' },
  { id: 'berry-bush', name: 'Berry bush', x: 6.5, z: -5, radius: 1.45, rgb: [166, 103, 161], zone: 'flower' },
  { id: 'rose-arch', name: 'Rose arch', x: -6.7, z: 3.8, radius: 1.4, rgb: [218, 119, 153], zone: 'flower' },
  { id: 'sunflower-bed', name: 'Sunflower bed', x: 6.5, z: 4, radius: 1.55, rgb: [218, 177, 77], zone: 'leafy' },
  { id: 'mossy-log', name: 'Mossy log', x: 0, z: -6, radius: 1.4, rgb: [112, 139, 92], zone: 'leafy' },
];
export const OBSTACLES = [
  { x: -6, z: -4, w: 1.2, d: 1.1, h: 1.1 }, { x: 6.5, z: -5, w: 1.5, d: 1.1, h: 1.15 },
  { x: -6.7, z: 3.8, w: 1.3, d: 1.0, h: 1.4 }, { x: 6.5, z: 4, w: 1.4, d: 1.1, h: 1.15 },
  { x: 0, z: -6, w: 2.5, d: 0.7, h: 1.0 },
  { x: -2.8, z: 0, w: 0.75, d: 3.5, h: 1.4 }, { x: 3, z: 0, w: 0.8, d: 3.2, h: 1.35 },
  { x: 0, z: 3.6, w: 3.4, d: 0.65, h: 1.15 },
  { x: -2, z: -5.5, w: 1.0, d: 1.0, h: 2.8 }, { x: 3.6, z: -4.5, w: 1.0, d: 1.0, h: 2.6 },
  { x: -3.8, z: 5.4, w: 1.0, d: 1.0, h: 2.8 }, { x: 3.5, z: 5.5, w: 1.0, d: 1.0, h: 2.6 },
];
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
export function nearestCover(x, z) {
  return COVER.reduce((best, spot) => {
    const d = Math.hypot(x - spot.x, z - spot.z);
    return !best || d < best.distance ? { ...spot, distance: d, inside: d <= spot.radius } : best;
  }, null);
}
export function paintMatch(paintId, spot = null) {
  const paint = PAINTS.find(p => p.id === paintId);
  if (!paint) return 0;
  if (!spot) return 0.5;
  const rgbDistance = Math.hypot(...paint.rgb.map((c, i) => c - spot.rgb[i])) / 441.7;
  const zoneBonus = paint.zone === spot.zone ? 0.18 : 0;
  return Math.max(0, Math.min(1, 1 - rgbDistance + zoneBonus));
}
export function lineOfSight(from, to, obstacles = OBSTACLES) {
  const dx = to.x - from.x, dz = to.z - from.z;
  const distance = Math.hypot(dx, dz);
  if (!distance) return true;
  for (let t = 0.06; t < 0.96; t += 0.035) {
    const x = from.x + dx * t, z = from.z + dz * t;
    const rayY = (from.y ?? 1.05) + ((to.y ?? 0.92) - (from.y ?? 1.05)) * t;
    if (obstacles.some(o => Math.abs(x - o.x) < o.w / 2 && Math.abs(z - o.z) < o.d / 2 && rayY < o.h)) return false;
  }
  return true;
}
export function isSafeHome(x, z) { return Math.hypot(x, z - 6.1) <= .72; }
export function canSeekerSee(seeker, hider, heading, paintId, obstacles = OBSTACLES, { hidden = false } = {}) {
  if (isSafeHome(hider.x, hider.z)) return false;
  const dx = hider.x - seeker.x, dz = hider.z - seeker.z;
  const distance = Math.hypot(dx, dz);
  const cover = nearestCover(hider.x, hider.z);
  const camouflage = paintMatch(paintId, cover);
  const range = 5 + (1 - camouflage) * 2.2;
  if (distance > range) return false;
  const angle = Math.atan2(dx, dz);
  const delta = Math.atan2(Math.sin(angle - heading), Math.cos(angle - heading));
  if (Math.abs(delta) > Math.PI * 0.30) return false;
  if (!lineOfSight({ ...seeker, y: 1.05 }, { ...hider, y: 0.9 }, obstacles)) return false;
  return !(hidden && cover.inside && camouflage >= 0.9 && distance > 2.25);
}
export function moveWithinArena(position, dx, dz, speed = 1, obstacles = OBSTACLES) {
  const collides = p => obstacles.some(o => Math.abs(p.x - o.x) < o.w / 2 + 0.34 && Math.abs(p.z - o.z) < o.d / 2 + 0.34);
  const xOnly = { x: clamp(position.x + dx * speed, ARENA.minX, ARENA.maxX), z: position.z };
  const afterX = collides(xOnly) ? position : xOnly;
  const zOnly = { x: afterX.x, z: clamp(position.z + dz * speed, ARENA.minZ, ARENA.maxZ) };
  return collides(zOnly) ? afterX : zOnly;
}

export function findPath(start, goal, obstacles = OBSTACLES, step = 0.5) {
  const cols = Math.round((ARENA.maxX - ARENA.minX) / step) + 1;
  const rows = Math.round((ARENA.maxZ - ARENA.minZ) / step) + 1;
  const id = (x, z) => z * cols + x;
  const pos = i => ({ x: ARENA.minX + (i % cols) * step, z: ARENA.minZ + Math.floor(i / cols) * step });
  const isFree = (x, z) => {
    if (x < 0 || x >= cols || z < 0 || z >= rows) return false;
    const p = pos(id(x, z));
    return !obstacles.some(o => Math.abs(p.x - o.x) < o.w / 2 + .38 && Math.abs(p.z - o.z) < o.d / 2 + .38);
  };
  const nearest = p => {
    const bx = Math.round((p.x - ARENA.minX) / step), bz = Math.round((p.z - ARENA.minZ) / step);
    let best = null;
    for (let radius = 0; radius < Math.max(cols, rows) && best === null; radius++) {
      for (let z = bz - radius; z <= bz + radius; z++) for (let x = bx - radius; x <= bx + radius; x++) {
        if (Math.abs(x - bx) !== radius && Math.abs(z - bz) !== radius) continue;
        if (isFree(x, z)) { best = id(x, z); break; }
      }
    }
    return best;
  };
  const begin = nearest(start), finish = nearest(goal);
  if (begin === null || finish === null) return [goal];
  const parent = new Int32Array(cols * rows); parent.fill(-1);
  const seen = new Uint8Array(cols * rows), queue = new Int32Array(cols * rows);
  let head = 0, tail = 0; queue[tail++] = begin; seen[begin] = 1;
  const dirs = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
  while (head < tail && !seen[finish]) {
    const current = queue[head++], x = current % cols, z = Math.floor(current / cols);
    for (const [dx,dz] of dirs) {
      const nx = x + dx, nz = z + dz;
      if (nx < 0 || nx >= cols || nz < 0 || nz >= rows || !isFree(nx,nz)) continue;
      const next = id(nx,nz); if (seen[next]) continue;
      if (dx && dz && (!isFree(x + dx,z) || !isFree(x,z + dz))) continue;
      seen[next] = 1; parent[next] = current; queue[tail++] = next;
    }
  }
  if (!seen[finish]) return [goal];
  const route = []; for (let cursor = finish; cursor !== begin; cursor = parent[cursor]) route.push(pos(cursor));
  route.reverse(); return route.length ? route : [goal];
}
