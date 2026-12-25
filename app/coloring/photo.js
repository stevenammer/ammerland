
(function () {
  "use strict";
  var LA = window.KidLineArt, F = window.KidFill;
  var COST = 8, FREE_KEY = "kid.coloring.freeDay", DB_NAME = "kid-coloring", STORE = "pages";
  var $ = function (id) { return document.getElementById(id); };
  var T = window.__coloringTiming = {};

  
  function show(id) {
    ["scrStart", "scrTune", "scrColor", "scrShelf"].forEach(function (s) { $(s).hidden = s !== id; });
    window.scrollTo(0, 0);
  }
  function say(id, html, isHtml) { var e = $(id); if (!html) { e.hidden = true; return; } if (isHtml) e.innerHTML = html; else e.textContent = html; e.hidden = false; }
  function ask(message, yes, no, withInput) {
    return new Promise(function (resolve) {
      var o = document.createElement("div"); o.className = "overlay"; o.setAttribute("role", "dialog");
      o.innerHTML = '<div class="box"><p></p>' + (withInput ? '<input type="text" maxlength="40">' : "") +
        '<div class="row c"><button class="go" data-y type="button"></button><button class="white" data-n type="button"></button></div></div>';
      o.querySelector("p").textContent = message;
      o.querySelector("[data-y]").textContent = yes || "Yes"; o.querySelector("[data-n]").textContent = no || "No, go back";
      var inp = o.querySelector("input"); if (inp) inp.value = withInput;
      function done(v) { o.remove(); resolve(v); }
      o.querySelector("[data-y]").onclick = function () { done(inp ? inp.value : true); };
      o.querySelector("[data-n]").onclick = function () { done(inp ? null : false); };
      document.body.appendChild(o); if (inp) inp.focus();
    });
  }
  function confetti() {
    try { if (window.KidFun && window.KidFun.confetti) window.KidFun.confetti(); } catch (e) {}
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var cols = ["#ff5f9f", "#7350ff", "#ffd329", "#31b9ff", "#45bf76", "#ff85bb"];
    for (var i = 0; i < 40; i++) {
      var d = document.createElement("i"); d.className = "conf";
      d.style.left = Math.random() * 100 + "vw"; d.style.background = cols[i % cols.length];
      d.style.animationDelay = Math.random() * 0.5 + "s"; d.style.transform = "rotate(" + Math.random() * 360 + "deg)";
      document.body.appendChild(d); setTimeout(function (n) { n.remove(); }.bind(null, d), 2400);
    }
  }
  function toBlob(canvas, type) { return new Promise(function (res) { canvas.toBlob(res, type || "image/png"); }); }
  function today() { var d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  
  var Coins = {
    wallet: function () { var c = window.KidCoins; return c && typeof c.spend === "function" ? c : null; },
    balance: function () { var c = this.wallet(); try { return c && c.balance ? Number(c.balance()) || 0 : null; } catch (e) { return null; } },
    freeToday: function () { return lsGet(FREE_KEY) !== today(); },
    charge: function () {
      if (this.freeToday()) return { ok: true, free: true };
      var c = this.wallet(); if (!c) return { ok: true, free: true, noWallet: true };
      try {
        var r = c.spend(COST, "svc.photo-coloring");
        if (r && typeof r.then === "function") return { ok: false, need: COST, async: true };
        var ok = r === true || !!(r && r.ok === true);
        if (ok) return { ok: true, paid: true };
        var bal = this.balance();
        return { ok: false, need: r && r.need ? r.need : Math.max(1, COST - (bal || 0)) };
      } catch (e) { return { ok: true, free: true, noWallet: true }; }
    },
    earn: function (pageId) {
      try {
        if (window.KidRewards && window.KidRewards.done) { window.KidRewards.done("coloring", "page", { key: pageId }); return; }
        var c = window.KidCoins; if (c && c.earn) c.earn(5, "coloring.page", "coloring", { key: "coloring.page", max: 3 });
      } catch (e) {}
    }
  };
  function renderCoins() {
    var b = Coins.balance(), free = Coins.freeToday(), w = Coins.wallet();
    var line = !w ? "Making a coloring page from your picture is free!" :
      "You have 🪙 " + b + " coins. " + (free ? "Your first one today is free!" : "Making a coloring page costs " + COST + " coins.");
    $("coinInfo").textContent = line;
    $("btnConvert").textContent = "Make my coloring page" + (!w || free ? (free && w ? " (free today!)" : "") : " (🪙 " + COST + " coins)");
  }
  window.addEventListener("kid:coins", renderCoins);
  setTimeout(renderCoins, 700); setTimeout(renderCoins, 2000);

  
  var S = { src: null, params: { lines: 0.5, thickness: 0.35, detail: 0.5 }, ink: null, W: 0, H: 0, rid: 0,
            worker: null, session: null, tool: "bucket", sizeIdx: 1, hue: 330, light: 0.7, color: [255, 150, 190],
            history: null, view: { s: 1, tx: 0, ty: 0, fit: 1 }, pageId: null, walls: null, dirty: false, penSeen: false, edited: false };
  var SIZES = [6, 14, 26, 44];

  
  $("btnCamera").onclick = function () { $("inCamera").click(); };
  $("btnChoose").onclick = function () { $("inChoose").click(); };
  $("btnOther").onclick = function () { show("scrStart"); };
  $("btnShelf").onclick = $("bShelf2").onclick = openShelf;
  $("inCamera").onchange = $("inChoose").onchange = function (e) { var f = e.target.files && e.target.files[0]; e.target.value = ""; if (f) loadPhoto(f); };

  function decodeFile(file) {
    var t0 = performance.now();
    function finish(src, w, h, exifFix) {
      var m = Math.max(w, h), f = m > LA.MAX_SIDE ? LA.MAX_SIDE / m : 1;
      var cw = Math.max(1, Math.round(w * f)), ch = Math.max(1, Math.round(h * f));
      var c = document.createElement("canvas"); c.width = cw; c.height = ch;
      var x = c.getContext("2d", { willReadFrequently: true });
      x.fillStyle = "#fff"; x.fillRect(0, 0, cw, ch);
      x.imageSmoothingQuality = "high"; x.drawImage(src, 0, 0, cw, ch);
      var id = x.getImageData(0, 0, cw, ch);
      if (src.close) try { src.close(); } catch (e) {}
      T.decodeMs = Math.round(performance.now() - t0); T.srcW = w; T.srcH = h;
      var img = { data: id.data, width: cw, height: ch };
      return exifFix ? exifFix(img) : img;
    }
    return window.KidImageInput.open(file).then(function (opened) {
      try { return finish(opened.source, opened.width, opened.height); }
      finally { opened.close(); }
    });
  }

  
  var SCREEN_TIMEOUT_MS = 35000;
  function screenPicture(img) {
    return new Promise(function (resolve) {
      var done = false, to = setTimeout(function () { finish("unavailable"); }, SCREEN_TIMEOUT_MS), ctl = window.AbortController ? new AbortController() : null;
      function finish(v) { if (done) return; done = true; clearTimeout(to); if (v === "unavailable" && ctl) { try { ctl.abort(); } catch (e) {} } resolve(v); }
      try {
        var m = Math.max(img.width, img.height), f = m > 512 ? 512 / m : 1;
        var c = document.createElement("canvas"); c.width = Math.max(1, Math.round(img.width * f)); c.height = Math.max(1, Math.round(img.height * f));
        var src = document.createElement("canvas"); src.width = img.width; src.height = img.height;
        src.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(img.data), img.width, img.height), 0, 0);
        var x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(src, 0, 0, c.width, c.height);
        var b64 = c.toDataURL("image/jpeg", 0.8).split(",")[1] || "";
        fetch("/api/coloring/screen", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ imageBase64: b64 }), signal: ctl ? ctl.signal : undefined })
          .then(function (r) { return r.json().catch(function () { return {}; }); })
          .then(function (j) { finish(j && j.ok === true ? "pass" : j && j.reason === "blocked" ? "block" : "unavailable"); })
          .catch(function () { finish("unavailable"); });
      } catch (e) { finish("unavailable"); }
    });
  }

  function loadPhoto(file) {
    show("scrStart");
    S.src = null;
    var oldPhoto = $("cPhoto"); oldPhoto.width = oldPhoto.height = 10;
    say("startMsg", "Looking at your picture...");
    T.t0 = performance.now();
    decodeFile(file).then(function (img) {
      return screenPicture(img).then(function (verdict) {
        if (verdict === "pass") return img;
        S.src = null; img = null; // drop the pixels; nothing was drawn, saved, or converted
        say("startMsg", verdict === "block" ? "Let's pick a different picture! Ask a grown-up if you're not sure." : "I can't check this picture right now, try again in a bit.");
        return null;
      });
    }).then(function (img) {
      if (!img) return;
      S.src = img; say("startMsg", ""); S.pageId = null;
      var pc = $("cPhoto"); pc.width = img.width; pc.height = img.height;
      pc.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(img.data), img.width, img.height), 0, 0);
      S.params = { lines: 0.5, thickness: 0.35, detail: 0.5 }; syncSliders();
      startEngine(img); show("scrTune"); renderCoins(); requestPreview();
    }).catch(function (error) {
      say("startMsg", error && error.message || "I couldn't open that picture. Try a JPG, PNG, WebP, GIF, BMP, AVIF, HEIC, or TIFF photo.");
    });
  }

  
  function startEngine(img) {
    if (S.worker) { try { S.worker.terminate(); } catch (e) {} S.worker = null; }
    S.session = null; S.pending = {};
    try {
      var w = new Worker("/coloring/lineart-worker.js");
      w.onmessage = onWorker; w.onerror = function () { fallbackEngine(img); };
      S.worker = w;
      var copy = new Uint8ClampedArray(img.data).buffer;
      w.postMessage({ type: "load", id: 0, buffer: copy, width: img.width, height: img.height }, [copy]);
    } catch (e) { fallbackEngine(img); }
  }
  function fallbackEngine(img) {
    if (S.worker) { try { S.worker.terminate(); } catch (e) {} S.worker = null; }
    S.session = new LA.Session(img);
    requestPreview();
  }
  function onWorker(e) {
    var m = e.data;
    if (m.type === "error") { fallbackEngine(S.src); return; }
    if (m.type === "ink" && m.id === S.rid) gotInk(new Uint8Array(m.ink), m.width, m.height);
  }
  var previewTimer = null;
  function requestPreview() {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(function () {
      var id = ++S.rid; $("busy").textContent = "Drawing your lines... ✏️";
      if (S.worker) S.worker.postMessage({ type: "render", id: id, params: S.params });
      else if (S.session) {
        S.session.renderAsync(S.params, function () { return new Promise(function (r) { setTimeout(r, 0); }); }).then(function (ink) {
          if (id === S.rid) gotInk(ink, S.session.w, S.session.h);
        });
      }
    }, 60);
  }
  function gotInk(ink, w, h) {
    S.ink = ink; S.W = w; S.H = h;
    var pc = $("cPreview"); pc.width = w; pc.height = h;
    var x = pc.getContext("2d"), id = x.createImageData(w, h), d = id.data;
    for (var i = 0, p = 0; i < ink.length; i++, p += 4) { var v = 255 - ink[i]; d[p] = d[p + 1] = d[p + 2] = v; d[p + 3] = 255; }
    x.putImageData(id, 0, 0);
    $("busy").textContent = "";
    if (T.t0 && !T.previewMs) { T.previewMs = Math.round(performance.now() - T.t0); }
    T.lastInkAt = performance.now();
  }

  function syncSliders() { $("slLines").value = S.params.lines * 100; $("slThick").value = S.params.thickness * 100; $("slDetail").value = S.params.detail * 100; }
  [["slLines", "lines"], ["slThick", "thickness"], ["slDetail", "detail"]].forEach(function (p) {
    $(p[0]).oninput = function (e) { S.params[p[1]] = e.target.value / 100; requestPreview(); };
  });
  $("btnSimpler").onclick = function () { S.params = LA.simpler(S.params); syncSliders(); requestPreview(); };

  
  $("btnConvert").onclick = function () {
    if (!S.ink) return;
    var r = Coins.charge();
    if (!r.ok) {
      say("tuneMsg", 'You need ' + COST + ' coins, go earn some! 🪙 <a href="/chores/index.html">Do chores</a> or <a href="/nova/index.html">train with Nova</a>. You can still <a href="/coloring/index.html">draw your own coloring page</a> for free.', true);
      return;
    }
    say("tuneMsg", "");
    if (r.free && !r.noWallet) lsSet(FREE_KEY, today());
    startColoring(S.ink, S.W, S.H, null, null, "My picture");
  };

  
  var cPaint = $("cPaint"), cLines = $("cLines"), stage = $("stage"), viewport = $("viewport"), px = null;

  function startColoring(ink, w, h, paintBlob, name, nameDefault, id) {
    S.inColor = true; S.W = w; S.H = h; S.ink = ink; S.pageId = id || null; S.edited = false; S.dirty = false;
    [cPaint, cLines].forEach(function (c) { c.width = w; c.height = h; });
    stage.style.width = w + "px"; stage.style.height = h + "px";
    px = cPaint.getContext("2d", { willReadFrequently: true });
    px.clearRect(0, 0, w, h);
    var lx = cLines.getContext("2d"), id2 = lx.createImageData(w, h), d = id2.data;
    for (var i = 0, p = 0; i < ink.length; i++, p += 4) { d[p] = 38; d[p + 1] = 22; d[p + 2] = 70; d[p + 3] = ink[i]; }
    lx.putImageData(id2, 0, 0);
    S.walls = F.wallsFromInk(ink, w, h);
    S.history = new F.History({ minSteps: 24, maxSteps: 40 });
    $("pageName").value = name || nameDefault || "My picture";
    show("scrColor"); fitView(); updateUndo();
    if (paintBlob) imgFromBlob(paintBlob).then(function (im) { px.drawImage(im, 0, 0); });
  }
  function imgFromBlob(b) {
    return new Promise(function (res, rej) { var u = URL.createObjectURL(b), im = new Image(); im.onload = function () { URL.revokeObjectURL(u); res(im); }; im.onerror = rej; im.src = u; });
  }

  
  function applyView() { var v = S.view; stage.style.transform = "translate(" + v.tx + "px," + v.ty + "px) scale(" + v.s + ")"; }
  function fitView() {
    var r = viewport.getBoundingClientRect(), s = Math.min((r.width - 16) / S.W, (r.height - 16) / S.H);
    S.view = { s: s, fit: s, tx: (r.width - S.W * s) / 2, ty: (r.height - S.H * s) / 2 };
    applyView();
  }
  function zoomAt(cx, cy, factor) { // cx,cy in viewport coords
    var v = S.view, ns = Math.max(v.fit * 0.6, Math.min(v.fit * 10, v.s * factor)), k = ns / v.s;
    v.tx = cx - (cx - v.tx) * k; v.ty = cy - (cy - v.ty) * k; v.s = ns; applyView();
  }
  $("bFit").onclick = fitView;
  $("bZoomIn").onclick = function () { var r = viewport.getBoundingClientRect(); zoomAt(r.width / 2, r.height / 2, 1.4); };
  $("bZoomOut").onclick = function () { var r = viewport.getBoundingClientRect(); zoomAt(r.width / 2, r.height / 2, 1 / 1.4); };
  viewport.addEventListener("wheel", function (e) { e.preventDefault(); var r = viewport.getBoundingClientRect(); zoomAt(e.clientX - r.left, e.clientY - r.top, e.deltaY < 0 ? 1.15 : 1 / 1.15); }, { passive: false });
  window.addEventListener("resize", function () { if (!$("scrColor").hidden) fitView(); });

  
  function setTool(t) { S.tool = t; document.querySelectorAll("[data-tool]").forEach(function (b) { b.classList.toggle("on", b.dataset.tool === t); }); }
  document.querySelectorAll("[data-tool]").forEach(function (b) { b.onclick = function () { setTool(b.dataset.tool); }; });
  document.querySelectorAll("[data-size]").forEach(function (b) {
    b.onclick = function () { S.sizeIdx = +b.dataset.size; document.querySelectorAll("[data-size]").forEach(function (o) { o.classList.toggle("on", o === b); }); };
  });

  
  var PASTELS = ["#ffb3c7", "#ff9ec4", "#ffc9a8", "#fff1a1", "#d6f5a8", "#a8e6c1", "#a6e8e8", "#a8d8ff", "#bcc6ff", "#d4b8ff", "#f3b8f0", "#ffffff", "#b8956a", "#7a5a44", "#888", "#222"];
  function hex2rgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function hsl2rgb(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360; var a = s * Math.min(l, 1 - l);
    function f(n) { var k = (n + h * 12) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }
    return [f(0), f(8), f(4)];
  }
  function setColor(rgb, swEl) {
    S.color = rgb; $("curColor").style.background = "rgb(" + rgb.join(",") + ")";
    document.querySelectorAll(".sw").forEach(function (b) { b.classList.toggle("on", b === swEl); });
  }
  PASTELS.forEach(function (c, i) {
    var b = document.createElement("button"); b.type = "button"; b.className = "sw" + (i === 0 ? " on" : ""); b.style.background = c; b.setAttribute("aria-label", "color " + (i + 1));
    b.onclick = function () { setColor(hex2rgb(c), b); }; $("swatches").appendChild(b);
  });
  
  try {
    (window.KidShopEquip ? window.KidShopEquip.colorPackColors() : []).forEach(function (c, i) {
      var b = document.createElement("button"); b.type = "button"; b.className = "sw"; b.style.background = c; b.setAttribute("aria-label", "crayon pack color " + (i + 1));
      b.onclick = function () { setColor(hex2rgb(c), b); }; $("swatches").appendChild(b);
    });
  } catch (e) {}
  setColor(hex2rgb(PASTELS[0]), $("swatches").firstChild);
  (function rainbow() {
    var c = $("rainbow"), x = c.getContext("2d"), g = x.createLinearGradient(0, 0, c.width, 0);
    for (var h = 0; h <= 360; h += 30) g.addColorStop(h / 360, "hsl(" + h + ",85%,60%)");
    x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
    function pick(e) { var r = c.getBoundingClientRect(); S.hue = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * 360; useRainbow(); }
    var down = false;
    c.addEventListener("pointerdown", function (e) { down = true; c.setPointerCapture(e.pointerId); pick(e); });
    c.addEventListener("pointermove", function (e) { if (down) pick(e); });
    c.addEventListener("pointerup", function () { down = false; });
  })();
  function useRainbow() { setColor(hsl2rgb(S.hue, 0.85, 0.85 - S.light * 0.5), null); }
  $("slLight").oninput = function (e) { S.light = e.target.value / 100; useRainbow(); };

  
  function updateUndo() { $("bUndo").disabled = !S.history.canUndo(); $("bRedo").disabled = !S.history.canRedo(); }
  function applyPatch(p) { if (!p) return; px.putImageData(new ImageData(new Uint8ClampedArray(p.pixels), p.rect.w, p.rect.h), p.rect.x, p.rect.y); S.dirty = true; updateUndo(); }
  $("bUndo").onclick = function () { applyPatch(S.history.undo()); };
  $("bRedo").onclick = function () { applyPatch(S.history.redo()); };
  function commit(rect, beforeFull) { // rect {x,y,w,h}; beforeFull: ImageData of whole canvas before the change
    rect.x = Math.max(0, rect.x); rect.y = Math.max(0, rect.y);
    rect.w = Math.min(S.W - rect.x, rect.w); rect.h = Math.min(S.H - rect.y, rect.h);
    if (rect.w <= 0 || rect.h <= 0) return;
    var after = px.getImageData(rect.x, rect.y, rect.w, rect.h).data;
    S.history.push(rect, F.cropRGBA(beforeFull.data, S.W, rect), after);
    S.dirty = true; S.edited = true; updateUndo();
  }
  $("bClear").onclick = function () {
    ask("Start over? Your coloring will be wiped. Are you sure?", "Yes, start over", "No, keep it").then(function (yes) {
      if (!yes) return;
      var before = px.getImageData(0, 0, S.W, S.H); px.clearRect(0, 0, S.W, S.H);
      commit({ x: 0, y: 0, w: S.W, h: S.H }, before);
    });
  };

  
  var ptrs = new Map(), stroke = null, gesture = null, tapStart = null;
  function toCanvas(e) {
    var r = viewport.getBoundingClientRect(), v = S.view;
    return { x: (e.clientX - r.left - v.tx) / v.s, y: (e.clientY - r.top - v.ty) / v.s };
  }
  function cancelStroke() { if (stroke) { px.putImageData(stroke.before, 0, 0); stroke = null; } tapStart = null; }
  document.querySelectorAll(".vbar").forEach(function (b) { b.addEventListener("pointerdown", function (e) { e.stopPropagation(); }); });
  viewport.addEventListener("pointerdown", function (e) {
    if (e.pointerType === "pen") S.penSeen = true;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
    try { viewport.setPointerCapture(e.pointerId); } catch (er) {}
    e.preventDefault();
    if (ptrs.size >= 2) { cancelStroke(); beginGesture(); return; }
    if (e.pointerType === "touch" && S.penSeen) return; // palm rejection: with a stylus around, one touch never draws
    var p = toCanvas(e);
    if (S.tool === "bucket") { tapStart = { x: e.clientX, y: e.clientY, p: p, id: e.pointerId }; return; }
    beginStroke(p, e);
  });
  viewport.addEventListener("pointermove", function (e) {
    var rec = ptrs.get(e.pointerId); if (!rec) return;
    rec.x = e.clientX; rec.y = e.clientY;
    if (gesture) { moveGesture(); return; }
    if (tapStart && tapStart.id === e.pointerId) { if (Math.hypot(e.clientX - tapStart.x, e.clientY - tapStart.y) > 14) tapStart = null; return; }
    if (stroke && stroke.id === e.pointerId) {
      var list = e.getCoalescedEvents ? e.getCoalescedEvents() : null;
      (list && list.length ? list : [e]).forEach(function (ev) { strokeTo(toCanvas(ev), ev); });
    }
  });
  function endPtr(e) {
    var had = ptrs.get(e.pointerId); ptrs.delete(e.pointerId);
    if (gesture) { if (ptrs.size < 2) gesture = null; return; }
    if (tapStart && tapStart.id === e.pointerId && e.type === "pointerup") { var p = tapStart.p; tapStart = null; doFill(p); return; }
    if (stroke && stroke.id === e.pointerId) endStroke();
    if (!had) return;
  }
  viewport.addEventListener("pointerup", endPtr);
  viewport.addEventListener("pointercancel", function (e) { if (stroke && stroke.id === e.pointerId) cancelStroke(); tapStart = null; endPtr(e); });
  function beginGesture() {
    var a = Array.from(ptrs.values()), v = S.view, r = viewport.getBoundingClientRect();
    var mx = (a[0].x + a[1].x) / 2 - r.left, my = (a[0].y + a[1].y) / 2 - r.top;
    gesture = { d0: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1, s0: v.s, cx: (mx - v.tx) / v.s, cy: (my - v.ty) / v.s };
  }
  function moveGesture() {
    var a = Array.from(ptrs.values()); if (a.length < 2) return;
    var r = viewport.getBoundingClientRect(), mx = (a[0].x + a[1].x) / 2 - r.left, my = (a[0].y + a[1].y) / 2 - r.top;
    var d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), v = S.view;
    v.s = Math.max(v.fit * 0.6, Math.min(v.fit * 10, gesture.s0 * d / gesture.d0));
    v.tx = mx - gesture.cx * v.s; v.ty = my - gesture.cy * v.s; applyView();
  }

  function beginStroke(p, e) {
    var size = SIZES[S.sizeIdx];
    stroke = { id: e.pointerId, before: px.getImageData(0, 0, S.W, S.H), last: p, minX: p.x, minY: p.y, maxX: p.x, maxY: p.y, size: size };
    strokeTo(p, e, true);
  }
  function rnd() { return Math.random(); }
  function strokeTo(p, e, first) {
    var s = stroke, size = s.size, tool = S.tool;
    if (e && e.pointerType === "pen" && e.pressure > 0) size = size * (0.6 + e.pressure * 0.8);
    var a = s.last, dist = Math.hypot(p.x - a.x, p.y - a.y);
    px.save();
    if (tool === "crayon") {
      px.fillStyle = "rgb(" + S.color.join(",") + ")";
      var step = Math.max(1.5, size * 0.18), n = Math.max(1, Math.ceil(dist / step));
      for (var i = first ? 0 : 1; i <= n; i++) {
        var t = i / n, cx = a.x + (p.x - a.x) * t, cy = a.y + (p.y - a.y) * t, r = size / 2;
        px.globalAlpha = 0.22; px.beginPath(); px.arc(cx, cy, r * 0.92, 0, 6.2832); px.fill();
        px.globalAlpha = 0.8;
        for (var k = 0; k < Math.ceil(size * 0.7); k++) {
          var ang = rnd() * 6.2832, rr = Math.sqrt(rnd()) * r, dot = 1 + rnd() * Math.max(1, size * 0.12);
          px.fillRect(cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr, dot, dot);
        }
      }
    } else {
      px.lineCap = "round"; px.lineJoin = "round"; px.lineWidth = size;
      if (tool === "eraser") px.globalCompositeOperation = "destination-out"; else px.strokeStyle = "rgb(" + S.color.join(",") + ")";
      px.beginPath(); px.moveTo(a.x, a.y); px.lineTo(p.x + (first ? 0.01 : 0), p.y); px.stroke();
    }
    px.restore();
    s.last = p; var pad = size;
    s.minX = Math.min(s.minX, p.x - pad); s.minY = Math.min(s.minY, p.y - pad); s.maxX = Math.max(s.maxX, p.x + pad); s.maxY = Math.max(s.maxY, p.y + pad);
  }
  function endStroke() {
    var s = stroke; stroke = null; if (!s) return;
    var x = Math.floor(s.minX - 2), y = Math.floor(s.minY - 2);
    commit({ x: x, y: y, w: Math.ceil(s.maxX + 2) - x, h: Math.ceil(s.maxY + 2) - y }, s.before);
  }
  function doFill(p) {
    var img = px.getImageData(0, 0, S.W, S.H), orig = new Uint8ClampedArray(img.data);
    var box = F.bucketFill(img.data, S.ink, S.W, S.H, p.x, p.y, S.color, { gap: 2, walls: S.walls });
    if (!box) return;
    px.putImageData(img, 0, 0);
    S.history.push(box, F.cropRGBA(orig, S.W, box), F.cropRGBA(img.data, S.W, box));
    S.dirty = true; S.edited = true; updateUndo();
  }

  
  function composite(withColor) {
    var c = document.createElement("canvas"); c.width = S.W; c.height = S.H;
    var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, S.W, S.H);
    if (withColor) x.drawImage(cPaint, 0, 0);
    x.drawImage(cLines, 0, 0); return c;
  }
  function safeName() { return ($("pageName").value || "My picture").trim() || "My picture"; }
  $("bDownload").onclick = function () {
    toBlob(composite(true)).then(function (b) {
      var a = document.createElement("a"); a.href = URL.createObjectURL(b);
      a.download = safeName().replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-") + ".png";
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      say("colorMsg", "Saved to your tablet's downloads! 💾");
      T.downloaded = true;
    });
  };
  $("bPrint").onclick = function () {
    ask("What should I print?", "With my colors", "Just the lines").then(function (colored) {
      printSheet(colored);
    });
  };
  function printSheet(withColor) {
    var c = composite(withColor), sheet = $("printSheet");
    sheet.innerHTML = ""; var h = document.createElement("h2"); h.textContent = safeName(); sheet.appendChild(h);
    var im = new Image(); im.alt = safeName();
    im.onload = function () { T.printed = true; if (window.__noPrint) return; window.print(); };
    sheet.appendChild(im); im.src = c.toDataURL("image/png");
  }
  window.__printSheet = printSheet;

  
  function db() {
    return new Promise(function (res, rej) {
      if (!window.indexedDB) return rej(new Error("nodb"));
      var r = indexedDB.open(DB_NAME, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore(STORE, { keyPath: "id" }); };
      r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); };
    });
  }
  function tx(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var t = d.transaction(STORE, mode), st = t.objectStore(STORE), out = fn(st);
        t.oncomplete = function () { res(out && out.result !== undefined ? out.result : undefined); d.close(); };
        t.onerror = t.onabort = function () { rej(t.error); d.close(); };
      });
    });
  }
  function storageLow() {
    if (!(navigator.storage && navigator.storage.estimate)) return Promise.resolve(false);
    return navigator.storage.estimate().then(function (e) { return !!(e.quota && (e.usage / e.quota > 0.8 || e.quota - e.usage < 40 * 1048576)); }, function () { return false; });
  }
  function thumbOf(c) {
    var t = document.createElement("canvas"), k = 260 / Math.max(c.width, c.height); t.width = Math.round(c.width * k); t.height = Math.round(c.height * k);
    t.getContext("2d").drawImage(c, 0, 0, t.width, t.height); return t.toDataURL("image/png");
  }
  $("bSave").onclick = function () {
    var withColor = composite(true), id = S.pageId || ("p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
    Promise.all([toBlob(cLines), toBlob(cPaint)]).then(function (bl) {
      var rec = { id: id, name: safeName(), updated: Date.now(), created: Date.now(), w: S.W, h: S.H, thumb: thumbOf(withColor), line: bl[0], paint: bl[1], ink: null };
      return tx("readonly", function (st) { return st.get(id); }).catch(function () { return null; }).then(function (old) {
        if (old) rec.created = old.created; return tx("readwrite", function (st) { return st.put(rec); });
      });
    }).then(function () {
      S.pageId = id; S.dirty = false; confetti();
      say("colorMsg", "Saved in My coloring pages! 🎉");
      if (S.edited) Coins.earn(id);
      return storageLow().then(function (low) { if (low) say("colorMsg", "Saved! 🎉 Heads up: this tablet is getting full. Ask a grown-up to free some space soon.", false); });
    }).catch(function (err) {
      var full = err && (err.name === "QuotaExceededError" || /quota/i.test(String(err.message || err)));
      say("colorMsg", full ? "Oh no, this tablet has no more room to save. Ask a grown-up to free some space. You can still press Save to tablet or Print!" :
        "I could not save to My coloring pages here. You can still press Save to tablet or Print!");
    });
  };
  $("bHome").onclick = function () {
    (S.dirty && S.edited ? ask("Leave without saving? Are you sure?", "Yes, leave", "No, stay") : Promise.resolve(true)).then(function (ok) { if (ok) { S.inColor = false; show("scrStart"); } });
  };

  function openShelf() {
    show("scrShelf"); var host = $("shelf"); host.innerHTML = ""; say("shelfMsg", ""); $("shelfEmpty").hidden = true;
    storageLow().then(function (low) { if (low) say("shelfMsg", "This tablet is getting full. Delete pages you don't need, or ask a grown-up to free some space.", false); });
    tx("readonly", function (st) { return st.getAll(); }).then(function (all) {
      all = (all || []).sort(function (a, b) { return b.updated - a.updated; });
      $("shelfEmpty").hidden = all.length > 0;
      all.forEach(function (rec) { host.appendChild(shelfItem(rec)); });
    }).catch(function () { say("shelfMsg", "I can't open My coloring pages on this tablet right now."); });
  }
  function shelfItem(rec) {
    var d = document.createElement("div"); d.className = "item"; d.dataset.id = rec.id;
    d.innerHTML = '<img alt=""><div class="nm"></div><div class="row"><button class="go" data-a="open" type="button">Open</button><button class="white" data-a="rename" type="button">Rename</button><button class="white" data-a="del" type="button">Delete</button></div>';
    d.querySelector("img").src = rec.thumb; d.querySelector(".nm").textContent = rec.name;
    d.querySelector('[data-a="open"]').onclick = function () {
      tx("readonly", function (st) { return st.get(rec.id); }).then(function (r) {
        return imgFromBlob(r.line).then(function (im) {
          var c = document.createElement("canvas"); c.width = r.w; c.height = r.h; var x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0);
          var dd = x.getImageData(0, 0, r.w, r.h).data, ink = new Uint8Array(r.w * r.h);
          for (var i = 0; i < ink.length; i++) ink[i] = dd[i * 4 + 3];
          startColoring(ink, r.w, r.h, r.paint, r.name, null, r.id);
        });
      });
    };
    d.querySelector('[data-a="rename"]').onclick = function () {
      ask("What should we call it?", "Save name", "Cancel", rec.name).then(function (n) {
        if (!n || !n.trim()) return;
        tx("readonly", function (st) { return st.get(rec.id); }).then(function (r) { r.name = n.trim().slice(0, 40); return tx("readwrite", function (st) { return st.put(r); }); }).then(openShelf);
      });
    };
    d.querySelector('[data-a="del"]').onclick = function () {
      ask("Delete \"" + rec.name + "\"? Are you sure?", "Yes, delete it", "No, keep it").then(function (y) {
        if (y) tx("readwrite", function (st) { return st.delete(rec.id); }).then(openShelf);
      });
    };
    return d;
  }
  $("btnShelfBack").onclick = function () { show(S.inColor ? "scrColor" : "scrStart"); if (S.inColor) fitView(); };

  renderCoins();
  window.__coloring = { S: S, doFill: doFill, composite: composite };
})();
