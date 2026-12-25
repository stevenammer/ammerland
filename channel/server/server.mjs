// The family channel: a small server only invited family can use. No packages, no outside services.
// It listens on this computer only. Reaching it from anywhere else is a separate choice (see FAMILY_SPACE.md).
//
// Three kinds of key, and none works in another's place:
//   a family member's cookie   watch, heart, comment, take back their own comment
//   the tablet's key           publish, take back her own things, heart, comment. Never people, invites or pause
//   the grown-up's key         people, invites, pause, remove anything. The app only uses it after the PIN
import { createServer } from 'node:http';
import { createHash, timingSafeEqual } from 'node:crypto';
import { appendFileSync, closeSync, existsSync, openSync, readFileSync, readSync, statSync, unlinkSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DAY, QUIET_DAYS, hash, openStore } from './store.mjs';
import { PICTURES, picture } from './clean.mjs';

const WebM = createRequire(import.meta.url)('./webm.js');
const here = path.dirname(fileURLToPath(import.meta.url));
export const KINDS = new Set(['drawing', 'book', 'outfit', 'note', 'video', 'voice']);
export const LIMITS = { item: 6_000_000, picture: 1_500_000, pages: 61, text: 1000, comment: 200, posts: 2000, comments: 20000, hourly: 60, sessions: 5,
  piece: 1_048_576, episode: 40_000_000, seconds: 185, total: 5_000_000_000 };
const TYPES = { webm: 'video/webm', weba: 'audio/webm', ...Object.fromEntries(Object.entries(PICTURES).map(([k, v]) => [k, v.type])) };
const LINK = /https?:|www\.|\S@\S+\.\S|[a-z0-9-]{2,}\.(com|net|org|io|co|tv|me|app|gg|ly|be|us|uk|xyz|info|link|site|online|shop|biz|dev)\b/i;
const ID = /^[a-f0-9]{32}$/, ANY = /^(?:[a-f0-9]{16}|[a-f0-9]{32}|[a-f0-9]{64})$/; // the first version's ids were 16 and 64 long

class Refuse extends Error { constructor(status, why, more) { super(why); this.status = status; this.more = more; } }
const need = (ok, status, why, more) => { if (!ok) throw new Refuse(status, why, more); };
// Letters, marks, numbers, punctuation and emoji. Hidden and direction-changing characters are dropped.
const plain = (text) => text.normalize('NFC').replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').trim();
const isText = (v, max) => typeof v === 'string' && v.length <= max;
const words = (v) => { const t = plain(v); need(!LINK.test(t), 400, 'link'); return t; };

// Checks a post from the tablet and returns its pages with the pictures as clean bytes.
export function openItem(item) {
  need(item && typeof item === 'object' && item.v === 2 && KINDS.has(item.kind), 400, 'kind');
  need(isText(item.title, 120) && Number.isFinite(item.at), 400, 'title');
  need(Array.isArray(item.pages) && item.pages.length > 0 && item.pages.length <= LIMITS.pages, 400, 'pages');
  const pages = item.pages.map((p) => {
    need(p && typeof p === 'object' && isText(p.text ?? '', LIMITS.text), 400, 'text');
    const page = { text: words(p.text ?? '') };
    if (p.image != null) {
      const m = typeof p.image === 'string' && /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(p.image);
      const made = m && m[1].length < LIMITS.picture * 1.4 && picture(Buffer.from(m[1], 'base64'));
      need(made && made.bytes.length <= LIMITS.picture, 400, 'picture');
      Object.assign(page, made);
    }
    if (p.choices != null) {
      need(Array.isArray(p.choices) && p.choices.length <= 4 && p.choices.every((c) => c && isText(c.label, 200) && Number.isInteger(c.page) && c.page >= 0 && c.page <= item.pages.length), 400, 'choices');
      page.choices = p.choices.map((c) => ({ label: words(c.label), page: c.page }));
    }
    return page;
  });
  if (item.kind === 'note') need(pages.length === 1 && pages[0].text && !pages[0].bytes, 400, 'empty');
  else if (item.kind === 'video' || item.kind === 'voice') need(pages.length === 1 && pages[0].bytes, 400, 'picture');
  else need(pages.some((p) => p.bytes || p.text), 400, 'empty');
  return { kind: item.kind, title: words(item.title), at: item.at, pages };
}
// An episode is taken apart and written again from its frames, so nothing hidden in the file is kept.
export function openEpisode(bytes, kind) {
  let made;
  try { made = WebM.cut(bytes, 0, null); } catch (e) { throw new Refuse(400, 'episode'); }
  need(kind === 'video' ? made.video : made.sound && !made.video, 400, 'episode');
  need(made.seconds <= LIMITS.seconds, 400, 'long');
  return made;
}

