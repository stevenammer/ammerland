// Pretend films and pretend actors, drawn here from scratch. No real person, film or studio is in any of it.
const D = '#241a44';
const HAIR = {
  curls: (c) => `<g fill="${c}">${[[62, 92], [72, 62], [100, 44], [132, 38], [164, 46], [190, 66], [202, 96], [56, 124], [208, 126], [60, 152], [204, 154]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="27"/>`).join('')}</g>`,
  bob: (c) => `<path d="M52 190V118C52 62 92 34 131 34s80 28 80 84v72c-14 10-28 6-32-6V112H84v72c-4 12-20 14-32 6z" fill="${c}"/>`,
  short: (c) => `<path d="M62 128C52 70 92 36 134 38c44 0 78 36 68 92l-14-26c-34 2-62-6-80-22-8 16-22 26-34 28z" fill="${c}"/>`,
  buns: (c) => `<g fill="${c}"><circle cx="70" cy="50" r="30"/><circle cx="194" cy="50" r="30"/><path d="M58 136C54 72 94 40 132 40s78 32 74 96l-22-32c-34 0-70-4-104 0z"/></g>`,
  long: (c) => `<path d="M46 236C52 180 44 150 54 112 62 62 96 36 132 36s70 26 78 76c10 38 2 68 8 124-20 8-36 2-40-10V112H88v114c-6 12-24 18-42 10z" fill="${c}"/>`,
  grey: (c) => `<g fill="${c}"><path d="M58 140c-14-20-6-50 12-56 6-30 40-48 62-46 26-2 58 14 62 46 18 8 26 36 12 56l-18-30H78z"/></g>`,
};
const HATS = {
  none: '',
  chef: `<path d="M82 78c-34-6-30-50 4-48 8-28 82-28 92 0 34-2 38 42 4 48v18H82z" fill="#fff" stroke="${D}" stroke-width="5"/>`,
  sailor: `<path d="M72 80q60-34 120 0l-6 18H78z" fill="#1d4fa8" stroke="${D}" stroke-width="5"/><path d="M92 62q40-40 80 0z" fill="#fff" stroke="${D}" stroke-width="5"/><circle cx="132" cy="82" r="9" fill="#ffd21f"/>`,
  sleuth: `<path d="M52 92q80-36 160 0-8 14-80 12T52 92z" fill="#8a5a34" stroke="${D}" stroke-width="5"/><path d="M80 78q6-52 52-52t52 52q-52 14-104 0z" fill="#b57a48" stroke="${D}" stroke-width="5"/><path d="M80 74q52 14 104 0" fill="none" stroke="#7b2d43" stroke-width="10"/>`,
  crown: `<path d="M78 90V38l28 24 26-34 26 34 28-24v52z" fill="#ffd21f" stroke="${D}" stroke-width="5" stroke-linejoin="round"/>`,
  woolly: `<path d="M66 98q-4-68 66-68t66 68z" fill="#e8476a" stroke="${D}" stroke-width="5"/><rect x="58" y="84" width="148" height="24" rx="12" fill="#fff" stroke="${D}" stroke-width="5"/><circle cx="132" cy="26" r="17" fill="#fff" stroke="${D}" stroke-width="5"/>`,
  antenna: `<path d="M132 44V14" stroke="${D}" stroke-width="7"/><circle cx="132" cy="12" r="12" fill="#ff5fa8" stroke="${D}" stroke-width="5"/><rect x="70" y="42" width="124" height="28" rx="10" fill="#9fd4e6" stroke="${D}" stroke-width="5"/>`,
  leaf: `<path d="M132 62C100 40 104 10 132 2c28 8 32 38 0 60z" fill="#4fbf57" stroke="${D}" stroke-width="5"/><path d="M132 60V20" stroke="${D}" stroke-width="4"/>`,
};
export const ACTORS = {
  'juno-applewick': { name: 'Juno Applewick', skin: '#8d5a3b', hair: 'curls', tint: '#2a1a1a', shirt: '#ff8a3d', back: '#ffd66b' },
  'otto-bramblefinch': { name: 'Otto Bramblefinch', skin: '#f2c9a0', hair: 'grey', tint: '#d9d5e2', shirt: '#2c7fb8', back: '#9fdcf5', specs: true, tache: '#c7c2d2' },
  'mimi-starfoxglove': { name: 'Mimi Starfoxglove', skin: '#f6d3b8', hair: 'buns', tint: '#c2452d', shirt: '#7350ff', back: '#ffc2d6', freckles: true },
  'theo-quillwhistle': { name: 'Theo Quillwhistle', skin: '#5f3b28', hair: 'short', tint: '#17110f', shirt: '#1f9e6e', back: '#c9f0b8' },
  'dot-marigoldby': { name: 'Dot Marigoldby', skin: '#d9a273', hair: 'long', tint: '#4a2a1a', shirt: '#e8476a', back: '#d9ccff' },
  'baxter-plumwobble': { name: 'Baxter Plumwobble', skin: '#eebd95', hair: 'bob', tint: '#e0a53a', shirt: '#24a6a0', back: '#ffd9b0', specs: true },
};
export function head(key, hat = 'none') {
  const a = ACTORS[key];
  return `${a.hair === 'long' || a.hair === 'bob' ? HAIR[a.hair](a.tint) : ''}<path d="M112 196h40v44h-40z" fill="${a.skin}"/><path d="M112 206q20 14 40 0v10q-20 14-40 0z" fill="#0002"/>
