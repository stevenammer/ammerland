// Her head and her painted face: eyes, brows, lips, cheeks and play make-up. All drawn in code.
import { THREE, sheet, paintStar, paintHeart } from './kit3d.js';

const L = window.DressLogic, K = window.DressLooks;
const PI = Math.PI;
export const HEAD_Y = 1.56, HEAD_R = 0.34;
const mix = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();
const dark = (c, k = 0.25) => L.darken(c, k), light = (c, k = 0.3) => L.lighten(c, k);
const SIZE = 768, PX = SIZE / 2.04;
const at = (x, y) => [SIZE / 2 + x * PX, SIZE / 2 - y * PX];

// A softly sculpted head: full cheeks, a small chin and a button nose, not a ball.
export function headShape() {
  const cols = 40, rows = 30;
  const g = sheet(cols, rows, (i, j) => {
    const a = -PI + (i / cols) * PI * 2, t = (j / rows) * PI;
    let x = Math.sin(a) * Math.sin(t), y = Math.cos(t), z = Math.cos(a) * Math.sin(t);
    const low = Math.max(0, -y), front = Math.max(0, z);
    x *= 1 - 0.26 * low ** 1.5;
    z *= 1 - 0.12 * low;
    z += 0.05 * low * front;
    const cheek = Math.exp(-(((Math.abs(x) - 0.52) / 0.24) ** 2 + ((y + 0.36) / 0.24) ** 2)) * front;
    x *= 1 + 0.05 * cheek; z += 0.035 * cheek;
    z += 0.055 * Math.exp(-((x / 0.075) ** 2 + ((y + 0.33) / 0.085) ** 2)) * front;
    z -= 0.02 * Math.exp(-(((Math.abs(x) - 0.36) / 0.2) ** 2 + ((y + 0.1) / 0.16) ** 2)) * front;
    return { p: [x * HEAD_R, HEAD_Y + y * HEAD_R * 0.98, z * HEAD_R * 0.97], tone: 1 - 0.12 * Math.max(0, low - 0.6) };
  }, { closed: true });
  // The painting is laid on flat from the front; everything behind the ears is plain skin.
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const back = p.getZ(i) < -0.01;
    uv.setXY(i, back ? 0.004 : 0.5 + p.getX(i) / HEAD_R / 2.04, back ? 0.004 : 0.5 + (p.getY(i) - HEAD_Y) / HEAD_R / 2.04);
  }
  return g;
}

