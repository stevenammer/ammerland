// The home film library: hands one joined tablet the titles a grown-up approved, and nothing else.
// No packages, no pages, no outside services. It listens on this computer only (see MOVIE_CENTER.md).
import { createServer } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { closeSync, fstatSync, openSync, readFileSync, read as readAt } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { hash, openStore } from './store.mjs';
import { Away, openLibrary } from './library.mjs';
import { WHY } from './film-file.mjs';

const readPart = promisify(readAt);
class Refuse extends Error { constructor(status, why) { super(why); this.status = status; } }
const need = (ok, status, why) => { if (!ok) throw new Refuse(status, why); };
const same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const ID = '([a-f0-9]{32})';

export function createFilms({ folder, catalogue, state, origin, most, now = Date.now, waitFor = 25000, step = 400 }) {
  const site = new URL(origin);
  if (site.origin !== origin || !(site.protocol === 'https:' || (site.protocol === 'http:' && site.hostname === '127.0.0.1'))) throw new Error('FILMS_ORIGIN must be https://name, with nothing after it');
  const stateAt = path.resolve(state), folderAt = path.resolve(folder);
  if ((stateAt + path.sep).startsWith(folderAt + path.sep)) throw new Error('FILMS_STATE must not be inside FILMS_DIR');
  const store = openStore(state, now), library = openLibrary({ folder, catalogue, store, most, now });
  store.read(); library.survey(); // damaged storage or a bad catalogue stops the server at the start
  const settle = () => library.ready().catch((e) => { if (!(e instanceof Away)) console.error('could not read a film:', e.message); });
  settle();

  // Wrong keys, codes and names, all callers together: ten minutes of nothing after twenty.
  let misses = [];
  const guarded = () => { misses = misses.filter((t) => now() - t < 600000); need(misses.length < 20, 429, 'wait'); };
  function tablet(req) {
    const m = /^Bearer ([\w-]{20,64})$/.exec(req.headers.authorization || ''), s = store.read();
    if (m && s.tablet && same(s.tablet.hash, hash(m[1]))) return;
    guarded(); misses.push(now()); throw new Refuse(401, 'join');
  }
  // A film that isn't approved, one that isn't there and one that never was all get the same answer.
  const nothing = () => { throw new Refuse(404, 'no'); };
  async function body(req) {
    need(/^application\/json\b/.test(req.headers['content-type'] || ''), 415, 'json');
    const parts = []; let size = 0;
    for await (const part of req) { size += part.length; need(size <= 2000, 413, 'big'); parts.push(part); }
    try { return JSON.parse(Buffer.concat(parts).toString('utf8')) || {}; } catch (e) { throw new Refuse(400, 'json'); }
  }
  const json = (res, status, value) => { const b = Buffer.from(JSON.stringify(value)); res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': b.length }); res.end(b); };

  function sendPicture(res, pic) {
    if (!pic) nothing();
    const b = readFileSync(pic.full);
    if (hash(b) !== pic.sum) nothing();
    res.writeHead(200, { 'Content-Type': pic.type, 'Content-Length': b.length, ETag: `"${pic.sum}"` }); res.end(b);
  }

  async function sendFilm(req, res, id) {
    const f = library.film(id) || nothing();
    const fd = openSync(f.at.full, 'r');
    try {
      const s = fstatSync(fd);
      if ([s.size, Math.round(s.mtimeMs), s.ino].join('-') !== f.at.stat) nothing(); // changed since it was looked at
      let from = 0, to = s.size - 1, status = 200;
      const range = req.headers.range;
      if (range !== undefined) {
        const m = /^bytes=(\d{1,12})-(\d{0,12})$/.exec(range);
        from = m ? Number(m[1]) : s.size; to = m && m[2] ? Math.min(Number(m[2]), to) : to;
        if (from > to) { res.writeHead(416, { 'Content-Type': 'application/json', 'Content-Range': `bytes */${s.size}` }); res.end('{}'); return; }
        status = 206;
      }
      res.writeHead(status, { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Content-Length': to - from + 1, ETag: `"${f.sum}"`, ...(status === 206 ? { 'Content-Range': `bytes ${from}-${to}/${s.size}` } : {}) });
      const part = Buffer.alloc(262144);
      let looked = now();
      for (let at = from; at <= to && !res.destroyed;) {
        // A film taken back stops here too, part way through.
        if (now() - looked > 500) { looked = now(); if (!library.film(id)) { res.destroy(); return; } }
        const { bytesRead } = await readPart(fd, part, 0, Math.min(part.length, to - at + 1), at);
        if (!bytesRead) { res.destroy(); return; }
        at += bytesRead;
        if (!res.write(Buffer.from(part.subarray(0, bytesRead)))) await new Promise((r) => { const go = () => { res.off('drain', go); res.off('close', go); r(); }; res.on('drain', go); res.on('close', go); });
      }
      res.end();
    } finally { closeSync(fd); }
  }

  const grownUp = (f) => ({ id: f.id, print: f.print, title: f.title, year: f.year, rating: f.rating, minutes: f.minutes, about: f.about, size: f.size || 0, poster: !!f.poster,
    state: f.approved ? 'yes' : f.why ? 'no' : 'ask', why: f.approved && !f.away ? '' : WHY[f.why] || '', ready: !!f.sum,
    cast: f.cast.map((c) => ({ id: c.person.id, name: c.person.name, picture: !!c.person.pic, as: c.as, source: c.source, checked: c.checked })), facts: f.facts });

  async function answer(req, res) {
    const url = req.url, key = req.method + ' ' + url;
    // Only the app calls this. No web page has business here, and a public Tailscale link is refused.
    need(req.headers.host === site.host, 421, 'name');
    need(!req.headers.origin && !req.headers['sec-fetch-site'] && !req.headers['tailscale-funnel-request'], 403, 'no');
    if (key === 'POST /films/join') {
      guarded();
      const { code } = await body(req), made = typeof code === 'string' && /^[A-Z0-9]{10}$/.test(code) && store.useCode(code);
      if (!made) { misses.push(now()); throw new Refuse(401, 'code'); }
      return json(res, 200, { key: made });
    }
    tablet(req);
    let m;
    if (key === 'GET /films/list') return json(res, 200, library.forHer());
    if ((m = new RegExp(`^GET /films/wait/${ID}$`).exec(key))) {
      // Held open until something changes, so a "no" reaches the tablet in about half a second.
      const until = Date.now() + waitFor;
      while (!res.destroyed) {
        const all = library.forHer();
        if (all.rev !== m[1]) return json(res, 200, all);
        if (Date.now() >= until) return json(res, 200, { same: true });
        settle();
        await new Promise((r) => setTimeout(r, step));
        tablet(req);
      }
      return undefined;
    }
    if ((m = new RegExp(`^GET /films/picture/${ID}$`).exec(key))) return sendPicture(res, library.pictureFor(m[1], false));
    if ((m = new RegExp(`^GET /films/film/${ID}$`).exec(key))) return sendFilm(req, res, m[1]);
    // The grown-up's list. The app asks for it only after its own PIN check. Adult ratings are not even here.
    if (key === 'GET /films/all') return json(res, 200, { films: library.survey().filter((f) => !f.adult).map(grownUp) });
    if ((m = new RegExp(`^GET /films/all/picture/${ID}$`).exec(key))) return sendPicture(res, library.pictureFor(m[1], true));
    if (key === 'POST /films/approve') {
      const { id, print, yes } = await body(req);
      need(new RegExp(`^${ID}$`).test(id) && typeof yes === 'boolean' && (!yes || /^[a-f0-9]{64}$/.test(print)), 400, 'which');
      if (!library.approve(id, print, yes) && yes) throw new Refuse(409, 'changed');
      settle();
      return json(res, 200, {});
    }
    return nothing();
  }

  const server = createServer({ requestTimeout: 30000, headersTimeout: 10000, maxHeaderSize: 8192 }, (req, res) => {
    res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Content-Type-Options', 'nosniff');
    answer(req, res).catch((e) => {
      if (res.headersSent) { res.destroy(); return; }
      const status = e.status || (e instanceof Away ? 503 : 500);
      if (status === 500) console.error(req.method, 'failed:', e.message);
      json(res, status, { error: e.status ? e.message : 'try later' });
    });
  });
  server.maxConnections = 24;
  return { server, store, library, settle };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const { FILMS_DIR, FILMS_CATALOGUE, FILMS_STATE, FILMS_ORIGIN, FILMS_MOST, FILMS_PORT } = process.env;
  if (!FILMS_DIR || !FILMS_CATALOGUE || !FILMS_STATE || !FILMS_ORIGIN) { console.error('Set FILMS_DIR, FILMS_CATALOGUE, FILMS_STATE and FILMS_ORIGIN first. See MOVIE_CENTER.md.'); process.exit(1); }
  const { server } = createFilms({ folder: FILMS_DIR, catalogue: FILMS_CATALOGUE, state: FILMS_STATE, origin: FILMS_ORIGIN, most: FILMS_MOST });
  const port = Number(FILMS_PORT || 4391);
  server.listen(port, '127.0.0.1', () => console.log(`Film library on 127.0.0.1:${port}, this computer only.`));
}
