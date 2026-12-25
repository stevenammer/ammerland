// Lists every line worth recording, most wanted first, for scripts/make-voices.py. Prints JSON.
// The words come from the app's own files, so a changed story shows up here as a new line to record.
import { createRequire } from 'node:module';
import { readFileSync, readdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url), root = fileURLToPath(new URL('../', import.meta.url));
// HIDE_FROM points at another copy of the hide and seek, for one that is not merged yet.
const at = (p) => (process.env.HIDE_FROM && p.startsWith('hide3d/') ? path.join(process.env.HIDE_FROM, p) : path.join(root, 'overlay', p)), text = (p) => readFileSync(at(p), 'utf8');
const source = process.env.APP_SOURCE || path.join(os.homedir(), 'family-web-app');
const key = require(at('shared/voice-player.js')).key;
const page = {}; page.window = page;
for (const f of ['reading/storybook.js', 'reading/story-data.js']) new Function('window', text(f)).call(page, page);
const { sentences } = page.BookReader;

const out = [], seen = new Set();
// group: which screens load it. who: whose voice. say: how to pronounce it when the spelling misleads.
function add(group, who, line, extra = {}) {
  const k = key(line);
  if (!/[\p{L}\p{N}]/u.test(k)) return;
  const id = `${group}|${who}|${k}`;
  if (seen.has(id)) return;
  seen.add(id); out.push({ group, who, text: k, ...extra });
}
const each = (group, who, block) => { for (const s of sentences(block)) add(group, who, s); };