${['curls', 'buns'].includes(a.hair) ? HAIR[a.hair](a.tint) : ''}<circle cx="66" cy="142" r="13" fill="${a.skin}"/><circle cx="198" cy="142" r="13" fill="${a.skin}"/><path d="M70 124c0-34 26-54 62-54s62 20 62 54c0 50-26 86-62 86s-62-36-62-86z" fill="${a.skin}"/>
${a.hair === 'curls' ? `<g fill="${a.tint}"><circle cx="96" cy="76" r="19"/><circle cx="126" cy="66" r="20"/><circle cx="158" cy="72" r="19"/></g>` : ''}${['short', 'grey'].includes(a.hair) ? HAIR[a.hair](a.tint) : ''}${['long', 'bob', 'buns'].includes(a.hair) ? `<path d="M68 126c2-44 30-62 64-62s62 18 64 62c-20-8-38-22-46-38-18 20-50 34-82 38z" fill="${a.tint}"/>` : ''}
<circle cx="106" cy="138" r="12" fill="#fff"/><circle cx="158" cy="138" r="12" fill="#fff"/><circle cx="108" cy="139" r="7.5" fill="${D}"/><circle cx="160" cy="139" r="7.5" fill="${D}"/><circle cx="111" cy="136" r="2.6" fill="#fff"/><circle cx="163" cy="136" r="2.6" fill="#fff"/>
<path d="M92 118q14-9 26-2M146 116q14-7 26 2" fill="none" stroke="${a.tint}" stroke-width="5" stroke-linecap="round"/><path d="M128 150q5 9 12 1" fill="none" stroke="#0005" stroke-width="4" stroke-linecap="round"/>
<ellipse cx="90" cy="160" rx="11" ry="7" fill="#ff5f6d" opacity=".35"/><ellipse cx="174" cy="160" rx="11" ry="7" fill="#ff5f6d" opacity=".35"/>
<path d="M110 172q22 24 46-1z" fill="#8a2140" stroke="${D}" stroke-width="3" stroke-linejoin="round"/><path d="M115 173q18 8 36 0l-3 5q-14 5-30 0z" fill="#fff"/>
${a.tache ? `<path d="M132 164c-14-10-34-2-38 10 14 4 30 2 38-4 8 6 24 8 38 4-4-12-24-20-38-10z" fill="${a.tache}"/>` : ''}${a.freckles ? `<g fill="#b5653f"><circle cx="92" cy="154" r="2.4"/><circle cx="100" cy="158" r="2.4"/><circle cx="166" cy="158" r="2.4"/><circle cx="174" cy="153" r="2.4"/></g>` : ''}
${a.specs ? `<g fill="none" stroke="${D}" stroke-width="5"><circle cx="106" cy="138" r="21"/><circle cx="158" cy="138" r="21"/><path d="M127 136q5-4 10 0"/></g>` : ''}${HATS[hat]}`;
}
export const portrait = (key) => { const a = ACTORS[key]; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 264 264" width="264" height="264"><rect width="264" height="264" fill="${a.back}"/><circle cx="132" cy="120" r="112" fill="#fff" opacity=".35"/><path d="M34 264c4-44 44-52 98-52s94 8 98 52z" fill="${a.shirt}"/>${head(key)}</svg>`; };

