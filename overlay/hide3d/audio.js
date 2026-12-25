// All sound is synthesized here. No audio files. Shares the app's mute switch.
let ctx = null, master = null, musicTimer = 0, step = 0, tune = 0;
let choice = null; // remembered here too, in case the tablet's storage is full or blocked
export function muted() {
  if (choice !== null) return choice;
  try { return localStorage.getItem('wow.muted') === '1'; } catch (e) { return false; }
}
export function setMuted(on) {
  choice = on;
  if (master) master.gain.value = on ? 0 : 1;
  if (on) quiet();
  try { localStorage.setItem('wow.muted', on ? '1' : '0'); } catch (e) { /* still muted for now */ }
}

export function unlock() {
  try {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = muted() ? 0 : 1;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    startMusic();
    hum();
  } catch (e) { /* the game works without sound */ }
}

let paused = false;
function tone(freq, at, length, { type = 'sine', gain = 0.12, to = 0 } = {}) {
  if (!ctx || paused || muted()) return; // notes queued on a sleeping context would all play at once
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

export const sfx = {
  tap: () => tone(620, 0, 0.08, { to: 880 }),
  hop: () => tone(260, 0, 0.22, { to: 700, gain: 0.16 }),
  paint: () => { tone(420, 0, 0.12, { to: 180, type: 'triangle' }); tone(900, 0.05, 0.1, { to: 1300, gain: 0.06 }); },
  pose: () => tone(330, 0, 0.16, { to: 520, type: 'triangle' }),
  slurp: () => tone(200, 0, 0.3, { to: 1200, gain: 0.1 }),
  call: (f) => { tone(f, 0, 0.22, { to: f * 0.94, gain: 0.15 }); tone(f * 0.84, 0.26, 0.4, { to: f * 0.77, gain: 0.15 }); },
  // M94: tiptoe down to hide, two notes peeking up when the seeker is close, a climb to win.
  hide: () => { tone(523, 0, 0.45, { to: 392, gain: 0.11 }); tone(392, 0.22, 0.55, { to: 330, gain: 0.1 }); },
  almost: () => { tone(587, 0, 0.3, { type: 'triangle', gain: 0.1 }); tone(740, 0.2, 0.38, { type: 'triangle', gain: 0.1 }); },
  count: (n) => tone([784, 659, 523][n - 1] || 523, 0, 0.25, { type: 'triangle', gain: 0.14 }),
  nope: () => tone(300, 0, 0.18, { to: 210, type: 'triangle', gain: 0.09 }),
  tick: () => tone(1100, 0, 0.05, { gain: 0.05 }),
  freeze: () => [1760, 1319, 1760].forEach((f, i) => tone(f, i * 0.06, 0.14, { type: 'triangle', gain: 0.1 })),
  alarm: () => [0, 0.16].forEach((at) => tone(740, at, 0.12, { type: 'triangle', gain: 0.12, to: 990 })),
  giggle: () => [660, 880, 740, 990].forEach((f, i) => tone(f, i * 0.09, 0.1, { to: f * 1.12 })),
  found: () => [523, 784, 1047].forEach((f, i) => tone(f, i * 0.08, 0.25, { type: 'triangle', gain: 0.14 })),
  // The seekers' silly habits, and a soft heartbeat when one leans in close.
  sneeze: () => { tone(500, 0, 0.12, { to: 900, gain: 0.08 }); tone(900, 0.12, 0.22, { to: 160, type: 'triangle', gain: 0.16 }); },
  whirl: () => [0, 0.14, 0.28].forEach((at, i) => tone(340 + i * 90, at, 0.2, { to: 640 + i * 90, gain: 0.07 })),
  snore: () => { tone(110, 0, 0.7, { to: 170, type: 'triangle', gain: 0.09 }); tone(900, 0.85, 0.5, { to: 420, gain: 0.05 }); },
  thump: () => [0, 0.22, 0.44].forEach((at) => tone(150, at, 0.14, { to: 70, gain: 0.2 })),
  sniff: () => [0, 0.16, 0.32, 0.6].forEach((at) => tone(1500, at, 0.07, { to: 2100, type: 'triangle', gain: 0.03 })),
  reboot: () => [880, 660, 440, 220, 0, 523, 784, 1047].forEach((f, i) => f && tone(f, i * 0.16, 0.12, { type: 'square', gain: 0.03 })),
  yelp: () => { tone(420, 0, 0.35, { to: 1500, type: 'triangle', gain: 0.16 }); [1100, 880, 1100, 880].forEach((f, i) => tone(f, 0.5 + i * 0.12, 0.12, { gain: 0.09 })); },
  heart: () => { tone(82, 0, 0.13, { to: 58, gain: 0.2 }); tone(74, 0.2, 0.15, { to: 52, gain: 0.15 }); },
  patter: () => [0, 0.07, 0.14, 0.21, 0.28].forEach((at, i) => tone(500 + (i % 2) * 120, at, 0.05, { type: 'triangle', gain: 0.08 })),
  whistle: () => { tone(1250, 0, 0.16, { to: 2100, gain: 0.13 }); tone(1500, 0.22, 0.34, { to: 1150, gain: 0.13 }); },
  step: (n) => tone(n % 2 ? 150 : 130, 0, 0.07, { to: 90, gain: 0.07 }),
  throw: () => tone(380, 0, 0.18, { to: 980, gain: 0.07 }),
  pop: () => tone(700, 0, 0.07, { to: 1500, gain: 0.1 }),
  warm: (n) => tone(440 + n * 160, 0, 0.12, { type: 'triangle', gain: 0.05 }),
  scrub: () => tone(700 + Math.random() * 500, 0, 0.09, { to: 380, gain: 0.03 }),
  shutter: () => { tone(1900, 0, 0.03, { type: 'square', gain: 0.04 }); tone(1200, 0.07, 0.04, { type: 'square', gain: 0.04 }); },
  sparkle: () => [1319, 1568, 2093, 2637].forEach((f, i) => tone(f, i * 0.05, 0.2, { gain: 0.05 })),
  star: (n) => { tone(523 * Math.pow(1.25, n), 0, 0.35, { type: 'triangle', gain: 0.15 }); tone(1047 * Math.pow(1.25, n), 0.06, 0.3, { gain: 0.07 }); },
  win: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.11, 0.3, { type: 'triangle', gain: 0.13 })),
};

