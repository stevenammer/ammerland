// The first time: her present. Three taps and the lid flies off, her friend pops out, and the room is behind them.
(function () {
  const R = window.ROOM, W = window.WOW, el = R.el, PICS = R.PICS, TAPS = 3;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rest = (on) => { document.getElementById('room').inert = on; document.querySelector('header').inert = on; };
  let now = null;
  const blocked = () => document.visibilityState !== 'visible' || !!document.getElementById('parent-cover');
  const hush = () => { try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {} };
  function speak(words) {
    if (W.muted() || blocked() || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
    try { hush(); const u = new SpeechSynthesisUtterance(words); u.pitch = 1.35; u.rate = 0.95; speechSynthesis.speak(u); } catch (e) {}
  }
  function end() {
    if (!now) return;
    const o = now; now = null;
    o.timers.forEach(clearTimeout); hush(); rest(false);
    document.documentElement.removeAttribute('data-opening');
    if (!R.state.seen) R.save({ seen: Date.now() });
    // One present at a time: on Christmas the tree's own present waits at the top of the room, and she opens it when she likes.
    const X = window.XMAS, year = new Date().getFullYear();
    if (!o.again && X && X.phase() === 'live' && X.state.seen < year) { X.state.seen = year; X.save(); if (X.decorateHome) X.decorateHome(); }
    const gone = () => { o.box.remove(); R.face('happy', 3000); R.say(o.again ? 'Best present ever.' : 'This is your room! Tap anything.', 6000); };
    if (calm || !o.box.animate) { gone(); return; }
    const b = document.getElementById('buddy').getBoundingClientRect(), at = `at ${b.left + b.width / 2}px ${b.top + b.height / 2}px`;
    // It closes down to a circle around her friend, and the room is there.
    o.box.animate([{ clipPath: `circle(150% ${at})` }, { clipPath: `circle(${Math.max(b.width, b.height) * 0.6}px ${at})`, offset: 0.7 }, { clipPath: `circle(0px ${at})` }], { duration: 900, easing: 'ease-in-out', fill: 'forwards' });
    setTimeout(gone, 900);
  }
  function play(again) {
    if (now) return;
    const winter = new Date().getMonth() === 11, me = R.me, friend = R.friendName(), box = el('div', '', { id: 'opening' });
    const later = (fn, ms) => now && now.timers.push(setTimeout(fn, ms));
    const title = el('h2', 'otitle', { textContent: winter ? `Merry Christmas${me ? `, ${me}` : ''}!` : `A present for ${me || 'you'}!` });
    const gift = el('button', 'gift', { type: 'button' }); gift.setAttribute('aria-label', 'Open your present');
    const G = R.MAP.gift, picture = (cls, src, r) => { const i = el('img', cls, { src: PICS + src, alt: '', draggable: false }); if (r) Object.assign(i.style, { left: `${r[0] * 100}%`, top: `${r[1] * 100}%`, width: `${r[2] * 100}%` }); return i; };
    gift.append(el('span', 'rays'), picture('gpal', `${R.state.friend}-happy.webp`), picture('gbox', 'giftbox.webp', G.box), picture('glid', 'giftlid.webp', G.lid));
    const hint = el('p', 'ohint', { textContent: 'Tap your present!' }), next = el('button', 'go big onext', { type: 'button', textContent: 'See my room', hidden: true }), skip = el('button', 'oskip', { type: 'button', textContent: 'Skip' });
    const snow = el('div', 'flakes'); snow.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 24; i++) { const f = el('i'); f.style.cssText = `left:${(i * 37) % 101}%;--s:${5 + ((i * 7) % 11)}px;--d:${7 + ((i * 5) % 9)}s;--w:${-((i * 3.7) % 14)}s`; snow.append(f); }
    box.append(snow, title, gift, hint, next, skip);
    now = { box, timers: [], again: !!again };
    document.documentElement.setAttribute('data-opening', ''); rest(true);
    document.body.append(box);
    let taps = 0, last = -1e9;
    gift.addEventListener('click', () => {
      const t = performance.now(); if (taps >= TAPS || t - last < 260) return;
      last = t; taps++;
      const r = gift.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height * 0.45;
      gift.classList.remove('shake'); void gift.offsetWidth; gift.classList.add('shake');
      W.bits(x, y, 16 + taps * 12, 120 + taps * 60, 90);
      if (taps < TAPS) { W.sound.open(); hint.textContent = taps === 1 ? 'Something moved in there!' : 'One more!'; return; }
      W.sound.win(); hint.hidden = true; gift.disabled = true; gift.classList.add('open'); title.classList.add('away');
      later(() => W.bits(x, y - r.height * 0.2, 70, Math.min(innerWidth, innerHeight) * 0.5, 260), 250);
      const hi = `Hi${me ? `, ${me}` : ''}! I’m ${friend}. Welcome to Ammerland!`;
      later(() => { title.textContent = hi; title.classList.remove('away'); title.classList.add('hi'); speak(hi); }, calm ? 100 : 1000);
      later(() => { next.hidden = false; skip.hidden = true; next.focus({ preventScroll: true }); }, calm ? 200 : 1700);
    });
    next.addEventListener('click', end); skip.addEventListener('click', end);
  }
  window.OPENING = { play, end, on: () => !!now, replay: () => !!now && now.again };
  // Never under the grown-ups' cover: it waits there, still wrapped, until the lock lifts.
  if (!R.state.seen) {
    const first = () => { if (R.state.seen || now) return true; if (blocked()) return false; play(false); return true; };
    if (!first()) { const wait = setInterval(() => { if (first()) clearInterval(wait); }, 500); }
  }
})();
