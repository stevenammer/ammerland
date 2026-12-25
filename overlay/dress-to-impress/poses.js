// How she stands, walks and poses. Angles in radians; each pose is blended in over whatever she was doing.
const PI = Math.PI;
// arm/elbow: [x, y, z] for the left (L) and right (R); z lifts the left arm out when negative.
export const POSES = {
  hip: { L: [0.15, 0, -0.82], eL: [-0.12, 0, 1.75], hipZ: -0.09, hipX: 0.035, headZ: 0.1, legR: [0.02, 0, 0.09], legL: [-0.05, 0, 0.02] },
  peace: { R: [-0.35, 0, 0.62], eR: [-0.35, 0, 2.2], L: [0.15, 0, -0.75], eL: [-0.1, 0, 1.7], hipZ: 0.07, hipX: -0.03, headZ: -0.14, kneeL: 0.5, legL: [0.1, 0, 0] },
  heart: { L: [0, 0, -2.45], eL: [0, 0, -1.12], R: [0, 0, 2.45], eR: [0, 0, 1.12], headZ: 0.1, hipZ: 0.05 },
  blow: { R: [-1.05, 0, 0.1], eR: [-1.45, 0, -0.35], L: [0.15, 0, -0.75], eL: [-0.1, 0, 1.7], headX: 0.06, headZ: -0.1, hipZ: -0.07 },
  hero: { L: [0.1, 0, -0.85], eL: [-0.15, 0, 1.72], R: [0.1, 0, 0.85], eR: [-0.15, 0, -1.72], legL: [0, 0, -0.17], legR: [0, 0, 0.17], headX: -0.1, drop: 0.012 },
  star: { L: [0, 0, -2.25], eL: [0, 0, -0.1], R: [0, 0, 2.25], eR: [0, 0, 0.1], legL: [0, 0, -0.3], legR: [0, 0, 0.3], headX: -0.08, drop: 0.035 },
  curtsy: { L: [0.1, 0, -0.62], eL: [-0.5, 0, 0.35], R: [0.1, 0, 0.62], eR: [-0.5, 0, -0.35], legL: [-0.42, 0, 0.04], kneeL: 0.62, legR: [0.32, 0, 0.0], kneeR: 0.4, headX: 0.26, spineX: 0.1, drop: 0.08 },
  disco: { R: [-0.1, 0, 2.62], eR: [0, 0, 0.05], L: [0.15, 0, -0.82], eL: [-0.12, 0, 1.75], hipZ: -0.12, hipX: 0.04, headZ: -0.12, headY: 0.3, legL: [0, 0, -0.16] },
  shy: { L: [-0.62, 0, 0.12], eL: [-0.75, 0, 0.5], R: [-0.62, 0, -0.12], eR: [-0.75, 0, -0.5], headZ: 0.2, headX: 0.08, legL: [0, 0, 0.06], kneeL: 0.3 },
  wave: { R: [0, 0, 2.2], eR: [0, 0, 0.55], hipZ: 0.05, headZ: -0.08 },
};
// Sets a bone part-way toward a target.
const toward = (bone, target, k) => { const r = bone.rotation; r.set(r.x + (target[0] - r.x) * k, r.y + (target[1] - r.y) * k, r.z + (target[2] - r.z) * k); };

