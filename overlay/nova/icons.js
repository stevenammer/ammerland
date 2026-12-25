// The drawings on Nova's buttons.
const O = 'stroke="#3a1d63" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"';
const S = (b) => `<svg viewBox="0 0 48 48" aria-hidden="true">${b}</svg>`;
const PAW = (c, s = O) => `<g fill="${c}" ${s}><ellipse cx="24" cy="31" rx="11" ry="9"/><ellipse cx="10" cy="22" rx="4.4" ry="5.6"/><ellipse cx="19" cy="13" rx="4.6" ry="6"/><ellipse cx="30" cy="13" rx="4.6" ry="6"/><ellipse cx="38.500" cy="22" rx="4.4" ry="5.6"/></g>`;
const HEART = 'M24 41C10 31 5 24 5 16.500 5 10 10 6 15 6c4 0 7 2 9 6 2-4 5-6 9-6 5 0 10 4 10 10.500C43 24 38 31 24 41z';
export const I = {
  love: S(`<path d="${HEART}" fill="#ff6fa8" ${O}/><path d="M12 15q1-4 5-4" fill="none" stroke="#fff" stroke-width="3.500" stroke-linecap="round"/>`),
  feed: S(`<path d="M5 25h38l-5 15a3 3 0 0 1-3 2H13a3 3 0 0 1-3-2z" fill="#4fb3ff" ${O}/><path d="M8 25c0-9 7-14 16-14s16 5 16 14z" fill="#c9854a" ${O}/><circle cx="18" cy="19" r="2.500" fill="#8a4f28"/><circle cx="27" cy="16" r="2.500" fill="#8a4f28"/><circle cx="32" cy="21" r="2.500" fill="#8a4f28"/>`),
  fetch: S(`<circle cx="24" cy="24" r="17" fill="#cdf03c" ${O}/><path d="M12 12q10 12 0 24M36 12q-10 12 0 24" fill="none" stroke="#fff" stroke-width="3.500" stroke-linecap="round"/>`),
  tricks: S(`<path d="m24 4 6 13 14 2-10 10 2 14-12-7-12 7 2-14L4 19l14-2z" fill="#ffd329" ${O}/><path d="m18 24 5 5 8-10" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`),
  dress: S(`<path d="M24 24C16 12 5 13 6 23s10 12 18 1zm0 0c8-12 19-11 18-1s-10 12-18 1z" fill="#a77bff" ${O}/><path d="m21 27-6 14m12-14 6 14" fill="none" ${O}/><circle cx="24" cy="24" r="5" fill="#ffd329" ${O}/>`),
  book: S(`<path d="M24 12C18 7 10 7 5 9v29c6-2 13-1 19 3 6-4 13-5 19-3V9c-5-2-13-2-19 3z" fill="#fff" ${O}/><path d="M24 12v29" ${O}/><g transform="translate(26.500 15) scale(.32)">${PAW('#ff6fa8', 'stroke="none"')}</g><path d="M10 17h8M10 23h8M10 29h6" stroke="#b9a3dc" stroke-width="2.600" stroke-linecap="round"/>`),
  hand: S(`<path d="M15 42c-5-6-10-12-11-17 0-3 4-4 6-1l4 5V10c0-4 5-4 5.500 0L21 21 22 6c0-4 5.500-4 5.500 0L28 21l3-13c1-4 6-3 5.500 1L35 24l4-7c2-3 6-1 5 2l-6 17c-1 3-2 5-4 6z" fill="#ffd9b8" ${O}/>`),
  brush: S(`<rect x="19" y="24" width="10" height="21" rx="5" fill="#ff6fa8" ${O}/><rect x="7" y="7" width="34" height="18" rx="8" fill="#ff9ac6" ${O}/><path d="M13 13v7m5.500-7v7M24 13v7m5.500-7v7M35 13v7" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`),
  moon: S(`<path d="M31 5a19 19 0 1 0 12 28A17 17 0 0 1 31 5z" fill="#ffe27a" ${O}/><path d="M30 14h9l-9 10h9" fill="none" ${O}/>`),
  paw: S(PAW('#ff9ac6')), heart: S(`<path d="${HEART}" fill="#ff4f93" ${O}/>`), none: S(`<path d="${HEART}" fill="#e3d9f3" ${O}/>`),
  ear: S(`<path d="M10 12c12-9 26-4 28 10 1 9-2 18-8 20-5 1-6-7-7-12-2-8-6-12-13-18z" fill="#b87343" ${O}/><path d="M20 15c8 0 11 8 11 18" fill="none" stroke="#e9b98f" stroke-width="4" stroke-linecap="round"/>`),
  lock: S(`<path d="M15 22v-6a9 9 0 0 1 18 0v6" fill="none" ${O}/><rect x="9" y="21" width="30" height="22" rx="7" fill="#ffd329" ${O}/>`),
  back: S('<path d="M30 9 14 24l16 15" fill="none" stroke="#3a1d63" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>'),
  marker: S(`<circle cx="24" cy="24" r="18" fill="#5fe08a" ${O}/><path d="m15 25 7 7 12-15" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`),
  eye: S(`<path d="M4 24q20-24 40 0-20 24-40 0z" fill="#fff" ${O}/><circle cx="24" cy="24" r="8.500" fill="#8a5230" ${O}/><circle cx="21" cy="21" r="2.800" fill="#fff"/>`),
  door: S(`<rect x="11" y="5" width="26" height="38" rx="4" fill="#ff9a76" ${O}/><circle cx="31" cy="25" r="2.500" fill="#ffd329" ${O}/><path d="M16 11h16v8H16z" fill="#ffd0bd"/>`),
  sock: S(`<path d="M17 5h15v20l8 6c5 5-1 13-8 11L14 31c-3-3 3-6 3-11z" fill="#63b7ff" ${O}/><path d="M17 11h15" stroke="#fff" stroke-width="5"/>`),
  jump: S(`<path d="M8 40c4-18 10-26 17-26s11 8 15 26" fill="none" stroke="#ff8a3d" stroke-width="5" stroke-dasharray="1 9" stroke-linecap="round"/><g transform="translate(11 2) scale(.56)">${PAW('#ff9ac6')}</g>`),
  sand: S(`<ellipse cx="24" cy="33" rx="20" ry="10" fill="#4fb3ff" ${O}/><path d="M8 32c5-12 10-6 16-14 5 8 12 3 16 14-8 7-24 7-32 0z" fill="#ffdc8c" ${O}/>`),
  flag: S(`<path d="M12 44V6" ${O}/><path d="M12 8h26l-6 9 6 9H12z" fill="#fff" ${O}/><path d="M12 8h7v6h7V8h6l-2 6h-4v6h5l3 6h-8v-6h-7v6h-7v-6h7v-6h-7z" fill="#3a1d63"/>`),
  bone: S(`<path d="M12 18c-6-3-5-11 1-11 4 0 5 4 5 6l17 17c3 0 6 1 6 5 0 6-8 7-11 1L12 18z" fill="#fff4dd" ${O}/>`),
};
const PIC = { marker: 'marker', focus: 'eye', sit: 'paw', touch: 'hand', jumping: 'jump', biting: 'bone', petting: 'hand', door: 'door', floor: 'sock', digging: 'sand', walks: 'paw', hvtreat: 'feed', kibble: 'feed', feet: 'sock', wait: 'door', backdoor: 'door', race: 'flag', flathand: 'hand', jackpot: 'tricks' };
export const lessonIcon = (id) => I[PIC[id]] || I.paw;
