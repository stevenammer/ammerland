
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.KidShopCatalog = api;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this), function () {
  "use strict";

  var SPARKLES = [
    { id: "sp.bow",      name: "Giant Bow",         emoji: "\u{1F380}", cost: 10 },
    { id: "sp.star",     name: "Star Wand",         emoji: "⭐",     cost: 15 },
    { id: "sp.shades",   name: "Cool Shades",       emoji: "\u{1F576}️", cost: 15 },
    { id: "sp.crown",    name: "Sparkle Crown",     emoji: "\u{1F451}", cost: 20 },
    { id: "sp.flowers",  name: "Flower Crown",      emoji: "\u{1F338}", cost: 20 },
    { id: "sp.gem",      name: "Gem Brooch",        emoji: "\u{1F48E}", cost: 20 },
    { id: "sp.hat",      name: "Fancy Top Hat",     emoji: "\u{1F3A9}", cost: 25 },
    { id: "sp.pearls",   name: "Pearl Necklace",    emoji: "\u{1F4FF}", cost: 25 },
    { id: "sp.wand",     name: "Magic Wand",        emoji: "\u{1FA84}", cost: 25 },
    { id: "sp.halo",     name: "Shiny Halo",        emoji: "\u{1F607}", cost: 30 },
    { id: "sp.butterfly",name: "Butterfly Friend",  emoji: "\u{1F98B}", cost: 30 },
    { id: "sp.horn",     name: "Unicorn Horn",      emoji: "\u{1F984}", cost: 35 },
    { id: "sp.rainbow",  name: "Rainbow Cape",      emoji: "\u{1F308}", cost: 40 },
    { id: "sp.wings",    name: "Fairy Wings",       emoji: "\u{1FAB6}", cost: 40 }
  ];
  var GLOWS = [
    { id: "gl.pink",    name: "Pink Glow",       emoji: "\u{1F497}", cost: 10, css: "rgba(255,95,159,.55)" },
    { id: "gl.blue",    name: "Ocean Glow",      emoji: "\u{1F499}", cost: 10, css: "rgba(49,185,255,.55)" },
    { id: "gl.gold",    name: "Gold Shimmer",    emoji: "\u{1F49B}", cost: 15, css: "rgba(255,211,41,.6)" },
    { id: "gl.green",   name: "Forest Glow",     emoji: "\u{1F49A}", cost: 15, css: "rgba(69,191,118,.55)" },
    { id: "gl.rainbow", name: "Rainbow Shimmer", emoji: "\u{1F308}", cost: 25, css: "rainbow" }
  ];

  var SQUISHIES = [
    { id: "peach-mochi",    name: "Peach Mochi",        emoji: "\u{1F351}", rarity: "common",    category: "squishy", hue: 12 },
    { id: "strawberry-bun", name: "Strawberry Bun",     emoji: "\u{1F353}", rarity: "common",    category: "squishy", hue: 350 },
    { id: "blueberry-muff", name: "Blueberry Muffin",   emoji: "\u{1FAD0}", rarity: "common",    category: "squishy", hue: 232 },
    { id: "mint-cloud",     name: "Mint Cloud Blob",    emoji: "☁️", rarity: "common", category: "slime",   hue: 160 },
    { id: "lemon-drop",     name: "Lemon Drop",         emoji: "\u{1F34B}", rarity: "common",    category: "squishy", hue: 52 },
    { id: "pink-bubbles",   name: "Pink Bubble Pad",    emoji: "\u{1FAE7}", rarity: "common",    category: "popit",   hue: 330 },
    { id: "cookie-pup",     name: "Cookie Pup Plush",   emoji: "\u{1F436}", rarity: "common",    category: "plush",   hue: 30 },
    { id: "bean-bunny",     name: "Bean Bunny Plush",   emoji: "\u{1F430}", rarity: "common",    category: "plush",   hue: 300 },
    { id: "tiny-taco",      name: "Tiny Taco Squish",   emoji: "\u{1F32E}", rarity: "common",    category: "squishy", hue: 42 },
    { id: "grape-cube",     name: "Grape Jelly Cube",   emoji: "\u{1F347}", rarity: "common",    category: "cube",    hue: 280 },
    { id: "axolotl",        name: "Axolotl Plush",      emoji: "\u{1F338}", rarity: "rare",      category: "plush",   hue: 335 },
    { id: "avocado-buddy",  name: "Avocado Buddy",      emoji: "\u{1F951}", rarity: "rare",      category: "squishy", hue: 110 },
    { id: "panda-pillow",   name: "Panda Pillow",       emoji: "\u{1F43C}", rarity: "rare",      category: "plush",   hue: 220 },
    { id: "kitty-cupcake",  name: "Kitty Cupcake",      emoji: "\u{1F9C1}", rarity: "rare",      category: "squishy", hue: 320 },
    { id: "cloud-bunny",    name: "Cloud Bunny Slime",  emoji: "\u{1F407}", rarity: "rare",      category: "slime",   hue: 200 },
    { id: "rainbow-tube",   name: "Rainbow Pop Tube",   emoji: "\u{1F308}", rarity: "rare",      category: "tube",    hue: 180 },
    { id: "sunny-duck",     name: "Sunny Duck Squish",  emoji: "\u{1F425}", rarity: "rare",      category: "squishy", hue: 55 },
    { id: "starlight-orb",  name: "Starlight Orb",      emoji: "⭐",     rarity: "rare",      category: "orb",     hue: 262 },
    { id: "unicorn-cloud",  name: "Unicorn Cloud Plush",emoji: "\u{1F984}", rarity: "epic",      category: "plush",   hue: 290 },
    { id: "mermaid-shell",  name: "Mermaid Shell Squish",emoji: "\u{1F41A}", rarity: "epic",     category: "squishy", hue: 175 },
    { id: "dragon-egg",     name: "Dragon Egg Orb",     emoji: "\u{1F95A}", rarity: "epic",      category: "orb",     hue: 140 },
    { id: "cotton-candy",   name: "Cotton Candy Galaxy",emoji: "\u{1F36D}", rarity: "epic",      category: "slime",   hue: 310 },
    { id: "gold-pegasus",   name: "Golden Pegasus Plush",emoji: "\u{1F434}", rarity: "legendary",category: "plush",   hue: 48 },
    { id: "rainbow-crown",  name: "Rainbow Crown Orb",  emoji: "\u{1F451}", rarity: "legendary", category: "orb",     hue: 45 }
  ];
  var REFUND = { common: 2, rare: 4, epic: 8, legendary: 12 };
  var BOXES = [
    { id: "box.mystery", name: "Mystery Squishy Box", emoji: "\u{1F381}", cost: 15, odds: { common: 55, rare: 33, epic: 10, legendary: 2 }, blurb: "A surprise squishy. Maybe a rare one!" },
    { id: "box.super",   name: "Super Squishy Box",   emoji: "\u{1F384}", cost: 25, odds: { common: 20, rare: 45, epic: 28, legendary: 7 }, blurb: "Better odds for shiny, special ones." },
    { id: "box.golden",  name: "Golden Sparkle Box",  emoji: "\u{1F451}", cost: 60, odds: { common: 0, rare: 40, epic: 45, legendary: 15 }, blurb: "Always a rare or better squishy!" }
  ];

  var SERVICES = [
    { id: "svc.photo-coloring", name: "Photo to Coloring Page", emoji: "\u{1F4F7}", cost: 8, href: "/coloring/index.html",
      blurb: "Turn your own picture into a coloring page. 8 coins each time." }
  ];


  var THEMES = [
    { id: "th.cherry",    key: "cherry",    name: "Cherry Blossom",   emoji: "\u{1F338}", cost: 30,  blurb: "Soft pinks and leafy mint." },
    { id: "th.blueberry", key: "blueberry", name: "Blueberry Pie",    emoji: "\u{1FAD0}", cost: 30,  blurb: "Juicy blue with a purple swirl." },
    { id: "th.grape",     key: "grape",     name: "Grape Soda",       emoji: "\u{1F347}", cost: 30,  blurb: "Fizzy purple and sky blue." },
    { id: "th.pepper",    key: "pepper",    name: "Peppermint Swirl", emoji: "\u{1F36C}", cost: 35,  blurb: "Cool mint with raspberry pink." },
    { id: "th.lagoon",    key: "lagoon",    name: "Mermaid Lagoon",   emoji: "\u{1F9DC}", cost: 35,  blurb: "Sparkly sea green and violet." },
    { id: "th.meadow",    key: "meadow",    name: "Spring Meadow",    emoji: "\u{1F337}", cost: 35,  blurb: "Fresh green with tulip pink." },
    { id: "th.lavender",  key: "lavender",  name: "Lavender Fields",  emoji: "\u{1F49C}", cost: 40,  blurb: "Dreamy purple and soft blue." },
    { id: "th.pearl",     key: "pearl",     name: "Twilight Pearl",   emoji: "\u{1F52E}", cost: 60,  blurb: "A cozy dusk look for bedtime." },
    { id: "th.galaxy",    key: "galaxy",    name: "Candy Galaxy",     emoji: "\u{1F30C}", cost: 150, blurb: "The big one! A candy night sky.", grand: true }
  ];
  var PATTERNS = [
    { id: "bg.stripes",     key: "stripes",     name: "Candy Stripes",    emoji: "\u{1F36D}", cost: 30, blurb: "Swirly candy stripes." },
    { id: "bg.bubbles",     key: "bubbles",     name: "Bubble Pop",       emoji: "\u{1FAE7}", cost: 30, blurb: "Floaty round bubbles." },
    { id: "bg.daisies",     key: "daisies",     name: "Daisy Meadow",     emoji: "\u{1F33C}", cost: 35, blurb: "Little daisies everywhere." },
    { id: "bg.butterflies", key: "butterflies", name: "Butterfly Garden", emoji: "\u{1F98B}", cost: 40, blurb: "Butterflies fluttering by." },
    { id: "bg.gems",        key: "gems",        name: "Sparkle Gems",     emoji: "\u{1F48E}", cost: 45, blurb: "Shiny little gems." }
  ];
  var BUDDIES = [
    { id: "bd.flamingo", emoji: "\u{1F9A9}", name: "Flamingo", cost: 12 },
    { id: "bd.otter",    emoji: "\u{1F9A6}", name: "Otter",    cost: 12 },
    { id: "bd.hedgehog", emoji: "\u{1F994}", name: "Hedgehog", cost: 15 },
    { id: "bd.whale",    emoji: "\u{1F433}", name: "Whale",    cost: 15 },
    { id: "bd.sloth",    emoji: "\u{1F9A5}", name: "Sloth",    cost: 15 },
    { id: "bd.koala",    emoji: "\u{1F428}", name: "Koala",    cost: 18 },
    { id: "bd.hamster",  emoji: "\u{1F439}", name: "Hamster",  cost: 18 },
    { id: "bd.parrot",   emoji: "\u{1F99C}", name: "Parrot",   cost: 20 },
    { id: "bd.fairy",    emoji: "\u{1F9DA}", name: "Fairy",    cost: 25 },
    { id: "bd.dragon",   emoji: "\u{1F409}", name: "Dragon",   cost: 100, grand: true, blurb: "A friendly dragon buddy." }
  ];
  var FRAMES = [
    { id: "fr.rainbow", key: "rainbow", name: "Rainbow Border", emoji: "\u{1F308}", cost: 25 },
    { id: "fr.paws",    key: "paws",    name: "Paw Print Border", emoji: "\u{1F43E}", cost: 30 },
    { id: "fr.stars",   key: "stars",   name: "Gold Stars",     emoji: "\u{1F31F}", cost: 35 },
    { id: "fr.hearts",  key: "hearts",  name: "Ribbons and Hearts", emoji: "\u{1F497}", cost: 35 },
    { id: "fr.garden",  key: "garden",  name: "Flower Garden",  emoji: "\u{1F33A}", cost: 40 },
    { id: "fr.unicorn", key: "unicorn", name: "Unicorn Dreams", emoji: "\u{1F984}", cost: 50 },
    { id: "fr.royal",   key: "royal",   name: "Royal Sparkle Frame", emoji: "\u{1F451}", cost: 120, grand: true }
  ];
  var STICKERS = [
    { id: "stk.paws",   name: "Paw Pals",       emoji: "\u{1F43E}", cost: 20, set: ["\u{1F43E}", "\u{1F436}", "\u{1F431}", "\u{1F430}"] },
    { id: "stk.stars",  name: "Star Stickers",  emoji: "\u{2B50}", cost: 20, set: ["\u{2B50}", "\u{1F31F}", "\u{2728}", "\u{1F4AB}"] },
    { id: "stk.treats", name: "Treats and Hearts", emoji: "\u{1F9C1}", cost: 25, set: ["\u{1F497}", "\u{1F9B4}", "\u{1F36A}", "\u{1F9C1}"] },
    { id: "stk.party",  name: "Party Time",     emoji: "\u{1F388}", cost: 25, set: ["\u{1F388}", "\u{1F389}", "\u{1F380}", "\u{1F382}"] },
    { id: "stk.dreamy", name: "Dreamy Sky",     emoji: "\u{1F308}", cost: 30, set: ["\u{1F308}", "\u{1F984}", "\u{2601}\u{FE0F}", "\u{1F319}"] }
  ];
  var COLORPACKS = [
    { id: "cp.candy",  name: "Candy Crayons",   emoji: "\u{1F36C}", cost: 15, colors: ["#ff6fb5", "#ff8fcb", "#e86fe8", "#b57aff", "#7aa2ff", "#6fd8ff", "#7ff0c8", "#c8f46f"] },
    { id: "cp.ocean",  name: "Ocean Crayons",   emoji: "\u{1F41A}", cost: 15, colors: ["#0b6fa4", "#1e9ad6", "#53c3f1", "#8de0f5", "#18a999", "#5fd6b8", "#c9f2ea", "#2c3f8f"] },
    { id: "cp.garden", name: "Garden Crayons",  emoji: "\u{1F33F}", cost: 20, colors: ["#2f8f4e", "#64c46e", "#a8e07a", "#f7a8d0", "#e2589c", "#b18cff", "#fff27a", "#7a5a44"] },
    { id: "cp.jewel",  name: "Jewel Crayons",   emoji: "\u{1F48E}", cost: 25, colors: ["#b3135f", "#7b2bd9", "#1f46c9", "#0a8f7a", "#c9a227", "#e04aa5", "#5b3fd1", "#12a4b8"] }
  ];

  var STORES = [
    { id: "squishy",  name: "Squishy Station", emoji: "\u{1F381}", tag: "Mystery boxes full of squishies!", shelves: ["boxes"] },
    { id: "closet",   name: "Sparkle Closet",  emoji: "\u{1F457}", tag: "Accessories and glows for Dress to Impress.", shelves: ["sparkles", "glows"] },
    { id: "studio",   name: "Color Studio",    emoji: "\u{1F58D}\u{FE0F}", tag: "Coloring pages from your own photos, and fresh crayons.", shelves: ["photo", "colorpacks"] },
    { id: "boutique", name: "Theme Boutique",  emoji: "\u{1F380}", tag: "New colors, backgrounds and buddies for Make it mine.", shelves: ["themes", "patterns", "buddies"] },
    { id: "pets",     name: "Nova's Pet Shop", emoji: "\u{1F43E}", tag: "Frames and stickers for your Nova certificate.", shelves: ["frames", "stickers"] },
    { id: "jokes",    name: "Joke Corner",     emoji: "\u{1F602}", tag: "Free jokes! Every finished thing gets one.", shelves: ["jokes"] }
  ];
  var SHELVES = [
    { id: "boxes",     name: "Mystery squishy boxes", kind: "box",      store: "squishy" },
    { id: "sparkles",  name: "Sparkle accessories",   kind: "sparkle",  store: "closet" },
    { id: "glows",     name: "Sparkle colors",        kind: "glow",     store: "closet" },
    { id: "photo",     name: "Photo to Coloring Page", kind: "service", store: "studio" },
    { id: "colorpacks",name: "Crayon packs",          kind: "colors",   store: "studio" },
    { id: "themes",    name: "Color themes",          kind: "theme",    store: "boutique" },
    { id: "patterns",  name: "Backgrounds",           kind: "pattern",  store: "boutique" },
    { id: "buddies",   name: "Buddies",               kind: "buddy",    store: "boutique" },
    { id: "frames",    name: "Certificate frames",    kind: "frame",    store: "pets" },
    { id: "stickers",  name: "Sticker packs",         kind: "stickers", store: "pets" },
    { id: "jokes",     name: "Joke book",             kind: "jokes",    store: "jokes" }
  ];
  var MARKETPLACE = { enabled: true, slot: "store-kid", href: "/shop/family.html" };
  var LISTS = { box: BOXES, sparkle: SPARKLES, glow: GLOWS, service: SERVICES, colors: COLORPACKS, theme: THEMES, pattern: PATTERNS, buddy: BUDDIES, frame: FRAMES, stickers: STICKERS };
  var KEEPERS = ["sparkle", "glow", "colors", "theme", "pattern", "buddy", "frame", "stickers"];
  var PREFIX = { "sp.": "sparkle", "gl.": "glow", "box.": "box", "svc.": "service", "cp.": "colors", "th.": "theme", "bg.": "pattern", "bd.": "buddy", "fr.": "frame", "stk.": "stickers" };
  function kindOf(id) { id = String(id || ""); for (var p in PREFIX) if (id.indexOf(p) === 0) return PREFIX[p]; return null; }
  function shelfOf(kind) { for (var i = 0; i < SHELVES.length; i++) if (SHELVES[i].kind === kind) return SHELVES[i]; return null; }
  function lookup(id) { var k = kindOf(id); if (!k) return null; var it = find(LISTS[k], id); return it ? { kind: k, item: it, shelf: shelfOf(k).id } : null; }
  function tierOf(cost) { return cost <= 15 ? "treat" : cost <= 35 ? "fun" : cost <= 75 ? "big" : "grand"; }
  var DEAL_PERCENT = 20;
  function dealPrice(cost) { return Math.max(1, Math.round(cost * (100 - DEAL_PERCENT) / 100)); }

  function squishyFidgetId(id) { return "custom-shop-" + id; }
  function find(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
  function pickSquishy(box, rnd) {
    rnd = rnd || Math.random;
    var total = 0, k;
    for (k in box.odds) total += box.odds[k];
    var roll = rnd() * total, rarity = "common";
    for (k in box.odds) { roll -= box.odds[k]; if (roll <= 0) { rarity = k; break; } }
    var pool = SQUISHIES.filter(function (s) { return s.rarity === rarity; });
    return pool[Math.floor(rnd() * pool.length) % pool.length];
  }

  return { SPARKLES: SPARKLES, GLOWS: GLOWS, SQUISHIES: SQUISHIES, BOXES: BOXES, SERVICES: SERVICES, REFUND: REFUND,
    THEMES: THEMES, PATTERNS: PATTERNS, BUDDIES: BUDDIES, FRAMES: FRAMES, STICKERS: STICKERS, COLORPACKS: COLORPACKS,
    STORES: STORES, SHELVES: SHELVES, MARKETPLACE: MARKETPLACE, LISTS: LISTS, KEEPERS: KEEPERS, DEAL_PERCENT: DEAL_PERCENT,
    kindOf: kindOf, lookup: lookup, shelfOf: shelfOf, tierOf: tierOf, dealPrice: dealPrice,
    squishyFidgetId: squishyFidgetId, find: find, pickSquishy: pickSquishy };
});
