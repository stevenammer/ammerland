// What's remembered. Points, stickers, wins, quests and badges live where they always have (RECORD) and only go up.
// The yard keeps its own small save next to it (PLAY).
export const RECORD = 'kid.nova.v1', PLAY = 'kid.nova.play.v1';
export const STICKERS = ['⭐', '🐾', '🦴', '🌟', '💛', '🏅', '🐶'];
const parse = (text) => { try { const v = JSON.parse(text || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (e) { return {}; } };
const list = (v) => (Array.isArray(v) ? v : []), bag = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const count = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);

export function readRecord(text) {
  const s = parse(text);
  s.wins = bag(s.wins); s.stickers = list(s.stickers); s.week = bag(s.week); s.credited = bag(s.credited); s.days = list(s.days).filter((d) => typeof d === 'string'); s.badges = list(s.badges);
  if (typeof s.points !== 'number' || !Number.isFinite(s.points)) s.points = s.stickers.length;
  s.race = { runs: 0, best: 0, ...bag(s.race) };
  s.prefs = bag(s.prefs); if (s.prefs.fx == null) s.prefs.fx = 1; if (s.prefs.sound == null) s.prefs.sound = 1;
  if (typeof s.certName !== 'string') s.certName = '';
  return s;
}
export const FULL = 5; // hearts a trick needs before Nova knows it by heart
export function readPlay(text, { coats, ears, collars, hats, tricks }) {
  const s = parse(text), pick = (v, all, d) => (all.includes(v) ? v : d), known = {};
  for (const id of tricks) known[id] = Math.min(FULL, count(bag(s.tricks)[id]));
  return { ...s, v: 1, coat: pick(s.coat, coats, coats[0]), ears: pick(s.ears, ears, ears[0]), collar: pick(s.collar, collars, collars[0]), hat: pick(s.hat, hats, 'none'), toy: typeof s.toy === 'string' ? s.toy : 'ball', tricks: known, hearts: count(s.hearts), fetches: count(s.fetches), meals: count(s.meals), boops: count(s.boops) };
}

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayNum = (k) => { const p = k.split('-'); return Math.round(new Date(+p[0], +p[1] - 1, +p[2], 12).getTime() / 86400000); };
export function weekKey(now = new Date()) { const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }
// Days in a row up to today, or yesterday so a morning isn't blank. A gap just shows nothing.
export function streak(days, now = new Date()) { const set = new Set(days.map(dayNum)); let n = dayNum(dayKey(now)), c = 0; if (!set.has(n)) n--; while (set.has(n)) { c++; n--; } return c; }
export const rankOf = (points, ranks) => ranks.reduce((r, x, i) => (points >= x.min ? i : r), 0);
export function questFor(now, pool) {
  const today = dayKey(now), p = today.split('-'), n = pool.length, st = (+p[0] * 372 + +p[1] * 31 + +p[2]) % n, stride = n % 3 ? 3 : 1;
  return { date: today, ids: [0, 1, 2].map((k) => pool[(st + k * stride) % n].id), done: [], bonus: 0 };
}

// The keeper: every change is written before the tap that made it is over.
export class Record {
  constructor(D, storage, now = () => new Date()) {
    this.D = D; this.storage = storage; this.now = now; this.told = () => {};
    let text = null; try { text = storage.getItem(RECORD); } catch (e) { /* starts fresh */ }
    this.s = readRecord(text);
    this.roll();
    this.rank = this.rankIndex();
  }
  save() { try { this.storage.setItem(RECORD, JSON.stringify(this.s)); return true; } catch (e) { return false; } }
  // A new day's quest and a new week's checklist, also when the page has been open past midnight.
  roll() {
    const now = this.now(), today = dayKey(now), wk = weekKey(now), q = this.s.quest, pool = this.D.QUEST_POOL;
    let fresh = false;
    if (!q || q.date !== today || !Array.isArray(q.ids) || !q.ids.every((id) => pool.some((x) => x.id === id))) { this.s.quest = questFor(now, pool); fresh = true; }
    this.s.quest.done = list(this.s.quest.done);
    if (this.s.week.key !== wk) { this.s.week = { key: wk, done: {} }; fresh = true; }
    this.s.week.done = bag(this.s.week.done);
    if (fresh) this.save();
  }
  rankIndex() { return rankOf(this.s.points, this.D.RANKS); }
  add(points) {
    this.s.points += points;
    this.save();
    const r = this.rankIndex();
    if (r > this.rank) { this.rank = r; this.told('rank', this.D.RANKS[r]); }
  }
  sticker() { const got = STICKERS[this.s.stickers.length % STICKERS.length]; this.s.stickers.push(got); return got; }
  day() {
    const t = dayKey(this.now()); if (!this.s.days.includes(t)) this.s.days.push(t);
    const run = streak(this.s.days, this.now());
    for (const b of this.D.BADGES) if (run >= b.days && !this.s.badges.includes(b.days)) { this.s.badges.push(b.days); this.told('badge', b); }
  }
  win(id) { this.s.wins[id] = (this.s.wins[id] || 0) + 1; const got = this.sticker(); this.day(); this.add(1); return got; }
  practice() { this.day(); this.add(1); }
  learned() { const got = this.sticker(); this.day(); this.add(1); return got; }
  race(sec) { const r = this.s.race; r.runs++; if (!r.best || sec < r.best) r.best = sec; this.sticker(); this.s.wins.race = (this.s.wins.race || 0) + 1; this.day(); this.add(2); }
  // Returns null if it was done already, or whether that finished all three.
  quest(id) {
    const q = this.s.quest; if (q.done.includes(id) || !q.ids.includes(id)) return null;
    q.done.push(id); this.day(); const all = q.done.length >= 3 && !q.bonus; if (all) q.bonus = 1; this.add(all ? 3 : 1); return { all };
  }
  check(id, day) {
    const w = this.s.week, row = (w.done[id] = w.done[id] || [0, 0, 0, 0, 0, 0, 0]); row[day] = row[day] ? 0 : 1;
    const key = `${w.key}|${id}|${day}`;
    if (row[day] && !this.s.credited[key]) { this.s.credited[key] = 1; if (day === (this.now().getDay() + 6) % 7) this.day(); this.add(1); } else this.save();
    return !!row[day];
  }
}
