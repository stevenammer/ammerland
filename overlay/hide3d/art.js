// Every drawing in the game: Dab, Hoot, the sticker badges and the sky behind each room.
// All original, all vector, so nothing has to be downloaded or scaled.

const INK = '#2b1c48';
let uid = 0;

const star = (x, y, r, fill, extra = '') => {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, k = i % 2 ? r * 0.48 : r;
    d += `${i ? 'L' : 'M'}${(x + Math.cos(a) * k).toFixed(1)} ${(y + Math.sin(a) * k).toFixed(1)}`;
  }
  return `<path d="${d}Z" fill="${fill}" stroke-linejoin="round" ${extra}/>`;
};

function paintDef(id, { c1, c2, pat }) {
  const dot = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c2}"/>`;
  const inner = {
    plain: '',
    stripes: `<rect width="8" height="20" fill="${c2}"/>`,
    dots: dot(5, 5, 4) + dot(15, 15, 4),
    checks: `<rect width="10" height="10" fill="${c2}"/><rect x="10" y="10" width="10" height="10" fill="${c2}"/>`,
    stars: star(6, 6, 5.5, c2) + star(15, 15, 3.5, c2),
    waves: `<path d="M0 6q5-5 10 0t10 0M0 16q5-5 10 0t10 0" fill="none" stroke="${c2}" stroke-width="3.5"/>`,
  }[pat] || '';
  return `<pattern id="${id}" width="20" height="20" patternUnits="userSpaceOnUse"><rect width="20" height="20" fill="${c1}"/>${inner}</pattern>`;
}

// Dab the chameleon, in whatever paint she picked. mood: cheer | oops | wink | calm. Drawn in a 120 x 140 box.
export function dab(look, mood = 'cheer') {
  const id = `p${++uid}`;
  const skin = `fill="url(#${id})" stroke="${INK}" stroke-width="4" stroke-linejoin="round"`;
  const rope = (d, w) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w + 7}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="url(#${id})" stroke-width="${w}" stroke-linecap="round"/>`;
  const foot = (x, y) => `<ellipse cx="${x - 6}" cy="${y}" rx="8" ry="5.5" transform="rotate(25 ${x - 6} ${y})" ${skin}/><ellipse cx="${x + 6}" cy="${y}" rx="8" ry="5.5" transform="rotate(-25 ${x + 6} ${y})" ${skin}/>`;
  const up = mood === 'cheer';
  const front = up ? rope('M50 96Q30 100 20 86', 10) + foot(19, 83) : rope('M52 98Q40 108 44 122', 10) + foot(44, 126);
  const eye = mood === 'calm' || mood === 'wink'
    ? `<path d="M30 64q11-13 22 0" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`
    : `<circle cx="41" cy="62" r="10.5" fill="#fff" stroke="${INK}" stroke-width="2.5"/><circle cx="39" cy="63" r="6" fill="${INK}"/><circle cx="41.5" cy="60" r="2.3" fill="#fff"/>`;
  const mouth = {
    cheer: `<path d="M10 79q16 17 38 3z" fill="#7a1f4e" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>`,
    oops: `<path d="M10 79q16 9 36 2" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><path d="M16 83q-12 16 0 22t10-8" fill="none" stroke="#ff7aa8" stroke-width="6" stroke-linecap="round"/>`,
    wink: `<path d="M10 79q18 14 40 0" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/>`,
    calm: `<path d="M11 80q17 7 36 1" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`,
  }[mood];
  return `<svg viewBox="0 0 120 140" aria-hidden="true"><defs>${paintDef(id, look)}</defs>
