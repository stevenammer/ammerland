// Close-up squish sounds that answer to how fast and how hard a finger moves. Shares the app's mute switch.
import { RATE, TAKES, take, loop } from './sounds.js';

let ctx = null, out = null, rub = null, choice = null, paused = false, busy = 0;

export function muted() {
  if (choice !== null) return choice;
  try { return localStorage.getItem('wow.muted') === '1'; } catch (e) { return false; }
}
export function setMuted(on) {
  choice = on;
  if (out) out.gain.value = on ? 0 : 1;
  if (on) { rubStop(); window.speechSynthesis?.cancel(); }
  try { localStorage.setItem('wow.muted', on ? '1' : '0'); } catch (e) { /* still muted for now */ }
}

// ---------- the sound shelf ----------
// name -> takes. Each is made here the first time it's wanted, unless a recording was put in its place.
const shelf = new Map(), last = new Map();
function buffer(data) { const b = ctx.createBuffer(1, data.length, RATE); b.getChannelData(0).set(data); return b; }
function anyTake(name) {
  let takes = shelf.get(name);
  if (!takes) shelf.set(name, (takes = [buffer(take(name, 0))]));
  // Never the same one twice running.
  let i = Math.floor(Math.random() * takes.length);
  if (takes.length > 1 && i === last.get(name)) i = (i + 1) % takes.length;
  last.set(name, i);
  return takes[i];
}
function anyLoop(name) {
  if (!shelf.has('loop:' + name)) shelf.set('loop:' + name, [buffer(loop(name))]);
  return shelf.get('loop:' + name)[0];
}
// Recorded sounds go in here, by the same names: useSamples({ squish: ['sounds/squish-1.ogg'], 'loop:wet': ['sounds/rub.ogg'] }).
// They must be files inside the app: a plain path to a sound, never an address. Anything else is left alone,
// and anything that won't load keeps the made sound.
export const packaged = (file) => typeof file === 'string' && /^\/?(?:[\w-]+\/)*[\w-]+(?:\.[\w-]+)*\.(?:ogg|mp3|m4a|wav|webm)$/i.test(file);
export async function useSamples(files) {
  unlock();
  if (!ctx) return 0;
  let used = 0;
  for (const [name, list] of Object.entries(files)) {
    const got = [];
    for (const file of [].concat(list)) try {
      if (!packaged(file)) continue;
      got.push(await ctx.decodeAudioData(await (await fetch(file, { redirect: 'error' })).arrayBuffer()));
    } catch (e) { /* the made one stays */ }
    if (got.length) { shelf.set(name, got); recorded.add(name); used += got.length; }
  }
  return used;
}
const recorded = new Set();
// The rest of the takes are made one at a time between frames, so nothing stalls.
const queue = [];
let stocking = 0;
function stockOne() {
  // Done, muted or put away: no more ticking. The next touch starts it again.
  if (!queue.length || !ready()) { clearInterval(stocking); stocking = 0; return; }
  if (busy > 4) return;
  const [name, i] = queue.shift(), have = shelf.get(name) || [];
  if (recorded.has(name) || have.length > i) return;
  have.push(buffer(take(name, have.length))); shelf.set(name, have);
}
function stock(names) {
  for (const name of names) for (let i = (shelf.get(name) || []).length; i < TAKES[name]; i++) if (!queue.some((q) => q[0] === name && q[1] === i)) queue.push([name, i]);
  if (queue.length && !stocking) stocking = setInterval(stockOne, 110);
}

