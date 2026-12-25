// Slime saves. The shelf keeps the same list the older slime maker wrote, with a little more on each new one.
export const STORE_KEY = 'kids_slime_maker_v1';
export const TRADE_KEY = 'fidgetTradeSave_v1';
export const SHELF_LIMIT = 60;

export const COLORS = [
  ['pink', 'Pink', '#ff6fb0', '#c23e77'], ['red', 'Red', '#f04c56', '#9c2731'], ['orange', 'Orange', '#ff9a4d', '#c9650f'],
  ['yellow', 'Yellow', '#ffe14d', '#c9a400'], ['green', 'Green', '#45cf62', '#218039'], ['teal', 'Teal', '#2fd9d9', '#0e8a8a'],
  ['blue', 'Blue', '#4089ff', '#2056a6'], ['purple', 'Purple', '#a374ff', '#6a3fc4'], ['white', 'White', '#ffffff', '#a8afb9'],
  ['black', 'Black', '#3a3350', '#08070b'], ['brown', 'Brown', '#9c6345', '#5e3624'], ['clear', 'Clear', '#c4e8f0', '#8fbfc9'],
].map(([id, name, hex, dark]) => ({ id, name, hex, dark }));

export const darker = (hex) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.6).toString(16).padStart(2, '0')).join('');
export const isHex = (v) => /^#[0-9a-f]{6}$/i.test(v || '');
export function colorOf(id) {
  if (typeof id === 'string' && /^custom:#[0-9a-f]{6}$/i.test(id)) {
    const hex = id.slice(7).toLowerCase();
    return { id, name: 'Rainbow', hex, dark: darker(hex) };
  }
  return COLORS.find((c) => c.id === id) || COLORS[0];
}
export function textureWord(addins) {
  if (addins.includes('starch')) return 'fluffy';
  if (addins.includes('foam')) return 'crunchy';
  if (addins.includes('beads')) return 'beaded';
  return 'glossy';
}

// What a slime is made of. Jars from before kinds existed say it through what was mixed in.
export const KINDS = [['glossy', 'Stretchy'], ['butter', 'Butter'], ['cloud', 'Cloud'], ['jelly', 'Jelly'], ['crunchy', 'Crunchy'], ['mermaid', 'Mermaid']].map(([id, name]) => ({ id, name }));
export function kindOf(entry) {
  if (KINDS.some((k) => k.id === entry.kind)) return entry.kind;
  const addins = Array.isArray(entry.addins) ? entry.addins : [];
  return addins.includes('starch') ? 'cloud' : addins.includes('foam') ? 'crunchy' : entry.color === 'clear' ? 'jelly' : 'glossy';
}
// The two kinds that come from something you mix in keep that in the save, so the words on old and new jars agree.
export function addinsFor(kind, addins) {
  const rest = addins.filter((a) => a !== 'starch' && a !== 'foam');
  return kind === 'cloud' ? rest.concat('starch') : kind === 'crunchy' ? rest.concat('foam') : rest;
}

// Slimes with a name. Find one by using just these colours, that kind, and these extras.
export const RECIPES = [
  ['milk', 'Strawberry Milk', 'butter', ['pink', 'white'], []],
  ['lemon', 'Lemon Butter', 'butter', ['yellow', 'white'], ['flowers']],
  ['mint', 'Mint Cloud', 'cloud', ['teal', 'white'], []],
  ['cocoa', 'Cocoa Puff', 'cloud', ['brown', 'white'], ['sprinkles']],
  ['ocean', 'Ocean Jelly', 'jelly', ['blue', 'teal'], ['glitter']],
  ['frog', 'Frog Pond', 'jelly', ['green'], ['eyes']],
  ['berry', 'Berry Crunch', 'crunchy', ['purple', 'red'], []],
  ['candy', 'Candy Shop', 'crunchy', ['pink', 'yellow', 'blue'], ['hearts']],
  ['sunset', 'Sunset Swirl', 'glossy', ['orange', 'pink', 'yellow'], []],
  ['dragon', 'Dragon Fruit', 'glossy', ['pink', 'green'], ['gems']],
  ['galaxy', 'Midnight Galaxy', 'mermaid', ['black', 'purple', 'blue'], ['stars']],
  ['shell', 'Seashell Pearl', 'mermaid', ['white', 'pink', 'teal'], ['beads']],
].map(([id, name, kind, colors, extras]) => ({ id, name, kind, colors, extras }));
export function findRecipe({ kind, colors, extras }) {
  return RECIPES.find((r) => r.kind === kind && r.colors.length === colors.length && r.colors.every((c) => colors.includes(c)) && r.extras.every((x) => extras.includes(x))) || null;
}

