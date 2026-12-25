// Every picture in the surprise, drawn here as SVG so nothing is fetched.
(function () {
  const X = window.XMAS;
  const D = '#2a1a4a';
  const svg = (box, body, extra = '') => `<svg viewBox="${box}" aria-hidden="true" focusable="false" ${extra}>${body}</svg>`;
  const star = (x, y, r, fill, stroke = fill, w = 2) => {
    const p = [];
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, k = i % 2 ? r * 0.48 : r; p.push(`${(x + Math.cos(a) * k).toFixed(1)},${(y + Math.sin(a) * k).toFixed(1)}`); }
    return `<polygon points="${p.join(' ')}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round"/>`;
  };
  // A fixed scatter, so the sky looks the same every time.
  const rand = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const cap = (x, y) => `<circle cx="${x}" cy="${y}" r="7" fill="#e8b84a" stroke="${D}" stroke-width="3"/>`;
  const bauble = (fill, deco) => `${cap(0, -27)}<circle r="25" fill="${fill}" stroke="${D}" stroke-width="3.5"/>${deco}<ellipse cx="-9" cy="-11" rx="7" ry="10" transform="rotate(35 -9 -11)" fill="#fff" opacity=".65"/>`;
  // Each ornament is drawn around 0,0 and is about 60 across.
  const ORNAMENTS = {
    red: bauble('#ff4d5e', '<path d="M-23 4q12-9 23 0t23 0" fill="none" stroke="#fff" stroke-width="5"/>'),
    blue: bauble('#3da8ff', star(2, 4, 12, '#fff')),
    pink: bauble('#ff6fc0', '<g fill="#fff"><circle cx="-10" cy="8" r="4"/><circle cx="8" cy="-4" r="4"/><circle cx="11" cy="14" r="3"/></g>'),
    bell: `<path d="M0-28c-17 0-19 17-21 33l-7 9h56l-7-9C19-11 17-28 0-28z" fill="#ffd23f" stroke="${D}" stroke-width="3.5" stroke-linejoin="round"/><circle cy="21" r="7" fill="#e89a1c" stroke="${D}" stroke-width="3"/><path d="M-11-18q-6 7-6 20" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".7"/><path d="M-15-26l15 7 15-7v13L0-19l-15 6z" fill="#ff4d5e" stroke="${D}" stroke-width="2.5" stroke-linejoin="round"/>`,
    cane: `<path d="M-8 28V-10a15 15 0 0130 0v5" fill="none" stroke="${D}" stroke-width="17" stroke-linecap="round"/><path d="M-8 28V-10a15 15 0 0130 0v5" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round"/><path d="M-8 28V-10a15 15 0 0130 0v5" fill="none" stroke="#ff3b4e" stroke-width="11" stroke-dasharray="8 9"/>`,
    ginger: `<g stroke="${D}" stroke-width="21" stroke-linecap="round" fill="none"><path d="M-20 0H20M0 0v8M0 8l-13 17M0 8l13 17"/></g><g stroke="#c9803f" stroke-width="15" stroke-linecap="round" fill="none"><path d="M-20 0H20M0 0v8M0 8l-13 17M0 8l13 17"/></g><circle cy="-15" r="15" fill="#c9803f" stroke="${D}" stroke-width="3"/><g fill="${D}"><circle cx="-5" cy="-17" r="2.500"/><circle cx="5" cy="-17" r="2.500"/></g><path d="M-6-10q6 5 12 0" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/><g fill="#fff"><circle cy="2" r="3"/><circle cy="11" r="3"/></g>`,
    flake: `<circle r="28" fill="#2f63c9" stroke="${D}" stroke-width="3.5"/><g stroke="#fff" stroke-width="4.5" stroke-linecap="round" fill="none"><path d="M0-20V20M-17-10l34 20M-17 10l34-20M-6-17L0-12l6-5M-6 17l6-5 6 5"/></g>`,
    heart: `${cap(0, -18)}<path d="M0 27C-42 2-25-31 0-12 25-31 42 2 0 27z" fill="#ff3d77" stroke="${D}" stroke-width="3.5" stroke-linejoin="round"/><ellipse cx="-13" cy="-6" rx="5" ry="8" transform="rotate(40 -13 -6)" fill="#fff" opacity=".65"/>`,
    pal: `<circle r="28" fill="#fff3d6" stroke="${D}" stroke-width="3.5"/><path d="M-18 8c0-16 11-22 22-20 11 1 17 9 16 17-1 6-5 8-11 8h-20z" fill="#8ee53f" stroke="${D}" stroke-width="2.5" stroke-linejoin="round"/><path d="M-16 12c-8 0-8-11-1-10" fill="none" stroke="#8ee53f" stroke-width="5" stroke-linecap="round"/><circle cx="9" cy="-1" r="7" fill="#fff" stroke="${D}" stroke-width="2"/><circle cx="11" cy="0" r="3.500" fill="${D}"/><path d="M-7-10L6-24l8 14z" fill="#ff3b4e" stroke="${D}" stroke-width="2"/><circle cx="6" cy="-24" r="4" fill="#fff" stroke="${D}" stroke-width="1.500"/>`,
  };
  const ornament = (kind) => ORNAMENTS[kind] || ORNAMENTS.red;

  // Where ornaments hang, bottom-heavy and alternating so the tree fills evenly.
  const SPOTS = [[200, 250], [128, 340], [272, 340], [200, 390], [166, 176], [234, 182], [78, 432], [322, 432], [150, 447], [250, 447], [200, 118], [200, 320]];
  const TIERS = [
    'M200 52C225 100 262 140 292 176 262 168 250 186 226 176 214 190 186 190 174 176 150 186 138 168 108 176 138 140 175 100 200 52z',
    'M200 118C232 172 290 236 334 280 298 272 284 296 254 280 236 300 214 282 200 296 186 282 164 300 146 280 116 296 102 272 66 280 110 236 168 172 200 118z',
    'M200 200C250 270 326 344 378 390 338 382 322 412 288 392 268 416 236 394 214 412 200 398 186 420 160 396 134 418 112 390 92 404 78 382 56 396 22 390 74 344 150 270 200 200z',
    'M200 300C256 366 330 438 386 474 346 470 332 498 296 480 274 506 244 482 220 500 200 484 180 506 154 482 128 502 104 474 76 494 62 468 40 486 14 474 70 438 144 366 200 300z',
  ];
  const BULBS = ['#ffd21f', '#ff5fa8', '#31d0ff', '#ff8a3d', '#8ee53f'];
  const STRINGS = [[[140, 150], [175, 163], [215, 156], [252, 132]], [[104, 264], [150, 268], [205, 250], [250, 222], [272, 206]], [[62, 376], [112, 386], [170, 372], [232, 340], [296, 328]], [[46, 464], [110, 474], [180, 466], [252, 432], [318, 396]]];
  function tree(state, { spots = false, gifts = false, lively = true } = {}) {
    let lights = '', n = 0;
    for (const run of STRINGS) {
      lights += `<path d="M${run.map((p) => p.join(' ')).join(' L')}" fill="none" stroke="#ffe9a8" stroke-width="3" opacity=".55"/>`;
      for (const [x, y] of run) {
        const c = BULBS[n % BULBS.length];
        lights += `<g class="${lively ? 'xm-bulb' : ''}" style="animation-delay:${(n % 7) * -0.31}s"><circle cx="${x}" cy="${y}" r="15" fill="${c}" opacity=".28"/><circle cx="${x}" cy="${y}" r="7" fill="${c}"/><circle cx="${x - 2}" cy="${y - 2}" r="2.5" fill="#fff"/></g>`;
        n++;
      }
    }
    const hung = state.tree.map((kind, i) => {
      const [x, y] = SPOTS[i];
      if (kind) return `<g class="xm-hung" data-slot="${i}" transform="translate(${x} ${y})"><g class="xm-swing"><circle r="33" fill="#fff" opacity="0"/>${ornament(kind)}</g></g>`;
      return spots ? `<circle cx="${x}" cy="${y}" r="9" fill="#fff" opacity=".28" stroke="#fff" stroke-width="2" stroke-dasharray="3 4"/>` : '';
    }).join('');
    const top = state.star
      ? `<g class="xm-topper"><circle cx="200" cy="48" r="50" fill="#ffe27a" opacity=".25"/><circle cx="200" cy="48" r="34" fill="#ffe27a" opacity=".35"/>${star(200, 48, 40, '#ffd21f', '#c98a00', 4)}<path d="M190 38l6 8" stroke="#fff" stroke-width="5" stroke-linecap="round"/></g>`
      : spots ? `<g class="xm-wanted"><circle cx="200" cy="50" r="44" fill="#fff" opacity=".01"/>${star(200, 48, 38, 'rgba(255,226,122,.18)', '#ffe27a', 4)}</g>` : '';
    const present = (x, y, w, h, box, rib) => `<g transform="translate(${x} ${y})"><rect width="${w}" height="${h}" rx="6" fill="${box}" stroke="${D}" stroke-width="4"/><path d="M${w / 2} 0v${h}" stroke="${rib}" stroke-width="12"/><path d="M${w / 2} 0c-26-26-34 6 0 0 34 6 26-26 0 0z" fill="${rib}" stroke="${D}" stroke-width="3"/></g>`;
    const under = gifts ? present(52, 508, 70, 52, '#3da8ff', '#fff') + present(286, 516, 62, 44, '#ff5fa8', '#ffd21f') + present(116, 526, 46, 36, '#8ee53f', '#ff4d5e') : '';
    return svg('0 0 400 580', `<ellipse cx="200" cy="558" rx="180" ry="20" fill="#dfe9ff" opacity=".85"/>` +
      `<path d="M172 470h56v60h-56z" fill="#7a4a2a" stroke="${D}" stroke-width="4"/><path d="M146 514h108l-14 50h-80z" fill="#d6293e" stroke="${D}" stroke-width="4" stroke-linejoin="round"/><path d="M146 514h108v14H148z" fill="#ffd21f" stroke="${D}" stroke-width="3"/>` +
      TIERS.map((d, i) => [d, ['#35c271', '#27ad63', '#1c9655', '#137f49'][i]]).reverse().map(([d, c]) => `<path d="${d}" fill="${c}" stroke="#0c4f31" stroke-width="5" stroke-linejoin="round"/>`).join('') +
      `<g fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".5"><path d="M182 96q-16 24-34 40M148 196q-22 26-48 48M104 318q-24 24-44 40M80 434q-18 16-34 24"/></g>` +
      lights + under + hung + top, 'class="xm-treesvg"');
  }

  // The snowy night behind everything.
  function sky() {
    const r = rand(77);
    let stars = '';
    for (let i = 0; i < 90; i++) stars += `<circle cx="${(r() * 1600).toFixed(0)}" cy="${(r() * 640).toFixed(0)}" r="${(1 + r() * 2.4).toFixed(1)}" fill="${i % 6 ? '#fff' : '#ffe9a8'}" class="${i % 4 ? '' : 'xm-twinkle'}" style="animation-delay:${(-r() * 4).toFixed(1)}s"/>`;
    const pine = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0-120l36 52h-18l34 46H32l36 46H-68l36-46h-20l34-46h-18z" fill="${c}"/><path d="M0-120l20 29-12-4-8 9-8-9-12 4z" fill="#eef4ff"/><rect x="-8" y="24" width="16" height="20" fill="#3a2440"/></g>`;
    const house = `<g transform="translate(1000 752)"><path d="M0 50h150v110H0z" fill="#5b3a63"/><path d="M-20 60L75-14l95 74z" fill="#3d2650"/><path d="M-22 62L75-14l97 76-14 6L75 6-6 70z" fill="#fff"/><rect x="112" y="0" width="22" height="44" fill="#3d2650"/><rect x="108" y="-6" width="30" height="10" rx="4" fill="#fff"/><g fill="#ffd66b"><rect x="18" y="76" width="34" height="34" rx="4"/><rect x="100" y="76" width="34" height="34" rx="4"/></g><path d="M35 76v34M18 93h34M117 76v34M100 93h34" stroke="#5b3a63" stroke-width="4"/><path d="M60 160v-50a16 16 0 0132 0v50z" fill="#c23a4a"/><circle cx="76" cy="108" r="13" fill="none" stroke="#35c271" stroke-width="7"/></g>`;
    return svg('0 0 1600 1000',
      `<defs><linearGradient id="xmSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b0f3a"/><stop offset=".55" stop-color="#2a2470"/><stop offset="1" stop-color="#6a4a9c"/></linearGradient></defs>` +
      `<rect x="-400" y="-1400" width="2400" height="2400" fill="url(#xmSky)"/>${stars}` +
      `<g transform="translate(1010 150)"><circle r="92" fill="#fff6d8" opacity=".12"/><circle r="66" fill="#fff6d8" opacity=".2"/><circle r="46" fill="#fff3c4"/><circle cx="-14" cy="-8" r="9" fill="#f0e0a8"/><circle cx="16" cy="14" r="6" fill="#f0e0a8"/></g>` +
      `<path d="M-400 800Q-100 690 220 772T800 750T1330 764T2000 720V1100H-400z" fill="#8f9bd8"/>` +
      pine(330, 760, 0.9, '#2c5a78') + pine(420, 782, 0.6, '#2c5a78') + pine(700, 752, 0.75, '#2c5a78') + pine(1210, 760, 1.05, '#2c5a78') + pine(1300, 790, 0.7, '#2c5a78') +
      `<path d="M-400 900Q-60 812 330 880T900 880T1400 862T2000 880V1100H-400z" fill="#c9d6fb"/>` + house +
      pine(520, 884, 1.15, '#1f7a54') + pine(1190, 880, 0.9, '#1f7a54') +
      `<path d="M-400 960Q50 896 520 950T1100 952T2000 930V1200H-400z" fill="#eef4ff"/>`,
      'preserveAspectRatio="xMidYMax slice" class="xm-sky"');
  }

  // A sleigh and reindeer crossing the moon, original silhouette.
  function sleigh() {
    const deer = (x) => `<g transform="translate(${x} 0)"><path d="M0 18q18-9 36-1l8-16q9-4 14 3l-9 5-5 17q-6 7-13 6l9 16-5 2-13-16-15 1-12 15-5-3 9-15q-5-6 1-14z"/><path d="M48 1l-4-13m3 7l-8-4m12 9l6-13m-3 7l8-2" stroke="#ffe9a8" stroke-width="3" fill="none"/></g>`;
    return svg('0 0 330 70', `<g fill="#ffe9a8"><path d="M4 16q8 0 10 12h38q10-2 14-12 6 6 2 18-4 12-18 12H24Q8 44 4 16z"/><path d="M8 54h60q12-1 14-11" fill="none" stroke="#ffe9a8" stroke-width="4" stroke-linecap="round"/><circle cx="36" cy="14" r="8"/><path d="M28 28q0-12 10-10l8 10z"/>${deer(112)}${deer(192)}${deer(262)}<path d="M62 24L130 30L240 30L300 24" fill="none" stroke="#ffe9a8" stroke-width="2"/></g><circle class="xm-twinkle" cx="322" cy="6" r="6" fill="#ff5a5a"/>`);
  }

  // The big present, in pieces so it can come apart one tap at a time.
  function present() {
    const dots = [[70, 250], [120, 300], [80, 345], [145, 232], [262, 244], [318, 290], [280, 345], [330, 232], [150, 355], [250, 318]].map(([x, y]) => star(x, y, 13, '#ff9fb0')).join('');
    return svg('0 0 400 420',
      `<ellipse cx="200" cy="394" rx="170" ry="20" fill="#000" opacity=".25"/>` +
      `<g class="xm-rays">${Array.from({ length: 12 }, (_, i) => `<path d="M200 185L182 -60h36z" fill="#ffe27a" opacity=".55" transform="rotate(${i * 30} 200 185)"/>`).join('')}</g>` +
      `<g class="xm-box"><rect x="48" y="182" width="304" height="204" rx="16" fill="#e8344e" stroke="${D}" stroke-width="6"/>${dots}<rect class="xm-side" x="177" y="185" width="46" height="198" fill="#ffd21f" stroke="${D}" stroke-width="4"/>` +
      `<path class="xm-rip xm-rip1" d="M80 232l30 22-10 20 34 16-18 26-12-28-24-4 14-22z" fill="#fff4b8" stroke="#fff" stroke-width="5" stroke-linejoin="round"/>` +
      `<path class="xm-rip xm-rip2" d="M318 270l-34 12 6 24-28 20 30 8 4 28 18-32 20-8-22-20z" fill="#fff4b8" stroke="#fff" stroke-width="5" stroke-linejoin="round"/></g>` +
      `<g class="xm-lid"><rect x="30" y="136" width="340" height="66" rx="14" fill="#ff5468" stroke="${D}" stroke-width="6"/><rect x="177" y="139" width="46" height="60" fill="#ffd21f" stroke="${D}" stroke-width="4"/><path d="M46 150h110" stroke="#fff" stroke-width="9" stroke-linecap="round" opacity=".45"/>` +
      `<g class="xm-bow"><path d="M200 138C150 60 70 70 84 116c10 34 80 30 116 22z M200 138c50-78 130-68 116-22-10 34-80 30-116 22z" fill="#ffd21f" stroke="${D}" stroke-width="6" stroke-linejoin="round"/><path d="M188 140l-40 46 32-4 6 24 26-60 M212 140l40 46-32-4-6 24-26-60" fill="#ffc400" stroke="${D}" stroke-width="5" stroke-linejoin="round"/><circle cx="200" cy="134" r="24" fill="#ffd21f" stroke="${D}" stroke-width="6"/></g></g>` +
      `<g class="xm-tag" transform="translate(66 196) rotate(14)"><path d="M0 0l26-16h52v46H26z" fill="#fff" stroke="${D}" stroke-width="4" stroke-linejoin="round"/><circle cx="20" cy="7" r="5" fill="${D}"/>${star(52, 7, 15, '#ff4d5e')}</g>`);
  }

  const hat = () => svg('0 0 100 80', `<path d="M14 58C18 22 46 2 70 12c16 7 20 26 18 40l-12-4c0-14-4-22-10-22l8 32z" fill="#e8344e" stroke="${D}" stroke-width="4" stroke-linejoin="round"/><rect x="6" y="54" width="74" height="20" rx="10" fill="#fff" stroke="${D}" stroke-width="4"/><circle cx="86" cy="56" r="12" fill="#fff" stroke="${D}" stroke-width="4"/>`);
  const pal = () => `<span class="xm-pal">${window.ART_CHAMELEON}<i>${hat()}</i></span>`;
  const globe = () => svg('0 0 100 100', `<path d="M22 72h56l10 22H12z" fill="#a24dff" stroke="${D}" stroke-width="4" stroke-linejoin="round"/><circle cx="50" cy="44" r="38" fill="#bfe8ff" stroke="${D}" stroke-width="4"/><path d="M15 58q35-16 70 0-12 24-35 24T15 58z" fill="#fff"/><path d="M42 24l14 19h-7l13 17H22l13-17h-7z" fill="#1c9655" stroke="${D}" stroke-width="2.5" stroke-linejoin="round"/><g fill="#fff"><circle cx="26" cy="32" r="3.500"/><circle cx="68" cy="24" r="3"/><circle cx="74" cy="48" r="3.500"/><circle cx="60" cy="14" r="2.500"/></g><path d="M22 30q6-14 20-18" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`);
  const icons = {
    home: svg('0 0 100 100', `<path d="M12 52L50 18l38 34h-10v32H60V62H40v22H22V52z" fill="#2a1a4a" stroke="#2a1a4a" stroke-width="6" stroke-linejoin="round"/>`),
    on: svg('0 0 100 100', `<path d="M14 38h18l24-20v64L32 62H14z" fill="#2a1a4a" stroke="#2a1a4a" stroke-width="6" stroke-linejoin="round"/><path d="M68 36q10 14 0 28M80 26q18 24 0 48" fill="none" stroke="#2a1a4a" stroke-width="8" stroke-linecap="round"/>`),
    off: svg('0 0 100 100', `<path d="M14 38h18l24-20v64L32 62H14z" fill="#2a1a4a" stroke="#2a1a4a" stroke-width="6" stroke-linejoin="round"/><path d="M66 38l24 24M90 38L66 62" stroke="#e8344e" stroke-width="9" stroke-linecap="round"/>`),
    tick: svg('0 0 100 100', `<path d="M18 52l22 22 42-46" fill="none" stroke="#fff" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>`),
    hand: svg('0 0 100 120', `<path d="M38 62V16a10 10 0 0120 0v36l24 6q12 4 10 18l-6 30q-3 10-14 10H46q-8 0-14-8L12 80q-6-10 4-14t22 12z" fill="#fff" stroke="${D}" stroke-width="5" stroke-linejoin="round"/>`),
    bauble: svg('-34 -36 68 68', ORNAMENTS.red),
  };
  X.art = { tree, sky, sleigh, present, hat, pal, globe, icons, ornament, star, svg, kinds: Object.keys(ORNAMENTS), spots: SPOTS };
})();
