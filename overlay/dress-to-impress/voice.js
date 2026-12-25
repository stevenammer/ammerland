// Reads the judges' and the other models' lines aloud with the tablet's own offline voice, for a child who isn't reading yet.
// Silent when sound is off, the screen is away or covered, or there is no offline voice. The words always stay on screen too.
(function (root, api) {
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DressVoice = api(root);
})(this, function (root) {
  let turn = 0, late = 0, ended = null, talking = false;
  // Everyone sounds a little different.
  const PITCH = { juno: 1.3, plume: 1.55, button: 0.75, marigold: 1.35, zip: 1.2, velvet: 1.1, cosmo: 0.95, pepper: 1.5, wren: 1.15, host: 1.2 };
  const muted = () => { try { return root.localStorage.getItem('wow.muted') === '1'; } catch (e) { return false; } };
  const covered = () => { const d = root.document; return d.visibilityState === 'hidden' || d.documentElement.hasAttribute('data-paused') || !!d.getElementById('parent-cover'); };
  const able = () => !!(root.speechSynthesis && root.SpeechSynthesisUtterance) && !(root.DeviceSpeech && root.DeviceSpeech.offline && !root.DeviceSpeech.offline());
  // Pictures are not words: the voice would read out "clapping hands".
  const words = (text) => String(text).replace(/[^\p{L}\p{N}\p{P}\s]/gu, '').replace(/[“”]/g, '').replace(/\bAND\b/g, 'and').replace(/\bIS\b/g, 'is').replace(/\s+/g, ' ').trim();
  function finish(mine, natural) {
    if (mine !== turn || !talking) return;
    talking = false; root.clearTimeout(late);
    const then = ended; ended = null;
    if (natural && then) then();
  }
  function stop() {
    turn++; ended = null; root.clearTimeout(late);
    if (!talking) return;
    talking = false;
    try { root.speechSynthesis.cancel(); } catch (e) { /* already quiet */ }
  }
  // True when it started talking. `then` runs once the line is over, never after a stop.
  function say(who, text, then) {
    stop();
    const line = words(text);
    if (!line || muted() || covered() || !(able() || (root.KidVoice && root.KidVoice.has(line, PITCH[who] && who !== 'host' ? who : undefined)))) return false;
    const mine = turn;
    try {
      const u = new root.SpeechSynthesisUtterance(line);
      u.lang = 'en-US'; u.rate = 0.95; u.pitch = PITCH[who] || 1.2; u.who = PITCH[who] && who !== 'host' ? who : undefined;
      u.onend = u.onerror = () => finish(mine, true);
      ended = then || null; talking = true;
      // Some voices never say they have finished.
      late = root.setTimeout(() => finish(mine, true), 2500 + line.length * 110);
      root.speechSynthesis.speak(u);
    } catch (e) { finish(mine, false); return false; }
    return talking;
  }
  // One line after another: [[who, text, onStart], ...].
  function sayAll(lines) {
    if (!lines.length) return;
    const [who, text, start] = lines[0];
    if (say(who, text, () => sayAll(lines.slice(1))) && start) start();
  }
  const check = () => { if (talking && (muted() || covered())) stop(); };
  return { say, sayAll, stop, check, words, get talking() { return talking; } };
});
