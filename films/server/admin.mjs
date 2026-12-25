// The grown-up's command for the film library. Uses the same settings as the server and can run beside it.
//   node admin.mjs list            every title, and what stands in its way
//   node admin.mjs show 3          everything she would see, with sources and check marks
//   node admin.mjs yes 3           let her have it          node admin.mjs no 3    take it back
//   node admin.mjs facts           facts and credits still waiting for a source or a check
//   node admin.mjs new             a catalogue entry to fill in for each film not in it yet
//   node admin.mjs tablet          a code that joins the tablet (30 minutes, one use, shuts out the old one)
//   node admin.mjs forget          shut the tablet out now
import { openStore } from './store.mjs';
import { openLibrary } from './library.mjs';
import { WHY } from './film-file.mjs';

const { FILMS_DIR, FILMS_CATALOGUE, FILMS_STATE, FILMS_MOST } = process.env;
if (!FILMS_DIR || !FILMS_CATALOGUE || !FILMS_STATE) { console.error('Set FILMS_DIR, FILMS_CATALOGUE and FILMS_STATE first.'); process.exit(1); }
const [what, which] = process.argv.slice(2);
const store = openStore(FILMS_STATE), library = openLibrary({ folder: FILMS_DIR, catalogue: FILMS_CATALOGUE, store, most: FILMS_MOST });
const all = library.survey();
if (library.trouble()) console.error('The catalogue has a mistake: ' + library.trouble());
const word = (f) => (f.adult && f.rating ? 'never (rated ' + f.rating + ')' : f.approved ? (f.away ? 'yes, but the file is away' : f.sum ? 'yes' : 'yes, being read') : f.why ? 'no: ' + WHY[f.why] : 'waiting for you');
const one = () => { const f = all[Number(which) - 1]; if (!f) { console.error('Which one? Use a number from "list".'); process.exit(1); } return f; };
const mark = (x) => (x.checked ? '[checked] ' : x.source ? '[not checked] ' : '[no source] ');
if (what === 'list') {
  all.forEach((f, i) => console.log(`${i + 1}. ${f.title}  ${word(f)}`));
  for (const n of library.loose()) console.log(`-  ${n}  not in the catalogue, so she can't see it`);
} else if (what === 'show') {
  const f = one();
  console.log(`${f.title} (${f.year || 'no year'}) ${f.rating}, ${f.minutes || '?'} minutes\n${f.about}\nPoster: ${f.poster ? f.poster.full : 'none'}\n${word(f)}`);
  for (const c of f.cast) console.log(`${mark(c)}${c.person.name} as ${c.as}  (${c.source || 'no source'})`);
  for (const x of f.facts) console.log(`${mark(x)}${x.text}  (${x.source || 'no source'})`);
} else if (what === 'yes') {
  const f = one();
  if (!library.approve(f.id, f.print, true)) { console.error(`${f.title}: ${word(f)}`); process.exit(1); }
  await library.ready();
  console.log(`${f.title}: yes`);
} else if (what === 'no') { const f = one(); library.approve(f.id, '', false); console.log(`${f.title}: taken back`); }
else if (what === 'facts') {
  for (const f of all) for (const x of [...f.cast.map((c) => ({ ...c, text: `${c.person.name} as ${c.as}` })), ...f.facts]) if (!x.checked) console.log(`${f.title}: ${mark(x)}${x.text}  (${x.source || 'no source'})`);
} else if (what === 'new') {
  console.log(JSON.stringify(library.loose().map((file) => ({ file, poster: '', title: '', year: null, rating: '', minutes: null, about: '', cast: [{ actor: '', as: '', source: '', checked: false }], facts: [{ text: '', source: '', checked: false, ask: { question: '', right: '', wrong: ['', ''] } }] })), null, 2));
} else if (what === 'tablet') console.log(store.addCode());
else if (what === 'forget') { store.change((s) => { s.tablet = null; s.code = null; }); console.log('The tablet is shut out.'); }
else { console.log('list, show N, yes N, no N, facts, new, tablet, forget'); process.exit(what ? 1 : 0); }
