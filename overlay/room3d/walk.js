/* How she moves in her room. No screen code, so it can be tested on its own. */
export const HALF = 8, EDGE = 0.7, BODY = 0.45;
// Where everything stands: [id, model, x, z, turn, size, height on a wall]. Back wall is z = -8, she starts facing it.
const H = Math.PI / 2;
export const PLACES = [
  ['bookcase', 'bookcase', -6.3, -7.3, 0, 1], ['shelf', 'shelf', -2.9, -7.85, 0, 1, 3.1], ['window', 'windowFrame', 1.3, -7.9, 0, 1.1, 3], ['curtains', 'curtains', 1.3, -7.8, 0, 1.1, 3], ['wardrobe', 'wardrobe', 5.6, -7.2, 0, 1],
  ['desk', 'desk', -7.1, -4.6, H, 1], ['vanity', 'vanity', -7.2, -1.5, H, 1], ['swapboard', 'swapboard', -7.85, 1.5, H, 1, 2.8], ['slime', 'slime', -6.8, 1.5, H, 0.9], ['diary', 'diary', -6.9, 4.6, H, 1],
  ['easel', 'easel', 7, -4.6, -H - 0.2, 1], ['blocks', 'blocks', 6.6, -1.4, -H, 1], ['chameleon', 'chameleon', 6.7, 1.7, -H, 1], ['letters', 'letters', 6.8, 4.6, -H, 1],
  ['toybox', 'toybox', -4.6, 6.9, Math.PI, 1], ['typer', 'typer', 0, 7, Math.PI, 1.35], ['chest', 'chest', 4.6, 6.9, Math.PI, 1], ['study', 'study', 3.4, 5.9, Math.PI, 0.75],
  ['tv', 'tv', -5.6, 7.85, Math.PI, 1, 3.3], ['calendar', 'calendar', -2.6, 7.88, Math.PI, 1, 3.4], ['clipboard', 'clipboard', 2.6, 7.88, Math.PI, 1, 3],
  ['armchair', 'armchair', -4.4, -5.2, 0.5, 1], ['lamp', 'lamp', -3, -6.6, 0, 1],
  ['buddy', 'floofers', 0, -2.6, 0, 0.9], ['notebook', 'notebook', 2.6, -3.6, -0.4, 1], ['pup', 'pup', -2.6, -2.4, 0.5, 1], ['cat', 'cat', 1.9, -7.45, 0, 0.7, 2.05],
];
export const START = { x: 0, z: 3.6, yaw: 0, pitch: 0.16 };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
// yaw 0 looks toward -z. `forward` and `side` are each -1 to 1.
export function step(you, forward, side, dt, solid = []) {
  const speed = 4.2 * Math.min(0.05, dt), long = Math.max(1, Math.hypot(forward, side));
  let x = you.x + ((-Math.sin(you.yaw) * forward + Math.cos(you.yaw) * side) / long) * speed;
  let z = you.z + ((-Math.cos(you.yaw) * forward - Math.sin(you.yaw) * side) / long) * speed;
  // Slide round furniture instead of stopping dead.
  for (const s of solid) {
    const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz), near = s.r + BODY;
    if (d < near && d > 1e-6) { x = s.x + (dx / d) * near; z = s.z + (dz / d) * near; }
  }
  return { ...you, x: clamp(x, -HALF + EDGE, HALF - EDGE), z: clamp(z, -HALF + EDGE, HALF - EDGE) };
}
export const turn = (you, dx, dy) => ({ ...you, yaw: (you.yaw + dx * 0.0052) % (Math.PI * 2), pitch: clamp(you.pitch + dy * 0.004, -0.6, 0.85) });
// A place she was last time, or the start if it makes no sense.
export function back(text) {
  try {
    const p = JSON.parse(text);
    if (['x', 'z', 'yaw', 'pitch'].every((k) => Number.isFinite(p[k])) && Math.abs(p.x) <= HALF && Math.abs(p.z) <= HALF) return p;
  } catch (e) { /* start over */ }
  return { ...START };
}
