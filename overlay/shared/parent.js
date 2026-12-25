// Loaded on every screen: stops links that leave the app and applies the parent's limits.
// What she is called, if a grown-up typed it on the Grown-ups page. Blank is fine everywhere.
window.myName = () => { try { return (localStorage.getItem('kid.name') || '').replace(/[<>&"\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20); } catch (e) { return ''; } };
// The one way to put her name on things: myOwn('Room') is "Robin's Room" or "My Room", myOwn('Craft', true) is
// "RobinCraft" or "MyCraft", myBy('Authored') is "Authored by Robin" or "Authored by Me".
window.myOwn = (thing, joined) => { const me = window.myName(); return joined ? (me || 'My') + thing : (me ? me + (/s$/i.test(me) ? "' " : "'s ") : 'My ') + thing; };
window.myBy = (did) => `${did} by ${window.myName() || 'Me'}`;
(function () {
  const SETTINGS = 'parent.settings', USED = 'parent.used';
  // Nothing stored reads as {}; something stored that will not parse reads as null.
  const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return null; } };
  document.addEventListener('click', (event) => {
    const link = event.target.closest && event.target.closest('a[href]');
    if (link && link.href && new URL(link.href, location.href).origin !== location.origin && !/^(blob|data):/.test(link.href)) {
      event.preventDefault(); event.stopPropagation();
    }
  }, true);
  // The grown-up corners inside games open only just after the PIN was typed.
  document.addEventListener('click', (event) => {
    const corner = event.target.closest && event.target.closest('#editBtn, #tabParent');
    // A clock moved back must not stretch the three minutes.
    const left = Number(sessionStorage.getItem('parent.ok')) - Date.now();
    if (corner && !(left > 0 && left <= 180000)) {
      event.preventDefault(); event.stopImmediatePropagation();
      window.parentAsk();
    }
  }, true);
  window.parentAsk = () => location.assign('/parent/index.html');
  // Read-aloud: stand in for the browser speech the Android WebView doesn't have.
  if (window.DeviceSpeech && !window.speechSynthesis) {
    let next = 0;
    const waiting = new Map();
    const finish = (id) => {
      const u = waiting.get(id);
      if (!u) return;
      waiting.delete(id);
      if (u.onend) u.onend({ utterance: u });
    };
    window.__spoken = finish;
    window.SpeechSynthesisUtterance = function (text) {
      Object.assign(this, { text: String(text || ''), rate: 1, pitch: 1, volume: 1, lang: 'en-US', voice: null, onstart: null, onend: null, onerror: null });
    };
    const synth = {
      speak(u) {
        const id = ++next;
        waiting.set(id, u);
        if (window.DeviceSpeech.speak(id, u.text, u.rate || 1, u.pitch || 1)) { if (u.onstart) u.onstart({ utterance: u }); }
        else setTimeout(() => finish(id), 0);
      },
      cancel() { window.DeviceSpeech.stop(); for (const id of [...waiting.keys()]) finish(id); },
      pause() { synth.cancel(); },
      resume() {},
      getVoices: () => [],
      addEventListener() {},
      removeEventListener() {},
      get speaking() { return waiting.size > 0; },
      pending: false,
      paused: false,
    };
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: synth });
    addEventListener('pagehide', () => window.DeviceSpeech.stop());
  }
  // Home button or screen off: everything goes quiet. It comes back only if sound isn't muted.
  const away = () => document.visibilityState === 'hidden';
  const sounds = new Set(), held = new Set();
  // The limit cover. While it is up, or the screen is away, nothing may make a sound.
  let cover = null;
  const quiet = () => away() || !!cover;
  const hush = () => {
    for (const c of sounds) {
      if (c.state === 'closed') sounds.delete(c);
      else if (c.state === 'running') { held.add(c); c.suspend(); }
    }
  };
  const wake = () => {
    if (quiet()) return;
    if (localStorage.getItem('wow.muted') !== '1') for (const c of held) if (c.state !== 'closed') c.resume();
    held.clear();
  };
  for (const name of ['AudioContext', 'webkitAudioContext']) {
    const Real = window[name];
    if (!Real) continue;
    window[name] = class extends Real {
      constructor(...args) { super(...args); sounds.add(this); if (quiet()) { held.add(this); super.suspend(); } }
      resume() { if (quiet()) { held.add(this); return Promise.resolve(); } return super.resume(); }
    };
  }
  const speech = window.speechSynthesis;
  if (speech && speech.speak) {
    const speak = speech.speak.bind(speech);
    speech.speak = (u) => { if (!away()) speak(u); else if (u.onend) setTimeout(() => u.onend({ utterance: u }), 0); };
  }
  document.addEventListener('visibilitychange', () => {
    if (away()) {
      hush();
      if (window.speechSynthesis) window.speechSynthesis.cancel();
      for (const media of document.querySelectorAll('audio,video')) media.pause();
    } else wake();
  });
  // Shown while the dress-up runway builds. Only transform animates, so it keeps moving during the stall.
  let wait = null;
  window.runwayWait = (on) => {
    if (!on) { if (wait) wait.remove(); wait = null; return; }
    wait = document.createElement('div');
    wait.style.cssText = 'position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;background:radial-gradient(circle at 50% 40%,#ff4fa3,#3b1d8f);color:#fff;font:800 32px system-ui;text-align:center';
    wait.innerHTML = '<div style="font-size:90px;line-height:1">⭐</div><div>Setting up your runway…</div>';
    document.body.append(wait);
    wait.firstChild.animate([{ transform: 'rotate(0) scale(1)' }, { transform: 'rotate(180deg) scale(1.3)' }, { transform: 'rotate(360deg) scale(1)' }], { duration: 1100, iterations: Infinity });
    setTimeout(() => window.runwayWait(false), 20000);
  };
  if (window.DevicePrinter) window.print = () => window.DevicePrinter.print();

  // Small hands: anything tappable is at least 48 by 48.
  // Measuring makes the browser lay the page out again, which is slow on a tablet, so only what
  // is new or really changed is measured, and at most four times a second.
  const TAPPABLE = 'button,a[href],select,input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file])';
  function grow(roots) {
    const found = new Set();
    for (const root of roots) {
      if (!root.isConnected) continue;
      if (root.matches(TAPPABLE)) found.add(root);
      for (const el of root.querySelectorAll(TAPPABLE)) found.add(el);
    }
    const small = [];
    for (const el of found) {
      if (el.matches('.word,.ra-word')) continue; // words in a line of print keep their spacing
      const box = el.getBoundingClientRect();
      if (!box.width || !box.height || (box.width >= 47.5 && box.height >= 47.5)) continue;
      small.push([el, getComputedStyle(el).display === 'inline']);
    }
    for (const [el, inline] of small) {
      if (inline) { el.style.display = 'inline-flex'; el.style.alignItems = 'center'; }
      el.style.boxSizing = 'border-box'; el.style.minHeight = '48px'; el.style.minWidth = '48px';
    }
  }
  addEventListener('load', () => {
    grow([document.body]);
    const shown = (style) => (/(?:^|;)\s*display\s*:\s*([\w-]+)/.exec(style || '') || [])[1];
    const GAP = 250, changed = new Set();
    let queued = false, last = performance.now();
    const look = () => requestAnimationFrame(() => { const roots = [...changed]; changed.clear(); queued = false; last = performance.now(); grow(roots); });
    const later = (el) => {
      changed.add(el);
      if (queued) return;
      queued = true;
      const rest = GAP - (performance.now() - last);
      if (rest > 0) setTimeout(look, rest); else look();
    };
    new MutationObserver((list) => {
      for (const m of list) {
        if (m.type === 'childList') {
          for (const node of m.addedNodes) if (node.nodeType === 1) later(node);
          const own = m.target.closest(TAPPABLE); // a button's own words changed
          if (own) later(own);
        }
        // Setting the same class again is not a change, and moving something doesn't change its size.
        else if (m.attributeName === 'style' ? shown(m.target.getAttribute('style')) !== shown(m.oldValue) : m.target.getAttribute(m.attributeName) !== m.oldValue) later(m.target);
      }
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ['class', 'hidden', 'open', 'data-screen', 'style'] });
    // A tap can open things in ways the page doesn't announce, so look everything over once after it.
    addEventListener('click', () => setTimeout(() => later(document.body), 60), true);
  });
  // A game whose 3D cannot start, or stops and does not come back, says so and offers the way home.
  window.noGL = () => {
    if (document.getElementById('no-gl')) return;
    const box = document.createElement('div');
    box.id = 'no-gl';
    box.setAttribute('role', 'alert');
    box.style.cssText = 'position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;background:#2b2140;color:#fff;font:800 26px system-ui;text-align:center;padding:24px';
    const button = 'display:block;min-width:220px;padding:18px 28px;border:0;border-radius:22px;background:#fff6cc;color:#38245c;font:800 22px system-ui;text-decoration:none';
    box.innerHTML = '<div style="font-size:72px">\u{1F634}</div><div>This game needs a little rest.<br>Your things are safe.</div><button style="' + button + '">Try again</button><a href="/index.html" style="' + button + '">Home</a>';
    box.querySelector('button').onclick = () => location.reload();
    document.documentElement.append(box);
  };
  const lost = new Set();
  addEventListener('webglcontextlost', (event) => {
    const canvas = event.target;
    event.preventDefault();
    lost.add(canvas);
    setTimeout(() => { if (lost.has(canvas)) window.noGL(); }, 4000);
  }, true);
  addEventListener('webglcontextrestored', (event) => lost.delete(event.target), true);
  if (location.pathname.startsWith('/parent/')) return;
  // Book uploading and searching need the home server, so they are not offered here.
  addEventListener('DOMContentLoaded', () => {
    for (const heading of document.querySelectorAll('h2')) {
      if (!/^(Add a book|Find a book|Save progress)/.test(heading.textContent.trim())) continue;
      // A heading on its own takes the card under it, never the panel around them both.
      const card = heading.closest('section,details,.card');
      if (card) { card.hidden = true; continue; }
      heading.hidden = true;
      if (heading.nextElementSibling?.matches('section,details,.card')) heading.nextElementSibling.hidden = true;
    }
  });
  // ---------- time limits ----------
  let unsaved = null, mark = performance.now(), seen = document.visibilityState === 'visible';
  // While the cover is up nothing underneath may hear keys or touches, even game listeners on window.
  for (const type of ['keydown', 'keyup', 'pointerdown', 'pointerup', 'pointermove', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'click']) {
    addEventListener(type, (event) => {
      if (cover && !cover.contains(event.target)) { event.stopImmediatePropagation(); event.preventDefault(); }
    }, { capture: true, passive: false });
  }
  const WHY = { setup: 'A grown-up needs to set this up first.', clock: "The tablet's clock changed. Ask a grown-up.", damaged: 'Ask a grown-up to save the settings again.' };
  function lock(reason) {
    if (!cover) {
      cover = document.createElement('div');
      cover.id = 'parent-cover';
      cover.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#2b2140;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;font:700 28px system-ui;text-align:center;padding:24px';
      cover.innerHTML = '<div style="font-size:72px">🌙</div><div></div><a href="/parent/index.html" style="color:#cfc4ee;font-size:18px;padding:16px">Grown-ups</a>';
    }
    const words = WHY[reason] || 'All done for now!';
    if (cover.children[1].textContent !== words) cover.children[1].textContent = words;
    // Outside <body>, so a game redrawing its page cannot take the cover with it.
    if (!cover.isConnected) document.documentElement.append(cover);
    if (document.body) document.body.inert = true;
    hush();
    // Open dialogs sit above any z-index, so close them.
    for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
    for (const media of document.querySelectorAll('audio,video')) media.pause();
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    if (window.DeviceListen) window.DeviceListen.stop();
  }
  function unlock() {
    cover.remove(); cover = null;
    wake();
    if (document.body) document.body.inert = false;
  }
  // Counts real time on screen, so hopping between games faster than the timer loses nothing.
  function tick() {
    const now = new Date(), day = window.parentLogic.dayKey(now), at = performance.now();
    // Capped, so a tablet that slept without saying so is not charged for the night.
    const add = seen ? Math.min(at - mark, 30000) / 1000 : 0;
    mark = at;
    seen = document.visibilityState === 'visible';
    // A record that will not parse counts as today used up.
    const before = read(USED) || { day, seconds: 86400 };
    let used = window.parentLogic.addUsed(before, day, add, now.getTime());
    // If storage is full the count carries on in memory.
    if (unsaved && unsaved.day === used.day) used.seconds = Math.max(used.seconds, unsaved.seconds + add);
    try { localStorage.setItem(USED, JSON.stringify(used)); unsaved = null; } catch (e) { unsaved = used; }
    const reason = window.parentLogic.gate({ pin: localStorage.getItem('parent.pin'), settings: read(SETTINGS), used: { ...used, at: before.at }, now });
    if (reason) lock(reason);
    else if (cover) unlock();
  }
  // At once, before anything is drawn, not only when the page has finished loading.
  tick();
  addEventListener('DOMContentLoaded', tick);
  addEventListener('pagehide', tick);
  document.addEventListener('visibilitychange', tick);
  setInterval(tick, 1000);
})();
