// Every picture is painted here when the game opens. Soft, rounded and hand-made looking.
import { ATLAS_COLS, ATLAS_ROWS, TILE, GUTTER } from './mesher.js';
import { SHAPE, DOOR, BED, FENCE, boxesOf, tilesOf } from './blocks.js';

const T = 64, INNER = TILE - 2 * GUTTER;
let seed = 12;
const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const between = (a, b) => a + rand() * (b - a);

function fill(g, color) { g.fillStyle = color; g.fillRect(0, 0, T, T); }
// Drawn again past each edge so neighbouring blocks join up.
function around(x, y, reach, draw) {
  for (const ox of [-T, 0, T]) for (const oy of [-T, 0, T]) if (x + ox > -reach && x + ox < T + reach && y + oy > -reach && y + oy < T + reach) draw(x + ox, y + oy);
}
function blobs(g, colors, n, r0, r1, squash = 0.75) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[i % colors.length];
    const r = between(r0, r1), turn = rand() * 3;
    around(rand() * T, rand() * T, r1, (x, y) => { g.beginPath(); g.ellipse(x, y, r, r * squash, turn, 0, 7); g.fill(); });
  }
}
// Short strokes: blades of grass, wood grain, needles.
function strokes(g, colors, n, long, wide, lean = 0.5) {
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    g.strokeStyle = colors[i % colors.length]; g.lineWidth = wide * between(0.7, 1.2);
    const l = long * between(0.6, 1.2), a = -Math.PI / 2 + (rand() - 0.5) * 2 * lean;
    around(rand() * T, rand() * T, long, (x, y) => { g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); });
  }
}
function edge(g, light = 0.2, dark = 0.13, w = 2) {
  g.fillStyle = `rgba(255,255,255,${light})`; g.fillRect(0, 0, T, w); g.fillRect(0, 0, w, T);
  g.fillStyle = `rgba(40,20,60,${dark})`; g.fillRect(0, T - w, T, w); g.fillRect(T - w, 0, w, T);
}
function soft(g, inner, outer, r = 46) { const s = g.createRadialGradient(32, 30, 4, 32, 32, r); s.addColorStop(0, inner); s.addColorStop(1, outer); g.fillStyle = s; g.fillRect(0, 0, T, T); }
function dirt(g) {
  fill(g, '#a4693f');
  blobs(g, ['#9b6139', '#ad7348', '#98603a'], 24, 4, 10);
  blobs(g, ['#875230', '#bd8558', '#8f5934'], 34, 0.8, 2);
  for (let i = 0; i < 5; i++) around(rand() * T, rand() * T, 5, (x, y) => { g.fillStyle = '#7f4d2d'; g.beginPath(); g.ellipse(x, y + 0.8, 3.6, 2.6, 0, 0, 7); g.fill(); g.fillStyle = '#c69a72'; g.beginPath(); g.ellipse(x, y, 3.3, 2.3, 0, 0, 7); g.fill(); g.fillStyle = '#dbb592'; g.beginPath(); g.ellipse(x - 0.8, y - 0.7, 1.5, 0.9, 0, 0, 7); g.fill(); });
}
// Grass or snow hanging over the edge.
function fringe(g, shade, color, light, blades) {
  const deep = [15, 11, 17, 12, 14, 18, 11, 16];
  for (const [c, lift] of [[shade, 0], [color, 3]]) {
    g.fillStyle = c; g.fillRect(0, 0, T, 9 - lift);
    deep.forEach((d, i) => { g.beginPath(); if (blades) { g.moveTo(i * 8 - 1, 7 - lift); g.quadraticCurveTo(i * 8 + 3, d - lift, i * 8 + 4, d + 2 - lift); g.quadraticCurveTo(i * 8 + 6, d - lift, i * 8 + 9, 7 - lift); } else g.ellipse(i * 8 + 4, 7 - lift, 5.2, d - 9, 0, 0, 7); g.fill(); });
  }
  g.fillStyle = light; g.fillRect(0, 0, T, 2.5);
}
function boards(g, base, dark, light, rows = 4) {
  fill(g, base);
  const h = T / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * h;
    g.fillStyle = r % 2 ? 'rgba(255,235,190,.10)' : 'rgba(90,40,10,.05)'; g.fillRect(0, y, T, h);
    g.strokeStyle = dark; g.globalAlpha = 0.28; g.lineWidth = 0.8;
    for (let i = 0; i < 3; i++) { const yy = y + between(3, h - 3); g.beginPath(); g.moveTo(0, yy); g.bezierCurveTo(20, yy + between(-1.5, 1.5), 44, yy + between(-1.5, 1.5), T, yy); g.stroke(); }
    g.globalAlpha = 1;
    g.fillStyle = light; g.fillRect(0, y + 0.6, T, 1.4);
    g.fillStyle = dark; g.fillRect(0, y + h - 1.5, T, 1.5);
    const cut = [14, 46, 26, 54][r % 4];
    g.fillRect(cut, y, 1.5, h);
    for (const s of [-3.5, 4]) { g.beginPath(); g.arc(cut + s, y + h / 2, 1, 0, 7); g.fill(); }
  }
}
function felt(g, base, light, dark) { fill(g, base); blobs(g, [light, dark], 16, 6, 13); g.globalAlpha = 0.35; strokes(g, [light, dark], 60, 3, 0.8, 3); g.globalAlpha = 1; edge(g, 0.22, 0.12); }
function heart(g, color, x = 32, y = 32, k = 1) {
  g.save(); g.translate(x, y); g.scale(k, k); g.fillStyle = color; g.beginPath(); g.moveTo(0, 14);
  g.bezierCurveTo(-22, 0, -15, -17, 0, -7); g.bezierCurveTo(15, -17, 22, 0, 0, 14); g.fill(); g.restore();
}
function star(g, color, cx, cy, r) {
  g.fillStyle = g.strokeStyle = color; g.lineJoin = 'round'; g.lineWidth = r * 0.25; g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, k = i % 2 ? r * 0.5 : r; g.lineTo(cx + Math.cos(a) * k, cy + Math.sin(a) * k); }
  g.closePath(); g.fill(); g.stroke();
}
function blossom(g, petal, deep, heartColor) {
  g.strokeStyle = '#3f9a3f'; g.lineWidth = 3.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(32, 64); g.quadraticCurveTo(29, 48, 32, 30); g.stroke();
  for (const [x, y, a, c] of [[22, 52, 0.6, '#58b84c'], [42, 55, -0.6, '#48a744']]) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, 11, 4.4, a, 0, 7); g.fill(); }
  for (const [c, r, d] of [[deep, 9.5, 12.5], [petal, 8, 12]]) { g.fillStyle = c; for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3 + 0.3; g.beginPath(); g.arc(32 + Math.cos(a) * d, 23 + Math.sin(a) * d, r, 0, 7); g.fill(); } }
  g.fillStyle = heartColor; g.beginPath(); g.arc(32, 23, 7.5, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(30, 20.5, 2.6, 0, 7); g.fill();
}
function leafy(g, base, tones, n, size) {
  fill(g, base);
  for (let i = 0; i < n; i++) {
    const c = tones[Math.min(tones.length - 1, Math.floor((i / n) * tones.length))], turn = rand() * 6.3, r = size * between(0.8, 1.2);
    around(rand() * T, rand() * T, r * 2, (x, y) => { g.save(); g.translate(x, y); g.rotate(turn); g.fillStyle = c; g.beginPath(); g.moveTo(-r, 0); g.quadraticCurveTo(0, -r * 0.9, r, 0); g.quadraticCurveTo(0, r * 0.9, -r, 0); g.fill(); g.restore(); });
  }
}
const frame = (g, color, w) => { g.strokeStyle = color; g.lineWidth = w; g.strokeRect(w / 2, w / 2, T - w, T - w); };

