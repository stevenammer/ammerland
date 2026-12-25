// The shelf of her own books, and the two-page editor.
(function () {
  const { el, button } = window.BookReader, Store = window.BookStore, pictures = window.BookPictures, words = window.BookWords, Quiz = window.BookQuiz;
  const store = window.localStorage;
  const home = document.getElementById('home'), shelf = document.getElementById('shelf');
  const CLOTH = ['#7a3b4b', '#2f5d62', '#4b4a86', '#8a5a2b', '#3f6b46', '#6b3f6e'];
  const LIMIT = 400; // words on a page, in letters
  const NEARLY_FULL = 3800000;

  const drawing = (id) => Store.getPic(store, id);
  const paintPage = (frame, page, book) => pictures.show(frame, page, book, drawing, window.BookStickers.sticker);

  function card(heading, ...inside) {
    const veil = el('div', 'veil'), box = el('div', 'card');
    box.append(el('h2', '', heading), ...inside);
    veil.append(box);
    veil.addEventListener('click', (e) => { if (e.target === veil) veil.remove(); });
    document.body.append(veil);
    return { box, close: () => veil.remove() };
  }
  function answers(heading, list, note) {
    let c;
    const items = list.map(([label, run, cls]) => button(label, () => { c.close(); if (run) run(); }, cls || 'btn'));
    c = card(heading, ...(note ? [el('p', '', note)] : []), ...items);
    return c;
  }

  // A reward's joke card must not sit on top of a book.
  const hushJoke = () => { try { window.KidRewards?.close(); } catch (e) {} };

  // ---------- reading one of hers ----------
  function read(book, after) {
    const pages = {};
    book.pages.forEach((p, i) => {
      pages[p.id] = {
        number: i + 1, text: p.text, paint: (frame) => paintPage(frame, p, book), next: Store.after(book, p),
        choices: p.choices && p.choices.map((c) => ({ label: c.label, to: c.to })),
      };
    });
    home.hidden = true;
    hushJoke();
    window.BookReader.open(document.body, { title: `${book.title || 'My story'}. ${by()}`, start: book.pages[0].id, pages }, after);
  }

  const by = () => (window.myBy ? window.myBy('Authored') : 'Authored by Me');

  // ---------- the shelf ----------
  function cover(book) {
    const frame = el('div', 'picture');
    const page = book.cover ? { pic: book.cover } : book.pages.find((p) => p.pic || p.backdrop || (p.stickers && p.stickers.length));
    return paintPage(frame, page, book);
  }
  function show() {
    for (const screen of document.querySelectorAll('.screen:not(#home)')) screen.remove();
    home.hidden = false;
    const { books, broken } = Store.list(store);
    shelf.replaceChildren(...books.map((book, i) => {
      const tome = button('', () => openBook(book), 'tome');
      tome.dataset.id = book.id;
      tome.style.setProperty('--cloth', CLOTH[(books.length - i) % CLOTH.length]);
      tome.append(cover(book), el('span', 'name', book.title || 'No name yet'));
      tome.append(el('span', 'by', by()));
      if (!book.done) tome.append(el('span', 'tag', 'still making'));
      return tome;
    }));
    shelf.hidden = !books.length;
    document.getElementById('shelfEmpty').hidden = books.length > 0;
    const notice = document.getElementById('notice');
    const messages = [];
    if (broken.length) messages.push('A saved book could not be opened. It is still kept. Please ask a grown-up.');
    if (Store.used(store) > NEARLY_FULL) messages.push('Your shelf is nearly full. Throwing away a book makes room.');
    notice.textContent = messages.join(' ');
    notice.hidden = !messages.length;
  }
  function openBook(book) {
    answers(book.title || 'No name yet', [
      ['📖 Read it', () => read(book, show), 'btn gold read'],
      ['✏️ Change it', () => edit(book), 'btn change'],
      ...(Quiz ? [['⭐ Quiz', () => Quiz.open(book), 'btn quizzes']] : []),
      ['🗑 Throw it away', () => answers('Throw this book away for good?', [
        ['No, keep it', null, 'btn gold'],
        ['Yes, throw it away', () => { if (Store.remove(store, book)) Store.tidy(store); else answers('That did not work. Ask a grown-up.', [['OK']]); show(); }, 'btn danger'],
      ]), 'btn throw'],
    ], Quiz && Quiz.byline());
  }
  document.getElementById('newBookBtn').addEventListener('click', () => answers('What kind of book?', [
    ['📖 A story, page by page', () => start('story'), 'btn gold story'],
    ['🔀 Choose your own adventure', () => start('choose'), 'btn choose'],
    ['Not now', null, 'btn'],
  ]));
  function start(kind) {
    const book = Store.fresh(kind);
    if (!Store.save(store, book)) return answers('There is no room for a new book. Ask a grown-up.', [['OK', null, 'btn gold']]);
    edit(book);
  }

  // ---------- the editor ----------
  function edit(book) {
    let current = book.pages[0].id;
    home.hidden = true;
    hushJoke();
    const screen = el('div', 'screen editor');
    const page = () => book.pages.find((p) => p.id === current) || book.pages[0];
    const numberOf = (id) => book.pages.findIndex((p) => p.id === id) + 1;

    const bar = el('header', 'bar');
    const status = el('span', 'status');
    status.setAttribute('role', 'status');
    const nameIt = button('', () => naming(), 'btn name-it');
    const shut = button('✕ Shelf', () => { if (commit()) return leave(); answers('This book is not saved yet.', [['Keep it open', null, 'btn gold'], ['Leave anyway', leave, 'btn danger']]); }, 'btn close');
    const tryIt = button('▶ Read it', () => { commit(); screen.hidden = true; read(book, () => { screen.hidden = false; }); }, 'btn try');
    bar.append(shut, nameIt, tryIt);

    const binding = el('div', 'binding'), spread = el('div', 'book');
    const left = el('article', 'page left'), right = el('article', 'page right');
    const leftFolio = el('div', 'folio'), leftNumber = el('span');
    leftFolio.append(leftNumber, status);
    const plate = el('div', 'plate'), picture = el('div', 'picture');
    picture.setAttribute('role', 'button');
    picture.tabIndex = 0;
    picture.addEventListener('click', () => (page().stickers && page().stickers.length ? decorating() : page().pic ? painting() : library()));
    plate.append(picture);
    const art = el('div', 'row art-row');
    art.append(button('🖌️ Paint', () => painting(), 'btn paper paint-it'), button('⭐ Stickers', () => decorating(), 'btn paper stick-it'), button('🖼️ Pictures', () => library(), 'btn paper pick-it'));
    const clear = button('✕ No picture', () => answers('Take the picture off this page?', [['No', null, 'btn gold'], ['Take it off', () => setPicture(null), 'btn danger']]), 'btn paper clear-it');
    art.append(clear);
    left.append(leftFolio, plate, art);

    const text = document.createElement('textarea');
    text.className = 'writing';
    text.maxLength = LIMIT;
    text.placeholder = 'What happens here? Type, or tap Word picker.';
    text.setAttribute('aria-label', 'The words on this page');
    let timer = null;
    text.addEventListener('input', () => { page().text = text.value; status.textContent = '…'; clearTimeout(timer); timer = setTimeout(commit, 500); });
    text.addEventListener('blur', () => commit());
    const helpers = el('div', 'row');
    helpers.append(
      button('💬 Word picker', () => words.pick({ text: page().text, max: LIMIT, books: Store.list(store).books, heading: 'Page ' + numberOf(current), done: (v) => { page().text = v; text.value = v; commit(); } }), 'btn paper picker'),
      button('🔊 Hear it', () => words.say(text.value), 'btn paper hear'),
    );
    const then = el('div', 'then'), ways = el('div', 'ways');
    right.append(text, helpers, el('div', 'folio', 'After this page'), then, ways);
    spread.append(left, right);
    binding.append(spread);

    const strip = el('nav', 'strip');
    const finish = button('🎉 Finish my book', () => finishing(), 'btn gold finish');
    const foot = el('footer', 'foot');
    foot.append(strip, finish);
    screen.append(bar, binding, foot);
    document.body.append(screen);

    // Only a change is written, so looking through an old book leaves it just as it was.
    const snapshot = () => JSON.stringify(Object.assign({}, book, { updated: 0 }));
    let saved = snapshot();
    function commit() {
      clearTimeout(timer);
      if (snapshot() === saved) return true;
      const ok = Store.save(store, book);
      if (ok) saved = snapshot();
      status.textContent = ok ? 'Saved ✓' : 'Not saved!';
      status.classList.toggle('bad', !ok);
      return ok;
    }
    function leave() { clearTimeout(timer); Store.tidy(store); show(); }

    // Which of the three ways on this page has.
    const mode = () => (page().choices ? 'choose' : Store.after(book, page()) ? 'turn' : 'end');
    const blank = (p) => !p.text && !p.pic && !p.backdrop && !(p.stickers && p.stickers.length) && !p.choices;
    function setMode(want) {
      const p = page();
      if (want === mode()) return;
      if (p.choices) {
        const targets = p.choices.map((c) => c.to);
        delete p.choices;
        // Pages made for the choices and never written on go away again.
        for (const id of targets) {
          const t = book.pages.find((q) => q.id === id);
          const wanted = book.pages.some((q) => q !== p && (q.next === id || (q.choices || []).some((c) => c.to === id)));
          if (t && blank(t) && !wanted) Store.removePage(book, id);
        }
      }
      delete p.end; delete p.next;
      if (want === 'choose') Store.branch(book, p.id);
      else if (want === 'end') p.end = true;
      else if (!Store.after(book, p)) Store.addAfter(book, p.id);
      commit();
      draw();
    }

    function pickPage(choice) {
      const grid = el('div', 'grid pages');
      let c;
      grid.append(...book.pages.filter((p) => p.id !== current).map((p) => {
        const b = button('', () => { choice.to = p.id; c.close(); commit(); draw(); }, 'thumb');
        const f = el('div', 'picture');
        paintPage(f, p, book);
        b.append(f, el('span', '', 'Page ' + numberOf(p.id)), el('small', '', p.text.slice(0, 30)));
        return b;
      }), button('＋ A new page', () => { const fresh = Store.page({ end: true }); book.pages.push(fresh); choice.to = fresh.id; c.close(); commit(); draw(); }, 'thumb new-page'));
      c = card('Where does this choice go?', grid);
    }

    function drawWays() {
      const p = page(), now = mode();
      then.replaceChildren(...[['turn', 'Turn the page'], ['choose', 'You choose'], ['end', 'The end']].map(([id, label]) => {
        const b = button(label, () => setMode(id), 'btn paper mode');
        b.dataset.mode = id;
        b.classList.toggle('on', id === now);
        b.setAttribute('aria-pressed', String(id === now));
        return b;
      }));
      ways.replaceChildren();
      if (now !== 'choose') return;
      p.choices.forEach((choice, i) => {
        const row = el('div', 'way');
        const label = button(choice.label || 'Name choice ' + (i + 1), () => words.pick({ text: choice.label, max: 60, books: [book], heading: 'What can the reader choose?', done: (v) => { choice.label = v.slice(0, 60); commit(); draw(); } }), 'btn paper label');
        const target = numberOf(choice.to);
        const go = button(target ? '→ Page ' + target : '→ Pick a page', () => pickPage(choice), 'btn paper goes');
        const open = button('✎', () => { if (target) { current = choice.to; commit(); draw(); } }, 'btn paper open');
        open.setAttribute('aria-label', 'Write page ' + target);
        open.disabled = !target;
        row.append(label, go, open);
        ways.append(row);
      });
      if (p.choices.length < 3) ways.append(button('＋ One more choice', () => {
        const fresh = Store.page({ end: true });
        book.pages.push(fresh);
        p.choices.push({ label: '', to: fresh.id });
        commit(); draw();
      }, 'btn paper more'));
      else ways.append(button('− Take a choice away', () => { p.choices.pop(); commit(); draw(); }, 'btn paper less'));
    }

    function drawStrip() {
      strip.replaceChildren(...book.pages.map((p, i) => {
        const b = button('', () => { if (current === p.id) return; commit(); current = p.id; draw(); }, 'leafbtn');
        const f = el('div', 'picture');
        paintPage(f, p, book);
        b.append(f, el('span', '', (p.choices ? '🔀 ' : '') + (i + 1)));
        b.setAttribute('aria-label', 'Page ' + (i + 1));
        b.classList.toggle('on', p.id === current);
        return b;
      }));
      const more = button('＋ Page', () => { const fresh = Store.addAfter(book, current); current = fresh.id; commit(); draw(); }, 'btn add-page');
      more.disabled = book.pages.length >= 40;
      const less = button('🗑 Page', () => answers('Tear out page ' + numberOf(current) + '?', [['No', null, 'btn gold'], ['Tear it out', () => {
        const i = numberOf(current) - 1;
        Store.removePage(book, current);
        current = book.pages[Math.min(i, book.pages.length - 1)].id;
        commit(); draw();
      }, 'btn danger']]), 'btn drop-page');
      less.disabled = book.pages.length < 2;
      strip.append(more, less);
      strip.querySelector('.on')?.scrollIntoView?.({ inline: 'nearest', block: 'nearest' });
    }

    function draw() {
      const p = page();
      current = p.id;
      nameIt.textContent = book.title || '✎ Name your book';
      leftNumber.textContent = 'Page ' + numberOf(p.id);
      paintPage(picture, p, book);
      picture.setAttribute('aria-label', 'The picture on this page');
      if (picture.classList.contains('empty')) picture.append(el('span', 'hint', 'Tap to add a picture'));
      clear.hidden = !p.pic && !p.backdrop && !(p.stickers && p.stickers.length);
      text.value = p.text;
      drawWays();
      drawStrip();
    }

    const BEFORE = ['pic', 'stickers', 'backdrop'];
    // A change that could not be saved is taken back.
    function change(edit) {
      const p = page(), before = BEFORE.map((k) => [k, p[k]]);
      edit(p);
      const ok = commit();
      if (!ok) for (const [k, v] of before) { if (v === undefined) delete p[k]; else p[k] = v; }
      return ok;
    }
    // A new picture goes under the stickers; "No picture" takes everything off.
    function setPicture(pic) {
      if (change((p) => { p.pic = pic; if (!pic) { delete p.stickers; delete p.backdrop; } })) Store.tidy(store);
      draw();
    }

    function painting() {
      const p = page(), pic = p.pic;
      let start = {};
      if (pic && pic.draw) start = { draw: drawing(pic.draw) };
      else if (pic && pic.lib) start = pic.lib.startsWith('place-') ? { paper: pictures.url(pic.lib) } : { friend: pictures.url(pic.lib) };
      // The colour becomes the paper, and the stickers show on top while she paints under them.
      if (p.stickers && p.stickers.length) { start.over = p.stickers; start.backdrop = book.backdrop; }
      if (p.backdrop) start.backdrop = p.backdrop;
      commit();
      screen.hidden = true;
      window.BookPaint.open({
        start,
        keep(data) {
          const id = Store.savePic(store, data);
          if (!id) return false;
          if (!change((q) => { q.pic = { draw: id }; delete q.backdrop; })) return false;
          Store.tidy(store);
          return true;
        },
        close() { screen.hidden = false; draw(); },
      });
    }

    function decorating() {
      commit();
      screen.hidden = true;
      window.BookStickerBoard.open({
        page: page(), book, change,
        frame: (frame) => paintPage(frame, page(), book),
        close() { screen.hidden = false; draw(); },
      });
    }

    function library() {
      const tabs = el('div', 'tabs'), grid = el('div', 'grid');
      let c;
      function open(kind, label) {
        for (const t of tabs.children) t.classList.toggle('on', t.textContent === label);
        grid.scrollTop = 0;
        grid.replaceChildren(...pictures.list.filter((a) => a.kind === kind).map((a) => {
          const b = button('', () => { c.close(); setPicture({ lib: a.id }); }, 'thumb');
          b.dataset.pic = a.id;
          const f = el('div', 'picture');
          pictures.show(f, { pic: { lib: a.id } });
          f.querySelector('img').loading = 'lazy';
          b.append(f, el('span', '', a.name));
          return b;
        }));
      }
      tabs.append(...[['place', 'Places'], ['who', 'Friends'], ['thing', 'Things']].map(([k, label]) => button(label, () => open(k, label), 'btn paper tab')));
      c = card('Pick a picture', tabs, grid, button('Close', () => c.close(), 'btn'));
      c.box.classList.add('big');
      open('place', 'Places');
    }

    function naming(then) {
      const input = document.createElement('input');
      input.className = 'title-input';
      input.maxLength = 40;
      input.value = book.title;
      input.placeholder = 'My amazing story';
      input.setAttribute('aria-label', 'Book name');
      let c;
      const ok = () => { book.title = input.value.trim(); c.close(); commit(); draw(); if (then && book.title) then(); };
      c = card('Name your book', input,
        button('💬 Use the word picker', () => words.pick({ text: input.value, max: 40, books: [book], heading: 'Name your book', done: (v) => { input.value = v.slice(0, 40); } }), 'btn'),
        button('✓ That’s the name', ok, 'btn gold ok'));
    }

    function finishing() {
      commit();
      if (!book.title) return naming(finishing);
      book.done = true;
      if (!commit()) { book.done = false; return answers('It could not be saved. Ask a grown-up.', [['OK', null, 'btn gold']]); }
      window.bookFinished(book.id);
      window.WOW?.celebrate('Your book!', 'It is on your shelf.');
      answers('You made a book!', [['📖 Read it', () => { leave(); read(book, show); }, 'btn gold read'], ['Back to my shelf', leave, 'btn'], ['Keep working', null, 'btn']]);
    }

    draw();
  }

  addEventListener('pagehide', () => document.activeElement?.blur?.());
  show();
})();
