// Movie Night: her films, who is in them, and questions about both. Only what a grown-up approved ever gets this far.
(function () {
  const L = window.FilmLogic, P = window.FilmPlayer, door = window.DeviceFilms, $ = (id) => document.getElementById(id), main = $('main');
  const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; for (const k of kids) if (k != null) e.append(k); return e; };
  const button = (cls, text, run) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = run; return b; };
  const stored = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };

  // ---------- the app's side ----------
  let ticket = 0; const waiting = new Map();
  window.__films = (n, status, body) => { const f = waiting.get(n); waiting.delete(n); if (f) f({ status, body }); };
  const ask = (what) => new Promise((r) => { const n = ++ticket; waiting.set(n, r); door.ask(n, what, '', '', false); });
  const shelf = () => { try { return JSON.parse(door.state()); } catch (e) { return { ready: false, paired: false, shelf: {}, cap: 0, used: 0, free: 0 }; } };
  let data = L.open(door ? door.list() : ''), state = door ? shelf() : { shelf: {} }, near = true;
  const saved = (id) => !!state.shelf[id] && state.shelf[id].stage === 'here';
  const canPlay = (f) => saved(f.id) || (near && f.here);

  // ---------- where she is ----------
  // Every step she took, with how far down the page she was, so Back always lands on the same spot.
  let trail = [{ on: 'lobby', y: 0 }], quiz = null;
  try { const t = JSON.parse(sessionStorage.getItem('films.trail')); if (Array.isArray(t) && t.length && t[0].on === 'lobby') trail = t.filter((s) => ['lobby', 'film', 'star'].includes(s.on)); } catch (e) { /* start in the lobby */ }
  const here = () => trail[trail.length - 1];
  const remember = () => { try { sessionStorage.setItem('films.trail', JSON.stringify(trail)); } catch (e) { /* only this visit's place */ } };
  const mark = () => { here().y = scrollY; const row = main.querySelector('.faces'); here().x = row ? row.scrollLeft : 0; };
  function go(on, id) { mark(); hush(); trail.push({ on, id, y: 0 }); if (trail.length > 60) trail.splice(1, 1); draw(); }
  function back() { hush(); if (here().on === 'quiz') quiz = null; if (trail.length > 1) trail.pop(); else { location.href = '/index.html'; return; } draw(); }
  addEventListener('scroll', () => { clearTimeout(mark.t); mark.t = setTimeout(() => { mark(); remember(); }, 200); }, { passive: true });
  // Leaves out steps to anything that has since been taken away.
  function mend() {
    const top = here(), left = trail.filter((s) => (s.on === 'film' ? L.film(data, s.id) : s.on === 'star' ? L.actor(data, s.id) : s.on === 'quiz' ? quiz : true));
    trail = left.filter((s, i) => !i || s.on !== left[i - 1].on || s.id !== left[i - 1].id);
    return here() === top;
  }
  let hide = 0;
  const say = (text) => { $('say').textContent = text; clearTimeout(hide); hide = setTimeout(() => { $('say').textContent = ''; }, 4500); };

  // ---------- reading aloud ----------
  const hush = () => { if (window.speechSynthesis) speechSynthesis.cancel(); };
  function hear(text) {
    const b = button('hear', '🔊', () => { hush(); if (window.WOW.muted()) { say('Sound is off. Tap the speaker at the top.'); return; } const u = new SpeechSynthesisUtterance(text); u.rate = 0.95; speechSynthesis.speak(u); });
    b.setAttribute('aria-label', 'Read it to me'); return b;
  }

  // ---------- pieces ----------
  const image = (id, onfail) => { const i = el('img'); i.alt = ''; i.decoding = 'async'; i.loading = 'lazy'; i.onerror = () => { i.remove(); if (onfail) onfail(); }; i.src = '/_films/picture/' + id; return i; };
  const poster = (f) => { const p = el('span', 'pic', el('span', 'name', f.title)); if (f.poster) p.append(image(f.id)); return p; };
  const head = (a) => { const h = el('span', 'head', el('i', '', a.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2))); if (a.picture) h.append(image(a.id)); return h; };
  const bar = (part) => { const i = el('i'); i.style.transform = `scaleX(${Math.max(0, Math.min(1, part || 0))})`; return el('span', 'bar', i); };
  const about = (f) => [f.year, f.minutes && f.minutes + ' min', f.rating].filter(Boolean).join(' · ');
  function card(f, line) {
    const b = button('card' + (canPlay(f) ? '' : ' far'), '', () => go('film', f.id)), p = poster(f), was = P.places()[f.id];
    if (saved(f.id)) p.append(el('span', 'tag', '🎟️ With you')); else if (was && was.seen) p.append(el('span', 'tag', '✔ Seen it'));
    b.append(p, el('b', '', f.title), el('small', '', line || about(f))); return b;
  }
  function face(a, line) { const b = button('face', '', () => go('star', a.id)); b.append(head(a), el('div', '', a.name), el('small', '', line)); return b; }
  const fact = (x) => el('div', 'fact', el('div', '', x.text, el('small', '', 'How we know: ' + x.source)), hear(x.text));
  const count = (n) => n + (n === 1 ? ' film' : ' films');

  // ---------- checking out ----------
  const STAGE = { waiting: 'Waiting for the movies at home', coming: 'On its way', checking: 'Checking every bit of it', full: 'The tablet is full', gone: 'Not at home any more', broken: 'It came damaged. Return it and try again.' };
  function rent(f) {
    const why = door.rent(f.id);
    if (why) say(why === 'full' ? 'Your shelf is full. Return a film to make room.' : why === 'big' ? 'That film is too big for the tablet.' : 'That film isn’t here right now.');
    else say('Checked out! It’s yours even with no wifi.');
    state = shelf(); draw(true); follow();
  }
  function giveBack(f) { if (P.playing() === f.id) P.close(); door.giveBack(f.id); state = shelf(); say('Returned. Thank you!'); draw(true); }
  function ticketFor(f, small) {
    const s = state.shelf[f.id], t = el('div', 'ticket'); t.dataset.film = f.id; t.dataset.stage = s.stage;
    t.append(el('b', '', small ? '🎟️ Checked out' : f.title));
    if (s.stage === 'here') t.append(el('small', '', 'Plays anywhere, even with no wifi')); else t.append(bar(s.have / s.size), el('small', 'how', how(s)));
    const row = el('div');
    if (s.stage === 'here' && !small) row.append(button('', '▶ Watch', () => watch(f)));
    row.append(button('soft', s.stage === 'here' ? 'Return it' : 'Never mind', () => giveBack(f)));
    t.append(row); return t;
  }
  const how = (s) => STAGE[s.stage] + (s.stage === 'coming' ? ': ' + Math.floor((s.have / s.size) * 100) + '%' : '');
  let following = 0;
  // Only the bars move while a film arrives; the page is redrawn when a film's step changes.
  function follow() {
    clearTimeout(following);
    if (document.visibilityState === 'hidden' || !Object.values(state.shelf).some((s) => s.stage !== 'here')) return;
    following = setTimeout(() => {
      const before = state; state = shelf();
      const ids = new Set([...Object.keys(before.shelf), ...Object.keys(state.shelf)]); let again = false;
      for (const id of ids) {
        const a = before.shelf[id], b = state.shelf[id];
        if (!a || !b || a.stage !== b.stage) { again = true; if (a && b && b.stage === 'here') { const f = L.film(data, id); if (f) say(f.title + ' is ready!'); } continue; }
        for (const t of main.querySelectorAll(`[data-film="${id}"]`)) { const i = t.querySelector('.bar i'), w = t.querySelector('.how'); if (i) i.style.transform = `scaleX(${b.have / b.size})`; if (w) w.textContent = how(b); }
      }
      if (again) draw(true);
      follow();
    }, 700);
  }

  // ---------- screens ----------
  function watch(f) {
    hush();
    if (!canPlay(f)) { say(f.here ? 'That film is at home. Check it out there and it plays anywhere.' : 'That film isn’t on the shelf at home right now.'); return; }
    P.open({ film: f, saved: () => saved(f.id), cast: f.cast.map((c) => { const a = L.actor(data, c.actor); return { actor: a.id, name: a.name, as: c.as, face: head(a) }; }), star: (id) => { if (here().on !== 'film' || here().id !== f.id) go('film', f.id); go('star', id); }, quiz: L.all(data, { film: f.id }, Math.random).length ? () => startQuiz({ film: f.id }) : null, done: (id, gone) => { state = shelf(); if (!gone) draw(true); } });
  }
  function lobby() {
    if (!data.films.length) {
      const why = !state.ready || !state.paired ? 'A grown-up needs to connect the movies first.' : near ? 'No films yet. A grown-up picks them.' : 'I can’t reach the movies at home right now.';
      return [el('div', 'empty', el('span', '', '🍿'), why)];
    }
    const out = [], places = P.places();
    const on = data.films.filter((f) => places[f.id] && places[f.id].at > 0 && canPlay(f)).sort((a, b) => places[b.id].when - places[a.id].when)[0];
    if (on) { const was = places[on.id], b = button('card', '', () => go('film', on.id)); b.append(poster(on)); b.setAttribute('aria-label', on.title); out.push(el('section', 'on-now', b, el('div', '', el('h2', '', 'Keep watching'), el('div', '', on.title), bar(was.at / was.of), button('big', '▶ From ' + L.clock(was.at), () => watch(on))))); }
    const mine = data.films.filter((f) => state.shelf[f.id]);
    if (mine.length) {
      const shelfBar = bar(state.used / state.cap), room = el('p', '', el('small', '', `Your shelf: ${L.size(state.used)} of ${L.size(state.cap)}`), shelfBar);
      out.push(el('h2', '', 'Checked out to you'), el('div', 'tickets', ...mine.map((f) => ticketFor(f))), room);
    }
    if (L.all(data, null, Math.random).length) { const q = button('quiz-door', '', () => startQuiz(null)); q.append(el('span', '', '❓'), el('div', '', 'Movie Trivia', el('small', '', best()))); out.push(q); }
    const people = data.actors.map((a) => [a, L.roles(data, a.id).length]).sort((a, b) => b[1] - a[1] || a[0].name.localeCompare(b[0].name));
    if (people.length) out.push(el('h2', '', 'Movie stars'), el('div', 'faces', ...people.map(([a, n]) => face(a, 'in ' + count(n)))));
    out.push(el('h2', '', near ? 'Now showing' : 'All your films'));
    if (!near) out.push(el('p', 'note', 'I can’t reach the movies at home, so only checked-out films play.'));
    out.push(el('div', 'wall', ...[...data.films].sort((a, b) => canPlay(b) - canPlay(a) || a.title.replace(/^(The|A|An) /, '').localeCompare(b.title.replace(/^(The|A|An) /, ''))).map((f) => card(f))));
    return out;
  }
  const best = () => { const q = stored('films.quiz.v1', {}); return q.best ? `Your best: ${q.best} in a row` : 'Who played who?'; };
  function filmPage(f) {
    const was = P.places()[f.id] || {}, acts = el('div', 'acts'), side = el('div', '', el('h2', '', f.title), el('small', '', about(f)), acts);
    if (canPlay(f)) acts.append(button('big', was.at > 0 ? '▶ Keep watching' : '▶ Watch', () => watch(f)));
    if (state.shelf[f.id]) side.append(ticketFor(f, true));
    else if (near && f.here) acts.append(button('big soft', '🎟️ Check it out', () => rent(f)));
    if (!canPlay(f)) side.append(el('p', 'note', f.here ? 'This film is at home. Check it out there and it plays anywhere.' : 'This film isn’t on the shelf at home right now.'));
    let used = stored('parent.used', {}); if (used.day !== window.parentLogic.dayKey(new Date())) used = {};
    const left = L.minutesLeft(stored('parent.settings', null), used.seconds, new Date()), rest = was.at > 0 ? (was.of - was.at) / 60 : f.minutes;
    if (left != null && canPlay(f) && (!rest || left <= rest)) side.append(el('p', 'note', `⏰ About ${left} minute${left === 1 ? '' : 's'} left for today. I’ll keep your place.`));
    if (f.about) side.append(el('div', 'fact', el('div', '', f.about), hear(f.about)));
    const out = [el('section', 'one', poster(f), side)];
    if (f.cast.length) out.push(el('h2', '', 'Who’s in it?'), el('div', 'faces all', ...f.cast.map((c) => face(L.actor(data, c.actor), c.as ? 'as ' + c.as : ''))));
    if (f.facts.length) out.push(el('h2', '', 'Did you know?'), ...f.facts.map(fact));
    if (L.all(data, { film: f.id }, Math.random).length) out.push(quizDoor({ film: f.id }, 'Quiz me on this film'));
    return out;
  }
  function quizDoor(on, text) { const q = button('quiz-door', '', () => startQuiz(on)); q.append(el('span', '', '❓'), el('div', '', text)); return q; }
  function starPage(a) {
    const roles = L.roles(data, a.id), side = el('div', '', el('h2', '', a.name), el('p', '', `In ${count(roles.length)} here`), ...a.facts.map(fact));
    const out = [el('section', 'one star', head(a), side), el('h2', '', 'Seen in'), el('div', 'wall', ...roles.map((r) => card(r.film, r.as ? 'as ' + r.as : '')))];
    const pals = L.friends(data, a.id);
    if (pals.length) out.push(el('h2', '', 'In films with'), el('div', 'faces all', ...pals.map((p) => face(p.actor, p.films.length === 1 ? p.films[0].title : count(p.films.length)))));
    if (L.all(data, { star: a.id }, Math.random).length) out.push(quizDoor({ star: a.id }, `Quiz me on ${a.name.split(' ')[0]}`));
    return out;
  }

  // ---------- quiz ----------
  function startQuiz(on) {
    const list = L.round(data, on, 5);
    if (!list.length) { say('No questions right now.'); return; }
    quiz = { on, list, at: 0, marks: [], picked: null, run: 0 }; go('quiz');
  }
  function choice(q, c) {
    const f = c.film && L.film(data, c.film), a = c.actor && L.actor(data, c.actor), b = button('pick', '', () => {
      if (quiz.picked) return;
      quiz.picked = c; const won = c === q.right; quiz.marks.push(won); quiz.run = won ? quiz.run + 1 : 0;
      const was = stored('films.quiz.v1', {}); try { localStorage.setItem('films.quiz.v1', JSON.stringify({ best: Math.max(was.best || 0, quiz.run), right: (was.right || 0) + (won ? 1 : 0), asked: (was.asked || 0) + 1 })); } catch (e) { /* saves.js says so on screen */ }
      hush(); if (won) { const r = b.getBoundingClientRect(); window.WOW.bits(r.x + r.width / 2, r.y + r.height / 2, 26, 150, 90); }
      draw(true);
    });
    if (f) { const p = el('span', 'pic', el('span', 'name', f.title)); if (f.poster) p.append(image(f.id)); b.append(p); } else if (a) b.append(head(a));
    b.append(c.label);
    if (quiz.picked) { b.disabled = true; b.classList.add(c === q.right ? 'yes' : 'no'); }
    return b;
  }
  function quizPage() {
    const q = quiz.list[quiz.at], lights = el('div', 'lights', ...quiz.list.map((_, i) => el('i', i < quiz.marks.length ? (quiz.marks[i] ? 'won' : 'past') : i === quiz.at ? 'now' : '')));
    if (!q) {
      const won = quiz.marks.filter(Boolean).length, on = quiz.on, asked = quiz.marks.length;
      return [el('div', 'ask', lights, el('h2', '', asked ? `You got ${won} of ${asked}!` : 'Those questions went away'), el('p', '', won === asked && asked ? 'Every single one. Movie expert!' : asked ? 'Every quiz mixes in new ones.' : 'There’s more to see in the lobby.'), el('div', 'after', el('div', 'acts', ...(L.all(data, on, Math.random).length ? [button('big', 'Play again', () => { trail.pop(); startQuiz(on); })] : []), button('big soft', 'Done', back))))];
    }
    // The people and films in the question, so it can be answered by looking. The answer itself is never pictured.
    const seen = el('div', 'about'), whoAsked = q.kind === 'role' || q.kind === 'other' || (q.kind === 'fact' && !q.films.length);
    if (whoAsked && q.star) seen.append(head(L.actor(data, q.star)));
    for (const id of q.kind === 'other' ? q.films.slice(0, 1) : q.films) seen.append(poster(L.film(data, id)));
    const out = el('div', 'ask', lights, seen, el('h2', '', q.text), hear(`${q.text} ${q.choices.map((c) => c.label).join('? ')}?`), el('p'), el('div', 'picks', ...q.choices.map((c) => choice(q, c))));
    if (quiz.picked) {
      const won = quiz.picked === q.right, acts = el('div', 'acts', button('big', quiz.at + 1 < quiz.list.length ? 'Next' : 'See how I did', () => { quiz.at++; quiz.picked = null; draw(); if (!quiz.list[quiz.at] && quiz.marks.length > 2 && quiz.marks.every(Boolean)) window.WOW.celebrate('Movie expert!'); }));
      if (q.star) acts.append(button('soft', 'See ' + L.actor(data, q.star).name, () => go('star', q.star)));
      const line = q.fact || (won ? '' : `It’s ${q.right.label}.`);
      out.append(el('div', 'after', el('b', '', won ? 'Yes!' : 'Good guess!'), line && el('div', '', line), el('small', '', 'How we know: ' + q.source), acts));
    }
    return [out];
  }
  // A question whose film was just taken away ends then and there, answered or not.
  function mendQuiz() {
    if (!quiz) return;
    const now = quiz.list[quiz.at], ok = !now || L.stands(data, now);
    const before = quiz.list.slice(0, quiz.at), after = quiz.list.slice(quiz.at + 1).filter((q) => L.stands(data, q));
    if (!ok) { hush(); if (quiz.picked) quiz.marks.pop(); quiz.picked = null; if (here().on === 'quiz') say('That question went away.'); }
    quiz.list = [...before, ...(ok && now ? [now] : []), ...after];
  }

  function draw(stay) {
    const s = here(), y = stay ? scrollY : s.y, faces = main.querySelector('.faces'), x = stay && faces ? faces.scrollLeft : s.x || 0;
    const f = s.on === 'film' && L.film(data, s.id), a = s.on === 'star' && L.actor(data, s.id);
    $('sign').textContent = f ? 'Now showing' : a ? 'Movie star' : s.on === 'quiz' ? 'Movie Trivia' : 'Movie Night';
    main.replaceChildren(...(f ? filmPage(f) : a ? starPage(a) : s.on === 'quiz' && quiz ? quizPage() : lobby()));
    $('home').hidden = trail.length < 2 && !f;
    scrollTo(0, y || 0); const row = main.querySelector('.faces'); if (row) row.scrollLeft = x;
    remember();
  }

  // ---------- keeping up with home ----------
  function changed() {
    data = L.open(door.list()); state = shelf();
    if (P.playing() && !L.film(data, P.playing())) { P.close(true); say('That film was put away.'); }
    mendQuiz(); const same = mend(); draw(same); follow();
  }
  let listening = false;
  async function listen() {
    if (listening || !door) return;
    listening = true;
    let rest = 4000, first = true;
    while (document.visibilityState !== 'hidden') {
      const r = await ask(first ? 'refresh' : 'watch'), was = near;
      near = r.status === 200;
      if (near) { rest = 4000; first = false; if (r.body.includes('"changed"')) changed(); else if (!was) draw(true); } else {
        first = true;
        if (r.status === 401) changed(); else if (was) { state = shelf(); draw(true); }
        await new Promise((go) => setTimeout(go, rest)); rest = Math.min(rest * 2, 30000);
      }
    }
    listening = false;
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { listen(); if (door) { state = shelf(); draw(true); follow(); } } else hush(); });

  $('back').onclick = back;
  const loud = () => { $('mute').textContent = window.WOW.muted() ? '🔇' : '🔊'; $('mute').setAttribute('aria-label', window.WOW.muted() ? 'Turn sounds on' : 'Turn sounds off'); };
  $('mute').onclick = () => { window.WOW.setMuted(!window.WOW.muted()); loud(); hush(); }; loud();
  // The trivia door: straight into a round, with the lobby behind it.
  const trivia = location.hash === '#trivia';
  if (trivia) { history.replaceState(null, '', location.pathname); trail = [{ on: 'lobby', y: 0 }]; }
  mend(); draw(); follow(); listen();
  if (trivia) startQuiz(null);
})();
