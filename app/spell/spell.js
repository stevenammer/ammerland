
(function () {
  var KID = ("a about above across after again against all almost alone along already also always am an and angry animal another answer any anyone anything appear are around ask at ate away baby back bad ball because become bed before began begin behind believe best better between big birthday black blue body book boy bread break bring brother brought brown build built busy buy by called came can car care carry catch caught change chicken child children circle city class clean climb close clothes cold color come could country cousin cut dad dance dark daughter day dear decide different dinner do does dog doll done door down draw dream dress drink drive during each early earth easy eat eight either else end enough even evening ever every everyone everything exactly except excited eye face fall family far farm fast father favorite feel feet fell few field find fine first fish five floor flower fly follow food foot for forest forget forgot found four friend from front fruit fun funny game garden gave get giraffe girl give glad go going gone good got grade grandma grandpa great green grew ground group grow guess guy had hair half hand happen happy hard has have he head hear heard heart heavy held help her here high him his hold home hope horse hot hour house how hundred hurry hurt idea if important in inside instead into is island it its jump just keep kind kitchen knew know large last late laugh learn leave left let letter library life light like line listen little live long look lost love lunch made make many may maybe me mean measure might mind minute miss money month more morning most mother mouth move much music must my name near need never new next nice night nine no none nose not note nothing now number of off often oh old on once one only open or other our out outside over own page paper part party pass people person pick picture piece place plant play please pocket point pretty probably problem promise pull push put question quick quiet quite rain read ready real really remember rest rich ride right river road room round run said same sat saw say school science sea second see seem sentence set seven several shall she shoes short should show side sign sing sister sit six sleep small smile snow so some someone something sometimes soon sorry sound spell spring stand star start stay step still stop story street strong study such summer sun sure surprise table take talk tall teach teacher tell ten than thank that the their them then there these they thing think third this those though thought three through time to today together told tomorrow tonight too took top toward town tree tried true try turn two uncle under until up upon us use usually very visit wait walk want warm was wash watch water way we wear weather week weigh weird well went were what when where which while white who whole whose why will wind window winter wish with without woman women wonder word work world would write wrong yard year yellow yes yesterday you young your zoo "
    + "monday tuesday wednesday thursday friday saturday sunday january february march april june july august september october november december christmas halloween thanksgiving easter birthday vacation chocolate delicious dangerous different especially excellent experience favorite february friend frightened gymnastics homework neighbor orange pizza popcorn princess puppy rainbow restaurant scissors sandwich special stomach strawberry suddenly surprise tomorrow treasure umbrella unicorn vegetable wednesday beautiful because believe caterpillar adventure hamster kitten bunny giraffe elephant dinosaur butterfly").split(/\s+/);
  var KIDSET = {}; KID.forEach(function (w, i) { if (w) KIDSET[w] = 1; });
  var CAPS = "monday tuesday wednesday thursday friday saturday sunday january february march april june july august september october november december christmas halloween thanksgiving easter".split(" ");
  var CAPSET = {}; CAPS.forEach(function (w) { CAPSET[w] = 1; });
  var DEFS = ("their|belongs to them: their dog|there|a place: over there|they're|short for they are|to|toward: go to school|too|also, or more than enough: me too|two|the number 2|" +
    "your|belongs to you: your shoes|you're|short for you are|its|belongs to it: its tail|it's|short for it is|whose|belongs to who|who's|short for who is|" +
    "here|in this place|hear|to listen with your ears|where|what place: where is my shoe?|wear|to put on clothes|were|more than one was|we're|short for we are|" +
    "write|to make letters and words|right|correct, or the opposite of left|new|not old|knew|already knew it|know|to be sure of something|no|the opposite of yes|" +
    "because|for the reason that: I smiled because I was happy|friend|someone you like and play with|enough|as much as you need|remember|to keep in your mind|" +
    "favorite|the one you like best|phone|you talk to people on it|said|told in words: she said hi|was|it was fun|people|more than one person|through|going in one side and out the other|" +
    "thought|an idea in your head, or what you did when you thought|though|even if|tough|strong, or hard|laugh|what you do when something is funny|again|one more time|" +
    "beautiful|very pretty|different|not the same|library|a place full of books you can borrow|science|learning how things work|school|where you learn|" +
    "everyone|every person|could|I could do it|would|I would go|should|I should help|giraffe|a very tall animal with a long neck|" +
    "until|up to the time: wait until 3|together|with each other|everything|all the things|something|a thing you do not name|someone|a person you do not name|" +
    "wednesday|the day after Tuesday|february|the shortest month|favorite|my favorite color is green|neighbor|a person who lives close to you|" +
    "caterpillar|a baby butterfly that crawls|chocolate|a sweet treat made from cocoa|sandwich|food between two pieces of bread|restaurant|a place you pay to eat|" +
    "scissors|you cut paper with them|umbrella|keeps the rain off you|unicorn|a horse with one horn|treasure|gold and jewels|vegetable|a plant you eat, like carrots|" +
    "pretty|nice to look at|surprise|something you did not expect|special|not ordinary|different|not the same|usually|most of the time|sometimes|not always, just now and then|" +
    "off|not on|of|a piece of the pie|quiet|with very little sound|quite|very, or pretty much|piece|a part of something|peace|calm and quiet|" +
    "buy|to get something with money|by|next to: sit by me|bye|what you say when you leave|hour|60 minutes|our|belongs to us|" +
    "weird|strange|height|how tall something is|weigh|to find how heavy|break|to crack into pieces|brake|stops a car|" +
    "dessert|a sweet treat after dinner|desert|a hot dry place|knife|you cut food with it|knee|the bend in your leg|wrote|already wrote it|" +
    "answer|what you say to a question|question|something you ask|guess|to say what you think without knowing|guest|a visitor|" +
    "heart|it pumps your blood|hungry|wanting food|island|land with water all around|jewelry|rings and necklaces|knock|to tap on a door|" +
    "mountain|a very big hill|exciting|full of fun|early|before the usual time|learn|to find out how|great|really good|group|a bunch together").split("|");
  var DEF = {}; for (var di = 0; di + 1 < DEFS.length; di += 2) DEF[DEFS[di]] = DEFS[di + 1];

  var words = null, ranks = null, ready = null, N = 1;
  var VOW = /[aeiouy]/;
  var CLASS = { c: "k", k: "k", q: "k", s: "s", z: "s", f: "f", v: "f", d: "d", t: "d", g: "g", j: "g", m: "m", n: "m", b: "b", p: "b" };
  var ROUGH = { enough: 1, rough: 1, tough: 1, cough: 1, laugh: 1, laughter: 1, laughing: 1, laughed: 1, enuf: 1 };

  function phon(w) {
    w = w.toLowerCase().replace(/[^a-z]/g, "");
    if (ROUGH[w]) w = w.replace(/ough|augh/, "uf").replace(/ugh/, "uf");
    w = w.replace(/^(kn|gn|wr|ps)/, function (m) { return m[1]; }).replace(/^wh/, "w").replace(/^x/, "z");
    w = w.replace(/ph/g, "f").replace(/ght/g, "t").replace(/gh$/, "").replace(/ough/g, "o").replace(/augh/g, "a").replace(/igh/g, "i");
    w = w.replace(/tch/g, "#").replace(/ch/g, "#").replace(/sh/g, "$").replace(/(ti|ci|si)(?=[aeiou])/g, "$").replace(/th/g, "0");
    w = w.replace(/dge/g, "j").replace(/ck/g, "k").replace(/qu/g, "kw").replace(/q/g, "k").replace(/x/g, "ks");
    w = w.replace(/c(?=[eiy])/g, "s").replace(/c/g, "k").replace(/z/g, "s");
    w = w.replace(/mb$/, "m").replace(/mb(?=[a-z]*$)/, function (m) { return m; });
    w = w.replace(/([^aeiouy])e$/, "$1").replace(/([bcdfghjklmnpqrstvwxz#$0])\1+/g, "$1");
    w = w.replace(/[aeiouy]+/g, "V");
    return w;
  }
  function isV(c) { return c === "V"; }

  var ISV = { a: 1, e: 1, i: 1, o: 1, u: 1, y: 1 };
  function subCost(a, b, phonetic) {
    if (a === b) return 0;
    if (phonetic) return 1;
    var va = ISV[a], vb = ISV[b];
    if (va && vb) return 0.5;
    if (!va && !vb && CLASS[a] && CLASS[a] === CLASS[b]) return 0.5;
    return 1;
  }
  function indel(c, prev, phonetic) {
    if (phonetic) return c === "V" ? 0.6 : 1;
    if (c === prev) return 0.3;
    return ISV[c] ? 0.6 : 1;
  }
  var R0 = new Float64Array(64), R1 = new Float64Array(64), R2 = new Float64Array(64);
  function dist(a, b, phonetic, cap) {
    var n = a.length, m = b.length;
    if (n > 40 || m > 40) return cap + 1;
    var p2 = R0, p1 = R1, cu = R2, i, j, t;
    p1[0] = 0;
    for (j = 1; j <= m; j++) p1[j] = p1[j - 1] + indel(b[j - 1], b[j - 2], phonetic);
    for (i = 1; i <= n; i++) {
      var ai = a[i - 1], ap = a[i - 2], di = indel(ai, ap, phonetic);
      cu[0] = p1[0] + di;
      var rowMin = cu[0];
      for (j = 1; j <= m; j++) {
        var bj = b[j - 1];
        var v = p1[j - 1] + (ai === bj ? 0 : subCost(ai, bj, phonetic));
        var x = p1[j] + di; if (x < v) v = x;
        x = cu[j - 1] + indel(bj, b[j - 2], phonetic); if (x < v) v = x;
        if (i > 1 && j > 1 && ai === b[j - 2] && ap === bj) { x = p2[j - 2] + 0.6; if (x < v) v = x; }
        cu[j] = v; if (v < rowMin) rowMin = v;
      }
      if (rowMin > cap) return cap + 1;
      t = p2; p2 = p1; p1 = cu; cu = t;
    }
    return p1[m];
  }

  function lt(w) {
    if (ROUGH[w]) w = w.replace(/(ou|au)gh/, "uf").replace(/ugh/, "uf");
    return w.replace(/^(kn|gn|wr)/, function (m) { return m[1]; }).replace(/^wh/, "w").replace(/ph/g, "f").replace(/ck/g, "k").replace(/(?!^)gh(?![aeiou])/g, "");
  }
  var CONTR = "don't didn't doesn't isn't wasn't couldn't wouldn't shouldn't hasn't haven't aren't weren't can't won't i'm i've i'll you're they're we're he's she's that's what's let's there's here's who's it's".split(" ");
  var phonCache = null, ltCache = null, disp = {};
  function build(list) {
    var seen = {}, out = [];
    list.forEach(function (w) { if (w && !seen[w]) { seen[w] = 1; out.push(w); } });
    KID.forEach(function (w) { if (w && !seen[w]) { seen[w] = 1; out.push(w); } });
    CONTR.forEach(function (c) { var k = c.replace(/'/g, ""); disp[k] = disp[k] || c; if (!seen[k]) { seen[k] = 1; out.push(k); KIDSET[k] = 1; } });
    words = out; N = out.length; ranks = {}; phonCache = new Array(N); ltCache = new Array(N);
    for (var i = 0; i < N; i++) { ranks[out[i]] = i; phonCache[i] = phon(out[i]); ltCache[i] = lt(out[i]); }
  }

  function suggest(input) {
    input = String(input || "").toLowerCase().replace(/[^a-z]/g, "");
    if (!input) return { exact: false, items: [] };
    var exact = Object.prototype.hasOwnProperty.call(ranks, input) && ranks[input] < 30000 + 400;
    var pin = phon(input), lin = lt(input), items = [], i;
    for (i = 0; i < N; i++) {
      var w = words[i];
      if (Math.abs(w.length - input.length) > 3) continue;
      var d1 = dist(lin, ltCache[i], false, 2.8);
      var d2 = dist(pin, phonCache[i], true, 2.2);
      if (d1 > 2.8 && d2 > 2.2) continue;
      var base = Math.min(d1 * 0.8 + d2 * 0.35, d1 * 1.05 + 0.4);
      if (d2 === 0) base = Math.min(base, d1 * 0.55 + 0.1);
      if (w[0] !== input[0] && phonCache[i][0] !== pin[0]) base += 0.9;
      var boost = 1.1 * (1 - Math.log(i + 2) / Math.log(N + 2)) + (KIDSET[w] ? 0.9 : 0);
      items.push({ word: w, cost: base - boost, base: base });
    }
    items.sort(function (a, b) { return a.cost - b.cost; });
    var shown = [];
    var closest = 9; for (i = 0; i < items.length; i++) if (items[i].base < closest) closest = items[i].base;
    if (closest > 1.9) items = [];
    for (i = 0; i < items.length && shown.length < 4; i++) {
      if (items[i].base > 2.3) continue;
      if (shown.length && items[i].cost > shown[0].cost + 1.6) break;
      if (items[i].word === input) { exact = true; }
      shown.push(items[i]);
    }
    return { exact: exact, items: shown.map(function (x) { var show = disp[x.word] || x.word; return { word: show, def: DEF[show] || DEF[x.word] || "", cap: !!CAPSET[x.word] }; }) };
  }

  function spokenWord(text) {
    text = String(text || "").trim();
    var word = text.replace(/^\s*(?:(?:how do i|how do you) spell|spell)(?:\s+the\s+word)?\s+/i, "").replace(/[?!.,]+\s*$/, "").trim();
    return word || text;
  }
  function spokenCandidates(text) { return suggest(spokenWord(text)); }
  var api = { suggest: suggest, phon: phon, spokenWord: spokenWord, spokenCandidates: spokenCandidates, build: build, load: loadWords, ready: function () { return !!words; } };
  if (typeof window !== "undefined") window.KidSpell = api;
  if (typeof module !== "undefined") module.exports = api;
  if (typeof document === "undefined" || typeof window === "undefined" || !document.body && !document.documentElement) return;

  function loadWords() {
    if (ready) return ready;
    ready = new Promise(function (res, rej) {
      if (window.KID_SPELL_WORDS) { build(window.KID_SPELL_WORDS.split("\n")); return res(); }
      var s = document.createElement("script"); s.src = "/spell/words.js";
      s.onload = function () { build(window.KID_SPELL_WORDS.split("\n")); res(); };
      s.onerror = function () { ready = null; rej(new Error("words")); };
      document.head.appendChild(s);
    });
    return ready;
  }
  function mount() {
    if (document.getElementById("kid-spell-host")) return;
    var host = document.createElement("div"); host.id = "kid-spell-host";
    host.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:2147483000;font:18px/1.3 system-ui,sans-serif";
    var root = host.attachShadow({ mode: "open" });
    root.innerHTML = '<style>' +
      '*{box-sizing:border-box}button{pointer-events:auto;-webkit-tap-highlight-color:transparent}' +
      '.fab{position:fixed;right:max(10px,env(safe-area-inset-right));bottom:max(10px,env(safe-area-inset-bottom));display:flex;align-items:center;justify-content:center;gap:6px;width:calc(50vw - 16px);max-width:300px;border:2px solid #fff;border-radius:18px;background:linear-gradient(135deg,#7350ff,#ff5f9f);color:#fff;font:800 clamp(13px,4vw,17px) system-ui;padding:7px 9px;min-height:54px;box-shadow:0 4px 14px rgba(0,0,0,.3);cursor:pointer;white-space:nowrap}' +
      '.fab:active{transform:scale(.97)}' +
      ':host(.keyboard) .fab{display:none}:host(.tool-open) .fab{display:none}' +
      '.sheet{position:fixed;left:0;right:0;bottom:var(--kid-viewport-bottom,0px);max-height:min(88vh,var(--kid-visible-height,88vh));overflow:auto;overscroll-behavior:contain;background:#fffaf2;border-radius:22px 22px 0 0;box-shadow:0 -6px 30px rgba(0,0,0,.35);padding:16px 16px 22px;display:none;pointer-events:auto}' +
      '.sheet.open{display:block}.top{display:flex;justify-content:space-between;align-items:center;gap:8px}' +
      'h2{margin:0;font-size:22px;color:#4b2a8a}.x{border:0;background:#eee;border-radius:99px;font-size:22px;width:46px;height:46px;cursor:pointer}' +
      '.row{display:flex;gap:8px;margin:12px 0}input{flex:1;min-width:0;font:24px system-ui;padding:12px 14px;border:3px solid #cdb6f5;border-radius:14px;background:#fff}' +
      '.go{border:0;border-radius:14px;background:#2e9d5b;color:#fff;font:700 20px system-ui;padding:0 20px;cursor:pointer}' +
      '.voiceRow{display:flex;align-items:center;gap:8px;margin:10px 0}.voice{min-height:48px;border:2px solid #38245c;border-radius:14px;background:#7350ff;color:#fff;font:700 16px system-ui;padding:7px 14px;cursor:pointer}.voiceMsg{font-size:14px;color:#5b5270;min-height:22px}' +
      '.hint{color:#6b5a85;font-size:16px;margin:4px 0 8px}' +
      '.card{display:flex;align-items:center;gap:8px;background:#fff;border:3px solid #e6dcf7;border-radius:16px;padding:10px 12px;margin:10px 0}' +
      '.card.best{border-color:#2e9d5b}.w{flex:1}.big{font:700 34px system-ui;letter-spacing:2px;color:#2b2b2b;word-break:break-word}' +
      '.letters{font-size:16px;color:#7a4bd1;letter-spacing:5px;font-weight:700}.def{font-size:16px;color:#5b5b5b;margin-top:2px}' +
      '.say{border:0;border-radius:99px;background:#ffd24d;font-size:24px;width:48px;height:48px;cursor:pointer;flex:none}.choose{min-height:48px;border:0;border-radius:12px;background:#2e9d5b;color:#fff;font:700 14px system-ui;padding:6px 10px;cursor:pointer;flex:none}' +
      ':host(.portal) .fab{position:static;width:100%;max-width:none}' +
      '.msg{font-size:19px;color:#4b2a8a;margin:8px 0}</style>' +
      '<button class="fab" aria-label="How do I spell?"><span aria-hidden="true">✏️</span> How do I spell?</button>' +
      '<div class="sheet" role="dialog" aria-label="How do I spell?"><div class="top"><h2>How do I spell...?</h2><button class="x" aria-label="Close">×</button></div>' +
      '<div class="hint">Type it however it sounds. Any try is a good try!</div><div class="voiceRow"><button type="button" class="voice" aria-pressed="false">🎙️ Talk</button><span class="voiceMsg" aria-live="polite">You can type anytime.</span></div>' +
      '<div class="row"><input type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="type here" aria-label="the word"><button class="go">Find it</button></div>' +
      '<div class="out" aria-live="polite"></div></div>';
    var portalTools = document.getElementById("portalTools");
    if (portalTools) {
      host.classList.add("portal");
      host.style.position = "relative"; host.style.inset = "auto";
      portalTools.appendChild(host);
    } else document.documentElement.appendChild(host);
    var fab = root.querySelector(".fab"), sheet = root.querySelector(".sheet"), input = root.querySelector("input"), out = root.querySelector(".out");
    var voiceMsg = root.querySelector(".voiceMsg");
    var voiceButton = root.querySelector(".voice");
    function say(text) {
      if (window.KidSpeech) { window.KidSpeech.speak(text, { purpose: "spelling", rate: 0.85 }); return; }
      try { var u = new SpeechSynthesisUtterance(text); u.rate = 0.85; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) {}
    }
    function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
    function show(r) {
      if (!r.items.length) { out.innerHTML = '<div class="msg">Hmm, I\'m not sure about that one. Try typing it another way, how it sounds to you.</div>'; return; }
      var head = r.exact ? '<div class="msg">✅ That one is spelled right! Here it is:</div>' : '<div class="msg">Is it one of these?</div>';
      out.innerHTML = head + r.items.map(function (it, i) {
        var shownWord = it.cap ? it.word[0].toUpperCase() + it.word.slice(1) : it.word;
        return '<div class="card' + (i === 0 ? " best" : "") + '"><div class="w"><div class="big">' + esc(shownWord) + '</div><div class="letters">' + esc(shownWord.split("").join(" ")) + '</div>' +
          (it.def ? '<div class="def">' + esc(it.def) + '</div>' : "") + '</div><button class="choose" data-w="' + esc(shownWord) + '" aria-label="Choose ' + esc(shownWord) + '">Choose</button><button class="say" data-w="' + esc(shownWord) + '" aria-label="Hear ' + esc(shownWord) + '">🔊</button></div>';
      }).join("");
    }
    function go() {
      var v = input.value.trim(); if (!v) { out.innerHTML = ""; return; }
      out.innerHTML = '<div class="msg">Looking...</div>';
      loadWords().then(function () { show(suggest(v)); }, function () { out.innerHTML = '<div class="msg">The word helper is asleep. Ask a grown-up.</div>'; });
    }
    fab.onclick = function () { sheet.classList.add("open"); document.dispatchEvent(new CustomEvent("kid:tool-open", {detail:true})); loadWords().catch(function () {}); setTimeout(function () { input.focus(); }, 50); };
    root.querySelector(".x").onclick = function () { sheet.classList.remove("open"); document.dispatchEvent(new CustomEvent("kid:tool-open", {detail:false})); };
    root.querySelector(".go").onclick = go;
    input.addEventListener("keydown", function (e) { e.stopPropagation(); if (e.key === "Enter") go(); });
    input.addEventListener("keyup", function (e) { e.stopPropagation(); });
    out.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-w]"); if (!b) return;
      var word = b.getAttribute("data-w");
      if (b.classList.contains("say")) say(word);
      else { input.value = word; show(suggest(word)); input.focus(); }
    });
    if (window.KidCapture && window.KidCapture.attachVoice) {
      window.KidCapture.attachVoice(voiceButton, function (text) {
        var heard = spokenWord(text);
        var results = spokenCandidates(text);
        if (!results.items.length) {
          out.innerHTML = '<div class="msg">I heard “' + esc(heard) + '”, but I’m not sure which word you mean. Try saying it again or type how it sounds.</div>';
          return "I’m not sure which word you mean. Try saying it again or type how it sounds.";
        }
        show(results);
        return "Here are some words that might match. Tap one to choose it.";
      }, function (message) { voiceMsg.textContent = message; });
    } else {
      voiceButton.addEventListener("click", function () { voiceMsg.textContent = "Voice typing isn't ready here. You can type the word instead."; });
    }
    function syncKeyboard(event) {
      var target = event && event.composedPath ? event.composedPath()[0] : event.target;
      var active = target && /^(INPUT|TEXTAREA)$/.test(target.tagName || "");
      host.classList.toggle("keyboard", !!active);
    }
    document.addEventListener("focusin", syncKeyboard, true);
    document.addEventListener("focusout", function () { setTimeout(function () {
      var active = document.activeElement;
      while (active && active.shadowRoot && active.shadowRoot.activeElement) active = active.shadowRoot.activeElement;
      host.classList.toggle("keyboard", !!(active && /^(INPUT|TEXTAREA)$/.test(active.tagName || "")));
    }, 120); }, true);
    document.addEventListener("kid:tool-open", function (event) { host.classList.toggle("tool-open", !!event.detail); });
    function fitVisibleViewport() {
      var viewport = window.visualViewport;
      if (!viewport) return;
      host.style.setProperty("--kid-visible-height", viewport.height + "px");
      host.style.setProperty("--kid-viewport-bottom", Math.max(0, window.innerHeight - viewport.offsetTop - viewport.height) + "px");
    }
    fitVisibleViewport();
    if (window.visualViewport) { window.visualViewport.addEventListener("resize", fitVisibleViewport); window.visualViewport.addEventListener("scroll", fitVisibleViewport); }
  }
  if (document.body) mount(); else document.addEventListener("DOMContentLoaded", mount);
})();
