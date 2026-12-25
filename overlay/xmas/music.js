// Old, public-domain carols played on a little synth music box. No sound files.
(function () {
  const X = window.XMAS;
  const STEP = { C: 0, D: 2, E: 4, F: 5, 'F#': 6, G: 7, A: 9, B: 11 };
  const hz = (name) => 440 * Math.pow(2, (STEP[name.slice(0, -1)] + 12 * (Number(name.slice(-1)) + 1) - 69) / 12);
  // "note:beats", bass notes one per bar.
  const tune = (beat, bar, lead, bass, bells) => ({ beat, bar, bells, lead: lead.trim().split(/\s+/).map((n) => n.split(':')), bass: bass.trim().split(/\s+/) });
  const TUNES = {
    jingle: tune(0.27, 4, `E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4
      F5:1 F5:1 F5:1.5 F5:.5 F5:1 E5:1 E5:1 E5:.5 E5:.5 E5:1 D5:1 D5:1 E5:1 D5:2 G5:2
      E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4
      F5:1 F5:1 F5:1.5 F5:.5 F5:1 E5:1 E5:1 E5:.5 E5:.5 G5:1 G5:1 F5:1 D5:1 C5:4`,
    'C3 C3 C3 C3 F3 C3 D3 G3 C3 C3 C3 C3 F3 C3 G3 C3', true),
    wish: tune(0.36, 3, `D4:1 G4:1 G4:.5 A4:.5 G4:.5 F#4:.5 E4:1 E4:1 E4:1 A4:1 A4:.5 B4:.5 A4:.5 G4:.5 F#4:1 D4:1 D4:1
      B4:1 B4:.5 C5:.5 B4:.5 A4:.5 G4:1 E4:1 D4:.5 D4:.5 E4:1 A4:1 F#4:1 G4:3`,
    'G3 C3 A3 D3 B3 C3 D3 G3', true),
    silent: tune(0.55, 3, `G4:1.5 A4:.5 G4:1 E4:3 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 B4:3 C5:2 C5:1 G4:3
      A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3 A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3
      D5:2 D5:1 F5:1.5 D5:.5 B4:1 C5:3 E5:3 C5:1.5 G4:.5 E4:1 G4:1.5 F4:.5 D4:1 C4:6`,
    'C3 C3 C3 C3 G3 G3 C3 C3 F3 F3 C3 C3 F3 F3 C3 C3 G3 G3 C3 C3 C3 G3 C3 C3', false),
  };
  let ctx = null, out = null, timer = 0, song = null, i = 0, at = 0, beats = 0, bar = 0, queue = [], held = false;
  const muted = () => localStorage.getItem('wow.muted') === '1';

  function tone(freq, when, length, gain, type) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(gain, when + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, when + length);
    o.connect(g).connect(out); o.start(when); o.stop(when + length + 0.05);
  }
  // A struck music-box bar: the note, a quiet octave and a tiny high ping.
  function chime(freq, when, length, gain) {
    tone(freq, when, Math.max(0.5, length * 1.7), gain, 'sine');
    tone(freq * 2, when, length * 0.9, gain * 0.28, 'sine');
    tone(freq * 4.02, when, 0.12, gain * 0.14, 'triangle');
  }
  function jangle(when) {
    for (const f of [5200, 6300, 7400]) tone(f + Math.random() * 90, when, 0.07, 0.007, 'square');
  }
  function fill() {
    if (!song || !ctx || ctx.state !== 'running') return;
    const t = TUNES[song];
    if (at < ctx.currentTime) at = ctx.currentTime + 0.05;
    while (at < ctx.currentTime + 0.6) {
      const [name, len] = t.lead[i], n = Number(len), seconds = n * t.beat;
      chime(hz(name), at, seconds, 0.14);
      // The carols with a pickup note start their first bar on the second note.
      const offset = song === 'wish' ? 1 : 0;
      for (let b = 0; b < n; b += 0.5) {
        const beat = beats - offset + b;
        if (beat >= 0 && beat % t.bar === 0) { const low = t.bass[Math.floor(beat / t.bar) % t.bass.length]; tone(hz(low), at + b * t.beat, t.bar * t.beat * 0.9, 0.09, 'triangle'); }
        if (t.bells && b % 1 === 0) jangle(at + b * t.beat);
      }
      at += seconds; beats += n; i++;
      if (i >= t.lead.length) {
        i = 0; beats = 0; at += t.beat * 2;
        if (queue.length) song = queue.shift();
        break;
      }
    }
  }
  function ensure() {
    if (ctx) return true;
    try {
      ctx = new AudioContext();
      out = ctx.createGain(); out.gain.value = 0.8; out.connect(ctx.destination);
      return true;
    } catch (e) { ctx = null; return false; }
  }
  function stop() {
    clearInterval(timer); timer = 0; song = null; queue = [];
    if (ctx) { ctx.close(); ctx = null; }
  }
  // names: the carols in order; the last one repeats.
  function play(...names) {
    stop();
    [song, ...queue] = names; i = 0; beats = 0; at = 0;
    if (muted() || held || !ensure()) return;
    ctx.resume();
    timer = setInterval(fill, 100); fill();
  }
  const wanted = () => (song ? [song, ...queue] : null);
  let last = null;
  // Mute, a hidden page, the Back question and the grown-ups' cover all silence it.
  function hold(on) {
    held = on;
    if (on) { if (ctx) ctx.suspend(); }
    else if (!muted()) { if (ctx) ctx.resume(); else if (last) play(...last); }
  }
  X.music = {
    play: (...names) => { last = names; play(...names); },
    stop: () => { last = null; stop(); },
    hold,
    muteChanged: () => { if (muted()) stop(); else if (last && !held) play(...last); },
    // A tap may be what lets a sleeping synth start.
    wake: () => { if (ctx && !held && ctx.state === 'suspended') ctx.resume(); },
    sparkle(step) {
      if (muted() || held || !ensure()) return;
      ctx.resume();
      const root = [523, 587, 659, 784, 880, 1047][step % 6];
      [1, 1.25, 1.5, 2].forEach((m, k) => chime(root * m, ctx.currentTime + k * 0.06, 0.35, 0.11));
    },
    state: () => ({ song: wanted() && wanted()[0], context: ctx && ctx.state }),
    tunes: TUNES, hz,
  };
})();
