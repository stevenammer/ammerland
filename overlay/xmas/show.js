// The surprise itself, the little tree on the home screen and the two presents it unlocks.
(function () {
  const X = window.XMAS, A = X.art, M = X.music;
  const TAPS = 5;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const make = (tag, cls, html) => { const el = document.createElement(tag); if (cls) el.className = cls; if (html != null) el.innerHTML = html; return el; };
  const button = (cls, label, html, onTap) => { const b = make('button', cls, html); b.type = 'button'; b.setAttribute('aria-label', label); b.addEventListener('click', onTap); return b; };
  const muted = () => localStorage.getItem('wow.muted') === '1';
  const sparkle = (el, count = 26, spread = 160) => { const r = el.getBoundingClientRect(); if (window.WOW) window.WOW.bits(r.left + r.width / 2, r.top + r.height / 2, count, spread, 120); };

  function say(words) {
    if (muted() || document.visibilityState !== 'visible' || document.getElementById('parent-cover') || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
    try { window.speechSynthesis.cancel(); const u = new window.SpeechSynthesisUtterance(words); u.pitch = 1.3; u.rate = 0.95; window.speechSynthesis.speak(u); } catch (e) {}
  }
  const shush = () => { try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) {} };

  // ---------- snow ----------
  function snowfall(canvas, count) {
    const g = canvas.getContext && canvas.getContext('2d');
    if (!g) return () => {};
    let frame = 0, last = 0, w = 0, h = 0;
    const flakes = Array.from({ length: count }, () => ({ x: Math.random(), y: Math.random(), r: 1.2 + Math.random() * Math.random() * 5, s: 0.3 + Math.random() * 0.7, p: Math.random() * 6.3 }));
    function draw(t) {
      frame = requestAnimationFrame(draw);
      if (document.documentElement.hasAttribute('data-paused') || document.visibilityState === 'hidden') { last = t; return; }
      // About thirty frames a second is plenty for snow and easy on a small tablet.
      if (t - last < 32) return;
      const dt = Math.min(0.1, (t - last) / 1000); last = t;
      if (w !== canvas.clientWidth || h !== canvas.clientHeight) { w = canvas.width = canvas.clientWidth; h = canvas.height = canvas.clientHeight; }
      g.clearRect(0, 0, w, h); g.fillStyle = '#fff';
      for (const f of flakes) {
        f.y += (dt * f.s * (26 + f.r * 9)) / Math.max(1, h); f.p += dt * f.s;
        if (f.y > 1.02) { f.y = -0.02; f.x = Math.random(); }
        g.globalAlpha = 0.45 + f.s * 0.5;
        g.beginPath(); g.arc(f.x * w + Math.sin(f.p) * 18, f.y * h, f.r, 0, 6.3); g.fill();
      }
    }
    if (calm) return () => {};
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }

  function lights() {
    const colors = ['#ffd21f', '#ff5fa8', '#31d0ff', '#8ee53f', '#ff8a3d'];
    const row = make('div', 'xm-lights');
    for (let i = 0; i < 26; i++) { const b = make('i'); b.style.setProperty('--c', colors[i % colors.length]); b.style.setProperty('--sag', `${Math.abs(Math.sin((i * Math.PI) / 6.4)) * 2.6}vmin`); b.style.animationDelay = `${(i % 5) * -0.4}s`; row.append(b); }
    row.setAttribute('aria-hidden', 'true');
    return row;
  }

  // ---------- the full-screen surprise ----------
  let show = null;
  X.showing = () => !!show;

  function close() {
    if (!show) return;
    const s = show; show = null;
    s.watch.disconnect(); s.stopSnow(); clearTimeout(s.later);
    document.removeEventListener('visibilitychange', s.guard);
    removeEventListener('pagehide', close);
    M.stop(); shush();
    s.el.remove();
    X.decorateHome();
  }

  X.open = function (scene) {
    if (show || X.phase() === 'hidden') return;
    X.state.seen = Math.max(X.state.seen, new Date().getFullYear());
    X.save();
    const el = make('div', 'xm-show');
    el.id = 'xmas-show';
    el.innerHTML = `${A.sky()}<div class="xm-sleigh">${A.sleigh()}</div><canvas class="xm-snow" aria-hidden="true"></canvas>`;
    el.append(lights());
    const stage = make('div', 'xm-stage');
    const skip = button('xm-round xm-skip', 'Skip and go home', A.icons.home, close);
    const mute = button('xm-round xm-mute', 'Sound', '', () => {
      // The home screen's own button keeps its label right.
      const real = document.getElementById('mute');
      if (real) real.click(); else window.WOW.setMuted(!muted());
      label(); M.muteChanged(); if (muted()) shush();
    });
    const label = () => { mute.innerHTML = muted() ? A.icons.off : A.icons.on; mute.setAttribute('aria-label', muted() ? 'Turn sounds on' : 'Turn sounds off'); };
    label();
    el.append(stage, skip, mute);
    el.addEventListener('pointerdown', () => M.wake());
    document.body.append(el);

    const guard = () => {
      const away = document.visibilityState !== 'visible' || document.documentElement.hasAttribute('data-paused') || !!document.getElementById('parent-cover');
      M.hold(away); el.classList.toggle('xm-held', away); if (away) shush();
    };
    const watch = new MutationObserver(guard);
    watch.observe(document.documentElement, { childList: true, attributes: true, attributeFilter: ['data-paused'] });
    document.addEventListener('visibilitychange', guard);
    addEventListener('pagehide', close);
    show = { el, stage, watch, guard, later: 0, stopSnow: snowfall(el.querySelector('canvas'), 130) };
    guard();
    if (scene === 'tree') decorate(); else unwrap();
  };

  function unwrap() {
    const { stage } = show;
    show.el.dataset.scene = 'present';
    let taps = 0, last = 0;
    const box = button('xm-present', 'Tap the present', A.present(), tap);
    const dots = make('div', 'xm-dots', '<i></i>'.repeat(TAPS));
    dots.setAttribute('aria-hidden', 'true');
    const title = make('h2', 'xm-title', '<span>Merry</span> <span>Christmas!</span>');
    const me = window.myName ? window.myName() : '';
    if (me) title.append(' ', Object.assign(document.createElement('span'), { textContent: `${me}!` }));
    const hand = make('div', 'xm-hand', A.icons.hand);
    const buddy = make('div', 'xm-buddy', A.pal());
    const holder = make('div', 'xm-holder'); holder.append(box, hand);
    stage.replaceChildren(title, holder, dots, buddy);
    M.play('jingle', 'wish', 'jingle');
    say(`Merry Christmas${me ? `, ${me}` : ''}! There is a present for you. Tap it!`);
    function tap() {
      const now = performance.now();
      // A flurry of taps still gets every layer.
      if (taps >= TAPS || now - last < 380) return;
      last = now; taps++;
      hand.remove();
      box.dataset.step = taps;
      box.classList.remove('xm-shake'); void box.offsetWidth; box.classList.add('xm-shake');
      dots.children[taps - 1].classList.add('lit');
      M.sparkle(taps - 1);
      sparkle(box, 14 + taps * 8, 90 + taps * 45);
      if (taps === TAPS) {
        box.disabled = true;
        X.state.opened = new Date().getFullYear(); X.save();
        // The tree springs up out of the open box before the whole screen lights up.
        holder.append(make('div', 'xm-rise', A.tree(X.state, { lively: false })));
        sparkle(box, 90, 480);
        title.classList.add('xm-away');
        const flash = make('div', 'xm-flash'); show.el.append(flash);
        show.later = setTimeout(() => { flash.remove(); decorate(true); }, calm ? 200 : 1900);
      }
    }
  }

  function decorate(fresh) {
    const { stage, el } = show;
    el.dataset.scene = 'tree';
    let count = 0;
    const holder = make('div', 'xm-tree');
    const tray = make('div', 'xm-tray');
    const done = button('xm-done', 'All done', A.icons.tick, finale);
    const title = make('h2', 'xm-title xm-small', 'Make it sparkle!');
    function draw(newest) {
      holder.innerHTML = A.tree(X.state, { spots: true, gifts: true });
      for (const hung of holder.querySelectorAll('.xm-hung')) {
        const slot = Number(hung.dataset.slot);
        if (slot === newest) hung.firstChild.classList.add('xm-new');
        hung.addEventListener('click', () => { X.state.tree[slot] = null; X.save(); draw(); M.sparkle(0); });
      }
      const wanted = holder.querySelector('.xm-wanted');
      if (wanted) {
        wanted.setAttribute('role', 'button'); wanted.setAttribute('aria-label', 'Put the star on top');
        wanted.addEventListener('click', () => {
          X.state.star = true; X.save(); draw(); M.sparkle(5);
          sparkle(holder.querySelector('.xm-topper'), 60, 320);
          say('Beautiful!');
        });
      }
      const full = X.state.tree.every(Boolean);
      tray.classList.toggle('xm-full', full);
      done.classList.toggle('xm-ready', full && X.state.star);
    }
    for (const kind of A.kinds) {
      tray.append(button('xm-pick', `Hang a ${kind} ornament`, A.svg('-34 -36 68 68', A.ornament(kind)), () => {
        let slot = X.state.tree.indexOf(null);
        // A full tree swaps one out, so every tap still does something.
        if (slot < 0) slot = count++ % X.state.tree.length;
        X.state.tree[slot] = kind; X.save(); draw(slot); M.sparkle(slot);
        const hung = holder.querySelector(`.xm-hung[data-slot="${slot}"]`);
        if (hung) sparkle(hung, 14, 70);
      }));
    }
    const side = make('div', 'xm-side-panel'); side.append(tray, done);
    stage.replaceChildren(title, holder, side);
    draw();
    if (fresh) { holder.classList.add('xm-grow'); sparkle(holder, 80, 420); window.WOW.sound.win(); }
    M.play('wish', 'silent');
    say(fresh ? 'A Christmas tree, just for you! Make it sparkle.' : 'Make your tree sparkle!');
  }

  function finale() {
    const { stage, el } = show;
    el.dataset.scene = 'gifts';
    const title = make('h2', 'xm-title', '<span>More presents</span> <span>for you!</span>');
    const card = (art, label, words) => { const c = button('xm-gift', label, art, () => { sparkle(c, 34, 200); M.sparkle(3); say(words); }); return c; };
    const gifts = make('div', 'xm-gifts');
    gifts.append(card(A.pal(), 'A Santa hat for your buddy', 'A Santa hat for your buddy!'), card(A.globe(), 'A snow button for your home screen', 'A snow globe! Tap it at home to make it snow.'));
    const done = button('xm-done xm-ready', 'Go see your tree', A.icons.tick, close);
    stage.replaceChildren(title, gifts, done);
    window.WOW.sound.win();
    for (const c of gifts.children) sparkle(c, 30, 180);
    say('More presents! A hat for your buddy, and a snow globe.');
  }

  // ---------- what stays on the home screen ----------
  let corner = null, drawn = '', homeSnow = null;
  function setSnow(on) {
    if (on && !homeSnow) {
      const c = make('canvas', 'xm-homesnow'); c.setAttribute('aria-hidden', 'true'); document.body.append(c);
      const stop = snowfall(c, 60);
      homeSnow = () => { stop(); c.remove(); homeSnow = null; };
    } else if (!on && homeSnow) homeSnow();
  }
  X.decorateHome = function () {
    const header = document.querySelector('header'), mute = document.getElementById('mute');
    if (!header || !mute) return;
    const phase = X.phase(), s = X.state;
    const show = phase !== 'hidden' && s.seen > 0;
    const sig = show ? JSON.stringify([phase, s.opened, s.star, s.snow, s.tree]) : '';
    if (sig === drawn) return;
    drawn = sig;
    if (corner) { corner.remove(); corner = null; }
    const old = document.querySelector('.xm-homehat'); if (old) old.remove();
    setSnow(false);
    if (!show) return;
    corner = make('div', 'xm-corner');
    if (!s.opened) {
      // Not unwrapped yet: the present waits here.
      corner.append(button('xm-home-tree xm-waiting', 'Open your present', A.present(), () => X.open('present')));
    } else {
      corner.append(button('xm-home-tree', 'Decorate your tree', A.tree(s), () => X.open('tree')));
      const side = make('div', 'xm-corner-side');
      side.append(button('xm-bauble', 'Play Christmas morning again', A.icons.bauble, () => X.open('present')));
      const snow = button('xm-globe', 'Make it snow', A.globe(), () => { s.snow = !s.snow; X.save(); X.decorateHome(); if (s.snow) M.sparkle(2); });
      snow.setAttribute('aria-pressed', s.snow);
      side.append(snow);
      corner.append(side);
      const buddy = document.getElementById('buddy');
      if (buddy) buddy.append(make('span', 'xm-homehat', A.hat()));
      setSnow(s.snow);
    }
    header.insertBefore(corner, mute);
  };
})();