${rope('M90 82C112 84 118 112 101 121C86 129 75 112 85 104C93 99 102 108 95 113', 11)}
${rope('M84 98Q96 108 90 122', 10)}${foot(90, 126)}
<g ${skin}><circle cx="62" cy="50" r="7"/><circle cx="76" cy="53" r="7"/><circle cx="89" cy="61" r="6.5"/></g>
<ellipse cx="68" cy="81" rx="33" ry="28" ${skin}/>
<path d="M7 76C8 62 20 52 32 47C36 30 50 15 62 18C74 24 70 44 66 60C70 80 54 96 36 92C20 90 9 86 7 76Z" ${skin}/>
${front}
<circle cx="41" cy="63" r="19" ${skin}/>${eye}
<path d="M70 62q14 2 20 14" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".55"/>
<ellipse cx="60" cy="79" rx="6" ry="4.5" fill="#ff5f8f" opacity=".6"/><circle cx="15" cy="72" r="2.2" fill="${INK}"/>${mouth}</svg>`;
}

// Hoot. mood: shock (she won) | proud (found her) | peek. hat: the room he dressed up for.
const HATS = {
  pantry: `<path d="M38 24c-14-2-12-20 3-18 3-12 24-12 29-2 14-7 27 8 12 18z" fill="#fff" stroke="${INK}" stroke-width="3.5"/><path d="M40 24h40v9H40z" fill="#fff" stroke="${INK}" stroke-width="3.5"/>`,
  studio: `<path d="M26 30c2-18 52-24 68-8-10 10-50 14-68 8z" fill="#e8484f" stroke="${INK}" stroke-width="3.5"/><path d="M62 12l5-9" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`,
  market: `<ellipse cx="60" cy="28" rx="44" ry="9" fill="#ffd257" stroke="${INK}" stroke-width="3.5"/><path d="M40 27c0-24 40-24 40 0z" fill="#ffd257" stroke="${INK}" stroke-width="3.5"/><path d="M41 23h38" stroke="#e8484f" stroke-width="6"/>`,
  train: `<path d="M36 28V12q24-10 48 0v16z" fill="#3f86e8" stroke="${INK}" stroke-width="3.5"/><path d="M32 29h56" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>${star(60, 17, 7, '#ffd23f')}`,
  theater: `<path d="M38 30V13q22-8 44 0v17z" fill="#c22f45" stroke="${INK}" stroke-width="3.5"/><path d="M40 24h40" stroke="#ffc23c" stroke-width="5"/>`,
  lab: `<path d="M24 30h72" stroke="#3a3350" stroke-width="7"/><circle cx="46" cy="24" r="12" fill="#8ee53f" stroke="${INK}" stroke-width="4"/><circle cx="74" cy="24" r="12" fill="#8ee53f" stroke="${INK}" stroke-width="4"/>`,
};
export function hoot(mood = 'peek', hat = '') {
  const shock = mood === 'shock';
  const eye = (x) => `<circle cx="${x}" cy="56" r="${shock ? 20 : 18}" fill="#fff" stroke="#7a4fe0" stroke-width="5"/>${mood === 'proud'
    ? `<path d="M${x - 9} 59q9-13 18 0" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`
    : `<circle cx="${x + (shock ? 0 : 3)}" cy="58" r="${shock ? 5 : 9}" fill="${INK}"/><circle cx="${x + (shock ? 2 : 6)}" cy="54" r="${shock ? 1.8 : 3}" fill="#fff"/>`}`;
  const wing = (side) => {
    const x = 60 + side * 44, up = mood !== 'peek';
    return `<ellipse cx="${x}" cy="${up && shock ? 58 : 80}" rx="11" ry="25" transform="rotate(${shock ? side * 40 : side * 18} ${x} ${shock ? 58 : 80})" fill="#7a4d33" stroke="${INK}" stroke-width="4"/>`;
  };
  return `<svg viewBox="0 0 120 130" aria-hidden="true">${wing(-1)}${wing(1)}
<path d="M24 24l18 12q18-7 36 0l18-12-3 30c8 14 8 36-2 48-7 10-20 18-31 18s-24-8-31-18c-10-12-10-34-2-48z" fill="#a9714b" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
<ellipse cx="60" cy="92" rx="23" ry="24" fill="#f7dfb4"/><path d="M50 86l4 5 4-5M62 86l4 5 4-5M56 99l4 5 4-5" fill="none" stroke="#a9714b" stroke-width="3" stroke-linecap="round"/>
${eye(41)}${eye(79)}<path d="M53 68h14L60 ${shock ? 86 : 80}z" fill="#ffc23c" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
<ellipse cx="46" cy="121" rx="11" ry="6" fill="#ffc23c" stroke="${INK}" stroke-width="3"/><ellipse cx="74" cy="121" rx="11" ry="6" fill="#ffc23c" stroke="${INK}" stroke-width="3"/>
${HATS[hat] || ''}${shock ? `<path d="M7 30l9 8M113 30l-9 8M3 50h11M117 50h-11" stroke="#ffd23f" stroke-width="5" stroke-linecap="round"/>` : ''}</svg>`;
}

// ---------- sticker badges ----------
const W = '#fff';
const line = (d, color = INK, w = 5) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const shape = (d, fill, w = 3.5) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"/>`;
const dot = (x, y, r, fill, stroke = true) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"${stroke ? ` stroke="${INK}" stroke-width="3"` : ''}/>`;
const mini = (x, y, s, look, mood) => dab(look, mood).replace('<svg ', `<svg x="${x}" y="${y}" width="${s}" height="${s * 1.17}" `);
const L = (c1, c2 = c1, pat = 'plain') => ({ c1, c2, pat });