// ---------- the way out ----------
// Everything passes through here: highs rolled off, loud moments held down, and a hard ceiling nothing gets over.
export const CEILING = 0.5;
export function chain(c) {
  const into = c.createGain(), soft = c.createBiquadFilter(), warm = c.createBiquadFilter(), comp = c.createDynamicsCompressor(), stop = c.createWaveShaper();
  soft.type = 'lowpass'; soft.frequency.value = 5200; soft.Q.value = 0.5;
  warm.type = 'lowshelf'; warm.frequency.value = 220; warm.gain.value = 3;
  comp.threshold.value = -20; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.16; comp.knee.value = 14;
  const curve = new Float32Array(2049);
  for (let i = 0; i < curve.length; i++) curve[i] = CEILING * Math.tanh((i / 1024 - 1) * 1.7);
  stop.curve = curve;
  into.connect(soft).connect(warm).connect(comp).connect(stop).connect(c.destination);
  // A little of the table and room, so every sound seems to happen right there.
  if (c.createDelay) {
    const echo = c.createDelay(0.2), dull = c.createBiquadFilter(), back = c.createGain();
    echo.delayTime.value = 0.043; dull.type = 'lowpass'; dull.frequency.value = 1500; back.gain.value = 0.2;
    into.connect(echo).connect(dull).connect(back).connect(soft);
    back.connect(echo);
  }
  return into;
}
export function unlock() {
  try {
    if (!ctx) {
      ctx = new AudioContext({ latencyHint: 'interactive' });
      out = chain(ctx); out.gain.value = muted() ? 0 : 1;
      stock([FEEL[feeling].press, FEEL[feeling].let, FEEL[feeling].pull, 'bubble']);
    }
    if (ctx.state === 'suspended' && !paused) ctx.resume();
    stock([]);
  } catch (e) { /* the game works without sound */ }
}
export function pause() { if (!paused) window.speechSynthesis?.cancel(); paused = true; rubStop(); if (ctx && ctx.state === 'running') ctx.suspend(); }
export function resume() { paused = false; if (ctx && ctx.state === 'suspended') ctx.resume(); }
const ready = () => ctx && !paused && !muted();
const rnd = (a, b) => a + Math.random() * (b - a);

export function play(name, { gain = 1, rate = 1, pan = 0, at = 0 } = {}) {
  if (!ready() || busy >= 14) return;
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = anyTake(name); s.playbackRate.value = rate * rnd(0.94, 1.07);
  g.gain.value = gain;
  let end = s.connect(g);
  if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-0.7, Math.min(0.7, pan)); end = end.connect(p); }
  end.connect(out);
  busy++; s.onended = () => { busy--; };
  s.start(ctx.currentTime + at);
}

// ---------- what things are made of ----------
// press, let go, pull, the loop under a moving finger, the odd extra while rubbing, and how bright it all is.
const FEEL = {
  glossy: { press: 'squish', let: 'release', pull: 'stretch', loop: 'wet', extra: 'bubble', loud: 1, rate: 1 },
  butter: { press: 'smear', let: 'smear', pull: 'smear', loop: 'dry', extra: null, loud: 0.8, rate: 0.85 },
  cloud: { press: 'fizz', let: 'fizz', pull: 'fizz', loop: 'snow', extra: null, loud: 0.75, rate: 1 },
  jelly: { press: 'wobble', let: 'wobble', pull: 'release', loop: 'wet', extra: 'bubble', loud: 0.9, rate: 1.1 },
  crunchy: { press: 'crunch', let: 'crunch', pull: 'crunch', loop: 'beads', extra: 'crunch', loud: 0.9, rate: 1 },
  mermaid: { press: 'squish', let: 'release', pull: 'stretch', loop: 'wet', extra: 'note', loud: 0.9, rate: 1.12 },
  foam: { press: 'foam', let: 'rise', pull: 'foam', loop: 'dry', extra: null, loud: 0.9, rate: 1 },
  gel: { press: 'wobble', let: 'release', pull: 'squish', loop: 'wet', extra: 'bubble', loud: 0.9, rate: 1 },
  glitter: { press: 'squish', let: 'wobble', pull: 'squish', loop: 'wet', extra: 'note', loud: 0.85, rate: 1.1 },
  plush: { press: 'smear', let: 'foam', pull: 'smear', loop: 'dry', extra: null, loud: 0.6, rate: 0.9 },
  rubber: { press: 'click', let: 'click', pull: 'smear', loop: 'dry', extra: null, loud: 0.7, rate: 0.9 },
};
let feeling = 'glossy';
export function feel(kind) {
  feeling = FEEL[kind] ? kind : 'glossy';
  if (ctx) stock([FEEL[feeling].press, FEEL[feeling].let, FEEL[feeling].pull]);
}
// How hard, 0 to 1. A gentle touch is quiet and low; a firm one is full.
export function press(pan = 0, power = 0.6) { const f = FEEL[feeling]; play(f.press, { gain: f.loud * (0.35 + 0.65 * power), rate: f.rate * (1.12 - power * 0.24), pan }); }
export function letGo(pan = 0, power = 0.6) { const f = FEEL[feeling]; play(f.let, { gain: f.loud * (0.3 + 0.55 * power), rate: f.rate * (1.1 - power * 0.15), pan }); }
export function pull(pan = 0, amount = 0.5) { const f = FEEL[feeling]; play(f.pull, { gain: f.loud * (0.3 + 0.5 * amount), rate: f.rate * (0.85 + amount * 0.4), pan }); }
export function pop(size = 0.5, pan = 0) { play('bubble', { gain: 0.7 + size * 0.3, rate: 1.7 - size, pan }); }

