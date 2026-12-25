// Nova's book: her feelings, the real lessons from class, practice with the real Nova, and my trainer page.
// While it's open she acts things out above it.
import { el, button, ICON } from '../squish3d/ui.js';
import { I, lessonIcon } from './icons.js';
import { streak } from './record.js';

const MOOD = { green: ['#3fbf6b', '#e2f8e8'], yellow: ['#f0b400', '#fff4c9'], red: ['#ee4a55', '#ffe3e5'], blue: ['#36a6f5', '#e1f3ff'], purple: ['#8b5cf6', '#eee7ff'], teal: ['#1fb6b0', '#ddf7f5'], pink: ['#ff5fa2', '#ffe6f1'] };
const TINTS = ['pink', 'blue', 'teal', 'purple', 'green', 'yellow'].map((k) => MOOD[k]);
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'], LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const tint = (n, [c, t]) => { n.style.setProperty('--c', c); n.style.setProperty('--t', t); return n; };
const text = (tag, words, cls) => { const n = el(tag, cls); n.textContent = words; return n; };
const listOf = (tag, items) => { const l = el(tag); for (const i of items) l.append(text('li', i)); return l; };
const mmss = (n) => { n = Math.max(0, Math.ceil(n)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
const bare = (s) => s.replace(/^\p{Extended_Pictographic}\s*/u, '');

// The five-minute timer keeps going when the book is shut or turned to another page.
const timer = { left: 300, end: 0, on: false, held: 0 };

export function openBook(root, c) {
  const { D, record } = c, s = record.s;
  let tab = c.tab || 'feelings', tick = 0, live = [], reading = null;
  const page = el('div', 'page'), tabs = el('div', 'tabs');
  const quiet = () => { if (reading) { try { window.speechSynthesis?.cancel(); } catch (e) { /* silent anyway */ } reading.setAttribute('aria-pressed', 'false'); reading = null; } };
  const speaker = (words) => { const b = button('say', ICON.sound, 'Read it out loud', () => { const again = reading === b; quiet(); if (again) return; reading = b; b.setAttribute('aria-pressed', 'true'); c.say(words); }); b.setAttribute('aria-pressed', 'false'); return b; };
  const head = (title, words) => { const h = el('div', 'head'); h.append(text('h2', title), speaker(words)); return h; };
  const btn = (cls, words, onTap) => { const b = button(`btn ${cls}`, '', words, () => { c.sfx.tap(); onTap?.(b); }); b.textContent = words; return b; };
  const note = (...kids) => { const n = el('div', 'note'); n.append(...kids); return n; };
  const row = (...kids) => { const n = el('div', 'row'); n.append(...kids); return n; };

  // ---------- how she feels ----------
  function feelings(pick = 'green') {
    const all = [...D.FEELINGS, ...D.FEELING_EXTRAS, D.WARNINGS, { ...D.BOUNDARIES, signs: D.BOUNDARIES.steps, todo: D.BOUNDARIES.story }], f = all.find((x) => x.id === pick);
    const short = { green: 'Happy', yellow: 'Worried', red: 'Stay away', playbow: 'Let’s play!', normal: 'Tricky signs', warnings: 'Warnings', boundaries: 'Her space' };
    const grid = el('div', 'moods');
    for (const x of all) { const b = tint(button(`mood${x.id === pick ? ' on' : ''}`, '<i></i>', x.title, () => { c.sfx.tap(); quiet(); show(() => feelings(x.id)); }), MOOD[x.color] || MOOD.blue); b.append(text('span', short[x.id] || x.title)); grid.append(b); }
    const n = tint(note(head(f.title, [f.title, f.lead, ...(f.signs || []), f.todo].filter(Boolean).join(' ')), text('p', f.lead)), MOOD[f.color] || MOOD.blue);
    if (f.signs?.length) n.append(text('h3', f.id === 'boundaries' ? 'What to do' : 'What you see'), listOf('ul', f.signs));
    if (f.todo) n.append(text('div', f.todo, 'do'));
    if (['yellow', 'red', 'warnings'].includes(f.id)) n.append(text('div', 'Nova is only acting this one out for you.', 'from'));
    n.append(text('div', D.GROWNUP, 'safe')); c.feel(pick);
    return [grid, n];
  }

  // ---------- lessons, one step at a time ----------
  function lessons() {
    c.rest(); const grid = el('div', 'lessons');
    D.LESSONS.forEach((l, i) => { const b = tint(button('lesson', lessonIcon(l.id), l.title, () => { c.sfx.tap(); show(() => lesson(l, 0)); }), TINTS[i % TINTS.length]); b.append(text('span', l.title)); grid.append(b); });
    const next = D.CLASS3, more = tint(note(head(next.comingNext.title, `${next.comingNext.title}. ${next.comingNext.text} ${next.nextClass}`), text('p', next.comingNext.text), text('div', next.nextClass, 'do')), MOOD.purple); more.style.marginTop = '18px';
    return [head('What Nova learns in class', 'Pick a lesson. Nova will show you.'), text('p', 'Pick one. Nova will show you.'), grid, more];
  }
  function lesson(l, at) {
    const last = l.steps.length, top = el('div', 'pager'), back = button('btn', '', 'All lessons', () => { c.sfx.tap(); quiet(); show(lessons); }); back.textContent = '‹ All';
    top.style.marginTop = 0; top.append(back, btn('pink', 'Show me', () => c.show(l.id)));
    if (at === 0) c.show(l.id);
    const out = [top];
    if (at < last) {
      const card = el('div', 'stepcard'); card.append(text('b', String(at + 1)), text('span', l.steps[at]));
      out.push(head(l.title, `${at ? '' : `${l.title}. ${l.why} `}Step ${at + 1}. ${l.steps[at]}`)); if (!at) out.push(text('p', l.why)); out.push(card);
    } else {
      const parts = [['Treat time', l.treat], ['How long', l.practice], ['You’ve got it when', l.success], ['If she doesn’t get it', l.ifStuck], ...(l.bonus ? [['Bonus game', l.bonus]] : [])];
      out.push(head(l.title, parts.map((p) => p.join('. ')).join(' ')), ...parts.flatMap(([h, p]) => [text('h3', h), text('p', p)]), text('div', l.safety, 'safe'), text('div', l.from, 'from'));
    }
    const nav = el('div', 'pager'), prev = btn('', '‹ Back', () => { quiet(); show(() => lesson(l, at - 1)); }), next = btn('go', at < last - 1 ? 'Next step ›' : at < last ? 'Good to know ›' : 'Done!', () => { quiet(); if (at < last) show(() => lesson(l, at + 1)); else { c.party(); show(lessons); } });
    prev.disabled = at === 0; nav.append(prev, text('span', at < last ? `${at + 1} of ${last}` : ''), next); out.push(nav); if (at < last) out.push(text('div', l.safety, 'safe'));
    return out;
  }

  // ---------- practice with the real Nova ----------
  function clock() {
    const face = text('div', mmss(timer.left), 'clock'), msg = text('p', 'Short practice is great. Pick a lesson and tap Start.'), go = btn('go', '', () => { if (timer.on) { timer.left = Math.max(0, (timer.end - Date.now()) / 1000); timer.on = false; } else { timer.end = Date.now() + timer.left * 1000; timer.on = true; msg.textContent = 'You two can do this!'; } paint(); });
    const paint = () => { if (timer.on) timer.left = (timer.end - Date.now()) / 1000; face.textContent = mmss(timer.left); go.textContent = timer.on ? 'Pause' : timer.left < 300 && timer.left > 0 ? 'Keep going' : 'Start'; };
    face.setAttribute('role', 'timer'); live.push(paint); timer.done = () => { msg.textContent = 'Time’s up! Great practice with Nova.'; paint(); };
    paint(); const n = tint(note(head('Practice timer', 'Five minute practice timer. Short practice is great. Pick a lesson and tap start.'), face, row(go, btn('', 'Start over', () => { timer.on = false; timer.left = 300; paint(); })), msg), MOOD.blue); msg.style.textAlign = 'center'; return n;
  }
  function practice() {
    c.rest(); record.roll();
    const quest = el('div'), q = s.quest, bar = el('div', 'bar', '<i></i>');
    const paint = () => { bar.firstChild.style.width = `${(q.done.length / 3) * 100}%`; quest.querySelector('.count').textContent = q.done.length >= 3 ? 'All three! Nova is so proud of you.' : `${q.done.length} of 3 done`; };
    quest.append(text('p', 'Three small things to do with the real Nova today.'));
    for (const id of q.ids) { const it = D.QUEST_POOL.find((x) => x.id === id), r = el('div', `quest${q.done.includes(id) ? ' done' : ''}`), b = btn('go', q.done.includes(id) ? '✓' : 'Done!', () => { const got = record.quest(id); if (!got) return; r.classList.add('done'); b.textContent = '✓'; b.disabled = true; paint(); c.party(); c.changed(); c.coins('nova', got.all ? 'quest.all' : 'quest', { key: id }); }); b.disabled = q.done.includes(id); b.setAttribute('aria-label', `${it.label}, done`); r.append(text('span', it.label), b); quest.append(r); }
    quest.append(bar, text('p', '', 'count')); paint();
    const yes = btn('go', 'Yes!', () => { c.sfx.chime(); c.say('Yes!'); }); Object.assign(yes.style, { width: '100%', minHeight: '110px', fontSize: '46px' });
    const wins = el('div', 'wins'), wall = el('div', 'wall'), total = text('p', '');
    const paintWins = () => { wall.textContent = s.stickers.join(''); total.textContent = s.stickers.length ? `Nova has ${s.stickers.length} sticker${s.stickers.length === 1 ? '' : 's'}!` : 'Every tap earns a sticker.'; for (const b of wins.children) b.lastChild.textContent = `${s.wins[b.dataset.id] || 0} so far`; };
    for (const w of [{ id: 'any', label: 'Nova did it!' }, ...D.WINS]) { const b = btn(w.id === 'any' ? 'pink' : '', w.label, () => { record.win(w.id); paintWins(); c.party(); c.changed(); c.coins('nova', 'win'); }); b.dataset.id = w.id; b.append(text('small', '')); wins.append(b); }
    paintWins();
    const week = el('div', 'week'), today = (new Date().getDay() + 6) % 7;
    for (const w of D.WEEKLY) { week.append(text('div', w.label, 'name')); for (let d = 0; d < 7; d++) { const b = button('', '', `${w.label}, ${LONG[d]}`, () => { c.sfx.tap(); record.check(w.id, d); show1(); c.changed(); }), show1 = () => { const on = !!s.week.done[w.id]?.[d]; b.className = `${on ? 'on' : ''}${d === today ? ' today' : ''}`; b.textContent = on ? '✓' : DAYS[d]; b.setAttribute('aria-pressed', String(on)); }; show1(); week.append(b); } }
    // The Race, in the driveway.
    const face = text('div', '0.0', 'clock'), stat = text('p', ''), go = btn('go', 'Ready, set, go!', () => { from = Date.now(); going = true; go.hidden = true; fin.hidden = false; }), fin = btn('pink', 'She’s at the finish!', () => { going = false; const sec = (Date.now() - from) / 1000; face.textContent = sec.toFixed(1); record.race(sec); fin.hidden = true; go.hidden = false; go.textContent = 'Race again'; paintRace(); paintWins(); c.party(); c.changed(); c.coins('nova', 'race'); });
    let from = 0, going = false; fin.hidden = true; live.push(() => { if (going) face.textContent = ((Date.now() - from) / 1000).toFixed(1); });
    const paintRace = () => { stat.textContent = s.race.runs ? `Races run: ${s.race.runs}. Fastest so far: ${s.race.best.toFixed(1)} seconds.` : 'Tap go, then tap when Nova gets there.'; }; paintRace();
    const race = D.LESSONS.find((l) => l.id === 'race');
    return [
      tint(note(head('Today’s quest', `Today's quest. ${q.ids.map((id) => D.QUEST_POOL.find((x) => x.id === id).label).join(', ')}.`), quest), MOOD.pink), clock(),
      tint(note(head('The Yes! button', 'Tap Yes the second Nova does something right. Then give the treat.'), text('p', 'Tap it the second she gets it right. Yes first, treat second.'), yes), MOOD.green),
      tint(note(head('Nova’s wins', 'Tap each time the real Nova does it. Every tap earns a sticker.'), wins, total, wall), MOOD.yellow),
      tint(note(head('This week', 'Tap a day when you practiced. A new week starts fresh every Monday.'), text('p', 'Tap a day when you practiced. A new week starts fresh every Monday.'), week), MOOD.teal),
      tint(note(head('The Race', `The Race. ${race.steps.join(' ')} ${race.safety}`), text('p', 'Use a driveway. The finish line is Nova’s favorite spot, where a reward is.'), face, row(go, fin), stat, text('div', race.safety, 'safe')), MOOD.blue),
      tint(note(head('What Juliana asked us to practice', D.HOMEWORK.map((h) => h.text).join(' ')), listOf('ul', D.HOMEWORK.map((h) => h.text))), MOOD.purple),
    ];
  }

  // ---------- my trainer page ----------
  function me() {
    c.rest(); const r = record.rankIndex(), R = D.RANKS[r], next = D.RANKS[r + 1], run = streak(s.days), ladder = el('div', 'ladder'), bar = el('div', 'bar', '<i></i>');
    bar.firstChild.style.width = `${next ? Math.round(((s.points - R.min) / (next.min - R.min)) * 100) : 100}%`;
    const gift = { 0: 'bow', 1: 'party', 2: 'cap', 3: 'glasses', 4: 'crown' };
    D.RANKS.forEach((x, i) => { const n = el('div', `rung${i < r ? ' got' : i === r ? ' now' : ''}`), img = new Image(); c.pose(img, 'face', { hat: gift[i] }); n.append(img, text('span', x.name)); ladder.append(n); });
    const badges = el('div', 'badges'); for (const b of D.BADGES) if (s.badges.includes(b.days)) badges.append(text('span', `${b.emoji} ${b.name}`, 'badge'));
    // Her own name to begin with, if a grown-up typed one; what she types herself always wins.
    if (['', 'Kid', 'Star Trainer'].includes(s.certName)) s.certName = window.myName ? window.myName() : '';
    const cert = el('div', 'cert'), paint = () => { cert.replaceChildren(text('div', 'I trained Nova!', 'c2'), text('div', `${s.certName ? `${s.certName} is` : 'I am'} ${R.name === 'Nova\'s Head Trainer' ? R.name : `Nova's ${R.name}`}`, 'c3'), text('div', `Stickers: ${s.stickers.length}  ·  Practice days: ${s.days.length}`, 'c4'), text('div', new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }), 'c4')); };
    const name = el('input'); name.type = 'text'; name.maxLength = 30; name.value = s.certName; name.placeholder = 'Type your name'; name.setAttribute('aria-label', 'Trainer name'); name.oninput = () => { s.certName = name.value.replace(/[<>]/g, '').slice(0, 30); record.save(); paint(); }; paint();
    const print = btn('go', 'Print it', () => { const p = document.getElementById('certPrint'); p.replaceChildren(cert.cloneNode(true)); document.body.classList.add('printing'); const done = () => { document.body.classList.remove('printing'); removeEventListener('afterprint', done); }; addEventListener('afterprint', done); try { window.print(); } catch (e) { done(); } setTimeout(done, 60000); });
    const fx = btn('', '', () => { s.prefs.fx = s.prefs.fx ? 0 : 1; record.save(); words(); }), words = () => { fx.textContent = `Sparkles: ${s.prefs.fx ? 'on' : 'off'}`; }; words();
    return [
      tint(note(head(R.name, `You are ${R.name}. ${next ? `${next.min - s.points} more to ${next.name}.` : ''} Your rank only goes up.`), bar, text('p', next ? `${next.min - s.points} more to ${next.name}. Your rank only goes up.` : 'You are Nova’s Head Trainer!'), ladder, text('p', `${run >= 2 ? `${run} days in a row! ` : ''}Practice days so far: ${s.days.length}`), badges), MOOD.yellow),
      tint(note(head('My certificate', 'Type your name, then print your certificate.'), name, cert, row(print)), MOOD.purple), row(fx),
    ];
  }

  const PAGES = { feelings: ['Feelings', () => feelings(), '#ff5fa2'], lessons: ['Lessons', lessons, '#36a6f5'], practice: ['Practice', practice, '#3fbf6b'], me: ['Me', me, '#f0b400'] };
  function show(make) { live = []; page.replaceChildren(...make()); page.scrollTop = 0; }
  function turn(id) { quiet(); tab = id; for (const b of tabs.querySelectorAll('.tab')) { b.classList.toggle('on', b.dataset.id === id); b.setAttribute('aria-pressed', String(b.dataset.id === id)); } show(PAGES[id][1]); }
  for (const [id, [name, , color]] of Object.entries(PAGES)) { const b = button('tab', '', name, () => { c.sfx.tap(); turn(id); }); b.textContent = name; b.dataset.id = id; b.style.setProperty('--c', color); tabs.append(b); }
  const close = () => { quiet(); clearInterval(tick); root.hidden = true; root.replaceChildren(); live = []; timer.done = null; c.onClose(); };
  tabs.append(button('shut', ICON.no, 'Close the book', () => { c.sfx.tap(); close(); }));
  root.replaceChildren(tabs, page); root.hidden = false; turn(tab);
  tick = setInterval(() => { if (!c.covered()) for (const f of live) f(); }, 100);
  return { close };
}

// Runs whether or not the book is open. Time under the grown-up cover isn't practice, so the clock waits.
export function minding({ covered, record, coins, party, changed, say }) {
  setInterval(() => {
    if (!timer.on) return;
    if (covered()) { timer.held = timer.held || Date.now(); return; }
    if (timer.held) { timer.end += Date.now() - timer.held; timer.held = 0; }
    if (Date.now() < timer.end) return;
    timer.on = false; timer.left = 300; record.practice(); coins('nova', 'practice'); party(); changed(); timer.done?.(); say('Time’s up! Great practice with Nova.');
  }, 250);
}