// [background top, background bottom, picture in a 100 x 100 box]
const BADGES = {
  first: () => ['#ffb13f', '#ff5fa8', shape('M20 82L40 36l26 26z', '#ffd23f') + line('M30 60l20 14M36 47l24 24', '#e8484f', 4) + line('M52 40q2-18 18-20M62 52q14-12 24-4', W, 5) + star(76, 34, 8, '#8ee53f') + star(44, 20, 7, W) + dot(80, 66, 5, '#31c8ff') + dot(62, 14, 4, W, false) + dot(84, 20, 3, '#ffd23f', false)],
  vanish: () => ['#7fd8ff', '#6a5cf0', shape('M24 66c-12-2-10-20 3-19-2-16 20-22 27-10 8-14 30-6 26 9 14-2 16 20 2 22 2 12-18 16-24 7-8 10-26 6-24-4-4 2-9 0-10-5z', W) + `<ellipse cx="42" cy="54" rx="4" ry="6" fill="${INK}"/><ellipse cx="60" cy="54" rx="4" ry="6" fill="${INK}"/>` + line('M44 66q7 6 14 0', INK, 3.5) + star(80, 26, 9, '#ffd23f') + star(20, 30, 6, '#ffd23f') + line('M14 84h22M28 92h26', W, 4)],
  three: () => ['#8a63d2', '#3b1d8f', shape('M18 70V34l18 17 14-29 14 29 18-17v36z', '#ffd23f') + shape('M18 70h64v12H18z', '#ffb52e') + dot(18, 32, 5, '#ff6fae') + dot(50, 20, 6, '#31c8ff') + dot(82, 32, 5, '#8ee53f') + dot(50, 62, 6, '#e8484f') + dot(32, 62, 4, W) + dot(68, 62, 4, W)],
  color: () => ['#2a2250', '#5b2fc0', line('M16 82q34-60 68 0', '#ff5f8f', 8) + line('M25 84q25-44 50 0', '#ffd23f', 8) + line('M34 86q16-28 32 0', '#31c8ff', 8) + shape('M50 14l22 34H28z', '#d5faff') + line('M50 14v34', '#8fd3ff', 3) + star(80, 24, 7, W) + star(20, 28, 5, W)],
  eagle: () => ['#8ee53f', '#119b8a', dot(42, 42, 25, '#d5faff') + `<circle cx="42" cy="42" r="25" fill="none" stroke="#ffc23c" stroke-width="7"/>` + shape('M58 62l8-8 22 22-9 9z', '#8d5a3b') + mini(27, 22, 30, L('#ff6fae'), 'wink')],
  quick: () => ['#ff8a3d', '#c22f45', shape('M50 10c18 12 22 36 14 58H36c-8-22-4-46 14-58z', W) + dot(50, 36, 10, '#31c8ff') + shape('M36 50L20 72l18-4zM64 50l16 22-18-4z', '#e8484f') + shape('M40 70q10 30 20 0z', '#ffd23f') + line('M16 24v14M84 18v18M12 48v8', W, 4)],
  stripe: () => ['#31c8ff', '#2a5ae8', `<g opacity=".9">${line('M8 20h84M8 40h84M8 60h84M8 80h84', W, 9)}</g>` + mini(20, 13, 62, L('#2a5ae8', '#ffffff', 'stripes'), 'wink')],
  dot: () => ['#ff6fae', '#a267ff', shape('M50 12c24 8 30 40 34 74-20-8-48-8-68 0 4-34 10-66 34-74z', '#8a63d2') + [[34, 38], [62, 30], [50, 52], [28, 64], [70, 58], [44, 72], [66, 76]].map(([x, y]) => dot(x, y, 5, '#ffd23f', false)).join('') + mini(31, 10, 38, L('#ffffff'), 'wink')],
  nose: () => ['#c98b55', '#8d5a3b', line('M6 70h88M6 86h88M30 70v16M68 70v16M50 86v14', '#f4d9b8', 3) + `<ellipse cx="50" cy="66" rx="36" ry="17" fill="#c98b55" stroke="${INK}" stroke-width="3.500" stroke-dasharray="6 5"/>` + `<ellipse cx="38" cy="62" rx="9" ry="10" fill="#fff" stroke="${INK}" stroke-width="3"/><ellipse cx="62" cy="62" rx="9" ry="10" fill="#fff" stroke="${INK}" stroke-width="3"/>` + dot(39, 63, 4.5, INK, false) + dot(63, 63, 4.5, INK, false) + star(50, 28, 11, '#ffd23f') + line('M28 34l-8-6M72 34l8-6', W, 4)],
  moon: () => ['#3b2a80', '#140c3a', shape('M62 14a36 36 0 1 0 24 56 30 30 0 0 1-24-56z', '#ffe58a') + line('M40 46q6-7 12 0', INK, 3.5) + line('M38 62q9 6 16-2', INK, 3.5) + star(22, 22, 8, W) + star(82, 34, 6, W) + star(18, 76, 4, W)],
  legend: () => ['#35d0e0', '#2f9a52', line('M50 50C36 28 12 32 12 50s24 22 38 0 38-18 38 0-24 22-38 0', INK, 15) + line('M50 50C36 28 12 32 12 50s24 22 38 0 38-18 38 0-24 22-38 0', '#ffd23f', 8) + star(30, 22, 8, W) + star(70, 78, 8, W) + star(78, 24, 5, W)],
  hall: () => ['#ff5f8f', '#7a2fc0', shape('M32 18h36v22c0 24-36 24-36 0z', '#ffd23f') + line('M32 26H18c0 16 10 20 18 18M68 26h14c0 16-10 20-18 18', '#ffc23c', 7) + shape('M44 56h12v18H44z', '#ffb52e') + shape('M30 74h40v12H30z', '#8a63d2') + star(50, 34, 10, W) + star(16, 66, 6, W) + star(86, 64, 6, W)],
  cape: () => ['#19c37d', '#0b6fb8', shape('M30 32c14-10 28-10 40 0l20 54c-26-14-54-14-80 0z', '#8ee53f') + [[30, 62], [50, 70], [70, 60], [42, 52], [62, 48]].map(([x, y]) => dot(x, y, 4.5, '#ffd23f', false)).join('') + mini(28, 8, 44, L('#3fae5a', '#8ed24f', 'waves'), 'cheer')],
  ghost: () => ['#a5b8ff', '#5a4ad0', shape('M24 84V46c0-36 52-36 52 0v38l-9-8-9 8-8-8-8 8-9-8z', W) + [[34, 34], [62, 32], [66, 58], [34, 62], [50, 70]].map(([x, y]) => dot(x, y, 5.5, '#ff6fae', false)).join('') + `<ellipse cx="41" cy="47" rx="5" ry="7" fill="${INK}"/><ellipse cx="59" cy="47" rx="5" ry="7" fill="${INK}"/>` + line('M44 60q6 6 12 0', INK, 3.5)],
  pocket: () => ['#140c3a', '#5b2fc0', `<ellipse cx="50" cy="66" rx="38" ry="20" fill="#35d0e0" stroke="${INK}" stroke-width="3.5"/><ellipse cx="50" cy="66" rx="27" ry="13" fill="#7a4fe0"/><ellipse cx="50" cy="66" rx="15" ry="7" fill="${INK}"/>` + mini(29, 6, 42, L('#ff9330'), 'cheer') + star(18, 28, 7, W) + star(84, 34, 6, '#ffd23f')],
  trail: () => ['#ffd257', '#ff7a1f', [[24, 80, -20], [42, 66, 25], [34, 46, -15], [56, 36, 40], [70, 18, 15]].map(([x, y, r]) => `<g transform="translate(${x} ${y}) rotate(${r})"><ellipse rx="8" ry="11" fill="${INK}"/><circle cx="-6" cy="-13" r="3.200" fill="${INK}"/><circle cx="1" cy="-15" r="3.200" fill="${INK}"/><circle cx="8" cy="-12" r="3.200" fill="${INK}"/></g>`).join('') + star(78, 70, 12, W)],
};

