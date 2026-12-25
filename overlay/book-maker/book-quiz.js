// A quiz for a book she wrote: one made from her own words, and one with questions she writes herself.
// Her questions are kept inside the book (book.quiz), so they go wherever the book goes.
(function () {
  const { el, button } = window.BookReader, Maker = window.QuizMaker, Store = window.BookStore;
  const store = window.localStorage;

  // One card at a time.
  let veil = null;
  function shut() { if (veil) veil.remove(); veil = null; }
  function card(heading, ...inside) {
    shut();
    veil = el('div', 'veil');
    const box = el('div', 'card quiz'), title = el('h2', '', heading);
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', heading);
    title.tabIndex = -1;
    box.append(title, ...inside.filter(Boolean));
    veil.append(box);
    document.body.append(veil);
    title.focus({ preventScroll: true });
    return box;
  }
  const two = (...buttons) => { const row = el('div', 'two'); row.append(...buttons.filter(Boolean)); return row; };
  const say = (words) => el('p', '', words);

  // Pages in the order she wrote them. In a choose-your-own book no page is always first or next.
  const textOf = (book) => book.pages.map((p) => String(p.text || '').trim()).filter(Boolean).join('\n\n');
  const branching = (book) => book.pages.some((p) => p.choices || p.next);
  const auto = (book) => Maker.make(textOf(book), { hers: true, order: !branching(book) });
  const hers = (book) => (Array.isArray(book.quiz) ? book.quiz : []);

  function menu(book) {
    const mine = Maker.fromHer(hers(book));
    card(`Quiz: ${book.title || 'my story'}`,
      mine && button('Take my quiz', () => take(book, Maker.fromHer(hers(book)).questions), 'btn gold take'),
      button('Make a quiz', () => {
        const quiz = auto(book);
        if (!quiz) { card('Not quite yet', say('A quiz needs a few more sentences. Write a little more in your book, or write your own questions.'), two(button('OK', () => menu(book), 'btn'), button('Write my own', () => write(book), 'btn gold'))); return; }
        take(book, quiz.quizVersions[Math.floor(Math.random() * quiz.quizVersions.length)]);
      }, 'btn make' + (mine ? '' : ' gold')),
      button(hers(book).length ? 'Change my questions' : 'Write my own questions', () => write(book), 'btn own'),
      button('Not now', shut, 'btn'));
  }

  // ---------- taking one ----------
  function take(book, questions) {
    let at = 0, right = 0;
    function next() {
      if (at >= questions.length) return finish();
      const q = questions[at], after = el('div', 'after');
      after.setAttribute('role', 'status');
      const go = button(at + 1 < questions.length ? 'Next question' : 'All done', () => { at += 1; next(); }, 'btn gold go');
      go.hidden = true;
      const picks = q.choices.map((c, i) => {
        const b = button(c, () => {
          if (!go.hidden) return;
          const ok = i === q.answer;
          if (ok) right += 1; else b.classList.add('miss');
          picks[q.answer].classList.add('right');
          if (ok) after.append(say('Yes!'));
          else if (q.evidence) after.append(el('p', 'proof', `The book says: ${/["“]/.test(q.evidence) ? q.evidence : `“${q.evidence}”`}`));
          else after.append(say(`The answer is: ${q.choices[q.answer]}`));
          for (const p of picks) p.setAttribute('aria-disabled', 'true');
          go.hidden = false;
          go.scrollIntoView({ block: 'nearest' });
        }, 'pick');
        return b;
      });
      card(book.title || 'My story', el('p', 'step', `Question ${at + 1} of ${questions.length}`), el('p', 'ask', q.q), ...picks, after, two(button('Stop', () => menu(book), 'btn'), go));
    }
    function finish() {
      // The same pass mark as every other quiz. All of her own books together pay once a day.
      const passed = right >= Math.max(1, Math.ceil(questions.length * 0.65)), stars = el('div', 'stars');
      for (let i = 0; i < 3; i++) { const s = document.createElement('img'); s.src = '/reading/art/thing-star.webp'; s.alt = ''; if (right / questions.length < [0.01, 0.65, 1][i]) s.className = 'off'; stars.append(s); }
      card(passed ? 'Quiz done!' : 'Good try!', stars, say(`You got ${right} of ${questions.length}.`), two(button('Try again', () => menu(book), 'btn'), button('Done', shut, 'btn gold done')));
      if (passed) window.ownQuizPassed();
    }
    next();
  }

  // ---------- writing her own ----------
  function keep(book, change) {
    const before = [book.quiz, book.quizDraft];
    change();
    if (Store.save(store, book)) return true;
    [book.quiz, book.quizDraft] = before;
    return false;
  }
  const noRoom = (book) => card('It could not be saved', say('Ask a grown-up to help make room.'), button('OK', () => write(book), 'btn gold'));
  function write(book) {
    const list = hers(book);
    const rows = list.map((q, i) => button(`${i + 1}. ${q.q}`, () => form(book, i), 'pick'));
    const waiting = book.quizDraft && Object.values(book.quizDraft).some(Boolean);
    card('My questions', list.length ? null : say('Ask something about your story. Your readers find the answer.'), ...rows,
      list.length < Maker.MOST ? button(waiting ? 'Keep writing my question' : 'Add a question', () => form(book, -1), 'btn gold add') : say('That is a full quiz!'),
      button('Done', () => menu(book), 'btn'));
  }
  function form(book, at) {
    const from = at < 0 ? book.quizDraft || {} : { q: hers(book)[at].q, right: hers(book)[at].right, one: hers(book)[at].wrong[0], two: hers(book)[at].wrong[1] };
    const fields = {}, note = say('');
    note.setAttribute('role', 'status');
    const field = (key, label, max, cls) => {
      const wrap = el('label', cls || '', label), input = document.createElement('input');
      input.maxLength = max; input.value = from[key] || ''; input.autocomplete = 'off'; input.spellcheck = false;
      wrap.append(input); fields[key] = input;
      return wrap;
    };
    const value = () => Object.fromEntries(Object.entries(fields).map(([k, f]) => [k, f.value]));
    // A half-written new question is kept as she types.
    let timer = 0;
    const jot = () => { clearTimeout(timer); timer = 0; if (at < 0) keep(book, () => { book.quizDraft = value(); }); };
    const box = card(at < 0 ? 'A new question' : 'Change my question',
      field('q', 'My question', Maker.QUESTION), field('right', 'The right answer', Maker.ANSWER, 'good'),
      field('one', 'A wrong answer', Maker.ANSWER), field('two', 'Another wrong answer, if you like', Maker.ANSWER), note);
    box.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(jot, 120); });
    const leave = () => { removeEventListener('pagehide', jot); clearTimeout(timer); };
    addEventListener('pagehide', jot);
    const save = button('Keep it', () => {
      const v = value(), made = Maker.herQuestion({ q: v.q, right: v.right, wrong: [v.one, v.two] });
      if (made.problem) { note.textContent = made.problem; return; }
      leave();
      if (!keep(book, () => { const l = [...hers(book)]; if (at < 0) { l.push(made.question); delete book.quizDraft; } else l[at] = made.question; book.quiz = l; })) { noRoom(book); return; }
      write(book);
    }, 'btn gold keep');
    let sure = false;
    const drop = at >= 0 && button('Take it out', () => {
      if (!sure) { sure = true; drop.textContent = 'Tap again to take it out'; drop.classList.add('danger'); return; }
      leave();
      if (!keep(book, () => { book.quiz = hers(book).filter((_, i) => i !== at); })) { noRoom(book); return; }
      write(book);
    }, 'btn');
    box.append(two(button('Back', () => { jot(); leave(); write(book); }, 'btn'), drop, save));
  }

  // The name a grown-up typed on this tablet, or "Me".
  const author = () => { try { return String(localStorage.getItem('kid.name') || '').trim().slice(0, 30) || 'Me'; } catch (e) { return 'Me'; } };
  window.BookQuiz = { open: menu, author, byline: () => `Authored by ${author()}` };
})();
