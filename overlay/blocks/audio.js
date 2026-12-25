import { madeOf } from './blocks.js';
// All sound is made here; there are no sound files. Shares the app's mute switch.
let ctx = null, master = null, timer = 0, step = 0, paused = false, choice = null, night = false;

export function muted() {
  if (choice !== null) return choice;
  try { return localStorage.getItem('wow.muted') === '1'; } catch (e) { return false; }
}
export function setMuted(on) {
  choice = on;
  if (master) master.gain.value = on ? 0 : 1;
  try { localStorage.setItem('wow.muted', on ? '1' : '0'); } catch (e) { /* still muted for now */ }
}
export function unlock() {
  try {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = muted() ? 0 : 1;
      master.connect(ctx.destination);
      timer = setInterval(music, 420);
    }
    if (!paused && ctx.state === 'suspended') ctx.resume();
  } catch (e) { /* the game works without sound */ }
}
export function pause() {
  paused = true;
  if (ctx && ctx.state === 'running') ctx.suspend();
}
export function resume() {
  paused = false;
  if (ctx && ctx.state === 'suspended') ctx.resume();
}
export function shutdown() {
  clearInterval(timer); timer = 0;
  if (ctx) { ctx.close(); ctx = null; master = null; }
}
export const setNight = (on) => { night = on; };

function tone(freq, at, length, { type = 'sine', gain = 0.12, to = 0 } = {}) {
  if (!ctx || paused || muted()) return;
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + length);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + length + 0.03);
}

// A slow music box, with birds by day and crickets by night.
const TUNE = [0, -1, 2, -1, 4, -1, 2, -1, 3, -1, 5, -1, 4, -1, -1, -1, 1, -1, 3, -1, 5, -1, 3, -1, 2, -1, 1, -1, 0, -1, -1, -1];
const SCALE = [392, 440, 494, 587, 659, 784];
function music() {
  if (document.hidden || paused) return;
  const note = TUNE[step % TUNE.length];
  if (note >= 0) tone(SCALE[note] * (night ? 0.5 : 1), 0, 0.8, { gain: 0.022 });
  if (step % 8 === 0) tone([131, 175, 147, 196][(step / 8) % 4], 0, 2.4, { type: 'triangle', gain: 0.022 });
  if (night && step % 5 === 0) for (let i = 0; i < 4; i++) tone(4200, i * 0.06, 0.035, { gain: 0.008 });
  if (!night && step % 17 === 9) { tone(2100, 0, 0.09, { to: 2900, gain: 0.018 }); tone(2400, 0.13, 0.11, { to: 1800, gain: 0.015 }); }
  step++;
}

