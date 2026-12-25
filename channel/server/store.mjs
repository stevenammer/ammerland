// The channel's own storage: one state file, one folder of pictures and episodes, one folder of uploads that
// aren't finished. Nothing else on the computer is read. Every change is read, checked and written back under
// a lock, so the admin command can run beside the server.
import { createHash, randomBytes } from 'node:crypto';
import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, readdirSync, renameSync, rmSync, rmdirSync, statSync, unlinkSync, writeSync } from 'node:fs';
import path from 'node:path';

export const hash = (text) => createHash('sha256').update(text).digest('hex');
export const secret = () => randomBytes(24).toString('base64url');
export const newId = (n = 16) => randomBytes(n).toString('hex');
// No 0, O, 1 or I: a person types these.
export const typed = (n) => Array.from(randomBytes(n), (b) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');
export const DAY = 86400000;
export const INVITE_DAYS = 3, QUIET_DAYS = 180;

const EMPTY = { v: 2, title: '', paused: false, tablet: null, members: [], codes: [], posts: [], comments: [], gone: [] };

function syncDir(dir) { const fd = openSync(dir, 'r'); try { fsyncSync(fd); } finally { closeSync(fd); } }
function writeWhole(file, bytes) {
  const tmp = `${file}.${process.pid}.tmp`;
  const fd = openSync(tmp, 'w', 0o600);
  try { let at = 0; const data = Buffer.from(bytes); while (at < data.length) at += writeSync(fd, data, at); fsyncSync(fd); } finally { closeSync(fd); }
  renameSync(tmp, file);
  syncDir(path.dirname(file)); // "stored" is only said once a power cut can't undo it
}

// The first version asked a grown-up about every note. What was never let through still isn't: a waiting note is
// 'held', seen by its writer alone until they send it again. A note a grown-up had hidden is deleted.
function upgrade(old) {
  return {
    ...structuredClone(EMPTY),
    tablet: old.tablet && { hash: old.tablet.hash, grown: null, since: old.tablet.since },
    members: old.members.map((m) => ({ id: m.id, name: m.name, since: m.since, sessions: [{ hash: m.hash, since: m.since, seen: m.since }] })),
    codes: old.codes.map((c) => ({ id: c.hash.slice(0, 12), ...c })),
    posts: old.posts,
    comments: old.notes.filter((n) => n.state !== 'hidden').map((n) => ({ id: n.id, post: n.post, parent: null, by: n.member, text: n.text, at: n.at, hearts: [], ...(n.state === 'waiting' ? { held: true } : {}) })),
  };
}

export function openStore(dir, now = Date.now) {
  const media = path.join(dir, 'media'), parts = path.join(dir, 'incoming'), file = path.join(dir, 'state.json'), lock = path.join(dir, 'lock');
  for (const d of [media, parts]) mkdirSync(d, { recursive: true, mode: 0o700 });

  // A state file that will not read stops everything. It is never replaced by an empty one.
  function read() {
    if (!existsSync(file)) return structuredClone(EMPTY);
    const state = JSON.parse(readFileSync(file, 'utf8'));
    if (state.v === 1 && Array.isArray(state.members) && Array.isArray(state.posts) && Array.isArray(state.notes)) return upgrade(state);
    if (state.v !== 2 || !['members', 'codes', 'posts', 'comments', 'gone'].every((k) => Array.isArray(state[k]))) throw new Error('state.json is damaged');
    return state;
  }
  // The same thing for looking only: read again whenever the file on disk is a different one.
  let seen = null, seenAs = '';
  function peek() {
    let as = 'none';
    try { const s = statSync(file, { bigint: true }); as = `${s.ino}.${s.mtimeNs}.${s.size}`; } catch (e) { if (e.code !== 'ENOENT') throw e; }
    if (as !== seenAs) { seen = read(); seenAs = as; }
    return seen;
  }
  function change(work) {
    const pause = new Int32Array(new SharedArrayBuffer(4));
    for (let i = 0; ; i++) {
      try { mkdirSync(lock); break; } catch (e) {
        if (e.code !== 'EEXIST') throw e;
        // Changes take milliseconds, so an old lock is from a run that was cut off.
        try { if (Date.now() - statSync(lock).mtimeMs > 10000) { rmdirSync(lock); continue; } } catch (gone) { continue; }
        if (i > 200) throw new Error('storage is busy');
        Atomics.wait(pause, 0, 0, 15);
      }
    }
    try {
      const state = read(), out = work(state);
      writeWhole(file, JSON.stringify(state));
      sweep(state);
      return out;
    } finally { rmdirSync(lock); }
  }
  // Files no post uses any more are deleted, not just hidden. Runs inside the lock.
  function sweep(state) {
    const used = new Set(state.posts.flatMap((p) => [p.media && p.media.file, ...p.pages.map((x) => x.image)]));
    for (const name of readdirSync(media)) if (!used.has(name)) unlinkSync(path.join(media, name));
    const open = new Set([...state.posts.map((p) => p.id), ...state.gone]);
    for (const name of readdirSync(parts)) { const at = path.join(parts, name); if (open.has(name) || Date.now() - statSync(at).mtimeMs > 14 * DAY) unlinkSync(at); }
  }

  const live = (code) => code.expires > now();
  // One-use codes. Only their hashes are kept.
  function addCode(type, name = '', member = null) {
    const code = typed(type === 'tablet' ? 10 : 12);
    return change((s) => {
      s.codes = s.codes.filter((c) => live(c) && !(type === 'tablet' && c.type === 'tablet'));
      if (type === 'invite') {
        const same = (n) => n.trim().toLowerCase() === name.trim().toLowerCase();
        // Two people with one name could pass for each other.
        if (member ? !s.members.some((m) => m.id === member) : s.members.some((m) => same(m.name)) || s.codes.some((c) => c.type === 'invite' && !c.member && same(c.name))) return null;
        if (s.members.length + s.codes.filter((c) => c.type === 'invite' && !c.member).length >= 40) return null;
      }
      const made = { id: newId(6), hash: hash(code), type, name: name.trim(), member, expires: now() + (type === 'tablet' ? 30 * 60000 : INVITE_DAYS * DAY) };
      s.codes.push(made);
      return { code, id: made.id, expires: made.expires };
    });
  }
  // Turns a code into a session. The code is spent in the same write.
  function useCode(type, code) {
    return change((s) => {
      const at = s.codes.findIndex((c) => c.type === type && c.hash === hash(code) && live(c));
      if (at < 0) return null;
      const [used] = s.codes.splice(at, 1), key = secret();
      if (type === 'tablet') {
        const grown = secret();
        s.tablet = { hash: hash(key), grown: hash(grown), since: now() };
        return { key, grown };
      }
      const session = { hash: hash(key), since: now(), seen: now() };
      if (used.member) {
        const who = s.members.find((m) => m.id === used.member);
        if (!who) return null;
        who.sessions.push(session);
      } else s.members.push({ id: newId(6), name: used.name, since: now(), sessions: [session] });
      return { key };
    });
  }
  function putMedia(bytes, ext) {
    const name = `${newId(32)}.${ext}`;
    writeWhole(path.join(media, name), bytes);
    return name;
  }
  function mediaSize() { return readdirSync(media).reduce((n, f) => n + statSync(path.join(media, f)).size, 0); }
  function removePost(s, id) {
    const had = s.posts.length;
    s.posts = s.posts.filter((p) => p.id !== id);
    s.comments = s.comments.filter((c) => c.post !== id);
    if (!s.gone.includes(id)) s.gone.push(id); // a late copy of it is turned away
    if (s.gone.length > 5000) s.gone.splice(0, s.gone.length - 5000);
    return s.posts.length < had;
  }
  function removeComment(s, id) {
    s.comments = s.comments.filter((c) => c.id !== id && c.parent !== id);
    if (!s.gone.includes(id)) s.gone.push(id);
  }
  function removeMember(id) {
    return change((s) => {
      const before = s.members.length;
      s.members = s.members.filter((m) => m.id !== id);
      s.codes = s.codes.filter((c) => c.member !== id);
      const theirs = new Set(s.comments.filter((c) => c.by === id).map((c) => c.id));
      s.comments = s.comments.filter((c) => !theirs.has(c.id) && !theirs.has(c.parent));
      for (const x of [...s.posts, ...s.comments]) x.hearts = x.hearts.filter((h) => h !== id);
      return s.members.length < before;
    });
  }
  return { dir, media, parts, read, peek, change, addCode, useCode, putMedia, mediaSize, removePost, removeComment, removeMember, erase: () => rmSync(dir, { recursive: true }) };
}
