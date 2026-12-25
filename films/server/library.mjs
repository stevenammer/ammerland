// The film folder and its catalogue. It decides what a tablet may ever hear about.
import { createHash } from 'node:crypto';
import { createReadStream, lstatSync, readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { hash } from './store.mjs';
import { pictureType, troubleWith } from './film-file.mjs';

const RATINGS = ['G', 'PG'];
const plain = (v, max) => (typeof v === 'string' ? v.normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, ' ').trim().slice(0, max) : '');
const list = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
export class Away extends Error {}

export function openLibrary({ folder, catalogue, store, most = 'PG', now = Date.now }) {
  if (!RATINGS.includes(most)) throw new Error('FILMS_MOST must be G or PG');
  const fine = RATINGS.slice(0, RATINGS.indexOf(most) + 1);
  const root = realpathSync(folder);
  // One folder made for her, never the whole disk or home folder with everyone's films under it.
  if (root === path.parse(root).root || root === realpathSync(os.homedir())) throw new Error('FILMS_DIR must be a folder of its own, holding only her films');

  // A bare name in this one folder: no slashes, no dots at the front, no links leading out.
  function place(name) {
    if (typeof name !== 'string' || !name || name.length > 200 || name.startsWith('.') || /[/\\\0]/.test(name)) return { why: 'entry' };
    const full = path.join(root, name);
    let s;
    try { s = lstatSync(full); } catch (e) { return { why: 'missing', name }; }
    if (!s.isFile()) return { why: 'outside', name };
    try { if (realpathSync(full) !== full) return { why: 'outside', name }; } catch (e) { return { why: 'missing', name }; }
    return { name, full, stat: [s.size, Math.round(s.mtimeMs), s.ino].join('-'), size: s.size };
  }
  const known = new Map();
  const cached = (kind, at, work) => {
    const key = kind + at.full, was = known.get(key);
    if (was && was.stat === at.stat) return was.value;
    const value = work(); known.set(key, { stat: at.stat, value });
    return value;
  };
  const trouble = (at) => cached('film ', at, () => troubleWith(at.full));
  const picture = (name) => {
    const at = place(name);
    if (at.why || at.size > 1_000_000) return null;
    return cached('pic ', at, () => { const b = readFileSync(at.full), type = pictureType(b); return type && { full: at.full, type, sum: hash(b) }; });
  };

  // A catalogue caught half saved does not blank her screen: the last good one is used until it reads again.
  let good = null, stamp = '', broken = '';
  function book() {
    let s = '';
    try { const st = statSync(catalogue); s = [st.size, st.mtimeMs, st.ino].join('-'); } catch (e) { s = 'gone'; }
    if (s !== stamp) {
      stamp = s;
      try {
        const b = JSON.parse(readFileSync(catalogue, 'utf8'));
        if (b.v !== 1 || !Array.isArray(b.films)) throw new Error('it needs "v": 1 and a list of films');
        good = b; broken = '';
      } catch (e) { broken = e.message; }
    }
    if (!good) throw new Error('The catalogue could not be read: ' + broken);
    return good;
  }

  // Everything in the catalogue, each with what stands in its way. Only the admin command sees all of it.
  function survey(state = store.read()) {
    try { readdirSync(root); } catch (e) { throw new Away('the film folder is not there'); }
    const b = book(), used = new Set(), people = new Map();
    for (const p of list(b.actors)) {
      const key = plain(p.id, 80), name = plain(p.name, 80);
      if (key && name && !people.has(key)) people.set(key, { id: store.idOf(state.secret, 'actor', key), name, about: '', pic: p.picture ? picture(p.picture) : null, facts: facts(p.facts) });
    }
    return list(b.films).map((f) => {
      const at = place(f.file), title = plain(f.title, 120), rating = plain(f.rating, 10);
      const film = { file: plain(f.file, 200), title: title || plain(f.file, 200), rating, year: Number.isInteger(f.year) ? f.year : null, minutes: f.minutes > 0 && f.minutes < 1000 ? Math.round(f.minutes) : null, about: plain(f.about, 600), at };
      film.id = store.idOf(state.secret, 'film', String(f.file));
      const twice = used.has(film.id); used.add(film.id);
      film.poster = f.poster ? picture(f.poster) : null;
      film.cast = list(f.cast).filter((c) => people.has(plain(c.actor, 80))).slice(0, 40)
        .map((c) => ({ person: people.get(plain(c.actor, 80)), as: plain(c.as, 80), source: plain(c.source, 200), checked: c.checked === true && !!plain(c.source, 200) }));
      film.facts = facts(f.facts);
      film.adult = !fine.includes(rating);
      film.why = !title || !rating || at.why === 'entry' || twice ? 'entry' : at.why || trouble(at) || (f.poster && !film.poster ? 'poster' : null);
      // A yes is to this film with this poster, these words and these faces. Change one and it's asked again.
      film.print = hash(JSON.stringify([at.stat || '', title, rating, film.year, film.minutes, film.about, film.poster && film.poster.sum, film.cast.map((c) => [c.person.name, c.person.pic && c.person.pic.sum])]));
      const yes = Object.hasOwn(state.approved, film.id) ? state.approved[film.id] : null;
      // A film whose file is away for a moment keeps its yes, so a copy on the tablet isn't thrown out.
      film.away = !!yes && film.why === 'missing' && !film.adult && yes.words === words(film);
      film.approved = !!yes && !film.adult && (film.away || (!film.why && yes.print === film.print));
      film.sum = film.approved ? yes.sum : null;
      film.size = film.away ? yes.size : at.size;
      return film;
    });
  }
  const words = (f) => hash(JSON.stringify([f.title, f.rating, f.year, f.minutes, f.about, f.poster && f.poster.sum, f.cast.map((c) => [c.person.name, c.person.pic && c.person.pic.sum])]));

  // A fact needs a source and a check mark. A question also needs its right answer and at least one wrong one.
  function facts(v) {
    return list(v).slice(0, 60).map((x) => {
      const fact = { text: plain(x.text, 300), source: plain(x.source, 200), checked: x.checked === true && !!plain(x.source, 200) };
      const right = plain(x.ask && x.ask.right, 80), wrong = [...new Set((Array.isArray(x.ask && x.ask.wrong) ? x.ask.wrong : []).map((w) => plain(w, 80)))].filter((w) => w && w.toLowerCase() !== right.toLowerCase()).slice(0, 3);
      if (x.ask && plain(x.ask.question, 200) && right && wrong.length) fact.ask = { question: plain(x.ask.question, 200), right, wrong };
      return fact;
    }).filter((x) => x.text);
  }

  // What the child's side gets. Anything unapproved, unchecked or still being read is simply not in it.
  function forHer(state = store.read()) {
    const films = survey(state).filter((f) => f.approved && f.sum), actors = new Map();
    const shown = (all) => all.filter((x) => x.checked).map(({ text, source, ask }) => (ask ? { text, source, ask } : { text, source }));
    const out = films.map((f) => ({
      id: f.id, title: f.title, year: f.year, rating: f.rating, minutes: f.minutes, about: f.about, size: f.size, here: !f.away, poster: !!f.poster,
      cast: f.cast.filter((c) => c.checked).map((c) => { actors.set(c.person.id, c.person); return { actor: c.person.id, as: c.as, source: c.source }; }),
      // Credits nobody has checked are never shown. The quiz only needs to know not to call them wrong.
      unsure: f.cast.filter((c) => !c.checked).map((c) => c.person.id),
      facts: shown(f.facts),
    }));
    const people = [...actors.values()].map((p) => ({ id: p.id, name: p.name, picture: !!p.pic, facts: shown(p.facts) }));
    // First in the reply and in plain letters, so the app's own code can read it without trusting the rest.
    const index = films.map((f) => [f.id, f.sum, f.size, f.poster ? f.poster.sum : '-'].join(' '))
      .concat([...actors.values()].filter((p) => p.pic).map((p) => ['@' + p.id, '-', 0, p.pic.sum].join(' '))).join(';');
    const body = { index, films: out, actors: people };
    return { rev: hash(JSON.stringify(body)).slice(0, 32), ...body };
  }
  const film = (id, state = store.read()) => survey(state).find((f) => f.id === id && f.approved && f.sum && !f.away);
  function pictureFor(id, all) {
    const state = store.read(), films = survey(state).filter((f) => (all ? !f.adult : f.approved && f.sum));
    const f = films.find((x) => x.id === id);
    if (f) return f.poster;
    for (const x of films) for (const c of x.cast) if (c.person.id === id && (all || c.checked)) return c.person.pic;
    return null;
  }

  function approve(id, print, yes) {
    if (!yes) return store.change((s) => { const had = Object.hasOwn(s.approved, id); delete s.approved[id]; return had; });
    return store.change((s) => {
      const f = survey(s).find((x) => x.id === id);
      if (!f || f.adult || f.why || f.print !== print) return false;
      s.approved[id] = { print, words: words(f), size: f.size, sum: f.approved ? f.sum : null, at: now() };
      return true;
    });
  }

  // After a yes the whole film is read once, so the tablet can prove its copy is the same one.
  let busy = null;
  const ready = () => (busy ||= (async () => {
    for (;;) {
      const f = survey().find((x) => x.approved && !x.sum && !x.away);
      if (!f) return;
      const h = createHash('sha256');
      for await (const part of createReadStream(f.at.full, { highWaterMark: 1 << 20 })) h.update(part);
      const sum = h.digest('hex');
      store.change((s) => {
        const a = s.approved[f.id], after = place(f.at.name);
        if (!a || a.print !== f.print) return;
        if (after.stat === f.at.stat) a.sum = sum; else delete s.approved[f.id];
      });
    }
  })().finally(() => { busy = null; }));

  return { survey, forHer, film, pictureFor, approve, ready, loose: () => { const names = new Set(list(book().films).map((f) => f.file)); return readdirSync(root).filter((n) => /\.(mp4|m4v|mkv|avi|mov|webm|iso|vob|ts|m2ts|wmv)$/i.test(n) && !names.has(n)); }, trouble: () => { book(); return broken; } };
}
