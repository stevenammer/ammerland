// Pattern paint. The same shapes are worked out twice: once in the shader, so they are drawn crisp,
// and once here, so the seeker scores exactly what she sees. One tile is one world unit, like the walls.
export const PRINTS = ['stripes', 'dots', 'checks', 'stars', 'waves', 'hearts', 'flowers'];
export const COPY = 8; // added to a print's number when it is lined up with the wall behind her
export const printNo = (pat) => PRINTS.indexOf(pat) + 1; // 0 is plain
export const printName = (n) => PRINTS[(n % COPY) - 1] || 'plain';

const fract = (v) => v - Math.floor(v);
const hyp = Math.hypot;
function star(x, y, r) {
  const wedge = Math.PI / 5, half = wedge, a0 = Math.atan2(x, -y), rho = hyp(x, y);
  const a = Math.abs(a0 - Math.round(a0 / (2 * wedge)) * 2 * wedge);
  const bx = 0.48 * r * Math.cos(half) - r, by = 0.48 * r * Math.sin(half);
  const px = rho * Math.cos(a) - r, py = rho * Math.sin(a);
  return (bx * py - by * px) / hyp(bx, by);
}
// More than 0 inside the shape. u and v are world units; the picture repeats every 1.
export function inPrint(n, u, v) {
  const x = fract(u) * 4, y = (1 - fract(v)) * 4;
  switch (n % COPY) {
    case 1: return 0.225 - Math.abs(fract(x) - 0.225);
    case 2: { const row = Math.floor(y + 0.5), dx = x - (((row % 2) + 2) % 2) * 0.5; return 0.23 - hyp(dx - Math.floor(dx + 0.5), y - row); }
    case 3: { const e = Math.min(Math.min(fract(x), 1 - fract(x)), Math.min(fract(y), 1 - fract(y))); return (Math.floor(x) + Math.floor(y)) % 2 ? e : -e; }
    case 4: return Math.max(star(x - 1, y - 1, 0.62), star(x - 3, y - 3, 0.62), star(x - 3, y - 1, 0.3), star(x - 1, y - 3, 0.3));
    case 5: { const s = Math.sin(x * Math.PI) * 0.22, slope = Math.cos(x * Math.PI) * 0.22 * Math.PI; return 0.15 - Math.abs(fract(y - s) - 0.5) / Math.sqrt(1 + slope * slope); }
    case 6: { const row = Math.floor(y), cx = fract(x + (row % 2) * 0.5) - 0.5, cy = fract(y) - 0.46, hx = cx * 2.9, hy = -cy * 2.9, q = hx * hx + hy * hy - 1; return -(q * q * q - hx * hx * hy * hy * hy) * 0.12; }
    case 7: { const row = Math.floor(y), cx = fract(x + (row % 2) * 0.5) - 0.5, cy = fract(y) - 0.5; return 0.4 * (0.68 + 0.32 * Math.cos(5 * Math.atan2(cx, -cy))) - hyp(cx, cy); }
    default: return -1;
  }
}

export const PRINT_GLSL = `
float pStar(vec2 p, float r){
  float w = 0.6283185, a0 = atan(p.x, -p.y), rho = length(p);
  float a = abs(a0 - floor(a0 / (2.0 * w) + 0.5) * 2.0 * w);
  vec2 b = vec2(0.48 * r * cos(w) - r, 0.48 * r * sin(w)), q = vec2(rho * cos(a) - r, rho * sin(a));
  return (b.x * q.y - b.y * q.x) / length(b);
}
float inPrint(int n, vec2 uv){
  vec2 p = vec2(fract(uv.x), 1.0 - fract(uv.y)) * 4.0, f = fract(p);
  if (n == 1) return 0.225 - abs(f.x - 0.225);
  if (n == 2) { float row = floor(p.y + 0.5), dx = p.x - mod(row, 2.0) * 0.5; return 0.23 - length(vec2(dx - floor(dx + 0.5), p.y - row)); }
  if (n == 3) { float e = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)); return mod(floor(p.x) + floor(p.y), 2.0) > 0.5 ? e : -e; }
  if (n == 4) return max(max(pStar(p - vec2(1.0, 1.0), 0.62), pStar(p - vec2(3.0, 3.0), 0.62)), max(pStar(p - vec2(3.0, 1.0), 0.3), pStar(p - vec2(1.0, 3.0), 0.3)));
  if (n == 5) { float s = sin(p.x * 3.14159265) * 0.22, k = cos(p.x * 3.14159265) * 0.6911504; return 0.15 - abs(fract(p.y - s) - 0.5) / sqrt(1.0 + k * k); }
  if (n == 6) { vec2 c = vec2(fract(p.x + mod(floor(p.y), 2.0) * 0.5) - 0.5, 0.46 - f.y) * 2.9; float q = dot(c, c) - 1.0; return -(q * q * q - c.x * c.x * c.y * c.y * c.y) * 0.12; }
  if (n == 7) { vec2 c = vec2(fract(p.x + mod(floor(p.y), 2.0) * 0.5) - 0.5, f.y - 0.5); return 0.4 * (0.68 + 0.32 * cos(5.0 * atan(c.x, -c.y))) - length(c); }
  return -1.0;
}`;
