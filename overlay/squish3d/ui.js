// Buttons, pictures and pop-up questions shared by both games. Everything works without reading.
import * as audio from './audio.js';

export const $ = (s, root = document) => root.querySelector(s);
export function el(tag, cls, html) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html != null) n.innerHTML = html;
  return n;
}
export function button(cls, html, label, onTap) {
  const b = el('button', cls, html);
  b.type = 'button';
  b.setAttribute('aria-label', label);
  if (onTap) b.addEventListener('click', onTap);
  return b;
}
const S = (body) => `<svg viewBox="0 0 48 48" aria-hidden="true">${body}</svg>`;
const O = 'stroke="#3a1d63" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"';
export const ICON = {
  home: S(`<path d="M7 22 24 8l17 14v18a2 2 0 0 1-2 2H29V31H19v11H9a2 2 0 0 1-2-2z" fill="#ff8ab8" ${O}/>`),
  sound: S(`<path d="M8 19h8l11-9v28L16 29H8z" fill="#7fd8ff" ${O}/><path d="M33 17q6 7 0 14M37 12q11 12 0 24" fill="none" ${O}/>`),
  quiet: S(`<path d="M8 19h8l11-9v28L16 29H8z" fill="#c9c3da" ${O}/><path d="m33 19 10 10m0-10L33 29" fill="none" ${O}/>`),
  coin: S(`<circle cx="24" cy="24" r="18" fill="#ffd329" ${O}/><circle cx="24" cy="24" r="12.5" fill="#ffb627"/><path d="m24 14 3 6.6 7.200.9-5.300 4.900 1.400 7.100L24 30l-6.300 3.500 1.400-7.100-5.300-4.900 7.200-.9z" fill="#fff6b8"/>`),
  play: S(`<path d="M7 33c0-13 6-22 17-22s17 9 17 22c0 6-8 8-17 8S7 39 7 33z" fill="#ff8ac2" ${O}/><circle cx="18" cy="27" r="3" fill="#3a1d63"/><circle cx="30" cy="27" r="3" fill="#3a1d63"/><path d="M19 33q5 4 10 0" fill="none" ${O}/>`),
  gift: S(`<rect x="8" y="19" width="32" height="23" rx="4" fill="#a77bff" ${O}/><rect x="6" y="14" width="36" height="9" rx="3" fill="#c7a8ff" ${O}/><path d="M24 14v28" stroke="#ffd329" stroke-width="6"/><path d="M24 14c-12 0-12-10-5-8 4 1 5 5 5 8zm0 0c12 0 12-10 5-8-4 1-5 5-5 8z" fill="#ffd329" ${O}/>`),
  friends: S(`<circle cx="16" cy="17" r="9" fill="#8ee57f" ${O}/><circle cx="33" cy="30" r="10" fill="#ffb13d" ${O}/><path d="M29 8q9 2 10 11m-3-3 3 3 3-4M19 40q-9-2-10-11m3 3-3-3-3 4" fill="none" ${O}/>`),
  make: S(`<path d="M24 6C13 6 5 14 5 24s8 18 18 18c5 0 3-5 4-8s4-3 8-3 8-2 8-7C43 14 35 6 24 6z" fill="#ffe1a8" ${O}/><circle cx="15" cy="20" r="3.6" fill="#ff5f9f"/><circle cx="24" cy="14" r="3.6" fill="#31b9ff"/><circle cx="34" cy="19" r="3.6" fill="#42df9a"/><circle cx="16" cy="31" r="3.6" fill="#a77bff"/>`),
  shop: S(`<path d="M9 22v20h30V22" fill="#fff3d0" ${O}/><path d="M6 14 10 6h28l4 8v4a6 6 0 0 1-12 0 6 6 0 0 1-12 0 6 6 0 0 1-12 0z" fill="#ff6b7a" ${O}/><rect x="19" y="29" width="10" height="13" rx="2" fill="#7fd8ff" ${O}/>`),
  drawers: S(`<rect x="7" y="7" width="34" height="34" rx="5" fill="#e0a15e" ${O}/><path d="M7 24h34" ${O}/><path d="M19 15h10M19 32h10" stroke="#fff3d0" stroke-width="4" stroke-linecap="round"/>`),
  pop: S(`<rect x="6" y="6" width="36" height="36" rx="11" fill="#5ad1e8" ${O}/><circle cx="17" cy="17" r="6" fill="#ff8ac2" ${O}/><circle cx="31" cy="17" r="6" fill="#ffd329" ${O}/><circle cx="17" cy="31" r="6" fill="#8ee57f" ${O}/><circle cx="31" cy="31" r="6" fill="#c7a8ff" ${O}/>`),
  slime: S(`<path d="M8 36c-4-8 6-7 7-17 1-8 6-11 12-10 9 1 6 9 11 15 6 8 7 16-4 17-5 0-6-3-11-2s-12 3-15-3z" fill="#8ee53f" ${O}/><path d="M19 17q3-4 8-3" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round"/>`),
  yes: S(`<path d="m9 26 10 10 21-22" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`),
  no: S(`<path d="M13 13l22 22m0-22L13 35" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/>`),
  plus: S(`<path d="M24 10v28M10 24h28" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/>`),
};
export const stars = (n) => '★'.repeat(n);

// Home and sound buttons that every screen of a game has.
export function wireTop(root) {
  const home = button('round', ICON.home, 'Home', () => { audio.sfx.tap(); location.href = '/index.html'; });
  const sound = button('round', '', 'Sound', () => { audio.unlock(); audio.setMuted(!audio.muted()); paint(); audio.sfx.tap(); });
  const paint = () => { sound.innerHTML = audio.muted() ? ICON.quiet : ICON.sound; sound.setAttribute('aria-pressed', String(audio.muted())); };
  paint();
  root.prepend(home);
  root.append(sound);
  addEventListener('pointerdown', () => audio.unlock(), { capture: true });
}

export function toast(html, ms = 1800) {
  let t = $('#toast');
  if (!t) { t = el('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.innerHTML = html;
  t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove('show'), ms);
}

// A yes-or-no question with pictures. Resolves true for yes.
export function ask(html, words) {
  return new Promise((resolve) => {
    const cover = el('div', 'ask'), card = el('div', 'ask-card', `<div class="ask-art">${html}</div><p></p><div class="ask-row"></div>`);
    card.querySelector('p').textContent = words;
    const done = (v) => { cover.remove(); audio.sfx.tap(); resolve(v); };
    card.querySelector('.ask-row').append(button('big no', ICON.no, 'No', () => done(false)), button('big yes', ICON.yes, 'Yes', () => done(true)));
    cover.append(card);
    document.body.append(cover);
    audio.say(words);
  });
}
