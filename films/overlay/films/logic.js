// The movie center's rules with no screen in them: who is in what, and questions that can only be true.
(function (root) {
  const EMPTY = { rev: '', films: [], actors: [] };
  // Whatever arrives, the screens get lists they can trust the shape of.
  function open(text) {
    let v; try { v = JSON.parse(text); } catch (e) { return EMPTY; }
    if (!v || !Array.isArray(v.films) || !Array.isArray(v.actors)) return EMPTY;
    const says = (x) => typeof x === 'string';
    const facts = (a) => (Array.isArray(a) ? a : []).filter((f) => f && says(f.text) && says(f.source) && f.source.trim());
    const actors = v.actors.filter((a) => a && says(a.id) && says(a.name)).map((a) => ({ id: a.id, name: a.name, picture: !!a.picture, facts: facts(a.facts) }));
    const known = new Set(actors.map((a) => a.id));
    return { rev: String(v.rev), actors, films: v.films.filter((f) => f && says(f.id) && says(f.title)).map((f) => ({ ...f, about: says(f.about) ? f.about : '', facts: facts(f.facts), unsure: Array.isArray(f.unsure) ? f.unsure : [], cast: (Array.isArray(f.cast) ? f.cast : []).filter((c) => c && known.has(c.actor) && says(c.source) && c.source.trim()) })) };
  }
  const film = (d, id) => d.films.find((f) => f.id === id);
  const actor = (d, id) => d.actors.find((a) => a.id === id);
  // Every approved film someone is in, with who they play.
  const roles = (d, id) => d.films.flatMap((f) => f.cast.filter((c) => c.actor === id).map((c) => ({ film: f, as: c.as, source: c.source })));
  function friends(d, id) {
    const seen = new Map();
    for (const f of d.films) if (f.cast.some((c) => c.actor === id)) for (const other of new Set(f.cast.map((c) => c.actor))) if (other !== id) seen.set(other, [...(seen.get(other) || []), f]);
    return [...seen].map(([a, films]) => ({ actor: actor(d, a), films })).sort((a, b) => b.films.length - a.films.length);
  }
  const isIn = (f, a) => f.cast.some((c) => c.actor === a);
  // Someone with an unchecked credit is not called wrong: it may well be true.
  const surelyNotIn = (f, a) => !isIn(f, a) && !f.unsure.includes(a);
  const mix = (all, rand) => { const a = [...all]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // Every question the checked facts can answer. about: only ones on one film or one person.
  function all(d, about, rand) {
    const out = [], who = (id) => ({ label: actor(d, id).name, actor: id }), what = (f) => ({ label: f.title, film: f.id });
    const add = (kind, on, text, right, wrong, source, extra) => {
      // Two choices that read the same can't both be shown.
      const left = [], said = new Set([right.label.toLowerCase()]);
      for (const w of mix(wrong, rand)) if (!said.has(w.label.toLowerCase()) && left.length < 2) { said.add(w.label.toLowerCase()); left.push(w); }
      if (left.length) out.push({ kind, films: on, text, right, choices: mix([right, ...left], rand), source, ...extra });
    };
    for (const f of d.films) {
      for (const c of f.cast) {
        const same = f.cast.filter((x) => x.as === c.as);
        if (c.as && same.length === 1) add('who', [f.id], `Who plays ${c.as} in ${f.title}?`, who(c.actor), d.actors.filter((a) => surelyNotIn(f, a.id) || isIn(f, a.id)).filter((a) => a.id !== c.actor).map((a) => who(a.id)), c.source, { star: c.actor });
        if (c.as && f.cast.filter((x) => x.actor === c.actor).length === 1 && !f.unsure.includes(c.actor)) add('role', [f.id], `Who does ${actor(d, c.actor).name} play in ${f.title}?`, { label: c.as, credit: f.id }, d.films.flatMap((g) => g.cast.filter((x) => x.as && x.as !== c.as && x.actor !== c.actor).map((x) => ({ label: x.as, credit: g.id }))), c.source, { star: c.actor });
      }
      for (const x of f.facts) if (x.ask) add('fact', [f.id], x.ask.question, { label: x.ask.right }, x.ask.wrong.map((label) => ({ label })), x.source, { fact: x.text });
    }
    for (const a of d.actors) {
      const mine = d.films.filter((f) => isIn(f, a.id));
      for (const f of mine) for (const g of mine) if (f !== g) add('other', [f.id, g.id], `${a.name} is in ${f.title}. Which other film is ${a.name} in?`, what(g), d.films.filter((x) => surelyNotIn(x, a.id)).map(what), g.cast.find((c) => c.actor === a.id).source, { star: a.id });
      mine.forEach((f, i) => mine.slice(i + 1).forEach((g) => {
        if (d.actors.filter((b) => isIn(f, b.id) && isIn(g, b.id)).length === 1) add('both', [f.id, g.id], `Who is in both ${f.title} and ${g.title}?`, who(a.id), d.actors.filter((b) => b.id !== a.id && (surelyNotIn(f, b.id) || surelyNotIn(g, b.id))).map((b) => who(b.id)), f.cast.find((c) => c.actor === a.id).source, { star: a.id });
      }));
      for (const x of a.facts) if (x.ask) add('fact', [], x.ask.question, { label: x.ask.right }, x.ask.wrong.map((label) => ({ label })), x.source, { fact: x.text, star: a.id });
    }
    return about && about.film ? out.filter((q) => q.films.includes(about.film)) : about && about.star ? out.filter((q) => q.star === about.star) : out;
  }
  // A round, with the kinds taking turns so it's never five of the same. An empty list gives an empty round.
  function round(d, about, count, rand = Math.random) {
    const piles = new Map();
    for (const q of mix(all(d, about, rand), rand)) piles.set(q.kind, [...(piles.get(q.kind) || []), q]);
    const out = [], order = mix([...piles.keys()], rand);
    while (out.length < count && order.some((k) => piles.get(k).length)) for (const k of order) { const q = piles.get(k).shift(); if (q && out.length < count) out.push(q); }
    return out;
  }
  // Is every film, person and fact in this question still allowed and still true?
  function stands(d, q) {
    if (!q.films.every((id) => film(d, id)) || (q.star && !actor(d, q.star))) return false;
    if (!q.choices.every((c) => (!c.film || film(d, c.film)) && (!c.actor || actor(d, c.actor)) && (!c.credit || film(d, c.credit)))) return false;
    if (q.kind === 'fact') return [...q.films.map((id) => film(d, id)), ...(q.films.length ? [] : [actor(d, q.star)])].some((x) => x.facts.some((f) => f.text === q.fact && f.source === q.source && f.ask && f.ask.question === q.text && f.ask.right === q.right.label));
    return all(d, null, () => 0).some((x) => x.text === q.text && x.right.label === q.right.label);
  }
  // Minutes of play left today by the grown-up's settings, or null for no limit.
  function minutesLeft(settings, used, now) {
    if (!settings) return null;
    const left = settings.minutes > 0 ? settings.minutes - (used || 0) / 60 : null;
    const hour = now.getHours() + now.getMinutes() / 60, to = settings.to;
    const shut = to == null ? null : (hour < to ? to - hour : to + 24 - hour) * 60;
    const least = Math.min(left ?? Infinity, shut ?? Infinity);
    return least === Infinity ? null : Math.max(0, Math.floor(least));
  }
  const clock = (s) => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };
  const size = (n) => (n >= 1e9 ? (n / 1e9).toFixed(1) + ' GB' : n >= 1e6 ? Math.round(n / 1e6) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB');
  const api = { open, film, actor, roles, friends, all, round, stands, minutesLeft, clock, size };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.FilmLogic = api;
})(this);
