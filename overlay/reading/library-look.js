// The library she sees. Every button here presses the reading app's own button, so its saves,
// quizzes and rewards stay exactly as they were.
(function () {
  const $ = (s, from) => (from || document).querySelector(s), all = (s, from) => [...(from || document).querySelectorAll(s)];
  const { SceneArt, CoverArt } = window;
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = (tag, className, ...inside) => { const n = document.createElement(tag); if (className) n.className = className; n.append(...inside.filter((x) => x != null)); return n; };
  const button = (text, className, action) => { const b = el('button', className, text); b.type = 'button'; b.addEventListener('click', action); return b; };
  const read = (key, other) => { try { return JSON.parse(localStorage.getItem(key)) || other; } catch (e) { return other; } };
  const saved = () => read('kid.reading.state.v1', {});
  const icon = (path) => { const s = el('span'); s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`; return s.firstChild; };
  const SOUND = '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z" fill="currentColor"/>';

  const shell = $('#appShell'), kid = $('#kid'), lib = el('div');
  lib.id = 'lib';
  kid.prepend(lib);

  // ---------- the room ----------
  const cham = SceneArt.chameleon(), say = el('p'), acts = el('div', 'bubble-acts');
  const home = el('a', 'knob', icon('<path d="M4 11.500 12 4.500l8 7M6.500 10v9h11v-9M10.500 19v-5h3v5"/>'));
  home.href = '/index.html'; home.setAttribute('aria-label', 'Home');
  const sound = button('', 'knob', () => { $('#soundToggle').click(); showSound(); });
  const stack = el('div', 'stack');
  [['#b8443a', 4, 88, 0], ['#2f6b6b', 9, 80, 33], ['#d49a3a', 6, 84, 66]].forEach(([c, l, w, b]) => { const i = el('i'); i.style.cssText = `--c:${c};--l:${l}%;--w:${w}%;--b:${b}%`; stack.append(i); });
  const room = el('header', 'room', SceneArt.img('place-library', 'scene-place'), el('div', 'perch', cham, stack), el('div', 'room-bar', home, sound), el('h1', 'room-name', 'My Favorite Part of the Day'), el('div', 'bubble', say, acts));
  shell.prepend(room);
  addEventListener('pointerdown', (e) => cham.look(e.clientX, e.clientY), { passive: true });
  function showSound() {
    const on = $('#soundToggle').getAttribute('aria-pressed') === 'true';
    sound.replaceChildren(icon(SOUND + (on ? '<path d="M15.500 9q2.500 3 0 6M18.500 6.500q4.500 5.500 0 11"/>' : '<path d="m16 9.500 5 5m0-5-5 5"/>')));
    sound.setAttribute('aria-label', on ? 'Sounds are on' : 'Sounds are off');
    sound.setAttribute('aria-pressed', String(on));
  }
  const place = () => document.body.classList.toggle('at-books', $('#tabKid').classList.contains('on'));
  new MutationObserver(place).observe($('.tabs'), { attributes: true, subtree: true, attributeFilter: ['class'] });
  $('#tabKid').textContent = 'My books';
  $('#tabParent').textContent = 'Grown-ups';

  // ---------- what the app has on its shelves ----------
  const made = new Set(), tooShort = new Set(); // books whose quiz is made on the tablet, and ones with too little to ask
  let places = {}; // how far she is in each book
  const plainName = (text) => text.replace(/^[^\p{L}\p{N}“"'(]+/u, '').trim();
  function starters() {
    const done = saved().readIds || [];
    return all('#starterBooks .starter-book').map((card) => {
      const go = $('[id^="starter-read-"]', card), id = go.id.slice(13);
      return { id, name: $('h3', card).textContent, about: $('.meta', card).textContent, done: done.includes('starter-' + id), go: () => go.click(), quiz: () => $('[id^="starter-quiz-"]', card).click(), rename: () => $('[aria-label^="Rename"]', card).click() };
    });
  }
  const press = (node) => node && (() => node.click());
  function waiting() {
    return all('#toRead .card.book').map((card) => {
      const buttons = all('.book-actions button', card), mine = buttons.find((b) => !/^Rename/.test(b.getAttribute('aria-label') || ''));
      return { name: $('b', card).textContent, about: $('.meta', card).textContent.replace(/\b1 points\b/, '1 point'), go: press($('a.read-along', card)), quiz: press(mine), quizWord: mine && /quiz/.test(mine.textContent) ? (made.has($('b', card).textContent) ? 'Make a quiz' : 'I read it! Quiz me') : 'I read it!', note: tooShort.has($('b', card).textContent) ? 'This book doesn’t have enough clear sentences for a quiz.' : '', sure: mine && !/quiz/.test(mine.textContent), rename: press(buttons.find((b) => b !== mine)) };
    });
  }
  function finished() {
    const ids = Object.fromEntries(starters().map((b) => [b.name, b.id]));
    return all('#doneList .shelf-book').map((card) => {
      const name = $('b', card).textContent, note = $('.reflection-mark', card), more = $('span.meta', card);
      return { id: ids[name], name, done: true, about: [$('.meta', card).textContent.replace('✅ Finished', 'Finished '), note ? plainName(note.textContent) : '', more ? more.textContent : ''].filter(Boolean).join('. '), go: press($('a.read-along', card)), goWord: 'Read it again', quiz: press($('.retake-quiz', card)), quizWord: 'Quiz for fun', rename: press($('[aria-label^="Rename"]', card)) };
    });
  }

  function tome(book, action) {
    const b = button('', 'tome', action), picture = el('div');
    CoverArt.cover(picture, book.id, book.name);
    b.style.setProperty('--cloth', CoverArt.cloth(book.id, book.name));
    b.append(picture, el('span', 'name', book.name));
    const at = places[book.id || book.name];
    if (book.done) { b.append(SceneArt.img('thing-star', 'seal')); b.setAttribute('aria-label', book.name + ', finished'); }
    else if (at) { b.append(el('i', 'mark')); b.setAttribute('aria-label', book.name + ', started'); }
    return b;
  }

  // ---------- cards ----------
  function sheet(label, ...inside) {
    const before = document.activeElement, veil = el('div', 'veil'), card = el('div', 'sheet');
    const close = () => { veil.remove(); if (before && before.isConnected) before.focus({ preventScroll: true }); };
    const shut = button('✕', 'shut', close);
    shut.setAttribute('aria-label', 'Close');
    card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); card.setAttribute('aria-label', label);
    card.append(shut, ...inside.filter(Boolean));
    veil.append(card);
    veil.addEventListener('click', (e) => { if (e.target === veil) close(); });
    veil.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') close();
      if (e.key !== 'Tab') return;
      const stops = all('button:not(:disabled)', card), last = stops[stops.length - 1];
      if (e.shiftKey && document.activeElement === stops[0]) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); stops[0].focus(); }
    });
    document.body.append(veil);
    shut.focus({ preventScroll: true });
    return close;
  }
  // The app asks "are you sure?" with a plain system box. Here the card has already asked.
  function agreed(action) {
    const ask = window.confirm;
    window.confirm = () => true;
    try { action(); } finally { window.confirm = ask; }
  }
  function openBook(book) {
    const picture = tome(book, () => {}), status = el('p');
    picture.tabIndex = -1; status.setAttribute('role', 'status'); status.hidden = true;
    const at = places[book.id || book.name];
    const go = book.go && button(book.done ? 'Read it again' : at ? 'Keep reading' : 'Read', 'gold', () => {
      go.disabled = true;
      const words = $('#starterBooksStatus');
      if (words) new MutationObserver(() => { if (!/^Opening/.test(words.textContent)) { status.textContent = words.textContent; status.hidden = false; go.disabled = false; } }).observe(words, { childList: true });
      book.go();
    });
    const quiz = book.quiz && button(book.quizWord || (book.done ? 'Quiz for fun' : 'Quiz me'), book.go ? 'plain' : 'gold', () => {
      if (!book.sure) { close(); book.quiz(); return; }
      if (quiz.dataset.sure) { close(); agreed(book.quiz); return; }
      quiz.dataset.sure = '1'; quiz.textContent = 'Yes, I finished it!'; quiz.className = 'gold';
    });
    const rename = book.rename && button('New name', 'plain', () => { close(); book.rename(); });
    const close = sheet(book.name, picture, el('p', '', book.about), book.note ? el('p', 'small', book.note) : null, status, el('div', 'acts', go, el('div', 'pair', quiz, rename)));
  }

  // ---------- the treasure chest ----------
  const points = () => Number($('#pts').textContent) || 0;
  function prizes() {
    return all('#rewardsKid .reward').map((card) => {
      const cost = $('.cost', card).textContent;
      return { name: plainName($('span', card).textContent), cost: parseInt(cost, 10) || 0, won: card.classList.contains('locked') && !/pts/.test(cost), ready: card.classList.contains('affordable'), take: () => card.click() };
    });
  }
  const more = (p) => { const n = p.cost - points(); return `${n} more point${n === 1 ? '' : 's'}`; };
  const byGrownUp = 'A grown-up gives you this one.';
  function chest() {
    const rows = prizes().map((p) => {
      const words = el('div', '', el('b', '', p.name), el('small', '', p.won ? 'You earned it! Show this ticket to a grown-up.' : p.ready ? byGrownUp : `${more(p)}. ${byGrownUp}`));
      const row = el('div', 'prize' + (p.won ? ' won' : p.ready ? '' : ' far'), SceneArt.img(p.won ? 'thing-star' : 'thing-present', ''), words);
      if (p.ready) row.append(button(`Use ${p.cost} points`, 'gold', () => {
        close(); agreed(p.take); draw(); chest();
        if (window.WOW) window.WOW.celebrate('You earned it!', 'Show your ticket to a grown-up.');
      }));
      return row;
    });
    const close = sheet('My treasure', el('h2', '', 'My treasure'), el('p', '', 'Finish books and quizzes to earn points.'), ...(rows.length ? rows : [el('p', '', 'A grown-up can add something to work toward.')]));
  }

  // ---------- drawing the shelves ----------
  const label = (text) => el('h2', 'shelf-label', text);
  const MEDALS = { 'First Book': 'thing-book', 'Book Explorer': 'thing-map', 'Quiz Ace': 'thing-star', 'Steady Reader': 'thing-sun' };
  function draw() {
    const ours = starters(), extra = waiting(), done = finished(), list = prizes(), next = list.filter((p) => !p.won).sort((a, b) => a.cost - b.cost)[0], ticket = list.find((p) => p.won);
    const lit = next ? Math.min(10, Math.floor(points() / Math.max(1, next.cost) * 10)) : 10;
    const trail = el('div', 'trail', ...Array.from({ length: 10 }, (_, i) => el('i', i < lit ? 'lit' : '')));
    const treasure = button('', 'treasure' + (next && next.ready ? ' ready' : ''), chest);
    treasure.append(el('span', 'points', SceneArt.img('thing-star', ''), el('span', '', String(points()))),
      el('span', 'way', el('b', '', next ? (next.ready ? 'Your treasure is ready! Tap to open it.' : `${more(next)} for: ${next.name}`) : ticket ? 'You have a ticket to show a grown-up.' : 'My treasure'), trail), SceneArt.img('thing-chest', ''));

    const parts = [treasure, label('Read with me'), el('div', 'shelf', ...(ours.length ? ours.map((b) => tome(b, () => openBook(b))) : [el('p', 'empty-shelf', ($('#starterBooksStatus') || {}).textContent || '')]))];
    if (extra.length) parts.push(label('More of my books'), el('div', 'shelf small', ...extra.map((b) => tome(b, () => openBook(b)))));

    const door = $('#kid a[href="/reading/stories.html"]');
    if (door) {
      const spines = el('span', 'spines');
      ['#7a3b4b', '#2f5d62', '#4b4a86', '#8a5a2b', '#3f6b46', '#b8443a', '#35608f', '#6a3f7d', '#7a3b4b', '#d49a3a', '#2f5d62', '#4b4a86', '#3f6b46', '#8a5a2b', '#b8443a'].forEach((c, i) => { const s = el('i'); s.style.cssText = `--c:${c};--h:${70 + (i * 37) % 30}%`; spines.append(s); });
      const set = el('a', 'set', SceneArt.img('who-mouse', ''), spines, el('span', 'gold', 'Open'));
      set.href = door.getAttribute('href'); set.setAttribute('aria-label', 'Short stories');
      parts.push(label('Short stories'), set);
    }
    parts.push(label('My medals'), el('div', 'medals', ...all('#badges .badge').map((card) => {
      const name = $('b', card).textContent, won = !card.classList.contains('locked');
      const m = el('div', 'medal' + (won ? ' won' : ''), el('div', 'disc', SceneArt.img(MEDALS[name] || 'thing-star', '')), el('b', '', name), el('small', '', $('small', card).textContent));
      return m;
    })));
    parts.push(label('Books I finished'), el('div', 'shelf small', ...(done.length ? done.map((b) => tome(b, () => openBook(b))) : [el('p', 'empty-shelf', 'Your finished books will stand here.')])));
    lib.replaceChildren(...parts);

    const streak = (saved().activity || {}).currentStreak || 0, open = [...ours, ...extra].filter((b) => !b.done);
    const started = open.filter((b) => b.go && places[b.id || b.name]).sort((a, b) => (places[b.id || b.name] > places[a.id || a.name] ? 1 : -1))[0];
    say.textContent = started ? `Shall we finish “${started.name}”?` : streak > 1 ? `${streak} reading days in a row! What’s next?` : 'Which book shall we read?';
    acts.replaceChildren(started ? button('Keep reading', 'gold', () => started.go()) : button('Pick for me', 'gold', () => surprise(open)));
  }
  // The chameleon looks along the shelf, book by book, and pulls one out.
  function surprise(open) {
    if (!open.length) { say.textContent = 'You finished every book. Read one again?'; return; }
    const chosen = open[Math.floor(Math.random() * open.length)], tomes = all('.tome', lib), target = tomes.find((t) => $('.name', t).textContent === chosen.name);
    cham.hop();
    target.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' });
    if (calm()) { openBook(chosen); return; }
    const row = tomes.filter((t) => t.parentElement === target.parentElement), hops = [...Array.from({ length: 4 }, (_, i) => row[(i * 2 + 1) % row.length]), target];
    hops.forEach((t, i) => setTimeout(() => { for (const o of row) o.classList.toggle('picked', o === t); }, i * 170));
    setTimeout(() => { target.classList.remove('picked'); if (target.isConnected && !$('.veil')) openBook(chosen); }, hops.length * 170 + 250);
  }

  // ---------- points fly to the chest ----------
  let had = points();
  function fly() {
    const now = points(), gained = now - had;
    had = now;
    const to = $('.treasure .points img');
    if (gained <= 0 || calm() || !to || !to.animate) return;
    scrollTo({ top: 0 });
    const end = to.getBoundingClientRect();
    for (let i = 0; i < Math.min(10, gained + 2); i++) {
      const star = SceneArt.img('thing-star', 'fly'), x = innerWidth / 2 + (i % 5 - 2) * 50, y = innerHeight * 0.7;
      document.body.append(star);
      star.animate([{ transform: `translate(${x}px,${y}px) scale(0)` }, { transform: `translate(${x + (i % 3 - 1) * 60}px,${y - 130}px) scale(1.3)`, offset: 0.35 }, { transform: `translate(${end.left}px,${end.top}px) scale(.6)` }], { duration: 900, delay: i * 80, easing: 'ease-in-out', fill: 'both' }).onfinish = () => star.remove();
    }
  }

  let queued = false;
  const later = () => { if (queued) return; queued = true; setTimeout(() => { queued = false; draw(); fly(); }, 0); };
  for (const id of ['starterBooks', 'toRead', 'doneList', 'badges', 'rewardsKid', 'pts']) new MutationObserver(later).observe(document.getElementById(id), { childList: true, subtree: true, characterData: true });
  const look = () => window.KidLibrary.listBooks().then((books) => {
    places = {};
    for (const b of books) if (b.progress.wordIndex > 0 && b.progress.wordIndex < b.wordCount) places[b.starterId || b.displayTitle || b.title] = b.updatedAt;
    draw();
  }).catch(() => {});

  // Every book on the tablet with enough clear writing gets a quiz made from its own words.
  const makeQuizzes = async () => {
    const { QuizMaker, KidQuizShelf } = window, starter = window.KidStarterBooks ? await window.KidStarterBooks.load().catch(() => []) : [];
    const known = starter.map((p) => ({ title: 'EFFORT starter: ' + p.id, marks: QuizMaker.marks(p.sections.join('\n\n')) }));
    for (const b of await window.KidLibrary.listBooks()) {
      if (b.starterId) continue;
      const name = b.displayTitle || b.title, marks = QuizMaker.marks(b.fullText);
      known.push({ title: b.title, marks });
      if (KidQuizShelf.has(b.title)) continue;
      const quiz = QuizMaker.make(b.fullText);
      if (!quiz) { tooShort.add(name); continue; }
      made.add(name);
      // The same words under another name: practice, once one of them has been read.
      quiz.sameAs = () => { const t = known.find((k) => k.title !== b.title && KidQuizShelf.read(k.title) && QuizMaker.sameBook(marks, k.marks)); return t ? t.title : ''; };
      KidQuizShelf.add(b.title, quiz);
    }
    draw();
  };

  // The chameleon stands where the owl was.
  window.owlSVG = () => '<span class="cham-here"></span>';
  new MutationObserver(() => {
    const spot = $('[role=dialog] .cham-here');
    if (spot) spot.replaceWith(SceneArt.chameleon());
  }).observe(document.body, { childList: true, subtree: true });

  // Back from the last page of a book, straight to its quiz.
  const wanted = new URLSearchParams(location.search).get('quiz');
  if (wanted) {
    history.replaceState(null, '', location.pathname);
    let tries = 0;
    const wait = setInterval(() => {
      const b = document.getElementById('starter-quiz-' + wanted);
      if (b || ++tries > 60) clearInterval(wait);
      if (b) b.click();
    }, 100);
  }
  showSound(); place(); draw(); look().then(makeQuizzes).catch(() => {});
  addEventListener('pageshow', (e) => { if (e.persisted) look(); });
})();
