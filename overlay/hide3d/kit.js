// Building blocks: patterned paint textures, soft shapes and a tiny scene builder.
// A pattern tile is exactly one world unit, so hidden Dabs can line up with what is behind them.
import * as THREE from './vendor/three.module.js';

export const PATTERNS = ['plain', 'stripes', 'dots', 'checks', 'stars', 'waves'];

export function drawPattern(g, size, c1, c2, pat) {
  g.fillStyle = c1;
  g.fillRect(0, 0, size, size);
  g.fillStyle = c2;
  g.strokeStyle = c2;
  const u = size / 4;
  if (pat === 'stripes') {
    for (let i = 0; i < 4; i++) g.fillRect(i * u, 0, u * 0.45, size);
  } else if (pat === 'dots') {
    for (let y = 0; y <= 4; y++) for (let x = 0; x <= 4; x++) {
      g.beginPath(); g.arc(x * u + (y % 2 ? u / 2 : 0), y * u, u * 0.23, 0, 7); g.fill();
    }
  } else if (pat === 'checks') {
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if ((x + y) % 2) g.fillRect(x * u, y * u, u, u);
  } else if (pat === 'stars') {
    const star = (x, y, r) => {
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5, k = i % 2 ? r * 0.48 : r;
        g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
      }
      g.fill();
    };
    for (const [x, y] of [[1, 1], [3, 3]]) star(x * u, y * u, u * 0.62);
    for (const [x, y] of [[3, 1], [1, 3]]) star(x * u, y * u, u * 0.3);
  } else if (pat === 'waves') {
    g.lineWidth = u * 0.3;
    for (let row = 0; row < 4; row++) {
      g.beginPath();
      for (let x = 0; x <= size; x += 4) g.lineTo(x, row * u + u / 2 + Math.sin((x / size) * Math.PI * 4) * u * 0.22);
      g.stroke();
    }
  }
}

const textures = new Map(), materials = new Map();
// Frees every room paint; called when the level changes so memory stays flat.
export function releasePaint() {
  textures.forEach((t) => t.dispose());
  materials.forEach((m) => m.dispose());
  textures.clear();
  materials.clear();
}
export const L = (c1, c2, pat) => ({ c1, c2: pat && pat !== 'plain' ? c2 : c1, pat: pat || 'plain' });
export const lookKey = (l) => `${l.pat}|${l.c1}|${l.c2}`;

export function makeTexture(look) {
    const c = document.createElement('canvas');
    c.width = c.height = look.pat === 'plain' ? 4 : 256;
    drawPattern(c.getContext('2d'), c.width, look.c1, look.c2, look.pat);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
}
export function texture(look) {
  const key = lookKey(look);
  let t = textures.get(key);
  if (!t) { t = makeTexture(look); textures.set(key, t); }
  return t;
}
export function material(look) {
  const key = lookKey(look);
  let m = materials.get(key);
  if (!m) { m = new THREE.MeshLambertMaterial({ map: texture(look) }); materials.set(key, m); }
  return m;
}

export function roundedBox(w, h, d, r) {
  r = Math.min(r, w / 2, h / 2, d / 2);
  const geo = new THREE.BoxGeometry(w, h, d, 5, 5, 5);
  const pos = geo.attributes.position, nor = geo.attributes.normal;
  const size = [w, h, d], v = [0, 0, 0];
  for (let i = 0; i < pos.count; i++) {
    const n = [0, 0, 0], inner = [0, 0, 0];
    for (let a = 0; a < 3; a++) {
      const half = size[a] / 2, k = Math.round((pos.array[i * 3 + a] / size[a] + 0.5) * 5);
      v[a] = [-half, -half + r * 0.4, -half + r, half - r, half - r * 0.4, half][k];
      inner[a] = Math.max(-half + r, Math.min(half - r, v[a]));
      n[a] = v[a] - inner[a];
    }
    const len = Math.hypot(...n) || 1;
    for (let a = 0; a < 3; a++) { n[a] /= len; v[a] = inner[a] + n[a] * r; }
    pos.setXYZ(i, ...v);
    nor.setXYZ(i, ...n);
  }
  return geo;
}

