// Rules and data for Dress Up, with no page access so they can be tested on their own.
(function (root, api) {
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DressLogic = api;
})(this, (function () {
  const CATEGORIES = ['hair', 'top', 'bottom', 'shoes', 'accessory'];
  const LABELS = { hair: 'Hair', top: 'Top', bottom: 'Bottom', shoes: 'Shoes', accessory: 'Extras' };
  const ICONS = { hair: '✂️', top: '👚', bottom: '👖', shoes: '👟', accessory: '👑' };
  const SWATCHES = ['#ff6fae', '#e63946', '#ff9f43', '#ffd93d', '#6bd36b', '#2ec4b6', '#4dabf7', '#7c5cff', '#c77dff', '#ffffff', '#8d6e63', '#222831'];
  const PATTERNS = ['Plain', 'Dots', 'Stripes', 'Stars', 'Hearts', 'Checks', 'Zigzag', 'Sparkle'];
  const words = (s) => s.split(' ');
  const wardrobe = (map) => Object.fromEntries(CATEGORIES.map((c) => [c, words(map[c]).map((n) => `${c}_${n}`)]));
  const ITEMS = {
    girl: wardrobe({
      hair: 'brown_bob_PLACEHOLDER purple_pigtails_PLACEHOLDER blonde_bob black_pigtails auburn_curly red_bob teal_pigtails chestnut_curly black_ponytail pink_ponytail brown_short_crop black_buzz_cut blonde_side_part golden_waves honey_braids berry_bun rainbow_long space_buns silver_sleek',
      top: 'blue_jacket_PLACEHOLDER red_tshirt_PLACEHOLDER superhero_burst yellow_tshirt pink_jacket teal_superhero purple_tshirt green_jacket orange_superhero navy_striped_tshirt pink_striped_tshirt teal_polka_dot_top royal_jewel_bodice shadow_guardian_jacket rebel_chic_jacket sparkle_gown sunflower_dress starry_party_dress denim_jacket cozy_cardigan cloud_ballgown moonlight_gown',
      bottom: 'denim_jeans_PLACEHOLDER green_skirt_PLACEHOLDER purple_skirt black_jeans yellow_skirt light_blue_jeans purple_plaid_skirt red_plaid_skirt teal_striped_jeans royal_flowing_skirt pink_tutu star_leggings wide_leg_jeans petal_skirt',
      shoes: 'black_boots_PLACEHOLDER pink_sneakers_PLACEHOLDER red_sneakers brown_boots purple_sneakers navy_boots rainbow_sneakers teal_maryjanes yellow_sandals shadow_guardian_boots rebel_chic_boots ruby_slippers star_boots ballet_ribbons roller_skates',
      accessory: 'gold_glasses_PLACEHOLDER orange_bag_PLACEHOLDER superhero_mask pink_glasses blue_bag gold_crown red_bowtie teal_glasses purple_bag silver_crown purple_mask blue_bowtie pearl_necklace rainbow_necklace green_backpack jeweled_tiara star_choker bold_color_cuff fairy_wings flower_crown headphones hair_bow hero_cape star_wand butterfly_clips long_gloves superstar_sash',
    }),
    boy: wardrobe({
      hair: 'brown_short_crop black_buzz_cut blonde_side_part red_spiky dark_brown_curly sandy_messy blue_mohawk',
      top: 'blue_tshirt yellow_striped_tshirt green_hoodie black_athletic_jersey red_superhero navy_blazer grey_zip_up white_button_up galaxy_hoodie denim_jacket cozy_cardigan',
      bottom: 'blue_jeans black_jeans khaki_shorts red_sport_shorts navy_chino_shorts grey_joggers wide_leg_jeans',
      shoes: 'white_sneakers blue_sneakers green_sneakers red_running_shoes black_boots brown_casual_boots star_boots roller_skates',
      accessory: 'red_cap black_watch blue_backpack black_glasses navy_bowtie red_super_mask headphones hero_cape star_wand superstar_sash',
    }),
  };
  // ---------- layers ----------
  // The five old slots are untouched, so every old look still reads the same. These sit beside them:
  // an open jacket over a top or dress, socks under anything, and one extra for each place on her body.
  const SPOTS = ['head', 'face', 'neck', 'back', 'hand', 'wrist'];
  const SLOTS = [...CATEGORIES, 'over', 'legs', ...SPOTS];
  const LEGS = words('white_tights starry_tights striped_socks frilly_socks').map((n) => 'legs_' + n);
  const spotOf = (id) => /mask|glasses/.test(id) ? 'face' : /backpack|wings|cape/.test(id) ? 'back' : /bag|wand/.test(id) ? 'hand'
    : /bowtie|necklace|choker|sash/.test(id) ? 'neck' : /watch|cuff|gloves/.test(id) ? 'wrist' : 'head';
  const layers = (id) => /jacket|blazer|hoodie|zip_up|button_up|cardigan/.test(id || '');
  const tabOf = (slot) => slot === 'over' ? 'top' : slot === 'legs' ? 'shoes' : SPOTS.includes(slot) ? 'accessory' : slot;
  function allowed(body, slot, id) {
    const own = ITEMS[body];
    if (slot === 'over') return own.top.includes(id) && layers(id);
    if (slot === 'legs') return LEGS.includes(id);
    if (SPOTS.includes(slot)) return own.accessory.includes(id) && spotOf(id) === slot;
    return !!own[slot] && own[slot].includes(id);
  }
  // The wardrobe is laid out in shelves, not one long grid. kindOf(id) is the 3D model's kind.
  const SHELVES = {
    hair: [['Long', 'waves sleek curly braids'], ['Tied up', 'pigtails ponytail bun spacebuns'], ['Short', 'bob crop buzz sidepart spiky shortcurly messy mohawk']],
    top: [['Dresses', 'gown ballgown moongown sundress partydress'], ['Tops', 'tee jersey puff bodice'], ['Jackets and hoodies', 'jacket cardigan guardian rebel hoodie blazer zip shirt'], ['Heroes', 'hero']],
    bottom: [['Skirts', 'pleated ruffle flowing tutu petal'], ['Pants', 'jeans joggers leggings wide'], ['Shorts', 'shorts']],
    shoes: [['Fancy', 'maryjanes ballet sandals'], ['Sneakers and skates', 'sneakers skates'], ['Boots', 'boots tallboots'], ['Socks and tights', 'tights kneesocks frillsocks']],
    accessory: [['Hats and hair', 'crown tiara flowers headphones hairbow cap clips'], ['Glasses and masks', 'glasses mask'], ['Wings, capes and packs', 'wings cape backpack'], ['Bags and wands', 'bag wand'], ['Necklaces and ties', 'pearls choker bowtie sash'], ['Hands', 'cuff watch gloves']],
  };
  function shelves(body, category, kindOf) {
    const left = [...ITEMS[body][category], ...(category === 'shoes' ? LEGS : [])], out = [];
    for (const [name, kinds] of SHELVES[category]) { const has = words(kinds), ids = left.filter((id) => has.includes(kindOf(id))); if (ids.length) out.push({ name, ids }); }
    const placed = out.flatMap((s) => s.ids), rest = left.filter((id) => !placed.includes(id));
    return rest.length ? [...out, { name: 'More', ids: rest }] : out;
  }
  // Which slot is this piece worn in right now, if any?
  const wornIn = (look, id) => SLOTS.find((s) => look.items[s] === id) || '';

  // Stage colour, floating decorations, hint, pieces that earn the theme bonus, runway colours.
  const theme = (color, emoji, decor, hint, floor, backdrop, trim, matches) =>
    ({ color, emoji, decor: words(decor), hint, floor, backdrop, trim, matches: words(matches) });
  const THEMES = {
    'Unicorn Party': theme('#f6c9ec', '🦄', '🦄 🌈 ✨ ⭐', 'Sparkly, pastel and magical. Try a crown, a pink or purple look, and rainbow shoes!', '#fcd1ed', '#c2adf7', '#ffd966',
      'accessory_gold_crown accessory_silver_crown accessory_jeweled_tiara hair_pink_ponytail shoes_rainbow_sneakers accessory_rainbow_necklace top_pink_jacket top_pink_striped_tshirt bottom_purple_skirt bottom_purple_plaid_skirt top_purple_tshirt shoes_purple_sneakers hair_purple_pigtails_PLACEHOLDER accessory_star_choker hair_rainbow_long accessory_fairy_wings bottom_pink_tutu'),
    'Beach Day': theme('#a9e0f5', '🏖️', '🏖️ 🐚 ☀️ 🌊', 'Bright colors, comfy shoes, and a bag make a sunny look.', '#f0dbab', '#ade0fa', '#ffdb99',
      'top_yellow_tshirt accessory_blue_bag shoes_red_sneakers top_blue_tshirt accessory_blue_backpack shoes_white_sneakers shoes_yellow_sandals bottom_yellow_skirt bottom_khaki_shorts accessory_teal_glasses accessory_pink_glasses top_navy_striped_tshirt top_sunflower_dress accessory_flower_crown'),
    'Winter Wonderland': theme('#cfe3fa', '❄️', '❄️ ⛄ 🧣 ✨', 'Cozy layers and boots are perfect for a frosty walk.', '#ebf5fc', '#dbebfa', '#e6e6f2',
      'top_pink_jacket top_blue_jacket_PLACEHOLDER shoes_brown_boots shoes_black_boots_PLACEHOLDER top_green_hoodie top_grey_zip_up shoes_brown_casual_boots shoes_navy_boots top_green_jacket shoes_black_boots bottom_grey_joggers shoes_star_boots accessory_headphones top_galaxy_hoodie'),
    "Nova's Dog Park": theme('#bfe8a8', '🐶', '🐶 🦴 🌳 🐾', 'Comfy sneakers, jeans and a backpack are perfect for a walk with Nova!', '#80c766', '#99d4f7', '#fafaf2',
      'shoes_white_sneakers shoes_blue_sneakers shoes_green_sneakers shoes_pink_sneakers_PLACEHOLDER shoes_purple_sneakers shoes_red_sneakers shoes_red_running_shoes accessory_green_backpack accessory_blue_backpack bottom_denim_jeans_PLACEHOLDER bottom_light_blue_jeans bottom_blue_jeans top_green_hoodie top_blue_tshirt top_yellow_tshirt accessory_red_cap bottom_grey_joggers accessory_headphones'),
    'Princess Party': theme('#e2c2f5', '👑', '👑 💎 ✨ 🎀', 'Try a crown, a colorful skirt, or a fancy jacket.', '#f0a8c7', '#783ba8', '#ffc747',
      'accessory_gold_crown bottom_purple_skirt top_pink_jacket accessory_pink_glasses top_royal_jewel_bodice bottom_royal_flowing_skirt accessory_jeweled_tiara top_navy_blazer top_white_button_up accessory_navy_bowtie accessory_pearl_necklace accessory_silver_crown top_sparkle_gown shoes_ruby_slippers hair_berry_bun'),
    Superhero: theme('#a9bff2', '🦸', '⚡ 🦸 ⭐ 💥', 'A bold top, mask, and boots can make a brave look.', '#141f33', '#0f1729', '#e6a633',
      'top_teal_superhero top_superhero_burst accessory_superhero_mask shoes_black_boots_PLACEHOLDER top_shadow_guardian_jacket accessory_star_choker shoes_shadow_guardian_boots top_red_superhero accessory_red_super_mask shoes_black_boots top_orange_superhero accessory_purple_mask accessory_hero_cape shoes_star_boots'),
    'Space Explorer': theme('#b9b0ef', '🚀', '🚀 🪐 ⭐ 🌙', 'Pick a bold look ready for a faraway adventure.', '#0d0d14', '#080a17', '#332e47',
      'top_teal_superhero top_superhero_burst bottom_black_jeans accessory_gold_glasses_PLACEHOLDER top_rebel_chic_jacket shoes_rebel_chic_boots accessory_bold_color_cuff top_black_athletic_jersey accessory_black_watch shoes_blue_sneakers accessory_black_glasses top_galaxy_hoodie shoes_star_boots bottom_star_leggings top_starry_party_dress'),
  };

  const displayName = (id) => id.replace('_PLACEHOLDER', '').split('_').slice(1).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
  const pick = (list, random = Math.random) => list[Math.floor(random() * list.length)];

  // A look is { body, items: {category: id}, styles: {category: {color, type, pattern}} }.
  const emptyLook = (body = 'girl') => ({ body: ITEMS[body] ? body : 'girl', items: {}, styles: {} });
  const copyLook = (look) => JSON.parse(JSON.stringify(look));
  function wear(look, category, id) {
    const next = copyLook(look);
    delete next.styles[category];
    if (id && allowed(next.body, category, id)) next.items[category] = id; else delete next.items[category];
    return next;
  }
  // What tapping a piece in the wardrobe does. Returns { look, slot }: slot is what her colours change next.
  // Tapping something she has on takes it off. A jacket goes over a top; a top slides under a jacket.
  function choose(look, category, id) {
    const on = wornIn(look, id);
    if (on) {
      const next = wear(look, on, '');
      if (on === 'top' && next.items.over) return { look: slide(next, 'over', 'top'), slot: 'top' };
      return { look: next, slot: on };
    }
    if (LEGS.includes(id)) return { look: wear(look, 'legs', id), slot: 'legs' };
    if (category === 'accessory') {
      const spot = spotOf(id), old = look.items.accessory;
      const slot = look.items[spot] ? spot : !old || spotOf(old) === spot ? 'accessory' : spot;
      return { look: wear(look, slot, id), slot };
    }
    if (category === 'top' && layers(id)) {
      const under = look.items.top;
      if (under && !layers(under)) return { look: wear(look, 'over', id), slot: 'over' };
      return { look: wear(look, 'top', id), slot: 'top' };
    }
    if (category === 'top' && !look.items.over && layers(look.items.top)) return { look: wear(slide(look, 'top', 'over'), 'top', id), slot: 'top' };
    // A dress covers the bottom half, so picking a bottom takes the dress off to show it.
    if (category === 'bottom' && isDress(look)) {
      const bare = wear(look, 'top', '');
      return { look: wear(bare.items.over ? slide(bare, 'over', 'top') : bare, 'bottom', id), slot: 'bottom' };
    }
    return { look: wear(look, category, id), slot: category };
  }
  // Moves a piece to another slot with its colours.
  function slide(look, from, to) {
    const next = copyLook(look);
    next.items[to] = next.items[from]; delete next.items[from]; delete next.styles[to];
    if (next.styles[from]) { next.styles[to] = next.styles[from]; delete next.styles[from]; }
    return next;
  }
  const patternColorFor = (hex) => {
    const [r, g, b] = rgb(hex);
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.72 ? '#48275f' : '#ffffff';
  };
  function paint(look, category, color, type = 0) {
    const next = copyLook(look);
    if (!next.items[category]) return next;
    if (!color) delete next.styles[category];
    else next.styles[category] = { ...parts(next.styles[category]), color, type, pattern: patternColorFor(color) };
    return next;
  }
  const parts = (style) => { const out = {}; if (style && style.trim) out.trim = style.trim; if (style && style.skirt) out.skirt = style.skirt; return out; };
  // One part of a piece: 'main', 'ink' (the pattern's own colour), 'trim' or a dress's 'skirt'. `own` is the piece's own colour.
  function paintPart(look, slot, part, color, type, own) {
    if (!look.items[slot]) return look;
    const now = look.styles[slot] || { color: own, type: 0, pattern: patternColorFor(own) };
    if (part === 'main') return paint(look, slot, color || now.color, type ?? now.type);
    const next = copyLook(look), style = { ...now };
    if (part === 'ink') style.pattern = color || style.pattern;
    if (part === 'trim') style.trim = color;
    if (part === 'skirt') { const was = style.skirt || { color: style.color, type: 0 }, c = color || was.color; style.skirt = { color: c, type: type ?? was.type, pattern: patternColorFor(c) }; }
    next.styles[slot] = style;
    return next;
  }
  function changeBody(look, body) {
    const next = copyLook(look);
    next.body = ITEMS[body] ? body : next.body;
    for (const c of SLOTS) if (next.items[c] && !allowed(next.body, c, next.items[c])) { delete next.items[c]; delete next.styles[c]; }
    return next;
  }
  function surprise(body, random = Math.random, mayWear = () => true) {
    let look = emptyLook(body);
    for (const c of CATEGORIES) {
      look = wear(look, c, pick(ITEMS[look.body][c].filter(mayWear), random));
      if (random() < 0.4 && c !== 'hair') look = paint(look, c, pick(SWATCHES, random), random() < 0.4 ? 0 : 1 + Math.floor(random() * 7));
    }
    return look;
  }

  // A dress covers both halves, so it counts for both.
  const DRESSES = ['top_sparkle_gown', 'top_sunflower_dress', 'top_starry_party_dress', 'top_cloud_ballgown', 'top_moonlight_gown'];
  const isDress = (look) => DRESSES.includes(look.items.top);
  const has = (look, c) => !!look.items[c] || (c === 'bottom' && isDress(look)) || (c === 'accessory' && SPOTS.some((s) => look.items[s]));
  const themed = (look, name) => SLOTS.filter((c) => look.items[c] && THEMES[name].matches.includes(look.items[c]));
  function score(look, name) {
    const filled = CATEGORIES.filter((c) => has(look, c)).length;
    return Math.min(5, Math.max(1, filled + (themed(look, name).length >= 2 ? 1 : 0)));
  }
  // Warm feedback that names what worked. Never a negative word.
  function feedback(look, name) {
    const stars = score(look, name);
    const titles = ['1 star! Every look starts somewhere!', '2 stars! A great start!', '3 stars! Such a fun look!', '4 stars! Fantastic look!', "5 stars! You're a fashion superstar!"];
    const matches = themed(look, name).map((c) => displayName(look.items[c]).toLowerCase());
    const lines = [];
    if (matches.length) lines.push(`Your ${matches[0]} ${/[^s]s$/i.test(matches[0]) ? 'are' : 'is'} perfect for ${name}!`);
    if (matches.length > 1) lines.push(`And your ${matches[1]} goes with it so well.`);
    if (!matches.length) lines.push("You made it your own, and that's what makes it special!");
    const tips = { hair: 'a fun hairstyle', top: 'a cool top', bottom: 'something for the bottom half', shoes: 'some shoes', accessory: 'an accessory' };
    const missing = CATEGORIES.find((c) => !has(look, c));
    if (stars < 5 && missing) lines.push(`Next time, try adding ${tips[missing]} for even more sparkle.`);
    return { stars, title: titles[stars - 1], body: lines.join(' ') };
  }

  function rgb(hex) {
    const n = parseInt(String(hex).replace('#', '').slice(0, 6), 16) || 0;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const toHex = (r, g, b) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  const lighten = (hex, k) => toHex(...rgb(hex).map((v) => v + (255 - v) * k));
  const darken = (hex, k) => toHex(...rgb(hex).map((v) => v * (1 - k)));

  // ---------- saved designs and lookbook (same fields as the old game's files) ----------
  const MAX_LOOKS = 30;
  const newId = (kind) => `${kind}_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
  function designOf(look, category, color) {
    const id = look.items[category], style = look.styles[category] || {};
    const c = style.color || color;
    return { id: newId('design'), category, base_item_id: id, color: c, name: `My ${displayName(id)}`, pattern_type: style.type || 0, pattern_color: style.pattern || patternColorFor(c), ...(style.trim || style.skirt ? { parts: parts(style) } : {}) };
  }
  const isColor = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
  function wearDesign(look, design) {
    if (!design || !SLOTS.includes(design.category) || !allowed(look.body, design.category, design.base_item_id)) return look;
    const next = wear(look, design.category, design.base_item_id);
    if (next.items[design.category] && isColor(design.color)) next.styles[design.category] = { color: design.color, type: design.pattern_type || 0, pattern: design.pattern_color || '#ffffff', ...goodParts(design.parts) };
    return next;
  }
  function savedLook(look, themeName, stars = score(look, themeName)) {
    const colors = {}, patterns = {}, more = {};
    for (const [c, s] of Object.entries(look.styles)) { colors[c] = s.color; patterns[c] = { type: s.type, color: s.pattern }; if (s.trim || s.skirt) more[c] = parts(s); }
    return { id: newId('look'), body_type: look.body, ...(look.me ? { me: { ...look.me } } : {}), ...(look.paint ? { paint: { ...look.paint } } : {}), ...(Object.keys(more).length ? { parts: more } : {}), items: { ...look.items }, theme: themeName, saved_at: Math.floor(Date.now() / 1000), colors, patterns, stars };
  }
  function goodParts(p) {
    const out = {};
    if (p && isColor(p.trim)) out.trim = p.trim;
    if (p && p.skirt && isColor(p.skirt.color)) out.skirt = { color: p.skirt.color, type: p.skirt.type | 0, pattern: isColor(p.skirt.pattern) ? p.skirt.pattern : '#ffffff' };
    return out;
  }
  function lookFrom(saved, fallbackBody = 'girl') {
    saved = saved && typeof saved === 'object' ? saved : {};
    let look = emptyLook(saved.body_type || fallbackBody);
    if (saved.me && typeof saved.me === 'object') look.me = { skin: saved.me.skin | 0, eyes: saved.me.eyes | 0 };
    if (saved.paint && typeof saved.paint === 'object') { look.paint = {}; for (const k of ['lips', 'lids', 'cheeks', 'art']) if (saved.paint[k] | 0) look.paint[k] = saved.paint[k] | 0; }
    for (const c of SLOTS) {
      look = wear(look, c, (saved.items || {})[c]);
      const color = (saved.colors || {})[c], p = (saved.patterns || {})[c] || {};
      if (look.items[c] && isColor(color)) look.styles[c] = { color, type: p.type || 0, pattern: p.color || '#ffffff', ...goodParts((saved.parts || {})[c]) };
    }
    return look;
  }

  // Same spend-then-grant order as the old game, with the money back if the unlock is not recorded.
  function buy(coins, unlocks, id, cost) {
    if (!coins || !unlocks) return { ok: false, reason: 'no_wallet' };
    if (unlocks.has(id)) return { ok: false, reason: 'owned' };
    const spent = coins.spend(cost, id);
    if (!spent.ok) return { ok: false, reason: spent.reason, need: spent.need || 0 };
    unlocks.grant(id);
    if (!unlocks.has(id)) { coins.undoSpend(spent.spendId); return { ok: false, reason: 'error' }; }
    return { ok: true };
  }

  return { shelves, SPOTS, SLOTS, LEGS, spotOf, layers, tabOf, allowed, wornIn, choose, paintPart, CATEGORIES, LABELS, ICONS, SWATCHES, PATTERNS, ITEMS, DRESSES, isDress, THEMES, MAX_LOOKS, displayName, pick, emptyLook, copyLook, wear, paint, changeBody, surprise, themed, score, feedback, rgb, lighten, darken, patternColorFor, designOf, wearDesign, savedLook, lookFrom, buy };
})());
