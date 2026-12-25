// How the seekers act: each has a silly habit, and all of them are easy to fool.
// An act bends the seeker's body for a moment on top of its usual bobbing. k runs 0 to 1.
const wave = Math.sin, PI = Math.PI;
const bump = (k) => wave(k * PI);
export const ACTS = {
  look: { dur: 1.6, move: (b, k) => { b.rotation.y += wave(k * PI * 2) * 0.7; } },
  think: { dur: 1.8, move: (b, k) => { b.rotation.z += bump(k) * 0.35; b.position.y += wave(k * PI * 6) * 0.03; } },
  // Up close: leans right in with the glass.
  lean: { dur: 2.6, move: (b, k) => { const e = Math.min(1, k * 4) * Math.min(1, (1 - k) * 5); b.rotation.x += e * 0.32; b.position.z += e * 0.35; b.rotation.z += wave(k * PI * 4) * 0.12 * e; } },
  accuse: { dur: 2.2, move: (b, k) => { const hop = k < 0.35 ? Math.abs(wave(k / 0.35 * PI * 2)) : 0; b.position.y += hop * 0.35; if (k > 0.6) { const s = bump((k - 0.6) / 0.4); b.scale.y *= 1 - s * 0.22; b.rotation.x += s * 0.2; } } },
  sneeze: { dur: 2.0, sound: 'sneeze', at: 0.62, puff: true, move: (b, k) => { if (k < 0.6) { b.rotation.x -= k * 0.8; b.scale.y *= 1 + k * 0.2; } else { const s = bump(Math.min(1, (k - 0.6) / 0.25)); b.rotation.x += s * 0.8; b.position.z += s * 0.3; b.scale.y *= 1 - s * 0.25; } } },
  spin: { dur: 1.5, sound: 'whirl', at: 0, move: (b, k) => { b.rotation.y += (k * k * (3 - 2 * k)) * PI * 4; if (k > 0.8) b.rotation.z += wave(k * 60) * 0.12; } },
  tailchase: { dur: 2.2, sound: 'whirl', at: 0, move: (b, k) => { b.rotation.y += k * PI * 6; b.position.x += wave(k * PI * 6) * 0.35; b.position.z += Math.cos(k * PI * 6) * 0.35 - 0.35; b.rotation.z += 0.25 * bump(k); } },
  thump: { dur: 1.7, sound: 'thump', at: 0, move: (b, k) => { const h = Math.abs(wave(k * PI * 4)); b.position.y += h * 0.55; b.scale.y *= 0.86 + h * 0.2; } },
  sniff: { dur: 2.0, sound: 'sniff', at: 0.1, move: (b, k) => { const e = Math.min(1, k * 5) * Math.min(1, (1 - k) * 5); b.rotation.x += e * (0.45 + wave(k * 50) * 0.1); b.position.y -= e * 0.2; b.position.x += wave(k * PI * 4) * 0.25 * e; } },
  upside: { dur: 2.4, sound: 'whirl', at: 0, move: (b, k) => { const e = Math.min(1, k * 4) * Math.min(1, (1 - k) * 4); b.rotation.z += e * PI; b.position.x += wave(k * PI * 3) * 0.12; } },
  reboot: { dur: 2.4, sound: 'reboot', at: 0.1, move: (b, k) => { if (k < 0.55) { b.rotation.z += k * 0.7; b.scale.y *= 1 - k * 0.2; } else { b.position.y += wave(k * 90) * 0.04; b.rotation.z += (1 - k) * 0.6; } } },
  doze: { dur: 2.6, sound: 'snore', at: 0.05, move: (b, k) => { const e = k < 0.7 ? k / 0.7 : 0; b.rotation.x += e * 0.6; b.rotation.z += e * 0.25; b.position.y -= e * 0.2; if (k >= 0.7) b.position.y += bump((k - 0.7) / 0.3) * 0.7; } },
  trip: { dur: 1.7, sound: 'thump', at: 0.45, puff: true, move: (b, k) => { const e = Math.min(1, k * 2.2); b.rotation.x += e < 1 ? e * PI * 2 : 0; b.position.y -= bump(e) * 0.25; if (e === 1) b.scale.y *= 1 - bump((k - 0.45) / 0.55) * 0.18; } },
  // She jumps out: up he goes, all the way round, and lands laughing.
  boo: { dur: 1.9, sound: 'yelp', at: 0, move: (b, k) => { const up = Math.min(1, k / 0.55); b.position.y += bump(up) * 1.5; b.rotation.y += up * PI * 4; b.scale.y *= 1 + bump(up) * 0.25; if (up === 1) b.position.y += Math.abs(wave((k - 0.55) * PI * 9)) * 0.14; } },
  dance: { dur: 2.2, move: (b, k) => { b.position.y += Math.abs(wave(k * PI * 5)) * 0.25; b.rotation.z += wave(k * PI * 5) * 0.3; } },
};
export function perform(seeker, dt) {
  const a = seeker.acting, body = seeker.root.children[0];
  // Usual bobbing sets some of these each frame; the rest go back to rest here.
  body.position.x = body.position.z = 0;
  body.rotation.x = body.rotation.y = 0;
  body.scale.set(1, 1, 1);
  if (!a) return null;
  a.t += dt;
  const act = ACTS[a.name], k = Math.min(1, a.t / act.dur);
  act.move(body, k);
  let cue = null;
  if (!a.cued && k >= (act.at || 0)) { a.cued = true; cue = act; }
  if (k >= 1) seeker.acting = null;
  return cue;
}
export const start = (seeker, name) => { seeker.acting = { name, t: 0, cued: false }; };

