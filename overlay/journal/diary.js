// Her journal. The pages, the unfinished note and the coins are saved under the same names as before.
(function () {
  const $ = (id) => document.getElementById(id);
  const ENTRIES = 'kid.journal.entries.v1', DRAFT = 'kid.capture.draft.v1', PICKED = 'kid.journal.sticker.v1';
  const STICKERS = [['thing-sun', 'Happy'], ['thing-heart', 'Loved'], ['thing-star', 'Proud'], ['thing-rainbow', 'Excited'], ['thing-moonface', 'Sleepy'], ['thing-cloud', 'Sad']];
  const art = (id) => '/reading/art/' + id + '.webp';
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const get = (key) => { try { return localStorage.getItem(key) || ''; } catch (e) { return ''; } };
  // saves.js tells her when a save fails; false here means the words must stay on screen.
  const put = (key, value) => { try { if (value) localStorage.setItem(key, value); else if (get(key)) localStorage.removeItem(key); return true; } catch (e) { return false; } };
  const load = () => { try { const v = JSON.parse(get(ENTRIES)); return Array.isArray(v) ? v.filter((e) => e && typeof e === 'object') : []; } catch (e) { return []; } };

  let entries = load(), at = entries.length - 1;
  const words = $('words'), note = $('note');
  const known = (id) => STICKERS.some(([s]) => s === id);

  // ---------- opening and closing ----------
  let busy = false;
  const flip = (node, from, to, ms) => (calm || !node.animate ? Promise.resolve() : node.animate([{ transform: `rotateY(${from}deg)` }, { transform: `rotateY(${to}deg)` }], { duration: ms, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'both' }).finished.then((a) => a, () => {}));
  async function open() {
    if (busy) return;
    busy = true;
    const cover = $('cover'), key = cover.querySelector('.key'), lock = cover.querySelector('.lock');
    if (!calm && key.animate) {
      const k = key.getBoundingClientRect(), l = lock.getBoundingClientRect();
      const there = `translate(${l.left + l.width / 2 - k.left - k.width / 2}px,${l.top + l.height / 2 - k.top - k.height * 0.8}px)`;
      const turning = key.animate([{ transform: 'rotate(24deg)' }, { transform: `${there} rotate(0)`, offset: 0.6 }, { transform: `${there} rotate(0) scaleX(.3)` }], { duration: 480, easing: 'ease-in-out', fill: 'both' });
      await turning.finished.catch(() => {});
      const swung = await flip(cover, 0, -105, 520);
      turning.cancel(); if (swung) swung.cancel();
    }
    $('diary').classList.add('open');
    $('paper').inert = false; $('shut').hidden = false;
    $('title').textContent = 'My Journal';
    busy = false;
  }
  function shut() {
    if (busy) return;
    keepDraft();
    words.blur();
    $('diary').classList.remove('open');
    $('paper').inert = true; $('shut').hidden = true;
    flip($('cover'), -105, 0, 420).then((a) => a && a.cancel());
    $('cover').focus({ preventScroll: true });
  }
  $('cover').addEventListener('click', open);
  $('shut').addEventListener('click', shut);

  // ---------- today's page ----------
  $('date').textContent = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  function pick(id, landed) {
    const on = known(id);
    $('chosen').hidden = !on;
    if (on) { $('chosen').src = art(id); $('chosen').classList.toggle('landed', !!landed); }
    for (const b of $('moods').children) b.setAttribute('aria-pressed', String(b.dataset.sticker === id));
  }
  for (const [id, name] of STICKERS) {
    const b = document.createElement('button'), i = new Image();
    b.type = 'button'; b.dataset.sticker = id; b.setAttribute('aria-label', name);
    i.src = art(id); i.alt = ''; b.append(i);
    b.addEventListener('click', () => { const next = get(PICKED) === id ? '' : id; if (put(PICKED, next)) { pick(next, true); note.textContent = next ? name : ''; } });
    $('moods').append(b);
  }
  let timer = 0;
  function keepDraft() { clearTimeout(timer); timer = 0; if (words.value !== get(DRAFT)) return put(DRAFT, words.value); return true; }
  words.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(keepDraft, 120); });
  addEventListener('pagehide', keepDraft);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') keepDraft(); });
  function restore() { words.value = get(DRAFT); pick(get(PICKED)); }

  $('keep').addEventListener('click', () => {
    const text = words.value.trim().slice(0, 600), sticker = get(PICKED);
    if (!text && !known(sticker)) { note.textContent = 'Write a little something first.'; words.focus(); return; }
    const entry = { id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random(), text, createdAt: new Date().toISOString() };
    if (known(sticker)) entry.sticker = sticker;
    const next = [...load(), entry];
    if (!put(ENTRIES, JSON.stringify(next))) { note.textContent = 'That page did not save. Your words are still here.'; return; }
    entries = next; at = entries.length - 1;
    words.value = ''; clearTimeout(timer); put(DRAFT, ''); put(PICKED, ''); pick('');
    note.textContent = '';
    show('pages', 1);
    window.diaryKept();
  });
  // The voice helper, where there is one, opens her same unfinished note. This tablet has none.
  $('micButton').addEventListener('click', () => {
    keepDraft();
    if (window.KidCapture && window.KidCapture.openNote) { window.KidCapture.openNote(); return; }
    note.textContent = 'Talking isn’t ready here. If the keyboard shows a microphone, you can use that.';
    words.focus();
  });
  addEventListener('kid:journal-updated', () => { entries = load(); at = entries.length - 1; restore(); draw(); });

  // ---------- the pages she kept ----------
  function draw() {
    const entry = entries[at], day = entry && new Date(entry.createdAt);
    $('when').textContent = entry ? (isNaN(day) ? 'One day' : day.toLocaleDateString('en-US', { weekday: 'short', month: 'long', day: 'numeric' }) + ', ' + day.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })) : 'My pages';
    $('entry').textContent = entry ? String(entry.text || '') : 'The pages you keep will be here.';
    $('entry').classList.toggle('empty', !entry);
    $('entry').scrollTop = 0;
    $('sticker').hidden = !(entry && known(entry.sticker));
    if (entry && known(entry.sticker)) $('sticker').src = art(entry.sticker);
    $('count').textContent = entry ? `Page ${at + 1} of ${entries.length}` : '';
    $('older').disabled = at <= 0; $('newer').disabled = at >= entries.length - 1;
    $('tear').hidden = !entry;
    settle();
  }
  function turn(way) {
    const leaf = $('turn');
    if (calm || !leaf.animate) return;
    leaf.animate(way > 0 ? [{ opacity: 1, transform: 'rotateY(0)' }, { opacity: 1, transform: 'rotateY(-80deg)', offset: 0.8 }, { opacity: 0, transform: 'rotateY(-100deg)' }] : [{ opacity: 0, transform: 'rotateY(-100deg)' }, { opacity: 1, transform: 'rotateY(-80deg)', offset: 0.2 }, { opacity: 1, transform: 'rotateY(0)', offset: 0.85 }, { opacity: 0, transform: 'rotateY(0)' }], { duration: 380, easing: 'ease-in-out' });
  }
  function show(name, way) {
    keepDraft();
    $('today').hidden = name !== 'today'; $('pages').hidden = name !== 'pages';
    $('tabToday').setAttribute('aria-pressed', String(name === 'today'));
    $('tabPages').setAttribute('aria-pressed', String(name === 'pages'));
    if (name === 'pages') draw();
    turn(way);
  }
  $('tabToday').addEventListener('click', () => { if ($('today').hidden) show('today', 1); });
  $('tabPages').addEventListener('click', () => { if ($('pages').hidden) show('pages', -1); });
  const go = (step) => { if (!entries[at + step]) return; at += step; draw(); turn(step); };
  $('older').addEventListener('click', () => go(-1));
  $('newer').addEventListener('click', () => go(1));
  let swipe = null;
  $('entry').addEventListener('pointerdown', (e) => { swipe = { x: e.clientX, y: e.clientY }; });
  $('entry').addEventListener('pointerup', (e) => {
    const dx = swipe ? e.clientX - swipe.x : 0, dy = swipe ? e.clientY - swipe.y : 0;
    swipe = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
  });

  // Two taps to tear a page out, and the second must follow the first.
  let sure = 0;
  function settle() { clearTimeout(sure); sure = 0; $('tear').classList.remove('sure'); $('tear').textContent = 'Tear this page out'; }
  $('tear').addEventListener('click', () => {
    if (!sure) { $('tear').classList.add('sure'); $('tear').textContent = 'Tap again to tear it out for good'; sure = setTimeout(settle, 4000); return; }
    const gone = entries[at], next = load().filter((e) => e.id !== gone.id);
    if (!put(ENTRIES, JSON.stringify(next))) return;
    entries = next; at = Math.min(at, entries.length - 1);
    draw();
  });

  restore(); draw();
})();
