// The sheet itself: paint, the line under her finger, and the printed outline on top.
import { SIZE, Stroke, brushOf, rgb } from './brushes.js';
import { drawStamp, drawShape } from './stamps.js';
const sheet = (o) => { const c = document.createElement('canvas'); c.width = c.height = SIZE; return [c, c.getContext('2d', o)]; };
const [spare, spareX] = sheet();
const load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
export const weight = (op) => (op.b === 'fill' ? 4 : 1 + ((op.m || 1) > 4 ? 1 : 0));

export class Board {
  constructor(pages) { this.pages = pages; [this.paint, this.x] = sheet(); [this.live, this.lx] = sheet(); [this.lines, this.nx] = sheet(); [this.under, this.ux] = sheet(); this.ops = []; this.undone = []; this.before = []; this.from = 0; this.n = 0; this.walls = null; }
  async open({ page, lineArt, base, from, ops }) {
    const p = page && this.pages.find((q) => q.id === page), img = base ? await load(base) : null, art = p ? await load('data:image/svg+xml,' + encodeURIComponent(p.svg)) : (lineArt ? await load(lineArt) : null); this.page = page; this.lineArt = lineArt || null; this.ops = [...ops]; this.from = from; this.undone = []; this.before = []; this.walls = null;
    for (const c of [this.x, this.lx, this.nx, this.ux]) c.clearRect(0, 0, SIZE, SIZE);
    if (art) this.outline(art);
    if (img) this.ux.drawImage(img, 0, 0, SIZE, SIZE); this.redraw();
  }
  // The drawing's dark lines on their own, and the walls that keep paint inside them.
  outline(art) { const [c, g] = sheet({ willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, SIZE, SIZE); g.drawImage(art, 0, 0, SIZE, SIZE); const d = g.getImageData(0, 0, SIZE, SIZE), ink = new Uint8Array(SIZE * SIZE); for (let i = 0; i < ink.length; i++) { ink[i] = 255 - d.data[i * 4]; d.data[i * 4] = 40; d.data[i * 4 + 1] = 26; d.data[i * 4 + 2] = 58; d.data[i * 4 + 3] = ink[i]; } g.putImageData(d, 0, 0); this.nx.drawImage(c, 0, 0); this.walls = window.KidFill.wallsFromInk(ink, SIZE, SIZE); }
  redraw() { this.x.clearRect(0, 0, SIZE, SIZE); this.x.drawImage(this.under, 0, 0); for (const op of this.ops) this.draw(op); }
  draw(op, x = this.x) {
    if (op.b === 'clear') x.clearRect(0, 0, SIZE, SIZE); else if (op.b === 'fill') { const f = this.flood(op); if (f) this.pour(f, x); } else if (op.b === 'stamp') drawStamp(x, op); else if (op.b === 'shape') drawShape(x, op);
    else { const s = new Stroke(op), b = s.brush, own = b.alpha || b.whole, to = own ? spareX : x; if (own) spareX.clearRect(0, 0, SIZE, SIZE); for (let i = 0; i < op.p.length; i += 2) s.add(to, op.p[i], op.p[i + 1]); s.end(to); if (own) { x.globalAlpha = b.alpha || 1; x.drawImage(spare, 0, 0); x.globalAlpha = 1; } }
  }
  // Works out where a bucket of paint would run to. Returns the wet paint on its own sheet.
  flood(op) {
    const x = Math.max(0, Math.min(SIZE - 1, Math.round(op.p[0]))), y = Math.max(0, Math.min(SIZE - 1, Math.round(op.p[1]))), n = SIZE * SIZE; let walls = this.walls, gap = 0, empty;
    if (walls) empty = this.x.getImageData(x, y, 1, 1).data[3] < 40;
    else { const d = this.x.getImageData(0, 0, SIZE, SIZE).data, at = (y * SIZE + x) * 4, [r, g, b, a] = d.slice(at, at + 4); empty = a < 40; gap = empty ? 2 : 0; walls = new Uint8Array(n); for (let i = 0; i < n; i++) { const o = i * 4; walls[i] = empty ? d[o + 3] > 110 : d[o + 3] < 40 || Math.abs(d[o] - r) + Math.abs(d[o + 1] - g) + Math.abs(d[o + 2] - b) > 110; } }
    const paint = new Uint8ClampedArray(n * 4), box = window.KidFill.bucketFill(paint, null, SIZE, SIZE, x, y, rgb(op.c), { walls, gap }); if (!box) return null;
    const [c, g] = sheet(); g.putImageData(new ImageData(paint, SIZE, SIZE), 0, 0); return { c, box, x, y, empty };
  }
  // On bare paper it slides in under what she's drawn, so there is never a pale rim round a line.
  pour(f, x = this.x) { x.save(); if (f.empty) { x.globalCompositeOperation = 'destination-over'; const r = this.walls ? 2 : 1.5; for (const [dx, dy] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) x.drawImage(f.c, dx, dy); } else { const r = this.walls ? 2 : 0.7; for (const [dx, dy] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) x.drawImage(f.c, dx, dy); } x.restore(); }
  // Remembers how the sheet looked for a quick undo. Six is plenty; further back is drawn again.
  note() { const c = this.before.length >= 6 ? this.before.shift() : sheet()[0], g = c.getContext('2d'); g.clearRect(0, 0, SIZE, SIZE); g.drawImage(this.paint, 0, 0); this.before.push(c); }
  push(op) { this.ops.push(op); this.undone = []; }
  undo() { if (!this.ops.length || this.ops.length <= (this.busy || 0)) return false; this.undone.push(this.ops.pop()); const b = this.before.pop(); if (b) { this.x.clearRect(0, 0, SIZE, SIZE); this.x.drawImage(b, 0, 0); } else this.redraw(); return true; }
  redo() { const op = this.undone.pop(); if (!op) return false; this.note(); this.ops.push(op); this.draw(op); return true; }
  // Presses the oldest things flat, so a long session stays small and opens fast. done(n, picture) once it's ready to keep.
  async press(done) {
    if (this.busy || this.ops.reduce((n, o) => n + weight(o), 0) <= 44) return; let left = this.ops.reduce((n, o) => n + weight(o), 0), k = 0; while (left > 20 && k < this.ops.length - 6) left -= weight(this.ops[k++]);
    this.busy = k; const keep = this.x, top = this.paint; [this.paint, this.x] = sheet(); this.x.drawImage(this.under, 0, 0); for (const op of this.ops.slice(0, k)) this.draw(op); const flat = this.paint; this.paint = top; this.x = keep;
    let img = null; for (const q of [0.86, 0.6]) { const blob = await new Promise((ok) => flat.toBlob(ok, 'image/webp', q)); img = blob && (await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => ok(null); r.readAsDataURL(blob); })); if (!img || img.length < 160000) break; }
    this.busy = 0; if (!img || !done(this.from + k, img)) return; this.under = flat; this.ux = flat.getContext('2d'); this.ops.splice(0, k); this.from += k; done(null);
  }
  // Everything together, on white.
  flat(size = 400, type = 'image/jpeg', q = 0.82) { const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.fillStyle = '#fffdf8'; g.fillRect(0, 0, size, size); for (const s of [this.paint, this.lines]) g.drawImage(s, 0, 0, size, size); return c.toDataURL(type, q); }
}
