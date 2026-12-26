/* The Typing Academy screens. A real keyboard or the keys on screen both work. */
(function () {
  const $ = (id) => document.getElementById(id), T = window.Typing;
  const el = (tag, text, attrs = {}) => {
    const node = document.createElement(tag);
    if (tag === 'button') node.type = 'button';
    node.textContent = text;
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    return node;
  };
  let state = T.load(localStorage);
  // Set by whatever she used last: a key press or a tap.
  let mode = 'keys';
  let game = 'lesson', lesson = T.next(state, mode), lane = 'ones', timed = false, race = false;
  let play = null, clock = null, moveOn = null;
  const sound = (name) => window.WOW?.sound?.[name]?.();

  // ---------- choosing ----------
  const ABOUT = { lesson: 'New keys, a few at a time. No hurry.', store: 'Read the price, type it, press Enter to bag it.', race: 'Every right letter drives your car.' };
  const choice = (text, on, tap, small) => {
    const b = el('button', text);
    if (on) b.classList.add('on');
    b.setAttribute('aria-pressed', String(on));
    if (small) b.append(el('small', small));
    b.addEventListener('click', () => { tap(); menu(); });
    return b;
  };
  function menu() {
    document.body.classList.remove('playing');
    stop(); state = T.load(localStorage);
    $('menu').hidden = false; $('play').hidden = true; $('done').hidden = true;
    for (const b of document.querySelectorAll('[data-game]')) b.classList.toggle('on', b.dataset.game === game);
    $('pick').replaceChildren(...(game === 'store'
      ? Object.entries(T.LANES).map(([id, name]) => choice(name, lane === id, () => { lane = id; }))
      : T.LESSONS.map((l) => {
        const best = state.best[`keys.${l.id}`] || state.best[`row.${l.id}`] || state.best[`touch.${l.id}`];
        return choice(l.name, lesson === l.id, () => { lesson = l.id; }, best ? `⭐ ${best}%` : '');
      })));
    $('extra').replaceChildren(...(game === 'store'
      ? [choice('Take my time', !timed, () => { timed = false; }), choice('Moving belt', timed, () => { timed = true; })]
      : game === 'race' ? [choice('Just drive', !race, () => { race = false; }), choice('Race Chammy', race, () => { race = true; })] : []));
    $('about').textContent = ABOUT[game];
    $('mine').textContent = state.rounds ? `You've finished ${state.rounds} ${state.rounds === 1 ? 'round' : 'rounds'}.` : 'Rest your pointing fingers on F and J. They have little bumps!';
  }
  for (const b of document.querySelectorAll('[data-game]')) b.addEventListener('click', () => { game = b.dataset.game; menu(); });

  // ---------- the keys on screen ----------
  const LEFT = 'qwertasdfgzxcvb12345';
  function keyboard(kind) {
    const rows = kind === 'pad' ? [['7', '8', '9'], ['4', '5', '6'], ['1', '2', '3'], ['0', '.', 'Backspace'], ['Enter']]
      : [[...'qwertyuiop'], [...'asdfghjkl;'], ['Shift', ...'zxcvbnm', ',', '.', '?', '!'], [' ']];
    $('keys').className = kind === 'pad' ? 'pad' : '';
    $('keys').replaceChildren(...rows.map((row) => {
      const line = el('div', '', { class: 'row' });
      line.append(...row.map((k) => {
        const b = el('button', { ' ': 'space', Backspace: '⌫', Enter: 'Enter ⏎', Shift: '⇧' }[k] || k, { 'data-key': k });
        if (k === ' ' || k === 'Enter') b.classList.add('wide');
        else if (kind !== 'pad' && k.length === 1 && /[a-z;,.?!]/.test(k)) b.classList.add(LEFT.includes(k) ? 'hand-l' : 'hand-r');
        if (k === 'f' || k === 'j' || (kind === 'pad' && k === '5')) b.classList.add('bump');
        b.addEventListener('click', () => {
          if (k === 'Shift') { play.shift = !play.shift; b.classList.toggle('next', play.shift); return; }
          mode = 'touch';
          press(play?.shift ? k.toUpperCase() : k);
          if (play) play.shift = false;
        });
        return b;
      }));
      return line;
    }));
  }
  function light(want) {
    for (const b of $('keys').querySelectorAll('button')) {
      const k = b.dataset.key;
      b.classList.toggle('next', k === want || k === String(want).toLowerCase() || (k === 'Shift' && /^[A-Z]$/.test(want)));
    }
  }

  // ---------- playing ----------
  function stop() { clearInterval(clock); clearTimeout(moveOn); clock = moveOn = null; play = null; }
  function start() {
    stop(); state = T.load(localStorage);
    document.body.classList.add('playing');
    $('menu').hidden = true; $('done').hidden = true; $('play').hidden = false;
    $('store').hidden = game !== 'store'; $('words').hidden = game === 'store'; $('race').hidden = game !== 'race'; $('other').hidden = !race;
    play = { i: 0, at: 0, typed: '', hits: 0, tries: 0, chars: 0, missed: false, began: null, paused: 0, left: null, shift: false, busy: false };
    $('finger').hidden = game === 'store' || T.lesson(lesson).pad;
    if (game === 'store') {
      play.items = T.cart(lane); play.later = []; play.bagged = [];
      keyboard('pad'); grocery();
      if (timed) clock = setInterval(belt, 100);
    } else {
      play.lines = T.round(lesson, state, mode);
      play.length = play.lines.join('').length;
      keyboard(T.lesson(lesson).pad ? 'pad' : 'letters'); words();
      // Chammy drives gently: a letter every two seconds, or a bit under her own best.
      const best = state.wpm[`${mode}.${lesson}`] || 0;
      if (game === 'race') { drive(); if (race) { play.rival = 0; play.pace = Math.max(0.5, best * 5 / 60 * 0.85) / 10; clock = setInterval(chammy, 100); } }
    }
  }
  $('start').addEventListener('click', start);
  $('again').addEventListener('click', start);
  $('back').addEventListener('click', menu);
  $('quit').addEventListener('click', menu);

  function words() {
    const text = play.lines[play.i], line = $('line');
    const now = el('u', text[play.at] === ' ' ? '␣' : text[play.at] || '');
    if (play.missed) now.className = 'miss';
    line.replaceChildren(el('b', text.slice(0, play.at)), now, el('s', text.slice(play.at + 1)));
    line.setAttribute('aria-label', text);
    $('count').textContent = `${play.i + 1} of ${play.lines.length}`;
    const hint = T.lesson(lesson).pad ? null : T.finger(text[play.at]);
    $('finger').hidden = !hint;
    $('finger').textContent = hint || '';
    light(text[play.at]);
  }
  const share = () => Math.min(1, play.hits / play.length);
  function drive() {
    $('car').style.left = `${share() * 82}%`;
    if (race) $('rival').style.left = `${Math.min(1, (play.rival || 0) / play.length) * 82}%`;
  }
  const covered = () => !!(document.getElementById('parent-cover') || document.getElementById('save-stuck'));
  const waiting = () => document.visibilityState === 'hidden' || covered();
  // Chammy waits until she starts, and whenever the screen is covered.
  function chammy() { if (play && play.began && !waiting()) { play.rival = Math.min(play.length, play.rival + play.pace); drive(); } }

  function grocery() {
    const item = play.items[play.i];
    play.typed = ''; play.missed = false; play.slide = 0;
    $('item').className = ''; $('item').textContent = item.pic; $('item').style.left = '8%';
    $('item').setAttribute('aria-label', item.name);
    $('tag').textContent = `$${item.price}`;
    $('register').textContent = '';
    $('score').textContent = `In the bag: ${play.bagged.length}`;
    $('tip').textContent = `${item.name[0].toUpperCase()}${item.name.slice(1)}: type ${item.price}, then Enter.`;
    light(item.price[0]);
  }
  // Moving belt: ten seconds to the end, then it goes in the basket to try again.
  function belt() {
    if (!play || play.busy || waiting()) return;
    play.slide++;
    $('item').style.left = `${8 + play.slide * 0.7}%`;
    if (play.slide >= 100) wrong('Zoom! Back in the basket. We\u2019ll get it again.');
  }
  function after(ms, then) { play.busy = true; moveOn = setTimeout(() => { if (play) { play.busy = false; then(); } }, ms); }
  function advance() {
    play.i++;
    // What went in the basket comes round once more.
    if (play.i >= play.items.length && play.later.length) { play.items.push(...play.later.splice(0)); }
    if (play.i >= play.items.length) return end();
    grocery();
  }
  function wrong(say) {
    const item = play.items[play.i];
    sound('tap');
    // A miss counts once, whether it was a wrong price or the belt ran out.
    if (!play.missed && !item.again) play.tries++;
    $('item').className = 'splat';
    $('tip').textContent = say;
    if (!play.missed && !item.again) play.later.push({ ...item, again: true });
    play.missed = true;
    after(900, advance);
  }
  function ring() {
    const item = play.items[play.i], right = T.rings(play.typed, item.price);
    if (right && !item.again) { play.tries++; play.hits++; }
    if (!right) {
      let at = 0;
      while (at < item.price.length && play.typed[at] === item.price[at]) at++;
      light(item.price[at] || 'Enter');
      return wrong(`Oops, splat! It was ${item.price}. You typed ${play.typed}. Look at number ${at + 1}.`);
    }
    sound('open');
    play.bagged.push(item);
    $('item').className = 'bag';
    $('tip').textContent = 'Beep! In the bag.';
    $('score').textContent = `In the bag: ${play.bagged.length}`;
    after(550, advance);
  }

  function splat() {
    $('splat')?.remove();
    document.body.append(el('div', '💦', { id: 'splat' }));
  }
  function press(key) {
    if (!play || play.busy || covered()) return;
    if (play.began == null) play.began = Date.now();
    if (game === 'store') {
      const item = play.items[play.i];
      if (key === 'Enter') { if (play.typed) ring(); return; }
      if (key === 'Backspace') play.typed = play.typed.slice(0, -1);
      else if (/^[0-9.]$/.test(key) && play.typed.length < 6) {
        T.mark(state, mode, item.price[play.typed.length] || key, key === item.price[play.typed.length], play.missed || !item.price[play.typed.length]);
        play.typed += key;
      } else return;
      $('register').textContent = play.typed;
      light(play.typed.length >= item.price.length ? 'Enter' : item.price[play.typed.length]);
      return;
    }
    if (key.length !== 1) return;
    const text = play.lines[play.i], want = text[play.at], ok = key === want;
    T.mark(state, mode, want, ok, play.missed);
    if (!play.missed) { play.tries++; if (ok) play.chars++; }
    if (!ok) {
      play.missed = true;
      $('tip').textContent = want === ' ' ? 'Tap the space bar.' : `Find the ${want} key.`;
      if (game === 'race') splat();
      return words();
    }
    play.hits++; play.at++; play.missed = false;
    $('tip').textContent = '';
    sound('tap');
    if (play.at >= text.length) { play.i++; play.at = 0; }
    if (game === 'race') drive();
    if (play.i >= play.lines.length) return end();
    words();
  }

  function end() {
    const p = play, ms = Date.now() - p.began - p.paused;
    clearInterval(clock); play = null;
    // In lessons `hits` counts every letter reached; only first tries count toward how careful she was.
    const hits = game === 'store' ? p.hits : p.chars;
    const chars = game === 'store' ? p.bagged.reduce((n, i) => n + i.price.length + 1, 0) : p.length;
    const out = T.finish(state, game === 'store' ? lane : lesson, mode, { hits, tries: p.tries, chars, ms });
    const kept = T.save(localStorage, state);
    $('play').hidden = true; $('done').hidden = false;
    document.body.classList.remove('playing');
    const won = game === 'race' && race && p.rival < p.length;
    $('cheer').textContent = game === 'store' ? 'All bagged!' : game === 'race' && race ? (won ? 'You beat Chammy!' : 'Chammy got there first. So close!') : 'You did it!';
    $('receipt').replaceChildren();
    if (game === 'store') {
      for (const i of [...p.bagged, { pic: '', name: 'TOTAL', price: T.total(p.bagged) }]) {
        const row = el('div', '');
        row.append(el('span', `${i.pic} ${i.name}`), el('span', `$${i.price}`));
        $('receipt').append(row);
      }
    }
    const more = out.ready && game === 'lesson' ? T.LESSONS[T.LESSONS.findIndex((l) => l.id === lesson) + 1] : null;
    $('result').textContent = `${out.acc}% right on the first try, ${{ touch: 'tapping', row: 'on the top number row', keys: 'on the keyboard' }[mode]}.` + (out.better ? ' Your best yet!' : '') + (kept ? '' : ' (I couldn\u2019t save this one.)') + (more ? ` Ready for ${more.name}!` : '');
    if (more) lesson = more.id;
    sound('win');
    window.WOW?.celebrate?.($('cheer').textContent);
  }

  // Time away from the screen isn't typing time.
  document.addEventListener('visibilitychange', () => {
    if (!play) return;
    if (document.visibilityState === 'hidden') play.left = Date.now();
    else if (play.left != null) { if (play.began != null) play.paused += Date.now() - play.left; play.left = null; }
  });
  addEventListener('keydown', (e) => {
    if (!play) return;
    const key = T.meaning(e);
    if (key == null) return;
    // Space and Enter would otherwise press whichever button was tapped last.
    e.preventDefault();
    // Numbers typed along the top of the keyboard are a different skill from the number pad.
    mode = /^Digit\d$/.test(e.code) && (game === 'store' || T.lesson(lesson).pad) ? 'row' : 'keys';
    press(key);
  });
  menu();
})();