export function badge(key, locked = false) {
  const [a, b, picture] = (BADGES[key] || BADGES.first)();
  const id = `b${++uid}`;
  let edge = '';
  for (let i = 0; i < 18; i++) {
    const t = (i / 18) * Math.PI * 2;
    edge += `<circle cx="${(60 + Math.cos(t) * 50).toFixed(1)}" cy="${(60 + Math.sin(t) * 50).toFixed(1)}" r="10" fill="#fff"/>`;
  }
  return `<svg class="badge${locked ? ' locked' : ''}" viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient><clipPath id="${id}c"><circle cx="60" cy="60" r="46"/></clipPath></defs>
${edge}<circle cx="60" cy="60" r="52" fill="#fff"/><circle cx="60" cy="60" r="46" fill="url(#${id})"/><g clip-path="url(#${id}c)"><g transform="translate(14 14) scale(.92)">${picture}</g><path d="M14 52C22 16 76 6 100 32 70 24 34 32 14 52z" fill="#fff" opacity=".22"/></g>
<circle cx="60" cy="60" r="46" fill="none" stroke="${INK}" stroke-width="2.5"/></svg>`;
}

// ---------- the world outside each room ----------
const cloud = (x, y, s, o = 0.9) => `<g transform="translate(${x} ${y}) scale(${s})" opacity="${o}"><ellipse cx="0" cy="0" rx="70" ry="28" fill="#fff"/><circle cx="-24" cy="-16" r="28" fill="#fff"/><circle cx="20" cy="-22" r="36" fill="#fff"/></g>`;
const hills = (y, color, bumps) => `<path d="M0 800V${y}${bumps}V800z" fill="${color}"/>`;
const tree = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-6" y="-10" width="12" height="46" fill="#8d5a3b"/><circle cy="-34" r="34" fill="${c}"/><circle cx="-22" cy="-16" r="22" fill="${c}"/><circle cx="22" cy="-16" r="22" fill="${c}"/></g>`;
const many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');

