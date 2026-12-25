// Walking, stepping, jumping, swimming and bouncing. No screen code here.
import { W, H, D, get } from './world.js';
import { WATER, BOUNCE, bumpsOf, cube, solid, OPAQUE } from './blocks.js';

export const RADIUS = 0.28, TALL = 1.35;
const EDGE = [[0, 0, 0, 1, 1, 1]];
function bumps(cells, x, y, z) {
  if (x < 0 || z < 0 || x >= W || z >= D || y < 0) return EDGE; // the edge of the world
  const b = get(cells, x, y, z);
  return b === 0 ? null : bumpsOf(b, (dx, dz) => get(cells, x + dx, y, z + dz));
}
// Everything a body standing there would be touching: the highest top, the lowest underside, or null.
export function touching(cells, px, py, pz, tall = TALL, r = RADIUS) {
  let top = -Infinity, under = Infinity, hop = true;
  for (let y = Math.floor(py + 1e-4); y <= Math.floor(py + tall - 1e-4); y++) for (let z = Math.floor(pz - r); z <= Math.floor(pz + r); z++) for (let x = Math.floor(px - r); x <= Math.floor(px + r); x++) {
    const boxes = bumps(cells, x, y, z);
    if (!boxes) continue;
    for (const b of boxes) {
      if (px + r <= x + b[0] || px - r >= x + b[3] || pz + r <= z + b[2] || pz - r >= z + b[5] || py + 1e-4 >= y + b[4] || py + tall - 1e-4 <= y + b[1]) continue;
      if (y + b[4] > top) top = y + b[4];
      if (y + b[1] < under) under = y + b[1];
      // Only whole blocks and steps are hopped onto by themselves: walking into a fence stops.
      if (boxes === EDGE || !(cube(get(cells, x, y, z)) || b[4] <= 0.5 || boxes.length === 2)) hop = false;
    }
  }
  return top === -Infinity ? null : { top, under, hop };
}
export const inWater = (cells, p) => get(cells, Math.floor(p.x), Math.floor(p.y + 0.3), Math.floor(p.z)) === WATER;

export const makeBody = () => ({ pos: { x: 0, y: 0, z: 0 }, vx: 0, vy: 0, vz: 0, ground: true, air: 0, wants: 0, stride: 0, travelled: 0 });
const RUN = 4.5, SWIM = 2.6, JUMP = 8.1, HOP = 7.1, FALL = 21;

