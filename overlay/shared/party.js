// The party picture behind a win: badge and confetti drawn on a canvas. Sound stays with the app's own.
var CelebrationKit = (function () {
  var COLORS = ["#e2603f", "#f2b134", "#2e9e6b", "#2277bb", "#d63384", "#7b5ea7"];
  var KINDS = {
    "small-win":   { text: "You did it!",     ms: 1600, count: 28, notes: [523.25, 659.25, 783.99] },
    "big-win":     { text: "Wow, big win!",   ms: 2600, count: 70, notes: [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5] },
    "new-sticker": { text: "New sticker!",    ms: 2200, count: 18, notes: [880, 1174.66, 1567.98] },
    "all-done":    { text: "All done!",       ms: 2800, count: 45, notes: [392, 523.25, 659.25, 783.99] }
  };
  var ALIASES = { small: "small-win", big: "big-win", sticker: "new-sticker", done: "all-done" };
  var sharedMuted = false;
  var audioCtx = null;
  var liveSounds = [];

  function setMuted(v) { sharedMuted = !!v; if (sharedMuted) stopSounds(); }
  function isMuted() { return sharedMuted; }

  function stopSounds() {
    liveSounds.forEach(function (s) { try { s.stop(); } catch (e) { /* already stopped */ } });
    liveSounds = [];
  }

  function playNotes(notes) {
    var AC = (typeof window !== "undefined") && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return;
    try {
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === "suspended" && audioCtx.resume) audioCtx.resume();
      var t0 = audioCtx.currentTime + 0.02;
      notes.forEach(function (freq, i) {
        var osc = audioCtx.createOscillator();
        var gain = audioCtx.createGain();
        osc.type = "triangle";
        osc.frequency.value = freq;
        var start = t0 + i * 0.13;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.16, start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.34);
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.start(start); osc.stop(start + 0.4);
        liveSounds.push(osc);
        osc.onended = function () {
          var at = liveSounds.indexOf(osc);
          if (at >= 0) liveSounds.splice(at, 1);
        };
      });
    } catch (e) { /* sound is a treat, never a blocker */ }
  }

  function prefersReduced() {
    return typeof window !== "undefined" && window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function star(ctx, x, y, r, rot) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var rad = i % 2 === 0 ? r : r * 0.45;
      var a = rot + i * Math.PI / 5 - Math.PI / 2;
      var px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
  }

  function heart(ctx, x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.85);
    ctx.bezierCurveTo(x - s * 1.3, y, x - s * 0.7, y - s, x, y - s * 0.35);
    ctx.bezierCurveTo(x + s * 0.7, y - s, x + s * 1.3, y, x, y + s * 0.85);
    ctx.closePath(); ctx.fill();
  }

  function check(ctx, x, y, s, color, width) {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x - s * 0.55, y + s * 0.05);
    ctx.lineTo(x - s * 0.15, y + s * 0.45);
    ctx.lineTo(x + s * 0.6, y - s * 0.45);
    ctx.stroke();
  }

  function scallopBadge(ctx, x, y, r, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    var bumps = 14;
    for (var i = 0; i <= bumps * 2; i++) {
      var a = i * Math.PI / bumps;
      var rad = r * (i % 2 === 0 ? 1 : 0.9);
      var px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(x, y, r * 0.78, 0, Math.PI * 2); ctx.fill();
  }

  function makeParticles(kind, w, h, count) {
    var parts = [];
    for (var i = 0; i < count; i++) {
      var p = {
        color: COLORS[i % COLORS.length],
        shape: i % 3, /* 0 rect, 1 circle, 2 star */
        size: 5 + (i * 37 % 9),
        rot: (i * 53 % 360) * Math.PI / 180,
        spin: ((i * 29 % 7) - 3) * 0.6,
        delay: (i % 10) * 0.03
      };
      if (kind === "big-win" || kind === "all-done") {
        p.x = (i * 97 % 100) / 100 * w;
        p.y = -20 - (i * 61 % 40) / 100 * h;
        p.vx = ((i * 41 % 11) - 5) * 9;
        p.vy = 90 + (i * 31 % 70);
        p.grav = 26;
      } else { /* burst out from the middle, then drift down gently */
        var a = i / count * Math.PI * 2;
        var speed = 90 + (i * 43 % 130);
        p.x = w / 2; p.y = h * 0.44;
        p.vx = Math.cos(a) * speed;
        p.vy = Math.sin(a) * speed - 60;
        p.grav = 190;
      }
      parts.push(p);
    }
    return parts;
  }

  function drawScene(ctx, kind, w, h, parts, t, progress) {
    ctx.clearRect(0, 0, w, h);
    var cx = w / 2, cy = h * 0.44;
    var pop = Math.min(1, progress * 4);            /* badge grows in, then stays */
    var ease = 1 - Math.pow(1 - pop, 3);
    var fade = progress > 0.82 ? Math.max(0, 1 - (progress - 0.82) / 0.18) : 1;
    ctx.globalAlpha = fade;

    if (kind === "all-done") { /* calm rainbow over the badge */
      var bands = ["#e2603f", "#f2b134", "#2e9e6b", "#2277bb"];
      ctx.lineWidth = Math.max(8, w * 0.022);
      bands.forEach(function (c, i) {
        ctx.strokeStyle = c;
        ctx.beginPath();
        ctx.arc(cx, cy + h * 0.16, (0.30 - i * 0.035) * w * ease + 1, Math.PI, Math.PI * 2);
        ctx.stroke();
      });
    }

    parts.forEach(function (p) {
      var lt = Math.max(0, t - p.delay);
      if (lt === 0) return;
      var x = p.x + p.vx * lt;
      var y = p.y + p.vy * lt + 0.5 * p.grav * lt * lt;
      if (y > h + 24) return;
      ctx.fillStyle = p.color;
      if (p.shape === 0) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(p.rot + p.spin * lt);
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); ctx.restore();
      } else if (p.shape === 1) {
        ctx.beginPath(); ctx.arc(x, y, p.size / 2, 0, Math.PI * 2); ctx.fill();
      } else {
        star(ctx, x, y, p.size * 0.75, p.rot + p.spin * lt * 0.5);
      }
    });

    var r = Math.min(w, h) * (kind === "small-win" ? 0.13 : 0.17) * ease;
    if (r > 2) {
      if (kind === "new-sticker") {
        scallopBadge(ctx, cx, cy, r * 1.25, "#d63384");
        ctx.fillStyle = "#f2b134";
        star(ctx, cx, cy, r * 0.72, 0);
        ctx.fillStyle = "#e2603f";
        heart(ctx, cx, cy + r * 0.08, r * 0.3);
      } else if (kind === "all-done") {
        scallopBadge(ctx, cx, cy, r * 1.1, "#2277bb");
        check(ctx, cx, cy, r * 0.75, "#2e9e6b", Math.max(5, r * 0.16));
      } else if (kind === "big-win") {
        scallopBadge(ctx, cx, cy, r * 1.15, "#f2b134");
        ctx.fillStyle = "#e2603f";
        star(ctx, cx, cy, r * 0.7, 0);
      } else {
        ctx.fillStyle = "#2e9e6b";
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
        check(ctx, cx, cy, r * 0.8, "#ffffff", Math.max(5, r * 0.18));
      }
    }
    ctx.globalAlpha = 1;
  }

  function celebrate(container, kind, options) {
    options = options || {};
    kind = ALIASES[kind] || kind;
    if (!KINDS[kind]) kind = "small-win";
    var spec = KINDS[kind];
    var duration = Math.max(300, Math.min(2800, options.duration || spec.ms));
    var reduced = typeof options.reducedMotion === "boolean" ? options.reducedMotion : prefersReduced();
    var muted = typeof options.muted === "boolean" ? options.muted : sharedMuted;

    if (!container || typeof document === "undefined") {
      if (options.onDone) options.onDone();
      return function () {};
    }
    if (window.getComputedStyle && window.getComputedStyle(container).position === "static") {
      container.style.position = "relative";
    }

    var overlay = document.createElement("div");
    overlay.setAttribute("role", "status");
    overlay.setAttribute("aria-label", options.message || spec.text);
    overlay.style.cssText = "position:absolute;inset:0;z-index:50;cursor:pointer;" +
      "display:flex;flex-direction:column;align-items:center;justify-content:flex-end;" +
      "padding-bottom:7%;touch-action:manipulation;";
    var canvas = document.createElement("canvas");
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;";
    var label = document.createElement("div");
    label.textContent = options.message || spec.text;
    label.style.cssText = "position:relative;background:#ffffff;color:#333333;" +
      "font:700 clamp(22px,6vw,36px) 'Comic Sans MS','Chalkboard SE',Verdana,sans-serif;" +
      "padding:10px 26px;border-radius:999px;box-shadow:0 4px 14px rgba(0,0,0,.22);pointer-events:none;";
    overlay.appendChild(canvas);
    overlay.appendChild(label);
    container.appendChild(overlay);

    var w = container.clientWidth || 320;
    var h = container.clientHeight || 320;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var parts = makeParticles(kind, w, h, spec.count);

    var done = false, raf = 0, timer = 0;
    function cleanup() {
      if (done) return;
      done = true;
      if (raf && window.cancelAnimationFrame) window.cancelAnimationFrame(raf);
      if (timer) clearTimeout(timer);
      overlay.removeEventListener("pointerdown", cleanup);
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      else if (overlay.remove) overlay.remove();
      if (options.onDone) options.onDone();
    }
    overlay.addEventListener("pointerdown", cleanup); /* a tap skips it */

    if (!muted) playNotes(spec.notes);

    if (reduced) {
      /* Calm still picture: badge and a few settled stars, no movement. */
      drawScene(ctx, kind, w, h, parts.slice(0, 12), 0.55, 0.5);
      timer = setTimeout(cleanup, Math.min(duration, 1600));
    } else {
      var start = null;
      var frame = function (now) {
        if (done) return;
        if (start === null) start = now;
        var elapsed = now - start;
        drawScene(ctx, kind, w, h, parts, elapsed / 1000, Math.min(1, elapsed / duration));
        if (elapsed >= duration) { cleanup(); return; }
        raf = window.requestAnimationFrame(frame);
      };
      raf = window.requestAnimationFrame(frame);
      timer = setTimeout(cleanup, duration + 120); /* hard stop, always under 3 s */
    }
    return cleanup;
  }

  return { celebrate: celebrate, setMuted: setMuted, isMuted: isMuted,
           kinds: Object.keys(KINDS) };
})();

if (typeof window !== "undefined") window.CelebrationKit = CelebrationKit;

