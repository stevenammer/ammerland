// Looks at a film's own headers to see what it is. Reads only: a copy-locked film is refused, never opened up.
import { closeSync, fstatSync, openSync, readSync } from 'node:fs';

export const WHY = {
  locked: "This film is copy-locked by its maker, so it can't be shown here.",
  kind: "This isn't a film file the tablet can play. It needs an MP4 with H.264 picture and AAC sound.",
  big: 'This film is over 2 GB, which is too big for the tablet. A smaller copy is needed.',
  missing: "The film file isn't in the folder.",
  outside: 'This file points outside the film folder.',
  poster: "The poster isn't a JPEG, PNG or WebP picture under 1 MB.",
  entry: 'Something is missing or misspelled in the catalogue: a film needs a file, a title and a rating.',
};
export const MOST_BYTES = 2_000_000_000; // the tablet's web view counts a file in whole numbers up to about this
const MOOV_MOST = 64_000_000;
// Boxes that hold other boxes, with how many bytes come before the first one.
const HOLDS = { moov: 0, trak: 0, mdia: 0, minf: 0, stbl: 0, stsd: 8, mvex: 0 };
const LOCKED = new Set(['encv', 'enca', 'enct', 'encs', 'drms', 'drmi', 'sinf', 'pssh', 'schm', 'tenc']);
const VIDEO = new Set(['avc1', 'avc3']), SOUND = new Set(['mp4a']);

function walk(buf, from, to, seen) {
  for (let at = from; at + 8 <= to;) {
    let size = buf.readUInt32BE(at), head = 8;
    const type = buf.toString('latin1', at + 4, at + 8);
    if (size === 1) { if (at + 16 > to) return false; size = Number(buf.readBigUInt64BE(at + 8)); head = 16; }
    if (size === 0) size = to - at;
    if (size < head || at + size > to) return false;
    seen.push(type);
    if (type in HOLDS && !walk(buf, at + head + HOLDS[type], at + size, seen)) return false;
    at += size;
  }
  return true;
}

// null when it can be shown, or one of the words in WHY.
export function troubleWith(file) {
  let fd;
  try { fd = openSync(file, 'r'); } catch (e) { return 'missing'; }
  try {
    const { size: total } = fstatSync(fd);
    const read = (at, n) => { const b = Buffer.alloc(n); return b.subarray(0, readSync(fd, b, 0, n, at)); };
    let first = true, moov = null;
    for (let at = 0, n = 0; at < total && n < 100000; n++) {
      const h = read(at, 16);
      if (h.length < 8) break;
      let size = h.readUInt32BE(0), head = 8;
      const type = h.toString('latin1', 4, 8);
      if (size === 1) { if (h.length < 16) return 'kind'; size = Number(h.readBigUInt64BE(8)); head = 16; }
      if (size === 0) size = total - at;
      if (first && type !== 'ftyp') return 'kind';
      first = false;
      if (size < head || at + size > total) return 'kind'; // cut short
      if (LOCKED.has(type)) return 'locked';
      if (type === 'moov') { if (size > MOOV_MOST || moov) return 'kind'; moov = read(at, size); }
      at += size;
    }
    if (!moov) return 'kind';
    const seen = [], whole = walk(moov, 0, moov.length, seen);
    if (seen.some((t) => LOCKED.has(t))) return 'locked';
    if (!whole || !seen.some((t) => VIDEO.has(t))) return 'kind';
    // Every picture and sound track has to be one the tablet plays.
    const tracks = entries(moov);
    if (tracks.some((t) => !(VIDEO.has(t.type) || SOUND.has(t.type)) && ['vide', 'soun'].includes(t.kind))) return 'kind';
    // Some locks sit inside the track's description, past the part read above.
    if (tracks.some((t) => t.locked)) return 'locked';
    return total > MOST_BYTES ? 'big' : null;
  } catch (e) { return 'kind'; } finally { closeSync(fd); }
}

function entries(moov) {
  const found = [];
  const inside = (from, to, names, act) => {
    for (let at = from; at + 8 <= to;) {
      const size = moov.readUInt32BE(at) || to - at, type = moov.toString('latin1', at + 4, at + 8);
      if (size < 8) return;
      if (!names || names.includes(type)) act(type, at + 8, Math.min(to, at + size));
      at += size;
    }
  };
  inside(0, moov.length, ['moov'], (_, a, b) => inside(a, b, ['trak'], (_, a, b) => inside(a, b, ['mdia'], (_, a, b) => {
    let kind = '';
    inside(a, b, ['hdlr'], (_, x) => { kind = moov.toString('latin1', x + 8, x + 12); });
    inside(a, b, ['minf'], (_, a, b) => inside(a, b, ['stbl'], (_, a, b) => inside(a, b, ['stsd'], (_, a, b) => inside(a + 8, b, null, (type, x, y) => {
      const body = moov.toString('latin1', x, y);
      found.push({ kind, type, locked: LOCKED.has(type) || (body.includes('sinf') && body.includes('schm')) });
    }))));
  })));
  return found;
}

export function pictureType(b) {
  if (b.length > 12 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length > 12 && b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'image/png';
  if (b.length > 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}
