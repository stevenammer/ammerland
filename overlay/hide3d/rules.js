// The game's rules, with no drawing in them, so they can be tested on their own.

const labs = new Map();
// sRGB hex to CIE Lab, so "looks alike" matches what eyes see.
export function lab(hex) {
  let v = labs.get(hex);
  if (v) return v;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92));
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.9505), y = f(r * 0.2126 + g * 0.7152 + b * 0.0722), z = f((r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.089);
  v = [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  labs.set(hex, v);
  return v;
}

// 1 when two colors read as the same, 0 when clearly different.
export function alike(a, b) {
  const p = lab(a), q = lab(b);
  return Math.max(0, Math.min(1, 1 - (Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) - 7) / 48));
}

export const BEST_POSE = { wall: ['stretch', 'star'], floor: ['squish', 'star'], top: ['ball', 'squish'] };
// Chameleon poses that hug a spot just as well: up a wall or a post, along a shelf or a rug.
const ALSO_FITS = { wall: ['climb', 'hang'], floor: ['long'], top: ['long'] };
export const fits = (kind, pose) => BEST_POSE[kind].includes(pose) || ALSO_FITS[kind].includes(pose);
// What Dab is sitting against: a wall, the floor, or the top of something.
export const kindOf = (normalY, height) => (normalY < 0.6 ? 'wall' : height < 0.15 ? 'floor' : 'top');

// How well the one-tap base coat matches one paint behind.
function coat(me, look) {
  const straight = alike(me.c1, look.c1) * 0.7 + alike(me.c2, look.c2) * 0.3;
  const swapped = (alike(me.c1, look.c2) * 0.5 + alike(me.c2, look.c1) * 0.5) * 0.85;
  return { color: Math.max(straight, swapped), pattern: me.pat === look.pat ? 1 : me.pat === 'plain' || look.pat === 'plain' ? 0.25 : 0.1 };
}
// looks: [{ n: samples, look: {c1,c2,pat} }] behind Dab. covered: samples with something in front.
// painted: samples she brushed by hand: how much paint (a), its color (c), the color right behind (t),
// and, on a pattern, the pattern itself (print). A pattern that matches the wall counts like a matching base coat.
function parts(me, { looks, covered, total, painted = [] }) {
  const all = total || 1;
  let color = covered, pattern = covered;
  for (const { n, look } of looks) {
    const base = coat(me, look);
    color += n * base.color;
    pattern += n * base.pattern;
  }
  // Hand paint replaces the base coat where it is. Copying what is right behind counts most.
  for (const { a, c: brushed, t, look, print } of painted) {
    const c = brushed || me.c1, base = coat(me, look), made = print && coat({ ...print, c1: print.c1 || me.c1 }, look);
    const exact = Math.max(alike(c, t), made ? made.pattern * made.color : 0);
    const near = Math.max(alike(c, t), alike(c, look.c1) * 0.7 + alike(c, look.c2) * 0.3, made ? made.color : 0);
    color += a * (near - base.color);
    pattern += a * (exact - base.pattern);
  }
  return { color: color / all, pattern: pattern / all };
}
export function blendScore(me, info, posed) {
  const { color, pattern } = parts(me, info);
  // Wrong colors can't be rescued by a good pattern or pose.
  return Math.round(Math.min(1, color * 0.66 + (pattern * 0.24 + (posed ? 0.1 : 0.03)) * Math.min(1, color * 1.5)) * 100);
}

// The one thing most worth changing, or null when nothing stands out.
export function blendHint(me, info, posed) {
  const { color, pattern } = parts(me, info);
  return color < 0.75 ? 'color' : pattern < 0.75 ? 'pattern' : posed ? null : 'pose';
}