// A rude noise now and then: rare, and never twice close together, so it stays funny.
let tooted = 0;
export function toot(chance = 0.07) {
  if (!ready() || performance.now() - tooted < 20000 || Math.random() > chance) return false;
  tooted = performance.now();
  play('fart', { gain: 0.55, rate: rnd(0.8, 1.35) });
  return true;
}
export function rubStart() {
  if (!ready() || rub) return;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = anyLoop(FEEL[feeling].loop); s.loop = true;
  f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.value = 500;
  g.gain.value = 0;
  s.connect(f).connect(g).connect(out);
  s.start(0, rnd(0, 1.8));
  rub = { s, f, g, gone: 0, t: 0 };
}
// speed is in screen pixels a millisecond: a slow drag is about 0.2, a fast swipe 2 or more.
export function rubMove(speed, pan = 0, power = 0.5) {
  if (!ready() || !rub) return;
  // Thirty times a second is plenty for the ear.
  rub.gone += speed * 16;
  if (ctx.currentTime - rub.t < 0.03) return;
  rub.t = ctx.currentTime;
  const f = FEEL[feeling], v = Math.min(1, Math.pow(speed / 1.8, 0.7)), t = ctx.currentTime;
  rub.g.gain.cancelScheduledValues(t);
  rub.g.gain.setTargetAtTime(v * (0.45 + 0.55 * power) * f.loud, t, 0.035);
  rub.g.gain.setTargetAtTime(0, t + 0.09, 0.08);
  rub.f.frequency.setTargetAtTime(420 + v * 3000 - power * 250, t, 0.04);
  rub.s.playbackRate.setTargetAtTime(f.rate * (0.8 + v * 0.4), t, 0.05);
  // Now and then something extra, more often the further the finger has gone.
  if (f.extra && rub.gone > 90) { rub.gone = rnd(-70, 20); if (f.extra === 'note') play('note', { gain: 0.1, rate: [1, 1.122, 1.26, 1.498, 1.682][Math.floor(rnd(0, 5))] * 1.5, pan }); else play(f.extra, { gain: 0.14 + v * 0.3, pan: pan + rnd(-0.3, 0.3) }); }
}
export function rubStop() {
  if (!rub) return;
  const { s, g } = rub;
  rub = null;
  try { g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setTargetAtTime(0, ctx.currentTime, 0.03); s.stop(ctx.currentTime + 0.2); } catch (e) { /* gone already */ }
}

const tune = (steps, gap, gain) => steps.forEach((n, i) => play('note', { at: i * gap, gain, rate: Math.pow(2, n / 12) }));
export const sfx = {
  tap: () => play('click', { gain: 0.4, rate: 1.3 }),
  pop: (n = 0) => play('pop', { gain: 0.9, rate: 0.9 + (n % 7) * 0.06 }),
  coin: () => tune([12, 17], 0.08, 0.4),
  chime: () => tune([7, 11, 16], 0.09, 0.35),
  fanfare: () => tune([0, 4, 7, 12, 7, 12, 16], 0.11, 0.42),
  nope: () => tune([3, -2], 0.13, 0.3),
  shake: () => { for (let i = 0; i < 3; i++) play('crunch', { at: i * 0.11, gain: 0.4 }); },
  sprinkle: (pan = 0) => play('sprinkle', { gain: 0.6, pan }),
  pour: () => play('pour', { gain: 0.8 }),
  fold: () => play('fold', { gain: 0.9 }),
  snap: () => play('snap', { gain: 0.7 }),
};
export function say(text, who) {
  if (paused || muted() || !window.speechSynthesis || !text) return;
  try {
    window.speechSynthesis.cancel();
    const line = new SpeechSynthesisUtterance(text);
    line.rate = 0.95; line.pitch = 1.2; line.who = who;
    window.speechSynthesis.speak(line);
  } catch (e) { /* the picture says it too */ }
}
// A game's own sounds, made as numbers at RATE. They play by name like the rest, with the same mute and pause.
export function addSounds(sounds) {
  if (!ctx) return false;
  for (const [name, takes] of Object.entries(sounds)) if (!shelf.has(name)) { shelf.set(name, takes.map(buffer)); recorded.add(name); }
  return true;
}
