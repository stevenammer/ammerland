// Building a sentence by tapping words, for when typing is slow. Each word is said out loud as it goes in.
(function (root) {
  const SETS = {
    'Start': 'Once|One day|The|A|Then|Next|Suddenly|But|So|And|After that|At night|In the morning|Far away|Long ago|The end',
    'Who': 'I|we|you|he|she|they|it|my friend|the girl|the boy|the dragon|the puppy|the kitten|the bunny|the unicorn|the robot|the princess|the wizard|the monster|Mom|Dad|Grandma|Grandpa|teacher|fairy|mermaid|astronaut|dinosaur',
    'Does': 'is|was|are|were|went|saw|found|said|ran|jumped|flew|swam|looked|opened|made|ate|slept|played|laughed|cried|hid|climbed|sang|danced|helped|wanted|liked|loved|got|took|gave|heard|felt|built|followed|asked|shouted|whispered|can|could|will|did not',
    'Kind of': 'big|little|tiny|giant|happy|sad|scared|brave|silly|funny|sleepy|hungry|magic|shiny|sparkly|fluffy|soft|loud|quiet|fast|slow|old|new|secret|lost|red|orange|yellow|green|blue|purple|pink|very|so',
    'Where': 'to|in|on|at|under|over|into|out of|behind|near|up|down|home|outside|the forest|the castle|the beach|the sea|the moon|space|the garden|school|bed|the cave|the park|the sky|the treehouse',
    'Things': 'door|key|map|box|treasure|cake|cookie|pizza|apple|balloon|present|book|crown|wand|kite|ball|boat|train|rocket|car|house|tree|flower|star|sun|cloud|rainbow|egg|snow|rain|hat|bed',
    'Little': 'the|a|an|and|with|of|for|my|his|her|their|our|your|that|this|some|all|one|two|three|because|when|if|then|too|again|not|no|yes|what|who|where|why|how',
    'Ends': '.|!|?|,|"',
  };
  const PUNCT = /^[.!?,"]$/;
  // Adds a word with the right space and capital.
  function add(text, word) {
    const t = String(text || '');
    if (word === '"') {
      const inside = (t.split('"').length - 1) % 2 === 1;
      return inside ? t.replace(/\s+$/, '') + '"' : (t && !/\s$/.test(t) ? t + ' "' : t + '"');
    }
    if (PUNCT.test(word)) return t.replace(/\s+$/, '') + word;
    let w = word;
    // Just inside a quotation mark: no space, and speech starts with a capital.
    const open = /(^|\s)"$/.test(t) && (t.split('"').length - 1) % 2 === 1;
    if (!t.trim() || open || /[.!?]["”]?\s*$/.test(t)) w = w[0].toUpperCase() + w.slice(1);
    return t + (!t || /\s$/.test(t) || open ? '' : ' ') + w;
  }
  const drop = (text) => String(text || '').replace(/\s*(?:[^\s.!?,"]+|[.!?,"])\s*$/, '');
  // Words she has used in her own books, newest books first.
  function mine(books) {
    const known = new Set(Object.values(SETS).join('|').toLowerCase().split('|'));
    const out = new Map();
    for (const book of books) for (const page of book.pages) for (const w of String(page.text || '').match(/[A-Za-z][A-Za-z'’-]+/g) || []) {
      const low = w.toLowerCase();
      if (!known.has(low) && !out.has(low)) out.set(low, w);
      if (out.size >= 40) return [...out.values()];
    }
    return [...out.values()];
  }

  function say(text) {
    const s = root.speechSynthesis;
    if (!s || !root.SpeechSynthesisUtterance || !String(text).trim()) return;
    s.cancel();
    const u = new root.SpeechSynthesisUtterance(String(text));
    u.rate = 0.85;
    s.speak(u);
  }

  // The word picker card. `done` gets the new text.
  function pick({ text, heading, max, books, done }) {
    const { el, button } = root.BookReader;
    let value = String(text || '');
    const veil = el('div', 'veil'), card = el('div', 'card words-card');
    const line = el('div', 'sentence'), tabs = el('div', 'tabs'), tiles = el('div', 'tiles');
    const show = () => { line.textContent = value || 'Tap words to build it…'; line.classList.toggle('blank', !value); line.scrollTop = line.scrollHeight; };
    const sets = Object.assign({}, SETS), own = mine(books || []);
    if (own.length) sets.Mine = own.join('|');
    function open(name) {
      for (const t of tabs.children) t.classList.toggle('on', t.textContent === name);
      tiles.scrollTop = 0;
      tiles.replaceChildren(...sets[name].split('|').map((w) => button(w, () => {
        const next = add(value, w);
        if (max && next.length > max) return say('This page is full.');
        value = next;
        show();
        say(w);
      }, 'btn paper tile')));
    }
    tabs.append(...Object.keys(sets).map((name) => button(name, () => open(name), 'btn paper tab')));
    const row = el('div', 'row');
    row.append(
      button('⌫ Take one back', () => { value = drop(value); show(); }, 'btn paper undo'),
      button('🔊 Hear it', () => say(value), 'btn paper hear'),
      button('✓ Done', () => { veil.remove(); done(value.trim()); }, 'btn gold ok'),
    );
    card.append(el('h2', '', heading || 'Word picker'), line, tabs, tiles, row);
    veil.append(card);
    document.body.append(veil);
    show();
    open('Start');
  }
  const api = { SETS, add, drop, mine, say, pick };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.BookWords = api;
})(this);
