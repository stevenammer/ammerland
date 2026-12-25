// Every squish sound, made from scratch: soft noise, tiny grains and little resonances, a few takes of each.
// Pure numbers in and out, so it can be tested without speakers. Recordings can stand in for any of these (audio.js).
export const RATE = 24000;
const TAU = Math.PI * 2;

function maker(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  const r = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  r(); r();
  return { r, in: (a, b) => a + r() * (b - a) };
}
const blank = (seconds) => new Float32Array(Math.ceil(seconds * RATE));
// Plain noise sounds like wind on a microphone, so it only ever sits far underneath.
const AIR = 0.12;
// Wet goo giving way: little rising blips, thick in the middle.
function squelch(o, R, from, to, n, gain = 0.3) {
  for (let i = 0; i < n; i++) { const f = R.in(170, 520); ring(o, from + R.r() * (to - from), f, f * R.in(1.5, 2.6), R.in(0.006, 0.02), gain * R.in(0.4, 1)); }
}
// Noise through a gliding filter. shape(t) is its loudness, freq(t) the middle of the band. q under 1 is wide and airy.
function breath(out, R, freq, q, shape, gain, from = 0, to = 1) {
  const n = out.length, damp = 1 / q;
  let low = 0, band = 0, slow = 0, f = 0, loud = 0, rise = 0;
  for (let i = Math.floor(from * n), end = Math.floor(to * n), at = i; i < end; i++) {
    // Loudness and pitch are worked out every 32nd step and slid between.
    if (!((i - at) & 31)) { const t = (i - at) / (end - at); f = 2 * Math.sin((Math.PI * Math.min(5000, freq(t))) / RATE); rise = (shape(t) - loud) / 32; }
    loud += rise;
    slow = slow * 0.55 + (R.r() * 2 - 1) * 0.45;
    low += f * band; band += f * (slow - low - damp * band);
    out[i] += band * loud * gain * AIR;
  }
}
// One short ring: a sticky tick, a bubble, a bead. Bends from f to f2.
function ring(out, at, f, f2, life, gain) {
  const s = Math.floor(at * RATE), n = Math.min(out.length - s, Math.floor(life * 5 * RATE));
  let p = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE, k = Math.min(1, t / (life * 2.5));
    p += (TAU * (f + (f2 - f) * k)) / RATE;
    out[s + i] += Math.sin(p) * Math.exp(-t / life) * Math.min(1, t / 0.0012) * gain;
  }
}
// Loudness rises and falls like something being pressed.
const hump = (up, down = 2) => (t) => Math.min(1, t / up) * Math.pow(Math.max(0, 1 - t), down);
// Wet things stutter as they slide. An uneven flutter, never a hum.
function flutter(R, per) { const p = [R.r() * 6, R.r() * 6, R.r() * 6]; return (t) => 0.55 + 0.45 * Math.sin(t * per * 6.1 + p[0]) * Math.sin(t * per * 9.7 + p[1]) + 0.2 * Math.sin(t * per * 23 + p[2]); }

