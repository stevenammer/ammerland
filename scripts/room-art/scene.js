// Sets the bedroom up and photographs it: many soft-light exposures added together, like a real photo of a toy.
import { THREE, paint, gold, put, box, ball, ring, drawn, sheet, star, heart, group, tube } from './kit.js';
import * as M from './models.js';
import { LAYOUTS, THEMES, FRAME } from './layout.js';

const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NoToneMapping;
document.body.append(renderer.domElement);

// Something soft for shiny things to reflect: a pale room with two bright windows.
function surroundings() {
  const s = new THREE.Scene(), glow = (c, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide });
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){gl_FragColor=vec4(mix(vec3(.62,.46,.5),vec3(.95,.93,1.05),smoothstep(-.5,.8,p.y)),1.);}' })));
  for (const [x, y, z, w, h, k] of [[-9, 9, 10, 5, 6, 9], [8, 10, 9, 3, 5, 5], [0, 14, 2, 10, 3, 3]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glow('#fff6ea', k)); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); }
  return new THREE.PMREMGenerator(renderer).fromScene(s, 0.03).texture;
}
const env = surroundings();

const quadScene = new THREE.Scene(), quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const addMat = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, k: { value: 1 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform sampler2D t;uniform float k;varying vec2 u;void main(){gl_FragColor=texture2D(t,u)*k;}', blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, depthTest: false, depthWrite: false });
quadScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), addMat));
const halton = (i, b) => { let f = 1, r = 0; while (i) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

function expose(scene, camera, w, h, samples, warm = 1) {
  const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }), sum = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, depthBuffer: false });
  const key = new THREE.DirectionalLight('#fff0dc', 2.3), dome = new THREE.DirectionalLight('#f4efff', 1.75);
  for (const l of [key, dome]) { l.castShadow = true; l.shadow.mapSize.set(2048, 2048); Object.assign(l.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 80 }); l.shadow.bias = -0.0004; l.shadow.normalBias = 0.025; l.shadow.radius = 2; scene.add(l, l.target); l.target.position.set(0, 1.5, 3); }
  scene.environment = env; scene.environmentIntensity = 0.34;
  renderer.setPixelRatio(1); renderer.setSize(w, h, false); renderer.autoClear = true; renderer.setClearColor(0, 0);
  renderer.setRenderTarget(sum); renderer.clear();
  const base = camera.view ? { ...camera.view } : null;
  for (let i = 0; i < samples; i++) {
    const a = halton(i + 1, 2) * Math.PI * 2, r = Math.sqrt(halton(i + 1, 3)) * 0.16;
    key.position.set(-0.62 + Math.cos(a) * r, 1.05 + Math.sin(a) * r, 0.95).normalize().multiplyScalar(36).add(key.target.position);
    const u = halton(i + 1, 5), v = halton(i + 1, 7) * Math.PI * 2, rr = Math.sqrt(u) * 0.97;
    const d = new THREE.Vector3(Math.cos(v) * rr, Math.sqrt(1 - rr * rr), Math.sin(v) * rr).applyAxisAngle(new THREE.Vector3(1, 0, 0), 0.75);
    if (d.y < 0.08) d.y = 0.08; if (d.z < 0.05) d.z = 0.05;
    dome.position.copy(d.normalize().multiplyScalar(36)).add(dome.target.position);
    camera.setViewOffset(w, h, halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5, w, h);
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera);
    addMat.uniforms.t.value = rt.texture; addMat.uniforms.k.value = 1 / samples;
    renderer.setRenderTarget(sum); renderer.autoClear = false; renderer.render(quadScene, quadCam); renderer.autoClear = true;
  }
  camera.clearViewOffset(); if (base) camera.view = base;
  const px = new Float32Array(w * h * 4); renderer.readRenderTargetPixels(sum, 0, 0, w, h, px); renderer.setRenderTarget(null);
  rt.dispose(); sum.dispose(); scene.remove(key, dome, key.target, dome.target);
  return px;
}
// Bright, clean colour: highlights roll off without turning grey.
const GAIN = 0.7, RICH = 1.2;
function develop(px, w, h) {
  const out = new ImageData(w, h), d = out.data, enc = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055) * 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = ((h - 1 - y) * w + x) * 4, o = (y * w + x) * 4, a = Math.min(1, px[i + 3]);
    if (a < 0.003) continue;
    let r = (px[i] / a) * GAIN, g = (px[i + 1] / a) * GAIN, b = (px[i + 2] / a) * GAIN; const grey = r * 0.25 + g * 0.65 + b * 0.1; r = Math.max(0, grey + (r - grey) * RICH); g = Math.max(0, grey + (g - grey) * RICH); b = Math.max(0, grey + (b - grey) * RICH);
    const m = Math.min(r, g, b), off = m < 0.08 ? m - 6.25 * m * m : 0.04; r -= off; g -= off; b -= off;
    const peak = Math.max(r, g, b), start = 0.76;
    if (peak > start) { const k = 1 - start, np = 1 - (k * k) / (peak + k - start); r *= np / peak; g *= np / peak; b *= np / peak; const t = 1 - 1 / (0.15 * (peak - np) + 1); r += (np - r) * t; g += (np - g) * t; b += (np - b) * t; }
    d[o] = enc(r); d[o + 1] = enc(g); d[o + 2] = enc(b); d[o + 3] = a * 255;
  }
  return out;
}
function shot(img, trim) {
  const c = document.createElement('canvas'), { width: w, height: h, data } = img;
  let x0 = 0, y0 = 0, x1 = w, y1 = h;
  if (trim) { x0 = w; y0 = h; x1 = 0; y1 = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 5) { if (x < x0) x0 = x; if (x >= x1) x1 = x + 1; if (y < y0) y0 = y; if (y >= y1) y1 = y + 1; } }
  if (x1 <= x0) return null;
  c.width = x1 - x0; c.height = y1 - y0; c.getContext('2d').putImageData(img, -x0, -y0);
  return { png: c.toDataURL('image/png'), rect: [x0, y0, x1 - x0, y1 - y0] };
}

