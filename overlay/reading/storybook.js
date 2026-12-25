// A book read with page turns: pictures on the left, words on the right, choices that branch, and read-aloud.
(function (root) {
  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const button = (text, action, className) => {
    const b = el('button', className || 'btn', text);
    b.type = 'button';
    if (action) b.addEventListener('click', action);
    return b;
  };
  const sentences = (text) => (String(text).match(/(?:\b(?:Mr|Mrs|Ms|Dr)\.|[^.!?\n])+[.!?]*["”’')]*\s*|[.!?]+\s*|\n/g) || []).filter(Boolean);
  const calm = () => !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);

  // book: {title, start, pages:{id:{number, text, paint(frame), choices:[{label,to}], next, extra()}}}
  // Returns {close}. Nothing is saved here.
  function open(host, book, onClose) {
    const screen = el('div', 'screen reader');
    const bar = el('header', 'bar');
    const shut = button('✕ Shelf', () => { close(); onClose(); }, 'btn close');
    const title = el('h1', '', book.title);
    const aloud = button('🔊 Read to me', () => setReading(!reading), 'btn aloud');
    bar.append(shut, title, aloud);

    const binding = el('div', 'binding'), spread = el('div', 'book');
    const left = el('article', 'page left'), right = el('article', 'page right');
    const leftFolio = el('div', 'folio'), leftNumber = el('span');
    leftFolio.append(leftNumber);
    const plate = el('div', 'plate'), picture = el('div', 'picture');
    plate.append(picture);
    left.append(leftFolio, plate);
    const rightFolio = el('div', 'folio'), place = el('span'), again = button('Start over', () => go(book.start, -1, true));
    rightFolio.append(place, again);
    const words = el('div', 'words'), ending = el('div', 'the-end'), packet = el('div', 'packet'), choices = el('div', 'choices');
    words.setAttribute('aria-live', 'polite');
    const star = el('i', '', '★');
    packet.append(star, el('span', '', 'Drag me to a choice, or tap one'));
    right.append(rightFolio, words, ending, packet, choices);
    spread.append(left, right);
    const turn = el('div', 'paper-turn');
    turn.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 3; i++) turn.append(el('div', 'leaf'));
    binding.append(spread, turn);

    const nav = el('footer', 'turner');
    const back = button('◀ Back', () => goBack(), 'btn back');
    const where = el('span');
    const next = button('Turn the page ▶', () => goNext(), 'btn gold next');
    nav.append(back, where, next);
    screen.append(bar, binding, nav);
    host.append(screen);

    let current = book.start, trail = [], turning = false, reading = false, speech = 0, drag = null, done = false;

    function hush() { speech++; if (root.speechSynthesis) root.speechSynthesis.cancel(); for (const s of words.querySelectorAll('.saying')) s.classList.remove('saying'); }
    // One sentence at a time, lit as it is read.
    function read() {
      hush();
      if (!reading || !root.speechSynthesis || !root.SpeechSynthesisUtterance) return;
      const turnNo = speech, page = book.pages[current];
      const lines = [...words.querySelectorAll('span')].map((span) => ({ span, text: span.textContent }));
      const offered = (page.choices || []).filter((c) => book.pages[c.to]).map((c) => c.label || 'this way');
      if (offered.length) lines.push({ text: 'You choose. ' + offered.join('. Or, ') + '.' });
      if (done) lines.push({ text: 'The end.' });
      const say = (i) => {
        if (turnNo !== speech || i >= lines.length) return;
        const u = new root.SpeechSynthesisUtterance(lines[i].text);
        u.rate = 0.85;
        u.onstart = () => { if (turnNo === speech && lines[i].span) lines[i].span.classList.add('saying'); };
        u.onend = () => { if (lines[i].span) lines[i].span.classList.remove('saying'); say(i + 1); };
        u.onerror = u.onend;
        root.speechSynthesis.speak(u);
      };
      say(0);
    }
    function setReading(on) {
      reading = on;
      aloud.classList.toggle('on', on);
      aloud.textContent = on ? '🔊 Reading to you' : '🔊 Read to me';
      aloud.setAttribute('aria-pressed', String(on));
      if (on) read(); else hush();
    }

    function render() {
      const page = book.pages[current];
      leftNumber.textContent = 'Page ' + page.number;
      place.textContent = page.heading || 'Page ' + page.number;
      place.className = page.heading ? '' : 'num';
      again.hidden = current === book.start;
      page.paint(picture);
      words.replaceChildren();
      words.scrollTop = 0;
      const p = el('p', trail.length ? '' : 'first');
      for (const s of sentences(page.text)) p.append(s === '\n' ? el('br') : el('span', '', s));
      words.append(p);
      if (page.extra) words.append(page.extra());
      const offered = (page.choices || []).filter((c) => book.pages[c.to]);
      choices.replaceChildren(...offered.map((choice, i) => {
        const b = button('', () => follow(choice.to), 'choice');
        const thumb = el('div', 'picture');
        book.pages[choice.to].paint(thumb);
        b.append(thumb, el('b', '', choice.label || 'Way ' + (i + 1)), el('small', '', 'Go to page ' + book.pages[choice.to].number));
        b.dataset.to = choice.to;
        return b;
      }));
      packet.hidden = offered.length < 2;
      done = !offered.length && !book.pages[page.next];
      ending.hidden = !done;
      ending.replaceChildren('The End');
      if (done) ending.append(el('small', '', book.by || ''));
      back.disabled = !trail.length;
      next.hidden = offered.length > 0;
      next.textContent = done ? '↺ Read it again' : 'Turn the page ▶';
      where.textContent = offered.length ? 'You choose!' : '';
    }

    async function go(to, direction, fromStart) {
      if (turning || !book.pages[to]) return;
      turning = true;
      hush();
      if (fromStart) trail = [];
      current = to;
      const leaves = [...turn.children];
      try {
        if (!calm() && typeof leaves[0].animate === 'function') {
          turn.classList.toggle('back', direction < 0);
          binding.classList.add('turning');
          const flips = leaves.map((leaf, i) => {
            leaf.style.transformOrigin = direction > 0 ? 'left center' : 'right center';
            return leaf.animate([
              { opacity: 1, transform: 'rotateY(0deg) skewY(0deg)' },
              { opacity: 1, transform: `rotateY(${-50 * direction}deg) skewY(${-4 * direction}deg)`, offset: 0.31 },
              { opacity: 0.94, transform: `rotateY(${-106 * direction}deg) skewY(${4 * direction}deg)`, offset: 0.67 },
              { opacity: 0, transform: `rotateY(${-169 * direction}deg) skewY(0deg)` },
            ], { duration: 330, delay: i * 55, easing: 'cubic-bezier(.36,.04,.27,1)' });
          });
          render();
          await Promise.allSettled(flips.map((a) => a.finished));
        } else render();
      } finally {
        binding.classList.remove('turning');
        turning = false;
      }
      read();
    }
    function follow(to) { if (turning) return; trail.push(current); go(to, 1); }
    function goNext() {
      if (turning) return;
      if (done) return go(book.start, -1, true);
      follow(book.pages[current].next);
    }
    function goBack() { if (!turning && trail.length) go(trail.pop(), -1); }

    // The bookmark can be dragged onto a choice.
    const target = (x, y) => document.elementFromPoint && document.elementFromPoint(x, y)?.closest('.choice');
    const clear = () => { for (const c of choices.children) c.classList.remove('drop-ready'); };
    packet.addEventListener('pointerdown', (e) => {
      if (turning || drag) return;
      e.preventDefault();
      packet.setPointerCapture(e.pointerId);
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    packet.addEventListener('pointermove', (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      packet.classList.add('dragging');
      packet.style.transform = `translate(${e.clientX - drag.x}px,${e.clientY - drag.y}px)`;
      clear();
      target(e.clientX, e.clientY)?.classList.add('drop-ready');
    });
    const drop = (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      const hit = e.type === 'pointerup' ? target(e.clientX, e.clientY) : null;
      drag = null;
      packet.classList.remove('dragging');
      packet.style.transform = '';
      clear();
      if (hit) follow(hit.dataset.to);
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) packet.addEventListener(type, drop);

    // A swipe across the paper turns the page.
    let swipe = null;
    binding.addEventListener('pointerdown', (e) => { swipe = e.target.closest('button,.packet') ? null : { x: e.clientX, y: e.clientY }; });
    binding.addEventListener('pointerup', (e) => {
      if (!swipe) return;
      const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
      swipe = null;
      if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      if (dx > 0) goBack(); else if (!next.hidden && !done) goNext();
    });

    function close() { reading = false; hush(); screen.remove(); }
    render();
    return { close };
  }
  root.BookReader = { open, el, button, sentences };
})(this);
