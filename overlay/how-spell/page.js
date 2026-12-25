/* The "How Do I Spell?" screen. Only words from the list are ever shown, said or saved. */
(function () {
  const KEY = 'kid.spell.words.v1', MOST = 40;
  const $ = (id) => document.getElementById(id);
  const S = window.HowSpell;
  const el = (tag, text, attrs = {}) => {
    const node = document.createElement(tag);
    if (tag === 'button') node.type = 'button';
    node.textContent = text;
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    return node;
  };
  let guess = '', word = '', turn = 0, listening = false, giveUp = null;

  // ---------- saying it ----------
  function hush() {
    turn++;
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    for (const s of $('letters').children) s.classList.remove('now');
  }
  function utter(text, then) {
    const u = new window.SpeechSynthesisUtterance(text);
    u.rate = 0.8;
    const mine = turn;
    let moved = false;
    const next = () => { if (!moved && mine === turn) { moved = true; clearTimeout(late); if (then) then(); } };
    // Some voices never say they have finished.
    const late = setTimeout(next, 2500);
    u.onend = u.onerror = next;
    window.speechSynthesis.speak(u);
  }
  // The word, each letter as it lights up, then the word again.
  function sayAndSpell() {
    stopListening();
    hush();
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance || (!window.KidVoice?.has(word) && window.DeviceSpeech?.offline && !window.DeviceSpeech.offline())) {
      $('msg').textContent = 'The talking voice is not ready. Ask a grown-up.';
      if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
    }
    const tiles = [...$('letters').children];
    const step = (i) => {
      tiles.forEach((t, n) => t.classList.toggle('now', n === i));
      if (i < tiles.length) utter(tiles[i].textContent === "'" ? 'apostrophe' : tiles[i].textContent.toUpperCase(), () => step(i + 1));
      else utter(word);
    };
    utter(word, () => step(0));
  }
  function open(next) {
    word = next;
    $('letters').replaceChildren(...[...word].map((c) => el('span', c)));
    $('letters').setAttribute('aria-label', word);
    $('card').hidden = false;
    drawKeep();
    sayAndSpell();
    $('card').scrollIntoView?.({ block: 'nearest' });
  }

  // ---------- finding it ----------
  function show(found, heard) {
    hush();
    $('card').hidden = true;
    $('choices').replaceChildren(...found.map((w) => {
      const b = el('button', w, { 'data-word': w });
      if (S.hint(w)) b.append(el('small', S.hint(w)));
      b.addEventListener('click', () => open(w));
      return b;
    }));
    const mic = !$('mic').hidden;
    const sure = !heard && found[0] && found[0].toLowerCase() === guess;
    $('mic').classList.toggle('offer', mic && !heard && !sure);
    $('msg').textContent = found.length
      ? (heard || !mic || sure ? 'Tap a word to hear it.' : 'Tap a word to hear it. Not there? Say it!')
      : (mic ? 'Hmm, not sure yet. Tap the mic and say it!' : 'Hmm, not sure yet. Try it another way.');
  }
  function type(next) {
    guess = next.slice(0, 16);
    $('guess').textContent = guess;
  }
  for (const c of 'abcdefghijklmnopqrstuvwxyz') {
    const key = el('button', c, { 'data-key': c });
    if ('aeiou'.includes(c)) key.className = 'v';
    key.addEventListener('click', () => type(guess + c));
    $('keys').append(key);
  }
  const clear = el('button', 'Start over', { id: 'clear' });
  clear.addEventListener('click', () => {
    type(''); hush(); stopListening();
    $('card').hidden = true; $('choices').replaceChildren(); $('mic').classList.remove('offer');
    $('msg').textContent = 'Spell it how it sounds. Any try is a good try!';
  });
  $('keys').append(clear);
  $('del').addEventListener('click', () => type(guess.slice(0, -1)));
  $('find').addEventListener('click', () => {
    stopListening();
    if (!guess) { $('msg').textContent = 'Tap some letters first.'; return; }
    show(S.suggest(guess), false);
  });
  $('again').addEventListener('click', sayAndSpell);

  // ---------- my words ----------
  function mine() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY));
      return Array.isArray(saved) ? saved.filter(S.has) : [];
    } catch (e) { return []; }
  }
  function save(list) {
    // saves.js mirrors this to the app's files and says so if it could not.
    try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {}
    drawMine();
    drawKeep();
  }
  function drawKeep() {
    const kept = mine().includes(word);
    $('keep').disabled = kept;
    $('keep').textContent = kept ? '⭐ In my words' : '⭐ Put in my words';
  }
  function drawMine() {
    const list = mine();
    $('none').hidden = list.length > 0;
    $('mine').replaceChildren(...list.map((w) => {
      const row = document.createElement('div');
      const say = el('button', w, { 'data-word': w });
      say.addEventListener('click', () => open(w));
      const off = el('button', '✕', { class: 'off', 'aria-label': 'Take out ' + w });
      off.addEventListener('click', () => save(mine().filter((x) => x !== w)));
      row.append(say, off);
      return row;
    }));
  }
  $('keep').addEventListener('click', () => { if (S.has(word)) save([word, ...mine().filter((x) => x !== word)].slice(0, MOST)); });

  // ---------- speaking it ----------
  const ear = window.DeviceListen;
  function idle() {
    listening = false;
    clearTimeout(giveUp);
    $('mic').classList.remove('on');
    $('mic').textContent = '🎤 Say it';
  }
  function stopListening() {
    if (!listening) return;
    ear.stop();
    idle();
  }
  $('mic').hidden = !(ear && ear.available());
  $('mic').addEventListener('click', () => {
    if (listening) { ear.finish(); return; }
    if (document.visibilityState !== 'visible' || document.getElementById('parent-cover')) return;
    hush();
    listening = true;
    $('mic').classList.remove('offer');
    giveUp = setTimeout(() => { stopListening(); $('msg').textContent = 'I did not hear that. Try again!'; }, 12000);
    ear.start();
  });
  window.__heard = (message) => {
    const type_ = message && message.type;
    // An answer that arrives after the mic was closed is dropped.
    if (!listening) return;
    if (type_ === 'listening') {
      $('mic').classList.add('on');
      $('mic').textContent = '👂 Listening…';
      $('msg').textContent = 'Say your word!';
      return;
    }
    idle();
    if (type_ === 'results') {
      const found = S.fromSpeech(message.words);
      if (found.length) show(found, true);
      else $('msg').textContent = 'I did not catch that. Try again!';
    } else if (type_ === 'allowed') $('msg').textContent = 'Now tap the mic and say your word.';
    else if (type_ === 'denied' || type_ === 'unavailable') {
      $('mic').hidden = true;
      $('msg').textContent = 'Tap your letters and press Find it.';
    } else $('msg').textContent = 'I did not hear that. Try again!';
  };
  const away = () => { stopListening(); hush(); };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') away(); });
  addEventListener('pagehide', away);
  // The time-limit cover also ends it.
  new MutationObserver(() => { if (document.getElementById('parent-cover')) away(); }).observe(document.documentElement, { childList: true });
  drawMine();
})();