const faces = new Map();
// mood: 'open', 'blink' or 'happy'. Each face is painted once and reused.
export function faceTexture(skin, eyeColor, girl, paint, mood) {
  const key = [skin, eyeColor, girl, mood, JSON.stringify(paint)].join();
  let face = faces.get(key);
  if (!face) {
    const c = document.createElement('canvas');
    c.width = c.height = SIZE;
    draw(c.getContext('2d'), skin, eyeColor, girl, paint, mood);
    face = new THREE.CanvasTexture(c);
    face.colorSpace = THREE.SRGBColorSpace; face.anisotropy = 4;
    faces.set(key, face);
    if (faces.size > 14) { const [oldest, texture] = faces.entries().next().value; texture.dispose(); faces.delete(oldest); }
  } else { faces.delete(key); faces.set(key, face); }
  return face;
}
function glow(c, x, y, r, color, strong, sy = 1) {
  const [px, py] = at(x, y);
  c.save(); c.translate(px, py); c.scale(1, sy);
  const g = c.createRadialGradient(0, 0, 1, 0, 0, r * PX);
  g.addColorStop(0, color + Math.round(strong * 255).toString(16).padStart(2, '0')); g.addColorStop(1, color + '00');
  c.fillStyle = g; c.fillRect(-r * PX, -r * PX, r * PX * 2, r * PX * 2); c.restore();
}
function draw(c, skin, eyeColor, girl, paint, mood) {
  const ink = '#35202e', deep = mix(skin, '#7a2a20', 0.42), P = PX;
  const lips = K.LIPS[paint.lips] || null, shadow = K.LIDS[paint.lids] || null, cheeks = K.CHEEKS[paint.cheeks] || '#ff6a80';
  c.fillStyle = skin; c.fillRect(0, 0, SIZE, SIZE);
  glow(c, 0, 0.3, 0.75, light(skin, 0.5), 0.35);
  glow(c, 0, -1.02, 0.5, deep, 0.2, 0.5);
  glow(c, 0, 0.78, 0.8, deep, 0.4, 0.34);
  for (const s of [-1, 1]) {
    glow(c, s * 0.56, -0.38, 0.25, cheeks, paint.cheeks ? 0.6 : 0.36, 0.8);
    glow(c, s * 0.92, -0.1, 0.28, deep, 0.25);
    const [x, y] = at(s * 0.37, -0.1);
    c.save(); c.translate(x, y); c.scale(s * 1.24, 1.24); // both eyes are drawn as her left, mirrored
    c.lineCap = 'round'; c.lineJoin = 'round';
    // brow
    c.strokeStyle = dark(mix(skin, '#4a2618', 0.72), 0.1); c.lineWidth = girl ? 7.5 : 11;
    c.beginPath(); c.moveTo(-0.13 * P, -0.265 * P); c.quadraticCurveTo(0.06 * P, -0.375 * P, 0.2 * P, -0.255 * P); c.stroke();
    if (shadow) {
      const g = c.createLinearGradient(0, -0.29 * P, 0, 0.02 * P);
      g.addColorStop(0, shadow + '00'); g.addColorStop(0.55, shadow + '70'); g.addColorStop(1, shadow + 'a8');
      c.fillStyle = g; c.beginPath(); c.ellipse(0.015 * P, -0.045 * P, 0.225 * P, 0.235 * P, 0, PI, 0); c.fill();
      c.fillStyle = '#ffffffb0'; for (let i = 0; i < 9; i++) { const a = PI * (1.12 + i * 0.095), r = 0.19 + 0.02 * (i % 3); c.beginPath(); c.arc(Math.cos(a) * r * P, Math.sin(a) * r * P - 0.03 * P, 2 + (i % 2), 0, 7); c.fill(); }
    }
    const eye = () => { c.beginPath(); c.moveTo(-0.165 * P, 0.05 * P); c.bezierCurveTo(-0.15 * P, -0.15 * P, 0.05 * P, -0.235 * P, 0.178 * P, -0.045 * P); c.bezierCurveTo(0.165 * P, 0.115 * P, 0.02 * P, 0.185 * P, -0.1 * P, 0.125 * P); c.quadraticCurveTo(-0.15 * P, 0.1 * P, -0.165 * P, 0.05 * P); };
    if (mood === 'open') {
      c.save(); eye(); c.fillStyle = '#fffdfb'; c.fill(); c.clip();
      const iris = c.createLinearGradient(0, -0.16 * P, 0, 0.17 * P);
      iris.addColorStop(0, dark(eyeColor, 0.62)); iris.addColorStop(0.45, eyeColor); iris.addColorStop(1, light(eyeColor, 0.6));
      const ix = -0.005 * P, iy = 0;
      c.fillStyle = dark(eyeColor, 0.6); c.beginPath(); c.ellipse(ix, iy, 0.133 * P, 0.158 * P, 0, 0, 7); c.fill();
      c.fillStyle = iris; c.beginPath(); c.ellipse(ix, iy + 1, 0.12 * P, 0.145 * P, 0, 0, 7); c.fill();
      c.strokeStyle = light(eyeColor, 0.55) + '80'; c.lineWidth = 2;
      for (let i = 0; i < 20; i++) { const a = i * PI / 10; c.beginPath(); c.moveTo(ix + Math.cos(a) * 0.066 * P, iy + Math.sin(a) * 0.08 * P); c.lineTo(ix + Math.cos(a) * 0.108 * P, iy + Math.sin(a) * 0.13 * P); c.stroke(); }
      c.fillStyle = '#170d1c'; c.beginPath(); c.ellipse(ix, iy, 0.06 * P, 0.074 * P, 0, 0, 7); c.fill();
      const lid = c.createLinearGradient(0, -0.2 * P, 0, -0.02 * P); lid.addColorStop(0, '#2a1030a0'); lid.addColorStop(1, '#2a103000');
      c.fillStyle = lid; c.fillRect(-0.2 * P, -0.25 * P, 0.4 * P, 0.25 * P);
      c.restore();
      c.fillStyle = '#fff'; // the light in her eyes falls the same way on both
      c.beginPath(); c.ellipse(-s * 0.05 * P, -0.062 * P, 0.038 * P, 0.045 * P, 0, 0, 7); c.fill();
      c.beginPath(); c.arc(s * 0.045 * P, 0.07 * P, 0.018 * P, 0, 7); c.fill();
      // lash line, thicker outward, with a little wing
      c.fillStyle = ink; c.beginPath(); c.moveTo(-0.172 * P, 0.06 * P);
      c.bezierCurveTo(-0.15 * P, -0.165 * P, 0.05 * P, -0.262 * P, 0.19 * P, -0.075 * P);
      if (girl) c.lineTo(0.212 * P, -0.1 * P);
      c.quadraticCurveTo(0.232 * P, -0.045 * P, 0.178 * P, -0.03 * P);
      c.bezierCurveTo(0.05 * P, -0.205 * P, -0.13 * P, -0.13 * P, -0.172 * P, 0.06 * P); c.fill();
      if (girl) { c.strokeStyle = ink; c.lineWidth = 4; for (const [a, b, d, e] of [[0.115, -0.125, 0.15, -0.172], [0.165, -0.085, 0.205, -0.128]]) { c.beginPath(); c.moveTo(a * P, b * P); c.quadraticCurveTo((a + d) / 2 * P + 4, (b + e) / 2 * P + 3, d * P, e * P); c.stroke(); } }
      c.strokeStyle = deep + '90'; c.lineWidth = 3; c.beginPath(); c.moveTo(-0.09 * P, 0.138 * P); c.quadraticCurveTo(0.05 * P, 0.185 * P, 0.15 * P, 0.07 * P); c.stroke();
      c.strokeStyle = deep + 'a0'; c.lineWidth = 3; c.beginPath(); c.moveTo(-0.12 * P, -0.155 * P); c.quadraticCurveTo(0.04 * P, -0.265 * P, 0.15 * P, -0.175 * P); c.stroke();
    } else {
      c.strokeStyle = ink; c.lineWidth = 12;
      c.beginPath();
      if (mood === 'happy') { c.moveTo(-0.155 * P, 0.05 * P); c.quadraticCurveTo(0, -0.17 * P, 0.165 * P, 0.03 * P); }
      else { c.moveTo(-0.16 * P, 0.02 * P); c.quadraticCurveTo(0, 0.13 * P, 0.175 * P, 0.0 * P); }
      c.stroke();
      if (girl) { c.lineWidth = 6; const y = mood === 'happy' ? 0 : 0.03; for (const [a, d, e] of [[0.165, 0.205, 0.03]]) { c.beginPath(); c.moveTo(a * P, y * P); c.lineTo(d * P, (y + e - (mood === 'happy' ? 0.08 : -0.02)) * P); c.stroke(); } }
    }
    c.restore();
    const [nx, ny] = at(s * 0.035, -0.385);
    c.fillStyle = deep + '88'; c.beginPath(); c.ellipse(nx, ny, 5, 3, 0, 0, 7); c.fill();
  }
  glow(c, 0.0, -0.31, 0.055, '#ffffff', 0.5);
  mouth(c, skin, lips, mood);
  freckles(c, paint.art, deep);
}
function mouth(c, skin, lips, mood) {
  const [x, y] = at(0, -0.56), P = PX, big = mood === 'happy' ? 1.62 : 1.42;
  const color = lips ? mix(lips, skin, 0.18) : mix(skin, '#e2607c', 0.5);
  c.save(); c.translate(x, y); c.scale(big, big);
  // the smile itself, then lips around it
  c.fillStyle = '#7c2038'; c.beginPath(); c.moveTo(-0.125 * P, -0.028 * P); c.quadraticCurveTo(0, 0.01 * P, 0.125 * P, -0.028 * P); c.quadraticCurveTo(0, 0.14 * P, -0.125 * P, -0.028 * P); c.fill();
  c.save(); c.clip(); c.fillStyle = '#fff'; c.fillRect(-0.12 * P, -0.05 * P, 0.24 * P, 0.052 * P); c.fillStyle = '#ff8298'; c.beginPath(); c.ellipse(0, 0.075 * P, 0.055 * P, 0.03 * P, 0, 0, 7); c.fill(); c.restore();
  c.fillStyle = color;
  c.beginPath(); c.moveTo(-0.148 * P, -0.046 * P); c.quadraticCurveTo(0, -0.022 * P, 0.148 * P, -0.046 * P); c.quadraticCurveTo(0, 0.022 * P, -0.148 * P, -0.046 * P); c.fill();
  c.beginPath(); c.moveTo(-0.138 * P, -0.034 * P); c.quadraticCurveTo(0, 0.1 * P, 0.138 * P, -0.034 * P); c.quadraticCurveTo(0, 0.148 * P, -0.138 * P, -0.034 * P); c.fill();
  c.fillStyle = lips ? '#ffffffb8' : '#ffffff60'; c.beginPath(); c.ellipse(-0.028 * P, 0.052 * P, 0.024 * P, 0.007 * P, -0.06, 0, 7); c.fill();
  c.restore();
}
// Face art: the same list as the buttons on the Me tab.
function freckles(c, art, deep) {
  const put = (x, y, fn) => { for (const s of [-1, 1]) { const [px, py] = at(s * x, y); fn(px, py, s); } };
  if (art === 1) for (let i = 0; i < 7; i++) put(0.42 + (i % 4) * 0.075, -0.33 - (i % 3) * 0.05, (x, y) => { c.fillStyle = deep + 'b0'; c.beginPath(); c.arc(x, y, 4.2, 0, 7); c.fill(); });
  if (art === 2) put(0.6, -0.38, (x, y) => { c.fillStyle = '#e0418a'; paintHeart(c, x, y, 25); c.fillStyle = '#ff8cc0'; paintHeart(c, x, y, 17); });
  if (art === 3) { put(0.6, -0.37, (x, y) => { c.fillStyle = '#e09a12'; paintStar(c, x, y, 33); c.fillStyle = '#ffe066'; paintStar(c, x, y, 24); }); put(0.72, -0.22, (x, y) => { c.fillStyle = '#ffe066'; paintStar(c, x, y, 13); }); }
  if (art === 4) for (const [gx, gy, r, col] of [[0.6, -0.27, 9, '#7ce7ff'], [0.52, -0.31, 7, '#ff9ad5'], [0.67, -0.2, 7, '#c9a2ff'], [0.44, -0.33, 5, '#fff']]) put(gx, gy, (x, y) => { c.fillStyle = '#ffffffc0'; c.beginPath(); c.arc(x, y, r + 3, 0, 7); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x - 2, y - 3, r * 0.35, 0, 7); c.fill(); });
  if (art === 5) { put(0.5, -0.42, (x, y, s) => { c.strokeStyle = '#3a2840'; c.lineWidth = 6; c.lineCap = 'round'; for (const d of [-24, 0, 24]) { c.beginPath(); c.moveTo(x, y + d * 0.5); c.lineTo(x + s * 76, y + d * 1.25); c.stroke(); } }); const [x, y] = at(0, -0.35); c.fillStyle = '#ff7fa6'; c.beginPath(); c.ellipse(x, y, 24, 17, 0, 0, 7); c.fill(); }
  if (art === 6) { const cols = ['#ff5f7e', '#ff9f43', '#ffd93d', '#63d471', '#4dabf7', '#a06cf0']; put(0.62, -0.42, (x, y) => cols.forEach((k, i) => { c.strokeStyle = k; c.lineWidth = 5.5; c.beginPath(); c.arc(x, y, 36 - i * 5, PI, 0); c.stroke(); })); }
  if (art === 7) put(0.6, -0.36, (x, y, s) => { c.save(); c.translate(x, y); c.rotate(s * 0.25); for (const k of [-1, 1]) { c.fillStyle = '#6f5cf0'; c.beginPath(); c.ellipse(k * 15, -9, 16, 13, k * 0.5, 0, 7); c.fill(); c.fillStyle = '#4dc3f7'; c.beginPath(); c.ellipse(k * 12, 11, 11, 10, k * -0.4, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(k * 17, -11, 4, 0, 7); c.fill(); } c.strokeStyle = '#35202e'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, -14); c.lineTo(0, 16); c.stroke(); c.restore(); });
}
