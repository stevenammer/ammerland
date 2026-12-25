
(function () {
  "use strict";
  var KEY = "kid.fun.v1";

  
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function hex2rgb(h) {
    h = String(h).replace("#", "");
    if (h.length === 3) h = h.split("").map(function (c) { return c + c; }).join("");
    var n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgb2hex(r, g, b) {
    return "#" + [r, g, b].map(function (v) { v = Math.round(clamp(v, 0, 255)); return (v < 16 ? "0" : "") + v.toString(16); }).join("");
  }
  function hex2hsl(hex) {
    var c = hex2rgb(hex), r = c[0] / 255, g = c[1] / 255, b = c[2] / 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, h = 0, s = 0, d = mx - mn;
    if (d) {
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === r) h = (g - b) / d + (g < b ? 6 : 0); else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
      h *= 60;
    }
    return [h, s, l];
  }
  function hsl(h, s, l) {
    h = ((h % 360) + 360) % 360; s = clamp(s, 0, 1); l = clamp(l, 0, 1);
    var c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2, r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; } else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; } else if (h < 300) { r = x; b = c; } else { r = c; b = x; }
    return rgb2hex((r + m) * 255, (g + m) * 255, (b + m) * 255);
  }
  function lum(hex) {
    var c = hex2rgb(hex).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function ratio(a, b) {
    var x = lum(a), y = lum(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  }
  function mix(a, b, t) {
    var x = hex2rgb(a), y = hex2rgb(b);
    return rgb2hex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t);
  }
  
  function strongHue(h) { h = ((h % 360) + 360) % 360; return (h >= 12 && h <= 46) ? 338 : h; }
  function tintHue(h) { h = ((h % 360) + 360) % 360; return (h >= 12 && h <= 40) ? 52 : h; }
  function redish(h) { return h >= 350 || h < 12; }

  var WHITE = "#ffffff", CARD = "#fffdf8";
  var GLOSS = 0.16; // the white shine drawn over buttons; contrast is checked WITH it

  
  function strongColor(hex) {
    var p = hex2hsl(hex), h = strongHue(p[0]), s = clamp(p[1], 0.42, 0.8), l = Math.min(p[2], 0.52);
    if (redish(h)) s = Math.min(s, 0.55);
    var c = hsl(h, s, l);
    while (l > 0.16 && !(ratio(c, WHITE) >= 5.2 && ratio(mix(c, WHITE, GLOSS), WHITE) >= 4.6)) { l -= 0.01; c = hsl(h, s, l); }
    return c;
  }

  
  var PALETTES = {
    bubblegum:  { name: "Bubblegum",     emoji: "🍬", p: "#ff5fa8", q: "#b48cff", x: ["#7fe3d0", "#8fd3ff"] },
    lilac:      { name: "Lilac Dream",   emoji: "🦄", p: "#9b6cff", q: "#ff8fd0", x: ["#a9c4ff", "#c9b5ff"] },
    mint:       { name: "Mint Fizz",     emoji: "🍃", p: "#1fae92", q: "#6fb7ff", x: ["#ffd0ec", "#fff2a8"] },
    sky:        { name: "Sky Candy",     emoji: "☁️", p: "#3aa0ff", q: "#b18cff", x: ["#8cf0e0", "#ffc2e6"] },
    rosegold:   { name: "Rose Gold",     emoji: "🌹", p: "#d9557a", q: "#c9a0e8", x: ["#f6c3dc", "#ffe9a8"] },
    cotton:     { name: "Cotton Candy",  emoji: "🍭", p: "#f06cc0", q: "#5fc6ff", x: ["#d9c2ff", "#fff2a8"] },
    berry:      { name: "Berry Blast",   emoji: "🍓", p: "#c9389a", q: "#8a5bff", x: ["#ffb3e0", "#a9d4ff"] },
    ocean:      { name: "Ocean Pearl",   emoji: "🐚", p: "#17a8bd", q: "#7e8bff", x: ["#bff0ea", "#ffc9ec"] },
    rainbow:    { name: "Rainbow",       emoji: "🌈", p: "#9d52ff", q: "#ff5fa8", x: ["#4fd6a0", "#5cc3ff", "#ffe56b"] },
    night:      { name: "Starry Night",  emoji: "🌙", p: "#8f7bff", q: "#ff7ad1", x: ["#4ad2ff", "#7a5cff"], dark: true }
  };
  var ORDER = ["bubblegum", "lilac", "mint", "sky", "rosegold", "cotton", "berry", "ocean", "rainbow", "night"];

  
  function derive(spec) {
    var P = hex2hsl(spec.p), Q = hex2hsl(spec.q);
    var h1 = strongHue(P[0]), h2 = strongHue(Q[0]);
    var primary = strongColor(spec.p), accent = strongColor(spec.q);
    var deep = hsl(h1, 0.55, 0.17), ink = hsl(h1, 0.32, 0.12);
    var dark = !!spec.dark;
    var t = [spec.p, spec.q].concat(spec.x || []).map(function (c) { return tintHue(hex2hsl(c)[0]); });
    while (t.length < 6) t.push(t[t.length % 2] + 28 * (t.length - 1));
    var tint = t.map(function (h) { return hsl(h, 1, 0.92); });
    var base1 = dark ? hsl(h1, 0.42, 0.11) : hsl(tintHue(P[0]), 1, 0.95);
    var base2 = dark ? hsl(h2, 0.42, 0.17) : hsl(tintHue(Q[0]), 1, 0.93);
    var sheet = dark ? hsl(h1, 0.3, 0.91) : CARD;
    var soft = hsl(h1, 0.22, 0.42), l = 0.42;
    var floor = dark ? [sheet, CARD] : [CARD, base1, base2, WHITE];
    function softOk(c) { return floor.every(function (b) { return ratio(c, b) >= 5; }); }
    while (l > 0.1 && !softOk(soft)) { l -= 0.01; soft = hsl(h1, 0.22, l); }
    var blob = (dark ? [hsl(h1, 0.7, 0.34), hsl(h2, 0.7, 0.32)].concat((spec.x || []).map(function (c) { return hsl(hex2hsl(c)[0], 0.7, 0.3); })) :
      t.map(function (h) { return hsl(h, 1, 0.84); }));
    while (blob.length < 5) blob.push(blob[blob.length - 2]);
    var rgb = hex2rgb(primary);
    return {
      primary: primary, accent: accent, deep: deep, ink: ink, soft: soft, tint: tint, blob: blob,
      base1: base1, base2: base2, sheet: sheet, dark: dark, h1: h1, h2: h2, card: CARD,
      glow: rgb.join(","), shadow: "rgba(" + hex2rgb(deep).join(",") + ",.2)",
      theme: dark ? hsl(h1, 0.42, 0.12) : base1
    };
  }

  var BG = ["aurora", "dots", "hearts", "stars", "clouds", "plain"];
  var FONTS = ["bubbly", "hand", "bold"];
  var SIZES = ["normal", "bigger", "biggest"];
  var MASCOTS = ["🦄", "🐱", "🐶", "🦋", "🌈", "⭐", "💖", "🐼", "🐰", "🌸", "🐬", "🐢", "🐥", "🍓", "🧁", "🎀", "👑", "🌙", "🐠", "🐻", "🐧", "💎", "🍭", "🦢"];
  var DEFAULTS = {
    palette: "bubblegum", custom: { a: "#ff6fb5", b: "#6fa8ff" }, bg: "aurora", speed: "slow",
    deco: { twinkle: true, hearts: true, sparkle: true, confetti: true },
    mascot: "auto", font: "bubbly", size: "normal", name: "Kid"
  };
  
  var UNLOCK_KEY = "kid.unlocks.v1";
  var KEYRE = /^[a-z][a-z0-9-]{1,23}$/;
  var PREMIUM_PALETTES = {}, PREMIUM_BG = {}, PREMIUM_BUDDIES = {};
  function ownedId(id) {
    if (!id) return true;
    try { var u = JSON.parse(window.localStorage.getItem(UNLOCK_KEY)); return !!(u && u.items && typeof u.items === "object" && u.items[id]); } catch (e) { return false; }
  }
  function strOk(v, n) { return typeof v === "string" && v.length > 0 && v.length <= n && !/[<>&"'`\\]/.test(v); }
  function registerPalette(key, spec, opts) {
    try {
      if (!KEYRE.test(String(key)) || PALETTES[key] || key === "custom" || PREMIUM_PALETTES[key]) return false;
      if (!spec || !strOk(spec.name, 30) || !isHex(spec.p) || !isHex(spec.q)) return false;
      var x = Array.isArray(spec.x) ? spec.x.filter(isHex).slice(0, 4) : [];
      PREMIUM_PALETTES[key] = { name: spec.name, emoji: strOk(spec.emoji, 8) ? spec.emoji : "\u2728", p: spec.p, q: spec.q, x: x, dark: !!spec.dark, unlock: (opts && opts.unlockId) || "th." + key };
      return true;
    } catch (e) { return false; }
  }
  
  function registerBackground(key, spec, opts) {
    try {
      if (!KEYRE.test(String(key)) || BG.indexOf(key) >= 0 || PREMIUM_BG[key]) return false;
      if (!spec || !strOk(spec.name, 30) || typeof spec.draw !== "function") return false;
      PREMIUM_BG[key] = { name: spec.name, emoji: strOk(spec.emoji, 8) ? spec.emoji : "\u2728", draw: spec.draw, unlock: (opts && opts.unlockId) || "bg." + key };
      return true;
    } catch (e) { return false; }
  }
  function registerBuddy(emoji, spec) {
    try {
      if (!strOk(emoji, 12) || MASCOTS.indexOf(emoji) >= 0 || PREMIUM_BUDDIES[emoji]) return false;
      PREMIUM_BUDDIES[emoji] = { name: (spec && strOk(spec.name, 30)) ? spec.name : "Buddy", unlock: spec && spec.unlockId };
      return !!PREMIUM_BUDDIES[emoji].unlock;
    } catch (e) { return false; }
  }
  function paletteOk(k) { return !!PALETTES[k] || k === "custom" || !!(PREMIUM_PALETTES[k] && ownedId(PREMIUM_PALETTES[k].unlock)); }
  function bgOk(k) { return BG.indexOf(k) >= 0 || !!(PREMIUM_BG[k] && ownedId(PREMIUM_BG[k].unlock)); }
  function buddyOk(m) { return MASCOTS.indexOf(m) >= 0 || !!(PREMIUM_BUDDIES[m] && ownedId(PREMIUM_BUDDIES[m].unlock)); }

  function copy(o) { return JSON.parse(JSON.stringify(o)); }
  function isHex(s) { return typeof s === "string" && /^#[0-9a-fA-F]{6}$/.test(s); }

  function clean(raw) {
    var s = copy(DEFAULTS);
    if (!raw || typeof raw !== "object") return s;
    if (paletteOk(raw.palette)) s.palette = raw.palette;
    if (raw.custom && isHex(raw.custom.a) && isHex(raw.custom.b)) s.custom = { a: raw.custom.a, b: raw.custom.b };
    if (bgOk(raw.bg)) s.bg = raw.bg;
    if (raw.speed === "none" || raw.speed === "slow") s.speed = raw.speed;
    if (raw.deco && typeof raw.deco === "object") ["twinkle", "hearts", "sparkle", "confetti"].forEach(function (k) { if (typeof raw.deco[k] === "boolean") s.deco[k] = raw.deco[k]; });
    if (raw.mascot === "auto" || buddyOk(raw.mascot)) s.mascot = raw.mascot;
    if (FONTS.indexOf(raw.font) >= 0) s.font = raw.font;
    if (SIZES.indexOf(raw.size) >= 0) s.size = raw.size;
    if (typeof raw.name === "string") s.name = raw.name.replace(/[<>&"'`\\]/g, "").replace(/\s+/g, " ").trim().slice(0, 20) || DEFAULTS.name;
    return s;
  }
  function load() {
    try { return clean(JSON.parse(window.localStorage.getItem(KEY))); } catch (e) { return clean(null); }
  }
  function save(s) { try { window.localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch (e) { return false; } }
  function specFor(s) {
    if (s.palette === "custom") return { name: "My colors", p: s.custom.a, q: s.custom.b, x: [mix(s.custom.a, s.custom.b, 0.5)] };
    return PALETTES[s.palette] || PREMIUM_PALETTES[s.palette] || PALETTES.bubblegum;
  }

  
  function svgUrl(svg) { return "url(\"data:image/svg+xml," + encodeURIComponent(svg) + "\")"; }
  function pattern(kind, d) {
    if (PREMIUM_BG[kind]) {
      try { return svgUrl(PREMIUM_BG[kind].draw({ c1: d.dark ? "#ffffff" : d.blob[0], c2: d.dark ? "#cfc6ff" : d.blob[1], c3: d.dark ? "#ffd9f2" : d.blob[2], o: d.dark ? ".18" : ".85", dark: d.dark })); } catch (e) { return "none"; }
    }
    var c1 = d.dark ? "#ffffff" : d.blob[0], c2 = d.dark ? "#cfc6ff" : d.blob[1], o = d.dark ? ".18" : ".85";
    if (kind === "dots") return svgUrl('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><circle cx="16" cy="16" r="7" fill="' + c1 + '" opacity="' + o + '"/><circle cx="48" cy="48" r="7" fill="' + c2 + '" opacity="' + o + '"/></svg>');
    if (kind === "hearts") return svgUrl('<svg xmlns="http://www.w3.org/2000/svg" width="90" height="90"><path d="M22 34c-9-7-14-12-14-18a8 8 0 0 1 14-5 8 8 0 0 1 14 5c0 6-5 11-14 18z" fill="' + c1 + '" opacity="' + o + '"/><path d="M68 80c-6-5-9-8-9-12a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 4-3 7-9 12z" fill="' + c2 + '" opacity="' + o + '"/></svg>');
    if (kind === "stars") return svgUrl('<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><path d="M24 8l4.4 9.8 10.6 1-8 7.2 2.4 10.4L24 30.6 14.6 36.4 17 26l-8-7.2 10.6-1z" fill="' + c1 + '" opacity="' + o + '"/><path d="M72 58l3 6.8 7.4.7-5.6 5 1.7 7.3-6.5-4-6.5 4 1.7-7.3-5.6-5 7.4-.7z" fill="' + c2 + '" opacity="' + o + '"/></svg>');
    if (kind === "clouds") {
      var cl = d.dark ? "#ffffff" : "#ffffff", co = d.dark ? ".14" : ".75";
      return svgUrl('<svg xmlns="http://www.w3.org/2000/svg" width="240" height="150"><g fill="' + cl + '" opacity="' + co + '"><circle cx="50" cy="40" r="16"/><circle cx="70" cy="32" r="20"/><circle cx="92" cy="42" r="15"/><rect x="34" y="40" width="72" height="17" rx="8"/><circle cx="170" cy="112" r="13"/><circle cx="188" cy="105" r="17"/><circle cx="206" cy="114" r="12"/><rect x="157" y="112" width="61" height="14" rx="7"/></g></svg>');
    }
    return "none";
  }

  
  var VARS = [];
  function motionOff(s) {
    var reduce = false;
    try { reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) {}
    return reduce || s.speed === "none";
  }
  function apply(s) {
    if (typeof document === "undefined") return null;
    s = s || load();
    var d = derive(specFor(s)), root = document.documentElement, st = root.style;
    function v(k, val) { st.setProperty(k, val); }
    v("--purple", d.primary); v("--pink", d.accent); v("--purple-deep", d.deep);
    v("--ink", d.ink); v("--ink-soft", d.soft); v("--card", d.card);
    v("--shadow-color", d.shadow); v("--fun-glow", d.glow);
    for (var i = 0; i < 6; i++) v("--fun-t" + (i + 1), d.tint[i]);
    for (var j = 0; j < 5; j++) v("--fun-b" + (j + 1), d.blob[j]);
    v("--fun-sheet", d.sheet);
    var base = "linear-gradient(165deg," + d.base1 + "," + d.base2 + ")";
    v("--fun-base", base); v("--page-bg", base);
    v("--fun-pattern", pattern(s.bg, d));
    v("--fun-tint-text", d.ink);
    root.setAttribute("data-fun", "1");
    root.classList.add("fun");
    root.setAttribute("data-fun-bg", s.bg);
    root.setAttribute("data-fun-bgx", PREMIUM_BG[s.bg] ? "1" : "0");
    root.setAttribute("data-fun-font", s.font);
    root.setAttribute("data-fun-size", s.size);
    root.setAttribute("data-fun-dark", d.dark ? "1" : "0");
    root.setAttribute("data-fun-motion", motionOff(s) ? "off" : "on");
    ["twinkle", "hearts", "sparkle", "confetti"].forEach(function (k) { root.setAttribute("data-fun-" + k, s.deco[k] ? "1" : "0"); });
    root.style.colorScheme = d.dark ? "light" : "light";
    var m = document.querySelector('meta[name="theme-color"]');
    if (!m && document.head) { m = document.createElement("meta"); m.setAttribute("name", "theme-color"); document.head.appendChild(m); }
    if (m) m.setAttribute("content", d.theme);
    return d;
  }


  
  var PREM = [
    ["cherry",   "Cherry Blossom",  "🌸", "#e4558f", "#f6a9d2", ["#ffe3f1", "#d8f3e4"]],
    ["blueberry","Blueberry Pie",   "🫐", "#5566f0", "#c27bff", ["#cfe0ff", "#ffd3ee"]],
    ["pepper",   "Peppermint Swirl","🍬", "#10a389", "#e9578d", ["#d9fff3", "#ffe0ef"]],
    ["lagoon",   "Mermaid Lagoon",  "🧜", "#0fa2b8", "#a56bff", ["#c4f5ef", "#e6d4ff"]],
    ["grape",    "Grape Soda",      "🍇", "#8a4cf5", "#3fa6ff", ["#e2d3ff", "#c9ecff"]],
    ["meadow",   "Spring Meadow",   "🌷", "#3aa968", "#ee69ae", ["#d9f7e3", "#ffd9ec"]],
    ["lavender", "Lavender Fields", "💜", "#8672e2", "#6fc3e6", ["#e5deff", "#d5f1fb"]],
    ["pearl",    "Twilight Pearl",  "🔮", "#7aa9ff", "#c58cff", ["#4ad2ff", "#8f6bff"], true],
    ["galaxy",   "Candy Galaxy",    "🌌", "#b98cff", "#ff78d2", ["#4fd0ff", "#7a5cff", "#ffe56b"], true]
  ];
  PREM.forEach(function (a) { registerPalette(a[0], { name: a[1], emoji: a[2], p: a[3], q: a[4], x: a[5], dark: !!a[6] }); });

  function svgWrap(w, h, inner) { return '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '">' + inner + "</svg>"; }
  registerBackground("stripes", { name: "Candy Stripes", emoji: "🍭", draw: function (c) {
    return svgWrap(60, 60, '<g opacity="' + c.o + '"><path d="M-10 70L70 -10L80 0L0 80z" fill="' + c.c1 + '"/><path d="M20 90L90 20L100 30L30 100z" fill="' + c.c2 + '"/><path d="M-40 40L40 -40L50 -30L-30 50z" fill="' + c.c2 + '"/></g>'); } });
  registerBackground("butterflies", { name: "Butterfly Garden", emoji: "🦋", draw: function (c) {
    function bf(x, y, k, col) { return '<g transform="translate(' + x + " " + y + ") scale(" + k + ')" fill="' + col + '"><ellipse cx="-9" cy="-6" rx="9" ry="12" transform="rotate(-20 -9 -6)"/><ellipse cx="9" cy="-6" rx="9" ry="12" transform="rotate(20 9 -6)"/><ellipse cx="-7" cy="9" rx="6" ry="8" transform="rotate(20 -7 9)"/><ellipse cx="7" cy="9" rx="6" ry="8" transform="rotate(-20 7 9)"/><rect x="-1.5" y="-9" width="3" height="22" rx="1.5"/></g>'; }
    return svgWrap(120, 120, '<g opacity="' + c.o + '">' + bf(30, 32, 1, c.c1) + bf(88, 88, 0.8, c.c2) + bf(92, 24, 0.5, c.c3) + "</g>"); } });
  registerBackground("daisies", { name: "Daisy Meadow", emoji: "🌼", draw: function (c) {
    function dz(x, y, k, col, mid) { var pet = ""; for (var i = 0; i < 8; i++) pet += '<ellipse cx="0" cy="-11" rx="4.5" ry="9" transform="rotate(' + i * 45 + ')"/>'; return '<g transform="translate(' + x + " " + y + ") scale(" + k + ')"><g fill="' + col + '">' + pet + '</g><circle r="6" fill="' + mid + '"/></g>'; }
    return svgWrap(110, 110, '<g opacity="' + c.o + '">' + dz(28, 30, 1, c.c1, c.c3) + dz(82, 78, 0.8, c.c2, c.c3) + "</g>"); } });
  registerBackground("gems", { name: "Sparkle Gems", emoji: "💎", draw: function (c) {
    function gm(x, y, k, col) { return '<path transform="translate(' + x + " " + y + ") scale(" + k + ')" d="M0 -14L12 -4L0 14L-12 -4z" fill="' + col + '"/>'; }
    return svgWrap(80, 80, '<g opacity="' + c.o + '">' + gm(20, 22, 1, c.c1) + gm(58, 58, 0.8, c.c2) + gm(60, 16, 0.4, c.c3) + "</g>"); } });
  registerBackground("bubbles", { name: "Bubble Pop", emoji: "🫧", draw: function (c) {
    return svgWrap(110, 110, '<g opacity="' + c.o + '" fill="none" stroke-width="5"><circle cx="30" cy="34" r="20" stroke="' + c.c1 + '"/><circle cx="82" cy="70" r="14" stroke="' + c.c2 + '"/><circle cx="76" cy="20" r="7" stroke="' + c.c3 + '"/><circle cx="26" cy="88" r="8" stroke="' + c.c3 + '"/></g>'); } });
  [["🦩", "Flamingo", "bd.flamingo"], ["🦦", "Otter", "bd.otter"], ["🦔", "Hedgehog", "bd.hedgehog"], ["🐳", "Whale", "bd.whale"], ["🦥", "Sloth", "bd.sloth"],
   ["🐨", "Koala", "bd.koala"], ["🐹", "Hamster", "bd.hamster"], ["🧚", "Fairy", "bd.fairy"], ["🦜", "Parrot", "bd.parrot"], ["🐉", "Dragon", "bd.dragon"]]
    .forEach(function (a) { registerBuddy(a[0], { name: a[1], unlockId: a[2] }); });

  
  function applyNow(s) { try { save(s); apply(s); } catch (e) {} try { window.dispatchEvent(new window.CustomEvent("kid:fun")); } catch (e) {} }
  function equipPalette(key) {
    var p = PREMIUM_PALETTES[key]; if (!p) return { ok: false, reason: "unknown" };
    if (!ownedId(p.unlock)) return { ok: false, reason: "not_owned" };
    var s = load(); s.palette = key; applyNow(s); return { ok: true };
  }
  function equipBackground(key) {
    var b = PREMIUM_BG[key]; if (!b) return { ok: false, reason: "unknown" };
    if (!ownedId(b.unlock)) return { ok: false, reason: "not_owned" };
    var s = load(); s.bg = key; applyNow(s); return { ok: true };
  }
  function equipBuddy(emoji) {
    var b = PREMIUM_BUDDIES[emoji]; if (!b) return { ok: false, reason: "unknown" };
    if (!ownedId(b.unlock)) return { ok: false, reason: "not_owned" };
    var s = load(); s.mascot = emoji; applyNow(s); return { ok: true };
  }
  
  function unequip(what) {
    var s = load();
    if (what === "palette") s.palette = DEFAULTS.palette; else if (what === "background") s.bg = DEFAULTS.bg; else if (what === "buddy") s.mascot = DEFAULTS.mascot; else return { ok: false, reason: "unknown" };
    applyNow(s); return { ok: true };
  }
  function listPremium() {
    var s = load(), out = { palettes: [], backgrounds: [], buddies: [] }, k;
    for (k in PREMIUM_PALETTES) out.palettes.push({ key: k, name: PREMIUM_PALETTES[k].name, emoji: PREMIUM_PALETTES[k].emoji, unlock: PREMIUM_PALETTES[k].unlock, owned: ownedId(PREMIUM_PALETTES[k].unlock), on: s.palette === k, dark: PREMIUM_PALETTES[k].dark });
    for (k in PREMIUM_BG) out.backgrounds.push({ key: k, name: PREMIUM_BG[k].name, emoji: PREMIUM_BG[k].emoji, unlock: PREMIUM_BG[k].unlock, owned: ownedId(PREMIUM_BG[k].unlock), on: s.bg === k });
    for (k in PREMIUM_BUDDIES) out.buddies.push({ emoji: k, name: PREMIUM_BUDDIES[k].name, unlock: PREMIUM_BUDDIES[k].unlock, owned: ownedId(PREMIUM_BUDDIES[k].unlock), on: s.mascot === k });
    return out;
  }
  
  function previewFor(key) { var sp = PALETTES[key] || PREMIUM_PALETTES[key]; return sp ? derive(sp) : null; }
  function backgroundPreview(key, paletteKey) {
    var d = previewFor(paletteKey || "bubblegum"); if (!d || !PREMIUM_BG[key]) return "none";
    return pattern(key, d);
  }

  var api = {
    KEY: KEY, PALETTES: PALETTES, ORDER: ORDER, BG: BG, FONTS: FONTS, SIZES: SIZES, MASCOTS: MASCOTS, DEFAULTS: DEFAULTS,
    GLOSS: GLOSS, clamp: clamp, hex2hsl: hex2hsl, hsl: hsl, ratio: ratio, mix: mix, derive: derive, specFor: specFor,
    load: load, save: save, clean: clean, apply: apply, motionOff: motionOff, strongColor: strongColor, copy: copy, isHex: isHex,
    PREMIUM_PALETTES: PREMIUM_PALETTES, PREMIUM_BG: PREMIUM_BG, PREMIUM_BUDDIES: PREMIUM_BUDDIES,
    registerPalette: registerPalette, registerBackground: registerBackground, registerBuddy: registerBuddy,
    equipPalette: equipPalette, equipBackground: equipBackground, equipBuddy: equipBuddy, unequip: unequip, listPremium: listPremium,
    isOwned: ownedId, previewFor: previewFor, backgroundPreview: backgroundPreview, pattern: pattern
  };
  if (typeof window !== "undefined") window.KidFun = api;
  try { apply(load()); } catch (e) {}
})();
