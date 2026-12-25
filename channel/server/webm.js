// Reads a recording made on the tablet and writes a fresh file from its sound and picture frames alone.
// Used in two places: the tablet cuts an episode with it, and the server cleans every upload with it.
// Nothing is copied over except the frames, the sizes and the codec names, so tags, attachments, dates,
// device names and location never survive, and neither does a frame that was trimmed off.
(function (root) {
  'use strict';
  const LEVEL1 = new Set([0x1f43b675, 0x1c53bb6b, 0x1254c367, 0x1549a966, 0x1654ae6b, 0x114d9b74, 0x1043a770, 0x1941a469]);
  const CODECS = { V_VP8: 'video', V_VP9: 'video', A_OPUS: 'sound' };
  const bad = (why) => { throw new Error('webm: ' + why); };

  // One element's header at `at`: its id, where its body starts and ends. Null when the file stops there.
  function head(b, at, end) {
    if (at >= end) return null;
    let n = 1, first = b[at];
    while (n <= 4 && !(first & (0x80 >> (n - 1)))) n++;
    if (n > 4 || at + n >= end) return null;
    let id = 0; for (let i = 0; i < n; i++) id = id * 256 + b[at + i];
    let p = at + n, m = 1; first = b[p];
    while (m <= 8 && !(first & (0x80 >> (m - 1)))) m++;
    if (m > 8 || p + m > end) return null;
    let size = first & (0xff >> m), open = size === (0xff >> m);
    for (let i = 1; i < m; i++) { size = size * 256 + b[p + i]; if (b[p + i] !== 0xff) open = false; }
    p += m;
    return { id, body: p, end: open ? end : p + size, open, whole: open || p + size <= end };
  }
  const num = (b, from, to) => { let v = 0; for (let i = from; i < to; i++) v = v * 256 + b[i]; return v; };
  const real = (b, from, to) => { const v = new DataView(b.buffer, b.byteOffset + from, to - from); return to - from === 4 ? v.getFloat32(0) : to - from === 8 ? v.getFloat64(0) : 0; };
  const word = (b, from, to) => { let s = ''; for (let i = from; i < Math.min(to, from + 40); i++) s += String.fromCharCode(b[i]); return s; };
  function each(b, from, to, run) {
    for (let at = from; at < to;) {
      const e = head(b, at, to);
      if (!e || !e.whole) return at;
      run(e); at = e.end;
    }
    return to;
  }

  function read(b) {
    const top = head(b, 0, b.length);
    if (!top || top.id !== 0x1a45dfa3 || !top.whole || top.open) bad('not a recording');
    let type = '';
    each(b, top.body, top.end, (e) => { if (e.id === 0x4282) type = word(b, e.body, e.end); });
    if (type !== 'webm') bad('not webm');
    const seg = head(b, top.end, b.length);
    if (!seg || seg.id !== 0x18538067) bad('no segment');
    let scale = 1000000;
    const tracks = [], blocks = [];
    function block(from, to, base, key) {
      const h = b[from] & 0x80 ? 1 : 2, n = h === 1 ? b[from] & 0x7f : ((b[from] & 0x3f) << 8) | b[from + 1];
      if (to - from < h + 4) return;
      const flags = b[from + h + 2];
      if (flags & 6) bad('laced');
      let t = (b[from + h] << 8) | b[from + h + 1]; if (t > 32767) t -= 65536;
      blocks.push({ track: n, time: Math.max(0, Math.round((base + t) * scale / 1e6)), key: key == null ? !!(flags & 0x80) : key, data: b.subarray(from + h + 3, to) });
    }
    const segEnd = Math.min(seg.end, b.length);
    for (let at = seg.body; at < segEnd;) {
      const e = head(b, at, segEnd);
      if (!e) break;
      if (e.id === 0x1f43b675) {
        // A cluster still being written has no length, or was cut off by the app closing: take what is whole.
        let base = 0, p = e.body; const stop = Math.min(e.end, segEnd);
        while (p < stop) {
          const c = head(b, p, stop);
          if (!c || (e.open && LEVEL1.has(c.id)) || !c.whole) break;
          if (c.id === 0xe7) base = num(b, c.body, c.end);
          else if (c.id === 0xa3) block(c.body, c.end, base, null);
          else if (c.id === 0xa0) {
            let inner = null, refs = false;
            each(b, c.body, c.end, (g) => { if (g.id === 0xa1) inner = g; if (g.id === 0xfb) refs = true; });
            if (inner) block(inner.body, inner.end, base, !refs);
          }
          p = c.end;
        }
        at = e.open ? (p >= stop || !LEVEL1.has((head(b, p, stop) || {}).id) ? segEnd : p) : e.end;
        continue;
      }
      if (e.open || !e.whole) break;
      if (e.id === 0x1549a966) each(b, e.body, e.end, (c) => { if (c.id === 0x2ad7b1) scale = num(b, c.body, c.end) || scale; });
      if (e.id === 0x1654ae6b) each(b, e.body, e.end, (t) => {
        if (t.id !== 0xae) return;
        const made = { n: 0, codec: '', w: 0, h: 0, rate: 0, channels: 1, head: null, delay: 0, roll: 0 };
        each(b, t.body, t.end, (c) => {
          if (c.id === 0xd7) made.n = num(b, c.body, c.end);
          else if (c.id === 0x86) made.codec = word(b, c.body, c.end).replace(/\0+$/, '');
          else if (c.id === 0x63a2) made.head = b.slice(c.body, c.end);
          else if (c.id === 0x56aa) made.delay = num(b, c.body, c.end);
          else if (c.id === 0x56bb) made.roll = num(b, c.body, c.end);
          else if (c.id === 0xe0) each(b, c.body, c.end, (v) => { if (v.id === 0xb0) made.w = num(b, v.body, v.end); if (v.id === 0xba) made.h = num(b, v.body, v.end); });
          else if (c.id === 0xe1) each(b, c.body, c.end, (v) => { if (v.id === 0xb5) made.rate = real(b, v.body, v.end); if (v.id === 0x9f) made.channels = num(b, v.body, v.end); });
        });
        made.kind = Object.prototype.hasOwnProperty.call(CODECS, made.codec) ? CODECS[made.codec] : bad('codec');
        if (made.kind === 'video' && !(made.w > 0 && made.h > 0 && made.w <= 1920 && made.h <= 1920)) bad('size');
        if (made.kind === 'sound' && !(made.head && made.head.length >= 19 && word(made.head, 0, 8) === 'OpusHead' && made.head[18] === 0)) bad('sound');
        tracks.push(made);
      });
      at = e.end;
    }
    const video = tracks.filter((t) => t.kind === 'video'), sound = tracks.filter((t) => t.kind === 'sound');
    if (video.length > 1 || sound.length > 1 || !tracks.length) bad('tracks');
    const known = new Set(tracks.map((t) => t.n));
    if (blocks.some((x) => !known.has(x.track))) bad('stray frames');
    blocks.sort((x, y) => x.time - y.time);
    return { video: video[0] || null, sound: sound[0] || null, blocks };
  }

  // ---------- writing ----------
  const uint = (v) => { const out = []; do { out.unshift(v % 256); v = Math.floor(v / 256); } while (v > 0); return out; };
  const float = (v) => { const d = new DataView(new ArrayBuffer(8)); d.setFloat64(0, v); return Array.from(new Uint8Array(d.buffer)); };
  const ascii = (s) => Array.from(s, (c) => c.charCodeAt(0));
  const idBytes = (id) => uint(id);
  function size(n) { // always eight bytes for the big ones, short for the rest
    if (n < 127) return [0x80 | n];
    if (n < 16383) return [0x40 | (n >> 8), n & 255];
    const out = []; for (let i = 0; i < 7; i++) { out.unshift(n % 256); n = Math.floor(n / 256); }
    return [1, ...out];
  }
  const el = (id, ...body) => { const flat = [].concat(...body.map((x) => Array.from(x))); return [...idBytes(id), ...size(flat.length), ...flat]; };

  function write(made, from, to) {
    let start = Infinity;
    // Starts on the first full picture at or after the cut, so nothing before the cut is kept to decode it.
    if (made.video) { const first = made.blocks.find((x) => x.track === made.video.n && x.key && x.time >= from); if (first) start = first.time; }
    else { const first = made.blocks.find((x) => x.time >= from); if (first) start = first.time; }
    const keep = made.blocks.filter((x) => x.time >= start && x.time < to);
    if (!keep.length) bad('nothing left');
    const renum = new Map(); let n = 0;
    const entries = [made.video, made.sound].filter(Boolean).map((t) => {
      renum.set(t.n, ++n);
      const base = [el(0xd7, [n]), el(0x73c5, [n]), el(0x9c, [0]), el(0x83, [t.kind === 'video' ? 1 : 2]), el(0x86, ascii(t.codec))];
      if (t.kind === 'video') return el(0xae, ...base, el(0xe0, el(0xb0, uint(t.w)), el(0xba, uint(t.h))));
      return el(0xae, ...base, el(0x63a2, t.head.subarray(0, 19)), el(0x56aa, uint(t.delay)), el(0x56bb, uint(t.roll || 80000000)), el(0xe1, el(0xb5, float(t.rate || 48000)), el(0x9f, [t.channels || 1])));
    });
    const seconds = (keep[keep.length - 1].time - start + 20) / 1000;
    const front = [el(0x1549a966, el(0x2ad7b1, uint(1000000)), el(0x4d80, ascii('channel')), el(0x5741, ascii('channel')), el(0x4489, float(seconds * 1000))), el(0x1654ae6b, ...entries)];

    const clusters = []; let now = null;
    for (const x of keep) {
      const t = x.time - start, picture = made.video && x.track === made.video.n;
      if (!now || (picture && x.key && t - now.at >= 900) || t - now.at >= (made.video ? 20000 : 2000)) { now = { at: t, parts: [], size: 0, key: !made.video || (picture && x.key) }; clusters.push(now); }
      const rel = t - now.at, h = [0xa3, ...size(x.data.length + 4), 0x80 | renum.get(x.track), rel >> 8, rel & 255, x.key ? 0x80 : 0];
      now.parts.push(Uint8Array.from(h), x.data); now.size += h.length + x.data.length;
    }
    for (const c of clusters) { const time = el(0xe7, uint(c.at)); c.front = Uint8Array.from([0x1f, 0x43, 0xb6, 0x75, ...size(time.length + c.size), ...time]); c.whole = c.front.length + c.size; }
    // The list of places to jump to goes in front of the pictures, so its own length has to settle first.
    const lead = front.reduce((s, x) => s + x.length, 0);
    const list = (after) => { let at = after; return el(0x1c53bb6b, ...clusters.map((c) => { const p = c.key ? el(0xbb, el(0xb3, uint(c.at)), el(0xb7, el(0xf7, [1]), el(0xf1, [0, 0, 0, 0].concat(uint(at)).slice(-4)))) : []; at += c.whole; return p; })); };
    const cues = list(lead + list(0).length);
    const total = lead + cues.length + clusters.reduce((s, c) => s + c.whole, 0);
    const begin = Uint8Array.from([...el(0x1a45dfa3, el(0x4286, [1]), el(0x42f7, [1]), el(0x42f2, [4]), el(0x42f3, [8]), el(0x4282, ascii('webm')), el(0x4287, [4]), el(0x4285, [2])), 0x18, 0x53, 0x80, 0x67, ...size(total), ...[].concat(...front), ...cues]);
    const out = new Uint8Array(begin.length + total - lead - cues.length); let at = 0;
    const put = (x) => { out.set(x, at); at += x.length; };
    put(begin); for (const c of clusters) { put(c.front); c.parts.forEach(put); }
    return { bytes: out, seconds, start: start / 1000 };
  }

  /** A fresh file holding only what lies between two moments, in seconds. */
  function cut(bytes, from, to) {
    const made = read(bytes);
    const done = write(made, Math.max(0, (from || 0) * 1000), to == null ? Infinity : to * 1000);
    return { ...done, video: !!made.video, sound: !!made.sound, width: made.video ? made.video.w : 0, height: made.video ? made.video.h : 0 };
  }
  const api = { cut, read };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.WebM = api;
})(typeof globalThis === 'object' ? globalThis : this);
