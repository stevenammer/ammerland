// Where her art is kept. Each drawing is the list of things she did; older ones are pressed flat into a picture underneath.
//   coloring.gallery.v1     { v, current, imported, items: [{ id, page, at, paid }] }   newest first is by `at`
//   coloring.work.<id>.v1   { v, page, lineArt, from, ops }  lineArt is generated locally, never the photo
//   coloring.base.<id>.v1   { n, img }                  things 0..n-1, already painted (see-through picture)
//   coloring.pic.<id>.v1    data:image/jpeg;base64,...  the finished look, 400 by 400
//   coloring.poster.v1      { v, id, at, w, h, img, pinned }   what hangs on her bedroom wall
//   coloring.live.v1        { id, n, op }               the line under her finger right now
import { SIZE, brushOf } from './brushes.js';
import { stampOf, SHAPES } from './stamps.js';
export const GALLERY = 'coloring.gallery.v1', POSTER = 'coloring.poster.v1', LIVE = 'coloring.live.v1', OLD_FREE = 'coloring.free.v1', OLD_PAGES = 'coloring.pages.v1', MOST = 24;
export const key = (what, id) => `coloring.${what}.${id}.v1`;
export const OLD_COLORS = ['#ff4d4d', '#ff8a1f', '#ffd21f', '#8ee53f', '#19a05a', '#31d0ff', '#3d5bff', '#a24dff', '#ff5fa8', '#ffb3c7', '#8d5a3b', '#f2c9a0', '#9aa5b8', '#2b2b2b', '#7ef0d0', '#ffffff'];
const plain = (v) => v && typeof v === 'object' && !Array.isArray(v), parse = (t) => { try { return JSON.parse(t); } catch (e) { return null; } };
const shapes = new Set(SHAPES.map((s) => s[0])), num = Number.isFinite, HEX = /^#[0-9a-f]{6}$/i, one = (v, f) => Math.round(v * f * 10) / 10;
export const goodOp = (o) => plain(o) && (o.b === 'clear' || (Array.isArray(o.p) && o.p.length >= 2 && o.p.length % 2 === 0 && o.p.every(num) && HEX.test(o.c) && (o.b === 'fill' || (num(o.w) && o.w > 0 && (o.m === undefined || (num(o.m) && o.m >= 1 && o.m <= 12)) && (brushOf.has(o.b) || (o.b === 'stamp' && stampOf.has(o.k)) || (o.b === 'shape' && shapes.has(o.k) && num(o.r) && o.r > 0))))));
// The old drawing pad was 720 across and drew in black; the old coloring pages were 600 across.
export function fromFree(list) { const f = SIZE / 720; return (Array.isArray(list) ? list : []).map((s) => { if (!plain(s)) return null; const m = num(s.sym) && s.sym > 1 ? s.sym : 1, w = one(num(s.lw) ? s.lw : 3, f); if (s.shape === 'line') return { b: 'pen', c: '#000000', w, m, p: (Array.isArray(s.pts) ? s.pts : []).filter((q) => q && num(q.x) && num(q.y)).flatMap((q) => [one(q.x, f), one(q.y, f)]) }; return { b: 'shape', k: s.shape, c: '#000000', w, m, r: one(s.r, f), p: [one(s.x, f), one(s.y, f)] }; }).filter(goodOp); }
export const fromTaps = (taps) => (Array.isArray(taps) ? taps : []).filter((t) => Array.isArray(t) && t.length === 3 && t.every(num)).map((t) => ({ b: 'fill', c: OLD_COLORS[t[2]] || OLD_COLORS[0], p: [Math.round(t[0] * 1.5), Math.round(t[1] * 1.5)] }));