// Twelve rounds: each room once, then each room again, a little harder. Win lines adapted from M88.
export const ROUNDS = [
  ['Pantry Star', 'You did it! Hoot didn’t spot you at all.'],
  ['Paint Splat Badge', 'You blended right in!'],
  ['Parade Ribbon', 'Brilliant hiding! Hoot marched right past.'],
  ['Golden Ticket', 'You vanished, and Hoot didn’t stand a chance!'],
  ['Popcorn Crown', 'Not a peep! Hoot watched the whole movie beside you.'],
  ['Lava Gem', 'Warm work! Hoot searched and searched.'],
  ['Cookie Jar Medal', 'Cozy and clever! Hoot peeked and missed you.'],
  ['Master Painter', 'You looked just like a painting!'],
  ['Market Lantern', 'You lit up the market and still didn’t get caught!'],
  ['Snowglobe Express', 'All aboard! Hoot never saw you.'],
  ['Silver Screen', 'Encore! Hoot didn’t suspect a thing!'],
  ['Grand Champion', 'You beat the final round! Not even a flicker!'],
].map(([prize, win]) => ({ prize, win }));
// The two extra rooms have prizes of their own and no round number.
export const BONUS = {
  fort: { prize: 'Pillow Trophy', win: 'So cozy, so sneaky! Snooze dozed off looking for you.' },
  cove: { prize: 'Pearl of the Deep', win: 'Splash! Eight arms and he still couldn’t find you.' },
};
export const roundNo = (room, tier) => room + 1 + (tier ? 6 : 0);

// First person seeking: how near the closest hidden Dab is, in steps she can feel.
export const warmth = (distance) => (distance < 1.7 ? 3 : distance < 3 ? 2 : distance < 4.6 ? 1 : 0);
export const FRIEND_TIME = 60;

export function seekStars(found, total, spare, time) {
  if (found >= total) return spare > time * 0.5 ? 3 : 2;
  return found >= total / 2 ? 1 : 0;
}

export const seekCount = (level, played) => [3, 3, 4, 4, 5, 5][level] + (played ? 1 : 0);
// How different a hidden Dab's paint is from its spot: easier levels differ more.
export const seekOffset = (level, played) => [0.095, 0.085, 0.075, 0.065, 0.055, 0.045][level] * (played ? 0.85 : 1);

export const QUESTS = [
  { key: 'cape', name: 'Chameleon Cape', goal: 'Hardly be seen at all' },
  { key: 'ghost', name: 'Polka Dot Ghost', goal: 'Win wearing a pattern' },
  { key: 'pocket', name: 'Pocket Portal', goal: 'Win as Flat or Ball' },
  { key: 'trail', name: 'Trickster Trail', goal: 'Creep twice in the hunt, then win' },
];
export const questFor = (date) => QUESTS[Math.floor((date.getTime() - date.getTimezoneOffset() * 60000) / 86400000) % QUESTS.length];

// Sticker keys a finished hiding round earns.
export function hideStickers({ found, score, stars, pat, pose, kind, room, moves }) {
  const won = !found;
  return [
    ['first', true],
    ['vanish', won],
    ['three', stars === 3],
    ['color', score >= 95],
    ['stripe', stars === 3 && pat === 'stripes'],
    ['dot', stars === 3 && pat === 'dots'],
    ['nose', won && kind === 'floor'],
    ['moon', won && room === 'theater'],
    ['cape', score >= 90],
    ['ghost', won && pat !== 'plain'],
    ['pocket', won && (pose === 'squish' || pose === 'ball')],
    ['trail', won && moves >= 2],
  ].filter((s) => s[1]).map((s) => s[0]);
}
export function seekStickers(found, total, stars) {
  return ['first', ...(found >= total ? ['eagle'] : []), ...(stars === 3 ? ['quick'] : [])];
}
// Across-all-levels stickers. best: highest stars per level.
export function medalStickers(best) {
  return [...(best.every((n) => n >= 1) ? ['legend'] : []), ...(best.every((n) => n >= 3) ? ['hall'] : [])];
}

// Saved data can be damaged or from another version: keep only what makes sense.
export function cleanSave(raw) {
  let data = null;
  try { data = JSON.parse(raw); } catch { /* damaged */ }
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const numbers = (v, max) => Object.fromEntries(Object.entries(obj(v))
    .filter(([, n]) => Number.isInteger(n) && n >= 0).map(([k, n]) => [k, Math.min(n, max)]));
  const d = obj(data);
  return {
    hide: numbers(d.hide, 3),
    two: numbers(d.two, 3),
    won: numbers(d.won, 1),
    seek: numbers(d.seek, 3),
    seekPlays: numbers(d.seekPlays, 999),
    taught: d.taught === true,
    stickers: Array.isArray(d.stickers) ? [...new Set(d.stickers.filter((k) => typeof k === 'string'))] : [],
  };
}

// Tapping everywhere at once should not win: three misses within 2 seconds means a short rest.
export function missRest(times, now) {
  const recent = [...times.filter((t) => now - t < 2), now];
  return recent.length >= 3 ? { recent: [], rest: 1.5 } : { recent, rest: 0 };
}
