// The sparkles from the Treasure Chest, worn over the doll. Same save as before: kid.dress.sparkle.v1.
(function () {
  "use strict";
  var KEY = "kid.dress.sparkle.v1";
  var K, U, C;
  // Where each one starts, on her head in the doll's own measures (her head's middle is y 1.56, its top 1.9),
  // and its size in head widths. It stays there as she moves until it is dragged; then it stays where it was put.
  var WORN = {
    "sp.crown": [0, 2.02, 0, 0.8], "sp.hat": [0, 2.1, 0, 0.85], "sp.halo": [0, 2.2, 0, 0.55], "sp.horn": [0, 2.1, 0.05, 0.6], "sp.rainbow": [0, 2.12, -0.1, 1.3],
    "sp.shades": [0, 1.54, 0.34, 0.9], "sp.bow": [0.24, 1.88, 0.12, 0.6], "sp.flowers": [-0.24, 1.86, 0.12, 0.42], "sp.butterfly": [0.5, 1.95, 0, 0.45],
    "sp.pearls": [0, 1.08, 0.12, 0.6], "sp.gem": [-0.14, 0.92, 0.12, 0.26], "sp.star": [0.66, 0.7, 0.05, 0.5], "sp.wand": [0.66, 0.7, 0.05, 0.55], "sp.wings": [-0.5, 0.95, -0.1, 0.6]
  };
  var ON_TOP = ["sp.crown", "sp.hat", "sp.halo", "sp.horn", "sp.rainbow"];
  function put(p) { return typeof p.x === "number" && typeof p.y === "number"; }
  function load(src) { return new Promise(function (res) { var s = document.createElement("script"); s.src = src; s.onload = function () { res(); }; s.onerror = function () { res(); }; document.head.appendChild(s); }); }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function read() { try { var v = JSON.parse(localStorage.getItem(KEY)); if (v && Array.isArray(v.placed)) return v; } catch (e) {} return { placed: [], glow: "" }; }
  function write(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }

  function init() {
    K = window.KidShopCatalog; U = window.KidUnlocks; C = window.KidCoins; if (!K || !U) return;
    var state = read(), sel = -1, layer, bar, panel, glowEl;
    var st = el("style"); st.textContent =
      "#hd-layer{position:fixed;inset:0;pointer-events:none;z-index:900}" +
      ".hd-item{position:absolute;pointer-events:auto;touch-action:none;cursor:grab;user-select:none;-webkit-user-select:none;line-height:1;transform:translate(-50%,-50%);filter:drop-shadow(0 2px 3px rgba(0,0,0,.4))}" +
      ".hd-item.sel{outline:3px dashed #fff;outline-offset:4px;border-radius:12px}" +
      "#hd-glow{position:fixed;inset:0;pointer-events:none;z-index:850}" +
      "#hd-glow.rb{animation:hd-hue 6s linear infinite}@keyframes hd-hue{to{filter:hue-rotate(360deg)}}" +
      "@media (prefers-reduced-motion:reduce){#hd-glow.rb{animation:none}}" +
      "#hd-open{position:fixed;left:8px;bottom:78px;z-index:2147482000;min-height:44px;padding:4px 14px;border:3px solid #38245c;border-radius:999px;background:#ffd329;color:#38245c;font:900 15px system-ui,sans-serif;cursor:pointer}" +
      "#hd-panel{position:fixed;left:8px;bottom:130px;z-index:2147482000;width:min(360px,calc(100vw - 16px));max-height:52vh;overflow:auto;padding:10px;border:3px solid #fff;border-radius:18px;background:#fffdf8;color:#29233b;font:700 14px system-ui,sans-serif;display:none;box-shadow:0 6px 0 rgba(57,35,98,.3)}" +
      "#hd-panel.open{display:block}#hd-panel h3{margin:6px 0;font-size:15px}" +
      "#hd-panel .g{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}" +
      "#hd-panel button.it{min-height:64px;padding:2px;border:3px solid #fff;border-radius:12px;background:#f1ebff;font:800 11px system-ui,sans-serif;color:#29233b;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center}" +
      "#hd-panel button.it .e{font-size:28px;line-height:1.1}" +
      "#hd-panel button.it.locked{filter:grayscale(1);opacity:.55;background:#ddd}" +
      "#hd-panel button.it.on{border-color:#45bf76}" +
      "#hd-bar{position:fixed;left:50%;bottom:140px;transform:translateX(-50%);z-index:2147482000;display:none;gap:6px}" +
      "#hd-bar.show{display:flex}#hd-bar button{min-width:48px;min-height:48px;border:3px solid #38245c;border-radius:14px;background:#fff;font-size:20px;cursor:pointer}" +
      "#hd-msg{margin:6px 0;font-weight:800;color:#6b5f8a}";
    document.head.appendChild(st);
    layer = el("div"); layer.id = "hd-layer"; document.body.appendChild(layer);
    glowEl = el("div"); glowEl.id = "hd-glow"; document.body.appendChild(glowEl);

    function applyGlow() {
      var g = K.find(K.GLOWS, state.glow);
      if (!g || !U.has(g.id)) { glowEl.style.boxShadow = "none"; glowEl.className = ""; return; }
      var c = g.css === "rainbow" ? "rgba(255,80,120,.6)" : g.css;
      glowEl.style.boxShadow = "inset 0 0 70px 22px " + c; glowEl.className = g.css === "rainbow" ? "rb" : "";
    }
    function paintItems() {
      layer.textContent = "";
      state.placed = state.placed.filter(function (p) { return U.has(p.id); });
      state.placed.forEach(function (p, i) {
        var it = K.find(K.SPARKLES, p.id); if (!it) return;
        var n = el("div", "hd-item" + (i === sel ? " sel" : ""), it.emoji);
        if (put(p)) { n.style.left = p.x * 100 + "%"; n.style.top = p.y * 100 + "%"; n.style.fontSize = Math.round(46 * (p.s || 1.3)) + "px"; }
        else n.style.visibility = "hidden";
        n.setAttribute("role", "button"); n.setAttribute("aria-label", it.name);
        var drag = null;
        n.addEventListener("pointerdown", function (e) { sel = i; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, far: false }; try { n.setPointerCapture(e.pointerId); } catch (er) {} bar.classList.add("show"); [].forEach.call(layer.children, function (c) { c.classList.remove("sel"); }); n.classList.add("sel"); e.stopPropagation(); });
        n.addEventListener("pointermove", function (e) { if (!drag || (!drag.far && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6)) return; drag.far = true; settleIt(p, n); p.x = Math.max(0.03, Math.min(0.97, e.clientX / innerWidth)); p.y = Math.max(0.03, Math.min(0.97, e.clientY / innerHeight)); n.style.left = p.x * 100 + "%"; n.style.top = p.y * 100 + "%"; });
        function up() { if (drag) { if (drag.far) write(state); drag = null; } }
        n.addEventListener("pointerup", up); n.addEventListener("pointercancel", up);
        layer.appendChild(n);
      });
      if (sel < 0 || sel >= state.placed.length) bar.classList.remove("show");
      if (!following) follow();
    }
    // Hers from here on: keeps the place and size it has on the screen now.
    function settleIt(p, n) {
      if (put(p)) return;
      p.x = (parseFloat(n.style.left) || innerWidth / 2) / innerWidth; p.y = (parseFloat(n.style.top) || innerHeight / 3) / innerHeight; p.s = (parseFloat(n.style.fontSize) || 60) / 46;
    }
    var following = 0;
    function follow() {
      following = 0;
      var stage = window.DressStage, high = 0, any = false, tall = innerHeight > innerWidth;
      state.placed.forEach(function (p, i) {
        var n = layer.children[i], w = WORN[p.id] || [0.5, 1.7, 0, 0.5];
        if (!n || put(p)) return;
        any = true;
        var top = ON_TOP.indexOf(p.id) >= 0, at = null;
        // Without the 3D stage there is no head to follow, so near where it is drawn has to do.
        if (stage && stage.ok === false) at = { x: innerWidth * (tall ? 0.5 : 0.29), y: innerHeight * (tall ? 0.14 : 0.25), wide: 90 };
        else if (stage && stage.onHead) at = stage.onHead(w[0], w[1] + (top ? high : 0), w[2]);
        if (top) high += w[3] * 0.5;
        n.style.visibility = at ? "visible" : "hidden";
        if (at) { n.style.left = at.x.toFixed(1) + "px"; n.style.top = at.y.toFixed(1) + "px"; var size = Math.round(at.wide * w[3]) + "px"; if (n.style.fontSize !== size) n.style.fontSize = size; }
      });
      if (any) following = requestAnimationFrame(follow);
    }
    function paintPanel() {
      panel.textContent = "";
      var coins = C ? (C.known() ? C.balance() + " Ammer Bucks. " : "Your Ammer Bucks wouldn't open just now. They're safe! ") : "";
      panel.appendChild(el("div", "", "\u{1FA99} " + coins + "Tap a sparkle to add it. Drag it where you like!"));
      panel.appendChild(el("h3", "", "Accessories"));
      var g = el("div", "g");
      K.SPARKLES.forEach(function (it) {
        var owned = U.has(it.id), b = el("button", "it" + (owned ? " on" : " locked")); b.type = "button";
        b.appendChild(el("span", "e", it.emoji)); b.appendChild(el("span", "", owned ? it.name : "\u{1F512} " + it.cost));
        b.setAttribute("aria-label", it.name + (owned ? "" : ", locked, " + it.cost + " Ammer Bucks"));
        b.onclick = function () {
          if (!owned) { msg("\u{1F512} " + it.name + " costs " + it.cost + " Ammer Bucks. Get it in the Treasure Chest!"); return; }
          state.placed.push({ id: it.id }); sel = state.placed.length - 1; write(state); panel.classList.remove("open"); paintItems(); bar.classList.add("show");
        };
        g.appendChild(b);
      });
      panel.appendChild(g);
      panel.appendChild(el("h3", "", "Sparkle colors"));
      var g2 = el("div", "g");
      K.GLOWS.forEach(function (it) {
        var owned = U.has(it.id), b = el("button", "it" + (owned ? " on" : " locked")); b.type = "button";
        b.appendChild(el("span", "e", it.emoji)); b.appendChild(el("span", "", owned ? it.name : "\u{1F512} " + it.cost));
        b.onclick = function () {
          if (!owned) { msg("\u{1F512} " + it.name + " costs " + it.cost + " Ammer Bucks. Get it in the Treasure Chest!"); return; }
          state.glow = state.glow === it.id ? "" : it.id; write(state); applyGlow();
        };
        g2.appendChild(b);
      });
      panel.appendChild(g2);
      var m = el("div"); m.id = "hd-msg"; panel.appendChild(m);
      var a = el("a", "", "\u{1F6CD}️ Open the Treasure Chest"); a.href = "/shop/index.html"; a.style.cssText = "display:inline-block;margin-top:6px;color:#7350ff;font-weight:900"; panel.appendChild(a);
    }
    function msg(t) { var m = document.getElementById("hd-msg"); if (m) m.textContent = t; }

    var open = el("button", "", "✨ Sparkles"); open.id = "hd-open"; open.type = "button";
    panel = el("div"); panel.id = "hd-panel";
    bar = el("div"); bar.id = "hd-bar";
    [["➖", function (p) { p.s = Math.max(0.6, p.s - 0.2); }, "Smaller"], ["➕", function (p) { p.s = Math.min(4, p.s + 0.2); }, "Bigger"],
     ["\u{1F5D1}️", function (p, i) { state.placed.splice(i, 1); sel = -1; }, "Take off"], ["✔️", function () { sel = -1; }, "Done"]].forEach(function (d) {
      var b = el("button", "", d[0]); b.type = "button"; b.setAttribute("aria-label", d[2]);
      b.onclick = function () { var p = state.placed[sel]; if (p) { if (layer.children[sel] && d[2] !== "Done") settleIt(p, layer.children[sel]); d[1](p, sel); } write(state); paintItems(); };
      bar.appendChild(b);
    });
    open.onclick = function () { var o = panel.classList.toggle("open"); if (o) paintPanel(); };
    document.body.appendChild(open); document.body.appendChild(panel); document.body.appendChild(bar);
    paintItems(); applyGlow();
    window.addEventListener("storage", function () { state = read(); paintItems(); applyGlow(); });
  }

  Promise.all([window.KidCoins ? 0 : load("/shared/coins.js"), window.KidUnlocks ? 0 : load("/shared/unlocks.js"), window.KidShopCatalog ? 0 : load("/shared/shop-catalog.js")])
    .then(function () { try { init(); } catch (e) { console.error(e); } });
})();
