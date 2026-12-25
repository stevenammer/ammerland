
(function () {
  "use strict";
  if (window.KidRewards) return;

  var EVENTS = {
    "chores.chore":   { coins: 3,  theme: "chores",  keyed: true },
    "chores.all":     { coins: 6,  theme: "chores" },
    "room.step":      { coins: 1,  theme: "chores",  keyed: true },
    "room.all":       { coins: 8,  theme: "chores" },
    "nova.win":       { coins: 2,  theme: "nova",    max: 5 },
    "nova.quest":     { coins: 3,  theme: "nova",    keyed: true },
    "nova.quest.all": { coins: 6,  theme: "nova" },
    "nova.practice":  { coins: 5,  theme: "nova",    max: 2 },
    "nova.race":      { coins: 4,  theme: "nova",    max: 2 },
    "study.page":     { coins: 4,  theme: "school",  keyed: true },
    "study.deck":     { coins: 8,  theme: "school",  keyed: true },
    "reading.quiz":   { coins: 8,  theme: "reading", keyed: true },
    "journal.entry":  { coins: 4,  theme: "",        max: 2 },
    "coloring.page":  { coins: 5,  theme: "art",     max: 3 },
    "story.publish":  { coins: 10, theme: "reading", keyed: true },
    "schedule.saved": { coins: 3,  theme: "sleep",   max: 1 }
  };
  var FX_KEY = "kid.rewards.fx.v1";
  var queue = [], ready = false, failed = false, el = null, hideT = null, current = null;

  function fx() {
    var s = { sound: true, motion: true };
    try { var v = JSON.parse(localStorage.getItem(FX_KEY)); if (v && typeof v === "object") { s.sound = v.sound !== false; s.motion = v.motion !== false; } } catch (e) {}
    try { if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) s.motion = false; } catch (e) {}
    try { if (document.documentElement.dataset.effects === "off" || document.body.dataset.effects === "off" || document.body.dataset.fx === "off" || document.documentElement.getAttribute("data-fun-motion") === "off") { s.motion = false; s.sound = false; } } catch (e) {}
    return s;
  }
  function setFx(patch) { var s = fx(); for (var k in patch) s[k] = patch[k]; try { localStorage.setItem(FX_KEY, JSON.stringify({ sound: s.sound, motion: s.motion })); } catch (e) {} }

  function loadScript(src) {
    return new Promise(function (res) {
      var existing = document.querySelector('script[data-kid="' + src + '"]');
      if (existing) { existing.addEventListener("load", function () { res(true); }); existing.addEventListener("error", function () { res(false); }); return; }
      var s = document.createElement("script"); s.src = src; s.dataset.kid = src;
      s.onload = function () { res(true); }; s.onerror = function () { res(false); };
      document.head.appendChild(s);
    });
  }

  function chime() {
    if (!fx().sound || localStorage.getItem("wow.muted") === "1") return;
    try {
      var A = window.AudioContext || window.webkitAudioContext; if (!A) return;
      var ctx = new A(), t = ctx.currentTime;
      [[988, 0], [1319, 0.09], [1568, 0.18]].forEach(function (n) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "triangle"; o.frequency.value = n[0];
        g.gain.setValueAtTime(0.0001, t + n[1]); g.gain.exponentialRampToValueAtTime(0.14, t + n[1] + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + n[1] + 0.22);
        o.connect(g); g.connect(ctx.destination); o.start(t + n[1]); o.stop(t + n[1] + 0.25);
      });
      setTimeout(function () { try { ctx.close(); } catch (e) {} }, 900);
    } catch (e) {}
  }

  function css() {
    if (document.getElementById("kid-rewards-css")) return;
    var st = document.createElement("style"); st.id = "kid-rewards-css";
    st.textContent =
      "#kid-coin-pill{position:fixed;top:8px;right:8px;z-index:40;display:inline-flex;align-items:center;gap:5px;min-height:36px;padding:3px 12px;" +
      "border:3px solid var(--purple-deep,#38245c);border-radius:999px;background:var(--yellow,#ffd329);color:var(--purple-deep,#38245c);" +
      "font:900 15px/1 var(--font,system-ui,sans-serif);text-decoration:none;box-shadow:0 3px 0 var(--shadow-color,rgba(57,35,98,.25))}" +
      "#kid-coin-pill:focus-visible{outline:3px solid var(--pink,#ff5f9f);outline-offset:2px}" +
      "#kid-coin-pill.bump b{display:inline-block;animation:hr-bump .5s}" +
      "#kid-reward{position:relative;margin:16px auto;z-index:40;width:min(440px,calc(100vw - 20px));max-height:70vh;overflow:auto;" +
      "box-sizing:border-box;padding:14px 14px 12px;border:3px solid #fff;border-radius:var(--radius-lg,23px);background:var(--card,#fffdf8);color:var(--ink,#29233b);" +
      "font:700 17px/1.35 var(--font,system-ui,sans-serif);box-shadow:0 8px 0 var(--shadow-color,rgba(57,35,98,.25)),0 0 0 3px var(--purple,#7350ff)}" +
      "#kid-reward.motion{animation:hr-up .35s cubic-bezier(.2,.9,.3,1.2)}" +
      "#kid-reward .hr-top{display:flex;align-items:center;justify-content:space-between;gap:8px}" +
      "#kid-reward .hr-coins{font-size:24px;font-weight:900;color:var(--purple-deep,#38245c)}" +
      "#kid-reward.motion .hr-coins span{display:inline-block;animation:hr-bump .6s}" +
      "#kid-reward .hr-note{font-size:14px;color:var(--ink-soft,#6b5f8a);margin:2px 0 6px}" +
      "#kid-reward .hr-joke{margin:6px 0 10px;font-size:18px}" +
      "#kid-reward .hr-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}" +
      "#kid-reward button,#kid-reward a.hr-btn{min-height:44px;padding:6px 12px;border:3px solid var(--purple-deep,#38245c);border-radius:14px;background:#fff;color:var(--purple-deep,#38245c);" +
      "font:900 15px/1 var(--font,system-ui,sans-serif);cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;box-shadow:0 3px 0 var(--shadow-color,rgba(57,35,98,.25))}" +
      "#kid-reward button.go{background:var(--purple,#7350ff);color:#fff}" +
      "#kid-reward button.hr-x{min-width:44px;justify-content:center}" +
      "#kid-reward button.saved{background:var(--pink,#ff5f9f);color:#fff}" +
      "#kid-reward .hr-fx{margin-top:6px;font-size:12px;font-weight:700;color:var(--ink-soft,#6b5f8a)}" +
      "#kid-reward .hr-fx button{min-height:32px;font-size:12px;padding:2px 8px;box-shadow:none}" +
      "@keyframes hr-up{from{transform:translateY(40px);opacity:0}}" +
      "@keyframes hr-bump{0%{transform:scale(.4)}60%{transform:scale(1.35)}100%{transform:scale(1)}}" +
      "@media print{#kid-coin-pill,#kid-reward{display:none!important}}";
    document.head.appendChild(st);
  }

  function pill() {
    if (!document.body) return;
    css();
    var a = document.getElementById("kid-coin-pill");
    if (!a) {
      a = document.createElement("a"); a.id = "kid-coin-pill"; a.href = "/shop/index.html";
      a.setAttribute("aria-label", "My Ammer Bucks. Open the Treasure Chest.");
      a.innerHTML = '<span aria-hidden="true">\u{1FA99}</span><b></b>';
      if (location.pathname.indexOf("/dress-to-impress") === 0) { a.style.top = "auto"; a.style.bottom = "70px"; a.style.right = "14px"; }
      document.body.appendChild(a);
    }
    refreshPill(false);
  }
  function refreshPill(bump) {
    var a = document.getElementById("kid-coin-pill"); if (!a || !window.KidCoins) return;
    var b = a.querySelector("b"), n = window.KidCoins.shown();
    if (b.textContent !== n) {
      b.textContent = n;
      if (bump && fx().motion) { a.classList.remove("bump"); void a.offsetWidth; a.classList.add("bump"); }
    }
  }

  function close() { if (hideT) clearTimeout(hideT); hideT = null; if (el && el.parentNode) el.parentNode.removeChild(el); el = null; }
  function show(info) {
    css(); close(); current = info;
    var J = window.KidJokes, motion = fx().motion;
    el = document.createElement("div"); el.id = "kid-reward"; el.setAttribute("role", "status"); el.setAttribute("aria-live", "polite");
    if (motion) el.className = "motion";
    var coinsLine = "";
    if (info.granted > 0) coinsLine = '<div class="hr-coins"><span aria-hidden="true">\u{1FA99}</span> +' + info.granted + " Ammer Buck" + (info.granted === 1 ? "" : "s") + "!</div>";
    else coinsLine = '<div class="hr-coins">✨ Nice work!</div>';
    var note = "";
    if (info.waiting) note = info.waiting + " more tomorrow! You've earned all of today's."; else if (info.capped) note = "That's lots of Ammer Bucks for today. Come back tomorrow for more!";
    else if (info.repeat) note = "You already got Ammer Bucks for that today. Here's a joke!";
    el.innerHTML = '<div class="hr-top">' + coinsLine + '<button class="hr-x" type="button" aria-label="Close">✕</button></div>' +
      (note ? '<div class="hr-note"></div>' : "") + '<div class="hr-joke"></div>' +
      '<div class="hr-row"><button class="go hr-more" type="button">\u{1F604} Tell me another</button>' +
      '<button class="hr-heart" type="button" aria-label="Save to my joke book" aria-pressed="false">♡</button>' +
      '<a class="hr-btn" href="/shop/jokes.html">\u{1F4D6} Joke book</a></div>' +
      '<div class="hr-fx"><button type="button" class="hr-snd"></button> <button type="button" class="hr-mot"></button></div>';
    if (note) el.querySelector(".hr-note").textContent = note;
    var jokeEl = el.querySelector(".hr-joke"), heart = el.querySelector(".hr-heart"), more = el.querySelector(".hr-more");
    function setJoke(j) {
      jokeEl.textContent = j ? j.text : "";
      var saved = !!(j && J && J.isSaved(j.text));
      heart.textContent = saved ? "♥" : "♡"; heart.classList.toggle("saved", saved); heart.setAttribute("aria-pressed", String(saved));
      current.joke = j;
    }
    function fxLabels() {
      var f = fx(); el.querySelector(".hr-snd").textContent = f.sound ? "\u{1F50A} Sound on" : "\u{1F507} Sound off";
      el.querySelector(".hr-mot").textContent = f.motion ? "✨ Wiggles on" : "✨ Wiggles off";
    }
    setJoke(info.joke); fxLabels();
    if (!info.joke) { more.hidden = true; heart.hidden = true; }
    more.onclick = function () { if (J) setJoke(J.next(info.theme)); resetTimer(); };
    heart.onclick = function () {
      var j = current.joke; if (!j || !J) return;
      if (J.isSaved(j.text)) J.unsave(j.text); else J.save(j.text);
      setJoke(j); resetTimer();
    };
    el.querySelector(".hr-x").onclick = close;
    el.querySelector(".hr-snd").onclick = function () { setFx({ sound: !fx().sound }); fxLabels(); };
    el.querySelector(".hr-mot").onclick = function () { setFx({ motion: !fx().motion }); fxLabels(); };
    document.body.appendChild(el);
    function resetTimer() { if (hideT) clearTimeout(hideT); hideT = setTimeout(close, 30000); }
    resetTimer();
    if (info.granted > 0) chime();
    refreshPill(true);
  }

  function process(app, evId, ctx) {
    var C = window.KidCoins, J = window.KidJokes;
    var ev = EVENTS[app + "." + evId] || EVENTS[evId] || { coins: (ctx && ctx.coins) || 2, theme: "" };
    var key = evId.indexOf(".") < 0 ? app + "." + evId : evId;
    var opts = { key: key + (ev.keyed && ctx && ctx.key != null ? ":" + ctx.key : ""), max: ev.max || 1 };
    var res = C ? C.earn(ev.coins, key, app, opts) : { granted: 0, capped: false, repeat: false };
    var joke = null; try { joke = J ? J.next(ev.theme) : null; } catch (e) {}
    show({ granted: res.granted, capped: res.capped, waiting: res.waiting, repeat: res.repeat, joke: joke, theme: ev.theme });
  }

  function done(app, evId, ctx) {
    try {
      if (failed) return;
      if (!ready) { queue.push([app, evId, ctx]); return; }
      process(app, evId, ctx || {});
    } catch (e) {}
  }

  window.KidRewards = { done: done, show: show, close: close, EVENTS: EVENTS, fx: fx };

  function boot() {
    var go = function () {
      Promise.all([window.KidCoins ? true : loadScript("/shared/coins.js"), window.KidJokes ? true : loadScript("/shared/jokes.js")]).then(function (r) {
        if (!window.KidCoins) { failed = true; queue = []; return; }
        ready = true; pill();
        var q = queue; queue = []; q.forEach(function (a) { try { process(a[0], a[1], a[2] || {}); } catch (e) {} });
      }).catch(function () { failed = true; queue = []; });
    };
    if (document.body) go(); else document.addEventListener("DOMContentLoaded", go);
  }
  window.addEventListener("kid:coins", function () { refreshPill(false); });
  window.addEventListener("storage", function (e) { if (e.key === "kid.coins.v1") refreshPill(true); });
  boot();
})();
