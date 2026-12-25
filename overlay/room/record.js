// What's remembered about her room: the real jobs she did (RECORD, the same save as always), how the pretend room was left (PLAY),
// and where her furniture stands (DECOR, the same save as always with a few extras on the end).
export const RECORD = 'kid.room.v1', PLAY = 'kid.room.play.v1', DECOR = 'room.decor.v1', SECONDS = 300, MOST = 24;
export const JOBS = [
  { id: 'clothes', name: 'Clothes', words: 'Dirty clothes go in the hamper', into: 'hamper' }, { id: 'trash', name: 'Trash', words: 'Trash goes in the trash can', into: 'bin' },
  { id: 'books', name: 'Books', words: 'Books and papers go back on the shelf', into: 'shelf' }, { id: 'bed', name: 'Bed', words: 'Pull up the covers and fluff the pillow', into: 'bed' },
  { id: 'floor', name: 'Floor', words: 'Pick up the last things so you can see the floor', into: 'toybox' },
];
export const STICKERS = '⭐ 🌟 🦄 🌈 🐶 🐱 🦋 🌸 🍓 🍕 🚀 🎨 🏆 💖 🧁 🐬 🦈 💫 🍀 🥦'.split(' ');
const parse = (t) => { try { const v = JSON.parse(t || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (e) { return {}; } };
const num = (v) => (Number.isFinite(v) ? v : 0), plain = (v) => v && typeof v === 'object' && !Array.isArray(v);
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export class Record {
  constructor(storage, now = () => new Date()) {
    this.storage = storage; this.now = now; const get = (k) => { try { return storage.getItem(k); } catch (e) { return null; } };
    const s = (this.s = parse(get(RECORD))); if (!plain(s.days)) s.days = {}; if (!Array.isArray(s.stickers)) s.stickers = []; s.streak = num(s.streak); s.lastDone = typeof s.lastDone === 'string' ? s.lastDone : '';
    const p = parse(get(PLAY)); this.play = { day: p.day, away: Array.isArray(p.away) ? p.away.filter((x) => typeof x === 'string') : [], left: Number.isInteger(p.left) && p.left > 0 && p.left <= SECONDS ? p.left : SECONDS }; this.roll();
  }
  // A new day, a fresh pile. The clock starts full too.
  roll() { const k = dayKey(this.now()); if (this.play.day === k) return false; this.play = { day: k, away: [], left: SECONDS }; return true; }
  put(key, v) { try { this.storage.setItem(key, JSON.stringify(v)); } catch (e) { /* the save warning tells her */ } }
  save() { this.put(RECORD, this.s); } keep() { this.put(PLAY, this.play); }
  today(make = false) { const k = dayKey(this.now()), d = this.s.days[k]; if (plain(d) && Array.isArray(d.steps)) return d; const fresh = { steps: [], done: false, seconds: 0 }; if (make) this.s.days[k] = fresh; return fresh; }
  // Ticks a real job on or off. All five earn a sticker, once a day.
  tick(id) {
    const d = this.today(true), i = d.steps.indexOf(id); let sticker = null, all = false;
    if (i >= 0) { d.steps.splice(i, 1); d.done = false; } else {
      d.steps.push(id); all = JOBS.every((j) => d.steps.includes(j.id));
      if (all) { d.done = true; const k = dayKey(this.now()); if (this.s.lastDone !== k) { const y = this.now(); y.setDate(y.getDate() - 1); this.s.streak = this.s.lastDone === dayKey(y) ? this.s.streak + 1 : 1; this.s.lastDone = k; sticker = STICKERS[this.s.stickers.length % STICKERS.length]; this.s.stickers.push({ icon: sticker, day: k }); } }
    }
    this.save(); return { on: i < 0, all, sticker };
  }
  // One second of the five minutes. Says when they're up.
  second() { const d = this.today(true); d.seconds = num(d.seconds) + 1; this.play.left--; const up = this.play.left <= 0; if (up) this.play.left = SECONDS; if (up || this.play.left % 5 === 0) { this.save(); this.keep(); } return up; }
  total() { return Object.values(this.s.days).filter((d) => d?.done).length; }
  week() { return Array.from({ length: 7 }, (_, i) => { const d = this.now(); d.setDate(d.getDate() - i); const r = this.s.days[dayKey(d)]; return { date: d, steps: Array.isArray(r?.steps) ? r.steps : [], done: !!r?.done, seconds: num(r?.seconds) }; }); }
}

// Her furniture: [what, across %, down %, turn, colour]. The first three are what older rooms saved.
export const START = [['rug', 53, 58], ['curtain', 50, 40], ['nightstand', 38, 11], ['lamp', 38, 11], ['picture-frame', 21, 33], ['teddy', 15, 40], ['plant', 95, 11]];
export function readDecor(text, known) {
  if (text === null || text === undefined) return { items: START.map((i) => [...i]), wall: 0, floor: 0 };
  const v = parse(text), idx = (n) => (Number.isInteger(n) && n >= 0 && n < 40 ? n : 0);
  return { ...v, items: (Array.isArray(v.items) ? v.items : []).filter((i) => Array.isArray(i) && known.has(i[0]) && Number.isFinite(i[1]) && Number.isFinite(i[2])).slice(0, 60), wall: idx(v.wall), floor: idx(v.floor) };
}
export const inside = (n) => Math.min(95, Math.max(5, Math.round(n * 10) / 10));

// ---------- where things fit ----------
export const ROOM = { w: 5.2, d: 4.2, h: 3 };
export const spot = (item, kind) => (kind === 'wall' ? { x: (item[1] / 100 - 0.5) * ROOM.w, y: ROOM.h * (1 - item[2] / 100) } : { x: (item[1] / 100 - 0.5) * ROOM.w, z: (item[2] / 100 - 0.5) * ROOM.d });
export const unspot = (x, v, kind) => [inside((x / ROOM.w + 0.5) * 100), inside(kind === 'wall' ? (1 - v / ROOM.h) * 100 : (v / ROOM.d + 0.5) * 100)];
// Half sizes on the floor after a turn (eighths of a circle).
export function foot(w, d, turn = 0) { const a = (turn * Math.PI) / 4, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)); return [(w * c + d * s) / 2, (w * s + d * c) / 2]; }
const hits = (a, b, gap) => Math.abs(a.x - b.x) < a.w + b.w - gap && Math.abs(a.z - b.z) < a.d + b.d - gap;
export const within = (b) => ({ ...b, x: Math.max(-ROOM.w / 2 + b.w, Math.min(ROOM.w / 2 - b.w, b.x)), z: Math.max(-ROOM.d / 2 + b.d, Math.min(ROOM.d / 2 - b.d, b.z)) });
// The nearest place where a thing doesn't stand inside another one. If the room is packed, it stays where she put it.
export function settle(box, others, reach = 1.6, gap = 0.06) {
  const start = within(box); if (!others.some((o) => hits(start, o, gap))) return start;
  for (let r = 0.12; r <= reach; r += 0.12) { let best = null, far = 9; for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12, b = within({ ...box, x: start.x + Math.cos(a) * r, z: start.z + Math.sin(a) * r }), d = Math.hypot(b.x - start.x, b.z - start.z); if (d < far && !others.some((o) => hits(b, o, gap))) { best = b; far = d; } } if (best) return best; }
  return start;
}