const GRASS_TONES = ['#79bd4c', '#64a83c', '#8ccb58', '#5b9d38'];
const PAINT = {
  0: (g) => { fill(g, '#6fb344'); blobs(g, ['#74b848', '#69ac40'], 18, 6, 13); g.globalAlpha = 0.75; strokes(g, GRASS_TONES, 300, 3.4, 0.95, 0.8); g.globalAlpha = 1; },
  1: (g) => { dirt(g); fringe(g, '#4f8f33', '#6fb344', '#93d05e', true); },
  2: dirt,
  3: (g) => { fill(g, '#a3a9b6'); blobs(g, ['#9aa0ae', '#adb3bf', '#a0a6b3'], 16, 7, 14, 0.6); blobs(g, ['#8d93a2', '#bdc3cd'], 26, 0.7, 1.7); g.strokeStyle = '#868c9c'; g.lineWidth = 1.3; g.lineCap = 'round'; for (const [x, y] of [[10, 20], [38, 44], [44, 12]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 7, y + 3); g.lineTo(x + 11, y + 1); g.lineTo(x + 16, y + 6); g.stroke(); } edge(g, 0.13, 0.08, 1.5); },
  4: (g) => { fill(g, '#f1d892'); blobs(g, ['#f4dd9c', '#edd187'], 16, 6, 12, 0.5); g.strokeStyle = '#e4c679'; g.lineWidth = 1.3; for (let y = 9; y < T; y += 18) { g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(16, y - 5, 48, y + 5, T, y); g.stroke(); } blobs(g, ['#d9b968', '#fff0c2', '#e6ca82'], 60, 0.5, 1.1); },
  5: (g) => { fill(g, '#93602f'); for (let x = 0; x < T; x += 8) { const w = between(2, 3.6); g.fillStyle = '#754a23'; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 2, 20, x - 2, 44, x, T); g.lineTo(x + w, T); g.bezierCurveTo(x + w - 2, 44, x + w + 2, 20, x + w, 0); g.fill(); g.fillStyle = '#ab7741'; g.fillRect(x + w + 0.6, 0, 1.3, T); } blobs(g, ['#6b421e', '#a26e3a'], 12, 0.8, 2.2, 1.8); },
  6: (g) => { fill(g, '#86562a'); for (const [r, c] of [[29, '#deb277'], [24, '#cd9c60'], [21, '#deb277'], [16, '#cd9c60'], [13.5, '#deb277'], [8, '#c79457'], [5.5, '#d9ab6e']]) { g.fillStyle = c; g.beginPath(); g.ellipse(32, 32, r, r * 0.97, 0.4, 0, 7); g.fill(); } g.strokeStyle = '#b98650'; g.lineWidth = 1; g.beginPath(); g.moveTo(32, 32); g.lineTo(52, 40); g.moveTo(31, 30); g.lineTo(18, 14); g.stroke(); },
  7: (g) => leafy(g, '#2f7d3a', ['#36893f', '#419a47', '#4dac4e', '#63bf58', '#7fd069'], 120, 5.5),
  8: (g) => boards(g, '#d9a05b', '#a87239', '#efc181'),
  9: (g) => { fill(g, '#ead9c6'); const tones = ['#dd6c52', '#d1604a', '#e67a5d', '#d86650', '#c95a45']; for (let y = 0; y < 4; y++) for (let x = -1; x < 2; x++) { const px = x * 32 + (y % 2) * 16 + 1.2, py = y * 16 + 1.2, k = ((x + 2) % 2) + y * 2; g.fillStyle = tones[k % 5]; g.beginPath(); g.roundRect(px, py, 29.6, 13.6, 2.4); g.fill(); g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.roundRect(px + 1.5, py + 1, 26.6, 2, 1); g.fill(); g.fillStyle = 'rgba(90,20,20,.16)'; g.beginPath(); g.roundRect(px + 1, py + 11, 27.6, 2, 1); g.fill(); } g.fillStyle = 'rgba(90,20,20,.10)'; for (let i = 0; i < 40; i++) g.fillRect(rand() * T, rand() * T, 1.2, 1.2); },
  10: (g) => { fill(g, '#f3f8ff'); blobs(g, ['#e9f1fc', '#ffffff', '#edf4fe'], 18, 6, 13); blobs(g, ['#ffffff', '#d5e4f8'], 26, 0.6, 1.3); },
  11: (g) => { g.clearRect(0, 0, T, T); g.fillStyle = 'rgba(200,236,255,.26)'; g.fillRect(0, 0, T, T); g.fillStyle = 'rgba(255,255,255,.5)'; for (const [x, w] of [[16, 9], [30, 4]]) { g.beginPath(); g.moveTo(x, 50); g.lineTo(x + 24, 12); g.lineTo(x + 24 + w, 12); g.lineTo(x + w, 50); g.fill(); } frame(g, '#ffffff', 5); g.strokeStyle = '#cfe3ef'; g.lineWidth = 1; g.strokeRect(5, 5, T - 10, T - 10); },
  12: (g) => { fill(g, '#37a6dd'); blobs(g, ['#3dace2', '#32a0d8'], 14, 7, 14, 0.5); g.strokeStyle = 'rgba(190,236,255,.42)'; g.lineWidth = 1.5; g.lineCap = 'round'; for (let i = 0; i < 9; i++) { const r = between(5, 9); around(rand() * T, rand() * T, 12, (x, y) => { g.beginPath(); g.moveTo(x - r, y); g.quadraticCurveTo(x, y - 3.5, x + r, y); g.stroke(); }); } },
  13: (g) => { soft(g, '#fffdf0', '#ffc94f', 40); frame(g, '#9a5c27', 5); g.strokeStyle = '#c98a45'; g.lineWidth = 1.2; g.strokeRect(5.5, 5.5, T - 11, T - 11); g.strokeStyle = '#a8672c'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(32, 5); g.lineTo(32, 59); g.moveTo(5, 32); g.lineTo(59, 32); g.stroke(); g.fillStyle = '#fffef4'; g.beginPath(); g.arc(32, 32, 9, 0, 7); g.fill(); },
  14: (g) => blossom(g, '#ff8fc0', '#ee5f9f', '#ffd84a'),
  15: (g) => { felt(g, '#ff8dc0', '#ff9dca', '#f87fb4'); heart(g, '#ffd0e4', 32, 31, 1.15); heart(g, '#ff6fae', 32, 31, 0.8); },
  16: (g) => { felt(g, '#4f90f5', '#5d9cfb', '#4585ea'); for (const [x, y, r] of [[18, 20, 8], [45, 27, 6], [25, 46, 7], [48, 50, 5], [34, 12, 4]]) { g.fillStyle = 'rgba(190,220,255,.65)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(x - r * 0.35, y - r * 0.35, r * 0.28, 0, 7); g.fill(); } },
  17: (g) => { felt(g, '#ffce3d', '#ffd854', '#f9c22c'); star(g, '#fff3b0', 32, 33, 18); star(g, '#ffb92e', 32, 33, 9); },
  18: (g) => { fill(g, '#1f6143'); strokes(g, ['#25704c', '#2c7f56', '#1a563b', '#3b9468', '#4fa87a'], 230, 7, 1.4, 1.2); },
  19: (g) => { dirt(g); fringe(g, '#cfe0f4', '#f3f8ff', '#ffffff', false); },
  20: (g) => { g.fillStyle = '#fdeedd'; g.beginPath(); g.roundRect(26, 34, 12, 30, 5); g.fill(); g.fillStyle = '#e6cfb8'; g.fillRect(34, 38, 4, 26); g.fillStyle = '#d94d44'; g.beginPath(); g.ellipse(32, 36, 23, 20, 0, Math.PI, 0); g.quadraticCurveTo(55, 43, 32, 42); g.quadraticCurveTo(9, 43, 9, 36); g.fill(); g.fillStyle = '#f0675c'; g.beginPath(); g.ellipse(28, 31, 15, 11, 0, 3.3, 6); g.fill(); g.fillStyle = '#fff8ee'; for (const [x, y, r] of [[32, 23, 4.5], [18, 33, 3.5], [46, 32, 4], [34, 36, 2.5]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } },
  21: (g) => { PAINT[22](g); for (let i = 0; i < 11; i++) around(rand() * T, rand() * T, 6, (x, y) => { g.fillStyle = '#8f1f56'; g.beginPath(); g.arc(x, y + 0.7, 4.6, 0, 7); g.fill(); g.fillStyle = '#ea4a94'; g.beginPath(); g.arc(x, y, 4.2, 0, 7); g.fill(); g.fillStyle = '#ffc0dc'; g.beginPath(); g.arc(x - 1.3, y - 1.4, 1.2, 0, 7); g.fill(); }); },
  22: (g) => leafy(g, '#2f7440', ['#37834a', '#45975a', '#58aa66', '#72bf78'], 90, 6),
  23: (g) => { const s = g.createLinearGradient(0, 0, T, T); s.addColorStop(0, '#d8fbff'); s.addColorStop(0.45, '#7fe4f5'); s.addColorStop(1, '#9d8bf2'); g.fillStyle = s; g.fillRect(0, 0, T, T); g.fillStyle = 'rgba(255,255,255,.4)'; for (const [a, b] of [[8, 16], [30, 35], [46, 54]]) { g.beginPath(); g.moveTo(a, T); g.lineTo(b, 0); g.lineTo(b + 6, 0); g.lineTo(a + 4, T); g.fill(); } },
  24: (g) => { boards(g, '#b9763a', '#84501f', '#d69956', 3); g.fillStyle = '#ffce52'; for (const x of [6, 52]) g.fillRect(x, 0, 6, T); },
  25: (g) => { boards(g, '#a86830', '#7a481b', '#c98a48', 3); g.fillStyle = '#ffce52'; for (const x of [6, 52]) g.fillRect(x, 0, 6, T); },
  26: (g) => felt(g, '#ee524f', '#f66562', '#e24542'), 27: (g) => felt(g, '#ff9b42', '#ffa956', '#f58d32'), 28: (g) => felt(g, '#57c267', '#68ce77', '#4ab45a'),
  29: (g) => felt(g, '#9a6cec', '#a97ef5', '#8c5ede'), 30: (g) => felt(g, '#f8f6f3', '#fdfcfa', '#f3f0ec'), 31: (g) => { felt(g, '#3a4280', '#454e90', '#323a72'); for (let i = 0; i < 14; i++) { g.fillStyle = '#ffe9a8'; g.beginPath(); g.arc(between(5, 59), between(5, 59), between(0.6, 1.6), 0, 7); g.fill(); } },
  32: (g) => { boards(g, '#c48445', '#8f5826', '#dda362', 4); frame(g, '#99602b', 6); g.fillStyle = '#ffd35c'; g.beginPath(); g.arc(50, 12, 4.2, 0, 7); g.fill(); g.fillStyle = '#fff1bd'; g.beginPath(); g.arc(49, 11, 1.4, 0, 7); g.fill(); },
  33: (g) => { boards(g, '#c48445', '#8f5826', '#dda362', 4); frame(g, '#99602b', 6); heart(g, '#7d4a1d', 32, 34, 1.15); heart(g, '#bfe9ff', 32, 34, 0.92); },
  34: (g) => { fill(g, '#7fb0ff'); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#93bdff' : '#ffd1e3'; g.fillRect(x * 16, y * 16, 16, 16); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1; g.setLineDash([2.5, 2]); g.strokeRect(x * 16 + 1.5, y * 16 + 1.5, 13, 13); } g.setLineDash([]); },
  35: (g) => { fill(g, '#fffaf2'); blobs(g, ['#f3ebdf', '#ffffff'], 12, 6, 12); },
  36: (g) => { ['#ff6b6b', '#ff9f45', '#ffd94a', '#6fd66b', '#55b4ff', '#7e7bff', '#c77bff', '#ff8fd0'].forEach((c, i) => { g.fillStyle = c; g.fillRect(0, i * 8, T, 8.5); }); g.globalAlpha = 0.25; blobs(g, ['#ffffff'], 14, 0.8, 2); g.globalAlpha = 1; edge(g, 0.3, 0.1); },
  37: (g) => { soft(g, '#a9f5dc', '#4fc9a4', 44); for (const r of [24, 16, 8]) { g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 3; g.beginPath(); g.arc(32, 32, r, 0, 7); g.stroke(); } edge(g, 0.3, 0.12, 3); },
  38: (g) => { felt(g, '#a97cf0', '#b58bf7', '#9a6be4'); g.fillStyle = g.strokeStyle = '#fff3c9'; g.lineWidth = 4; for (const [x, y] of [[21, 45], [43, 40]]) { g.beginPath(); g.ellipse(x, y, 7, 5.5, -0.4, 0, 7); g.fill(); g.beginPath(); g.moveTo(x + 5.5, y - 1); g.lineTo(x + 5.5, y - 26); g.stroke(); } g.lineWidth = 6; g.beginPath(); g.moveTo(25, 20.5); g.lineTo(50, 15.5); g.stroke(); },
  39: (g) => { soft(g, '#ffffff', '#9cc4ff', 42); star(g, '#fff6c2', 32, 33, 19); star(g, '#ffffff', 32, 33, 9); frame(g, '#6d7fd6', 4); },
  40: (g) => { fill(g, '#ffffff'); blobs(g, ['#eef4ff', '#ffffff', '#e4edfd', '#ffffff'], 26, 6, 12, 0.85); },
  41: (g) => { fill(g, '#ff7d97'); for (const [i, c] of [[3, '#fff1d6'], [8, '#ff5d7e'], [14, '#ffd25e'], [19, '#ff7d97']]) { g.fillStyle = c; g.fillRect(i, i, T - 2 * i, T - 2 * i); } heart(g, '#fff1d6', 32, 32, 0.75); },
  42: (g) => { soft(g, '#fffef2', '#ffc447', 44); },
  43: (g) => { fill(g, '#c98f4d'); g.globalAlpha = 0.45; strokes(g, ['#b67d3f', '#d9a261', '#a97238'], 46, 16, 1.1, 0.08); g.globalAlpha = 1; },
  44: (g) => blossom(g, '#c9a2ff', '#9a6bec', '#fff0a0'), 45: (g) => blossom(g, '#fff6e6', '#ffc27a', '#ff9f45'),
  47: (g) => { soft(g, '#fff6c0', '#f5b23a', 44); for (let i = 0; i < 9; i++) { const x = between(8, 56), y = between(8, 56); g.fillStyle = '#d9912a'; g.beginPath(); g.arc(x, y + 1, 6, 0, 7); g.fill(); g.fillStyle = '#ffd95e'; g.beginPath(); g.arc(x, y, 5.6, 0, 7); g.fill(); } },
  48: (g) => { fill(g, '#7f8595'); const tones = ['#b4bac6', '#a7adbb', '#bec4cf', '#adb3c0']; for (const [i, [x, y, w, h]] of [[1, 1, 30, 19], [33, 1, 30, 14], [33, 17, 14, 21], [49, 17, 14, 21], [1, 22, 14, 20], [17, 22, 14, 16], [17, 40, 30, 22], [1, 44, 14, 18], [49, 40, 14, 22]].entries()) { g.fillStyle = tones[i % 4]; g.beginPath(); g.roundRect(x, y, w, h, 4); g.fill(); g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.roundRect(x + 2, y + 1.5, w - 4, 2.5, 1.2); g.fill(); g.fillStyle = 'rgba(40,40,80,.14)'; g.beginPath(); g.roundRect(x + 1.5, y + h - 4, w - 3, 3, 1.5); g.fill(); } },
  50: (g) => { fill(g, '#5a5570'); edge(g, 0.2, 0.2, 3); },
  // Little things that grow by themselves.
  51: (g) => { g.lineCap = 'round'; for (const [x, tip, top, c] of [[22, 10, 16, '#5b9d38'], [30, 26, 4, '#7cc04d'], [36, 42, 10, '#69ad40'], [42, 56, 20, '#8ccb58'], [27, 18, 26, '#93d05e'], [38, 48, 30, '#5b9d38']]) { g.fillStyle = c; g.beginPath(); g.moveTo(x - 3.5, 64); g.quadraticCurveTo(x, 40, tip, top); g.quadraticCurveTo(x + 5, 42, x + 3.5, 64); g.fill(); } },
  52: (g) => { for (const [x, y] of [[18, 22], [44, 14], [34, 38]]) { g.strokeStyle = '#5b9d38'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(32, 64); g.quadraticCurveTo(x, 52, x, y); g.stroke(); g.fillStyle = '#ffffff'; for (let i = 0; i < 7; i++) { const a = i * 0.9; g.beginPath(); g.ellipse(x + Math.cos(a) * 6.5, y + Math.sin(a) * 6.5, 4.4, 3, a, 0, 7); g.fill(); } g.fillStyle = '#ffc93c'; g.beginPath(); g.arc(x, y, 4.2, 0, 7); g.fill(); } },
  53: (g) => { g.fillStyle = '#ffb9a8'; g.beginPath(); g.moveTo(32, 62); for (let i = 0; i <= 6; i++) { const a = Math.PI + (i / 6) * Math.PI; g.lineTo(32 + Math.cos(a) * 26, 44 + Math.sin(a) * 30); } g.closePath(); g.fill(); g.strokeStyle = '#f28c7b'; g.lineWidth = 2.6; for (let i = 1; i < 6; i++) { const a = Math.PI + (i / 6) * Math.PI; g.beginPath(); g.moveTo(32, 60); g.lineTo(32 + Math.cos(a) * 24, 44 + Math.sin(a) * 28); g.stroke(); } },
};

function tileCanvas(i) {
  const tile = document.createElement('canvas');
  tile.width = tile.height = INNER;
  const g = tile.getContext('2d');
  g.scale(INNER / T, INNER / T);
  PAINT[i](g);
  return tile;
}
const spot = (i) => [(i % ATLAS_COLS) * TILE, Math.floor(i / ATLAS_COLS) * TILE];

export function paintAtlas() {
  seed = 12;
  const atlas = document.createElement('canvas');
  atlas.width = TILE * ATLAS_COLS; atlas.height = TILE * ATLAS_ROWS;
  const g = atlas.getContext('2d');
  for (const i of Object.keys(PAINT).map(Number)) {
    const tile = tileCanvas(i), [x, y] = spot(i);
    // The border first, a stretched copy, so small far-away pictures don't pick up their neighbours.
    g.drawImage(tile, x, y, TILE, TILE);
    g.clearRect(x + GUTTER, y + GUTTER, INNER, INNER);
    g.drawImage(tile, x + GUTTER, y + GUTTER);
  }
  return atlas;
}
// One picture alone, for the sea.
export function picture(atlas, i) {
  const c = document.createElement('canvas'), [x, y] = spot(i);
  c.width = c.height = INNER;
  c.getContext('2d').drawImage(atlas, x + GUTTER, y + GUTTER, INNER, INNER, 0, 0, INNER, INNER);
  return c;
}
// Cracks that spread while she digs, in four pictures side by side.
export function paintCracks() {
  seed = 40;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  const arms = Array.from({ length: 9 }, (_, i) => { let x = 32, y = 32, a = i * 0.7 + rand() * 0.4; return [[x, y], ...Array.from({ length: 5 }, () => { a += (rand() - 0.5) * 1.3; x += Math.cos(a) * 8; y += Math.sin(a) * 8; return [x, y]; })]; });
  g.lineCap = g.lineJoin = 'round';
  for (let s = 0; s < 4; s++) for (const [color, w, off] of [['rgba(255,255,255,.35)', 3.5, 1], ['rgba(45,25,50,.72)', 2.4, 0]]) {
    g.save(); g.beginPath(); g.rect(s * 64, 0, 64, 64); g.clip(); g.strokeStyle = color; g.lineWidth = w;
    arms.slice(0, 3 + s * 2).forEach((arm) => { g.beginPath(); arm.slice(0, 3 + s).forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](s * 64 + x + off, y + off)); g.stroke(); });
    g.restore();
  }
  return c;
}

// ---------- block buttons ----------
// A little picture of the block itself, seen from a corner.
export function icon(atlas, block, size = 104) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d'), k = size / 104;
  const from = (i) => { const [x, y] = spot(i); return [x + GUTTER, y + GUTTER]; };
  if (SHAPE[block] === 2) { g.drawImage(atlas, ...from(tilesOf(block)[0]), INNER, INNER, 8 * k, 6 * k, 88 * k, 88 * k); return c; }
  // Turned and paired so each reads at a glance.
  let boxes = block === FENCE ? boxesOf(FENCE, (dx) => (dx ? FENCE : 0)) : boxesOf(block) || [[0, 0, 0, 1, 1, 1, ...tilesOf(block)]];
  let zoom = 1;
  if (block === DOOR) { boxes = [...boxesOf(DOOR), ...boxesOf(DOOR + 8).map((b) => { const n = b.slice(); n[1] += 1; n[4] += 1; return n; })]; zoom = 0.62; }
  if (block === BED) { boxes = [...boxesOf(BED).map((b) => { const n = b.slice(); n[2] += 1; n[5] += 1; return n; }), ...boxesOf(BED + 4)]; zoom = 0.72; }
  const span = boxes.reduce((s, b) => [Math.min(s[0], b[0] - b[5]), Math.max(s[1], b[3] - b[2]), Math.min(s[2], (b[0] + b[2]) / 2 - b[4]), Math.max(s[3], (b[3] + b[5]) / 2 - b[1])], [9, -9, 9, -9]);
  zoom *= Math.min(1.5, 2 / Math.max(span[1] - span[0], (span[3] - span[2]) * 0.92) / zoom);
  const u = 46 * zoom, ox = 52 - (span[0] + span[1]) / 2 * u, oy = 52 - (span[2] + span[3]) / 2 * u;
  const X = (x, y, z) => [(x - z) * u + ox, ((x + z) / 2 - y) * u + oy];
  const side = (tile, a, across, down, su, sv, sw, sh, shade) => {
    // a: the corner where the picture starts; across and down: where its edges go.
    const w = sw * INNER, h = sh * INNER;
    if (w < 0.5 || h < 0.5) return;
    g.setTransform((across[0] - a[0]) / w * k, (across[1] - a[1]) / w * k, (down[0] - a[0]) / h * k, (down[1] - a[1]) / h * k, a[0] * k, a[1] * k);
    const [sx, sy] = from(tile);
    g.drawImage(atlas, sx + su * INNER, sy + sv * INNER, w, h, 0, 0, w, h);
    if (shade) { g.fillStyle = `rgba(40,16,70,${shade})`; g.globalCompositeOperation = 'source-atop'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; }
  };
  for (const [x0, y0, z0, x1, y1, z1, top, wall] of boxes.slice().sort((p, q) => (p[0] + p[2] + p[1] * 2) - (q[0] + q[2] + q[1] * 2) || p[4] - q[4])) {
    const part = (v) => v - Math.floor(v - 1e-6), low = part(y1) || 1;
    side(top, X(x0, y1, z0), X(x1, y1, z0), X(x0, y1, z1), part(x0) % 1, part(z0) % 1, x1 - x0, z1 - z0, 0);
    side(wall, X(x0, y1, z1), X(x1, y1, z1), X(x0, y0, z1), part(x0) % 1, 1 - low, x1 - x0, y1 - y0, 0.13);
    side(wall, X(x1, y1, z1), X(x1, y1, z0), X(x1, y0, z1), (1 - z1 + 4) % 1, 1 - low, z1 - z0, y1 - y0, 0.3);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  return c;
}