function shell(theme, L) {
  const T = THEMES[theme], g = new THREE.Group();
  const paperTex = drawn(256, 256, (c, w, h) => {
    c.fillStyle = T.wall; c.fillRect(0, 0, w, h);
    if (T.pattern === 'stripes') { c.fillStyle = T.wall2; c.fillRect(0, 0, 64, h); c.fillRect(128, 0, 64, h); }
    const dot = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }, st = (x, y, R) => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? R * 0.48 : R; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.fill(); };
    const he = (x, y, s) => { c.beginPath(); c.moveTo(x, y + s); c.bezierCurveTo(x - s * 1.7, y - s * 0.2, x - s * 0.8, y - s * 1.2, x, y - s * 0.4); c.bezierCurveTo(x + s * 0.8, y - s * 1.2, x + s * 1.7, y - s * 0.2, x, y + s); c.fill(); };
    c.fillStyle = T.motif;
    if (T.pattern === 'hearts') { he(64, 64, 16); he(192, 192, 16); c.globalAlpha = 0.7; dot(192, 64, 7); dot(64, 192, 7); }
    if (T.pattern === 'stars') { st(64, 64, 20); st(192, 192, 20); dot(192, 64, 7); dot(64, 192, 7); }
    if (T.pattern === 'clouds') for (const [x, y] of [[70, 70], [198, 198]]) { dot(x, y, 20); dot(x - 22, y + 7, 14); dot(x + 22, y + 7, 14); }
    if (T.pattern === 'dots') { dot(64, 64, 13); dot(192, 192, 13); dot(192, 64, 6); dot(64, 192, 6); }
  }, [22, 14]);
  const wall = sheet(44, 28, new THREE.MeshStandardMaterial({ map: paperTex, roughness: 0.95 })); put(wall, 0, 14, 0, g);
  // white panelling below
  const white = paint(T.trim, 0.25), hgt = L.panel;
  put(box(44, hgt, 0.1, white, 0.03), 0, hgt / 2, 0.03, g); put(box(44, 0.14, 0.2, white, 0.06), 0, hgt, 0.08, g); put(box(44, 0.34, 0.2, white, 0.06), 0, 0.17, 0.08, g);
  for (let x = -21; x <= 21; x += 1.5) { put(box(1.18, hgt - 0.72, 0.05, white, 0.06), x + 0.75, hgt / 2 + 0.12, 0.09, g); put(box(0.98, hgt - 0.92, 0.05, paint(T.trim2, 0.15), 0.06), x + 0.75, hgt / 2 + 0.12, 0.1, g); }
  // floor
  const wood = drawn(1024, 1024, (c, w, h) => {
    const rnd = (() => { let k = 7; return () => { k = (k * 16807) % 2147483647; return k / 2147483647; }; })();
    if (T.floor === 'wood') for (let r = 0; r < 8; r++) { let x = -rnd() * 400; while (x < w) { const l = 330 + rnd() * 260, s = Math.floor(rnd() * 4); c.fillStyle = T.boards[s]; c.fillRect(x, r * 128, l, 128); c.globalAlpha = 0.1; c.strokeStyle = '#6b3c1c'; c.lineWidth = 3; for (let i = 0; i < 5; i++) { const y = r * 128 + 12 + rnd() * 104; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + l * 0.3, y + rnd() * 18 - 9, x + l * 0.6, y + rnd() * 18 - 9, x + l, y); c.stroke(); } c.globalAlpha = 0.3; c.fillStyle = '#7a4623'; c.fillRect(x, r * 128, 4, 128); c.globalAlpha = 1; x += l; } c.globalAlpha = 0.3; c.fillStyle = '#7a4623'; c.fillRect(0, r * 128, w, 4); c.globalAlpha = 1; }
    else for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.fillStyle = T.boards[(x + y) % 2]; c.fillRect(x * 128, y * 128, 128, 128); }
  }, [4.4, 4.4]);
  const floor = sheet(44, 44, new THREE.MeshPhysicalMaterial({ map: wood, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.4 })); put(floor, 0, 0, 22, g, -Math.PI / 2);
  // round rug
  if (L.rug) {
    const [px, py, r] = L.rug, p = L.at(px, py, false), rug = drawn(1024, 1024, (c, w) => { const m = w / 2; T.rug.forEach((k, i) => { c.fillStyle = k; c.beginPath(); c.arc(m, m, m * (1 - i * 0.17), 0, 7); c.fill(); }); c.fillStyle = T.rugStar; c.beginPath(); for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8, q = i % 2 ? 0.2 : 0.36; c.lineTo(m + Math.cos(a) * m * q, m + Math.sin(a) * m * q); } c.fill(); });
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.07, 90), [paint(T.rug[0], 0.05), new THREE.MeshPhysicalMaterial({ map: rug, roughness: 1, sheen: 0.7, sheenColor: new THREE.Color('#fff') }), paint(T.rug[0])]); put(disc, p.x, 0.035, p.z, g); put(ring(r, 0.075, paint(T.rug[1], 0.05)), p.x, 0.05, p.z, g, Math.PI / 2);
    for (let i = 0; i < 44; i++) { const a = (i / 44) * Math.PI * 2; put(ball(0.1, paint(i % 2 ? T.rug[0] : '#ffffff', 0.05)), p.x + Math.cos(a) * (r + 0.13), 0.08, p.z + Math.sin(a) * (r + 0.13), g); }
  }
  // paper flags and fairy lights along the top
  const flags = ['#ff6f9f', '#ffd24a', '#7fe0b9', '#79cdf7', '#b99af5'], n = L.flags;
  for (let k = -3; k <= 3; k++) { const a = L.at(k * n * 100 + L.W / 2 - n * 50, L.flagY, true), b = L.at((k + 1) * n * 100 + L.W / 2 - n * 50, L.flagY, true), pt = (u) => [a.x + (b.x - a.x) * u, a.y - Math.sin(u * Math.PI) * 0.42, 0.14]; put(tube([0, 0.25, 0.5, 0.75, 1].map(pt), 0.018, paint('#fff', 0.3)), 0, 0, 0, g);
    const m = Math.round(n * 2.3); for (let i = 0; i < m; i++) { const [x, y, z] = pt((i + 0.5) / m), s = new THREE.Shape(); s.moveTo(-0.17, 0); s.lineTo(0.17, 0); s.lineTo(0, -0.36); s.closePath(); const f = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.015, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.01 }), paint(flags[(i + k + 50) % 5], 0.15)); put(f, x, y - 0.02, z, g, 0.08, 0, Math.cos(((i + 0.5) / m) * Math.PI) * -0.25); } }
  return g;
}