const MAKE = {
  // Goo under a finger: a low push, a wet slide, a few bubbles let out.
  squish(R) {
    const o = blank(R.in(0.34, 0.46)), f = R.in(620, 860), w = flutter(R, 3), h = hump(0.12, 1.8);
    breath(o, R, (t) => f * (1 - t * 0.62), 3.2, (t) => h(t) * w(t), 0.9);
    breath(o, R, (t) => 210 - t * 90, 1.4, hump(0.08, 2.4), 1.3);
    ring(o, 0.004, R.in(105, 130), 62, 0.07, 0.4);
    squelch(o, R, 0.01, 0.28, 18);
    for (let i = 0, n = 4 + R.r() * 5; i < n; i++) { const b = R.in(260, 640); ring(o, R.in(0.03, 0.26), b, b * R.in(1.4, 2), R.in(0.007, 0.016), R.in(0.06, 0.2)); }
    return o;
  },
  // Letting go of it: a little suck of air, then the plip.
  release(R) {
    const o = blank(0.34), f = R.in(330, 460), w = flutter(R, 4);
    breath(o, R, (t) => f + t * t * 900, 4, (t) => Math.pow(t, 0.8) * Math.pow(1 - t, 0.7) * w(t) * 2, 0.55, 0, 0.6);
    squelch(o, R, 0.02, 0.18, 8, 0.2);
    const b = R.in(300, 420); ring(o, 0.17 + R.in(0, 0.03), b, b * 2.1, 0.02, 0.5);
    ring(o, 0.225 + R.in(0, 0.03), b * 1.5, b * 2.6, 0.012, 0.2);
    return o;
  },
  // A long pull: sticky ticks, close together and then further apart, over a rubbery creak.
  stretch(R) {
    const o = blank(R.in(0.3, 0.42)), f = R.in(380, 520), w = flutter(R, 6);
    breath(o, R, (t) => f * (1 + t * 0.7), 7, (t) => Math.sin(Math.PI * t) * w(t), 0.75);
    squelch(o, R, 0.01, 0.28, 10, 0.18);
    for (let at = 0.01, gap = R.in(0.008, 0.014); at < 0.33; at += gap * R.in(0.6, 1.5), gap *= 1.09) { const b = R.in(520, 1500); ring(o, at, b, b * 0.8, R.in(0.0016, 0.004), R.in(0.1, 0.34)); }
    return o;
  },
  // The neck giving way.
  snap(R) {
    const o = blank(0.4), b = R.in(230, 300);
    ring(o, 0.003, b * 2.4, b, 0.02, 0.8); breath(o, R, (t) => 1500 - t * 1100, 1.2, hump(0.01, 6), 1);
    for (let i = 0; i < 9; i++) { const f = R.in(500, 1300); ring(o, 0.03 + i * i * 0.0036, f, f * 0.7, 0.003, 0.3 * (1 - i / 10)); }
    return o;
  },
  bubble(R) {
    const o = blank(0.13), f = R.in(330, 620);
    ring(o, 0.001, f, f * R.in(1.7, 2.3), R.in(0.012, 0.02), 0.8); breath(o, R, () => 1700, 1, hump(0.01, 9), 0.4);
    return o;
  },
  // One flap landing on another, with the air going out from between.
  fold(R) {
    const o = blank(0.55), w = flutter(R, 5);
    ring(o, 0.004, 120, 58, 0.06, 0.9); breath(o, R, (t) => 420 - t * 200, 1, hump(0.03, 3.4), 1.2);
    breath(o, R, (t) => 760 - t * 380, 2.6, (t) => hump(0.3, 1.6)(t) * w(t), 0.7, 0.15);
    for (let i = 0; i < 6; i++) { const f = R.in(240, 520); ring(o, R.in(0.12, 0.42), f, f * 1.8, 0.012, R.in(0.1, 0.24)); }
    return o;
  },
  // Butter: a dry, soft smear, like a knife on warm toast.
  smear(R) {
    const o = blank(R.in(0.36, 0.5)), w = flutter(R, 2), f = R.in(420, 560);
    breath(o, R, (t) => f * (1 - 0.3 * t), 0.7, (t) => hump(0.25, 1.4)(t) * (0.75 + 0.25 * w(t)), 1); breath(o, R, () => 160, 1, hump(0.15, 2), 0.8);
    squelch(o, R, 0.02, 0.3, 14);
    return o;
  },
  // Cloud: hundreds of tiny snowy grains.
  fizz(R) {
    const o = blank(R.in(0.4, 0.55));
    breath(o, R, () => 900, 0.6, hump(0.3, 1.5), 0.35);
    for (let i = 0; i < 90; i++) { const t = R.r() * R.in(0.5, 0.95), f = R.in(900, 2600); ring(o, t * 0.42, f, f * 0.9, R.in(0.0008, 0.002), R.in(0.03, 0.17) * (1 - t)); }
    return o;
  },
  // Foam beads rolling past each other.
  crunch(R) {
    const o = blank(R.in(0.26, 0.38));
    breath(o, R, (t) => 420 - t * 160, 1, hump(0.1, 2), 0.7);
    for (let i = 0, n = 26 + R.r() * 16; i < n; i++) { const t = Math.pow(R.r(), 1.5), f = R.in(700, 2300); ring(o, 0.004 + t * 0.24, f, f * R.in(0.7, 0.95), R.in(0.0015, 0.004), R.in(0.12, 0.6) * (1 - t * 0.7)); }
    return o;
  },
  // Jelly: a round, loose boing that's mostly felt.
  wobble(R) {
    const o = blank(0.5), f = R.in(125, 160), v = R.in(9, 12);
    let p = 0;
    for (let i = 0; i < o.length; i++) { const t = i / RATE; p += (TAU * f * (1 + 0.16 * Math.sin(TAU * v * t) * Math.exp(-t * 4))) / RATE; o[i] += (Math.sin(p) + 0.3 * Math.sin(p * 2.01)) * Math.exp(-t * 8) * Math.min(1, t / 0.006) * 0.7; }
    breath(o, R, (t) => 700 - t * 420, 3, hump(0.05, 4), 0.6);
    const b = R.in(330, 430); ring(o, 0.06, b, b * 1.6, 0.013, 0.25);
    return o;
  },
  // Memory foam going down: air pressed out through pores.
  foam(R) {
    const o = blank(R.in(0.5, 0.65)), w = flutter(R, 5), f = R.in(560, 760);
    breath(o, R, (t) => f * (1 - 0.45 * t), 0.8, (t) => hump(0.16, 1.7)(t) * (0.8 + 0.2 * w(t)), 1); breath(o, R, () => 130, 1.2, hump(0.1, 2.6), 0.9);
    squelch(o, R, 0.02, 0.4, 12, 0.22);
    for (let i = 0; i < 16; i++) { const g = R.in(800, 1700); ring(o, R.in(0.02, 0.4), g, g, 0.0012, R.in(0.03, 0.11)); }
    return o;
  },
  // And coming back up, slowly: a sigh that gets thinner, with the odd pore popping open.
  rise(R) {
    const o = blank(R.in(2.2, 2.8)), w = flutter(R, 9), f = R.in(430, 560);
    breath(o, R, (t) => f + t * 520, 0.9, (t) => Math.min(1, t / 0.12) * Math.pow(1 - t, 1.8) * (0.75 + 0.25 * w(t)), 0.8);
    squelch(o, R, 0.05, 1.6, 26, 0.16);
    for (let i = 0; i < 34; i++) { const t = Math.pow(R.r(), 1.4), g = R.in(700, 1900); ring(o, 0.1 + t * 1.9, g, g * 1.1, R.in(0.001, 0.002), R.in(0.05, 0.17) * (1 - t)); }
    return o;
  },
  // A rubber dome pushed through.
  click(R) {
    const o = blank(0.16), f = R.in(300, 390);
    ring(o, 0.002, f * 1.7, f, 0.014, 0.9); ring(o, 0.034, f * 2.3, f * 1.9, 0.007, 0.3); breath(o, R, () => 1200, 1, hump(0.02, 8), 0.7);
    return o;
  },
  // A silicone dome popping through: short, round and dry.
  pop(R) {
    const o = blank(0.09), f = R.in(260, 330);
    ring(o, 0.001, f * 2.6, f, 0.007, 0.9); ring(o, 0.001, f * 0.8, f * 0.55, 0.013, 0.6); ring(o, 0.001, f * 6, f * 4, 0.0018, 0.25);
    return o;
  },
  // Slime letting out trapped air, rudely.
  fart(R) {
    const o = blank(R.in(0.28, 0.7)), f = R.in(75, 135), slide = R.in(-0.35, 0.25), shake = R.in(14, 31);
    let p = 0;
    for (let i = 0; i < o.length; i++) {
      const t = i / o.length;
      p += (TAU * f * (1 + slide * t + 0.1 * Math.sin((i / RATE) * TAU * shake) + (R.r() - 0.5) * 0.25)) / RATE;
      o[i] = Math.tanh(Math.sin(p) * 3 + Math.sin(p * 2) * 1.2) * Math.min(1, t * 25) * Math.pow(1 - t, 0.8) * 0.6;
    }
    return o;
  },
  // Glue coming out of the bottle.
  pour(R) {
    const o = blank(1), w = flutter(R, 7);
    breath(o, R, (t) => 380 + t * 260, 3, (t) => Math.sin(Math.PI * Math.pow(t, 0.7)) * w(t), 0.7);
    for (let i = 0; i < 16; i++) { const f = R.in(220, 480); ring(o, R.in(0.05, 0.85), f, f * R.in(1.5, 2.1), R.in(0.012, 0.024), R.in(0.12, 0.35)); }
    return o;
  },
  // Little things landing in the goo.
  sprinkle(R) {
    const o = blank(0.75);
    for (let i = 0; i < 30; i++) { const f = R.in(900, 2400); ring(o, Math.pow(R.r(), 0.8) * 0.55, f, f * 0.99, R.in(0.004, 0.014), R.in(0.06, 0.24)); }
    return o;
  },
  // A soft music-box note. Played faster or slower for the other notes.
  note() {
    const o = blank(0.9);
    ring(o, 0.001, 523, 523, 0.17, 0.5); ring(o, 0.001, 1046, 1046, 0.09, 0.16); ring(o, 0.001, 1575, 1575, 0.03, 0.06);
    return o;
  },
};
// Long pieces that go round without a seam, for a finger that keeps moving.
const LOOPS = {
  wet: (o, R) => { squelch(o, R, 0, 1.95, 110, 0.35); for (let i = 0; i < 90; i++) { const f = R.in(600, 1400); ring(o, R.in(0, 1.95), f, f * 0.7, R.in(0.0015, 0.004), R.in(0.04, 0.16)); } },
  dry: (o, R) => { for (let i = 0; i < 170; i++) { const f = R.in(240, 700); ring(o, R.in(0, 1.95), f, f * R.in(0.75, 0.9), R.in(0.003, 0.008), R.in(0.05, 0.3)); } },
  snow: (o, R) => { for (let i = 0; i < 420; i++) { const f = R.in(800, 2500); ring(o, R.in(0, 2), f, f * 0.9, R.in(0.0008, 0.002), R.in(0.03, 0.2)); } },
  beads: (o, R) => { for (let i = 0; i < 190; i++) { const f = R.in(650, 2200); ring(o, R.in(0, 2), f, f * 0.8, R.in(0.0014, 0.0036), Math.pow(R.r(), 2) * 0.7); } },
};
export const TAKES = Object.fromEntries(Object.keys(MAKE).map((k) => [k, k === 'note' ? 1 : k === 'rise' || k === 'pour' ? 3 : 5]));
export const LOOP_NAMES = Object.keys(LOOPS);

