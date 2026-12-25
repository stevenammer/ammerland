// Coins earned inside a 3D game: a small note at the edge that goes away by itself. Tapping it opens the joke.
export function coinNote(seconds = 4) {
  let timer = 0; const shut = () => { clearTimeout(timer); document.querySelector('#kid-reward .hr-x')?.click(); };
  new MutationObserver((all) => { for (const m of all) for (const n of m.addedNodes) if (n.id === 'kid-reward') { clearTimeout(timer); timer = setTimeout(shut, seconds * 1000); n.addEventListener('click', (e) => { if (!e.isTrusted || n.classList.contains('open')) return; e.stopPropagation(); e.preventDefault(); clearTimeout(timer); n.classList.add('open'); }, true); } }).observe(document.body, { childList: true, subtree: true });
  return shut;
}