function setUp(name) {
  const F = FRAME[name], L = { ...LAYOUTS[name], ...F }, p = THREE.MathUtils.degToRad(L.pitch), D = 46;
  const cam = new THREE.PerspectiveCamera(2 * THREE.MathUtils.radToDeg(Math.atan(L.PH / 200 / D)), L.PW / L.PH, 5, 120), cy = (L.seam - L.H / 2) / 100 / Math.cos(p), c = new THREE.Vector3(0, cy, 0);
  cam.position.set(0, cy + Math.sin(p) * D, Math.cos(p) * D); cam.lookAt(c); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  // From a pixel of the design to a place on the floor or the wall.
  L.at = (px, py, onWall) => {
    const nx = (px - L.W / 2) / (L.PW / 2), ny = -(py - L.H / 2) / (L.PH / 2), v = new THREE.Vector3(nx, ny, 0.5).unproject(cam).sub(cam.position).normalize();
    const t = onWall ? -cam.position.z / v.z : -cam.position.y / v.y;
    return cam.position.clone().addScaledVector(v, t);
  };
  L.to = (w) => { const v = w.clone().project(cam); return [+(L.W / 2 + v.x * L.PW / 2).toFixed(1), +(L.H / 2 - v.y * L.PH / 2).toFixed(1)]; };
  return { L, cam };
}
const HIDE = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
// what: 'room' (no furniture, only its shadows), 'all', or the name of one thing.
window.shoot = async ({ layout, theme = 'rosy', what = 'all', scale = 1, samples = 24, off = [] }) => {
  await document.fonts.load('700 60px Fredoka');
  const dark = what === 'lampoff'; if (dark) what = 'lamp';
  const { L, cam } = setUp(layout), scene = new THREE.Scene(), spots = {}, w = Math.round(L.PW * scale), h = Math.round(L.PH * scale);
  const room = shell(theme, L); scene.add(room);
  if (what !== 'room' && what !== 'all') room.traverse((o) => { if (o.isMesh) { o.material = HIDE; o.castShadow = false; } });
  for (const [name, [px, py, s = 1, ry = 0, wall = false, model = name, ...args]] of Object.entries(L.things)) {
    if (off.includes(name) && name !== what) continue;
    const o = M[model](...(dark && name === 'lamp' ? [false] : args)), at = L.at(px, py, wall); o.position.set(at.x, wall ? at.y : 0, wall ? 0.07 : at.z); o.rotation.y = ry; o.scale.setScalar(s); scene.add(o); o.updateMatrixWorld(true);
    o.traverse((c) => { if (c.userData.spot) spots[name + '.' + c.userData.spot] = L.to(c.getWorldPosition(new THREE.Vector3())); });
    if (what !== 'all' && what !== name) o.traverse((c) => { if (c.isMesh) c.material = HIDE; });
  }
  const img = develop(expose(scene, cam, w, h, samples), w, h), out = shot(img, what !== 'room' && what !== 'all');
  scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  if (!out) return null;
  // Back to design pixels, measured from the corner of the 800x1280 (or 1280x800) design.
  out.rect = [out.rect[0] / scale - (L.PW - L.W) / 2, out.rect[1] / scale - (L.PH - L.H) / 2, out.rect[2] / scale, out.rect[3] / scale].map((v) => +v.toFixed(1));
  out.spots = Object.fromEntries(Object.entries(spots).filter(([k]) => what === 'all' || k.startsWith(what + '.')));
  return out;
};
// One thing by itself, seen from a little above, on nothing: friends and the present.
window.portrait = async ({ model, args = [], size = 600, height = 3, y = 1.4, pitch = 9, samples = 32, turn = 0, whole = false }) => {
  await document.fonts.load('700 60px Fredoka');
  const scene = new THREE.Scene(), o = M[model](...args); o.rotation.y = turn; scene.add(o);
  const p = THREE.MathUtils.degToRad(pitch), D = 40, cam = new THREE.PerspectiveCamera(2 * THREE.MathUtils.radToDeg(Math.atan(height / 2 / D)), 1, 5, 100);
  cam.position.set(0, y + Math.sin(p) * D, Math.cos(p) * D); cam.lookAt(0, y, 0); cam.updateMatrixWorld();
  const out = shot(develop(expose(scene, cam, size, size, samples), size, size), !whole);
  out.rect = out.rect.map((v) => +(v / size).toFixed(4)); return out;
};
window.LAYOUTS = LAYOUTS; window.THEMES = THEMES; window.FRAME = FRAME; window.sceneReady = true;