// 0. The Christmas surprise, on the home screen.
for (const m of text('xmas/show.js').matchAll(/(?:\bsay\(|card\([^)]*?)([^;\n]*)/g)) for (const q of m[1].matchAll(/'([^']*[.!?])'/g)) each('home', 'reader', q[1]);

// Welcome and room lines, with the names on screen. No names of people; anything with one is left to the tablet's voice.
const ROOM = ['Welcome to Ammerland!', 'Welcome to your room!', 'Welcome back!', 'A present for you! Tap it to open it.', 'Meet Floofers!', 'Pick your room buddy.', 'Tap something in your room to play.', 'Not today. Ask a grown-up.', 'All done for now!',
  'My Room', 'MyCraft', 'Fashion Show', 'Glam Station', 'Hide and Seek', 'Slime Factory', 'Fidget Collection', 'Fidget Trading', 'My Channel', 'Movie Night', 'Movie Trivia', 'My Favorite Part of the Day', 'Authored by Me', 'Illustrated by Me', 'How Do I Spell', 'Brain Grower', 'Treasure Chest', 'What Was I Supposed to Be Doing?', 'Calendar', 'FamilyTube', 'Dad, Can You...',
  'Art Easel', 'Toy box', 'Pet bed', 'Lamp', 'Poster', 'Window', 'Plant', 'Star cushion', 'Dress form', 'TV', 'Floofers', 'Back to my room', 'Talk Practice', 'Decorate my room', 'Short stories'];
for (const l of ROOM) for (const s of l.endsWith('...') ? [l] : sentences(l)) add('home', 'reader', s);

// 1. Stories and starter books, sentence by sentence, then their questions.
for (const s of page.SHORT_STORIES) { add('stories', 'reader', s.title); each('stories', 'reader', s.text); }
add('stories', 'reader', 'The end.');
const shelf = path.join(source, 'reading/starter-books');
const books = readdirSync(shelf).filter((f) => f.endsWith('.json') && f !== 'manifest.json').map((f) => JSON.parse(readFileSync(path.join(shelf, f), 'utf8')));
for (const b of books) { add('stories', 'reader', b.title); for (const s of b.sections) each('stories', 'reader', s); }
for (const s of page.SHORT_STORIES) for (const [ask, answer] of s.questions) { each('stories', 'reader', ask); each('stories', 'reader', answer); }
for (const b of books) for (const q of b.quiz.questions) { each('stories', 'reader', q.q); for (const c of q.choices) each('stories', 'reader', c); }

// 2. Spelling: the letters, then every word, commonest first.
for (const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') add('spell', 'reader', c, { letter: true });
add('spell', 'reader', 'apostrophe');
for (const w of require(at('how-spell/words.js'))) add('spell', 'reader', w, { word: true });

// 3. People who talk. Trading friends first (few lines, heard often), then Dress Up's fixed lines, then the seekers.
const models = text('fidget-trade/models.js');
for (const m of models.matchAll(/\{ id: '(\w+)', name: '([^']+)', loves:.*?hello: '([^']+)', yes: '([^']+)', love: '([^']+)', more: '([^']+)', keep: '([^']+)'/g)) {
  for (const line of m.slice(3)) add('trade', m[1], line);
  add('trade', m[1], 'I have a present for you!');
}
const W = require(at('dress-to-impress/show.js')), L = require(at('dress-to-impress/logic.js'));
const say = require(at('dress-to-impress/voice.js'))({}).words;
const dress = (who, line) => { for (const s of sentences(say(line))) add('dress', who, s); };
for (const r of W.RIVALS) { dress(r.id, `I'm ${r.name}. ${r.hello}`); dress(r.id, 'Thank you! That made my whole day!'); }
for (const s of ['First place!', 'Second place! So close!', 'Third place! On the podium!']) dress('reader', s);
for (const t of Object.keys(L.THEMES)) for (const r of Object.values(W.RIBBONS)) dress('reader', `You won the ${t} ${r[1]} Ribbon!`);
for (const [, id] of W.GIFTS) dress('reader', `And a present: ${L.displayName(id)}!`);
const themes = Object.keys(L.THEMES), colors = ['pink', 'purple', 'blue', 'red', 'yellow', 'green', 'teal', 'orange', 'white', 'black', 'silver', 'brown'];
const up = (s) => s[0].toUpperCase() + s.slice(1), name = (id) => L.displayName(id).toLowerCase();
for (const t of themes) { dress('juno', `That's ${t} all over!`); dress('juno', `I knew right away it was ${t}.`); }
for (const s of ["You walked in like you owned the runway. That's the spirit!", "I'd never have thought of it. Brave! Clever!"]) dress('juno', s);
for (const s of ['A blank canvas, darling! I can hardly wait to see it painted.', 'A whole parade! So calm, so cool. Very sure of itself. What an entrance! They sing! My tail feathers are jealous, darling.']) dress('plume', s);
for (const n of [5, 6, 7, 8]) dress('plume', `I counted ${n} bright colors, darling!`);
for (const s of ['Layers! I do love layers. I could count them all day. You thought of everything. What a lovely touch. You gave the trim its very own color. I noticed! Just the right finishing touch. Beautiful stitching. Neat and simple. Every button in its place. I like to start with one good button, too.']) dress('button', s);
for (const s of ['My flowers would love you.']) dress('marigold', s);
dress('zip', 'Race you to the snack table?'); dress('velvet', 'I gasped. I actually gasped.'); dress('cosmo', 'Beep! Very stylish!'); dress('pepper', "I'd add spots!");
for (const c of colors) {
  dress('marigold', `So much ${c}!`); dress('velvet', `The ${c}!`); dress('cosmo', `${up(c)} detected.`); dress('wren', `I love how you used ${c}.`);
  dress('plume', `${up(c)} from top to toe, darling!`);
}

const hide = text('hide3d/game.js'), seekers = [...text('hide3d/seekers.js').matchAll(/name: '(\w+)', kind: '(\w+)'/g)].map((m) => ({ name: m[1], kind: m[2] }));
const list = (n) => [...hide.match(new RegExp(`const ${n} = \\[([\\s\\S]*?)\\];`))[1].matchAll(/'([^']*)'/g)].map((m) => m[1]);
const spotted = [...hide.match(/const SPOTTED = \{(.*?)\};/)[1].matchAll(/: '([^']*)'/g)].map((m) => m[1]);
const lessons = [...hide.match(/const LESSONS = \[([\s\S]*?)\n\];/)[1].matchAll(/\['\w+', '([^']*)'/g)].map((m) => m[1]);
const parts = (who, line) => { for (const s of sentences(line)) add('hide', who, s); };
// Newer hide and seek: each seeker has their own jokes, and catches things from their own room.
const act = readdirSync(path.dirname(at('hide3d/game.js'))).includes('acting.js') ? await import(at('hide3d/acting.js')) : null;
const rooms = [...text('hide3d/seekers.js').matchAll(/^  (\w+): \{ name: '\w+', kind: '(\w+)'/gm)].map((m) => [m[1], m[2]]);
for (const s of seekers) for (const l of ['Ready or not, here I come!', 'I looked right at you… and kept walking!', 'Peekaboo! I see you!', 'I give up! Where are you?', ...list('NEAR_LINES')]) parts(s.kind, l);
if (act) for (const [room, kind] of rooms) {
  const h = act.HABITS[room];
  for (const l of [h.hello, ...h.gags.map((g) => g[1]), ...h.fooled, ...act.NEAR, ...act.PATTER, ...act.COLD_TRAIL, 'Hm. Just paint. Nothing there. Probably. Must have been the wind.', 'Hm! That is a VERY nice wall.', 'Waaah! Ha ha! You were RIGHT THERE!', 'Eek! Oh, you clever lizard!', 'Yikes! Ha! I looked at you TWICE!']) parts(kind, l);
  for (const [thing] of act.PROPS[room]) for (const say of act.ACCUSE) parts(kind, say(thing));
}
if (act) for (const l of ['Pass the tablet! Player 1, can you find the hidden chameleon? Player 2, can you find the hidden chameleon?', 'Player 1 vanished! Player 2 vanished! It’s a tie! Player 1 hid the longest! Player 2 hid the longest! Now swap: Player 2 hides and Player 1 seeks. Great painting, both of you!']) parts('reader', l);
for (const s of seekers) parts('reader', `${s.name} is counting. No peeking!`);
for (const l of [...lessons, 'Ready? Press Hide!', 'When you see FREEZE, tap it fast!', 'You won! Peekaboo! All found! Time is up!', ...list('SEEK_TIPS'), ...list('HIDE_TIPS'), 'Match more for more stars! Perfect blend. One little wiggle. Freeze every time for 3 stars!', 'So close! Try again!']) parts('reader', l);
const rules = await import(at('hide3d/rules.js'));
for (const v of Object.values(rules)) if (Array.isArray(v)) for (const r of v) if (r && r.win && r.prize) parts('reader', r.win);
for (const l of [...list('HIDE_LINES'), ...list('SEEK_LINES'), ...spotted, 'Hoot got lucky. Hoot squinted and just missed you. Hoot would still be looking!']) {
  if (l.includes('Hoot')) for (const s of seekers) parts('reader', l.replaceAll('Hoot', s.name)); else parts('reader', l);
}
for (let n = 0; n <= 8; n++) for (let of = Math.max(1, n + 1); of <= 8; of++) if (of >= 3) parts('reader', `You found ${n} of ${of}.`);
for (const s of seekers) for (const l of list('HOOT_LINES')) parts(s.kind, l);

// 4. Toy, pack and slime names, blocks goals.
const { FIDGETS, PACKS } = await import(at('fidget-trade/catalog.js')), slime = await import(at('slime-maker/logic.js'));
for (const t of [...PACKS, ...slime.KINDS, ...slime.COLORS, ...FIDGETS]) add('trade', 'reader', t.name);
for (const n of ['MIXINS', 'STICKERS']) for (const m of text('slime-maker/app.js').match(new RegExp(`const ${n} = (\\[\\[.*?\\]\\]);`))[1].matchAll(/'[^']*', '[^']*', '([^']*)'/g)) add('trade', 'reader', m[1]);
for (const m of text('blocks/quests.js').matchAll(/text: '([^']+)', hint: '([^']+)'/g)) { add('blocks', 'reader', m[1]); each('blocks', 'reader', m[2]); }

// 5. Dress Up lines that name a piece: single pieces first, then pairs.
const pieces = [...new Set(Object.values(L.ITEMS).flatMap((k) => Object.values(k).flat()))].filter((id) => !id.startsWith('hair_'));
for (const t of themes) for (const id of L.THEMES[t].matches) if (!id.startsWith('hair_')) dress('juno', `The ${name(id)}!`);
for (const id of pieces) if (L.tabOf(id.split('_')[0]) === 'accessory' || id.startsWith('accessory')) dress('button', `The ${name(id)}!`);
for (const id of pieces) if (id.startsWith('shoes')) dress('button', `I looked closely at the ${name(id)}.`);
for (const id of pieces) {
  const p = name(id);
  dress('marigold', `Your ${p} made me think of my garden!`); dress('zip', `High five for the ${p}!`); dress('velvet', `I must know where you found the ${p}.`);
  dress('cosmo', `My sensors give your ${p} one hundred percent.`); dress('pepper', `Can I borrow the ${p}?`); dress('wren', `I'd love to knit something to match your ${p}.`);
}
for (const id of pieces) { dress('zip', `Whoa, the ${name(id)}!`); dress('pepper', `Your ${name(id)} and my stripes would be best friends.`); }
const bright = colors.slice(0, 8);
for (const a of bright) for (const b of colors) if (a !== b) { dress('plume', `${up(a)} with a touch of ${b}, darling!`); if (bright.includes(b)) dress('plume', `${up(a)} and ${b} together, darling!`); }
process.stdout.write(JSON.stringify(out));
