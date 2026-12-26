import { checkAnswer, feedbackFor, spellingDiff } from './study-logic.js';
import { DECKS } from './decks/index.js';
import { prepareQuiz, deckDrill, practiceNext, flashcards } from './decks-logic.js';
import { DRILLS, drillRound, cleanWords } from './drills.js';
import { DECK, DRILL, owl, starRow } from './pictures.js';

const DONE = 'kid.study.decks.v1', NOW = 'kid.study.now.v1', WORDS = 'kid.study.spelling.v1';
const app = document.getElementById('app'), bird = document.getElementById('owl'), title = document.getElementById('title');
bird.innerHTML = owl();

const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v && typeof v === 'object' ? v : d; } catch (e) { return d; } };
// A full tablet still lets her practice; saves.js says so on screen.
const write = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
const muted = () => localStorage.getItem('wow.muted') === '1';

function h(tag, cls, ...kids) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid);
  return el;
}
const button = (text, run, cls = 'go') => { const b = h('button', cls, text); b.type = 'button'; b.onclick = run; return b; };
const drawn = (svg, cls) => { const s = h('span', cls); s.innerHTML = svg; return s; };
const quiet = () => { if (window.KidSpeech) window.KidSpeech.stop(); };
const say = (text, rate = 0.88) => { if (!muted() && window.KidSpeech) window.KidSpeech.fallback(String(text), { rate }); };
const hear = (text, label = 'Read it to me') => { const b = button(muted() ? 'Sound is off' : label, () => say(typeof text === 'function' ? text() : text), 'go small w'); b.disabled = muted(); return b; };
let mood = 0;
function feel(how) { bird.className = ''; clearTimeout(mood); if (how) { void bird.offsetWidth; bird.className = how; mood = setTimeout(() => { bird.className = ''; }, how === 'happy' ? 1600 : 6000); } }
function show(name, ...nodes) { quiet(); title.textContent = name; app.replaceChildren(...nodes.flat().filter(Boolean)); scrollTo(0, 0); }