// Rewrites UVs from world position, so every surface shares one pattern scale.
export function worldUV(mesh) {
  mesh.updateMatrixWorld(true);
  const geo = mesh.geometry, pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv;
  const p = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
  // Round sides wrap the paint around, so dots stay round instead of smearing.
  const round = geo.parameters && geo.parameters.radiusTop !== undefined ? geo.parameters : null;
  const wrap = round && Math.max(1, Math.round((round.radiusTop + round.radiusBottom) * Math.PI * 4 * mesh.scale.x)) / 4;
  for (let i = 0; i < pos.count; i++) {
    if (round && Math.abs(geo.attributes.normal.getY(i)) < 0.7) { uv.setXY(i, uv.getX(i) * wrap, uv.getY(i) * round.height * mesh.scale.y); continue; }
    p.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
    n.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize();
    const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
    if (ay >= ax && ay >= az) uv.setXY(i, p.x, -p.z);
    else if (ax >= az) uv.setXY(i, p.z, p.y);
    else uv.setXY(i, p.x, p.y);
  }
  uv.needsUpdate = true;
}

let blobTex = null;
export function blob() {
  if (blobTex) return blobTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'), grad = g.createRadialGradient(32, 32, 4, 32, 32, 32);
  grad.addColorStop(0, 'rgba(30,10,60,.42)');
  grad.addColorStop(1, 'rgba(30,10,60,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  blobTex = new THREE.CanvasTexture(c);
  return blobTex;
}

// Draws all still pieces with the same paint in one go. The originals stay (hidden) for tapping.
export function batch(group, surfaces) {
  const sets = new Map();
  for (const m of surfaces) {
    if (m.userData.moves) continue;
    const key = `${m.material.uuid}|${m.castShadow}|${m.receiveShadow}`;
    if (!sets.has(key)) sets.set(key, []);
    sets.get(key).push(m);
  }
  for (const list of sets.values()) {
    if (list.length < 2) continue;
    const pos = [], nor = [], uv = [], index = [];
    for (const m of list) {
      const geo = m.geometry.clone().applyMatrix4(m.matrixWorld), base = pos.length / 3;
      for (const v of geo.attributes.position.array) pos.push(v);
      for (const v of geo.attributes.normal.array) nor.push(v);
      for (const v of geo.attributes.uv.array) uv.push(v);
      for (const i of geo.index.array) index.push(base + i);
      geo.dispose();
      m.visible = false;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(index);
    const mesh = new THREE.Mesh(geo, list[0].material);
    mesh.castShadow = list[0].castShadow;
    mesh.receiveShadow = list[0].receiveShadow;
    group.add(mesh);
  }
}

export function makeBuilder(group) {
  const surfaces = [], animated = [], events = [];
  function add(geo, look, x, y, z, o = {}) {
    const mesh = new THREE.Mesh(geo, o.glow ? new THREE.MeshBasicMaterial({ map: texture(look) }) : material(look));
    mesh.position.set(x, y, z);
    if (o.rot) mesh.rotation.set(...o.rot);
    if (o.scale) mesh.scale.set(...o.scale);
    mesh.castShadow = o.cast !== false;
    mesh.receiveShadow = !o.glow;
    mesh.userData.look = look;
    mesh.userData.moves = !!o.moves;
    group.add(mesh);
    worldUV(mesh);
    surfaces.push(mesh);
    return mesh;
  }
  const b = {
    surfaces, animated, events, add,
    box: (w, h, d, x, y, z, look, o = {}) => add(roundedBox(w, h, d, o.r ?? 0.08), look, x, y, z, o),
    cyl: (r1, r2, h, x, y, z, look, o = {}) => add(new THREE.CylinderGeometry(r1, r2, h, o.seg ?? 20), look, x, y, z, o),
    ball: (r, x, y, z, look, o = {}) => add(new THREE.SphereGeometry(r, 18, 14), look, x, y, z, o),
    cone: (r, h, x, y, z, look, o = {}) => add(new THREE.ConeGeometry(r, h, o.seg ?? 20), look, x, y, z, o),
    torus: (r, t, x, y, z, look, o = {}) => add(new THREE.TorusGeometry(r, t, 10, 28, o.arc ?? Math.PI * 2), look, x, y, z, o),
    disc: (r, x, y, z, look, o = {}) => add(new THREE.CircleGeometry(r, 36), look, x, y, z, { cast: false, ...o }),
    shadow(w, d, x, z, y = 0.012) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: blob(), transparent: true, depthWrite: false }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, y, z);
      group.add(m);
      return m;
    },
    animate(fn) { animated.push(fn); },
    // What the room does when something startles it. k runs 0 to 1; both ends are at rest.
    event(fn) { events.push(fn); },
  };
  return b;
}
