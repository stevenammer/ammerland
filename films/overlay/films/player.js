// The screen a film plays on. A plain part of the page, never the browser's own full-screen player:
// the time-limit cover has to be able to sit on top of it, and there must be no way out to anywhere else.
(function () {
  const L = window.FilmLogic, box = document.getElementById('player'), door = window.DeviceFilms;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const button = (cls, text, label, run) => { const b = el('button', cls, text); b.type = 'button'; if (label) b.setAttribute('aria-label', label); b.onclick = run; return b; };
  const covered = () => !!document.getElementById('parent-cover') || document.visibilityState === 'hidden';
  const read = () => { try { return JSON.parse(localStorage.getItem('films.place.v1')) || {}; } catch (e) { return {}; } };
  let now = null;

  function keep() {
    if (!now || !(now.video.duration > 0) || !now.moved) return;
    const all = read(), v = now.video, was = all[now.film.id] || {}, over = v.ended || v.currentTime > v.duration - Math.min(20, v.duration * 0.03);
    all[now.film.id] = { at: over ? 0 : Math.floor(v.currentTime * 10) / 10, of: v.duration, seen: !!was.seen || over, when: Date.now() };
    try { localStorage.setItem('films.place.v1', JSON.stringify(all)); } catch (e) { /* saves.js says so on screen */ }
  }
  function close(gone) {
    if (!now) return;
    if (!gone) keep();
    const { video, film, done } = now;
    clearTimeout(now.timer); clearInterval(now.saver); now = null;
    video.pause(); video.removeAttribute('src'); video.load();
    if (door) door.awake(false);
    box.hidden = true; box.replaceChildren();
    done(film.id, gone);
  }
  // on: { film, cast: [{ name, as, face }], saved, done(id, gone), star(id), quiz }
  function open(on) {
    close();
    const film = on.film, video = el('video'), over = el('div', 'over'), top = el('div', 'row'), mid = el('div', 'row mid'), who = el('div', 'who'), low = el('div', 'row');
    video.src = '/_films/play/' + film.id;
    video.playsInline = true; video.preload = 'auto'; video.disablePictureInPicture = true; video.disableRemotePlayback = true; video.setAttribute('controlslist', 'nodownload noremoteplayback nofullscreen');
    const start = (read()[film.id] || {}).at || 0;
    const time = el('span', '', '0:00'), slide = el('input'), go = button('round go', '▶', 'Play', () => (video.paused ? play() : video.pause()));
    slide.type = 'range'; slide.min = 0; slide.max = 1000; slide.value = 0; slide.setAttribute('aria-label', 'Place in the film');
    const loud = button('round sm', '', '', () => { window.WOW.setMuted(!window.WOW.muted()); sound(); });
    const sound = () => { const off = window.WOW.muted(); video.muted = off; loud.textContent = off ? '🔇' : '🔊'; loud.setAttribute('aria-label', off ? 'Turn sound on' : 'Turn sound off'); };
    sound();
    const jump = (by) => () => { video.currentTime = Math.max(0, Math.min(video.duration || 0, video.currentTime + by)); show(); };
    top.append(button('round sm', '←', 'Stop watching', () => close()), el('b', '', film.title), loud);
    mid.append(button('round', '−10', 'Back ten seconds', jump(-10)), go, button('round', '+10', 'Ahead ten seconds', jump(10)));
    low.append(time, slide);
    if (on.cast.length) {
      const faces = el('div', 'faces'); who.append(el('p', '', 'Who’s that?'), faces);
      for (const c of on.cast) { const b = button('face', '', '', () => { close(); on.star(c.actor); }); b.append(c.face, el('div', '', c.name), el('small', '', c.as ? 'as ' + c.as : '')); faces.append(b); }
    }
    over.append(top, mid, who, low);
    box.replaceChildren(video, over); box.hidden = false;
    now = { film, video, done: on.done, moved: false, timer: 0, saver: setInterval(() => { if (now && !video.paused) keep(); }, 5000) };
    const me = now;

    function play() { if (covered()) return; const p = video.play(); if (p) p.catch(() => show()); }
    function show() { if (me !== now) return; over.classList.remove('away'); clearTimeout(me.timer); if (!video.paused) me.timer = setTimeout(() => over.classList.add('away'), 3200); who.hidden = !video.paused; }
    const message = (title, text, ...acts) => { const old = box.querySelector('.msg'); if (old) old.remove(); const m = el('div', 'msg'), row = el('div', 'acts'); row.append(...acts); m.append(el('h2', '', title), el('p', '', text), row); box.append(m); };
    over.addEventListener('click', (e) => { if (e.target === over || e.target === mid) show(); });
    box.onclick = (e) => { if (e.target === video) { if (over.classList.contains('away')) show(); else over.classList.add('away'); } };
    video.addEventListener('loadedmetadata', () => { if (start > 0 && start < video.duration - 1) video.currentTime = start; }, { once: true });
    video.onplay = () => { if (covered() || me !== now) { video.pause(); return; } me.moved = true; go.textContent = '⏸'; go.setAttribute('aria-label', 'Pause'); if (door) door.awake(true); show(); };
    video.onpause = () => { go.textContent = '▶'; go.setAttribute('aria-label', 'Play'); if (me !== now) return; keep(); if (door) door.awake(false); show(); };
    let sliding = false;
    const place = () => { time.textContent = L.clock(video.currentTime) + ' / ' + L.clock(video.duration); if (!sliding) slide.value = video.duration ? (video.currentTime / video.duration) * 1000 : 0; };
    video.ontimeupdate = place; video.ondurationchange = place;
    slide.oninput = () => { sliding = true; time.textContent = L.clock((slide.value / 1000) * (video.duration || 0)); clearTimeout(me.timer); };
    slide.onchange = () => { sliding = false; me.moved = true; video.currentTime = (slide.value / 1000) * (video.duration || 0); keep(); show(); };
    video.onended = () => {
      keep(); if (door) door.awake(false);
      message('The End', film.title, ...(on.quiz ? [button('big', '❓ Quiz me on it', '', () => { close(); on.quiz(); })] : []), button('soft', 'Watch it again', '', () => { box.querySelector('.msg').remove(); video.currentTime = 0; play(); }), button('soft', 'All done', '', () => close()));
    };
    video.onerror = () => {
      if (me !== now) return;
      const at = video.currentTime || start; keep(); if (door) door.awake(false);
      message(on.saved() ? 'This film won’t play' : 'I can’t reach the movies at home', on.saved() ? 'Give it back, then check it out again.' : 'Your place is saved. Films you check out play anywhere.',
        button('big', 'Try again', '', () => { box.querySelector('.msg').remove(); video.src = '/_films/play/' + film.id; video.addEventListener('loadedmetadata', () => { video.currentTime = at; play(); }, { once: true }); }), button('soft', 'Go back', '', () => close()));
    };
    if (!calm) for (const side of ['l', 'r']) { const c = el('div', 'curtain ' + side); box.append(c); c.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${side === 'l' ? '-' : ''}101%)` }], { duration: 900, delay: 150, easing: 'ease-in-out', fill: 'both' }).onfinish = () => c.remove(); }
    play();
  }
  addEventListener('pagehide', () => { keep(); if (door) door.awake(false); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { keep(); if (door) door.awake(false); } });
  window.FilmPlayer = { open, close, playing: () => now && now.film.id, places: read };
})();