// ---------- the nook ----------
function tile(art, name, blurb, run, stars) {
  const pic = drawn(art.svg, 'pic');
  pic.style.background = `linear-gradient(145deg,${art.back[0]},${art.back[1]})`;
  const b = button('', run, 'tile'), inside = h('span', 'in', h('b', '', name), blurb && h('span', '', blurb));
  if (stars != null) { const s = drawn(starRow(Math.min(3, stars)), 'stars'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', `Practiced ${stars} times`); inside.append(s); }
  b.append(pic, inside);
  return b;
}
function nook() {
  const done = read(DONE, {}), left = goodRound(read(NOW, null)), words = myWords();
  const grid = h('div', 'grid', DECKS.map((d) => tile(DECK[d.id] || DRILL.add, d.title, d.blurb, () => deckPage(d), Number(done[d.id]?.rounds) || 0)));
  const drills = h('div', 'grid four', DRILLS.map((d) => tile(DRILL[d.id], d.title, '', () => begin({ kind: 'drill', id: d.id, name: d.title, questions: drillRound(d.id) }))),
    tile(DRILL.spell, words.length ? `My spelling words (${words.length})` : 'My spelling words', '', spelling));
  show('Study Nook',
    left && h('section', 'card pop', h('h3', '', `You stopped in the middle of ${left.name}.`), h('div', 'row', button('Keep going', () => play(left), 'go big'), button('Start something new', () => { write(NOW, null); nook(); }, 'go w'))),
    h('h2', '', 'Pick a mini adventure'), grid, h('h2', '', 'Quick practice, new numbers every time'), drills);
}

// ---------- one deck ----------
function street(line) {
  const at = (n) => `${((n - line.min) / (line.max - line.min)) * 100}%`, box = h('div', 'street');
  box.setAttribute('role', 'img');
  box.setAttribute('aria-label', `A line from ${line.min} to ${line.max}. ${line.midpoint} is halfway. ${line.value} is marked.`);
  for (const [n, cls] of [[line.min, ''], [line.midpoint, 'mid'], [line.max, '']]) { const b = h('b', cls, String(n)); b.style.left = at(n); box.append(b); }
  const me = h('em', '', String(line.value)); me.style.left = at(line.value); box.append(me);
  return box;
}
function bench(trade) {
  const many = trade.before.tens * 10 + trade.before.ones, box = h('div', 'bench'), cubes = Array.from({ length: many }, () => h('i'));
  box.append(...cubes);
  const name = (g) => [g.tens && `${g.tens} ten${g.tens > 1 ? 's' : ''}`, g.ones && `${g.ones} one${g.ones > 1 ? 's' : ''}`].filter(Boolean).join(' and ');
  const words = h('p', ''); words.setAttribute('role', 'status');
  let now = trade.before;
  const lay = () => {
    cubes.forEach((c, i) => {
      const ten = i < now.tens * 10, k = i - now.tens * 10;
      c.className = ten ? 'ten' : '';
      c.style.left = ten ? `${24 + Math.floor(i / 10) * 34}px` : `${120 + (k % 5) * 32}px`;
      c.style.top = ten ? `${10 + (i % 10) * 18.5}px` : `${24 + Math.floor(k / 5) * 34}px`;
    });
    words.textContent = `${name(now)}. That is ${many}.`;
  };
  lay();
  const other = button(trade.after.tens > trade.before.tens ? 'Trade 10 ones for 1 ten' : 'Trade 1 ten for 10 ones', () => {
    now = now === trade.before ? trade.after : trade.before; lay();
    other.textContent = now === trade.before ? 'Trade again' : 'Trade back'; window.WOW?.sound.tap();
  }, 'go small b');
  return [box, words, other];
}
function example(deck) {
  const all = [deck.workedExample, ...(deck.additionalExamples || [])].filter(Boolean);
  return all.map((ex, i) => { const d = h('details', 'card', h('summary', '', `See one together: ${ex.title}`), ex.numberline && street(ex.numberline), ex.unitTrade && bench(ex.unitTrade), h('ol', '', ex.steps.map((s) => h('li', '', s))), hear(ex.steps.join(' '))); d.open = i === 0; return d; });
}
const passage = (deck, open) => { if (!deck?.passage) return null; const d = h('details', 'card', h('summary', '', deck.passage.title), h('p', '', deck.passage.text), hear(deck.passage.text)); d.open = open; return d; };
function deckPage(deck) {
  const from = deck.standards?.length && h('details', 'card', h('summary', '', 'For a grown-up: what this practices'), deck.standards.map((s) => h('p', '', `${s.code}: ${s.title}`)), (deck.sources || []).map((s) => h('p', '', s.title)), h('p', '', 'Practice, not a test. Match it to what the teacher is doing now.'));
  const top = h('section', 'card', h('p', 'ask', deck.blurb), h('div', 'row acts', button('Practice', () => begin({ kind: 'deck', id: deck.id, name: deck.title, questions: prepareQuiz(deck) }), 'go big'), button('Flip cards', () => cards(deck), 'go big b')));
  show(deck.title, top, passage(deck, true), h('div', 'two', example(deck)), from, button('Back to the nook', nook, 'go w'));
}
function cards(deck) {
  const all = flashcards(deck);
  let i = 0;
  const draw = () => {
    const c = all[i], flip = button('', () => { flip.classList.toggle('over'); window.WOW?.sound.tap(); seen(); }, 'flip');
    const front = h('span', 'face', h('span', 'mark', c.emoji), h('b', '', c.front), h('span', '', c.ask)), back = h('span', 'face back', h('span', '', c.back));
    const seen = () => { const over = flip.classList.contains('over'); front.setAttribute('aria-hidden', over); back.setAttribute('aria-hidden', !over); };
    flip.append(h('span', 'turn', front, back)); seen();
    const steps = h('div', 'path', all.map((_, k) => h('i', k < i ? 'yes' : k === i ? 'now' : '')));
    const last = i + 1 === all.length;
    show(deck.title, steps, flip, h('div', 'row acts', button('Back', () => { if (i) { i--; draw(); } else deckPage(deck); }, 'go w'), hear(() => (flip.classList.contains('over') ? c.back : `${c.front}. ${c.ask}`)), button(last ? 'All done' : 'Next card', () => { if (last) { feel('happy'); deckPage(deck); } else { i++; draw(); } }, 'go big')));
  };
  draw();
}

// ---------- a round of questions ----------
// The whole round is saved at every step, so leaving in the middle loses nothing.
function goodRound(r) { return r && Array.isArray(r.questions) && r.questions.length && r.questions.every((q) => q && q.q && q.type) && Array.isArray(r.got) && r.got.length <= r.questions.length && typeof r.name === 'string' ? r : null; }
function begin(round) { const r = { again: 0, ...round, got: [] }; write(NOW, r); play(r); }
function play(r) {
  if (r.got.length >= r.questions.length) return finish(r);
  const i = r.got.length, q = { steps: [], ...r.questions[i] }, deck = r.kind === 'deck' && DECKS.find((d) => d.id === r.id);
  let tries = 0, chosen = null, over = false;
  const steps = h('div', 'path', r.questions.map((_, k) => h('i', k < i ? (r.got[k] ? 'yes' : 'try') : k === i ? 'now' : '')));
  steps.setAttribute('role', 'img'); steps.setAttribute('aria-label', `Question ${i + 1} of ${r.questions.length}`);
  const ask = h('p', /^\d+ [+−×] \d+$/.test(q.q) ? 'ask sum' : 'ask', q.q);
  const note = h('div'); note.setAttribute('role', 'status');
  const acts = h('div', 'row acts'), clue = h('div');
  const check = button('Check it', submit, 'go big'); check.disabled = true;
  const hint = button('Give me a hint', () => help(), 'go w');
  let body, slot;
  if (q.type === 'choice') {
    body = h('div', 'pickers', q.choices.map((c, k) => { const b = button(c, () => { if (over) return; chosen = k; for (const x of body.children) x.setAttribute('aria-pressed', x === b); check.disabled = false; window.WOW?.sound.tap(); }, ''); b.setAttribute('aria-pressed', false); return b; }));
  } else if (q.type === 'number') {
    slot = h('output'); slot.setAttribute('aria-label', 'Your answer');
    const press = (d) => { if (over) return; slot.textContent = d == null ? slot.textContent.slice(0, -1) : (slot.textContent + d).slice(0, 5); check.disabled = !slot.textContent; };
    const rub = button('⌫', () => press(null), 'rub'); rub.setAttribute('aria-label', 'Erase');
    body = h('div', '', h('div', 'slot', slot, q.unit && h('b', '', q.unit)), h('div', 'pad', [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((d) => button(String(d), () => press(d), '')), rub));
  } else {
    slot = h('input'); slot.setAttribute('aria-label', 'Your answer'); slot.autocomplete = 'off'; slot.spellcheck = false; slot.autocapitalize = 'off'; slot.maxLength = 60;
    slot.oninput = () => { check.disabled = !slot.value.trim(); };
    slot.onkeydown = (e) => { if (e.key === 'Enter' && !check.disabled && check.isConnected) submit(); };
    body = h('div', 'slot', slot);
  }
  const given = () => (q.type === 'choice' ? chosen : q.type === 'number' ? slot.textContent : slot.value);
  function help() {
    const parts = [h('div', 'say', q.hint || q.idea || 'Read it one more time, slowly.')];
    if (q.line) parts.unshift(street(q.line));
    if (q.dots) { const d = h('div', 'dots', Array.from({ length: q.dots.rows * q.dots.across }, (_, k) => h('i', Math.floor(k / q.dots.across) % 2 ? 'b' : ''))); d.style.gridTemplateColumns = `repeat(${q.dots.across},auto)`; parts.unshift(d); }
    clue.replaceChildren(...parts);
  }
  function submit() {
    if (over) return;
    tries++;
    if (checkAnswer(q, given())) return end(true, feedbackFor(q, true, i));
    feel('think');
    const tell = [h('b', '', "Let's try it another way."), q.idea || q.why || 'Look at it again, slowly.'];
    note.replaceChildren(h('div', 'say pop', tell));
    acts.replaceChildren(button('Try again', () => { note.replaceChildren(); if (q.type === 'number') slot.textContent = ''; else if (slot) { slot.value = ''; slot.focus(); } chosen = null; if (q.type === 'choice') for (const x of body.children) x.setAttribute('aria-pressed', false); check.disabled = true; acts.replaceChildren(check, hint); }, 'go big'), button('Show me the answer', () => end(false, feedbackFor({ ...q, why: '' }, false)), 'go w'));
    note.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function end(right, words) {
    over = true;
    r.got.push(right && tries === 1);
    write(NOW, r);
    if (q.type === 'choice') [...body.children].forEach((b, k) => { b.disabled = true; if (k === q.answer) b.classList.add('right'); }); else slot.disabled = true;
    if (right) { feel('happy'); window.WOW?.sound.win(); }
    note.replaceChildren(h('div', `say pop${right ? ' good' : ''}`, h('b', '', words.title), words.body), q.steps.length ? h('ol', '', q.steps.map((s) => h('li', '', s))) : '');
    acts.replaceChildren(button(r.got.length >= r.questions.length ? 'See how it went' : 'Next one', () => play(r), 'go big'), hear(`${words.title} ${words.body}`));
    acts.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  acts.append(check, hint);
  if (q.showHint) help();
  show(r.name, steps, h('div', q.type === 'number' ? 'two' : '', h('section', 'card pop', ask, hear(q.q.replace('−', 'minus').replace('×', 'times')), clue, note), h('section', 'card', body, acts)), passage(deck, true), button('Stop for now', nook, 'go small w'));
}
function finish(r) {
  const got = r.got.filter(Boolean).length, missed = r.questions.filter((_, i) => !r.got[i]), deck = r.kind === 'deck' && DECKS.find((d) => d.id === r.id);
  write(NOW, null);
  if (!r.again) {
    const done = read(DONE, {}), key = r.kind === 'deck' ? r.id : `drill-${r.id}`;
    done[key] = { ...done[key], rounds: (Number(done[key]?.rounds) || 0) + 1, lastGot: got, lastTotal: r.questions.length, practicedAt: Date.now() };
    write(DONE, done);
    window.KidRewards?.done('study', 'deck', { key });
  }
  feel('happy');
  const next = practiceNext(missed), stars = got === r.questions.length ? 3 : got * 2 >= r.questions.length ? 2 : 1;
  const more = missed.length && r.again < 2 ? button('One little drill on the tricky ones', () => begin({ ...r, again: r.again + 1, questions: deckDrill(missed).questions }), 'go big') : r.kind === 'drill' ? button('New numbers', () => begin({ kind: 'drill', id: r.id, name: r.name, questions: drillRound(r.id) }), 'go big') : null;
  show('Nice work!', h('section', 'card prize pop', drawn(starRow(stars), 'stars'), h('p', 'ask', got ? `You got ${got} of ${r.questions.length} on the first try.` : 'You tried every one. That is how brains grow.'), missed.length > 0 && r.again >= 2 && h('p', '', "That's a lot of brave practice. Take a break and come back tomorrow.")),
    next.length > 0 && h('section', 'card', h('h3', '', 'What to try next'), h('ul', '', next.map((t) => h('li', '', t)))),
    deck?.reflectionPrompts && h('section', 'card', h('h3', '', 'Try it with your own book'), h('ul', '', deck.reflectionPrompts.map((t) => h('li', '', t)))),
    h('div', 'row', more, deck && button(`Back to ${deck.title}`, () => deckPage(deck), 'go b'), button('Back to the nook', nook, 'go w')));
}

// ---------- her own spelling words ----------
const myWords = () => { const w = read(WORDS, []); return Array.isArray(w) ? cleanWords(w.join(' ')).slice(0, 40) : []; };
function spelling() {
  const words = myWords(), field = h('input'); field.setAttribute('aria-label', 'Add words'); field.placeholder = 'Type your words'; field.maxLength = 400; field.autocomplete = 'off'; field.spellcheck = false; field.autocapitalize = 'off';
  const add = () => { const next = cleanWords([...words, field.value].join(' ')).slice(0, 40); if (next.length > words.length && write(WORDS, next)) spelling(); };
  field.onkeydown = (e) => { if (e.key === 'Enter') add(); };
  const list = h('div', 'words', words.map((w) => { const x = button('×', () => { write(WORDS, words.filter((o) => o !== w)); spelling(); }, ''); x.setAttribute('aria-label', `Take ${w} off`); return h('span', '', w, x); }));
  const listen = button(muted() ? 'Sound is off' : 'I listen, then spell', () => spell(words, true), 'go big b'); listen.disabled = muted();
  show('My spelling words', h('section', 'card', h('p', '', words.length ? 'Your list stays here until you change it.' : 'Put in the words from your list. You can type a few at once, with a space between them.'), h('div', 'type', field, button('Add', add, 'go b')), list),
    words.length > 0 && h('div', 'row', button('Look, cover, spell', () => spell(words, false), 'go big'), listen), h('div', 'row acts', button('Back to the nook', nook, 'go w')));
}
function spell(words, listen, i = 0, missed = []) {
  if (i >= words.length) {
    feel('happy');
    window.KidRewards?.done('study', 'page', { key: 'spelling' });
    const good = words.length - missed.length;
    return show('Nice work!', h('section', 'card prize pop', drawn(starRow(good === words.length ? 3 : good * 2 >= words.length ? 2 : 1), 'stars'), h('p', 'ask', good ? `You spelled ${good} of ${words.length} on the first try.` : 'You tried every word. That is how brains grow.')),
      h('div', 'row', missed.length ? button('Practice the tricky ones', () => spell(missed, listen), 'go big') : null, button('My words', spelling, 'go b'), button('Back to the nook', nook, 'go w')));
  }
  const word = words[i], out = h('div'), acts = h('div', 'row acts'), field = h('input'); let tries = 0;
  out.setAttribute('role', 'status'); field.setAttribute('aria-label', 'Spell the word'); field.autocomplete = 'off'; field.spellcheck = false; field.autocapitalize = 'off'; field.maxLength = 30;
  const letters = (diff) => h('div', 'word', diff ? diff.letters.map((l) => h('span', l.ok ? 'ok' : 'no', l.ch)) : [...word].map((c) => h('span', '', c)));
  const next = () => spell(words, listen, i + 1, missed);
  const nextOne = () => acts.replaceChildren(button(i + 1 < words.length ? 'Next word' : 'All done', next, 'go big'));
  function check() {
    if (!field.value.trim()) return;
    tries++;
    const diff = spellingDiff(word, field.value);
    if (diff.correct) { if (tries > 1 && !missed.includes(word)) missed.push(word); feel('happy'); window.WOW?.sound.win(); field.disabled = true; out.replaceChildren(h('div', 'say good pop', h('b', '', 'You spelled it!'))); return nextOne(); }
    feel('think');
    if (!missed.includes(word)) missed.push(word);
    out.replaceChildren(h('div', 'say pop', h('b', '', 'So close. Look at the pink letters.'), letters(diff)));
    if (tries < 3) acts.replaceChildren(button('Cover it and try again', () => { field.value = ''; out.replaceChildren(); acts.replaceChildren(go); field.focus(); }, 'go big')); else { field.disabled = true; nextOne(); }
  }
  const go = button('Check it', check, 'go big');
  field.onkeydown = (e) => { if (e.key === 'Enter' && go.isConnected) check(); };
  acts.append(go);
  const start = () => { box.replaceChildren(h('div', 'slot', field), out, acts); field.focus(); };
  const box = h('section', 'card pop');
  if (!listen) box.append(h('p', '', 'Look at it. Say each letter.'), letters(), h('div', 'row acts', hear(word, 'Say the word'), button('Cover it', start, 'go big')));
  show('My spelling words', h('div', 'path', words.map((_, k) => h('i', k < i ? 'yes' : k === i ? 'now' : ''))), box, h('div', 'row', listen && hear(word, 'Say it again'), button('Stop for now', spelling, 'go small w')));
  if (listen) { start(); say(word, 0.8); }
}

const wanted = new URLSearchParams(location.search).get('deck'), first = DECKS.find((d) => d.id === wanted);
if (first) deckPage(first); else nook();
