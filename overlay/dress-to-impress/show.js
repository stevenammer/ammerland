// The fashion show: what the judges notice, who else is walking, places, ribbons, fans and gifts.
// Pure rules, no page access. Everyone here is a made-up computer character. Judges only ever talk about
// clothes, colours and ideas, never about her face, hair colour, skin or shape, and never unkindly.
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./logic.js'), require('./looks3d.js'));
  else root.DressShow = make(root.DressLogic, root.DressLooks);
})(this, (function (L, K) {
  const name = (id) => L.displayName(id).toLowerCase();
  const CLOTHES = L.SLOTS.filter((s) => s !== 'hair');
  const WEIGHT = { top: 3, over: 2, bottom: 2 };

  // ---------- reading an outfit ----------
  function family(hex) {
    const [r, g, b] = L.rgb(hex).map((v) => v / 255), hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo, light = (hi + lo) / 2;
    if (light < 0.2) return 'black';
    if (d < 0.13) return light > 0.8 ? 'white' : light < 0.24 ? 'black' : 'silver';
    let h = hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
    if (h >= 12 && h < 45 && (light < 0.48 || d < 0.35)) return 'brown';
    if (h < 14 || h >= 346) return light > 0.7 ? 'pink' : 'red';
    if (h < 40) return 'orange';
    if (h < 66) return 'yellow';
    if (h < 155) return 'green';
    if (h < 190) return 'teal';
    if (h < 240) return 'blue';
    if (h < 294) return 'purple';
    return 'pink';
  }
  const QUIET = ['white', 'black', 'silver', 'brown'];
  // What is on show: a bottom under a dress is not.
  const shown = (look) => CLOTHES.filter((s) => look.items[s] && !(s === 'bottom' && L.isDress(look)));
  function read(look, theme) {
    const slots = shown(look), weights = {};
    const count = (hex, w) => { const f = family(hex); weights[f] = (weights[f] || 0) + w; };
    let patterns = [], ownColors = 0, parts = 0;
    for (const s of slots) {
      const spec = K.SPEC[look.items[s]] || {}, style = look.styles[s] || {}, w = WEIGHT[s] || 1;
      count(style.color || spec.c, w);
      if (spec.rainbow && !style.color) for (const c of ['#ff5f8f', '#ff9f43', '#63d471', '#4dabf7']) count(c, 0.5);
      if (style.color) ownColors++;
      if (style.trim) parts++;
      if (style.skirt) { parts++; count(style.skirt.color, 2); if (style.skirt.type) patterns.push([style.skirt.type, s]); }
      if (style.type) patterns.push([style.type, s]);
    }
    const colors = Object.entries(weights).sort((a, b) => b[1] - a[1]).map(([f]) => f), bright = colors.filter((f) => !QUIET.includes(f));
    const paint = look.paint || {};
    return {
      slots, colors, bright, patterns, ownColors, parts,
      extras: slots.filter((s) => L.tabOf(s) === 'accessory'), layered: !!look.items.over, socks: !!look.items.legs,
      art: paint.art || 0, makeup: ['lips', 'lids', 'cheeks'].filter((k) => paint[k]).length,
      matches: L.themed(look, theme).map((s) => look.items[s]), pieces: slots.length,
    };
  }

  // ---------- judges ----------
  const THEME_COLORS = {
    'Unicorn Party': ['pink', 'purple', 'white', 'teal'], 'Beach Day': ['yellow', 'teal', 'orange', 'blue'], 'Winter Wonderland': ['white', 'blue', 'silver', 'teal'],
    "Nova's Dog Park": ['green', 'brown', 'blue', 'yellow'], 'Princess Party': ['pink', 'purple', 'yellow', 'white'], Superhero: ['red', 'blue', 'yellow', 'black'], 'Space Explorer': ['purple', 'black', 'blue', 'silver'],
  };
  const PATTERN = ['', 'polka dots', 'stripes', 'stars', 'hearts', 'checks', 'zigzags', 'sparkles'];
  const ART = ['', 'freckles', 'heart', 'star', 'gems', 'kitty whiskers', 'rainbow', 'butterfly'];
  const JUDGES = [
    { id: 'juno', name: 'Juno', job: 'loves a theme', animal: 'fox' },
    { id: 'plume', name: 'Plume', job: 'loves color', animal: 'peacock' },
    { id: 'button', name: 'Mr. Button', job: 'loves tiny details', animal: 'bear' },
  ];
  const cap = (n) => Math.max(5, Math.min(10, Math.round(n)));
  const best = (r) => r.slots[0];
  const VERDICT = {
    juno(look, theme, r) {
      const color = r.colors.slice(0, 3).find((c) => THEME_COLORS[theme].includes(c)), clothes = r.matches.filter((id) => !id.startsWith('hair_')), [a, b] = clothes;
      const points = cap(5 + r.matches.length * 1.25 + (color ? 1 : 0) + (r.pieces >= 4 ? 0.8 : 0));
      let line;
      if (b) line = `The ${name(a)} AND the ${name(b)}? That's ${theme} all over!`;
      else if (a) line = `The ${name(a)}! I knew right away it was ${theme}.`;
      else if (color) line = `All that ${color} feels just like ${theme}. Clever!`;
      else if (r.pieces) line = `The ${name(look.items[best(r)])} for ${theme}! I'd never have thought of it. Brave!`;
      else line = `You walked in like you owned the runway. That's the spirit!`;
      return { points, line };
    },
    plume(look, theme, r) {
      const n = r.bright.length, [a, b, c] = r.bright, two = r.colors.length > 1 ? r.colors.find((f) => f !== a) : '';
      const harmony = !r.pieces ? 0 : n === 0 ? 2 : n === 1 ? 3 : n === 2 ? 3 : n === 3 ? 2.4 : n === 4 ? 2 : 3;
      const points = cap(5 + harmony + Math.min(2, r.ownColors * 0.7 + r.parts * 0.7) + (r.pieces >= 3 ? 0.4 : 0));
      let line;
      if (!r.pieces) line = 'A blank canvas, darling! I can hardly wait to see it painted.';
      else if (n >= 5) line = `I counted ${n} bright colors, darling! A whole parade!`;
      else if (n === 0) line = `${up(r.colors[0])}${r.colors[1] ? ` and ${r.colors[1]}` : ' all over'}, darling. So calm, so cool.`;
      else if (n === 1 && two) line = `${up(a)} with a touch of ${two}, darling! Very sure of itself.`;
      else if (n === 1) line = `${up(a)} from top to toe, darling! What an entrance!`;
      else if (n === 2) line = `${up(a)} and ${b} together, darling! They sing!`;
      else line = `${up(a)}, ${b} and ${c}! My tail feathers are jealous, darling.`;
      return { points, line };
    },
    button(look, theme, r) {
      const points = cap(5 + (r.layered ? 1.5 : 0) + Math.min(2, r.patterns.length) + Math.min(2, r.extras.length * 0.8) + (r.socks ? 0.6 : 0) + Math.min(1.2, r.parts * 0.6) + (r.art ? 0.8 : 0) + Math.min(0.6, r.makeup * 0.3));
      const said = [];
      if (r.layered) said.push(`The ${name(look.items.over)} over the ${name(look.items.top || 'top_dress')}. Layers! I do love layers.`);
      if (r.patterns.length) { const [type, s] = r.patterns[0]; said.push(`Look, ${PATTERN[type]} on the ${name(look.items[s])}! I could count them all day.`); }
      if (r.extras.length >= 3) said.push(`${up(name(look.items[r.extras[0]]))}, ${name(look.items[r.extras[1]])} and ${name(look.items[r.extras[2]])}! You thought of everything.`);
      if (r.art) said.push(`And ${r.art === 1 || r.art === 4 || r.art === 5 ? '' : 'a '}${ART[r.art]} painted on your cheeks! What a lovely touch.`);
      if (r.parts) said.push('You gave the trim its very own color. I noticed!');
      if (r.socks) said.push(`Even the ${name(look.items.legs)} were chosen with care.`);
      if (r.extras.length) said.push(`The ${name(look.items[r.extras[0]])}! Just the right finishing touch.`);
      if (look.items.shoes) said.push(`I looked closely at the ${name(look.items.shoes)}. Beautiful stitching.`);
      if (!said.length) said.push(r.pieces ? 'Neat and simple. Every button in its place.' : 'I like to start with one good button, too.');
      return { points, line: said[0], more: said.slice(1) };
    },
  };
  const up = (s) => s[0].toUpperCase() + s.slice(1);
  // [{ id, name, points 5..10, line }] and the total out of 30, with 2 to 5 stars.
  function judge(look, theme) {
    const r = read(look, theme), cards = JUDGES.map((j) => ({ ...j, ...VERDICT[j.id](look, theme, r) }));
    const total = cards.reduce((n, c) => n + c.points, 0);
    return { cards, total, stars: total >= 27 ? 5 : total >= 23 ? 4 : total >= 19 ? 3 : 2 };
  }

  // ---------- the other models ----------
  // like: pieces each one reaches for; color: what they paint things.
  const RIVALS = [
    { id: 'marigold', name: 'Marigold', about: 'grows her own hats', hello: 'Petals first, always!', me: { skin: 3, eyes: 2 }, body: 'girl', hair: 'hair_auburn_curly', color: ['#ffd93d', '#ff9f43', '#6bd36b'], pose: 'curtsy',
      like: ['top_sunflower_dress', 'bottom_petal_skirt', 'top_yellow_tshirt', 'bottom_yellow_skirt', 'shoes_yellow_sandals', 'shoes_teal_maryjanes', 'accessory_flower_crown', 'accessory_butterfly_clips'] },
    { id: 'zip', name: 'Zip', about: 'never walks if he can whoosh', hello: 'Comfy IS cool!', me: { skin: 1, eyes: 1 }, body: 'boy', hair: 'hair_red_spiky', color: ['#e63946', '#4dabf7', '#222831'], pose: 'star',
      like: ['top_black_athletic_jersey', 'top_grey_zip_up', 'bottom_red_sport_shorts', 'bottom_grey_joggers', 'shoes_red_running_shoes', 'shoes_roller_skates', 'accessory_headphones', 'accessory_red_cap'] },
    { id: 'velvet', name: 'Velvet', about: 'practices waving in the mirror', hello: 'Make an entrance!', me: { skin: 5, eyes: 4 }, body: 'girl', hair: 'hair_berry_bun', color: ['#7c5cff', '#c77dff', '#e63946'], pose: 'hip',
      like: ['top_sparkle_gown', 'top_moonlight_gown', 'top_royal_jewel_bodice', 'bottom_royal_flowing_skirt', 'shoes_ruby_slippers', 'accessory_silver_crown', 'accessory_long_gloves', 'accessory_pearl_necklace'] },
    { id: 'cosmo', name: 'Cosmo', about: 'says he is from the moon', hello: 'Beep boop, fabulous!', me: { skin: 4, eyes: 3 }, body: 'boy', hair: 'hair_blue_mohawk', color: ['#7c5cff', '#2ec4b6', '#222831'], pose: 'disco',
      like: ['top_galaxy_hoodie', 'top_black_athletic_jersey', 'bottom_black_jeans', 'shoes_star_boots', 'accessory_star_wand', 'accessory_black_watch', 'accessory_black_glasses'] },
    { id: 'pepper', name: 'Pepper', about: 'thinks more spots is the answer', hello: 'Stripes AND spots, please!', me: { skin: 2, eyes: 1 }, body: 'girl', hair: 'hair_teal_pigtails', color: ['#ff6fae', '#6bd36b', '#ff9f43'], pose: 'peace', loud: true,
      like: ['top_teal_polka_dot_top', 'top_pink_striped_tshirt', 'bottom_pink_tutu', 'bottom_red_plaid_skirt', 'shoes_rainbow_sneakers', 'accessory_pink_glasses', 'accessory_hair_bow', 'top_rebel_chic_jacket'] },
    { id: 'wren', name: 'Wren', about: 'knits on the bus', hello: 'I made the pockets extra deep.', me: { skin: 0, eyes: 2 }, body: 'girl', hair: 'hair_honey_braids', color: ['#8d6e63', '#ff9f43', '#2ec4b6'], pose: 'shy', cozy: true,
      like: ['top_navy_striped_tshirt', 'bottom_wide_leg_jeans', 'bottom_green_skirt_PLACEHOLDER', 'shoes_brown_boots', 'accessory_orange_bag_PLACEHOLDER', 'accessory_teal_glasses', 'top_green_jacket'] },
  ];
  const fits = (id, c) => id.startsWith(c + '_');
  // care: 0..1, how much thought they put in. It starts low, so her first shows are easy to win.
  function rivalLook(rival, theme, care = 0.6, random = Math.random) {
    let look = L.wear(L.emptyLook(rival.body), 'hair', rival.hair);
    look.me = { ...rival.me };
    for (const c of ['top', 'bottom', 'shoes', 'accessory']) {
      const all = L.ITEMS[rival.body][c], liked = rival.like.filter((id) => fits(id, c) && all.includes(id)), right = all.filter((id) => L.THEMES[theme].matches.includes(id));
      const from = random() < care && right.length ? right : liked.length ? liked : all;
      if (c === 'bottom' && L.isDress(look)) continue;
      look = L.wear(look, c, L.pick(from, random));
      if (random() < 0.3 + care * 0.3) look = L.paint(look, c, L.pick(rival.color, random), rival.loud || random() < care * 0.5 ? 1 + Math.floor(random() * 7) : 0);
    }
    if ((rival.cozy || random() < care * 0.4) && look.items.top && !L.layers(look.items.top) && !L.isDress(look)) look = L.wear(look, 'over', rival.cozy ? 'top_cozy_cardigan' : 'top_denim_jacket');
    if (random() < care) { const more = L.ITEMS[rival.body].accessory.filter((id) => rival.like.includes(id) && L.spotOf(id) !== L.spotOf(look.items.accessory || '')); if (more.length) { const id = L.pick(more, random); look = L.wear(look, L.spotOf(id), id); } }
    return look;
  }
  // Two rivals for this show, not the pair from last time.
  function lineup(theme, career, random = Math.random) {
    const last = (career && career.last) || [], pool = RIVALS.filter((r) => !last.includes(r.id)), out = [], care = Math.min(0.75, 0.25 + ((career && career.shows) || 0) * 0.04);
    while (out.length < 2) { const r = pool.splice(Math.floor(random() * pool.length), 1)[0]; const look = rivalLook(r, theme, care, random); out.push({ ...r, look, total: judge(look, theme).total }); }
    return out;
  }
  // 1, 2 or 3 for her, and the order on the podium. A tie is hers.
  function places(total, rivals) {
    const order = [{ her: true, total }, ...rivals].sort((a, b) => b.total - a.total || (a.her ? -1 : b.her ? 1 : 0));
    return { place: order.findIndex((o) => o.her) + 1, order };
  }
  // What a rival says to her afterwards. It is always about something she really wore.
  function rivalSays(rival, look, place, random = Math.random) {
    const r = read(look, 'Beach Day'), slot = r.slots.length ? L.pick(r.slots, random) : '', piece = slot ? name(look.items[slot]) : 'walk', color = r.bright[0] || r.colors[0] || 'sparkle';
    const lines = {
      marigold: [`Your ${piece} made me think of my garden!`, `So much ${color}! My flowers would love you.`],
      zip: [`Whoa, the ${piece}! Race you to the snack table?`, `High five for the ${piece}!`],
      velvet: [`I must know where you found the ${piece}.`, `The ${color}! I gasped. I actually gasped.`],
      cosmo: [`My sensors give your ${piece} one hundred percent.`, `Beep! ${up(color)} detected. Very stylish!`],
      pepper: [`Can I borrow the ${piece}? I'd add spots!`, `Your ${piece} and my stripes would be best friends.`],
      wren: [`I'd love to knit something to match your ${piece}.`, `I love how you used ${color}.`],
    }[rival.id];
    return L.pick(lines, random);
  }

  // ---------- coming back ----------
  const RIBBONS = { juno: ['🎭', 'Theme'], plume: ['🎨', 'Color'], button: ['🧵', 'Detail'] };
  const LEVELS = [[0, 'New Face'], [150, 'Rising Star'], [450, 'Style Star'], [1000, 'Runway Hero'], [2000, 'Fashion Legend']];
  // Extra pieces that arrive as presents after so many shows. Everything that was free before stays free.
  const GIFTS = [[1, 'accessory_butterfly_clips'], [2, 'shoes_ballet_ribbons'], [3, 'accessory_star_wand'], [4, 'bottom_petal_skirt'], [5, 'accessory_superstar_sash'], [7, 'hair_space_buns'], [9, 'accessory_long_gloves'], [11, 'top_cloud_ballgown'], [14, 'shoes_roller_skates'], [17, 'hair_silver_sleek'], [20, 'top_moonlight_gown']];
  const whole = (n) => Math.max(0, Math.floor(Number(n)) || 0);
  function career(saved) {
    const s = saved && typeof saved === 'object' ? saved : {}, ribbons = {};
    for (const t of Object.keys(L.THEMES)) for (const j of Object.keys(RIBBONS)) if (s.ribbons && s.ribbons[`${t}|${j}`]) ribbons[`${t}|${j}`] = 1;
    return { shows: whole(s.shows), fans: whole(s.fans), firsts: whole(s.firsts), ribbons, last: Array.isArray(s.last) ? s.last.filter((x) => typeof x === 'string') : [] };
  }
  const waitFor = (id) => (GIFTS.find(([, g]) => g === id) || [0])[0];
  const canWear = (c, id) => c.shows >= waitFor(id);
  const nextGift = (c) => { const g = GIFTS.find(([n]) => n > c.shows); return g ? { id: g[1], more: g[0] - c.shows } : null; };
  const level = (fans) => { const i = LEVELS.reduce((n, [need], k) => (fans >= need ? k : n), 0), next = LEVELS[i + 1]; return { name: LEVELS[i][1], index: i, next: next ? next[1] : '', part: next ? (fans - LEVELS[i][0]) / (next[0] - LEVELS[i][0]) : 1 }; };
  // The theme of the day changes at midnight and gives double fans. Missing a day costs nothing.
  const tonight = (now) => { const names = Object.keys(L.THEMES), day = Math.floor((now.getTime() - now.getTimezoneOffset() * 60000) / 864e5); return names[(day * 3) % names.length]; };
  function finish(before, result, theme, place, rivals, now) {
    const c = career(before), wasLevel = level(c.fans).index, top = [...result.cards].sort((a, b) => b.points - a.points)[0], key = `${theme}|${top.id}`;
    const special = tonight(now) === theme, fans = (result.total + [20, 12, 8][place - 1]) * (special ? 2 : 1);
    c.shows++; c.fans += fans; if (place === 1) c.firsts++;
    const fresh = !c.ribbons[key]; c.ribbons[key] = 1;
    c.last = rivals.map((r) => r.id);
    const gift = GIFTS.find(([n]) => n === c.shows);
    return { career: c, fans, special, ribbon: { icon: RIBBONS[top.id][0], name: `${theme} ${RIBBONS[top.id][1]} Ribbon`, fresh }, gift: gift ? gift[1] : '', leveled: level(c.fans).index > wasLevel ? level(c.fans).name : '' };
  }
  return { family, read, judge, JUDGES, RIVALS, RIBBONS, GIFTS, LEVELS, rivalLook, lineup, places, rivalSays, career, canWear, waitFor, nextGift, level, tonight, finish };
}));