// p: { t, walk: phase or null, amount, hop, flare, turn, poses: [[name, 0..1], ...] }
export function setPose(b, p, long, hipsY, headY) {
  const t = p.t || 0, walking = p.walk != null, a = p.amount ?? (walking ? 1 : 0);
  const step = walking ? Math.sin(p.walk) * a : 0, cross = walking ? Math.cos(p.walk) * a : 0;
  const breathe = Math.sin(t * 1.9) * (1 - a), stride = b.narrow ? 0.12 : long ? 0.3 : 0.5;
  let drop = 0;
  b.hips.position.set(cross * 0.022, hipsY + (walking ? Math.abs(cross) * 0.022 : 0), 0);
  // a model's walk: hips lead, shoulders answer, the head stays level
  b.hips.rotation.set(0, -step * 0.2, cross * 0.085 + Math.sin(t * 0.9) * 0.02 * (1 - a));
  b.spine.rotation.set(-0.02 + breathe * 0.008, step * 0.34, -cross * 0.12 - Math.sin(t * 0.9) * 0.026 * (1 - a));
  b.head.rotation.set(breathe * 0.012, (p.turn || 0) - step * 0.13 + Math.sin(t * 0.55) * 0.09 * (1 - a), cross * 0.045 + Math.sin(t * 0.8) * 0.04 * (1 - a));
  for (const [s, n] of [[-1, 'L'], [1, 'R']]) {
    const k = step * s;
    b['leg' + n].rotation.set(k * stride, 0, s * 0.012 - s * 0.055 * a);
    b['knee' + n].rotation.set(walking ? Math.max(0, Math.sin(p.walk + (s > 0 ? PI * 0.65 : PI * 1.65))) * (long ? 0.4 : 0.85) * a : 0.02, 0, 0);
    b['arm' + n].rotation.set(-k * 0.5 + 0.05, 0, s * (0.17 + breathe * 0.012));
    b['elbow' + n].rotation.set(-0.16 - (walking ? 0.2 + Math.max(0, k) * 0.3 : 0), 0, s * -0.07);
  }
  for (const [name, k0] of p.poses || []) {
    const q = POSES[name], k = k0;
    if (!q || k <= 0) continue;
    for (const n of ['L', 'R']) {
      if (q[n]) toward(b['arm' + n], q[n], k);
      if (q['e' + n]) toward(b['elbow' + n], q['e' + n], k);
      if (q['leg' + n] && !b.narrow) toward(b['leg' + n], q['leg' + n], k);
      if (q['knee' + n] && !b.narrow) toward(b['knee' + n], [q['knee' + n], 0, 0], k);
    }
    if (name === 'wave') b.elbowR.rotation.z += Math.sin(t * 10) * 0.42 * k;
    if (name === 'star' || name === 'heart') { b.armL.rotation.z += Math.sin(t * 5) * 0.06 * k; b.armR.rotation.z -= Math.sin(t * 5) * 0.06 * k; }
    b.hips.rotation.z += ((q.hipZ || 0) - b.hips.rotation.z) * k; b.hips.position.x += ((q.hipX || 0) - b.hips.position.x) * k;
    b.spine.rotation.z += (-(q.hipZ || 0) * 0.8 - b.spine.rotation.z) * k; b.spine.rotation.x += (q.spineX || 0) * k;
    b.head.rotation.x += (q.headX || 0) * k; b.head.rotation.y += (q.headY || 0) * k; b.head.rotation.z += (q.headZ || 0) * k;
    drop += (q.drop || 0) * k;
  }
  b.hips.position.y += (p.hop || 0) - drop;
  b.head.position.y = headY;
  b.swing.rotation.set(-a * 0.05, 0, -b.head.rotation.z * 0.6);
  const flap = Math.sin(t * (walking ? 7 : 2.5)) * 0.28;
  b.wingL.rotation.y = -0.25 - flap; b.wingR.rotation.y = 0.25 + flap;
  b.cape.rotation.x = 0.03 + a * 0.12 + (p.flare || 0) * 0.35;
}

// Skirts, capes and hair trail behind her and swing on past when she stops. A spring, stepped once a frame.
export function makeSwing(motion) {
  let last = null, px = 0, pz = 0, turn = 0;
  const s = { x: 0, z: 0, f: 0, w: 0 }, v = { x: 0, z: 0, f: 0, w: 0 };
  return (group, p) => {
    const t = p.t || 0, x = group.position.x, z = group.position.z, y = group.rotation.y;
    const dt = last == null ? 0 : Math.min(0.05, Math.max(0, t - last));
    if (dt > 0) {
      // A jump to a new place is not a gust of wind.
      const near = Math.abs(x - px) + Math.abs(z - pz) < 0.6, vx = near ? (x - px) / dt : 0, vz = near ? (z - pz) / dt : 0;
      let w = y - turn; if (Math.abs(w) > 1) w = 0; w /= dt;
      const c = Math.cos(-y), q = Math.sin(-y);
      const goal = { x: -(c * vx + q * vz) * 0.07, z: -(c * vz - q * vx) * 0.07, f: Math.min(0.5, Math.abs(w) * 0.085) + (p.flare || 0) * 0.2, w: Math.max(-0.7, Math.min(0.7, -w * 0.11)) };
      const cross = p.walk != null ? Math.cos(p.walk) * (p.amount ?? 1) : 0; goal.x += cross * 0.035;
      for (const step of [0.5, 0.5]) for (const k in s) { v[k] += ((goal[k] - s[k]) * 70 - v[k] * 7.5) * dt * step; s[k] += v[k] * dt * step; }
    }
    last = t; px = x; pz = z; turn = y;
    motion.uA.value.set(s.x, s.z + (p.walk != null ? -0.012 : 0), s.f, s.w);
    motion.uB.value.set(p.walk != null ? Math.sin(p.walk) * (p.amount ?? 1) : 0, t, 0.006 + Math.min(0.02, Math.abs(v.x) * 0.04 + Math.abs(v.f) * 0.02), 0);
  };
}