// Who they are. gags: [what they do, what they say]. fooled: what they decide after staring right at her.
export const HABITS = {
  pantry: {
    tag: 'very sure, very wrong', hello: 'I see everything. Except where I left my snack.', pitch: 0.9,
    gags: [['spin', 'I can turn my head ALL the way… whoa. Dizzy.'], ['sneeze', 'Pepper! Ah… ah… CHOO!'], ['trip', 'I meant to do that.']],
    fooled: ['A lovely bit of kitchen. Carry on, kitchen.', 'This wall is hoo-hoo-hoorribly normal.', 'I solved it! It’s… nothing.'],
  },
  studio: {
    tag: 'chases his own tail', hello: 'Art expert coming through! Do not touch the art.', pitch: 1.5,
    gags: [['tailchase', 'Something is following me! …Oh. My tail.'], ['think', 'Is this art? It might be art.'], ['sneeze', 'Glitter! Ah… ah… CHOO!']],
    fooled: ['Bold colors. A real masterpiece. Moving on!', 'I’d hang this on my fridge.', 'Best painting ever. It even has a nose!'],
  },
  market: {
    tag: 'gets hungry fast', hello: 'I only came for carrots. And you!', pitch: 1.4,
    gags: [['thump', 'Thump thump! That means I am serious.'], ['sniff', 'Carrots? No. Focus, Clover. Focus.'], ['trip', 'Who put a floor there?']],
    fooled: ['Not a carrot. Not interested.', 'Smells like paint. Must be a stall.', 'Hmm! Two for one? No thanks.'],
  },
  train: {
    tag: 'follows his nose', hello: 'Tickets, please! And sniffs, please!', pitch: 0.7,
    gags: [['sniff', 'Sniff sniff… I smell… a sandwich!'], ['tailchase', 'Got you! Oh. Hello, tail.'], ['trip', 'Bumpy train! Whoops.']],
    fooled: ['This suitcase has very nice eyes.', 'Good seat. Sit, seat. Stay!', 'My nose says yes. My eyes say wall.'],
  },
  theater: {
    tag: 'looks at it upside down', hello: 'Lights down! Ears up!', pitch: 1.7,
    gags: [['upside', 'Let me look at it the right way up.'], ['sneeze', 'Popcorn in my nose! Ah… CHOO!'], ['spin', 'Swoosh! That was my movie move.']],
    fooled: ['Shhh! You’re blocking the… oh, it’s a curtain.', 'Three stars. Good wall. A bit quiet.', 'Even upside down, it’s just a wall.'],
  },
  lab: {
    tag: 'needs a little reboot', hello: 'Beep! Finding mode: ON.', pitch: 0.5,
    gags: [['reboot', 'Error. Too… many… colors. Beep! I’m back.'], ['spin', 'Scanning! Scanning! Wheee!'], ['think', 'Result: ninety percent wall. Ten percent… wall.']],
    fooled: ['Scan complete: one hundred percent wall.', 'Beep. This rock is smiling. Rocks are nice.', 'No chameleon here. I am never wrong. Beep.'],
  },
  fort: {
    tag: 'falls asleep on the job', hello: 'Yaaawn. Ready or… what was I doing?', pitch: 0.6,
    gags: [['doze', 'I’m wide awake. I’m… zzz… AWAKE!'], ['sniff', 'I smell cookies under a pillow.'], ['trip', 'Soft landing. I’ll stay here a bit.']],
    fooled: ['What a cozy blanket. Night night, blanket.', 'Too sleepy to be fooled. It’s a pillow.', 'Shh. This wall is asleep.'],
  },
  cove: {
    tag: 'counts on all eight arms', hello: 'I’ve got eight arms and I’ll use them all!', pitch: 1.3,
    gags: [['spin', 'Oops! My arms are in a knot.'], ['sneeze', 'Bubbles! Ah… ah… BLOOP!'], ['thump', 'Is it here? Or here? Or here? Or here?']],
    fooled: ['A fine piece of coral. Very coral-y.', 'Eight arms up for this nice rock!', 'Just seaweed. I see weed. Ha ha!'],
  },
};
// Things a seeker proudly catches instead of her: [name, x, y, z].
export const PROPS = {
  pantry: [['cookie jar', -2.6, 1.2, -1.3], ['pasta box', 0.1, 1.3, -2.4], ['flour bin', 3.5, 0.9, -0.2], ['teapot', -0.9, 0.5, -1.8], ['flour sack', 4.0, 0.8, 1.5]],
  studio: [['easel', -2.7, 1.8, -1.9], ['paint pot', 3.4, 0.5, 0.7], ['stool', -3.4, 0.8, 1.3], ['plant', -4.1, 1.2, -0.3], ['easel', 2.3, 1.8, -1.8]],
  market: [['pumpkin', -0.4, 0.5, -0.4], ['barrel', 1.9, 0.8, 1.8], ['box of cabbages', 3.5, 0.9, 0.6], ['sunflower', -4.2, 1.5, -0.6], ['apple', -2.7, 1.2, -2.1]],
  train: [['suitcase', 3.8, 0.7, 0.3], ['seat', -1.0, 0.9, -2.1], ['door', 3.7, 1.6, -3.0], ['pole', -2.2, 1.6, -0.8], ['purple bag', -3.8, 0.6, 0.7]],
  theater: [['popcorn machine', 3.5, 1.4, -0.9], ['movie poster', -4.0, 2.7, -3.1], ['empty chair', -1.9, 1.0, 0.9], ['curtain', 2.5, 2.2, -3.0], ['snack counter', 3.6, 0.9, 1.9]],
  lab: [['bubble tank', -3.8, 1.5, -1.7], ['barrel', -3.7, 0.7, -0.1], ['rock', 3.8, 0.5, 2.1], ['control desk', 0.2, 0.9, -2.0], ['cupboard', 4.0, 1.3, -2.3]],
  fort: [['teddy', 3.9, 1.3, 1.5], ['toy box', -3.6, 1.0, 1.2], ['drum', 1.9, 0.8, 2.2], ['bookshelf', -0.3, 1.4, -2.7], ['bunk bed', -3.1, 1.1, -1.4]],
  cove: [['treasure chest', 1.9, 1.0, -1.7], ['clam', -2.9, 0.9, 1.2], ['sandcastle', 0.2, 1.1, 0.5], ['starfish', 3.8, 1.3, 1.3], ['coral', -3.8, 1.6, -2.0]],
};
export const ACCUSE = [(n) => `Got you! …Oh. Sorry, ${n}.`, (n) => `Aha! You can’t fool me, ${n}. Wait.`, (n) => `Found you! No? Just a ${n}? Rats.`];
export const NEAR = ['Wait a minute…', 'Did that just blink?', 'Hmmm. Suspicious.', 'What have we here?'];
export const PATTER = ['What was that pitter-patter?', 'Did something just run?', 'I heard little feet!'];
export const COLD_TRAIL = ['Still warm! Somebody was JUST here.', 'Aha! …Nobody. Sneaky!', 'She was here. I can smell paint.'];