// One moment of moving. wish is how hard and which way she pushes (up to 1 long).
// Returns what happened: { step, landed, jumped, bounced }.
export function moveBody(cells, body, wish, dt, holdJump = false) {
  const did = { step: false, landed: 0, jumped: false, bounced: false };
  const n = Math.max(1, Math.ceil(dt / 0.017));
  for (let i = 0; i < n; i++) small(cells, body, wish, dt / n, holdJump, did);
  return did;
}
function small(cells, body, wish, dt, holdJump, did) {
  const p = body.pos, wet = inWater(cells, p), speed = wet ? SWIM : RUN;
  // Quick to start and stop on the ground, floatier in the air: she goes where she points at once.
  const grip = 1 - Math.exp(-dt * (body.ground ? 16 : wet ? 7 : 5));
  body.vx += (wish.x * speed - body.vx) * grip; body.vz += (wish.z * speed - body.vz) * grip;
  if (!wish.x && !wish.z && Math.hypot(body.vx, body.vz) < 0.05) body.vx = body.vz = 0;
  body.air = body.ground ? 0 : body.air + dt;
  body.wants = Math.max(0, body.wants - dt);
  // A jump asked for a moment early, or a moment after walking off an edge, still counts.
  if ((body.wants > 0 || holdJump) && !wet && body.air < 0.11 && body.vy <= 0.01) { body.vy = JUMP; body.ground = false; body.air = 1; body.wants = 0; did.jumped = true; }

  const pushing = Math.hypot(wish.x, wish.z) > 0.12, was = { x: p.x, z: p.z };
  for (const [axis, v] of [['x', 'vx'], ['z', 'vz']]) {
    if (!body[v]) continue;
    const next = { x: p.x, z: p.z }; next[axis] += body[v] * dt;
    const hit = touching(cells, next.x, p.y, next.z);
    if (!hit) { p[axis] = next[axis]; continue; }
    const rise = hit.top - p.y;
    if (body.ground && rise <= 0.56 && !touching(cells, next.x, hit.top, next.z)) { p.y = hit.top; p[axis] = next[axis]; continue; } // a stair
    // One block is a step: hop up it without having to press anything.
    if (pushing && hit.hop && (body.ground || wet) && rise <= 1.02 + (wet ? 0.3 : 0) && Math.abs(axis === 'x' ? wish.x : wish.z) > 0.25 && !touching(cells, next.x, hit.top, next.z) && !touching(cells, p.x, hit.top, p.z)) { body.vy = Math.max(body.vy, HOP); body.ground = false; body.air = 1; continue; }
    body[v] = 0;
  }
  const went = Math.hypot(p.x - was.x, p.z - was.z);
  body.travelled += went;
  if (body.ground) {
    body.stride += went;
    if (body.stride > 1.55) { body.stride = 0; did.step = true; }
  }

  if (wet && body.vy > 3.7) body.vy -= FALL * 0.5 * dt; // climbing out
  else if (wet) {
    body.vy += ((holdJump || body.wants > 0 ? 3.6 : 1.7) - body.vy) * Math.min(1, dt * 5); // up to the top, faster if she asks
    if (get(cells, Math.floor(p.x), Math.floor(p.y + 0.62), Math.floor(p.z)) !== WATER && !holdJump) body.vy = Math.min(body.vy, 0) - 2 * dt;
  } else body.vy = Math.max(-16, body.vy - FALL * dt);
  const ny = p.y + body.vy * dt, hit = touching(cells, p.x, ny, p.z), stood = body.ground;
  body.ground = false;
  if (!hit) {
    p.y = ny;
    // Going down stairs keeps her feet on them.
    if (stood && body.vy <= 0 && !wet) { const under = touching(cells, p.x, p.y - 0.55, p.z); if (under && under.top <= p.y && !touching(cells, p.x, under.top, p.z)) { p.y = under.top; body.vy = 0; body.ground = true; } }
  } else if (body.vy <= 0) {
    if (hit.top - p.y > 0.6) p.y += 4 * dt; // built on top of herself: pop up out of it
    else {
      const fell = -body.vy, on = get(cells, Math.floor(p.x), Math.floor(hit.top - 0.1), Math.floor(p.z));
      p.y = hit.top; body.vy = 0; body.ground = true;
      if (on === BOUNCE && fell > 1.5) { body.vy = Math.min(13, Math.max(9.5, fell * 1.02)); body.ground = false; body.air = 1; did.bounced = true; } else if (!stood) did.landed = Math.max(did.landed, fell);
    }
  } else { body.vy = 0; if (hit.under - TALL > p.y) p.y = hit.under - TALL; }
}

// Where feet come to rest in a column, looking down from a little above y. barrier means keep out.
export function floorAt(cells, x, y, z, stops) {
  const cx = Math.floor(x), cz = Math.floor(z);
  if (cx < 0 || cz < 0 || cx >= W || cz >= D) return null;
  for (let cy = Math.min(H - 1, Math.floor(y + 1.2)); cy >= 0; cy--) {
    const b = get(cells, cx, cy, cz);
    if (stops && stops(b)) return { y: cy + 3, water: false };
    if (b === WATER) return { y: cy + 0.84, water: true };
    if (!solid(b)) continue;
    if (OPAQUE[b]) return { y: cy + 1, water: false };
    let top = 0;
    for (const box of bumpsOf(b, (dx, dz) => get(cells, cx + dx, cy, cz + dz))) top = Math.max(top, box[4]);
    return { y: cy + top, water: false };
  }
  return null;
}
