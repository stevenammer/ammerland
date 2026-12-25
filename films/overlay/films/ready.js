// The one thing the rest of the app needs to know: is there anything to watch?
//   window.moviesReady()          true when a grown-up has approved at least one film
//   window.moviesReady('trivia')  true when those films have at least one checked question
// Without the movie build this file isn't there, so ask with  window.moviesReady && window.moviesReady()
// It answers at once from what the tablet last heard. A 'movies:changed' event on window says to ask again.
(function () {
  const door = window.DeviceFilms, L = window.FilmLogic;
  const list = () => { try { return L.open(door.list()); } catch (e) { return L.open(''); } };
  window.moviesReady = (what) => { if (!door) return false; const d = list(); return what === 'trivia' ? L.all(d, null, Math.random).length > 0 : d.films.length > 0; };
  const both = () => [window.moviesReady(), window.moviesReady('trivia')].join();
  // The plain home screen gets its tile here, and only when there is something behind it.
  const nav = document.querySelector('nav[aria-label="Games"]');
  if (nav && window.moviesReady()) {
    const tile = document.createElement('a'), art = document.createElement('span');
    tile.href = '/films/index.html'; tile.dataset.app = 'films'; tile.className = 't'; art.className = 'art';
    tile.append(art, document.createElement('b')); nav.prepend(tile);
    if (nav.querySelectorAll('a.t').length === 16) nav.classList.add('sixteen'); // four even rows
  }
  // A film approved since last time is heard about here too, or its first door would never appear.
  if (!door) return;
  const other = window.__films, MINE = -7;
  let before = both();
  window.__films = (n, status, body) => {
    if (n !== MINE) { if (other) other(n, status, body); return; }
    const now = both();
    if (now !== before) { before = now; window.dispatchEvent(new Event('movies:changed')); if (nav) location.reload(); }
  };
  const hear = () => { if (document.visibilityState === 'visible') door.ask(MINE, 'refresh', '', '', false); };
  hear(); document.addEventListener('visibilitychange', hear); setInterval(hear, 60000);
})();
