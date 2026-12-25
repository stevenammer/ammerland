// Seeing through the walker's eyes: where they look, how high they are, which way to start facing.
import { raycast, get, WATER, opaque } from './world.js';

export const EYE = 1.25, REACH = 8;

// Same turning as the outside camera: yaw 0 looks toward -z, and a positive pitch looks down.
export const lookDir = (yaw, pitch) => ({ x: -Math.sin(yaw) * Math.cos(pitch), y: -Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch) });

// The block in the middle of the view, if it is near enough to reach.
export function aim(cells, from, yaw, pitch) {
  const hit = raycast(cells, from, lookDir(yaw, pitch), REACH);
  return hit && hit.t <= REACH ? hit : null;
}

// How high the eyes should be. No bobbing: it does not move with footsteps, and in water it
// holds level with the surface while the body floats up and down.
export function eyeHeight(cells, p, standing = false) {
  if (standing) return p.y + EYE; // on a bank, with water just under the edge
  const x = Math.floor(p.x), z = Math.floor(p.z);
  let y = [0.3, -0.45].map((d) => Math.floor(p.y + d)).find((c) => get(cells, x, c, z) === WATER);
  if (y === undefined) return p.y + EYE;
  while (get(cells, x, y + 1, z) === WATER) y++;
  return Math.max(y + 1.85, p.y + 0.6);
}

// Glide to it, never far enough behind to sink into the ground.
export function follow(cells, p, eye, dt, standing = false) {
  const want = eyeHeight(cells, p, standing);
  const next = Math.max(p.y + 0.6, Math.min(Math.max(p.y + 1.5, want), eye + (want - eye) * Math.min(1, dt * 12)));
  return opaque(get(cells, Math.floor(p.x), Math.floor(next), Math.floor(p.z))) ? p.y + EYE : next;
}

// Start facing somewhere open, turning as little as possible, not with a nose against a wall.
export function openYaw(cells, p, yaw) {
  const from = { x: p.x, y: p.y + EYE, z: p.z };
  let best = yaw, far = -1;
  for (const turn of [0, 1, -1, 2, -2, 3, -3, 4]) {
    const a = yaw + turn * Math.PI / 4;
    const hit = raycast(cells, from, lookDir(a, 0), 6);
    const room = hit && hit.t <= 6 ? hit.t : 6;
    if (room >= 5) return a;
    if (room > far) { far = room; best = a; }
  }
  return best;
}

// ---------- the view from behind ----------
// How far back the camera can go along one angle before something solid is in the way.
function room(cells, target, yaw, pitch, dist) {
  const d = lookDir(yaw, pitch);
  for (let t = 0.75; t <= dist; t += 0.25) {
    if (opaque(get(cells, Math.floor(target.x - d.x * t), Math.floor(target.y - d.y * t), Math.floor(target.z - d.z * t)))) return Math.max(0, t - 0.5);
  }
  return dist;
}
// Can the camera see her feet, middle and head? The target is at shoulder height.
export function seen(cells, target, yaw, pitch, dist) {
  const d = lookDir(yaw, pitch);
  const cam = [target.x - d.x * dist, target.y - d.y * dist, target.z - d.z * dist];
  return [-0.98, -0.5, 0.2].every((up) => {
    const from = [target.x, target.y + up, target.z], step = cam.map((c, i) => c - from[i]);
    const n = Math.ceil(Math.hypot(...step) / 0.1);
    for (let k = 1; k <= n; k++) if (opaque(get(cells, ...from.map((f, i) => Math.floor(f + step[i] * k / n))))) return false;
    return true;
  });
}
// When something is in the way, lift the camera (or lower it, under a roof) or pull it in,
// until the whole friend shows, without ever creeping so close that they fill the screen.
export function behindView(cells, target, yaw, pitch, dist) {
  const enough = Math.min(dist, 6), near = Math.min(dist, 4.5);
  const pitches = [0, 0.2, 0.4, 0.6, 0.8, -0.2].map((more) => Math.max(0.05, Math.min(1.4, pitch + more)));
  for (const far of [dist, enough, near]) {
    for (const p of pitches) {
      const r = Math.min(far, room(cells, target, yaw, p, far));
      if (r >= Math.min(far, near) && seen(cells, target, yaw, p, r)) return { pitch: p, dist: r };
    }
  }
  // Somewhere tight: any angle that still shows all of them, closer in if it has to be.
  for (const far of [near, Math.min(dist, 3.2)]) {
    for (const p of [1.0, 1.2, 1.4, pitch, 0.8, 0.4, 0.05]) {
      const r = room(cells, target, yaw, p, far);
      if (r >= 3.1 && seen(cells, target, yaw, p, r)) return { pitch: p, dist: r };
    }
  }
  // Boxed in: the roomiest angle there is.
  let best = { pitch, dist: 0 };
  for (const p of pitches) {
    const r = room(cells, target, yaw, p, dist);
    if (r > best.dist) best = { pitch: p, dist: r };
  }
  return best;
}
