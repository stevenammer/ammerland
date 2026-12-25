// Nova's voice and the little sounds around her, made from numbers so nothing has to be recorded.
import { RATE } from '../squish3d/sounds.js';
import * as audio from '../squish3d/audio.js';

const TAU = Math.PI * 2, blank = (s) => new Float32Array(Math.ceil(s * RATE)), rnd = (a, b) => a + Math.random() * (b - a);
function level(o, top = 0.5) { let m = 0; for (const v of o) m = Math.max(m, Math.abs(v)); for (let i = 0; i < o.length; i++) o[i] *= top / (m || 1); for (let i = 0; i < 240; i++) o[o.length - 1 - i] *= i / 240; return o; }
// A throat (a buzzy tone that slides) through a mouth (two resonances that open and shut).
function voice(len, pitch, loud, open, rough = 0.15) {
  const o = blank(len); let p = 0, b1 = 0, l1 = 0, b2 = 0, l2 = 0, n = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / o.length, f = pitch(t); p += f / RATE; if (p > 1) p -= 1;
    n = n * 0.7 + (Math.random() * 2 - 1) * 0.3;
    const src = (p < 0.55 ? Math.sin((p / 0.55) * Math.PI) ** 2 : 0) - 0.28 + n * rough, m = open(t);
    const f1 = 2 * Math.sin((Math.PI * (480 + 620 * m)) / RATE), f2 = 2 * Math.sin((Math.PI * (1250 + 700 * m)) / RATE);
    l1 += f1 * b1; b1 += f1 * (src - l1 - 0.24 * b1); l2 += f2 * b2; b2 += f2 * (src - l2 - 0.2 * b2);
    o[i] = (b1 + b2 * 0.6 + src * 0.2) * loud(t);
  }
  return o;
}
function noise(o, from, len, f, q, gain) {
  let l = 0, b = 0; const a = Math.floor(from * RATE), n = Math.floor(len * RATE);
  for (let i = 0; i < n && a + i < o.length; i++) { const t = i / n, k = 2 * Math.sin((Math.PI * (typeof f === 'function' ? f(t) : f)) / RATE); l += k * b; b += k * (Math.random() * 2 - 1 - l - b / q); o[a + i] += b * gain * Math.sin(Math.PI * t) ** 1.2; }
}
const hit = (t, a, d) => Math.min(1, t / a) * Math.pow(1 - t, d);
const make = {
  yip: () => level(voice(rnd(0.15, 0.19), (t) => 430 + 330 * Math.sin(Math.PI * Math.min(1, t * 1.25)), (t) => hit(t, 0.07, 1.3), (t) => Math.sin(Math.PI * t)), 0.5),
  arf: () => { const a = voice(0.17, (t) => 330 + 260 * Math.sin(Math.PI * Math.min(1, t * 1.4)), (t) => hit(t, 0.06, 1.2), (t) => Math.sin(Math.PI * t), 0.22), o = blank(0.42); o.set(a); const b = voice(0.16, (t) => 360 + 300 * Math.sin(Math.PI * Math.min(1, t * 1.3)), (t) => hit(t, 0.06, 1.4), (t) => Math.sin(Math.PI * t), 0.2); o.set(b, Math.floor(0.23 * RATE)); return level(o, 0.5); },
  // A question, a contented rumble and a big yawn.
  hmm: () => level(voice(0.42, (t) => 420 + 240 * t * t, (t) => Math.sin(Math.PI * t) ** 0.7, () => 0.1, 0.05), 0.26),
  purr: () => level(voice(0.9, (t) => 150 + 26 * Math.sin(t * 9), (t) => Math.sin(Math.PI * t), () => 0.08, 0.1), 0.24),
  yawn: () => level(voice(1.1, (t) => 330 + 330 * Math.sin(Math.PI * Math.min(1, t * 1.3)) - 120 * t, (t) => Math.sin(Math.PI * t), (t) => Math.sin(Math.PI * t), 0.25), 0.26),
  pant: () => { const o = blank(0.46); noise(o, 0, 0.18, (t) => 1100 + 500 * t, 1.6, 1); noise(o, 0.24, 0.2, (t) => 850 - 250 * t, 1.6, 0.75); return level(o, 0.15); },
  sniff: () => { const o = blank(0.5); for (const at of [0, 0.13, 0.27]) noise(o, at, 0.1, (t) => 1700 + 900 * t, 2.2, 1); return level(o, 0.2); },
  sneeze: () => { const o = blank(0.42); noise(o, 0, 0.12, (t) => 1500 + 1200 * t, 2, 0.4); noise(o, 0.16, 0.22, (t) => 2600 - 1500 * t, 1, 1.5); return level(o, 0.4); },
  lick: () => { const o = blank(0.24); noise(o, 0, 0.16, (t) => 500 + 900 * t, 3, 1); noise(o, 0.1, 0.07, 1500, 3, 0.8); return level(o, 0.28); },
  munch: () => { const o = blank(0.2); for (let i = 0; i < 9; i++) noise(o, rnd(0, 0.12), rnd(0.012, 0.03), rnd(700, 2300), 2.5, rnd(0.4, 1.2)); return level(o, 0.42); },
  lap: () => { const o = blank(0.2); let p = 0; for (let i = 0; i < o.length; i++) { const t = i / RATE; p += (TAU * (420 + 2400 * t)) / RATE; o[i] = Math.sin(p) * Math.exp(-t * 34) * Math.min(1, t * 400); } noise(o, 0.02, 0.1, 900, 2, 0.3); return level(o, 0.3); },
  squeak: () => level(voice(0.26, (t) => 900 + 500 * Math.sin(Math.PI * t), (t) => Math.sin(Math.PI * t) ** 0.5, () => 0.9, 0.03), 0.28),
  bounce: () => { const o = blank(0.16); let p = 0; for (let i = 0; i < o.length; i++) { const t = i / RATE; p += (TAU * (240 - 700 * t)) / RATE; o[i] = Math.sin(p) * Math.exp(-t * 30) * Math.min(1, t * 700); } return level(o, 0.4); },
  whoosh: () => { const o = blank(0.34); noise(o, 0, 0.34, (t) => 400 + 1500 * Math.sin(Math.PI * t), 1.2, 1); return level(o, 0.26); },
  steps: () => { const o = blank(0.09); noise(o, 0, 0.07, 420, 1, 1); return level(o, 0.13); },
};
export const SOUNDS = Object.keys(make);
export const takesOf = (name) => Array.from({ length: name === 'yawn' || name === 'purr' ? 1 : 3 }, make[name]);
let there = false, queue = null;
// Made a few at a time after the first touch, so nothing stalls.
export function warm() {
  if (there || queue) return;
  queue = SOUNDS.slice();
  const next = () => { const name = queue[0]; if (!name) { there = true; return; } if (audio.addSounds({ [name]: takesOf(name) })) queue.shift(); setTimeout(next, 30); };
  setTimeout(next, 60);
}
export function sound(name, options) { if (queue && !queue.includes(name)) audio.play(name, options); }