// Same loudness for all of them, by how strong they feel rather than by their tallest spike. Ends always fade.
function level(o, want, top) {
  let peak = 0, best = 0, sum = 0;
  const win = Math.floor(RATE * 0.05);
  for (let i = 0; i < o.length; i++) { const v = Math.abs(o[i]); if (v > peak) peak = v; sum += v * v - (i >= win ? o[i - win] ** 2 : 0); if (sum > best) best = sum; }
  const k = Math.min(want / (Math.sqrt(best / win) || 1), top / (peak || 1));
  for (let i = 0; i < o.length; i++) o[i] *= k;
  return o;
}
function dull(o, cut = 3600) {
  const k = 1 - Math.exp((-TAU * cut) / RATE);
  let a = 0, b = 0;
  for (let i = 0; i < o.length; i++) { a += (o[i] - a) * k; b += (a - b) * k; o[i] = b; }
  return o;
}
export function take(name, n = 0) {
  const o = dull(MAKE[name](maker(n * 131 + name.length * 977 + name.charCodeAt(0) * 31 + name.charCodeAt(1) + 7)));
  for (let i = 0, fade = Math.min(400, o.length >> 2); i < fade; i++) o[o.length - 1 - i] *= i / fade;
  return level(o, 0.16, 0.6);
}
export function loop(name) {
  const len = 2, over = 0.25, o = blank(len + over), n = len * RATE, x = over * RATE;
  LOOPS[name](o, maker(name.length * 71 + name.charCodeAt(0)));
  dull(o);
  // The tail is laid over the start, so it goes round without a tick.
  for (let i = 0; i < x; i++) { const t = i / x; o[i] = o[i] * Math.sqrt(t) + o[n + i] * Math.sqrt(1 - t); }
  return level(o.slice(0, n), 0.12, 0.5);
}
