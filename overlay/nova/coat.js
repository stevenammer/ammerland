// Coats, ears, collars and hats. Nova can be painted to look like the one at home.
export const COATS = [
  { id: 'patch', name: 'Cream with a patch', base: '#ffe9c9', ear: '#9a5a35', patch: '#e08a4d', belly: '#fffaf0', saddle: null },
  { id: 'golden', name: 'Golden', base: '#efb766', ear: '#d48f3f', patch: null, belly: '#ffe7ba', saddle: null },
  { id: 'chocolate', name: 'Chocolate', base: '#8f5a3a', ear: '#6b3f28', patch: null, belly: '#c99770', saddle: null },
  { id: 'black', name: 'Black and white', base: '#4b4656', ear: '#37333f', patch: null, belly: '#fffaf5', saddle: null, blaze: true },
  { id: 'tri', name: 'Three colors', base: '#c98548', ear: '#a7642f', patch: null, belly: '#fffaf2', saddle: '#453a3d', blaze: true },
  { id: 'grey', name: 'Silver', base: '#aab0c0', ear: '#7f8698', patch: null, belly: '#f4f5fb', saddle: '#7c8396', blaze: true },
  { id: 'white', name: 'Snowy white', base: '#fbf6f0', ear: '#f1ddcb', patch: null, belly: '#ffffff', saddle: null },
  { id: 'spots', name: 'Spotty', base: '#fdf8f2', ear: '#51464c', patch: '#51464c', belly: '#ffffff', saddle: null, spots: '#51464c' },
];
export const EARS = [{ id: 'floppy', name: 'Floppy ears' }, { id: 'half', name: 'Half-up ears' }, { id: 'up', name: 'Ears up' }];
export const COLLARS = ['#ff4f93', '#8b5cf6', '#2f9bff', '#1fb58a', '#ffb01f', '#ef4444'];
// Hats come with trainer ranks. A rank is never lost, so neither is a hat.
export const HATS = [
  { id: 'none', name: 'No hat', rank: 0 },
  { id: 'bow', name: 'Bow', rank: 0 },
  { id: 'flower', name: 'Flower', rank: 0 },
  { id: 'party', name: 'Party hat', rank: 1 },
  { id: 'cap', name: 'Coach cap', rank: 2 },
  { id: 'glasses', name: 'Star glasses', rank: 3 },
  { id: 'crown', name: 'Crown', rank: 4 },
];

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const step = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const SPOTS = [[0.2, 0.7, -0.1, 0.1], [-0.2, 0.62, -0.3, 0.12], [0.1, 0.84, -0.35, 0.08], [-0.15, 0.8, 0.08, 0.09], [0.24, 0.52, 0.2, 0.07], [-0.22, 0.45, -0.42, 0.08], [0.2, 0.45, -0.42, 0.09], [-0.24, 0.6, 0.22, 0.07], [0.2, 1.5, 0.2, 0.09], [-0.05, 1.62, 0.22, 0.08], [0, 1.1, -0.75, 0.08], [0, 0.83, -0.12, 0.08]];

// Colour and fur length for one corner of her skin. part: 0 body, 1 head, 2 jaw, 3 and 4 ears.
export function paint(coat, part, x, y, z, ny, out, fur, i) {
  const base = rgb(coat.base), ear = rgb(coat.ear), belly = rgb(coat.belly);
  const c = base.slice(), mix = (to, k) => { for (let n = 0; n < 3; n++) c[n] += (to[n] - c[n]) * k; };
  let long = 0.7;
  if (part === 0) {
    if (coat.saddle) mix(rgb(coat.saddle), step(0.62, 0.76, y) * step(0.3, 0.12, z));
    mix(belly, step(0.1, -0.55, ny) * step(0.3, 0.45, y) * step(0.8, 0.62, y));
    mix(belly, step(0.3, 0.42, z) * step(1.02, 0.8, y) * step(0.4, 0.5, y)); // bib
    mix(belly, step(0.24, 0.13, y)); // socks
    if (z < -0.5) { mix(belly, step(1.12, 1.24, y)); if (!coat.saddle) mix(ear, 0.35 * step(0.9, 1.05, y) * step(1.2, 1.12, y)); }
    long = 0.75 + 0.5 * step(0.25, 0.4, z) * step(0.45, 0.6, y) + (z < -0.52 ? 0.9 * step(0.85, 1.05, y) : 0);
    long *= step(0.08, 0.34, y) * 0.8 + 0.2;
  } else if (part === 1 || part === 2) {
    const muzzle = Math.hypot(x / 0.24, (y - 1.15) / 0.17, (z - 0.72) / 0.26);
    if (coat.patch) mix(rgb(coat.patch), step(1.15, 0.85, Math.hypot((x + 0.165) / 0.15, (y - 1.385) / 0.165)) * step(0.3, 0.45, z));
    if (coat.saddle) mix(rgb(coat.saddle), step(1.46, 1.56, y));
    mix(belly, step(1.25, 0.8, muzzle));
    if (coat.blaze) mix(belly, step(0.085, 0.045, Math.abs(x) + (y - 1.3) * 0.08) * step(0.2, 0.5, z));
    mix(belly, step(1.14, 1.05, y) * 0.7);
    long = 0.55 * step(0.75, 1.5, muzzle) + 0.03 + 0.5 * step(0.26, 0.34, Math.abs(x)) * step(1.35, 1.15, y);
    // Bare round the eyes, so nothing pokes in.
    const e = Math.min(Math.hypot(x - 0.165, y - 1.375), Math.hypot(x + 0.165, y - 1.375));
    if (z > 0.45) long *= step(0.09, 0.17, e);
    if (part === 2) long = 0.2;
  } else {
    c.splice(0, 3, ...ear);
    long = 0.72 + 0.3 * step(1.3, 1.1, y);
  }
  if (coat.spots && part < 2) for (const [sx, sy, sz, r] of SPOTS) mix(rgb(coat.spots), step(r * 1.1, r * 0.8, Math.hypot(x - sx, y - sy, z - sz)));
  out[i * 3] = c[0]; out[i * 3 + 1] = c[1]; out[i * 3 + 2] = c[2];
  fur[i] = Math.max(0.07, long); // never quite bare, or the layers would flicker
}
