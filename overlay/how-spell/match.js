/* Turns a child's guess into the words they probably meant. Matches by letters and by
   sound, both with a weighted edit distance. No network, nothing stored. */
(function (root) {
  const words = root.HOW_SPELL_WORDS || (typeof require === 'function' ? require('./words.js') : []);

  // How words that don't follow the rules sound, written the way a child might.
  const SOUNDS = {
    said: 'sed', says: 'sez', was: 'wuz', of: 'uv', one: 'wun', once: 'wunce', two: 'too', are: 'ar', you: 'yoo', your: 'yor',
    because: 'bekuz cuz bekaws', friend: 'frend', friends: 'frendz', laugh: 'laf', laughed: 'laft', laughing: 'lafing', laughter: 'lafter',
    enough: 'enuf', rough: 'ruf', tough: 'tuf', cough: 'kof', through: 'throo', though: 'tho', thought: 'thot', bought: 'bot',
    brought: 'brot', caught: 'cot', taught: 'tot', daughter: 'doter', people: 'peepul', could: 'cood', would: 'wood', should: 'shood',
    what: 'wut', who: 'hoo', where: 'wair', were: 'wur', there: 'thair', their: 'thair', they: 'thay', the: 'thu', to: 'tu',
    come: 'cum', came: 'kaim', some: 'sum', done: 'dun', love: 'luv', have: 'hav', give: 'giv', does: 'duz', gone: 'gon',
    want: 'wont', again: 'agen', any: 'eny', many: 'meny', been: 'bin', busy: 'bizy', pretty: 'pritty', women: 'wimin',
    mother: 'muther', brother: 'bruther', other: 'uther', another: 'anuther', nothing: 'nuthing', money: 'muny', monkey: 'munky',
    school: 'skool', eye: 'i', eyes: 'ize', island: 'iland', sure: 'shoor', sugar: 'shooger', ocean: 'oshen',
    beautiful: 'butiful bootiful', favorite: 'favrit', chocolate: 'choklit', different: 'diffrent', family: 'famly', every: 'evry',
    little: 'littul', apple: 'appul', table: 'taybul', purple: 'purpul', uncle: 'unkul', turtle: 'turtul', circle: 'sircul',
    animal: 'animul', elephant: 'elefant', giraffe: 'juraf', pizza: 'peetsa', tongue: 'tung', young: 'yung', touch: 'tuch',
    heard: 'hurd', learn: 'lurn', early: 'urly', earth: 'urth', work: 'wurk', word: 'wurd', world: 'wurld', girl: 'gurl',
    bird: 'burd', first: 'furst', answer: 'anser', listen: 'lisen', castle: 'kasul', whistle: 'wisul', Wednesday: 'wensday',
    February: 'febuary', surprise: 'suprize', restaurant: 'restront', scissors: 'sizzers', vegetable: 'vegtubul',
    neighbor: 'naber', eight: 'ate', weigh: 'way', height: 'hite', sleigh: 'slay', dinosaur: 'dinasor', spaghetti: 'pasketti sgetti',
    picture: 'pikcher', nature: 'naycher', adventure: 'advencher', creature: 'creecher', vacation: 'vaykayshun', question: 'kweschun',
    library: 'libary', probably: 'probly', especially: 'speshly', special: 'speshul', tomorrow: 'tumorow', together: 'tugether',
    today: 'tuday', this: 'dis', that: 'dat', them: 'dem', with: 'wif', thank: 'fank', right: 'rite', night: 'nite', light: 'lite',
    Christmas: 'krismas', pajamas: 'jamas jammies', umbrella: 'brella', house: 'howse', clothes: 'cloze', knew: 'noo', new: 'noo', phone: 'fone', photo: 'foto', sword: 'sord',
  };

  const VOWEL = /[aeiouAEIOUWQ]/;
  // A rough spelling of how a word sounds. Capitals are long vowels; C=ch, S=sh, T=th.
  function sound(text) {
    let w = text.toLowerCase().replace(/[^a-z]/g, '');
    w = w.replace(/^(kn|gn|pn)/, 'n').replace(/^wr/, 'r').replace(/^wh/, 'w').replace(/mb$/, 'm')
      .replace(/ph/g, 'f').replace(/tch|ch/g, 'C').replace(/sh/g, 'S').replace(/th/g, 'T')
      .replace(/(ti|ci|ssi)(?=o|a)/g, 'S').replace(/igh/g, 'I').replace(/dge/g, 'j').replace(/ck/g, 'k')
      .replace(/qu/g, 'kw').replace(/x/g, 'ks').replace(/c(?=[eiy])/g, 's').replace(/c|q/g, 'k').replace(/z/g, 's')
      // A silent e makes the vowel before it say its name.
      .replace(/(?<![aeiou])([aiou])([bdfgjklmnpstv])e(?=s?$|d$)/, (_, v, c) => v.toUpperCase() + c)
      .replace(/ee|ea|ie(?=.)|ey$/g, 'E').replace(/ai|ay|ei/g, 'A').replace(/oa|oe|ow$/g, 'O')
      .replace(/oo|ue|ew|ui/g, 'U').replace(/oi|oy/g, 'Q').replace(/ou|ow/g, 'W').replace(/au|aw/g, 'o')
      .replace(/tr/g, 'Cr').replace(/dr/g, 'jr').replace(/gh/g, '').replace(/ie$/, 'I').replace(/y$/, (m, at, s) => (/[aeiouAEIOUWQ]/.test(s.slice(0, at)) ? 'E' : 'I'))
      .replace(/^y/, 'Y').replace(/y/g, 'i').replace(/Y/g, 'y')
      .replace(/([^aeiou])e$/, '$1').replace(/([^aeiouAEIOUWQ])\1+/g, '$1');
    return w;
  }

  // Letters young writers often swap: same mouth shape, same sound, or mirror images.
  const NEAR = new Set(['bp', 'dt', 'gk', 'fv', 'sS', 'mn', 'gj', 'CS', 'Cj', 'Ct', 'bd', 'pq', 'fT', 'dT', 'tT', 'bv', 'lr', 'rw', 'lw', 'ks', 'dj']);
  const near = (a, b) => NEAR.has(a + b) || NEAR.has(b + a);
  function sub(a, b) {
    if (a === b) return 0;
    const va = VOWEL.test(a), vb = VOWEL.test(b);
    if (va && vb) return a.toLowerCase() === b.toLowerCase() ? 0.25 : 0.45;
    if ((a === 'y' && vb) || (b === 'y' && va)) return 0.45;
    return near(a, b) ? 0.5 : 1;
  }
  function indel(s, i) {
    const c = s[i];
    if (c === s[i - 1] || c === s[i + 1]) return 0.25;
    if (VOWEL.test(c)) return 0.5;
    // Sounds that hide inside a word: jum(p), goin(g), ca(r).
    if (c === 'h' || c === 'w') return 0.6;
    if ((c === 'n' || c === 'm' || c === 'r' || c === 'l') && VOWEL.test(s[i - 1] || '')) return 0.7;
    return 1;
  }
  function distance(a, b) {
    let two = null, one = [0];
    for (let j = 1; j <= b.length; j++) one[j] = one[j - 1] + indel(b, j - 1);
    for (let i = 1; i <= a.length; i++) {
      const row = [one[0] + indel(a, i - 1)];
      for (let j = 1; j <= b.length; j++) {
        let v = Math.min(one[j - 1] + sub(a[i - 1], b[j - 1]), one[j] + indel(a, i - 1), row[j - 1] + indel(b, j - 1));
        if (two && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, two[j - 2] + 0.5);
        row[j] = v;
      }
      two = one; one = row;
    }
    return one[b.length];
  }

  const bare = (w) => String(w).toLowerCase().replace(/[^a-z]/g, '');
  const entries = words.map((word, rank) => {
    const letters = bare(word);
    const said = (SOUNDS[word] || '').split(' ').filter(Boolean);
    return { word, letters, rank, said, sounds: [sound(letters), ...said.map(sound)] };
  });
  const byLetters = new Map();
  for (const e of entries) if (!byLetters.has(e.letters)) byLetters.set(e.letters, e);

  // Words that sound alike, with a clue for telling them apart.
  const HINTS = {
    there: 'over there', their: 'their dog', "they're": 'they are', to: 'go to bed', too: 'me too', two: 'the number 2',
    your: 'your shoes', "you're": 'you are', its: 'its tail', "it's": 'it is', here: 'right here', hear: 'with your ears',
    where: 'where is it?', wear: 'put on clothes', were: 'we were', "we're": 'we are', no: 'not yes', know: 'I know it',
    new: 'not old', knew: 'I knew it', see: 'with your eyes', sea: 'the ocean', be: 'be nice', bee: 'it buzzes',
    buy: 'pay for it', by: 'by the door', bye: 'see you', for: 'for you', four: 'the number 4', ate: 'I ate lunch',
    eight: 'the number 8', one: 'the number 1', won: 'we won', sun: 'in the sky', son: 'a boy child', write: 'with a pencil',
    right: 'not wrong', would: 'I would', wood: 'from a tree', red: 'the color', read: 'a book', our: 'our house', hour: '60 minutes',
  };

  // Up to `limit` words, best first. An empty answer means "not sure".
  function suggest(input, limit = 4) {
    const typed = bare(input || '').slice(0, 16);
    if (!typed) return [];
    const heard = sound(typed);
    const scored = [];
    for (const e of entries) {
      if (Math.abs(e.letters.length - typed.length) > 4) continue;
      let byLetter = distance(typed, e.letters);
      for (const s of e.said) byLetter = Math.min(byLetter, distance(typed, s) + 0.15);
      let bySound = Infinity;
      for (const s of e.sounds) bySound = Math.min(bySound, distance(heard, s));
      let cost = 0.45 * byLetter + 0.75 * bySound;
      // Children nearly always get the first sound right.
      if (e.sounds.every((s) => s[0] !== heard[0]) && e.letters[0] !== typed[0]) cost += 0.6;
      if (e.said.includes(typed)) cost = Math.min(cost, 0.1);
      if (e.letters === typed) cost = -1;
      scored.push({ e, cost, total: cost + 0.45 * Math.log10(1 + e.rank) / 3.5 });
    }
    scored.sort((a, b) => a.total - b.total || a.e.rank - b.e.rank);
    const room = Math.min(2.1, 0.5 + typed.length * 0.4);
    const best = scored[0];
    if (!best || best.cost > room) return [];
    return scored.filter((s) => s.cost <= room && s.total <= best.total + 1.1).slice(0, limit).map((s) => s.e.word);
  }

  // What the recognizer heard, best guess first. Only words from the list come back out.
  function fromSpeech(candidates, limit = 4) {
    const sure = [], close = [];
    for (const phrase of (Array.isArray(candidates) ? candidates : []).slice(0, 8)) {
      const text = String(phrase).toLowerCase().replace(/^.*\bspell(?:\s+the\s+word)?\s+/, '').trim();
      const parts = text.split(/\s+/).filter(Boolean);
      // A starred-out word is one the recognizer itself thinks is rude.
      if (!parts.length || text.includes('*')) continue;
      const exact = byLetters.get(bare(parts.join(''))) || byLetters.get(bare(parts[parts.length - 1]));
      if (exact) sure.push(exact.word);
      else close.push(...suggest(parts[parts.length - 1], 2));
    }
    return [...new Set([...sure, ...close])].slice(0, limit);
  }

  const has = (word) => words.includes(word);
  const api = { suggest, fromSpeech, sound, has, hint: (w) => HINTS[w] || '' };
  root.HowSpell = api;
  if (typeof module !== 'undefined') module.exports = api;
})(this);
