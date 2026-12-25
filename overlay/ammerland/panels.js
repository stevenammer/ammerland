// What opens inside the room: the clipboard, the calendar, the notebook, the treasure chest, the toy box and the paint pot.
(function () {
  const R = window.ROOM, N = window.RoomNotes, HOME = window.HOME, W = window.WOW, el = R.el, name = R.name, $ = (id) => document.getElementById(id);
  const panel = $('panel'), body = $('pbody');
  let open = null, from = null;
  function show(kind, title, ...nodes) {
    const again = open === kind;
    open = kind; panel.dataset.kind = kind; $('ptitle').textContent = title;
    const at = body.scrollTop;
    body.replaceChildren(...nodes.flat().filter(Boolean)); body.scrollTop = again ? at : 0;
    if (panel.hidden) { from = document.activeElement; panel.hidden = false; $('room').inert = true; document.querySelector('header').inert = true; $('pclose').focus({ preventScroll: true }); }
  }
  function close() {
    if (panel.hidden) return false;
    panel.hidden = true; open = null; body.replaceChildren(); $('room').inert = false; document.querySelector('header').inert = false; R.marks();
    if (from && from.isConnected) from.focus({ preventScroll: true });
    return true;
  }
  $('pclose').addEventListener('click', close);
  panel.addEventListener('click', (e) => { if (e.target === panel) close(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  const button = (cls, text, onTap) => { const b = el('button', cls, { type: 'button', textContent: text }); b.addEventListener('click', onTap); return b; };
  const JPG = ['hide3d', 'blocks', 'fidget-trade', 'slime-maker', 'dress-to-impress'];
  const doorCard = (door) => {
    const b = el('button', 'door', { type: 'button' }), art = el('span', 'art'), app = door.pic || door.app;
    b.dataset.name = door.name;
    if (door.cut) art.append(el('img', 'cut', { src: `${R.PICS}tall-${door.cut}.webp`, alt: '' }));
    else if (['channel', 'films'].includes(app)) art.innerHTML = window.ART[app][3];
    else art.append(el('img', '', { src: `/shared/pics/tile-${app}.${JPG.includes(app) ? 'jpg' : 'svg'}`, alt: '' }));
    b.append(art, el('b', '', { textContent: name[door.name] }));
    if (HOME.quest().played.includes(door.app)) b.classList.add('done');
    b.addEventListener('click', (e) => { const r = b.getBoundingClientRect(); R.go(door, e.clientX || r.left + r.width / 2, e.clientY || r.top + r.height / 2); });
    return b;
  };
  const few = (...apps) => { const r = el('div', 'doors few'); r.append(...apps.map((app) => window.DOORS.find((d) => d.app === app)).filter(Boolean).map(doorCard)); return r; };

  // ---------- words she typed but hasn't added yet ----------
  // Kept for this visit only (through closing the panel or playing a game), never with her saves.
  const typed = new Map(), DRAFT = 'room.typed.';
  const draft = {
    get(id) { if (typed.has(id)) return typed.get(id); try { return sessionStorage.getItem(DRAFT + id) || ''; } catch (e) { return ''; } },
    set(id, words) { typed.set(id, words); try { if (words) sessionStorage.setItem(DRAFT + id, words); else sessionStorage.removeItem(DRAFT + id); } catch (e) { /* still kept until the page changes */ } },
  };

  // ---------- lists ----------
  const SAID = { empty: 'Write something first.', full: 'This page is full. Take something off first.', unsaved: 'That did not save. Ask a grown-up!' };
  function lines(which, { ask, word, none }) {
    const box = el('div', 'lines'), form = el('form', 'write'), input = el('input', '', { type: 'text', maxLength: 120, placeholder: ask, autocomplete: 'off' }), note = el('p', 'note'), list = el('ul');
    input.setAttribute('aria-label', ask); note.setAttribute('role', 'status');
    input.value = draft.get(which); input.addEventListener('input', () => draft.set(which, input.value));
    form.append(input, el('button', 'go', { textContent: word }));
    const did = (said) => { note.textContent = SAID[said] || ''; if (said === 'ok' || said === 'gone') { draw(); R.marks(); } return said === 'ok'; };
    form.addEventListener('submit', (e) => { e.preventDefault(); if (did(N.add(localStorage, which, input.value))) { input.value = ''; draft.set(which, ''); W.sound.open(); list.lastElementChild.scrollIntoView({ block: 'nearest' }); } });
    function draw() {
      const all = N.listOf(N.read(localStorage), which);
      list.replaceChildren(...all.map((e) => {
        const row = el('li', e.done ? 'done' : '');
        const t = button('tick', e.done ? '✓' : '', () => { const r = t.getBoundingClientRect(); if (did(N.tick(localStorage, which, e.id)) && !e.done) { W.sound.win(); W.bits(r.left + 20, r.top + 20, 18, 90, 60); } });
        t.setAttribute('role', 'checkbox'); t.setAttribute('aria-checked', String(e.done)); t.setAttribute('aria-label', e.text);
        const off = button('off', '✕', () => {
          // Two taps, so one stray finger doesn't lose it.
          if (off.dataset.sure) { did(N.remove(localStorage, which, e.id)); return; }
          off.dataset.sure = '1'; off.textContent = 'Sure?'; setTimeout(() => { delete off.dataset.sure; off.textContent = '✕'; }, 3500);
        });
        off.setAttribute('aria-label', `Take off: ${e.text}`);
        row.append(t, el('span', 'words', { textContent: e.text }), off);
        return row;
      }));
      if (!all.length) list.append(el('li', 'none', { textContent: none }));
    }
    draw();
    box.append(form, note, list);
    return box;
  }
  R.acts.clipboard = () => show('clipboard', name.clipboard, lines('todo', { ask: 'What do I need to do?', word: 'Add it', none: 'Nothing on the list. You’re free!' }), few('chores', 'schedule'));
  R.acts.notebook = () => show('notebook', name.notebook, lines('wishes', { ask: 'Dad, can you...', word: 'Write it', none: 'Write your first idea. Big ones count double.' }), el('p', 'quiet', { textContent: 'Your ideas stay in this notebook, so show it to Dad! Tap the circle when one comes true.' }));

  // ---------- calendar ----------
  let shown = null, picked = '';
  function calendar() {
    const y = shown.getFullYear(), m = shown.getMonth(), lists = N.read(localStorage);
    const head = el('div', 'mhead'), turn = (d, sign, words) => { const b = button('turn', sign, () => { shown = new Date(y, m + d, 1); calendar(); }); b.setAttribute('aria-label', words); return b; };
    head.append(turn(-1, '‹', 'Month before'), el('h3', '', { textContent: shown.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) }), turn(1, '›', 'Next month'));
    const grid = el('div', 'grid');
    for (const d of ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']) grid.append(el('span', 'wd', { textContent: d }));
    for (let i = shown.getDay(); i > 0; i--) grid.append(el('span'));
    for (let d = 1; d <= new Date(y, m + 1, 0).getDate(); d++) {
      const date = new Date(y, m, d), key = N.dayKey(date), special = N.holiday(date), b = button('day', '', () => { picked = key; calendar(); });
      b.append(el('b', '', { textContent: d }));
      if (special) b.append(el('i', '', { textContent: special[0] }));
      if (lists.days[key]) b.append(el('i', 'dot'));
      b.classList.toggle('now', key === N.dayKey(new Date())); b.setAttribute('aria-pressed', String(key === picked));
      b.setAttribute('aria-label', date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) + (special ? `, ${special[1]}` : ''));
      grid.append(b);
    }
    const [py, pm, pd] = picked.split('-').map(Number), day = new Date(py, pm - 1, pd), special = N.holiday(day), card = el('div', 'daycard');
    card.append(el('h3', '', { textContent: day.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) }));
    if (special) card.append(el('p', 'special', { textContent: `${special[0]} ${special[1]}` }));
    card.append(lines(picked, { ask: 'What’s happening?', word: 'Add it', none: 'Nothing written here yet.' }));
    show('calendar', name.calendar, head, grid, card, few('schedule'));
  }
  R.acts.calendar = () => { const now = new Date(); shown = new Date(now.getFullYear(), now.getMonth(), 1); picked = N.dayKey(now); calendar(); };

  // ---------- treasure chest ----------
  const STAR = (fill) => `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 5l5.6 12 13 1.6-9.6 9 2.6 13L24 34l-11.600 6.600 2.600-13-9.600-9 13-1.600z" fill="${fill}" stroke="#fff" stroke-width="3" stroke-linejoin="round"/></svg>`;
  function chest() {
    const have = HOME.have(), q = HOME.quest(), mine = HOME.shelf(), bucks = window.RoomThings.bucks(localStorage), left = HOME.NEED - have;
    const top = el('div', 'bucks');
    if (bucks == null) top.append(el('i', 'coin'), el('span', '', { textContent: `Your ${name.money} wouldn’t open. They’re safe!` }), button('go', 'Try again', () => location.reload()));
    else top.append(el('i', 'coin'), el('b', '', { textContent: bucks.toLocaleString('en-US') }), el('span', '', { textContent: name.money }));
    const stars = el('div', 'stars'); for (let i = 0; i < HOME.NEED; i++) stars.append(el('span', '', { innerHTML: STAR(i < have ? '#ffc93f' : '#e4d6ee') }));
    const get = button('go big', q.opened ? 'Sticker collected!' : HOME.ready() ? 'Open your sticker!' : `Play ${left} more to open`, () => { const got = HOME.sticker(); if (!got) return; W.celebrate(`New sticker ${got}`); chest(); R.marks(); });
    get.disabled = !HOME.ready();
    const quest = el('section', 'quest'); quest.append(el('h3', '', { textContent: 'Today’s quest' }), el('p', 'quiet', { textContent: 'Play three different things to win a sticker.' }), stars, get);
    const shelf = el('div', 'stickers'); shelf.append(...(mine.length ? mine.map((s) => el('span', '', { textContent: s })) : [el('p', 'quiet', { textContent: HOME.shut('wow.stickers') ? 'Your stickers wouldn’t open just now. They’re safe!' : 'Your stickers will show up here.' })]));
    const shop = button('go big shop', 'Go to the shop', (e) => R.go(window.DOORS.find((d) => d.app === 'shop'), e.clientX, e.clientY));
    show('chest', name.chest, top, shop, quest, el('h3', '', { textContent: 'My stickers' }), shelf);
  }
  R.acts.chest = chest;

  // ---------- toy box: everything there is ----------
  R.acts.toybox = () => { const all = el('div', 'doors'); all.append(...window.OPEN_DOORS().map(doorCard)); show('toybox', name.toybox, all); };

  // ---------- make it yours ----------
  const full = () => { const n = body.querySelector('.note'); if (n) n.textContent = SAID.unsaved; };
  function paint() {
    const walls = el('div', 'walls');
    for (const [id, t] of Object.entries(R.MAP.themes)) {
      const b = button('wall', '', () => { if (!R.save({ theme: id })) { full(); return; } R.repaint(); W.sound.win(); paint(); });
      b.style.background = `linear-gradient(${t.wall} 62%,${t.floor} 62%)`; b.append(el('i'), el('b', '', { textContent: t.name })); b.firstElementChild.style.background = t.rug;
      b.setAttribute('aria-pressed', String(R.state.theme === id)); walls.append(b);
    }
    show('paint', 'Make it yours', el('h3', '', { textContent: 'Room colors' }), walls, el('h3', '', { textContent: 'My friend' }), friends(), few('decorate'), button('plain', '🎁 Open my present again', () => { close(); window.OPENING.play(true); }));
  }
  function friends() {
    const wrap = el('div', 'friends'), form = el('form', 'write'), input = el('input', '', { type: 'text', maxLength: 16, value: R.friendName(), autocomplete: 'off' }), note = el('p', 'note'), box = el('div');
    for (const id of Object.keys(R.FRIENDS)) {
      const b = button('pal', '', () => { if (!R.save({ friend: id })) { full(); return; } R.face('happy', 2500); W.sound.open(); paint(); });
      b.append(el('img', '', { src: `${R.PICS}${id}-smile.webp`, alt: '' }), el('b', '', { textContent: R.friendName(id) })); b.setAttribute('aria-pressed', String(R.state.friend === id)); wrap.append(b);
    }
    input.setAttribute('aria-label', 'My friend’s name'); note.setAttribute('role', 'status');
    form.append(input, el('button', 'go', { textContent: 'Name me' }));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const typed = input.value.replace(/\s+/g, ' ').trim(), names = { ...R.state.names };
      if (typed) names[R.state.friend] = typed; else delete names[R.state.friend];
      if (!R.save({ names })) { full(); return; }
      R.face('happy', 2500); paint(); body.querySelector('.note').textContent = `Hello, ${R.friendName()}!`; W.sound.win();
    });
    box.append(wrap, form, note); return box;
  }
  $('style').addEventListener('click', paint);

  window.RoomPanels = { doors(title, some) { const all = el('div', 'doors'); all.append(...some.map(doorCard)); show('toybox', title, all); }, close, open: () => open };
  // The tablet's Back button closes what is open first.
  window.__back = () => {
    if (document.getElementById('parent-cover')) return false;
    if (window.OPENING && window.OPENING.replay()) { window.OPENING.end(); return true; }
    return close();
  };
})();