// A tiny burst of shaped noise: the crunch, knock or clink of a block.
let grain = null;
function crunch(freq, at, length, gain, q = 1.2) {
  if (!ctx || paused || muted() || !ctx.createBiquadFilter) return;
  if (!grain || grain.sampleRate !== ctx.sampleRate) {
    grain = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
    const data = grain.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = grain;
  f.type = 'bandpass'; f.Q.value = q; f.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  s.connect(f).connect(g).connect(master);
  s.start(t, Math.random() * 0.2);
  s.stop(t + length + 0.02);
}
const SOUNDS = {
  soft: () => { crunch(2600, 0, 0.09, 0.14, 0.8); crunch(1700, 0.04, 0.1, 0.1, 0.8); },
  earth: () => { crunch(700, 0, 0.12, 0.3, 0.9); tone(130, 0, 0.1, { to: 80, gain: 0.14 }); },
  stone: () => { crunch(1900, 0, 0.05, 0.3, 3); tone(240, 0, 0.07, { to: 180, gain: 0.14 }); },
  wood: () => { tone(290, 0, 0.09, { to: 210, type: 'triangle', gain: 0.22 }); crunch(1100, 0, 0.035, 0.18, 5); },
  crisp: () => { for (let i = 0; i < 5; i++) crunch(3200 + i * 250, i * 0.022, 0.03, 0.13, 1.5); },
  glass: () => { tone(1760, 0, 0.3, { gain: 0.06 }); tone(2637, 0.015, 0.24, { gain: 0.04 }); },
};

const PITCH = { soft: 2200, earth: 650, stone: 1600, wood: 900, crisp: 3400, glass: 2600, water: 800 };
const NOTES = [262, 294, 330, 392, 440, 523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760];
let foot = 0;
export const sfx = {
  // Left and right feet differ a little, or it sounds like a machine.
  step: (b) => { const feel = madeOf(b); foot ^= 1; crunch(PITCH[feel] * (foot ? 1 : 0.86) * (0.95 + Math.random() * 0.1), 0, feel === 'earth' ? 0.09 : 0.07, 0.085, feel === 'wood' ? 4 : 1); if (feel === 'wood' || feel === 'stone') tone(foot ? 150 : 135, 0, 0.05, { gain: 0.045 }); if (feel === 'crisp') crunch(2600, 0.035, 0.05, 0.05); },
  land: (b, hard) => { const k = Math.min(1, hard / 12); crunch(PITCH[madeOf(b)] * 0.7, 0, 0.12, 0.1 + 0.2 * k, 0.9); tone(120, 0, 0.12, { to: 60, gain: 0.08 + 0.12 * k }); },
  dig: (b, far) => { const feel = madeOf(b); crunch(PITCH[feel] * (0.8 + far * 0.4), 0, 0.06, 0.16, feel === 'stone' || feel === 'wood' ? 3 : 1); if (feel === 'stone') tone(820 + far * 200, 0, 0.04, { gain: 0.03 }); if (feel === 'wood') tone(200 + far * 60, 0, 0.05, { type: 'triangle', gain: 0.08 }); },
  break: (b) => { const feel = madeOf(b); SOUNDS[feel === 'water' ? 'soft' : feel](); crunch(PITCH[feel] * 0.8, 0.03, 0.16, 0.2, 0.7); crunch(PITCH[feel] * 1.3, 0.09, 0.09, 0.1, 1); tone(240, 0, 0.1, { to: 110, type: 'triangle', gain: 0.1 }); },
  door: (open) => { crunch(500, 0, 0.05, 0.2, 5); tone(open ? 180 : 230, 0.02, 0.16, { to: open ? 260 : 150, type: 'triangle', gain: 0.1 }); if (!open) { crunch(900, 0.13, 0.05, 0.28, 3); tone(110, 0.13, 0.1, { gain: 0.14 }); } },
  chest: () => { tone(160, 0, 0.3, { to: 260, type: 'triangle', gain: 0.1 }); [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.25 + i * 0.09, 0.4, { gain: 0.1 })); },
  munch: () => { for (let i = 0; i < 4; i++) crunch(1500 + (i % 2) * 500, i * 0.13, 0.07, 0.17, 1.3); },
  love: () => [659, 784, 988].forEach((f, i) => tone(f, i * 0.09, 0.22, { gain: 0.09 })),
  pick: () => [880, 1175].forEach((f, i) => tone(f, i * 0.06, 0.1, { gain: 0.09 })),
  bounce: () => tone(180, 0, 0.32, { to: 720, type: 'triangle', gain: 0.16 }),
  sleep: () => [523, 440, 392, 330, 262].forEach((f, i) => tone(f, i * 0.26, 0.7, { gain: 0.08 })),
  morning: () => [392, 523, 659, 784].forEach((f, i) => tone(f, i * 0.14, 0.5, { type: 'triangle', gain: 0.09 })),
  chime: (n) => { const f = NOTES[((n % NOTES.length) + NOTES.length) % NOTES.length]; tone(f, 0, 0.9, { gain: 0.14 }); tone(f * 2, 0, 0.5, { gain: 0.04 }); tone(f * 3, 0, 0.2, { gain: 0.02 }); },
  // Inside the app every button already clicks; this is for when that isn't there.
  tap: () => { if (!window.WOW) tone(620, 0, 0.08, { to: 880 }); },
  place: (b) => { const f = 260 + (b % 7) * 45; tone(f, 0, 0.12, { type: 'triangle', gain: 0.1, to: f * 1.5 }); (SOUNDS[madeOf(b)] || SOUNDS.soft)(); },
  splash: () => [700, 520, 900].forEach((f, i) => tone(f, i * 0.05, 0.14, { to: f * 0.55, gain: 0.09 })),
  nope: () => tone(300, 0, 0.18, { to: 210, type: 'triangle', gain: 0.09 }),
  jump: () => tone(300, 0, 0.2, { to: 640, gain: 0.12 }),
  peep: () => [1200, 1550].forEach((f, i) => tone(f, i * 0.11, 0.1, { to: f * 1.25, gain: 0.11 })),
  quack: () => [420, 390].forEach((f, i) => tone(f, i * 0.14, 0.12, { to: f * 0.7, type: 'sawtooth', gain: 0.06 })),
  moo: () => tone(210, 0, 0.6, { to: 150, type: 'triangle', gain: 0.18 }),
  hum: () => [196, 233, 196].forEach((f, i) => tone(f, i * 0.2, 0.26, { type: 'triangle', gain: 0.13 })),
  yip: () => [800, 1000, 900].forEach((f, i) => tone(f, i * 0.08, 0.08, { to: f * 1.4, type: 'triangle', gain: 0.1 })),
  win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.3, { type: 'triangle', gain: 0.14 })),
};