export class Store {
  constructor(storage, now = () => Date.now()) {
    this.storage = storage; this.now = now; const g = parse(this.get(GALLERY)); this.g = plain(g) ? g : { v: 1 }; if (!Array.isArray(this.g.items)) this.g.items = [];
    this.g.items = this.g.items.filter((i) => plain(i) && typeof i.id === 'string'); if (!this.g.imported) this.bring();
  }
  get(k) { try { return this.storage.getItem(k); } catch (e) { return null; } }
  // False when it didn't fit; the save warning tells her.
  put(k, v) { try { this.storage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); return true; } catch (e) { return false; } }
  // Drawings from before the studio come along. The old saves are left exactly as they are.
  bring() {
    const at = this.now(), free = fromFree(parse(this.get(OLD_FREE))), pages = parse(this.get(OLD_PAGES)); let ok = true;
    const add = (id, page, ops, n) => { if (!ops.length || this.g.items.some((i) => i.id === id)) return; if (this.put(key('work', id), { v: 1, page, from: 0, ops })) this.g.items.push({ id, page, at: at - 1000 * (n + 1) }); else ok = false; };
    add('old-free', null, free, 0); if (plain(pages)) Object.keys(pages).forEach((p, i) => add(`old-${p}`, p, fromTaps(pages[p]), i + 1)); if (ok) this.g.imported = 1; if (this.g.items.length) this.save();
  }
  save() { return this.put(GALLERY, this.g); }
  list() { return [...this.g.items].sort((a, b) => b.at - a.at); }
  item(id) { return this.g.items.find((i) => i.id === id); }
  full() { return this.g.items.length >= MOST; }
  make(page = null) { let id = this.now().toString(36); while (this.item(id)) id += 'x'; this.g.items.push({ id, page, at: this.now() }); this.g.current = id; this.save(); return id; }
  remove(id) { this.g.items = this.g.items.filter((i) => i.id !== id); if (this.g.current === id) delete this.g.current; this.save(); for (const k of ['work', 'base', 'pic']) try { this.storage.removeItem(key(k, id)); } catch (e) { /* tidied next time */ } }
  load(id) {
    const w = parse(this.get(key('work', id))) || {}, b = parse(this.get(key('base', id))), from = num(w.from) ? w.from : 0; let ops = Array.isArray(w.ops) ? w.ops : [], at = from, base = null;
    if (plain(b) && num(b.n) && typeof b.img === 'string' && b.img.startsWith('data:image/')) { base = b.img; if (b.n > from) { ops = ops.slice(b.n - from); at = b.n; } }
    // The line she was in the middle of when it closed.
    const page = w.page ?? this.item(id)?.page ?? null, lineArt = typeof w.lineArt === 'string' && w.lineArt.startsWith('data:image/') ? w.lineArt : null;
    const l = parse(this.get(LIVE)); if (plain(l) && l.id === id && l.n === at + ops.length && goodOp(l.op)) { ops = [...ops, l.op]; this.work(id, page, at, ops, lineArt); }
    return { page, lineArt, base, from: at, ops: ops.filter(goodOp) };
  }
  work(id, page, from, ops, lineArt = undefined) { const old = parse(this.get(key('work', id))); const art = lineArt === undefined && plain(old) ? old.lineArt : lineArt; return this.put(key('work', id), { v: 1, page, ...(typeof art === 'string' && art.startsWith('data:image/') ? { lineArt: art } : {}), from, ops }); }
  // Write the generated outline before listing it. If space runs out, the old gallery is untouched.
  makePhoto(lineArt) {
    if (this.full() || typeof lineArt !== 'string' || !lineArt.startsWith('data:image/')) return null;
    let id = this.now().toString(36); while (this.item(id)) id += 'x';
    if (!this.work(id, null, 0, [], lineArt)) return null;
    const next = { ...this.g, items: [...this.g.items, { id, page: null, at: this.now() }], current: id };
    if (!this.put(GALLERY, next)) { try { this.storage.removeItem(key('work', id)); } catch (e) { /* harmless orphan, never a changed gallery */ } return null; }
    this.g = next; return id;
  }
  base(id, n, img) { return this.put(key('base', id), { n, img }); }
  live(id, n, op) { return this.put(LIVE, op ? { id, n, op } : {}); }
  touch(id) { const i = this.item(id); if (i) { i.at = this.now(); this.g.current = id; this.save(); } }
  pic(id) { const p = this.get(key('pic', id)); return p && p.startsWith('data:image/') ? p : null; }
  // Keeps the finished look, and puts it on her wall unless she chose another one to hang there.
  picture(id, img, hang = true) { this.put(key('pic', id), img); const p = this.poster(); if (hang && (!p || !p.pinned || p.id === id)) this.hang(id, img, p?.id === id && p.pinned); }
  poster() { const p = parse(this.get(POSTER)); return plain(p) && typeof p.img === 'string' ? p : null; }
  hang(id, img, pinned = true) { return this.put(POSTER, { v: 1, id, at: this.now(), w: 400, h: 400, img, ...(pinned ? { pinned: 1 } : {}) }); }
}
