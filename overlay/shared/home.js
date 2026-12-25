// What home remembers: today's quest, the sticker shelf and the level. The room shows them; the saves are the ones they always were.
(function () {
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  // A full tablet must not stop a door from opening; saves.js tells the player.
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const shut = (k) => { try { localStorage.getItem(k); return false; } catch (e) { return true; } };
  const STICKERS = ['🦄', '🐙', '🦊', '🐼', '🚀', '🌈', '🍩', '🐸', '🦖', '🍕', '👑', '🐬', '⚡', '🍓', '🎸', '🪐'];
  const NEED = 3;
  // Read fresh each time, so midnight passing with the room on screen starts a new quest.
  function quest() {
    const kept = read('wow.quest', {}), q = kept && typeof kept === 'object' && !Array.isArray(kept) ? kept : {}, today = new Date().toDateString();
    if (q.day !== today) { q.day = today; q.played = []; q.opened = false; }
    if (!Array.isArray(q.played)) q.played = [];
    return q;
  }
  const shelf = () => { const s = read('wow.stickers', []); return Array.isArray(s) ? s : []; };
  window.HOME = {
    NEED, quest, shelf, shut,
    have: () => Math.min(NEED, quest().played.length),
    ready: () => { const q = quest(); return q.played.length >= NEED && !q.opened; },
    played(app) { const q = quest(); if (!q.played.includes(app)) q.played.push(app); write('wow.quest', q); },
    // Opens today's sticker once. Null when it isn't ready.
    sticker() {
      const q = quest(), mine = shelf();
      if (q.played.length < NEED || q.opened) return null;
      const fresh = STICKERS.filter((s) => !mine.includes(s)), pool = fresh.length ? fresh : STICKERS;
      const got = pool[Math.floor(Math.random() * pool.length)];
      mine.push(got);
      // Only cheered for once it is really hers.
      if (!write('wow.stickers', mine)) return null;
      q.opened = true; write('wow.quest', q);
      return got;
    },
    // Null when what it is worked out from will not open: no level is better than a wrong one.
    level() {
      if (shut('kid.coins.v1') || shut('wow.stickers')) return null;
      const coins = Number(read('kid.coins.v1', {}).earnedTotal) || 0, points = coins + shelf().length * 10;
      return { level: 1 + Math.floor(points / 30), part: (points % 30) / 30 };
    },
  };
})();