export function createChannel({ dir, origin, now = Date.now, limits = {} }) {
  const site = new URL(origin), secure = site.protocol === 'https:', L = { ...LIMITS, ...limits };
  if (site.origin !== origin || !(secure || (site.protocol === 'http:' && site.hostname === '127.0.0.1'))) throw new Error('CHANNEL_ORIGIN must be https://name, with nothing after it');
  const store = openStore(dir, now);
  store.read(); // damaged storage stops the server at the start
  const COOKIE = secure ? '__Host-channel' : 'channel';
  const cookie = (value, age) => `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${secure ? '; Secure' : ''}`;
  const pages = Object.fromEntries([['/', 'index.html', 'text/html'], ['/app.js', 'app.js', 'text/javascript'], ['/style.css', 'style.css', 'text/css']]
    .map(([url, file, type]) => [url, { body: readFileSync(path.join(here, 'public', file)), type: type + '; charset=utf-8' }]));

  // Wrong codes, all callers together: ten minutes of nothing after twenty.
  let misses = [];
  const guarded = () => { misses = misses.filter((t) => now() - t < 600000); need(misses.length < 20, 429, 'wait'); };
  const missed = () => { misses.push(now()); throw new Refuse(401, 'code'); };
  const same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

  function session(req, s) {
    const m = (req.headers.cookie || '').split(/; */).map((c) => c.split('=')).find(([k]) => k === COOKIE);
    const h = m && m[1] ? hash(m[1]) : null;
    if (h) for (const who of s.members) for (const one of who.sessions) if (same(one.hash, h) && now() - one.seen < QUIET_DAYS * DAY) return { who, one };
    throw new Refuse(401, 'sign in');
  }
  // Who is asking and may they right now. Looked up afresh on every request, and again inside every change.
  function family(req, s) { const { who } = session(req, s); need(!s.paused, 423, 'paused'); return who; }
  const bearer = (req) => { const m = /^Bearer ([\w-]{20,64})$/.exec(req.headers.authorization || ''); return m && hash(m[1]); };
  function tablet(req, s, evenPaused) {
    const h = bearer(req);
    need(h && s.tablet && same(s.tablet.hash, h), 401, 'pair');
    need(evenPaused || !s.paused, 423, 'paused');
  }
  function grownUp(req, s) {
    const h = bearer(req);
    need(h && s.tablet && s.tablet.grown && same(s.tablet.grown, h), 401, 'pair');
  }

  async function bytes(req, max) {
    need(!(Number(req.headers['content-length']) > max), 413, 'big');
    const parts = []; let size = 0;
    for await (const part of req) { size += part.length; need(size <= max, 413, 'big'); parts.push(part); }
    return Buffer.concat(parts);
  }
  async function body(req, max) {
    need(/^application\/json\b/.test(req.headers['content-type'] || ''), 415, 'json');
    const raw = await bytes(req, max);
    try { const v = JSON.parse(raw.toString('utf8')); if (v && typeof v === 'object') return v; } catch (e) { /* said below */ }
    throw new Refuse(400, 'json');
  }

  const STAR = 'star'; // her, among hearts and comments
  const titleOf = (s) => s.title || 'My Channel';
  const nameOf = (s, id) => (id === STAR ? titleOf(s) : (s.members.find((m) => m.id === id) || { name: '' }).name);
  const loved = (s, list) => list.map((h) => nameOf(s, h));
  const showComment = (s, me) => (c) => ({ id: c.id, post: c.post, parent: c.parent, from: nameOf(s, c.by), star: c.by === STAR, mine: c.by === me, text: c.text, at: c.at, hearts: loved(s, c.hearts), loved: c.hearts.includes(me), ...(c.held ? { held: true } : {}) });
  const brief = (s) => (p) => ({ id: p.id, kind: p.kind, title: p.title, at: p.at, hearts: loved(s, p.hearts), ...(p.media ? { seconds: p.media.seconds } : {}) });

  function heart(s, me, value) {
    need(value && typeof value.on === 'boolean', 400, 'on');
    const x = value.post != null ? s.posts.find((p) => p.id === value.post) : s.comments.find((c) => c.id === value.comment && !c.held);
    need(x, 404, 'gone');
    x.hearts = x.hearts.filter((h) => h !== me);
    if (value.on) x.hearts.push(me);
    return {};
  }
  function comment(s, me, value) {
    need(value && ID.test(value.id), 400, 'id');
    const text = typeof value.text === 'string' ? plain(value.text) : '';
    need(text && text.length <= L.comment, 400, 'length');
    words(text);
    // Sent twice because the answer was lost: still one comment. Taken back already: it stays gone.
    const had = s.comments.find((c) => c.id === value.id);
    if (had) { need(had.by === me, 400, 'id'); return { id: had.id }; }
    need(!s.gone.includes(value.id), 410, 'gone');
    let parent = null, post = value.post ?? null;
    if (value.parent != null) {
      const above = s.comments.find((c) => c.id === value.parent && !c.held);
      need(above, 404, 'gone');
      parent = above.parent || above.id; post = above.post; // answers sit one level deep
    }
    need(post === null || s.posts.some((p) => p.id === post), 404, 'gone');
    need(s.comments.filter((c) => c.by === me && now() - c.at < 3600000).length < L.hourly && s.comments.length < L.comments, 429, 'wait');
    s.comments.push({ id: value.id, post, parent, by: me, text, at: now(), hearts: [] });
    return { id: value.id };
  }
  function uncomment(s, me, id) {
    const c = s.comments.find((x) => x.id === id);
    need(!c || c.by === me, 403, 'not yours');
    if (c || ID.test(id)) store.removeComment(s, id);
    return {};
  }

  // Each handler checks who is asking before it reads what they sent, and once more inside the change.
  const post = (who, max, work) => async (req, url) => { who(req, store.peek()); const value = await body(req, max); return store.change((s) => work(s, value, who(req, s), url)); };
  const asFamily = (work) => post(family, 4000, work);
  const asGrown = (work) => post(grownUp, 4000, work);
  const partOf = (id) => path.join(store.parts, id);
  const sizeOf = (file) => (existsSync(file) ? statSync(file).size : 0);

  const routes = {
    // ---------- family ----------
    async 'POST /api/join'(req) {
      guarded();
      const value = await body(req, 1000);
      const code = isText(value.code, 40) && value.code.toUpperCase().replace(/[^A-Z0-9]/g, '');
      const made = code && store.useCode('invite', code);
      if (!made) missed();
      return { set: cookie(made.key, 31536000) };
    },
    async 'POST /api/leave'(req) {
      let mine = null; try { mine = session(req, store.peek()).one.hash; } catch (e) { /* signed out already */ }
      if (mine) store.change((s) => { for (const m of s.members) m.sessions = m.sessions.filter((x) => x.hash !== mine); });
      return { set: cookie('', 0), clear: true };
    },
    'GET /api/feed'(req) {
      let s = store.peek();
      const { who, one } = session(req, s), me = who.id;
      if (now() - one.seen > DAY) store.change((t) => { session(req, t).one.seen = now(); });
      family(req, s);
      return {
        me: who.name, title: titleOf(s),
        posts: s.posts.map((p) => ({ ...brief(s)(p), pages: p.pages, ...(p.media ? { media: p.media.file } : {}), loved: p.hearts.includes(me) })).reverse(),
        comments: s.comments.filter((c) => !c.held || c.by === me).map(showComment(s, me)),
      };
    },
    'POST /api/heart': asFamily((s, v, me) => heart(s, me.id, v)),
    'POST /api/comment': asFamily((s, v, me) => comment(s, me.id, v)),
    'POST /api/uncomment': asFamily((s, v, me) => uncomment(s, me.id, v.id)),
    // ---------- the tablet, as her ----------
    async 'POST /api/tablet/pair'(req) {
      guarded();
      const value = await body(req, 1000);
      const made = isText(value.code, 40) && store.useCode('tablet', value.code);
      if (!made) missed();
      return made;
    },
    'GET /api/tablet/feed'(req) {
      const s = store.peek(); tablet(req, s);
      return { title: s.title, people: s.members.filter((m) => m.sessions.length).map((m) => m.name), posts: s.posts.map(brief(s)).reverse(), comments: s.comments.filter((c) => !c.held).map(showComment(s, STAR)), gone: s.gone.slice(-300) };
    },
    // An episode comes in pieces. Each says where it starts, so a piece sent twice or out of turn changes nothing.
    async 'POST /api/tablet/upload'(req, url) {
      tablet(req, store.peek());
      const id = url.searchParams.get('id'), at = Number(url.searchParams.get('at'));
      need(ID.test(id) && Number.isInteger(at) && at >= 0, 400, 'id');
      need(req.headers['content-type'] === 'application/octet-stream', 415, 'type');
      const piece = await bytes(req, L.piece), s = store.peek();
      tablet(req, s);
      need(!s.gone.includes(id), 410, 'gone');
      if (s.posts.some((p) => p.id === id)) return { have: -1 };
      const have = sizeOf(partOf(id));
      if (at !== have || !piece.length) return { have };
      need(have + piece.length <= L.episode, 413, 'big');
      need(store.mediaSize() + have + piece.length <= L.total, 507, 'full');
      appendFileSync(partOf(id), piece, { mode: 0o600 });
      return { have: have + piece.length };
    },
    // Only this makes a post. It answers once the post and every file it needs are safely on the disk.
    async 'POST /api/tablet/share'(req, url) {
      tablet(req, store.peek());
      const id = url.searchParams.get('id'), size = Number(url.searchParams.get('size') || 0), sum = url.searchParams.get('sum') || '';
      need(ID.test(id), 400, 'id');
      const value = await body(req, L.item);
      const early = store.peek(); tablet(req, early);
      if (early.posts.some((p) => p.id === id)) return { id };
      need(!early.gone.includes(id), 410, 'gone');
      const item = openItem(value), moving = item.kind === 'video' || item.kind === 'voice';
      let episode = null;
      if (moving) {
        const part = partOf(id), have = sizeOf(part);
        need(size > 0 && size <= L.episode, 413, 'big');
        need(have === size, 409, 'pieces', { have });
        const raw = readFileSync(part);
        if (createHash('sha256').update(raw).digest('hex') !== sum) { unlinkSync(part); throw new Refuse(409, 'pieces', { have: 0 }); }
        episode = openEpisode(raw, item.kind);
      }
      return store.change((s) => {
        tablet(req, s);
        if (s.posts.some((p) => p.id === id)) return { id };
        need(!s.gone.includes(id), 410, 'gone');
        need(s.posts.length < L.posts && store.mediaSize() < L.total, 507, 'full');
        const made = item.pages.map(({ bytes: b, ext, ...page }) => (b ? { ...page, image: store.putMedia(b, ext) } : page));
        const media = episode && { file: store.putMedia(episode.bytes, moving && item.kind === 'voice' ? 'weba' : 'webm'), seconds: Math.round(episode.seconds) };
        s.posts.push({ id, kind: item.kind, title: item.title, at: Math.min(item.at, now()), pages: made, hearts: [], ...(media ? { media } : {}) });
        return { id };
      });
    },
    // Taking her own things back only ever shares less, so it works while sharing is paused too.
    'POST /api/tablet/remove': post((req, s) => tablet(req, s, true), 1000, (s, v) => { need(ANY.test(v.id), 400, 'id'); store.removePost(s, v.id); return {}; }),
    'POST /api/tablet/uncomment': post((req, s) => tablet(req, s, true), 1000, (s, v) => uncomment(s, STAR, v.id)),
    'POST /api/tablet/heart': post(tablet, 1000, (s, v) => heart(s, STAR, { comment: v.comment, on: v.on })),
    'POST /api/tablet/comment': post(tablet, 4000, (s, v) => comment(s, STAR, v)),
    'POST /api/tablet/title': post(tablet, 1000, (s, v) => { need(isText(v.title, 40), 400, 'length'); s.title = words(v.title); return {}; }),
    // ---------- the grown-up ----------
    'GET /api/grown/review'(req) {
      const s = store.peek(); grownUp(req, s);
      return { paused: s.paused, site: site.host, people: s.members.map((m) => ({ id: m.id, name: m.name, devices: m.sessions.length })), invites: s.codes.filter((c) => c.type === 'invite' && c.expires > now()).map((c) => ({ id: c.id, name: c.member ? nameOf(s, c.member) : c.name, expires: c.expires })),
        posts: s.posts.map(brief(s)).reverse(), comments: s.comments.map(showComment(s, '')).reverse() };
    },
    async 'POST /api/grown/invite'(req) {
      grownUp(req, store.peek());
      const value = await body(req, 1000);
      const again = value.member == null ? null : store.peek().members.find((m) => m.id === value.member);
      need(value.member == null || again, 404, 'gone');
      need(!again || again.sessions.length < L.sessions, 429, 'devices');
      const name = again ? again.name : typeof value.name === 'string' ? plain(value.name).replace(/\s+/g, ' ') : '';
      need(name && name.length <= 30, 400, 'length');
      const made = store.addCode('invite', name, again ? again.id : null);
      need(made, 409, 'name');
      return { ...made, name, site: site.host };
    },
    'POST /api/grown/uninvite': asGrown((s, v) => { s.codes = s.codes.filter((c) => c.id !== v.id); return {}; }),
    async 'POST /api/grown/revoke'(req) { grownUp(req, store.peek()); const v = await body(req, 1000); grownUp(req, store.peek()); store.removeMember(v.id); return {}; },
    'POST /api/grown/pause': asGrown((s, v) => { need(typeof v.on === 'boolean', 400, 'on'); s.paused = v.on; return {}; }),
    'POST /api/grown/remove': asGrown((s, v) => {
      if (v.post != null) { need(ANY.test(v.post), 400, 'id'); store.removePost(s, v.post); }
      else { need(ANY.test(v.comment), 400, 'id'); store.removeComment(s, v.comment); }
      return {};
    }),
  };

  // Pictures and episodes, whole or a piece at a time. The right to see it is looked up again before every
  // piece leaves, so removing a person, taking the post back or pausing stops a film that is already playing.
  async function media(req, res, name) {
    const allowed = () => { const s = store.peek(); family(req, s); need(s.posts.some((p) => (p.media && p.media.file === name) || p.pages.some((x) => x.image === name)), 404, 'nothing here'); };
    allowed();
    const fd = openSync(path.join(store.media, name), 'r');
    try {
      const size = statSync(path.join(store.media, name)).size;
      let from = 0, to = size - 1, status = 200;
      const asked = req.headers.range;
      if (asked) {
        const m = /^bytes=(\d*)-(\d*)$/.exec(asked);
        if (m && (m[1] || m[2])) { // anything else, such as several ranges at once, gets the whole file
          if (m[1]) { from = Number(m[1]); if (m[2]) to = Math.min(to, Number(m[2])); } else from = Number(m[2]) ? Math.max(0, size - Number(m[2])) : size;
          need(from <= to, 416, 'range');
          status = 206;
        }
      }
      res.writeHead(status, { ...HEAD, 'Content-Type': TYPES[name.split('.')[1]], 'Content-Length': to - from + 1, 'Accept-Ranges': 'bytes', 'Content-Disposition': 'inline', ...(status === 206 ? { 'Content-Range': `bytes ${from}-${to}/${size}` } : {}) });
      const piece = Buffer.alloc(128 * 1024);
      while (from <= to && !res.destroyed) {
        allowed();
        const n = readSync(fd, piece, 0, Math.min(piece.length, to - from + 1), from);
        if (!n) throw new Error('short file');
        from += n;
        if (!res.write(Buffer.from(piece.subarray(0, n)))) await new Promise((r) => { const go = () => { res.off('drain', go); res.off('close', go); r(); }; res.on('drain', go); res.on('close', go); });
      }
      res.end();
    } finally { closeSync(fd); }
  }

  const HEAD = {
    'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex, nofollow', 'Cross-Origin-Resource-Policy': 'same-origin', 'Cross-Origin-Opener-Policy': 'same-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; media-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    ...(secure ? { 'Strict-Transport-Security': 'max-age=31536000' } : {}),
  };
  const server = createServer(async (req, res) => {
    const send = (status, type, data, extra = {}) => { res.writeHead(status, { ...HEAD, 'Content-Type': type, 'Content-Length': data.length, ...(req.complete ? {} : { Connection: 'close' }), ...extra }); res.end(data); };
    const json = (status, value, extra) => send(status, 'application/json', Buffer.from(JSON.stringify(value)), extra);
    try {
      // Tailscale marks visitors who came in from the open internet. They get nothing, whatever they hold.
      need(!req.headers['tailscale-funnel-request'], 404, 'nothing here');
      need(req.headers.host === site.host, 404, 'nothing here');
      const url = req.url.split('?')[0];
      if (req.method === 'GET' && Object.hasOwn(pages, url)) return send(200, pages[url].type, pages[url].body);
      const file = req.method === 'GET' && /^\/api\/media\/([a-f0-9]{64}\.(?:jpg|png|webp|webm|weba))$/.exec(url);
      if (file) return await media(req, res, file[1]);
      const key = `${req.method} ${url}`;
      need(Object.hasOwn(routes, key), 404, 'nothing here');
      // Another web page can't press buttons for a signed-in visitor.
      if (req.method === 'POST' && !/^\/api\/(tablet|grown)\//.test(url)) need(req.headers.origin === origin, 403, 'origin');
      const { set, clear, ...out } = await routes[key](req, new URL(req.url, origin));
      json(200, out, { ...(set ? { 'Set-Cookie': set } : {}), ...(clear ? { 'Clear-Site-Data': '"cache", "storage"' } : {}) });
    } catch (e) {
      // The log says what broke, never who asked or what they wrote.
      if (!e.status) console.error('channel error:', e.code || e.message);
      if (res.headersSent) return res.destroy();
      json(e.status || 500, { error: e.status ? e.message : 'broken', ...(e.more || {}) }, e.status === 401 ? { 'Clear-Site-Data': '"cache"' } : {});
    }
  });
  server.requestTimeout = 120000; server.headersTimeout = 10000; server.maxConnections = 60;
  return { server, store };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { CHANNEL_DIR: dir, CHANNEL_ORIGIN: origin, CHANNEL_PORT: port = '4390' } = process.env;
  if (!dir || !origin) { console.error('Set CHANNEL_DIR and CHANNEL_ORIGIN first.'); process.exit(1); }
  process.umask(0o077);
  createChannel({ dir, origin }).server.listen(Number(port), '127.0.0.1', () => console.log(`channel on 127.0.0.1:${port}`));
}