const list = (raw) => { try { const v = JSON.parse(raw); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
const plain = (v) => v && typeof v === 'object' && !Array.isArray(v);

export function readShelf(raw) { return list(raw).filter(plain); }

// The little slime tab inside the squishy game kept its own shelf; those show here too.
export function fromTrade(raw) {
  let save = null;
  try { save = JSON.parse(raw); } catch (e) { return []; }
  if (!plain(save) || !Array.isArray(save.slimes)) return [];
  return save.slimes.filter(plain).map((s, i) => {
    const hex = isHex(s.color) ? s.color : '#ff5f9f';
    const mixins = Array.isArray(s.mixins) ? s.mixins : [];
    return { id: s.id || `trade-${i}`, color: `custom:${hex}`, hex, dark: darker(hex), addins: mixins.map((m) => (m === 'pearls' ? 'beads' : m)), label: 'Squishy slime', made_at: s.savedAt ? new Date(s.savedAt).toISOString() : '', from: 'trade' };
  });
}
export function removeFromTrade(raw, id) {
  let save = null;
  try { save = JSON.parse(raw); } catch (e) { return null; }
  if (!plain(save) || !Array.isArray(save.slimes)) return null;
  save.slimes = save.slimes.filter((s, i) => (s?.id || `trade-${i}`) !== id);
  return JSON.stringify(save);
}

export function makeEntry(slime, now = Date.now()) {
  const c = colorOf(slime.color);
  return {
    id: `slime_${now}`, color: slime.color, hex: c.hex, dark: c.dark, addins: slime.addins.slice(),
    label: slime.name || `${c.name} ${slime.kind ? KINDS.find((k) => k.id === slime.kind).name.toLowerCase() : textureWord(slime.addins)} slime`, made_at: new Date(now).toISOString(),
    look: { tex: slime.tex || '', deco: slime.deco.slice(0, 260), ...(slime.spots && { spots: slime.spots }), ...(slime.shape && { shape: slime.shape }) }, thumb: slime.thumb || '',
    ...(slime.kind && { kind: slime.kind }), ...(slime.colors && { colors: slime.colors }),
  };
}
export function addToShelf(raw, entry) {
  const shelf = list(raw);
  shelf.push(entry);
  return JSON.stringify(shelf.slice(-SHELF_LIMIT));
}
export const removeFromShelf = (raw, id) => JSON.stringify(list(raw).filter((s) => s?.id !== id));

// What a shelf entry puts back on the table, old or new.
export function restore(entry) {
  const addins = Array.isArray(entry.addins) ? entry.addins.filter((a) => typeof a === 'string') : [];
  const color = typeof entry.color === 'string' ? entry.color : 'pink';
  const look = plain(entry.look) ? entry.look : {};
  return { color: color.startsWith('custom:') || COLORS.some((c) => c.id === color) ? color : (isHex(entry.hex) ? `custom:${entry.hex}` : 'pink'), addins, tex: typeof look.tex === 'string' && look.tex.startsWith('data:image/') ? look.tex : '', deco: Array.isArray(look.deco) ? look.deco.filter((d) => Array.isArray(d) && d.length === 3 && d.every((n) => typeof n === 'number' || typeof n === 'string')) : [],
    kind: kindOf(entry), shape: typeof look.shape === 'string' ? look.shape : '', dye: typeof look.dye === 'string' ? look.dye : '', spots: Array.isArray(look.spots) ? look.spots : [], colors: Array.isArray(entry.colors) ? entry.colors.filter((c) => typeof c === 'string') : [color] };
}
