// The animals: wandering, coming along when fed, sleeping at night, and having babies.
import * as THREE from '../hide3d/vendor/three.module.js';
import * as G from './world.js';
import { floorAt } from './physics.js';
import { KINDS, build } from './creatures.js';

const SMALL_HERD = ['sproutle', 'sproutle', 'bobbin', 'bobbin', 'puffalo', 'puffalo', 'emberkit'];
const BIG_HERD = [...SMALL_HERD, 'mosslow', 'petalpip', 'petalpip', 'emberkit', 'sproutle'];
export const herdRoom = () => (G.W > 32 ? 14 : 10);
export const SIZE = 1.15, BABY = 0.62;

export const herd = { list: [] };
function freeSpot(cells, wantWater, seed) {
  const w = G.W - 8, d = G.D - 8;
  for (let i = 0; i < 900; i++) {
    const x = 4 + ((seed * 7 + i * 11) % w), z = 4 + ((seed * 13 + i * 5 + Math.floor(i / w)) % d);
    const y = G.topSolid(cells, x, z) + 1, here = G.get(cells, x, y, z);
    if (wantWater ? here === G.WATER : here === G.AIR && y >= G.SEA + 1 && y <= G.SEA + 3 && G.cube(G.get(cells, x, y - 1, z))) return { x: x + 0.5, y, z: z + 0.5 };
  }
  return { x: G.W / 2 + 0.5, y: G.topSolid(cells, G.W / 2, G.D / 2) + 1, z: G.D / 2 + 0.5 };
}
function add(scene, kind, at, hearts, young, i) {
  const mesh = build(kind);
  mesh.position.set(at.x, at.y, at.z);
  mesh.scale.setScalar(young ? BABY : SIZE);
  scene.add(mesh);
  const a = { kind, info: KINDS[kind], mesh, heading: i * 2.1, wait: i * 0.5, walk: 0, jump: 0, met: false, t: i, hearts, young, follow: 0, eating: 0, lift: 0, floor: at.y, asleep: false };
  herd.list.push(a);
  return a;
}
export function fillHerd(scene, cells, saved) {
  for (const a of herd.list) scene.remove(a.mesh);
  herd.list = [];
  const start = (G.W > 32 ? BIG_HERD : SMALL_HERD).map((kind) => [kind, 0, 0]);
  const list = saved && saved.length ? saved.filter(([kind]) => KINDS[kind]) : start;
  list.forEach(([kind, hearts, young], i) => add(scene, kind, freeSpot(cells, KINDS[kind].swim, i + 1), hearts, young, i));
}
export const herdSave = () => herd.list.map((a) => [a.kind, a.hearts, a.young]);

// A new day: little ones grow, and two best friends of one kind may have a baby.
export function newDay(scene) {
  for (const a of herd.list) if (a.young) { a.young--; if (!a.young) a.mesh.scale.setScalar(SIZE); }
  if (herd.list.length >= herdRoom()) return null;
  for (const kind of Object.keys(KINDS)) {
    const best = herd.list.filter((a) => a.kind === kind && a.hearts >= 5 && !a.young);
    if (best.length < 2 || herd.list.some((a) => a.kind === kind && a.young)) continue;
    return add(scene, kind, best[0].mesh.position.clone(), 2, 2, herd.list.length);
  }
  return null;
}

const keepOut = (b) => G.keepsIn(b);
export function moveHerd(dt, cells, you, night) {
  for (const a of herd.list) {
    const p = a.mesh.position, size = a.young ? BABY : SIZE;
    a.t += dt; a.wait -= dt; a.eating = Math.max(0, a.eating - dt);
    const away = you ? Math.hypot(p.x - you.x, p.z - you.z) : 99, level = you && Math.abs(p.y - you.y) < 3;
    a.follow = Math.max(0, a.follow - dt);
    // Someone just fed comes along for a while. Best friends always do.
    const coming = level && !a.eating && away < 14 && (a.follow > 0 || a.hearts >= 5);
    a.asleep = night > 0.8 && !coming && !a.eating && a.jump <= 0;
    if (a.asleep) a.walk = 0;
    else if (coming) {
      if (away > 2.6) { a.heading = Math.atan2(you.x - p.x, you.z - p.z) + Math.sin(a.t * 0.7) * 0.3; a.walk = 0.4; a.wait = 0.4; } else if (a.walk > 0) { a.walk = 0; a.wait = 0.6; }
    } else if (a.wait <= 0) {
      a.walk = a.walk > 0 ? 0 : 1.5 + Math.random() * 3;
      a.wait = a.walk || 1 + Math.random() * 3;
      a.heading += (Math.random() - 0.5) * 3.2;
    }
    const here = floorAt(cells, p.x, p.y, p.z);
    // Too close to her nose: turn and trot off a little.
    if (level && a.jump <= 0 && !a.eating && !a.asleep && away < 1.6) { a.heading = Math.atan2(p.x - you.x, p.z - you.z); a.walk = Math.max(a.walk, 0.4); a.wait = a.walk; }
    if (a.walk > 0) {
      const v = a.info.speed * (coming && away > 5 ? 2.4 : coming ? 1.5 : 1) * dt;
      const nx = p.x + Math.sin(a.heading) * v, nz = p.z + Math.cos(a.heading) * v;
      const next = floorAt(cells, nx + Math.sin(a.heading) * 0.34, p.y, nz + Math.cos(a.heading) * 0.34, keepOut);
      // Swimmers stay where it is wet if they can; walkers keep their feet dry.
      const bad = !next || next.y - p.y > 1.05 || p.y - next.y > 2.1 || (next.water && !a.info.swim) || (a.info.swim && !coming && here && here.water && !next.water);
      if (bad) { a.heading += 2 + Math.random(); a.walk = 0.5; } else { p.x = nx; p.z = nz; }
    }
    if (here) { a.floor = here.y; p.y += (here.y - (here.water ? 0.12 : 0) - p.y) * Math.min(1, dt * 9); }
    a.jump = Math.max(0, a.jump - dt);
    a.lift = a.asleep ? 0 : (a.walk > 0 ? Math.abs(Math.sin(a.t * 7)) * a.info.hop : 0) * 0.5 + (a.jump > 0 ? Math.sin((0.7 - a.jump) / 0.7 * Math.PI) * 0.7 : 0);
    let turn = a.heading - a.mesh.rotation.y;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    a.mesh.rotation.y += turn * Math.min(1, dt * 6);
    // Nodding while they eat, puffing slowly while they sleep.
    a.mesh.rotation.x = a.eating ? 0.25 + Math.sin(a.t * 16) * 0.14 : 0;
    const breath = a.asleep ? 0.84 + Math.sin(a.t * 1.6) * 0.04 : 1 + Math.sin(a.t * 3) * 0.025 + (a.lift > 0.02 ? 0.04 : 0);
    a.mesh.scale.set(size / Math.sqrt(breath), size * breath, size / Math.sqrt(breath));
  }
}
