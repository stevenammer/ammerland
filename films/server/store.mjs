// What the film server remembers: its secret, the one tablet, and which titles a grown-up said yes to.
// One file, read and written whole under a lock, so the admin command can run beside the server.
import { createHash, createHmac, randomBytes } from 'node:crypto';
import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, renameSync, rmdirSync, statSync, writeSync } from 'node:fs';
import path from 'node:path';

export const hash = (text) => createHash('sha256').update(text).digest('hex');
const CODE_FOR = 30 * 60000;

export function openStore(dir, now = Date.now) {
  const file = path.join(dir, 'state.json'), lock = path.join(dir, 'lock');
  mkdirSync(dir, { recursive: true, mode: 0o700 });

  // A state file that will not read stops everything. It is never replaced by an empty one.
  function read() {
    const s = JSON.parse(readFileSync(file, 'utf8'));
    if (s.v !== 1 || typeof s.secret !== 'string' || s.secret.length < 32 || !s.approved || typeof s.approved !== 'object') throw new Error('state.json is damaged');
    return s;
  }
  function write(state) {
    const tmp = `${file}.${process.pid}.tmp`, data = Buffer.from(JSON.stringify(state)), fd = openSync(tmp, 'w', 0o600);
    try { let at = 0; while (at < data.length) at += writeSync(fd, data, at); fsyncSync(fd); } finally { closeSync(fd); }
    renameSync(tmp, file);
  }
  function held(work) {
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
    try { return work(); } finally { rmdirSync(lock); }
  }
  const change = (work) => held(() => { const s = read(), out = work(s); write(s); return out; });
  held(() => { if (!existsSync(file)) write({ v: 1, secret: randomBytes(32).toString('hex'), tablet: null, code: null, approved: {} }); });

  // One code at a time, half an hour, one use. No 0, O, 1 or I: a grown-up types it.
  function addCode() {
    const code = Array.from(randomBytes(10), (b) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');
    change((s) => { s.code = { hash: hash(code), until: now() + CODE_FOR }; });
    return code;
  }
  // The new key shuts out whichever tablet was joined before.
  const useCode = (code) => change((s) => {
    if (!s.code || s.code.until <= now() || s.code.hash !== hash(code)) return null;
    const key = randomBytes(24).toString('base64url');
    s.code = null; s.tablet = { hash: hash(key), at: now() };
    return key;
  });
  // Names on the wire say nothing about the file and can't be worked out from it.
  const idOf = (secret, kind, name) => createHmac('sha256', secret).update(kind + ':' + name).digest('hex').slice(0, 32);
  return { read, change, addCode, useCode, idOf };
}
