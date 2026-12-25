// How a seeker decides, with no drawing in it. No dice: only what was in the picture, how close, how long, and what was heard.

export const SIDE = 36; // the seeker's little picture is this many dots each way
const linear = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92; });
const cube = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
function toLab(data, o, out, i) {
  const r = linear[data[o]], g = linear[data[o + 1]], b = linear[data[o + 2]];
  const x = cube((r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.9505), y = cube(r * 0.2126 + g * 0.7152 + b * 0.0722), z = cube((r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.089);
  out[i] = 116 * y - 16; out[i + 1] = 500 * (x - y); out[i + 2] = 200 * (y - z);
}
const N = SIDE * SIDE, A = new Float32Array(N * 3), B = new Float32Array(N * 3), on = new Uint8Array(N), off = new Float32Array(N);
const BLOCK = 6, W = SIDE / BLOCK, sums = new Float32Array(W * W * 7);
// a: the picture with the hider, b: without. spread: half the angle the picture covers.
// size: how big the hider looks (an angle). fine: how wrong the paint is up close, dot by dot.
// blur: how wrong it is from far away, when small shapes run together. edge: how clear the outline is.
export function compare(a, b, spread) {
  let n = 0, fine = 0, rim = 0, edge = 0;
  sums.fill(0);
  for (let i = 0; i < N; i++) {
    const o = i * 4;
    // Most of the picture is the same wall twice: nothing to work out there.
    if (a[o + 3] > 170 && Math.abs(a[o] - b[o]) + Math.abs(a[o + 1] - b[o + 1]) + Math.abs(a[o + 2] - b[o + 2]) < 16) { on[i] = 0; continue; }
    toLab(a, o, A, i * 3); toLab(b, o, B, i * 3);
    const d = Math.hypot(A[i * 3] - B[i * 3], A[i * 3 + 1] - B[i * 3 + 1], A[i * 3 + 2] - B[i * 3 + 2]), tag = a[i * 4 + 3];
    off[i] = d;
    // Her paint, or anything else of hers that shows: open eyes, a shadow.
    on[i] = (tag > 90 && tag < 170) || d > 12 ? 1 : 0;
  }
  for (let i = 0; i < N; i++) {
    if (!on[i]) continue;
    n++;
    fine += off[i];
    const x = i % SIDE, y = (i / SIDE) | 0, k = (((y / BLOCK) | 0) * W + ((x / BLOCK) | 0)) * 7;
    for (let c = 0; c < 3; c++) { sums[k + c] += A[i * 3 + c]; sums[k + 3 + c] += B[i * 3 + c]; }
    sums[k + 6]++;
    if (!x || !y || x === SIDE - 1 || y === SIDE - 1 || !on[i - 1] || !on[i + 1] || !on[i - SIDE] || !on[i + SIDE]) { rim++; edge += off[i]; }
  }
  if (!n) return { size: 0, fine: 0, blur: 0, edge: 0, rough: 0 };
  let blur = 0;
  for (let k = 0; k < sums.length; k += 7) { const m = sums[k + 6]; if (m) blur += Math.hypot(sums[k] - sums[k + 3], sums[k + 1] - sums[k + 4], sums[k + 2] - sums[k + 5]); }
  return { size: Math.sqrt(n) * 2 * spread / SIDE, fine: fine / n, blur: blur / n, edge: edge / rim, rough: rim / Math.sqrt(n) };
}

const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
// 0 when the hider is part of the wall, 1 when nobody could miss them.
export function standsOut({ size, fine, blur, edge, rough, far }) {
  if (!size) return 0;
  const near = clamp((4.6 - far) / 3.4);          // up close, small mistakes show
  const wrong = blur * (1 - near * 0.35) + fine * near * 0.35 + edge * 0.3 * clamp(rough / 6, 0.7, 1.5);
  // Measured in all eight rooms: a good paint job is 2 to 8 out, plain white on a patterned wall 20 to 60.
  return clamp((wrong - 7) / 14) * clamp(size / 0.2, 0.25, 1);
}
// How bright a hider is in the corner of a seeker's eye. angle: how far off the middle of the look.
export const inEye = (angle) => (angle > 1.05 ? 0 : 1 - 0.55 * clamp(angle / 1.05));
export const HEAR = { run: 4.2, creep: 1.1, whistle: 9 };

// One hider in one seeker's mind.
export const freshDoubt = () => ({ sure: 0, out: 0, tired: 0, seen: 0 });
export const CURIOUS = 0.24;
// seconds: time since the last look that covered this hider. keen: how sharp the seeker is.
export function doubt(d, out, seconds, { keen = 1, moving = 0, angle = 0, staring = false } = {}) {
  const pull = (out + moving * 0.75 * (0.35 + out)) * inEye(angle);
  d.out = out;
  if (pull > 0.03) d.seen += seconds;
  // A wall he has just stared at stays a wall for a while, unless it moves.
  const rate = 0.95 * keen * (d.tired > 0 && !moving ? 0.35 : 1);
  if (pull > 0.11) d.sure += (pull - 0.11) * rate * seconds;
  else d.sure -= (staring ? 0.2 : 0.1) * seconds;
  d.sure = clamp(d.sure);
  return d.sure;
}
export const forget = (d, seconds) => { d.tired = Math.max(0, d.tired - seconds); d.sure = Math.max(0, d.sure - 0.05 * seconds); };

// Places to stop and look, spread over the floor so that no corner is left out.
export function rounds(cells, count, start, rand = Math.random) {
  const stops = [];
  let last = start;
  for (let i = 0; i < count; i++) {
    let best = null, top = -Infinity;
    for (let k = 0; k < 40; k++) {
      const c = cells[Math.floor(rand() * cells.length)];
      const fresh = Math.min(3, ...stops.slice(-4).map((s) => Math.hypot(s.x - c.x, s.z - c.z)));
      const score = fresh - Math.abs(Math.hypot(c.x - last.x, c.z - last.z) - 2.6) * 0.3;
      if (score > top) { top = score; best = c; }
    }
    stops.push(best);
    last = best;
  }
  return stops;
}
const swing = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const PACE = 1.25, STARE = 3, REACH = 1.75;

// A seeker on foot. world: { plan, cells, hiders: () => [...], at(h) -> {x,y,z}, tell(what, data) }.
export function makeHunter(world, { x, z, yaw = 0, keen = 1, pace = 1, rand = Math.random }) {
  const me = { x, z, yaw, pitch: 0, mood: 'enter', t: 0, path: [], stops: rounds(world.cells, 14, { x, z }, rand), next: 0, on: null, minds: new Map(), look: 0, base: yaw, walked: 0, keen, spoke: 0, heard: null };
  me.mind = (h) => { if (!me.minds.has(h)) me.minds.set(h, freshDoubt()); return me.minds.get(h); };
  const go = (to) => { me.path = world.plan.path(me, to); };
  const toward = (p, dt, speed = 4) => {
    const flat = Math.hypot(p.x - me.x, p.z - me.z), off = swing(Math.atan2(p.x - me.x, p.z - me.z) - me.yaw);
    me.yaw += off * Math.min(1, dt * speed);
    me.pitch += (Math.atan2(p.y - 1.5, Math.max(0.4, flat)) - me.pitch) * Math.min(1, dt * speed);
    return Math.abs(off);
  };
  const mood = (name) => { me.mood = name; me.t = 0; me.said = false; };
  const patrol = () => { me.on = null; mood('walk'); go(me.stops[me.next++ % me.stops.length]); };
  // Walks along the path. True once there.
  const step = (dt) => {
    let left = PACE * pace * dt;
    while (left > 0 && me.path.length) {
      const to = me.path[0], far = Math.hypot(to.x - me.x, to.z - me.z), d = Math.min(far, left);
      if (far < 0.02) { me.path.shift(); continue; }
      me.x += (to.x - me.x) / far * d; me.z += (to.z - me.z) / far * d;
      me.walked += d; left -= d;
      if (d === far) me.path.shift();
    }
    const see = me.path[Math.min(3, me.path.length - 1)];
    if (see) { const off = swing(Math.atan2(see.x - me.x, see.z - me.z) - me.yaw); me.yaw += off * Math.min(1, dt * 5); me.pitch += (0 - me.pitch) * Math.min(1, dt * 3); }
    return !me.path.length;
  };
  const flatFar = (p) => Math.hypot(p.x - me.x, p.z - me.z);
  me.hear = (p, how, who) => {
    if (me.mood === 'tag' || flatFar(p) > HEAR[how]) return false;
    if (me.mood === 'check' && me.on !== who) return false;
    me.heard = { x: p.x, y: p.y, z: p.z, who };
    // A whistle is a dare: he comes right over. Feet only make him turn round.
    me.on = null; mood('listen'); go(me.heard);
    if (how === 'creep') me.path = [];
    world.tell('heard', { hunter: me, how });
    return true;
  };
  // What a look told him about one hider.
  me.saw = (h, out, seconds, moving = 0) => {
    const mind = me.mind(h), p = world.at(h), staring = me.on === h;
    const angle = Math.hypot(swing(Math.atan2(p.x - me.x, p.z - me.z) - me.yaw), (Math.atan2(p.y - 1.5, Math.max(0.3, flatFar(p))) - me.pitch) * 0.8);
    doubt(mind, out, seconds, { keen: me.keen, moving, angle: staring ? 0 : angle, staring });
    if (me.mood === 'tag' || me.mood === 'enter') return;
    // From across the room he can only be curious, unless it is as plain as day.
    if (flatFar(p) > REACH + 0.6 && out < 0.6 && !moving) mind.sure = Math.min(mind.sure, 0.9);
    if (mind.sure >= 1) { me.on = h; mood('tag'); world.tell('spot', { hunter: me, hider: h }); return; }
    // Right beside something a tiny bit odd, he stops for a proper look, once.
    const hunch = !mind.hunch && out > 0.02 && flatFar(p) < 2.7 && angle < 0.8;
    if ((mind.sure > CURIOUS || hunch) && !mind.tired && me.mood !== 'check') { mind.hunch = true; me.on = h; mood('check'); go(p); world.tell('curious', { hunter: me, hider: h }); }
  };
  me.sees = (h) => { const p = world.at(h), flat = flatFar(p); return Math.hypot(swing(Math.atan2(p.x - me.x, p.z - me.z) - me.yaw), (Math.atan2(p.y - 1.5, Math.max(0.3, flat)) - me.pitch) * 0.8) < 1.05; };
  me.update = (dt) => {
    me.t += dt;
    for (const m of me.minds.values()) forget(m, dt);
    if (me.on && !world.hiders().includes(me.on)) patrol();
    if (me.mood === 'enter') { if (me.t > 1.2) patrol(); return; }
    if (me.mood === 'walk') { if (step(dt)) { mood('look'); me.base = me.yaw; me.side = rand() < 0.5 ? -1 : 1; world.tell('look', { hunter: me }); } return; }
    if (me.mood === 'look') {
      // Head round one way, then the other, high and then low.
      const k = me.t / 4.4, to = me.base + me.side * Math.sin(k * Math.PI * 2) * 2.1;
      me.yaw += swing(to - me.yaw) * Math.min(1, dt * 5);
      me.pitch += (Math.sin(k * Math.PI * 4) * 0.4 - me.pitch) * Math.min(1, dt * 3);
      if (k >= 1) patrol();
      return;
    }
    if (me.mood === 'listen') {
      const there = me.path.length ? step(dt) || flatFar(me.heard) < 1.6 : true;
      if (there) { me.path = []; toward(me.heard, dt); if (me.t > 1 && (me.wait = (me.wait || 0) + dt) > 2.4) { me.wait = 0; world.tell('nobody', { hunter: me }); patrol(); } }
      return;
    }
    const p = world.at(me.on), mind = me.mind(me.on);
    if (me.mood === 'check') {
      if (me.path.length && flatFar(p) > REACH) { step(dt); toward(p, dt, 6); me.stare = 0; return; }
      me.path = [];
      toward(p, dt, 6);
      if (!me.said) { me.said = true; world.tell('stare', { hunter: me, hider: me.on }); }
      if ((me.stare += dt) > STARE) { mind.tired = 16; mind.sure = Math.min(mind.sure, 0.2); world.tell('fooled', { hunter: me, hider: me.on }); patrol(); }
      return;
    }
    // tag: sure of it now. Walks over and points.
    if (me.path.length && flatFar(p) > REACH && me.t < 5) { step(dt); toward(p, dt, 6); return; }
    if (toward(p, dt, 7) < 0.4 || me.t > 5) { const h = me.on; me.on = null; world.tell('tag', { hunter: me, hider: h }); patrol(); }
  };
  return me;
}

// Stars for a round of hiding. Being cheeky, or fooling someone nose to nose, earns the last one.
export const hidingStars = ({ caught, lasted, fooled, whistles }) => (caught ? (lasted >= 0.5 ? 1 : 0) : 2 + (fooled || whistles ? 1 : 0));
export const PREP = { easy: 100, real: 55 };
export const huntTime = (level) => 60 + level * 5;
export const keenness = (level, easy) => (0.85 + level * 0.07) * (easy ? 0.72 : 1);
export const crewSize = (level) => (level < 2 ? 2 : level < 4 ? 3 : 4);
