// The one voice of the app. It stands in for window.speechSynthesis on every screen: a line that was recorded
// ahead of time plays the recording, any other line goes to the tablet's own voice, and never two at once.
// Screens keep calling speechSynthesis as they always did. Optional extra: utterance.who picks a character's voice.
// Recordings are listed in /voices/<group>.json by their exact words:
//   { "packs": ["stories-0.bin"], "lines": { "<words>": { "<who>": [pack, from, bytes, ms, [ms each word starts]] } } }
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make;
  else make.start(root);
})(typeof window === 'undefined' ? globalThis : window, (function () {
  // Same words, same recording: pictures dropped, spaces and quote marks evened out.
  const key = (text) => String(text == null ? '' : text).replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}\u200d\ufe0f\u20e3]/gu, '').replace(/\s+/g, ' ').trim();
  const sentences = (text) => (text.match(/(?:\b(?:Mr|Mrs|Ms|Dr)\.|[^.!?])+[.!?]*["')]*\s*|[.!?]+\s*/g) || []).map((s) => s.trim()).filter(Boolean);
  // Any other screen (home, the room) gets the short welcome list.
  const GROUPS = { reading: ['stories', 'spell'], 'book-maker': ['spell'], 'how-spell': ['spell'], spell: ['spell'], 'fidget-trade': ['trade'], 'slime-maker': ['trade'], 'dress-to-impress': ['dress'], hide3d: ['hide'], blocks: ['blocks'] };

  // Finds the clips for some words, or null. Whole line first, then sentence by sentence.
  function find(lines, text, who) {
    const one = (t) => {
      const hit = lines.get(t) || (/^[\p{L}']+[.,!?;:]*$/u.test(t) && t.length > 1 ? lines.get(t.replace(/[.,!?;:]+$/, '')) || lines.get(t.toLowerCase().replace(/[.,!?;:]+$/, '')) : null);
      if (!hit) return null;
      if (who) return hit[who] || null;
      const names = Object.keys(hit);
      return hit.reader || (names.length === 1 ? hit[names[0]] : null);
    };
    const line = key(text);
    if (!line) return null;
    const whole = one(line);
    if (whole) return [{ at: 0, text: line, clip: whole }];
    const parts = [];
    let at = 0;
    for (const s of sentences(line)) {
      const clip = one(s);
      if (!clip) return null;
      at = line.indexOf(s, at); parts.push({ at, text: s, clip }); at += s.length;
    }
    return parts.length ? parts : null;
  }

  function start(root, options = {}) {
    const doc = root.document, real = root.speechSynthesis;
    const Audio = root.AudioContext || root.webkitAudioContext;
    const groups = options.groups || GROUPS[(root.location.pathname.split('/')[1] || '')] || [];
    if (root.KidVoice || !Audio || !root.fetch) return root.KidVoice;
    if (!root.SpeechSynthesisUtterance) root.SpeechSynthesisUtterance = function (text) { Object.assign(this, { text: String(text || ''), rate: 1, pitch: 1, volume: 1, lang: 'en-US', voice: null, onstart: null, onend: null, onerror: null }); };
    const lines = new Map(), packs = new Map();
    let ctx = null, queue = [], now = null;

    const muted = () => { try { return root.localStorage.getItem('wow.muted') === '1'; } catch (e) { return false; } };
    // Put away, covered by the time limit, or asked "go back home?".
    const covered = () => doc.visibilityState === 'hidden' || doc.documentElement.hasAttribute('data-paused') || !!doc.getElementById('parent-cover');

    let listed = null;
    const load = () => listed || (listed = Promise.all(groups.map((g) => root.fetch(`/voices/${g}.json`).then((r) => (r.ok ? r.json() : null)).then((m) => {
      if (!m) return;
      for (const [text, voices] of Object.entries(m.lines)) {
        const known = lines.get(text) || {};
        for (const [who, c] of Object.entries(voices)) if (!known[who]) known[who] = { pack: m.packs[c[0]], from: c[1], bytes: c[2], ms: c[3], words: c[4] || null };
        lines.set(text, known);
      }
    }).catch(() => {}))));
    // Packs are small files of many short recordings. The last four stay in memory.
    function pack(name) {
      let p = packs.get(name);
      packs.delete(name);
      if (!p) p = root.fetch(`/voices/${name}`).then((r) => { if (!r.ok) throw new Error('no recording'); return r.arrayBuffer(); }).catch((e) => { packs.delete(name); throw e; });
      packs.set(name, p);
      if (packs.size > 4) packs.delete(packs.keys().next().value);
      return p;
    }
    const decode = async (clip) => ctx.decodeAudioData((await pack(clip.pack)).slice(clip.from, clip.from + clip.bytes));

    const tell = (u, name, more) => { const fn = u[`on${name}`]; if (fn) { try { fn.call(u, { type: name, utterance: u, ...more }); } catch (e) { root.setTimeout(() => { throw e; }); } } };
    function silence(job) {
      job.over = true;
      root.clearInterval(job.watch); root.clearTimeout(job.wait);
      if (job.source) { job.source.onended = null; try { job.source.stop(); } catch (e) { /* not started */ } job.source.disconnect(); job.source = null; }
      if (job.device) { job.device = false; try { real.cancel(); } catch (e) { /* already quiet */ } }
    }
    function done(job) {
      if (job !== now) return;
      silence(job); now = null;
      tell(job.u, 'end');
      next();
    }
    // Everything stops this instant. As in a browser, each waiting line is told it is over.
    function cancel() {
      const all = now ? [now, ...queue] : queue;
      now = null; queue = [];
      for (const job of all) silence(job);
      for (const job of all) tell(job.u, 'end');
    }
    function next() {
      if (now || !queue.length) return;
      const job = now = queue.shift();
      run(job).catch(() => { if (!job.over) device(job); });
    }
    function device(job) {
      if (job.over) return;
      if (!real || !real.speak) { job.wait = root.setTimeout(() => done(job), 0); return; }
      const u = new root.SpeechSynthesisUtterance(job.u.text);
      for (const k of ['rate', 'pitch', 'lang', 'voice', 'volume']) if (job.u[k] != null) u[k] = job.u[k];
      u.onstart = () => { if (!job.over) tell(job.u, 'start'); };
      u.onboundary = (e) => { if (!job.over) tell(job.u, 'boundary', { name: e.name, charIndex: e.charIndex, charLength: e.charLength }); };
      u.onend = u.onerror = () => { if (!job.over) done(job); };
      job.device = true;
      real.speak(u);
    }
    async function run(job) {
      if (muted()) {
        // Sound is off: the words still light up at reading pace, without a sound.
        tell(job.u, 'start');
        if (!job.over) job.wait = root.setTimeout(() => done(job), 400 + key(job.u.text).length * 60);
        return;
      }
      await load();
      if (job.over) return;
      const parts = find(lines, job.u.text, job.u.who);
      if (!parts) return device(job);
      if (!ctx) ctx = new Audio();
      const sounds = await Promise.all(parts.map((p) => decode(p.clip)));
      if (job.over) return;
      if (ctx.state === 'suspended') await Promise.race([ctx.resume(), new Promise((r) => root.setTimeout(r, 600))]);
      if (job.over) return;
      if (ctx.state !== 'running') return device(job);
      // Where each word starts, counted in the words as they were given.
      const given = String(job.u.text), spots = [...given.matchAll(/\S+/g)].filter((m) => key(m[0]));
      let nth = 0;
      const play = (i) => {
        if (job.over) return;
        if (i >= parts.length) return done(job);
        const { clip } = parts[i], source = ctx.createBufferSource(), from = nth;
        nth += parts[i].text.split(' ').length;
        source.buffer = sounds[i]; source.connect(ctx.destination);
        source.onended = () => play(i + 1);
        job.source = source;
        const began = ctx.currentTime;
        source.start();
        if (!i) tell(job.u, 'start');
        root.clearInterval(job.watch);
        let w = 0;
        job.watch = root.setInterval(() => {
          if (job.over) return;
          if (muted() || covered()) return cancel();
          const at = (ctx.currentTime - began) * 1000;
          while (clip.words && w < clip.words.length && clip.words[w] <= at) {
            const spot = spots[from + w++];
            if (spot && job.u.onboundary && (w >= clip.words.length || clip.words[w] > at)) tell(job.u, 'boundary', { name: 'word', charIndex: spot.index, charLength: spot[0].length });
          }
        }, 40);
      };
      play(0);
    }
    const synth = {
      speak(u) {
        // Nothing is said to a screen that is put away or covered, and nothing waits to be said later.
        if (covered()) { root.setTimeout(() => tell(u, 'end'), 0); return; }
        queue.push({ u, over: false }); next();
      },
      cancel, pause: cancel, resume() {},
      getVoices: () => (real && real.getVoices ? real.getVoices() : []),
      addEventListener() {}, removeEventListener() {},
      get speaking() { return !!now; }, get pending() { return queue.length > 0; }, paused: false,
    };
    Object.defineProperty(root, 'speechSynthesis', { configurable: true, value: synth });
    const guard = () => { if (covered()) cancel(); };
    doc.addEventListener('visibilitychange', guard);
    root.addEventListener('pagehide', cancel);
    root.addEventListener('blur', guard);
    new root.MutationObserver(guard).observe(doc.documentElement, { childList: true, attributes: true, attributeFilter: ['data-paused'] });
    const api = {
      key, load, get speaking() { return !!now; }, stop: cancel,
      // True once the list is loaded and these exact words (in this voice) were recorded.
      has: (text, who) => !!find(lines, text, who),
      // Plays or speaks one line, replacing whatever was being said. Resolves when it is over.
      say: (text, who) => new Promise((resolve) => { cancel(); const u = new root.SpeechSynthesisUtterance(text); u.who = who; u.onend = resolve; synth.speak(u); }),
    };
    root.KidVoice = api;
    if (groups.length) load();
    return api;
  }
  return { key, sentences, find, start, GROUPS };
})());