const at = (x, y, s, body, turn = 0) => `<g transform="translate(${x} ${y}) scale(${s}) rotate(${turn} 132 132)">${body}</g>`;
const bust = (key, hat, coat) => `<path d="M34 270c4-48 44-58 98-58s94 10 98 58z" fill="${coat}" stroke="${D}" stroke-width="5"/>${head(key, hat)}`;
const stars = (n, w, h, c = '#fff') => Array.from({ length: n }, (_, i) => `<circle cx="${(i * 97 + 31) % w}" cy="${(i * i * 37 + 19) % h}" r="${1.2 + (i % 3)}" fill="${c}" opacity="${0.5 + (i % 4) / 8}"/>`).join('');
const hill = (y, c, w = 400, h = 600) => `<path d="M0 ${y}q${w / 4} ${-46} ${w / 2} 0t${w / 2} 0V${h}H0z" fill="${c}"/>`;
const flakes = (n, w, h) => Array.from({ length: n }, (_, i) => `<circle cx="${(i * 71 + 13) % w}" cy="${(i * 53 + 29) % h}" r="${2 + (i % 4)}" fill="#fff" opacity=".9"/>`).join('');
const tree = (x, y, s, c = '#2f8f5b') => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-7" y="0" width="14" height="34" fill="#7a4a2c"/><path d="M0-90L38-30H20L48 10H-48L-20-30H-38z" fill="${c}"/></g>`;