// Still scenery is one drawing. Anything that moves is its own layer, so the tablet only slides it.
const still = (body) => `<svg viewBox="0 0 1280 800" preserveAspectRatio="none">${body}</svg>`;
const drift = (body, seconds = 90) => `<svg class="drift" style="animation-duration:${seconds}s" viewBox="0 0 2560 800" preserveAspectRatio="none">${body}<g transform="translate(1280 0)">${body}</g></svg>`;
const rise = (body, seconds = 18) => `<svg class="rise" style="animation-duration:${seconds}s" viewBox="0 0 1280 1600" preserveAspectRatio="none">${body}<g transform="translate(0 800)">${body}</g></svg>`;
const wave = (body, cls, delay = 0) => `<svg class="${cls}" style="animation-delay:${delay}s" viewBox="0 0 1280 800" preserveAspectRatio="none">${body}</svg>`;
const bubbles = (n, color) => many(n, (i) => `<circle cx="${(i * 211) % 1260 + 10}" cy="${(i * 137) % 800}" r="${5 + (i % 4) * 3}" fill="${color}" opacity=".75"/>`);
const stars = (n, from) => many(n, (i) => star(((i + from) * 397) % 1270 + 10, ((i + from) * 173) % 440 + 20, 4 + (i % 3) * 3, '#fff7c8'));
const balloon = (x, y, c) => `<ellipse cx="${x}" cy="${y}" rx="30" ry="38" fill="${c}"/><path d="M${x} ${y + 38}q-12 26 4 54" fill="none" stroke="#fff" stroke-width="2.500"/><ellipse cx="${x - 10}" cy="${y - 14}" rx="7" ry="11" fill="#fff" opacity=".5"/>`;
const sunny = (x, y) => `<circle cx="${x}" cy="${y}" r="86" fill="#fff6b0" opacity=".5"/><circle cx="${x}" cy="${y}" r="60" fill="#ffe27a"/>`;

