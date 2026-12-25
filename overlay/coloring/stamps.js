// Rubber stamps, inked in whatever color she's holding, and the outline shapes for making patterns.
import { mirrors, mix } from './brushes.js';
const star = (R, r, n = 5) => Array.from({ length: n * 2 }, (_, i) => { const a = (Math.PI * i) / n - Math.PI / 2, k = i % 2 ? r : R; return `${i ? 'L' : 'M'}${(Math.cos(a) * k).toFixed(1)} ${(Math.sin(a) * k).toFixed(1)}`; }).join('') + 'Z';
const dot = (x, y, r, ry = r) => `M${x - r} ${y}a${r} ${ry} 0 1 0 ${r * 2} 0a${r} ${ry} 0 1 0 ${-r * 2} 0Z`;
const HEART = 'M0 40C-46 8-46-18-34-31-21-43-6-37 0-22 6-37 21-43 34-31 46-18 46 8 0 40Z';
const petals = (n, d, r, ry) => Array.from({ length: n }, (_, i) => { const a = (i * 2 * Math.PI) / n - Math.PI / 2; return dot(+(Math.cos(a) * d).toFixed(1), +(Math.sin(a) * d).toFixed(1), r, ry); }).join('');
// [path, ink] with ink: c her color, l lighter, L lightest, d darker, k black, w white, or a color of its own. Drawn in a 100 by 100 box.
export const STAMPS = [
  { id: 'heart', name: 'Heart', art: [[HEART, 'c'], ['M-27-20Q-24-30-14-29', 'w', 6]] },
  { id: 'star', name: 'Star', art: [[star(46, 22), 'c'], [dot(-9, -4, 3.5) + dot(9, -4, 3.5), 'k'], ['M-7 6Q0 14 7 6', 'k', 3]] },
  { id: 'flower', name: 'Flower', art: [[petals(6, 25, 16), 'c'], [petals(6, 25, 8), 'l'], [dot(0, 0, 14), '#ffd83a']] },
  { id: 'butterfly', name: 'Butterfly', art: [['M0-6C-14-46-50-42-44-14-41 2-18 4 0 2 18 4 41 2 44-14 50-42 14-46 0-6Z', 'c'], ['M0 2C-22 0-38 14-30 30-20 44-4 26 0 8 4 26 20 44 30 30 38 14 22 0 0 2Z', 'l'], [dot(-26, -18, 8) + dot(26, -18, 8) + dot(-18, 22, 5) + dot(18, 22, 5), 'L'], ['M0-14V26M0-14Q-4-28-12-32M0-14Q4-28 12-32', 'k', 5]] },
  { id: 'paw', name: 'Paw', art: [['M0 2C16 2 30 20 25 32 20 42 9 36 0 36S-20 42-25 32C-30 20-16 2 0 2Z', 'c'], [dot(-31, -4, 9, 12) + dot(-12, -25, 10, 14) + dot(12, -25, 10, 14) + dot(31, -4, 9, 12), 'c']] },
  { id: 'cat', name: 'Kitty', art: [['M-34 6L-36-38-14-24H14L36-38 34 6C34 30 18 40 0 40S-34 30-34 6Z', 'c'], ['M-29-27-28-14-19-19ZM29-27 28-14 19-19Z', 'L'], [dot(-14, 4, 5, 7) + dot(14, 4, 5, 7), 'k'], [dot(-12.5, 1, 2) + dot(15.500, 1, 2), 'w'], ['M-4 14H4L0 19Z', '#ff7fa8'], ['M0 19Q-6 27-11 21M0 19Q6 27 11 21M-20 16-38 12M-20 21-37 24M20 16 38 12M20 21 37 24', 'k', 2.500]] },
  { id: 'crown', name: 'Crown', art: [['M-40 28-44-22-21-2 0-36 21-2 44-22 40 28Z', 'c'], ['M-40 18H40V32H-40Z', 'd'], [dot(-44, -24, 6) + dot(0, -38, 6) + dot(44, -24, 6), 'l'], [dot(0, 25, 5) + dot(-22, 25, 4) + dot(22, 25, 4), 'w']] },
  { id: 'fish', name: 'Fish', art: [['M22 0 46-24V24Z', 'd'], ['M32 0C16-34-28-34-44 0-28 34 16 34 32 0Z', 'c'], ['M-8-22Q4 0-8 22M8-20Q18 0 8 20', 'l', 5], [dot(-26, -6, 7), 'w'], [dot(-27, -6, 3.500), 'k']] },
  { id: 'cupcake', name: 'Cupcake', art: [['M-26 8H26L19 42H-19Z', '#c98a52'], ['M-12 10-9 40M0 10V40M12 10 9 40', '#8d5a3b', 3], ['M-32 10C-42-6-28-18-20-16-20-32-6-38 0-38S20-32 20-16C28-18 42-6 32 10Z', 'c'], [dot(-14, -4, 3) + dot(4, -16, 3) + dot(16, 0, 3) + dot(-4, 2, 3), 'L'], [dot(0, -40, 7), '#ff3b4e']] },
  { id: 'rainbow', name: 'Rainbow', art: [['M-40 24A40 40 0 0 1 40 24', '#ff3b4e', 8], ['M-32 24A32 32 0 0 1 32 24', '#ffc21f', 8], ['M-24 24A24 24 0 0 1 24 24', '#2fbf5b', 8], ['M-16 24A16 16 0 0 1 16 24', '#2f7bff', 8], [[-34, 34].map((x) => dot(x, 26, 12) + dot(x - 9, 30, 9) + dot(x + 9, 30, 9)).join(''), 'L']] },
  { id: 'moon', name: 'Moon', art: [['M14-42A42 42 0 1 0 40 24 34 34 0 0 1 14-42Z', 'c'], [dot(-14, 2, 3.500), 'k'], ['M-16 16Q-8 24 0 18', 'k', 3], [star(10, 5).replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => `${+x + 30} ${+y - 18}`), 'l']] },
  { id: 'snow', name: 'Snowflake', art: [[Array.from({ length: 6 }, (_, i) => { const a = (i * Math.PI) / 3, c = Math.cos(a), s = Math.sin(a), at = (x, y) => `${(x * c - y * s).toFixed(1)} ${(x * s + y * c).toFixed(1)}`; return `M0 0L${at(0, -44)}M${at(-10, -36)}L${at(0, -26)}L${at(10, -36)}M${at(-9, -22)}L${at(0, -14)}L${at(9, -22)}`; }).join(''), 'c', 5]] },
];
export const stampOf = new Map(STAMPS.map((s) => [s.id, s])), paths = new Map();
const path = (d) => { let p = paths.get(d); if (!p) paths.set(d, (p = new Path2D(d))); return p; };
const ink = (i, c) => ({ c, l: mix(c, '#ffffff', 0.38), L: mix(c, '#ffffff', 0.72), d: mix(c, '#20104a', 0.26), k: '#2b2135', w: '#ffffff' }[i] || i);
export function drawStamp(ctx, op) {
  const s = stampOf.get(op.k); if (!s) return;
  for (const t of mirrors(op.m || 1)) { ctx.save(); ctx.setTransform(...t); ctx.translate(op.p[0], op.p[1]); ctx.rotate(op.a || 0); ctx.scale(op.w / 100, op.w / 100); ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = '#ffffff'; for (const [d, , w] of s.art) { ctx.lineWidth = (w || 0) + 9; ctx.stroke(path(d)); }
    for (const [d, i, w] of s.art) { if (w) { ctx.strokeStyle = ink(i, op.c); ctx.lineWidth = w; ctx.stroke(path(d)); } else { ctx.fillStyle = ink(i, op.c); ctx.fill(path(d)); } } ctx.restore(); }
}
export const SHAPES = [['petal', 'Petal'], ['star', 'Star'], ['heart', 'Heart'], ['circle', 'Circle']];
// The same outlines the old drawing pad had.
export function drawShape(ctx, op) {
  const [x, y] = op.p, r = op.r;
  for (const t of mirrors(op.m || 1)) { ctx.save(); ctx.setTransform(...t); ctx.strokeStyle = op.c; ctx.lineWidth = op.w; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath();
    if (op.k === 'circle') ctx.arc(x, y, r, 0, 7); else if (op.k === 'star') { for (let i = 0; i < 10; i++) { const a = (Math.PI / 5) * i - Math.PI / 2, k = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } ctx.closePath(); } else if (op.k === 'heart') { ctx.moveTo(x, y + r * 0.3); ctx.bezierCurveTo(x + r, y - r * 0.6, x + r * 0.5, y - r, x, y - r * 0.3); ctx.bezierCurveTo(x - r * 0.5, y - r, x - r, y - r * 0.6, x, y + r * 0.3); } else ctx.ellipse(x, y, r * 0.5, r, 0, 0, 7);
    ctx.stroke(); ctx.restore(); }
}
