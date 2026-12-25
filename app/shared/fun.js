
(function () {
  "use strict";
  var F = window.KidFun;
  if (!F || window.__kidFunLoaded) return;
  window.__kidFunLoaded = true;
  var root = document.documentElement;
  var S = F.load();
  var path = location.pathname;
  var isPortal = !!document.getElementById("portal") || path === "/" || path === "/index.html";
  var isGame = path.indexOf("/dress-to-impress") === 0;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function rnd(seed) { var s = seed; return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  function motionOff() { return root.getAttribute("data-fun-motion") === "off"; }

  function init() {
    if (isGame && document.body) document.body.classList.add("fun-game");
    buildBackground();
    buildFx();
    decoratePage();
    buildUi();
    wireEvents();
    syncGreeting();
  }

  
  function buildBackground() {
    var bg = el("div"); bg.id = "fun-bg"; bg.setAttribute("aria-hidden", "true");
    for (var i = 1; i <= 5; i++) bg.appendChild(el("span", "blob b" + i));
    bg.appendChild(el("span", "pat"));
    var r = rnd(4242), k;
    for (k = 0; k < 14; k++) {
      var t = el("span", "tw", k % 4 === 0 ? "✦" : (k % 4 === 1 ? "✧" : (k % 4 === 2 ? "✦" : "·")));
      t.style.cssText = "--x:" + Math.round(r() * 96) + "%;--y:" + Math.round(r() * 92) + "%;--s:" + Math.round(10 + r() * 12) + "px;--t:" + (2.8 + r() * 3).toFixed(1) + "s;--dl:-" + (r() * 5).toFixed(1) + "s";
      bg.appendChild(t);
    }
    for (k = 0; k < 7; k++) {
      var h = el("span", "ht", k % 3 === 0 ? "♥" : (k % 3 === 1 ? "♡" : "♥"));
      h.style.cssText = "--x:" + Math.round(5 + r() * 88) + "%;--y:" + Math.round(10 + r() * 80) + "%;--s:" + Math.round(14 + r() * 12) + "px;--t:" + (16 + r() * 14).toFixed(0) + "s;--dl:-" + (r() * 20).toFixed(0) + "s";
      bg.appendChild(h);
    }
    root.appendChild(bg);
  }

  
  var fx;
  function buildFx() { fx = el("div"); fx.id = "fun-fx"; fx.setAttribute("aria-hidden", "true"); root.appendChild(fx); }
  function burst(x, y, n, confetti) {
    if (motionOff() || !fx) return;
    var cs = [S.palette ? getComputedStyle(root).getPropertyValue("--pink") : "#ff5fa8", getComputedStyle(root).getPropertyValue("--purple"), "#ffd329", "#31b9ff", "#45bf76", "#ff85bb"];
    var glyphs = ["✦", "✧", "★", "♥"];
    for (var i = 0; i < n; i++) {
      var p = el("i", confetti ? "cf" : "", confetti ? "" : glyphs[i % glyphs.length]);
      var a = Math.random() * Math.PI * 2, d = (confetti ? 70 : 34) + Math.random() * (confetti ? 120 : 40);
      p.style.cssText = "--x:" + x + "px;--y:" + y + "px;--dx:" + Math.round(Math.cos(a) * d) + "px;--dy:" + Math.round(Math.sin(a) * d + (confetti ? 40 : 0)) + "px;--r:" + Math.round(Math.random() * 360 - 180) + "deg;--c:" + cs[i % cs.length].trim() + ";--s:" + Math.round(10 + Math.random() * 10) + "px";
      fx.appendChild(p);
      (function (n2) { setTimeout(function () { if (n2.parentNode) n2.parentNode.removeChild(n2); }, confetti ? 1200 : 850); })(p);
    }
    while (fx.childNodes.length > 60) fx.removeChild(fx.firstChild);
  }
  window.KidFun.burst = burst;
  window.KidFun.confetti = function () { if (S.deco.confetti) burst(innerWidth / 2, innerHeight / 3, 28, true); };

  
  var DEFAULT_MASCOT = { chores: "🌟", reading: "🦉", study: "🦄", schedule: "⏰", room: "🧸", needs: "🛍️", nova: "🐾", family: "🏡", journal: "🌙",
    coloring: "🖍️", "fidget-trade": "🌀", "slime-maker": "🫧", "book-maker": "📖", "dress-to-impress": "👗", videos: "🎬" };
  var EMOJI_START = /^\s*(?:\p{Extended_Pictographic}|[☀-➿])/u;
  var headObs = null, headEl = null;
  function pageKey() { return (path.split("/")[1] || ""); }
  function mascotFor(h) {
    if (S.mascot !== "auto") return S.mascot;
    var d = DEFAULT_MASCOT[pageKey()];
    if (!d || EMOJI_START.test(h.textContent || "")) return "";
    return d;
  }
  function placeMascot() {
    if (!headEl) return;
    if (headObs) headObs.disconnect();
    var old = headEl.querySelector(".fun-mascot"); if (old) old.remove();
    var m = mascotFor(headEl);
    if (m) { var s = el("span", "fun-mascot", m); s.setAttribute("aria-hidden", "true"); headEl.appendChild(s); }
    if (headObs) headObs.observe(headEl, { childList: true });
  }
  function decoratePage() {
    var body = document.body;
    if (!isPortal) {
      var hs = document.querySelectorAll("body h1");
      for (var i = 0; i < hs.length; i++) if (hs[i].offsetParent !== null && !hs[i].closest("dialog")) { headEl = hs[i]; break; }
      if (headEl && !headEl.classList.contains("fun-greeting")) {
        headObs = new MutationObserver(function () { placeMascot(); });
        placeMascot();
      }
      if (!document.querySelector('a[href="/index.html"], a[href="../"], a[href="/index.html"]')) {
        var a = el("a", "fun-home", "Home"); a.href = "/"; a.setAttribute("aria-label", "Back to My home page");
        if (isGame) { var f = el("div", "fun-homefloat"); f.appendChild(a); body.appendChild(f); }
        else { var bar = el("div", "fun-homebar"); bar.appendChild(a); body.insertBefore(bar, body.firstChild); }
      }
    } else {
      var tiles = document.querySelectorAll(".kid-tile");
      for (var j = 0; j < tiles.length; j++) { tiles[j].style.setProperty("--i", j); tiles[j].classList.add("fun-in"); }
      var grid = document.querySelector(".kid-tiles");
      if (grid && !document.querySelector(".fun-divider")) { var dv = el("div", "fun-divider", "✦ ♥ ✦"); dv.setAttribute("aria-hidden", "true"); grid.parentNode.insertBefore(dv, grid); }
    }
    if (!isGame) body.appendChild(el("div", "fun-gap"));
  }
  function syncGreeting() {
    var n = document.querySelectorAll("[data-fun-name]");
    for (var i = 0; i < n.length; i++) n[i].textContent = S.name;
  }

  
  var ui, sh;
  var CSS = [
    ":host{all:initial}",
    "*{box-sizing:border-box;font-family:var(--font,system-ui,sans-serif)}",
    "button{font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}",
    ".scrim{position:fixed;inset:0;background:rgba(40,25,70,.42);z-index:2147483060;display:none}",
    ".panel{position:fixed;z-index:2147483070;left:0;right:0;bottom:0;max-height:92vh;overflow:auto;display:none;background:#fffdf8;color:var(--ink);border-radius:28px 28px 0 0;padding:0 16px 22px;box-shadow:0 -12px 40px rgba(var(--fun-glow),.35);overscroll-behavior:contain}",
    ".open .scrim,.open .panel{display:block}",
    "@media(min-width:700px){.panel{left:50%;right:auto;bottom:50%;transform:translate(-50%,50%);width:600px;max-height:88vh;border-radius:30px}}",
    ".top{position:sticky;top:0;z-index:2;background:#fffdf8;padding:14px 0 10px;display:flex;align-items:center;gap:10px}",
    ".top h2{margin:0;flex:1;font:700 24px var(--fun-display,var(--font));color:var(--purple-deep)}",
    ".x{width:48px;height:48px;border-radius:50%;border:2px solid var(--purple-deep);background:#fff;color:var(--purple-deep);font-size:22px;font-weight:700}",
    ".pv{border-radius:22px;padding:14px;background:var(--fun-base);border:2px solid #fff;box-shadow:inset 0 0 0 2px rgba(var(--fun-glow),.15);margin-bottom:6px;overflow:hidden}",
    ".pvh{background:rgba(255,255,255,.92);border-radius:18px;padding:10px 14px;font:700 clamp(22px,6vw,30px) var(--fun-display);color:var(--purple-deep);display:flex;align-items:center;gap:8px;box-shadow:0 6px 16px rgba(var(--fun-glow),.2)}",
    ".pvh .m{font-size:1.1em}.pvb{display:flex;gap:10px;margin-top:10px;flex-wrap:wrap}",
    ".pb{min-height:48px;padding:0 18px;border-radius:18px;border:2px solid #fff;font-weight:700;font-size:16px;color:#fff;box-shadow:0 4px 0 rgba(var(--fun-glow),.3);background-image:linear-gradient(180deg,rgba(255,255,255,.16),rgba(255,255,255,0) 60%)}",
    ".pb.a{background-color:var(--purple)}.pb.b{background-color:var(--pink)}.pb.c{background-color:#fff;color:var(--purple-deep);border-color:var(--purple-deep)}",
    ".pvt{margin-top:10px;border-radius:16px;padding:10px 12px;background:linear-gradient(155deg,var(--fun-t1),var(--fun-t2));color:var(--ink);font-weight:600;font-size:16px}",
    "h3{margin:20px 0 8px;font:700 19px var(--fun-display,var(--font));color:var(--purple-deep)}h3::before{content:'✦ ';color:var(--pink)}",
    ".row{display:flex;flex-wrap:wrap;gap:8px}",
    ".chip{min-height:48px;min-width:48px;padding:6px 14px;border-radius:16px;border:3px solid #e4d9f6;background:#fff;color:var(--ink);font-weight:600;font-size:16px;display:inline-flex;align-items:center;gap:8px;transition:transform .15s cubic-bezier(.34,1.7,.5,1)}",
    ".chip:active{transform:scale(.93)}.chip[aria-pressed=true]{border-color:var(--purple);background:#f4efff;box-shadow:0 0 0 3px rgba(var(--fun-glow),.25)}",
    ".sw{width:30px;height:30px;border-radius:50%;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.25);flex:none}",
    ".pal{flex:1 1 140px;justify-content:flex-start}",
    ".grid{display:grid;grid-template-columns:repeat(6,1fr);gap:8px}.grid .chip{justify-content:center;font-size:26px;padding:0;min-height:52px}",
    ".cust{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:10px;padding:12px;border-radius:16px;background:#f7f3ff}",
    ".cust input[type=color]{width:64px;height:52px;border:3px solid #fff;border-radius:14px;padding:0;background:#fff;box-shadow:0 2px 6px rgba(0,0,0,.2)}",
    ".cust small{flex-basis:100%;color:var(--ink-soft);font-size:14px}",
    ".tg{width:100%;justify-content:space-between}.tg .dot{width:46px;height:28px;border-radius:999px;background:#d9cdf3;position:relative;flex:none}",
    ".tg .dot::after{content:'';position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.3);transition:transform .15s}",
    ".tg[aria-pressed=true] .dot{background:var(--purple)}.tg[aria-pressed=true] .dot::after{transform:translateX(18px)}",
    ".decos{display:grid;grid-template-columns:1fr 1fr;gap:8px}",
    "input.nm{width:100%;min-height:52px;border-radius:16px;border:3px solid #e4d9f6;padding:0 14px;font:600 20px var(--font);color:var(--ink);background:#fff}",
    "input.nm:focus,button:focus-visible,input[type=color]:focus-visible{outline:3px solid var(--pink);outline-offset:2px}",
    ".foot{display:flex;gap:10px;flex-wrap:wrap;margin-top:22px}.foot button{flex:1 1 150px;min-height:56px;border-radius:18px;border:2px solid #fff;font-weight:700;font-size:17px;color:#fff;box-shadow:0 4px 0 rgba(var(--fun-glow),.3)}",
    ".sur{background:linear-gradient(135deg,var(--purple),var(--pink))}.rst{background:#fff;color:var(--purple-deep)!important;border-color:var(--purple-deep)!important}",
    ".toast{position:sticky;bottom:6px;margin-top:12px;text-align:center;font-weight:700;color:var(--purple-deep);min-height:24px}",
    "@media(prefers-reduced-motion:reduce){*{transition:none!important}}"
  ].join("");

  function chip(k, v, label, cls, extra) {
    return '<button type="button" class="chip ' + (cls || "") + '" data-k="' + k + '" data-v="' + v + '" aria-pressed="false">' + (extra || "") + label + "</button>";
  }
  function buildUi() {
    ui = el("div"); ui.id = "fun-ui"; root.appendChild(ui);
    sh = ui.attachShadow({ mode: "closed" }); // closed: other pages' scripts and tests never match the panel's buttons
    window.KidFun._sh = sh;
    var h = "<style>" + CSS + "</style><div class='wrap'><div class='scrim'></div>" +
      "<section class='panel' role='dialog' aria-modal='true' aria-label='Make it mine' tabindex='-1'><div class='top'><h2>✨ Make it mine</h2><button class='x' type='button' aria-label='Close'>✕</button></div>" +
      "<div class='pv' aria-hidden='true'><div class='pvh'><span class='nm2'>Hi Kid!</span><span class='m'>🦄</span></div><div class='pvb'><span class='pb a'>Press me</span><span class='pb b'>Sparkle</span><span class='pb c'>Maybe</span></div><div class='pvt'>This is how words will look. 💖</div></div>";
    h += "<h3>Colors</h3><div class='row'>";
    F.ORDER.forEach(function (k) {
      var d = F.derive(F.PALETTES[k]);
      var sw = "<span class='sw' style='background:linear-gradient(135deg," + (d.dark ? "#1b1640" : d.primary) + "," + d.accent + ")'></span>";
      h += chip("palette", k, F.PALETTES[k].name, "pal", sw);
    });
    h += chip("palette", "custom", "Pick my colors", "pal", "<span class='sw' id='csw'></span>") + "</div>";
    h += "<div id='xpal'></div><div class='cust' id='cust' hidden><label>Color 1 <input type='color' id='ca' aria-label='First color'></label><label>Color 2 <input type='color' id='cb' aria-label='Second color'></label><small>I'll make them easy to read for you. ✨</small></div>";
    h += "<h3>Background</h3><div class='row'>" + chip("bg", "aurora", "Aurora", "", "✨ ") + chip("bg", "dots", "Polka dots", "", "⚪ ") + chip("bg", "hearts", "Hearts", "", "💗 ") +
      chip("bg", "stars", "Stars", "", "⭐ ") + chip("bg", "clouds", "Clouds", "", "☁️ ") + chip("bg", "plain", "Plain", "", "🎀 ") + "</div>";
    h += "<div id='xbg'></div><h3>Moving things</h3><div class='row'>" + chip("speed", "slow", "Slow and dreamy", "", "🐌 ") + chip("speed", "none", "Hold still", "", "🧊 ") + "</div>";
    h += "<h3>Sparkly extras</h3><div class='decos'>" + [["twinkle", "Twinkling stars"], ["hearts", "Floating hearts"], ["sparkle", "Sparkle taps"], ["confetti", "Confetti"]]
      .map(function (a) { return "<button type='button' class='chip tg' data-k='deco' data-v='" + a[0] + "' aria-pressed='false'><span>" + a[1] + "</span><span class='dot'></span></button>"; }).join("") + "</div>";
    h += "<h3>My buddy</h3><div class='row'>" + chip("mascot", "auto", "A different buddy on each page", "", "🎲 ") + "</div><div class='grid' style='margin-top:8px'>" +
      F.MASCOTS.map(function (m) { return chip("mascot", m, m, "", ""); }).join("") + "</div>";
    h += "<div id='xbud'></div><h3>Title style</h3><div class='row'>" + chip("font", "bubbly", "Round and bubbly", "", "") + chip("font", "hand", "Handwriting", "", "") + chip("font", "bold", "Bold", "", "") + "</div>";
    h += "<h3>Word size</h3><div class='row'>" + chip("size", "normal", "Normal", "", "") + chip("size", "bigger", "Bigger", "", "") + chip("size", "biggest", "Biggest", "", "") + "</div>";
    h += "<h3>My name</h3><input class='nm' id='nm' maxlength='20' autocomplete='off' aria-label='My name' placeholder='Kid'>";
    h += "<div class='foot'><button type='button' class='sur' data-act='surprise'>🎁 Surprise me!</button><button type='button' class='rst' data-act='reset'>↩ Original look</button></div><div class='toast' aria-live='polite'></div></section></div>";
    sh.innerHTML = h;
    syncUi();
    window.KidFun.openSettings = openPanel;
  }
  var q = function (s) { return sh.querySelector(s); };

  
  function renderPremium() {
    if (!F.listPremium) return;
    var L = F.listPremium(), pal = q("#xpal"), bg = q("#xbg"), bud = q("#xbud");
    if (!pal || !bg || !bud) return;
    var any = false, hp = "", hb = "", hm = "";
    L.palettes.forEach(function (p) {
      if (!p.owned) return; any = true;
      var d = F.derive(F.PREMIUM_PALETTES[p.key]);
      hp += chip("palette", p.key, p.name, "pal", "<span class='sw' style='background:linear-gradient(135deg," + (d.dark ? "#1b1640" : d.primary) + "," + d.accent + ")'></span>");
    });
    L.backgrounds.forEach(function (b) { if (!b.owned) return; any = true; hb += chip("bg", b.key, b.name, "", b.emoji + " "); });
    L.buddies.forEach(function (m) { if (!m.owned) return; any = true; hm += chip("mascot", m.emoji, m.emoji, "", ""); });
    pal.innerHTML = hp ? "<h3>From my shop: colors</h3><div class='row'>" + hp + "</div>" : "";
    bg.innerHTML = hb ? "<h3>From my shop: backgrounds</h3><div class='row'>" + hb + "</div>" : "";
    bud.innerHTML = hm ? "<h3>From my shop: buddies</h3><div class='grid'>" + hm + "</div>" : "";
    void any;
  }
  function syncUi() {
    renderPremium();
    var d = F.derive(F.specFor(S));
    Array.prototype.forEach.call(sh.querySelectorAll("[data-k]"), function (b) {
      var k = b.getAttribute("data-k"), v = b.getAttribute("data-v"), on;
      if (k === "deco") on = !!S.deco[v]; else on = S[k] === v;
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    var c = q("#cust"); c.hidden = S.palette !== "custom";
    q("#ca").value = S.custom.a; q("#cb").value = S.custom.b;
    q("#csw").style.background = "linear-gradient(135deg," + S.custom.a + "," + S.custom.b + ")";
    var nm = q("#nm"); if (sh.activeElement !== nm) nm.value = S.name;
    q(".nm2").textContent = "Hi " + S.name + "!";
    var mm = S.mascot === "auto" ? "🦄" : S.mascot; q(".pvh .m").textContent = mm;
    void d;
  }
  function commit() { F.save(S); F.apply(S); syncUi(); placeMascot(); syncGreeting(); }
  function toast(t) { var e = q(".toast"); if (e) { e.textContent = t; clearTimeout(toast.t); toast.t = setTimeout(function () { e.textContent = ""; }, 2600); } }

  function randomSurprise() {
    var pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };
    if (Math.random() < 0.3) {
      var h = Math.random() * 360, h2 = (h + 60 + Math.random() * 180) % 360;
      S.palette = "custom"; S.custom = { a: F.hsl(h, 0.8, 0.6), b: F.hsl(h2, 0.8, 0.65) };
    } else S.palette = pick(F.ORDER);
    S.bg = pick(F.BG); S.mascot = pick(F.MASCOTS); S.font = pick(F.FONTS);
    commit();
    if (S.deco.confetti) window.KidFun.confetti();
    toast("Ta-da! ✨ Tap Surprise me again for more.");
  }

  function openPanel() { S = F.load(); syncUi(); q(".wrap").classList.add("open"); var p = q(".panel"); p.scrollTop = 0; p.focus(); }
  function closePanel() { q(".wrap").classList.remove("open"); }

  function wireEvents() {
    sh.addEventListener("click", function (e) {
      var t = e.target.closest ? e.target.closest("button") : null; if (!t) return;
      if (t.classList.contains("x")) { closePanel(); return; }
      var act = t.getAttribute("data-act");
      if (act === "surprise") { randomSurprise(); return; }
      if (act === "reset") { S = F.clean(null); commit(); toast("Back to the original look. 💖"); return; }
      var k = t.getAttribute("data-k"), v = t.getAttribute("data-v"); if (!k) return;
      if (k === "deco") S.deco[v] = !S.deco[v]; else S[k] = v;
      commit();
    });
    sh.addEventListener("click", function (e) { if (e.target.classList && e.target.classList.contains("scrim")) closePanel(); });
    var busy = false;
    function colorIn(which) { return function (e) { S.custom[which] = e.target.value; S.palette = "custom"; if (!busy) { busy = true; requestAnimationFrame(function () { busy = false; commit(); }); } }; }
    q("#ca").addEventListener("input", colorIn("a")); q("#cb").addEventListener("input", colorIn("b"));
    q("#nm").addEventListener("input", function (e) { S.name = F.clean({ name: e.target.value }).name; if (!e.target.value.trim()) S.name = F.DEFAULTS.name; F.save(S); syncGreeting(); q(".nm2").textContent = "Hi " + S.name + "!"; });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closePanel(); });

    
    document.addEventListener("pointerdown", function (e) {
      if (!S.deco.sparkle) return;
      var t = (e.composedPath && e.composedPath()[0]) || e.target;
      if (!t || !t.closest) return;
      if (t.closest("button, a, [role=button], .kid-tile, summary, label, .chip")) burst(e.clientX, e.clientY, 9, false);
    }, true);
    
    var last = 0;
    try {
      new MutationObserver(function (list) {
        if (!S.deco.confetti || motionOff()) return;
        for (var i = 0; i < list.length; i++) {
          var t = list[i].target;
          if (t.classList && (t.classList.contains("kid-celebrate") || t.classList.contains("celebrate")) && Date.now() - last > 2500) { last = Date.now(); window.KidFun.confetti(); break; }
        }
      }).observe(document.body, { attributes: true, attributeFilter: ["class"], subtree: true });
    } catch (e) {}

    document.addEventListener("visibilitychange", function () { root.classList.toggle("fun-paused", document.hidden); });
    window.addEventListener("kid:fun", function () { S = F.load(); syncUi(); placeMascot(); syncGreeting(); });
    window.addEventListener("storage", function (e) { if (e.key === F.KEY) { S = F.load(); F.apply(S); syncUi(); placeMascot(); syncGreeting(); } });
    try {
      var mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      var onmq = function () { F.apply(S); };
      if (mq.addEventListener) mq.addEventListener("change", onmq); else if (mq.addListener) mq.addListener(onmq);
    } catch (e) {}
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