const SKIES = {
  pantry: () => still(sunny(1150, 130)) + drift(cloud(180, 130, 1.1) + cloud(720, 220, 0.8, 0.7) + cloud(1060, 90, 1), 70)
    + still(hills(600, '#9ed86a', 'q200-110 420-20t440-10t420 20') + hills(690, '#6fc153', 'q260-80 520 0t760-10') + tree(80, 640, 1.5, '#3fae5a') + tree(1200, 620, 1.7, '#4fbf62') + tree(180, 700, 1, '#62bb47')),
  studio: () => drift(cloud(300, 160, 1) + cloud(900, 100, 1.2), 80) + wave(balloon(90, 250, '#ff6fae') + balloon(1190, 200, '#31c8ff'), 'bob') + wave(balloon(1110, 340, '#ffd23f') + balloon(180, 420, '#8ee53f'), 'bob', -2)
    + still(hills(670, '#c58af0', 'q300-90 600 0t680 0')) + rise(bubbles(12, '#fff')),
  market: () => still(sunny(1140, 130)) + drift(cloud(220, 120, 1.2) + cloud(800, 190, 0.9), 75)
    + still(hills(540, '#b9d8f0', 'l80 0v-90h90v50h70v-130h60l40-40 40 40v150h90v-60h120v60h300v-110h80v-50h60v160h250v20') + hills(650, '#7fc46a', 'q320-70 640 0t640 0'))
    + wave(balloon(110, 300, '#e8484f') + balloon(1180, 360, '#8a63d2'), 'bob') + wave(balloon(60, 470, '#ffd23f'), 'bob', -2.5),
  train: () => still(sunny(160, 140)) + drift(cloud(420, 140, 1) + cloud(1000, 90, 1.3), 30)
    + drift(hills(520, '#a9dcb4', 'q160-130 320 0t320 0t320 0t320 0'), 22) + drift(many(8, (i) => tree(i * 160 + 40, 640, 0.9 + (i % 3) * 0.25, i % 2 ? '#3fae5a' : '#62bb47')) + hills(700, '#4f9e55', 'h1280'), 6)
    + still(`<path d="M0 748h1280M0 776h1280" stroke="#6b4a3a" stroke-width="10"/>`) + drift(many(20, (i) => `<rect x="${i * 64}" y="738" width="20" height="50" fill="#8d5a3b"/>`), 3),
  theater: () => wave(stars(18, 0), 'twinkle') + wave(stars(18, 18), 'twinkle', -1.3)
    + still(`<path d="M0 0h150Q90 300 190 800H0zM1280 0h-150q60 300-40 800h190z" fill="#a3203a"/><path d="M40 0q-30 400 20 800M110 0q-50 380 20 800M1240 0q30 400-20 800M1170 0q50 380-20 800" fill="none" stroke="#7d1530" stroke-width="22"/>` + hills(690, '#2a1c52', 'q320-50 640 0t640 0')),
  lab: () => wave(stars(14, 3), 'twinkle') + still(`<path d="M0 800V560L190 360l60 40 40-30 180 300 150-90 130 110 180-220 90 40 60-50 200 300v40z" fill="#5a2c52"/><path d="M190 360l60 40 40-30 30 70-40-10-20 44-24-52-36 12z" fill="#ff7a1f"/><path d="M930 420l90 40 60-50 34 62-44-8-26 50-30-58-50 8z" fill="#ff9330"/>` + hills(700, '#3c1f48', 'q320-60 640 0t640 0'))
    + rise(bubbles(22, '#ffb13f'), 12),
  fort: () => still(`<circle cx="1120" cy="140" r="70" fill="#fff2a8"/><circle cx="1090" cy="122" r="62" fill="#6f80d4"/>`) + wave(stars(20, 2), 'twinkle') + wave(stars(16, 24), 'twinkle', -1.2)
    + drift(cloud(260, 200, 1.1, 0.5) + cloud(900, 120, 0.9, 0.45), 90) + still(hills(640, '#8c7fd6', 'q300-90 600 0t680 0') + hills(720, '#6a5bb8', 'q260-60 520 0t760-10')),
  cove: () => still(`<path d="M200 0L60 800h180L330 0zM620 0l-60 800h170L760 0zM1000 0l60 800h170L1130 0z" fill="#fff" opacity=".13"/>` + hills(690, '#e9cc8b', 'q260-70 520 0t760-10') + many(9, (i) => `<path d="M${40 + i * 150} 800q-30-70 0-130t0-120" fill="none" stroke="#2f9a52" stroke-width="16" stroke-linecap="round" opacity=".7"/>`))
    + rise(bubbles(24, '#e8fbff'), 14),
};

