(function (root) {
  const KEY = 'xmas.v1', FIRST = 2026, SLOTS = 12;
  function phase(now, state) {
    const year = now.getFullYear();
    if (!(year >= FIRST)) return 'hidden';
    if (now.getMonth() === 11 && now.getDate() >= 25) return 'live';
    const had = Number(state && state.seen);
    return had >= FIRST && now >= new Date(had, 11, 25) ? 'after' : 'hidden';
  }
  const due = (now, state) => phase(now, state) === 'live' && Number(state.seen || 0) < now.getFullYear();
  function clean(raw) {
    let s = null;
    try { s = JSON.parse(raw); } catch (e) { s = null; }
    if (!s || typeof s !== 'object') s = {};
    const tree = Array.from({ length: SLOTS }, (_, i) => (Array.isArray(s.tree) && typeof s.tree[i] === 'string' ? s.tree[i] : null));
    return { seen: Number(s.seen) || 0, opened: Number(s.opened) || 0, star: s.star === true, snow: s.snow === true, tree };
  }
  if (typeof module === 'object' && module.exports) { module.exports = { phase, due, clean, KEY, SLOTS }; return; }

  const stored = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
  const X = root.XMAS = {
    state: clean(stored()),
    save() {
      try { sessionStorage.setItem(KEY, JSON.stringify(X.state)); } catch (e) {}
      try { localStorage.setItem(KEY, JSON.stringify(X.state)); } catch (e) {}
    },
    phase: () => phase(new Date(), X.state),
    ready: false,
  };
  try { const kept = sessionStorage.getItem(KEY); if (kept && clean(kept).seen > X.state.seen) X.state = clean(kept); } catch (e) {}

  let loading = false, timer = 0;
  const clear = () => document.visibilityState === 'visible' && !document.getElementById('parent-cover') && !document.documentElement.hasAttribute('data-paused') && !document.documentElement.hasAttribute('data-opening') && !(root.ROOM && !root.ROOM.state.seen);
  function check() {
    if (X.phase() === 'hidden') return;
    if (!loading) {
      loading = true;
      const css = document.createElement('link');
      css.rel = 'stylesheet'; css.href = '/xmas/xmas.css';
      css.onload = () => {
        let left = 3;
        for (const name of ['art', 'music', 'show']) {
          const s = document.createElement('script');
          s.src = `/xmas/${name}.js`; s.async = false;
          s.onload = () => { if (!--left) { X.ready = true; X.decorateHome(); check(); } };
          document.body.append(s);
        }
      };
      document.head.append(css);
    }
    if (X.ready) {
      X.decorateHome();
      if (due(new Date(), X.state) && clear() && !X.showing()) X.open('present');
    }
  }
  check();
  timer = setInterval(check, 1500);
  addEventListener('pagehide', () => clearInterval(timer));
})(this);
