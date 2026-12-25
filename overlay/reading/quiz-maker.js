// Makes a quiz from a book's own words, by plain rules, on this tablet. Every answer can be pointed to in the book:
// a question is only asked when the sentence that proves it is really there, and the wrong answers are not.
(function (root) {
  const words = (s) => s.split(/\s+/).filter(Boolean);
  const set = (s) => new Set(words(s));
  const NUMBERS = words('two three four five six seven eight nine ten eleven twelve twenty thirty forty fifty hundred');
  const COLORS = words('red blue green yellow orange purple pink brown black white gray silver gold golden');
  const DET = set('a an the his her their my your our its this some every each another two three four five six');
  const PLACE = set('in on at to of for with from by into onto over under near beside behind through across around inside outside between after before until during above below against along past without beneath beyond toward towards up down off');
  const JOIN = set('and or but so because when while if as than then that who which where');
  const BE = set('is are was were am be been has have had can could will would should may might must did does do');
  const PRON = set('it they them he she him we us i you this that these those there here his her its their hers theirs one ones other others someone something everyone everything nobody nothing');
  const PAST = set('said went ran saw gave took found made came got put held told felt knew thought began fell grew kept left lost met read rode sat sang slept spoke stood swam threw won wrote built bought brought caught chose drew drove flew hid ate drank hung shook woke wore led sent spent let hit cut set shut stuck swung swept bent broke froze heard paid sold taught understood meant needed wanted looked seemed knelt tore blew rang sank dug fed fought laid lay lent lit rose sewed shone spun split spread stole wound');
  const SAID = 'said|asked|called|whispered|shouted|cried|yelled|replied|answered|laughed|explained|told|says|asks|announced|added|sighed|giggled|muttered|sang';
  // Everyday describing words that can stand between "the" and a thing.
  const DESCRIBES = new Set('own whole very top bottom big small little tall short long wide old new young good great kind soft hard warm cold cool hot dark light bright deep high low fast slow quick quiet loud first last next best round flat thin thick full plain fresh clean sweet nice fine red blue green brown black white pink gray gold silver wooden paper giant secret magic strange huge'.split(' '));
  const NOT_NOUN = set('very more most own same other such little big good bad new old first second third last next few many much lot few kind kinds sort sorts bit way thing things time moment left right little small tiny large great long short top bottom middle end back front side rest half set pair group number part nearby out tight loose belong take change changes copy look help need use try turn meant again later away together alone too also almost always never awake asleep fast slow slowly soon early late cold hot warm cool wet dry high low far near deep loud quiet busy happy sad glad ready full empty open close closed safe scared afraid tired hungry sleepy nervous ahead aloud apart maybe perhaps enough else instead even still yet ever once twice everywhere anywhere somewhere home today tonight tomorrow yesterday pretty kind nice real true wrong easy hard soft bright dark heavy strong brave funny silly ' + NUMBERS.join(' ') + ' ' + COLORS.join(' '));
  const NOT_NAME = set('i the a an and but or so then when while if as at in on it he she they we you his her their my your our its this that these those there here what who where why how which one two three four five six seven eight nine ten after before soon now later today tonight tomorrow yesterday once every each some many most not no yes oh wow hey hi hello thanks thank please mr mrs ms dr monday tuesday wednesday thursday friday saturday sunday january february march april may june july august september october november december christmas english american up down out all let do does did is are was were can could will would maybe finally suddenly inside outside with from for to by near under over because chapter page');

  const lower = (w) => w.toLowerCase().replace(/’/g, "'");
  const bare = (t) => t.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, '');
  const flat = (s) => lower(s).replace(/[^a-z0-9]+/g, ' ').trim();
  const stem = (w) => lower(w).replace(/(ies|es|s|ing|ed|er|y)$/, '');
  const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; };
  function dice(seed) {
    let a = seed >>> 0;
    const next = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const mix = (list) => { const l = [...list]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
    return { next, mix };
  }

  // ---------- reading the book ----------
  // hers: a child's own page often has no full stop, so each page without one counts as one sentence.
  function sentencesIn(text, hers) {
    const out = [], seen = new Set();
    for (const block of String(text).split(/\n\s*\n|\r\n\s*\r\n/)) {
      const line = block.replace(/\s+/g, ' ').trim().replace(/\b(Mr|Mrs|Ms|Dr|St)\. /g, '$1.\ue000');
      const parts = line.match(/.+?(?:[.!?…]+["”’)]*(?=\s+["“‘(]?[A-Z0-9])|$)/g) || [];
      for (const raw of parts) {
        const s = raw.replace(/\ue000/g, ' ').trim();
        if (!clean(s, hers)) { out.push(null); continue; } // a gap: what is either side does not follow on
        const key = flat(s);
        if (seen.has(key)) { const at = out.findIndex((o) => o && flat(o) === key); if (at >= 0) out[at] = null; out.push(null); continue; }
        seen.add(key);
        out.push(s);
      }
    }
    return out;
  }
  // Half-read photos, headings and torn sentences are left out rather than guessed at.
  function clean(s, hers) {
    const all = words(s), letters = s.replace(/[^A-Za-z]/g, '').length;
    if (all.length < 3 || all.length > 40 || letters / s.length < 0.68) return false;
    if (!hers && (!/^["“‘]?[A-Z0-9]/.test(s) || !/[.!?…]["”’)]*$/.test(s))) return false;
    if (/[^\x20-\x7e“”‘’…–—éèñüöáíóú]/.test(s) || /[{}[\]<>|\\~^_=*#@]|\.\w+\.|www|http/i.test(s)) return false;
    if ((s.match(/“/g) || []).length !== (s.match(/”/g) || []).length || (s.match(/"/g) || []).length % 2) return false;
    if ((s.match(/\(/g) || []).length !== (s.match(/\)/g) || []).length) return false;
    return !all.some((w) => { const b = bare(w); return (b.length > 3 && /^[A-Z]+$/.test(b)) || /[a-z][A-Z]/.test(b) || /\d[A-Za-z]|[A-Za-z]\d/.test(b) || (b.length > 2 && /^[A-Za-z]+$/.test(b) && !/[aeiouyAEIOUY]/.test(b) && !/^(Mr|Mrs|Dr|hmm|shh|psst|brr)$/i.test(b)); });
  }
  const quoted = (s) => /["“”]/.test(s);
  const dress = (s) => s.replace(/[.!?…]*$/, (m) => m); // shown just as the book has it
  const show = (s) => (quoted(s) ? s : `“${dress(s)}”`);

  function study(text, hers) {
    const lines = sentencesIn(text, hers), real = lines.filter(Boolean), whole = ' ' + flat(text) + ' ';
    // Names: a capital in the middle of a sentence, and doing something somewhere.
    const caps = new Map(), acts = new Map(), nouns = new Map(), verbs = new Map(), starts = new Map(), things = [], talkers = new Set();
    const didIt = (w) => PAST.has(lower(w)) || (/[a-z]{2}ed$/.test(w) && !/(eed|red)$/.test(w));
    const add = (map, key) => map.set(key, (map.get(key) || 0) + 1);
    for (const s of real) {
      const all = words(s);
      all.forEach((t, i) => {
        const w = bare(t).replace(/['’]s$/, '');
        const opens = i === 0 || /[.!?:]["”’)]*$/.test(all[i - 1]) || /^["“‘(]/.test(t);
        if (!/^[A-Z][a-z]+$/.test(w) || NOT_NAME.has(lower(w))) return;
        if (!opens) add(caps, w);
        else if (didIt(bare(all[i + 1] || ''))) add(starts, w);
      });
    }
    // A name that only ever opens sentences: it does things more than once, and is never written small.
    for (const [w, n] of starts) if (!caps.has(w) && n > 1 && !new RegExp(`\\b${lower(w)}\\b`).test(text)) caps.set(w, n);
    // "Moonleaf Dance" is a thing, not a person.
    const lone = (all, i) => !/^[A-Z][a-z]/.test(bare(all[i + 1] || '')) || /[.,!?;:]["”’]*$/.test(all[i]);
    for (const s of real) {
      const all = words(s);
      all.forEach((t, i) => {
        const w = bare(t), nextWord = bare(all[i + 1] || ''), stop = /[.,!?;:…]["”’)]*$/.test(t);
        if (/^[A-Z][a-z]+$/.test(w) && caps.has(w) && lone(all, i) && !(i && /^[A-Z][a-z]+$/.test(all[i - 1]) && !NOT_NAME.has(lower(all[i - 1]))) && !stop && didIt(nextWord)) add(acts, w);
        if (!/^[a-z]+$/.test(w) || w.length < 3) return;
        let d = -1;
        for (let k = i - 1; k >= Math.max(0, i - 3); k--) {
          const b = lower(bare(all[k]));
          if (/[.,!?;:]["”’)]*$/.test(all[k])) break;
          if (DET.has(b)) { d = k; break; }
          if (PLACE.has(b) || JOIN.has(b) || BE.has(b) || PRON.has(b) || didIt(b)) break;
        }
        const n = lower(nextWord);
        if (d >= 0 && !NOT_NOUN.has(w) && !JOIN.has(w) && !PLACE.has(w) && !BE.has(w) && !PRON.has(w) && !/(ly|ing|ed|est)$/.test(w) && !PAST.has(w)
          && (stop || PLACE.has(n) || BE.has(n) || (didIt(nextWord) && /^[a-z]/.test(nextWord)))) things.push([w, all.slice(d + 1, i).map(bare)]);
        if (/[a-z]{2}ed$/.test(w) && !/(eed|red)$/.test(w) && i > 0 && !stop) {
          const before = bare(all[i - 1]);
          if ((/^[A-Z][a-z]+$/.test(before) && caps.has(before)) || /^(he|she|they|we|it|i)$/i.test(before)) add(verbs, w);
        }
      });
    }
    // "Help a chameleon communicate": the thing is the chameleon, so the word after it is not counted.
    const describes = (b) => NOT_NOUN.has(lower(b)) || /^\d+$/.test(b) || /[a-z]{2}(y|ed|en|ing|ful|ous|less|ish|al)$/.test(b) || DESCRIBES.has(lower(b));
    const sure = new Set(things.filter(([, between]) => !between.length).map(([w]) => w));
    for (const [w, between] of things) if (!between.some((b) => sure.has(b)) && (sure.has(w) || between.every(describes))) add(nouns, w);
    // "The beetle" can be one of the cast too, once it has said something.
    const talk = new RegExp(`(?:${SAID}) the ([a-z]+)\\b|\\b(?:[Tt]he|[Aa]n?) ([a-z]+) (?:${SAID})\\b`, 'g');
    for (const s of real) if (quoted(s)) for (const m of s.replace(/["“][^"“”]*["”]/g, '""').matchAll(talk)) if (nouns.has(m[1] || m[2])) talkers.add('the ' + (m[1] || m[2]));
    return { lines, real, whole, names: [...acts.keys(), ...talkers], caps, nouns, verbs };
  }

  // ---------- swapping one word for another of the same kind ----------
  const plural = (w) => /^(children|people|men|women|mice|feet|teeth|geese)$/.test(w) || /[^s]s$/.test(w) && !/(us|is)$/.test(w);
  const vowel = (w) => /^[aeiou]/i.test(w);
  // Every word in this sentence that could be taken out, with others of its kind to stand in for it.
  function gaps(book, s) {
    const all = words(s), inside = new Set(all.map((t) => stem(bare(t)))), found = [];
    all.forEach((t, i) => {
      const w = bare(t), l = lower(w), before = lower(bare(all[i - 1] || ''));
      let kind = '', others = [];
      if (i === 0 || !w || all.filter((x) => lower(bare(x)) === l).length > 1) return;
      if (/^\d{1,4}$/.test(w)) {
        const n = Number(w);
        kind = 'number'; others = [...new Set([n + 1, n + 2, n + 10, n > 3 ? n - 1 : n + 3, n * 2])].filter((x) => x > 1).map(String);
      } else if (NUMBERS.includes(w)) { kind = 'number'; others = NUMBERS.filter((x) => Math.abs(NUMBERS.indexOf(x) - NUMBERS.indexOf(w)) < 5); }
      else if (COLORS.includes(w) && !/^(gold|golden|silver)$/.test(w)) { kind = 'color'; others = COLORS.slice(0, 11); }
      else if (book.nouns.has(w) && !/-/.test(t)) {
        // Only where this very use is a thing, not a word that describes the next one.
        const n = lower(bare(all[i + 1] || '')), stop = /[.,!?;:…]["”’)]*$/.test(t);
        if (!(stop || PLACE.has(n) || BE.has(n) || JOIN.has(n))) return;
        kind = 'thing'; others = [...book.nouns.keys()].filter((x) => plural(x) === plural(w));
      } else if (book.verbs.has(w) && lower(bare(all[i + 1] || '')) !== 'to') { kind = 'did'; others = [...book.verbs.keys()]; }
      if (!kind) return;
      if (before === 'a' || before === 'an') others = others.filter((x) => vowel(x) === vowel(w));
      others = others.filter((x) => x !== w && !inside.has(stem(x)) && stem(x) !== stem(w) && (kind !== 'thing' || !(x.includes(w) || w.includes(x))));
      // A stand-in must not turn this into something else the book really says.
      others = others.filter((x) => { const near = [bare(all[i - 1] || ''), x, bare(all[i + 1] || '')].join(' '); return !book.whole.includes(' ' + flat(near) + ' '); });
      if (others.length >= 2) found.push({ i, word: w, kind, others });
    });
    return found;
  }
  const swap = (s, gap, w) => { const all = words(s); all[gap.i] = all[gap.i].replace(gap.word, w); return all.join(' '); };

  // ---------- the questions ----------
  const ask = (dice, kind, q, right, wrong, evidence) => {
    const choices = dice.mix([right, ...wrong]);
    return { q, choices, answer: choices.indexOf(right), evidence, kind };
  };
  const plain = (s, low, high) => { const n = words(s).length; return n >= low && n <= high && !quoted(s) && !/[:;(]/.test(s); };
  const vague = (s) => /^(It|They|He|She|This|That|These|Those|Then|But|And|So|Because|There)\b/.test(s);

  const MAKERS = {
    missing(book, d, used) {
      for (const s of d.mix(book.real)) {
        if (used.has(s) || !plain(s, 4, 20)) continue;
        const gap = d.mix(gaps(book, s)).sort((a, b) => (a.kind === 'did') - (b.kind === 'did'))[0];
        if (!gap) continue;
        used.add(s);
        return ask(d, 'missing', `Which word is missing? “${swap(s, gap, '_____')}”`, gap.word, d.mix(gap.others).slice(0, 2), s);
      }
    },
    who(book, d, used) {
      const cast = book.names;
      if (cast.length < 2) return;
      for (const s of d.mix(book.real)) {
        if (used.has(s)) continue;
        // Mica spotted three real leaves beside the stream.
        const all = words(s), name = bare(all[0]);
        if (quoted(s) || !cast.includes(name) || /[^a-z]/i.test(all[0]) || all.length < 5 || all.length > 16) continue;
        const verb = all[1];
        if (!/^[a-z]+$/.test(verb) || !(PAST.has(verb) || (/ed$/.test(verb) && !/(eed|red)$/.test(verb)))) continue;
        const rest = all.slice(1).join(' ').replace(/[.!…]+$/, '');
        if (/[?,]/.test(rest) || words(rest).some((w) => PRON.has(lower(bare(w)))) || cast.some((n) => new RegExp(`\\b${n}\\b`).test(rest))) continue;
        // Nobody else may have done the same thing in this book.
        const start = flat(words(rest).slice(0, 3).join(' '));
        if (book.whole.split(' ' + start + ' ').length !== 2) continue;
        used.add(s);
        return ask(d, 'who', `Who ${rest}?`, name, d.mix(cast.filter((n) => n !== name)).slice(0, 2), s);
      }
    },
    said(book, d, used) {
      if (book.names.length < 2) return;
      for (const s of d.mix(book.real)) {
        if (used.has(s)) continue;
        const m = new RegExp(`^["“]([^"“”]+)["”] (?:(?:${SAID}) ((?:[A-Z][a-z]+|(?:[Tt]he|[Aa]n?) [a-z]+))|((?:[A-Z][a-z]+|(?:[Tt]he|[Aa]n?) [a-z]+)) (?:${SAID}))\\b(?! and\\b)`).exec(s) || new RegExp(`^((?:[A-Z][a-z]+|(?:[Tt]he|[Aa]n?) [a-z]+)) (?:${SAID}), ["“]([^"“”]+)["”]$`).exec(s);
        if (!m) continue;
        const front = /^["“]/.test(s), who = (front ? m[2] || m[3] : m[1]).replace(/^(The|the|An?|an?) /, 'the '), line = (front ? m[1] : m[2]).replace(/,$/, '');
        if (!book.names.includes(who) || words(line).length < 3 || words(line).length > 18 || book.names.some((n) => line.includes(n) && n === who)) continue;
        if (book.whole.split(' ' + flat(line) + ' ').length !== 2) continue;
        // Someone spoken to by name in the line is not a sensible guess for who said it.
        const others = book.names.filter((n) => n !== who && !line.includes(n));
        if (!others.length) continue;
        used.add(s);
        return ask(d, 'said', `Who said this? “${line}”`, who, d.mix(others).slice(0, 2), s);
      }
    },
    next(book, d, used) {
      const at = d.mix(book.lines.map((s, i) => i));
      for (const i of at) {
        const s = book.lines[i], after = book.lines[i + 1];
        if (!s || !after || used.has(s) || used.has(after) || /\?/.test(s) || !plain(s, 4, 18) || !plain(after, 4, 14)) continue;
        const others = d.mix(book.lines.filter((o, k) => o && Math.abs(k - i) > 3 && plain(o, 4, 14) && vague(o) === vague(after) && !used.has(o))).slice(0, 2);
        if (others.length < 2) continue;
        used.add(s); used.add(after);
        return ask(d, 'next', `What does the book say right after this? “${s}”`, after, others, `${s} ${after}`);
      }
    },
    first(book, d, used) {
      const fit = book.lines.map((s, i) => [s, i]).filter(([s]) => s && plain(s, 4, 14) && !vague(s) && !used.has(s));
      if (fit.length < 3) return;
      const third = book.lines.length / 3;
      const pick = [0, 1, 2].map((k) => d.mix(fit.filter(([, i]) => i >= k * third && i < (k + 1) * third))[0]);
      if (pick.some((p) => !p) || pick[1][1] - pick[0][1] < 2) return;
      const [a, b, c] = pick.map((p) => p[0]);
      used.add(a); used.add(b); used.add(c);
      return ask(d, 'first', 'Which of these comes first in the book?', a, [b, c], a);
    },
    real(book, d, used) {
      for (const s of d.mix(book.real)) {
        if (used.has(s) || !plain(s, 4, 16) || vague(s)) continue;
        const gap = d.mix(gaps(book, s)).find((g) => g.kind !== 'did');
        if (!gap) continue;
        used.add(s);
        return ask(d, 'real', 'Which sentence is really in this book?', s, d.mix(gap.others).slice(0, 2).map((w) => swap(s, gap, w)), s);
      }
    },
    changed(book, d, used) {
      for (const s of d.mix(book.real)) {
        if (used.has(s) || !plain(s, 4, 16) || vague(s)) continue;
        const gap = d.mix(gaps(book, s)).find((g) => g.kind !== 'did');
        if (!gap) continue;
        const trick = d.next() < 0.6, shown = trick ? swap(s, gap, d.mix(gap.others)[0]) : s;
        used.add(s);
        const choices = ['Yes, it says that', 'No, a word was changed'];
        return { q: `Does the book say this? “${shown}”`, choices, answer: trick ? 1 : 0, evidence: s, kind: 'changed' };
      }
    },
  };
  const PLAN = [['who', 'said', 'missing', 'missing'], ['missing', 'real'], ['next', 'first', 'real'], ['said', 'who', 'real', 'missing'], ['changed', 'missing'], ['first', 'next', 'missing', 'changed']];
  const FEWEST = 3;

  // One quiz of up to six questions. Null means there is not enough clear writing for a fair one.
  function one(book, seed, order) {
    const d = dice(seed), used = new Set(), out = [], count = {};
    for (const wants of PLAN) {
      for (const kind of wants) {
        if (!order && (kind === 'next' || kind === 'first')) continue;
        if ((count[kind] || 0) >= (kind === 'missing' ? 2 : 1)) continue;
        const q = MAKERS[kind](book, d, used);
        if (q && sound(q, book)) { out.push(q); count[kind] = (count[kind] || 0) + 1; break; }
      }
    }
    return out.length >= FEWEST ? out : null;
  }
  // The last look before she sees it.
  function sound(q, book) {
    const seen = new Set(q.choices.map(flat));
    return seen.size === q.choices.length && q.choices.every((c) => flat(c)) && q.answer >= 0 && book.whole.includes(' ' + flat(q.evidence) + ' ');
  }
  // text: the book's words, a blank line between pages. order: false when the reader picks the way, so nothing
  // comes "first" or "next". Three different quizzes where there is enough to ask.
  function make(text, options) {
    const o = options || {}, book = study(text, o.hers), start = hash(flat(text)) + (o.turn || 0) * 7919;
    const versions = [0, 1, 2].map((n) => one(book, start + n * 101, o.order !== false)).filter(Boolean);
    if (!versions.length) return null;
    return { made: true, questions: versions[0], quizVersions: versions };
  }

  // ---------- questions she wrote herself ----------
  const QUESTION = 90, ANSWER = 40, MOST = 8;
  const tidyText = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
  // Kept inside the book as {q, right, wrong: [..]}, so they go wherever the book goes.
  function herQuestion(value) {
    const v = value && typeof value === 'object' ? value : {};
    const q = tidyText(v.q, QUESTION), right = tidyText(v.right, ANSWER), wrong = (Array.isArray(v.wrong) ? v.wrong : []).map((w) => tidyText(w, ANSWER)).filter(Boolean).slice(0, 2);
    if (!q || !right) return { problem: !q ? 'Write your question first.' : 'Write the right answer.' };
    if (!wrong.length) return { problem: 'Write at least one wrong answer.' };
    if (new Set([right, ...wrong].map(lower)).size !== wrong.length + 1) return { problem: 'Two answers are the same. Change one.' };
    return { question: { q, right, wrong } };
  }
  function fromHer(list) {
    const good = (Array.isArray(list) ? list : []).map((v) => herQuestion(v).question).filter(Boolean).slice(0, MOST);
    if (!good.length) return null;
    const d = dice(hash(JSON.stringify(good)) + Math.floor(Math.random() * 1e6));
    return { hers: true, questions: good.map((v) => ask(d, 'hers', v.q, v.right, v.wrong, '')) };
  }

  // ---------- the same book again ----------
  const marks = (text) => [...new Set(sentencesIn(text, true).filter(Boolean).map((s) => hash(flat(s)).toString(36)))].slice(0, 80);
  // Half the same sentences is the same book, whatever its name.
  const sameBook = (a, b) => { const there = new Set(b); return a.length > 0 && a.filter((m) => there.has(m)).length >= Math.min(a.length, b.length) / 2; };

  // ---------- a smarter quiz from the home computer: off, and nothing calls it yet ----------
  // Checks a reply in the web version's shape: { title, questions: [{ q, choices, answer }], quizVersions? }.
  const HOME = { on: false };
  function fromHome(reply) {
    if (!HOME.on || !reply || typeof reply !== 'object') return null;
    const fine = (list) => Array.isArray(list) && list.length > 0 && list.every((q) => q && typeof q.q === 'string' && q.q.trim() && Array.isArray(q.choices) && q.choices.length > 1 && q.choices.every((c) => typeof c === 'string' && c.trim()) && new Set(q.choices.map(flat)).size === q.choices.length && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.choices.length);
    const versions = (Array.isArray(reply.quizVersions) ? reply.quizVersions : [reply.questions]).filter(fine);
    return versions.length ? { made: true, questions: versions[0], quizVersions: versions } : null;
  }

  const api = { make, study, sentencesIn, herQuestion, fromHer, marks, sameBook, fromHome, HOME, QUESTION, ANSWER, MOST };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.QuizMaker = api;
})(this);