// A quiet music box: a bass note and a pentatonic melody. Faster and lower while Hoot searches.
// A quiet bed of sound for each room (M94). It goes through the same mute and pause as everything else.
const BEDS = {
  pantry: { notes: [110, 165] }, studio: { noise: 750 }, market: { notes: [196, 294] },
  train: { noise: 220, beat: 2.6 }, theater: { notes: [247], sweep: 36 }, lab: { notes: [82], noise: 320, beat: 0.7 },
  fort: { notes: [131, 196] }, cove: { noise: 420, beat: 0.3 },
};
let wanted = null, playing = null, bed = [];
export function setRoom(id) { wanted = id; hum(); }
function hush() {
  for (const n of bed) { try { if (n.stop) n.stop(); n.disconnect(); } catch (e) { /* gone already */ } }
  bed = [];
  playing = null;
}
function hum() {
  if (!ctx || playing === wanted) return;
  hush();
  playing = wanted;
  const b = BEDS[wanted];
  if (!b) return;
  const gain = ctx.createGain();
  gain.gain.value = 0.022;
  gain.connect(master);
  bed.push(gain);
  const lfo = (rate, depth, param) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = rate;
    g.gain.value = depth;
    o.connect(g).connect(param);
    o.start();
    bed.push(o, g);
  };
  for (const f of b.notes || []) {
    const o = ctx.createOscillator();
    o.frequency.value = f;
    o.connect(gain);
    o.start();
    bed.push(o);
    if (b.sweep) lfo(0.05, b.sweep, o.frequency);
  }
  lfo(b.beat || 0.08, b.beat ? 0.016 : 0.006, gain.gain);
}
const SCALE = [392, 440, 523, 587, 659, 784, 880];
const TUNES = [
  [0, 2, 4, 2, 5, 4, 2, -1, 1, 3, 5, 3, 4, 2, 0, -1],
  [2, -1, 2, 3, -1, 3, 4, -1, 2, -1, 1, 0, -1, 0, 1, -1],
];
export function setTune(n) { tune = n; step = 0; if (musicTimer) { clearInterval(musicTimer); musicTimer = 0; startMusic(); } }
function startMusic() {
  if (musicTimer || !ctx) return;
  musicTimer = setInterval(() => {
    if (document.hidden || paused) return;
    const note = TUNES[tune][step % 16];
    if (note >= 0) tone(SCALE[note] * (tune ? 0.5 : 1), 0, 0.5, { gain: 0.028 });
    if (step % 4 === 0) tone([131, 175, 147, 196][(step / 4) % 4], 0, 0.9, { type: 'triangle', gain: 0.035 });
    step++;
  }, tune ? 260 : 340);
}
// Silence while the screen is covered or put away.
export function pause() {
  if (!paused) quiet();
  paused = true;
  if (ctx && ctx.state === 'running') ctx.suspend();
}
export function resume() {
  paused = false;
  if (ctx && ctx.state === 'suspended') ctx.resume();
}
// Short lines read aloud with the tablet's own offline voice, for a child who is still learning to read.
export function speak(text, pitch = 1.15) {
  if (paused || muted() || !window.speechSynthesis) return;
  try {
    quiet();
    const line = new SpeechSynthesisUtterance(text);
    line.rate = 0.95;
    line.pitch = pitch;
    window.speechSynthesis.speak(line);
  } catch (e) { /* the words are on screen too */ }
}
export function quiet() {
  try { window.speechSynthesis?.cancel(); } catch (e) { /* no voice here */ }
}
export function shutdown() {
  quiet();
  hush();
  clearInterval(musicTimer); musicTimer = 0;
  if (ctx) { ctx.close(); ctx = null; master = null; }
}
