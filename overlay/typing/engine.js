/* Typing Academy rules: lessons, scoring, prices, saves. No screen code here. */
(function (root) {
  const KEY = 'kid.typing.v1', ROUND = 8;
  const L = (id, name, keys, words) => ({ id, name, keys, words: words.split('|') });
  // Every word uses only letters taught by then.
  const N = (...a) => ({ ...L(...a), pad: true });
  const LESSONS = [
    L('fj', 'F and J', 'fj', 'f|j|ff|jj|fj|jf|fff|jjj|f j|j f'),
    L('dk', 'D and K', 'dk', 'dd|kk|dk|fd|jk|dfd|kjk|fk|dj|kd'),
    L('sl', 'S and L', 'sl', 'ss|ll|sl|ls|sds|klk|fsd|jlk|sk|lf'),
    L('a', 'A and ;', 'a;', 'dad|sad|ask|lad|all|fall|salad|flask|add|as;'),
    L('gh', 'G and H', 'gh', 'has|had|gas|half|glass|flash|dash|glad|hall|shall'),
    L('ei', 'E and I', 'ei', 'fish|like|side|idea|leaf|desk|hide|seal|lake|kid'),
    L('ru', 'R and U', 'ru', 'fur|rug|rush|sure|girl|hair|rules|drag|ride|huge'),
    L('ty', 'T and Y', 'ty', 'tree|kitty|yes|fluffy|try|fruit|star|silly|jelly|little'),
    L('ow', 'O and W', 'ow', 'owl|wow|slow|two|yellow|flower|world|toast|would|show'),
    L('nm', 'N and M', 'nm', 'moon|name|mom|sun|swim|monkey|donut|muffin|summer|rainy'),
    L('cvb', 'C, V and B', 'cvb', 'cat|van|bubble|cookie|beaver|cave|cuddle|velvet|bunny|crab'),
    L('pqxz', 'P, Q, X and Z', 'pqxz', 'pup|zip|box|quiz|puzzle|queen|fox|zebra|purple|squishy'),
    L('caps', 'Capital letters', '', 'Sun|Moon|Friday|June|Floofers|Chammy|Ammerland|Sunday|Kitty|Paris'),
    L('say', 'Sentences', '.,!?', 'I like my cat.|The sun is warm.|Can you see it?|We did it!|Red, blue, and green.|My pup can jump.|A fish swims fast.|What a fun day!|The owl is up late.|I can type this.'),
    // Number pad. 5 is home; it has the bump.
    N('n456', 'Number pad: 4 5 6', '456', '4|5|6|44|55|66|45|56|465|654|546'),
    N('n789', 'Number pad: up to 7 8 9', '789', '7|8|9|47|58|69|74|85|96|789|958'),
    N('n123', 'Number pad: down to 1 2 3', '123', '1|2|3|41|52|63|14|25|36|123|352'),
    N('n0', 'Number pad: 0 and the dot', '0.', '0|10|20|305|2.50|0.75|1.99|4.05|100|6.80|.5'),
  ];
  const lesson = (id) => LESSONS.find((x) => x.id === id) || LESSONS[0];

  const plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const num = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
  const fresh = () => ({ v: 2, rounds: 0, stars: 0, keys: {}, row: {}, touch: {}, best: {}, wpm: {} });
  function clean(s) {
    if (!plain(s)) return fresh();
    const oldProgress = !plain(s.passed) && !plain(s.qualifying);
    const out = { ...s, ...fresh(), rounds: num(s.rounds), stars: num(s.stars) };
    for (const part of ['keys', 'row', 'touch', 'best', 'wpm', 'passed']) if (plain(s[part])) out[part] = { ...s[part] };
    if (plain(s.qualifying)) out.qualifying = Object.fromEntries(Object.entries(s.qualifying)
      .filter(([, days]) => Array.isArray(days)).map(([tag, days]) => [tag, [...new Set(days.filter((day) => typeof day === 'string'))].slice(-2)]));
    if (oldProgress) { out.passed = {}; for (const [tag, best] of Object.entries(out.best)) if (num(best) >= 90) out.passed[tag] = true; }
    return out;
  }
  function load(storage) { try { return clean(JSON.parse(storage.getItem(KEY))); } catch (e) { return fresh(); } }
  function save(storage, s) { try { storage.setItem(KEY, JSON.stringify(s)); return true; } catch (e) { return false; } }

  // mode: 'keys' (a real keyboard), 'row' (numbers from its top row) or 'touch' (tapping the screen). Kept apart.
  const weakness = (s, mode, c) => { const k = s[mode][c.toLowerCase()]; return k && k.tries ? 1 - k.hits / k.tries : 0; };
  // A round: mostly this lesson, some of her trickiest letters, a little review. Never the same line twice running.
  function round(id, s, mode, random = Math.random) {
    const at = LESSONS.findIndex((x) => x.id === lesson(id).id), now = LESSONS[at];
    const before = LESSONS.slice(0, at).filter((x) => !x.pad === !now.pad).flatMap((x) => x.words).filter(() => now.id !== 'say' && now.id !== 'caps');
    const tricky = before.filter((w) => [...w].some((c) => weakness(s, mode, c) > 0.15));
    const out = [];
    const take = (pool, n) => {
      const left = pool.filter((w) => !out.includes(w));
      while (n-- > 0 && left.length) out.push(left.splice(Math.floor(random() * left.length), 1)[0]);
    };
    take(now.words, 5); take(tricky, 2); take(before, ROUND - 1 - out.length); take(now.words, ROUND - out.length);
    return out;
  }
  // First try counts. `seen` is true once she has already missed this spot.
  function mark(s, mode, want, ok, seen) {
    if (seen) return;
    const c = want.toLowerCase(), k = s[mode][c] || { tries: 0, hits: 0 };
    s[mode][c] = { tries: k.tries + 1, hits: k.hits + (ok ? 1 : 0) };
  }
  const accuracy = (hits, tries) => (tries ? Math.round((100 * hits) / tries) : 0);
  // Words a minute: five characters make a word.
  const speed = (chars, ms) => (ms > 1000 ? Math.round(chars / 5 / (ms / 60000)) : 0);
  const day = (now) => `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
  // Old saves used 90% as their finish line. Respect that work, while new lessons use the two-day rule.
  const passed = (s, id, mode) => !!s.passed?.[`${mode}.${id}`] || (!plain(s.passed) && !plain(s.qualifying) && num(s.best?.[`${mode}.${id}`]) >= 90);
  function finish(s, id, mode, { hits, tries, chars, ms }, now = new Date()) {
    const acc = accuracy(hits, tries), wpm = speed(chars, ms), tag = `${mode}.${id}`;
    s.rounds++;
    s.passed = s.passed || {}; s.qualifying = s.qualifying || {};
    // A star, which the wallet pays for, takes a real go: at least half right.
    if (acc >= 50) s.stars++;
    const better = acc > num(s.best[tag]);
    if (better) s.best[tag] = acc;
    if (wpm > num(s.wpm[tag])) s.wpm[tag] = wpm;
    if (acc >= 95) {
      const days = Array.isArray(s.qualifying[tag]) ? s.qualifying[tag] : [];
      if (!days.includes(day(now))) days.push(day(now));
      s.qualifying[tag] = days.slice(-2);
      if (s.qualifying[tag].length >= 2) s.passed[tag] = true;
    }
    return { acc, wpm, better, ready: passed(s, id, mode) };
  }
  // The first lesson that has not been passed in this way of typing.
  const next = (s, mode) => (LESSONS.find((x) => !passed(s, x.id, mode)) || LESSONS[LESSONS.length - 1]).id;

  // Standard touch typing. Capitals use their letter's finger.
  function finger(char) {
    const c = String(char || '').toLowerCase();
    if (c === ' ') return 'thumb';
    if ('qaz1'.includes(c)) return 'left pinky';
    if ('wsx2'.includes(c)) return 'left ring';
    if ('edc3'.includes(c)) return 'left middle';
    if ('rtfgvb45'.includes(c)) return 'left pointer';
    if ('yuhjnm67'.includes(c)) return 'right pointer';
    if ('ik,8'.includes(c)) return 'right middle';
    if ('ol.9'.includes(c)) return 'right ring';
    if ("p;/'[]-=0?!".includes(c)) return 'right pinky';
    return null;
  }

  // ---------- the grocery store ----------
  const FOOD = [['🍎', 'apple'], ['🍌', 'bananas'], ['🥛', 'milk'], ['🍞', 'bread'], ['🧀', 'cheese'], ['🥕', 'carrots'], ['🍓', 'strawberries'], ['🥚', 'eggs'], ['🍪', 'cookies'], ['🍉', 'watermelon'], ['🥨', 'pretzel'], ['🍇', 'grapes'], ['🧁', 'cupcake'], ['🥒', 'cucumber'], ['🍕', 'pizza'], ['🥫', 'soup']];
  const LANES = { ones: 'One number', dollars: 'Two numbers', cents: 'Dollars and cents' };
  function cart(lane, random = Math.random, n = ROUND) {
    const food = [...FOOD];
    return Array.from({ length: n }, () => {
      const [pic, name] = food.splice(Math.floor(random() * food.length), 1)[0];
      const price = lane === 'cents' ? ((50 + Math.floor(random() * 850)) / 100).toFixed(2)
        : String(lane === 'dollars' ? 10 + Math.floor(random() * 90) : 1 + Math.floor(random() * 9));
      return { pic, name, price };
    });
  }
  // Compared as written, so no rounding. A price under a dollar may skip its first zero.
  const rings = (typed, price) => typed === price || (price.startsWith('0.') && typed === price.slice(1));
  // Money is added in whole cents.
  const total = (items) => (items.reduce((n, i) => n + Math.round(Number(i.price) * 100), 0) / 100).toFixed(2);

  // What a key press means. Number pads are read by where the key is, so Num Lock doesn't matter.
  function meaning(e) {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return null;
    const pad = /^Numpad(\d|Decimal|Enter)$/.exec(e.code || '');
    if (pad) return pad[1] === 'Decimal' ? '.' : pad[1] === 'Enter' ? 'Enter' : pad[1];
    if (e.key === 'Enter' || e.key === 'Backspace') return e.key;
    return typeof e.key === 'string' && e.key.length === 1 ? e.key : null;
  }

  const api = { KEY, ROUND, LESSONS, LANES, FOOD, lesson, fresh, load, save, round, mark, accuracy, speed, finish, next, finger, passed, cart, rings, total, meaning };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.Typing = api;
})(this);
