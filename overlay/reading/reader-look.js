// Sets the reader out as an open book on her desk. The reader underneath still keeps the place,
// follows her voice and saves; this moves its parts and draws the picture, the chameleon and the big word.
(function () {
  const $ = (id) => document.getElementById(id);
  const { SceneArt, CoverArt, KidWordHelp } = window;
  const el = (tag, className, ...inside) => { const n = document.createElement(tag); if (className) n.className = className; n.append(...inside); return n; };
  const button = (text, className, action) => { const b = el('button', className, text); b.type = 'button'; b.addEventListener('click', action); return b; };
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const shell = document.querySelector('.shell'), app = $('readerApp');

  // ---------- helpers: everything that isn't needed on every page ----------
  const helpers = el('div', 'veil'), panel = el('div', 'card');
  helpers.id = 'helpers'; helpers.hidden = true;
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true'); panel.setAttribute('aria-label', 'Reading helpers');
  const close = () => { helpers.hidden = true; more.focus({ preventScroll: true }); };
  const done = button('Back to my book', 'btn gold', close);
  const names = (input, text) => { const l = $(input).closest('label'); l.replaceChildren($(input), text); return l; };
  names('voiceMode', 'Follow my voice'); names('revealMode', 'Show one word at a time');
  $('readAlongLaunch').textContent = 'Read aloud with me';
  $('restartBook').textContent = 'Start from the first page';
  document.querySelector('#comprehension-panel summary').textContent = 'Think about what I read';
  panel.append(el('h2', '', 'Reading helpers'), document.querySelector('.modes'), $('readAlongLaunch'), $('restartBook'), $('comprehension-panel'), done);
  helpers.append(panel);
  document.body.append(helpers);
  helpers.addEventListener('click', (e) => { if (e.target === helpers) close(); });
  helpers.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  for (const id of ['voiceButton', 'readAlongLaunch', 'restartBook']) $(id).addEventListener('click', () => { helpers.hidden = true; });
  const more = button('Helpers', 'btn', () => { helpers.hidden = false; done.focus({ preventScroll: true }); });

  // ---------- the book ----------
  shell.classList.add('screen');
  const shut = document.querySelector('.close-reader');
  shut.className = 'btn close-reader'; shut.textContent = '✕ Library';
  const bar = el('header', 'bar', shut, $('bookTitle'), more);
  $('progressText').hidden = true;
  shell.append($('progressText'));
  document.querySelector('.topbar').replaceWith(bar);
  const picture = el('div', 'picture'), folio = document.querySelector('.section-bar'), text = $('readerText'), end = $('doneCard'), status = $('readerStatus');
  folio.className = 'folio';
  $('previousSection').textContent = '◀ Page'; $('nextSection').textContent = 'Page ▶';
  text.classList.remove('panel');
  const right = el('article', 'page right', folio, $('textQualityWarning'), text, end);
  const turn = el('div', 'paper-turn', el('div', 'leaf'), el('div', 'leaf'), el('div', 'leaf'));
  turn.setAttribute('aria-hidden', 'true');
  const binding = el('div', 'binding', el('div', 'book', el('article', 'page left', el('div', 'plate', picture)), right), turn);
  app.replaceChildren(binding);

  // ---------- the deck ----------
  const cham = SceneArt.chameleon(), word = el('b'), ear = el('span'), growing = el('i');
  cham.classList.add('cham-right');
  ear.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z" fill="currentColor"/><path d="M15.500 9q2.500 3 0 6M18.500 6.500q4.500 5.500 0 11"/></svg>';
  const plaque = button('', 'plaque', () => {
    if (KidWordHelp.muted()) status.textContent = 'Sound is off. You can turn it on at Home.';
    else KidWordHelp.say(word.textContent);
    cham.hop();
  });
  plaque.append(word, ear);
  const stop = button('Stop listening', 'btn stop-listening', () => $('voiceButton').click());
  stop.hidden = true;
  $('backWord').textContent = '◀ Back'; $('paceButton').textContent = '▶ Play'; $('nextWord').textContent = 'Next line ▶';
  const controls = $('manualControls'), deck = el('footer', 'deck', el('div', 'vine', growing), cham, plaque, controls, stop, status);
  shell.append(deck);
  new MutationObserver(() => { stop.hidden = !$('voiceButton').classList.contains('listening'); }).observe($('voiceButton'), { attributes: true, attributeFilter: ['class'] });
  const alive = () => { deck.hidden = app.hidden; };
  new MutationObserver(alive).observe(app, { attributes: true, attributeFilter: ['hidden'] });
  alive();

  // ---------- how fast, and a word or a whole line ----------
  const SPEEDS = [2200, 1700, 1200, 850, 600, 420], KEPT = 'kid_reader_pace_v1';
  let kept = {};
  try { kept = JSON.parse(localStorage.getItem(KEPT)) || {}; } catch (e) { kept = {}; }
  let speed = Number.isInteger(kept.speed) && SPEEDS[kept.speed] ? kept.speed : 2, waited = 0;
  const onLine = () => {
    const now = text.querySelector('.word.current');
    return now ? [...text.querySelectorAll('.word')].filter((w) => w.parentNode === now.parentNode && Math.abs(w.offsetTop - now.offsetTop) <= 2) : [];
  };
  const pace = window.KidPace = { ms: SPEEDS[speed], lines: kept.lines === true, due: () => { if (++waited < onLine().length) return false; waited = 0; return true; } };
  function paint() {
    for (const n of text.querySelectorAll('.segment.in-line')) n.classList.remove('in-line');
    if (!pace.lines) return;
    const words = onLine();
    if (!words.length) return;
    // The spaces and commas along the line too, so it lights as one strip.
    for (let n = words[0]; n; n = n.nextElementSibling) { n.classList.add('in-line'); if (n === words[words.length - 1]) break; }
  }
  const keepPace = () => { try { localStorage.setItem(KEPT, JSON.stringify({ speed, lines: pace.lines })); } catch (e) { /* still set for now */ } };
  const slower = button('🐢 Slower', 'btn paper', () => change(-1)), faster = button('🐇 Faster', 'btn paper', () => change(1));
  const lineSwitch = button('', 'btn paper', () => setLines(!pace.lines));
  function change(by) {
    speed = Math.max(0, Math.min(SPEEDS.length - 1, speed + by));
    pace.ms = SPEEDS[speed];
    slower.disabled = speed === 0; faster.disabled = speed === SPEEDS.length - 1;
    keepPace();
    // Playing already: pause and play, which carries on from the same word at the new speed.
    if (/Pause/.test($('paceButton').textContent)) { $('paceButton').click(); $('paceButton').click(); }
    status.textContent = `Speed ${speed + 1} of ${SPEEDS.length}`;
  }
  function setLines(on) {
    pace.lines = on; waited = 0;
    lineSwitch.textContent = on ? '▬ Whole line' : '• One word';
    lineSwitch.setAttribute('aria-pressed', String(on));
    keepPace(); paint();
  }
  for (const id of ['backWord', 'nextWord']) $(id).addEventListener('click', () => { if (!pace.lines) setLines(true); });
  deck.insertBefore(el('div', 'pace-row', slower, lineSwitch, faster), status);
  slower.disabled = speed === 0; faster.disabled = speed === SPEEDS.length - 1;
  lineSwitch.textContent = pace.lines ? '▬ Whole line' : '• One word';
  addEventListener('resize', paint);

  // ---------- the last page ----------
  let book = null;
  const stars = el('div', 'stars', ...[0, 1, 2].map(() => SceneArt.img('thing-star', ''))), count = el('p');
  const quiz = el('a', 'btn gold', 'Take the quiz');
  quiz.hidden = true;
  end.replaceChildren(stars, el('h2', '', 'The End'), count, quiz,
    button('Think about it', 'btn paper', () => { $('comprehension-panel').open = true; helpers.hidden = false; }),
    button('Read it again', 'btn paper', () => $('restartBook').click()));

  // ---------- following along ----------
  let page = -1, over = null;
  function leaf(forward) {
    const leaves = [...turn.children];
    if (calm() || !leaves[0].animate) return;
    const way = forward ? 1 : -1;
    turn.classList.toggle('back', !forward);
    binding.classList.add('turning');
    Promise.allSettled(leaves.map((l, i) => {
      l.style.transformOrigin = forward ? 'left center' : 'right center';
      return l.animate([{ opacity: 1, transform: 'rotateY(0)' }, { opacity: 1, transform: `rotateY(${-60 * way}deg)`, offset: 0.35 }, { opacity: 0, transform: `rotateY(${-165 * way}deg)` }], { duration: 330, delay: i * 55, easing: 'cubic-bezier(.36,.04,.27,1)' }).finished;
    })).then(() => binding.classList.remove('turning'));
  }
  function follow() {
    const label = $('sectionLabel'), [, n, total] = label.textContent.match(/(\d+) of (\d+)/) || [0, 1, 1];
    if (/^Section/.test(label.textContent)) label.textContent = `Page ${n} of ${total}`;
    if (n - 1 !== page && book) {
      if (page >= 0) { leaf(n - 1 > page); cham.hop(); }
      page = n - 1;
      CoverArt.page(picture, book.starterId, book.displayTitle || book.title, page);
      picture.classList.add('picture');
    }
    const progress = $('progressText').textContent, [, at, all] = progress.match(/Word (\d+) of (\d+)/) || [];
    const finished = /finished/.test(progress);
    shell.classList.toggle('finished', finished);
    growing.style.transform = `scaleX(${finished ? 1 : at ? (at - 1) / all : 0})`;
    paint();
    const current = text.querySelector('.word.current');
    if (current) {
      word.textContent = current.textContent;
      plaque.classList.toggle('long', current.textContent.length > 11);
      plaque.setAttribute('aria-label', `Hear the word ${current.textContent}`);
      requestAnimationFrame(() => { const r = current.getBoundingClientRect(); cham.look(r.left + r.width / 2, r.top); });
    }
    if (finished) count.textContent = `You read ${parseInt(progress.replace(/,/g, ''), 10)} words. Beautiful reading!`;
    if (finished && over === false && window.WOW) window.WOW.celebrate();
    over = finished;
  }
  new MutationObserver(follow).observe($('progressText'), { childList: true, characterData: true, subtree: true });
  const key = new URLSearchParams(location.search).get('book') || '';
  if (key) window.KidLibrary.getBook(key).then((b) => {
    if (!b) return;
    book = b;
    if (b.starterId) { quiz.hidden = false; quiz.href = 'index.html?quiz=' + encodeURIComponent(b.starterId); }
    follow();
  }).catch(() => {});
})();
