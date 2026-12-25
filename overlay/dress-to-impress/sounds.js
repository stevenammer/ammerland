// The old game's sounds, made from the same maths. No audio files.
(function (root, api) {
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DressSounds = api(root);
})(this, (function () {
  const RATE = 22050, TAU = Math.PI * 2;
  const make = (seconds, f) => {
    const out = new Float32Array(Math.floor(RATE * seconds));
    for (let i = 0; i < out.length; i++) out[i] = Math.max(-1, Math.min(1, f(i, out.length, i / RATE)));
    return out;
  };
  const seeded = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const BUILD = {
    cheer: () => make(0.28, (i, n, t) => {
      const split = Math.floor(n * 0.42), first = i < split;
      const local = first ? i / split : (i - split) / (n - split);
      return Math.sin(TAU * (first ? 659.25 : 830.61) * t) * Math.sin(Math.PI * local) * 0.55;
    }),
    camera: () => {
      const random = seeded(42);
      let prev = 0;
      return make(0.09, (i, n) => {
        const t = i / (n - 1);
        prev = prev * 0.55 + (random() * 2 - 1) * 0.45;
        return (prev * 0.6 + Math.sin(TAU * 2200 * t) * Math.exp(-t * 40) * 0.4) * (1 - t) ** 4 * 0.5;
      });
    },
    whoosh: () => make(0.16, (i, n) => {
      const t = i / (n - 1);
      return Math.sin(TAU * (1400 - 900 * t) * t * 0.16) * Math.sin(Math.PI * t) * 0.35;
    }),
    applause: () => {
      const random = seeded(7), out = new Float32Array(Math.floor(RATE * 2.2));
      for (let c = 0; c < 170; c++) {
        const start = Math.floor(random() * (out.length - 600));
        const length = 120 + Math.floor(random() * 261);
        const amp = (0.25 + random() * 0.55) * (Math.sin(Math.PI * start / out.length) * 0.8 + 0.2);
        let prev = 0;
        for (let j = 0; j < length; j++) {
          prev = prev * 0.4 + (random() * 2 - 1) * 0.6;
          out[start + j] += prev * (1 - j / length) ** 3 * amp * 0.16;
        }
      }
      return out;
    },
    fanfare: () => make(0.9, (i, n, t) => {
      const per = Math.floor(n / 4), idx = Math.min(3, Math.floor(i / per)), local = (i - idx * per) / per;
      const env = idx < 3 ? Math.sin(Math.PI * Math.min(1, local)) : Math.max(0, 1 - local);
      const f = [523.25, 659.25, 783.99, 1046.5][idx];
      return (Math.sin(TAU * f * t) + 0.35 * Math.sin(TAU * f * 2 * t)) * env * 0.33;
    }),
    sparkle: () => make(0.35, (i, n, t) => (Math.sin(TAU * 1760 * t) + Math.sin(TAU * 2349 * t) * 0.6 + Math.sin(TAU * 3136 * t) * 0.4) * Math.exp(-t * 9) * 0.3),
    pop: () => make(0.12, (i, n, t) => Math.sin(TAU * (420 + 2600 * t) * t) * Math.sin(Math.PI * i / n) * 0.5),
    // A soft drum roll while the judges think.
    drum: () => {
      const random = seeded(23);
      let low = 0;
      return make(1.1, (i, n, t) => { const hit = t % 0.055; low = low * 0.82 + (random() * 2 - 1) * 0.18; return (low * 1.6 + Math.sin(TAU * 145 * t) * 0.3) * Math.exp(-hit * 32) * (0.3 + 0.7 * t / 1.1) * 0.7; });
    },
    // One bar of runway music that loops: kick, clap, bass and a bright little tune.
    music: () => {
      const random = seeded(11), beat = 0.6;
      const tune = [659.25, 783.99, 880, 783.99, 1046.5, 880, 783.99, 659.25], bass = [130.81, 130.81, 174.61, 196];
      return make(beat * 4, (i, n, t) => {
        const b = t % beat, half = t % (beat / 2), note = tune[Math.floor(t / (beat / 2)) % 8], low = bass[Math.floor(t / beat) % 4];
        const kick = Math.sin(TAU * (50 + 60 * Math.exp(-b * 30)) * b) * Math.exp(-b * 14) * 0.55;
        const clap = Math.floor(t / beat) % 2 ? (random() * 2 - 1) * Math.exp(-b * 38) * 0.22 : 0;
        const hat = half > beat / 4 ? (random() * 2 - 1) * Math.exp(-(half - beat / 4) * 90) * 0.08 : 0;
        const pluck = (Math.sin(TAU * note * t) + 0.3 * Math.sin(TAU * note * 2 * t)) * Math.exp(-half * 11) * Math.min(1, half * 300) * 0.2;
        return kick + clap + hat + pluck + Math.sin(TAU * low * t) * Math.sin(Math.PI * b / beat) * 0.24;
      });
    },
  };
  const DB = { pop: -9, music: -13, cheer: -6, camera: -4, whoosh: -10, applause: -7, fanfare: -8, sparkle: -10, drum: -8 };

  const api = (root) => {
    let audio = null, looping = null, held = false, tune = null;
    const buffers = {};
    // Quiet when the home screen's mute is on, or the grown-ups' time cover is up.
    const hushed = () => {
      try { if (root.localStorage.getItem('wow.muted') === '1') return true; } catch (e) { /* play on */ }
      return !!(root.document && root.document.getElementById('parent-cover'));
    };
    function play(name, repeat) {
      if (hushed()) return null;
      try {
        audio = audio || new root.AudioContext();
        if (audio.state === 'suspended' && !held) audio.resume();
        if (!buffers[name]) {
          const samples = BUILD[name]();
          buffers[name] = audio.createBuffer(1, samples.length, RATE);
          buffers[name].getChannelData(0).set(samples);
        }
        const source = audio.createBufferSource(), gain = audio.createGain();
        source.buffer = buffers[name];
        gain.gain.value = 10 ** (DB[name] / 20);
        source.connect(gain).connect(audio.destination);
        source.loop = !!repeat;
        source.start();
        if (repeat) tune = gain.gain;
        return source;
      } catch (e) { return null; /* sound is a bonus, never a blocker */ }
    }
    function halt() { if (looping) { try { looping.stop(); } catch (e) { /* already done */ } looping = null; } }
    function loop(name) { halt(); looping = play(name, true); }
    // The music steps back while somebody is talking.
    const duck = (on) => { if (tune && looping) tune.value = 10 ** (DB.music / 20) * (on ? 0.3 : 1); };
    // Freezes everything while the screen is covered, and carries on after.
    function hold(on) {
      if (!audio || on === held) return;
      held = on;
      if (on) audio.suspend(); else audio.resume();
    }
    function stop() { if (audio) { halt(); audio.close(); audio = null; for (const k in buffers) delete buffers[k]; } }
    return { play: (name) => { play(name); }, loop, halt, hold, stop, duck };
  };
  api.BUILD = BUILD;
  return api;
})());
