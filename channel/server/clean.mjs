// Pictures are rewritten from the parts that hold the picture. Camera details, dates, location, comments and
// anything tacked on the end are left behind. A file that isn't really a picture comes back as null.
const JPEG_KEEP = (m) => m === 0xe0 || m === 0xee || m === 0xc4 || m === 0xdb || m === 0xdd || (m >= 0xc0 && m <= 0xcf && m !== 0xc8);
function jpeg(b) {
  const out = [b.subarray(0, 2)];
  let at = 2, frame = false;
  while (at + 4 <= b.length) {
    if (b[at] !== 0xff) return null;
    const mark = b[at + 1];
    if (mark === 0xff) { at++; continue; }
    if (mark === 0xd9) { out.push(b.subarray(at, at + 2)); return frame ? Buffer.concat(out) : null; }
    const end = at + 2 + b.readUInt16BE(at + 2);
    if (end > b.length || end < at + 4) return null;
    if (mark === 0xda) {
      let p = end;
      while (p + 1 < b.length && !(b[p] === 0xff && b[p + 1] !== 0 && !(b[p + 1] >= 0xd0 && b[p + 1] <= 0xd7))) p++;
      out.push(b.subarray(at, p)); at = p; frame = true;
      if (p + 4 > b.length) { if (b[p] === 0xff && b[p + 1] === 0xd9) { out.push(b.subarray(p, p + 2)); return Buffer.concat(out); } return null; }
      continue;
    }
    // The plain JFIF header may carry a small picture of its own; only its first 14 bytes are needed.
    if (mark === 0xe0) { if (end - at >= 18 && b.toString('latin1', at + 4, at + 8) === 'JFIF') { const h = Buffer.from(b.subarray(at, at + 18)); h.writeUInt16BE(16, 2); h[16] = h[17] = 0; out.push(h); } }
    else if (JPEG_KEEP(mark)) out.push(b.subarray(at, end));
    at = end;
  }
  return null;
}
const PNG_KEEP = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'gAMA', 'sRGB', 'cHRM', 'sBIT']);
function png(b) {
  const out = [b.subarray(0, 8)];
  for (let at = 8; at + 12 <= b.length;) {
    const end = at + 12 + b.readUInt32BE(at), type = b.toString('latin1', at + 4, at + 8);
    if (end > b.length) return null;
    if (PNG_KEEP.has(type)) out.push(b.subarray(at, end));
    if (type === 'IEND') return Buffer.concat(out);
    at = end;
  }
  return null;
}
function webp(b) {
  const out = [];
  let picture = false;
  for (let at = 12; at + 8 <= b.length;) {
    const type = b.toString('latin1', at, at + 4), n = b.readUInt32LE(at + 4), end = at + 8 + n + (n % 2);
    if (at + 8 + n > b.length) return null;
    if (type === 'VP8X') { const x = Buffer.from(b.subarray(at, end)); x[8] &= 0x10; out.push(x); }
    if (['VP8 ', 'VP8L', 'ALPH'].includes(type)) { out.push(b.subarray(at, end)); picture ||= type !== 'ALPH'; }
    at = end;
  }
  if (!picture) return null;
  const body = Buffer.concat(out), front = Buffer.from('RIFF\0\0\0\0WEBP', 'latin1');
  front.writeUInt32LE(body.length + 4, 4);
  return Buffer.concat([front, body]);
}
export const PICTURES = {
  jpg: { type: 'image/jpeg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff, scrub: jpeg },
  png: { type: 'image/png', test: (b) => b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])), scrub: png },
  webp: { type: 'image/webp', test: (b) => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP', scrub: webp },
};
export function picture(bytes) {
  if (bytes.length < 13) return null;
  const ext = Object.keys(PICTURES).find((k) => PICTURES[k].test(bytes));
  const clean = ext && PICTURES[ext].scrub(bytes);
  return clean ? { bytes: clean, ext } : null;
}