export function trophy(top) {
  const cup = top ? '#ffd23f' : '#cfd8e3', rim = top ? '#ffb52e' : '#a9b6cc';
  return `<svg class="trophy" viewBox="0 0 100 100" aria-hidden="true">${line('M30 24H14c0 18 10 24 20 22M70 24h16c0 18-10 24-20 22', rim, 8)}${shape('M28 14h44v26c0 30-44 30-44 0z', cup)}${shape('M43 60h14v18H43z', rim)}${shape('M28 76h44v14H28z', '#8a63d2')}${star(50, 36, 13, W)}${star(14, 70, 6, '#ff6fae')}${star(88, 68, 7, '#31c8ff')}</svg>`;
}

export function sky(id) {
  return (SKIES[id] || SKIES.pantry)();
}

// Little pictures of the gear, for the dressing-up tray.
const PIECES = {
  bow: '<path d="M50 50L16 28v44zM50 50l34-22v44z" fill="#ff5fa8"/><circle cx="50" cy="50" r="12" fill="#ffc93c"/>',
  antenna: '<path d="M38 84L28 34M62 84l10-50" fill="none"/><circle cx="27" cy="26" r="12" fill="#4ff0ff"/><circle cx="73" cy="26" r="12" fill="#4ff0ff"/><rect x="28" y="76" width="44" height="14" rx="7" fill="#8493b8"/>',
  visor: '<path d="M8 40h84v14H8z" fill="#4b5876"/><path d="M50 14l10 22 24 3-18 16 5 24-21-12-21 12 5-24-18-16 24-3z" fill="#ffc93c"/><circle cx="50" cy="47" r="10" fill="#fff"/>',
  wings: '<path d="M48 52C20 6 2 26 10 44s26 14 38 8zM52 52C80 6 98 26 90 44s-26 14-38 8z" fill="#ff7ac0"/><path d="M48 54C22 58 18 84 32 88s16-20 16-34zM52 54c26 4 30 30 16 34S52 68 52 54z" fill="#8f7bff"/>',
  beacon: '<path d="M30 70h40v16H30z" fill="#4b5876"/><circle cx="50" cy="50" r="20" fill="#4ff0ff"/><ellipse cx="50" cy="48" rx="42" ry="14" fill="none" stroke="#ffc93c" stroke-width="7"/>',
  jet: '<path d="M24 34q0-20 11-24 11 4 11 24v34H24zM54 34q0-20 11-24 11 4 11 24v34H54z" fill="#c9d6ea"/><path d="M24 34q0-20 11-24 11 4 11 24zM54 34q0-20 11-24 11 4 11 24z" fill="#ff5fa8"/><path d="M27 70h16l-8 24zM57 70h16l-8 24z" fill="#ffb02e"/>',
  crown: '<path d="M14 78V30l20 20 16-32 16 32 20-20v48z" fill="#ffc93c"/><circle cx="50" cy="62" r="7" fill="#ff5fa8"/><circle cx="28" cy="64" r="5" fill="#4ff0ff"/><circle cx="72" cy="64" r="5" fill="#4ff0ff"/>',
  plates: '<path d="M8 66q14-36 34-16-4 22-34 16zM32 56q18-40 36 0-18 14-36 0zM92 66Q78 30 58 50q4 22 34 16z" fill="#c9d6ea"/><path d="M42 34l8-24 8 24z" fill="#ff5fa8"/><circle cx="50" cy="78" r="12" fill="#4ff0ff"/>',
  glasses: '<path d="M28 72C2 52 8 30 20 32c6 0 8 8 8 8s2-8 8-8c12-2 18 20-8 40zM72 72C46 52 52 30 64 32c6 0 8 8 8 8s2-8 8-8c12-2 18 20-8 40z" fill="#ff5fa8"/><path d="M42 46h16" fill="none"/>',
  unicorn: '<path d="M50 6L30 88h40z" fill="#ffe14d"/><path d="M44.500 28h11l5 20h-21zM35 68h30l5 20H30z" fill="#ff7ac0"/><path d="M39.500 48h21l4.500 20H35z" fill="#4fc3ff"/>',
};
export const gear = (id) => `<svg viewBox="0 0 100 100" aria-hidden="true"><g stroke="${INK}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">${PIECES[id] || ''}</g></svg>`;