// sky: two colours. back: what's behind the people. cast: who stands where. The same scene makes the poster and the clip.
export const FILMS = {
  'moon-bakery': { title: ['The Moon', 'Bakery'], ink: '#ffe9a8', sky: ['#1b1150', '#6a3fc4'], cast: [['juno-applewick', 'chef', '#fff'], ['otto-bramblefinch', 'none', '#ffb347']],
    back: (w, h) => `${stars(46, w, h * 0.8)}<circle cx="${w / 2}" cy="${h * 0.42}" r="${Math.min(w, h) * 0.42}" fill="#fff" opacity=".12"/><circle cx="${w / 2}" cy="${h * 0.42}" r="${Math.min(w, h) * 0.35}" fill="#ffe28a"/><g fill="#f0b94f" opacity=".6"><circle cx="${w * 0.4}" cy="${h * 0.34}" r="18"/><circle cx="${w * 0.62}" cy="${h * 0.5}" r="26"/><circle cx="${w * 0.52}" cy="${h * 0.3}" r="10"/></g>${hill(h * 0.86, '#3a1f86', w, h)}`,
    front: (w, h) => `<g transform="translate(${w * 0.5} ${h * 0.9})"><rect x="${-w * 0.34}" y="-14" width="${w * 0.68}" height="60" rx="10" fill="#c9793f" stroke="${D}" stroke-width="4"/>${[-90, -30, 30, 90].map((x) => `<path d="M${x - 24}-14q24-34 48 0z" fill="#f2c27b" stroke="${D}" stroke-width="4"/><path d="M${x - 8}-24l6 8m6-10l6 10" stroke="#b5713a" stroke-width="3"/>`).join('')}</g>` },
  'robot-picnic': { title: ['Robot', 'Picnic'], ink: '#fff', sky: ['#38bdf2', '#d7f7ff'], cast: [['theo-quillwhistle', 'antenna', '#b8c6d6'], ['mimi-starfoxglove', 'none', '#ffcf3f']],
    back: (w, h) => `<circle cx="${w * 0.82}" cy="${h * 0.2}" r="34" fill="#ffd21f"/><g fill="#fff"><ellipse cx="${w * 0.2}" cy="${h * 0.34}" rx="48" ry="17"/><ellipse cx="${w * 0.28}" cy="${h * 0.31}" rx="30" ry="18"/><ellipse cx="${w * 0.75}" cy="${h * 0.42}" rx="44" ry="14"/></g>${hill(h * 0.68, '#7ccf5a', w, h)}${hill(h * 0.78, '#4fae47', w, h)}${tree(w * 0.1, h * 0.7, 0.9)}${tree(w * 0.92, h * 0.68, 1.1)}`,
    front: (w, h) => `<path d="M${w * 0.12} ${h * 0.93}l${w * 0.12}-${h * 0.07}h${w * 0.52}l${w * 0.12} ${h * 0.07}z" fill="#ff5f6d" stroke="${D}" stroke-width="4"/><path d="M${w * 0.3} ${h * 0.93}l${w * 0.05}-${h * 0.07}h${w * 0.07}l-${w * 0.02} ${h * 0.07}zM${w * 0.56} ${h * 0.93}l-${w * 0.01}-${h * 0.07}h${w * 0.08}l${w * 0.05} ${h * 0.07}z" fill="#fff"/><circle cx="${w * 0.5}" cy="${h * 0.885}" r="16" fill="#8ee53f" stroke="${D}" stroke-width="4"/>` },
  'captain-puddle': { title: ['Captain', 'Puddle'], ink: '#fff', sky: ['#2563b8', '#8fd6f2'], cast: [['mimi-starfoxglove', 'sailor', '#1d4fa8'], ['baxter-plumwobble', 'none', '#ffd21f']],
    back: (w, h) => `<g stroke="#cfeeff" stroke-width="4" stroke-linecap="round" opacity=".8">${Array.from({ length: 26 }, (_, i) => `<path d="M${(i * 61) % w} ${(i * 47) % (h * 0.7)}l-7 20"/>`).join('')}</g><path d="M${w * 0.5} ${h * 0.14}v${h * 0.6}" stroke="#6b4326" stroke-width="9"/><path d="M${w * 0.5 - 150} ${h * 0.34}q150-${h * 0.3} 300 0-37-20-75 0-37-20-75 0-37-20-75 0-37-20-75 0z" fill="#ff5fa8" stroke="${D}" stroke-width="5"/>${hill(h * 0.8, '#1b4f9c', w, h)}`,
    front: (w, h) => `<path d="M${w * 0.14} ${h * 0.82}h${w * 0.72}q-${w * 0.06} ${h * 0.11}-${w * 0.18} ${h * 0.11}h-${w * 0.36}q-${w * 0.12} 0-${w * 0.18}-${h * 0.11}z" fill="#ffb000" stroke="${D}" stroke-width="5"/><path d="M0 ${h * 0.9}q${w / 16}-16 ${w / 8} 0t${w / 8} 0 ${w / 8} 0 ${w / 8} 0 ${w / 8} 0 ${w / 8} 0 ${w / 8} 0 ${w / 8} 0V${h}H0z" fill="#3fa9e0"/>` },
  'sock-mystery': { title: ['The Great', 'Sock Mystery'], ink: '#ffe14d', sky: ['#2c1b3d', '#b5476a'], cast: [['dot-marigoldby', 'sleuth', '#c9955a'], ['theo-quillwhistle', 'none', '#4f7fd9']],
    back: (w, h) => `<circle cx="${w * 0.5}" cy="${h * 0.44}" r="${Math.min(w, h) * 0.45}" fill="#ffe14d" opacity=".25"/><path d="M0 ${h * 0.2}q${w / 2} 50 ${w} 0" fill="none" stroke="#fff" stroke-width="4"/>${[0.1, 0.28, 0.46, 0.64, 0.82].map((x, i) => `<g transform="translate(${w * x} ${h * 0.2 + 12 + 34 * Math.sin(Math.PI * x)}) rotate(${i % 2 ? 6 : -6})"><path d="M0 0h26v38l22 12q6 16-10 18L4 52z" fill="${['#31d0ff', '#8ee53f', '#ff7a1f', '#a24dff', '#ff5fa8'][i]}" stroke="${D}" stroke-width="4" stroke-linejoin="round"/><path d="M0 12h26" stroke="#fff" stroke-width="6"/></g>`).join('')}${hill(h * 0.88, '#1e1230', w, h)}`,
    front: (w, h) => `<g transform="translate(${w * 0.5} ${h * 0.86})"><circle r="32" fill="#cdeeff" opacity=".85" stroke="${D}" stroke-width="8"/><path d="M22 24l34 34" stroke="${D}" stroke-width="14" stroke-linecap="round"/></g>` },
  'snow-dragon': { title: ['Snow Day', 'for Dragons'], ink: '#fff', sky: ['#5b7fd6', '#e3f1ff'], cast: [['juno-applewick', 'woolly', '#2c7fb8'], ['dot-marigoldby', 'woolly', '#7350ff']],
    back: (w, h) => `${hill(h * 0.6, '#c4dcf7', w, h)}${tree(w * 0.12, h * 0.62, 1, '#3f7f86')}${tree(w * 0.88, h * 0.6, 1.2, '#3f7f86')}<g transform="translate(${w * 0.5} ${h * 0.4})"><path d="M-96 70C-110-10-60-70 0-70S110-10 96 70z" fill="#59c26b" stroke="${D}" stroke-width="5"/><path d="M-40-62l-14-34 30 16zM40-62l14-34-30 16z" fill="#ffd21f" stroke="${D}" stroke-width="5" stroke-linejoin="round"/><circle cx="-32" cy="-22" r="17" fill="#fff" stroke="${D}" stroke-width="4"/><circle cx="32" cy="-22" r="17" fill="#fff" stroke="${D}" stroke-width="4"/><circle cx="-29" cy="-20" r="8" fill="${D}"/><circle cx="35" cy="-20" r="8" fill="${D}"/><path d="M-34 14q34 26 68 0" fill="none" stroke="${D}" stroke-width="6" stroke-linecap="round"/></g>${hill(h * 0.8, '#fff', w, h)}`,
    front: (w, h) => `${flakes(40, w, h)}${hill(h * 0.93, '#eef6ff', w, h)}` },
  'tall-tree': { title: ['Up the Very', 'Tall Tree'], ink: '#fff6cc', sky: ['#ff9a5a', '#ffe3a3'], cast: [['baxter-plumwobble', 'leaf', '#4fbf57'], ['juno-applewick', 'none', '#e8476a'], ['otto-bramblefinch', 'none', '#8a5a34']],
    back: (w, h) => `<circle cx="${w * 0.5}" cy="${h * 0.3}" r="80" fill="#fff2b8" opacity=".8"/>${hill(h * 0.76, '#d9803f', w, h)}<path d="M${w * 0.5 - 46} ${h}q26-${h * 0.5} 8-${h}h76q-18 ${h * 0.5} 8 ${h}z" fill="#8a5230" stroke="${D}" stroke-width="5"/><g fill="#3f9e54" stroke="${D}" stroke-width="5"><ellipse cx="${w * 0.24}" cy="${h * 0.1}" rx="96" ry="46"/><ellipse cx="${w * 0.78}" cy="${h * 0.12}" rx="104" ry="50"/><ellipse cx="${w * 0.5}" cy="${h * 0.03}" rx="130" ry="50"/></g>`,
    front: (w, h) => `${hill(h * 0.94, '#8f4a24', w, h)}` },
  // Never shown to her: these three are here to prove it.
  'not-yet': { title: ['Not Looked', 'At Yet'], ink: '#fff', sky: ['#444', '#999'], cast: [['theo-quillwhistle', 'crown', '#777']], back: () => '', front: () => '' },
};
const defs = (sky) => `<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient><linearGradient id="d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient></defs>`;
const place = (f, w, h) => {
  const n = f.cast.length, s = (n > 2 ? 0.62 : 0.8) * (w / 400) * (h < w ? 0.72 : 1);
  return f.cast.map(([who, hat, coat], i) => ({ who, x: w * ((i + 0.5) / n) * (n > 1 ? 0.86 : 1) + (n > 1 ? w * 0.07 : 0) - 132 * s, y: h * 0.9 - 262 * s, s, body: bust(who, hat, coat) }));
};
export function poster(key) {
  const f = FILMS[key], w = 400, h = 600;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${defs(f.sky)}<rect width="${w}" height="${h}" fill="url(#s)"/>${f.back(w, h)}${place(f, w, h).map((p, i) => at(p.x, p.y, p.s, p.body, i % 2 ? 4 : -4)).join('')}${f.front(w, h)}<rect width="${w}" height="190" fill="url(#d)"/>${f.title.map((t, i) => `<text x="200" y="${66 + i * 56}" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="${t.length > 10 ? 50 : 58}" fill="${f.ink}" stroke="${D}" stroke-width="10" paint-order="stroke" stroke-linejoin="round">${t}</text>`).join('')}</svg>`;
}
export function scene(key) { const f = FILMS[key]; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" width="640" height="360">${defs(f.sky)}<rect width="640" height="360" fill="url(#s)"/>${f.back(640, 360)}${f.front(640, 360)}</svg>`; }
export const people = (key) => place(FILMS[key], 640, 360).map((p) => ({ who: p.who, x: p.x, y: p.y, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -10 264 284" width="${Math.round(264 * p.s)}" height="${Math.round(284 * p.s)}">${p.body}</svg>` }));
