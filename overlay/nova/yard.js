// Nova's back yard. Everything that stays still is one mesh with its light painted in.
import { THREE, shadowDisc } from '../squish3d/soft.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), SUN = V(-0.45, 0.8, 0.5).normalize();
// Collects shapes with a colour each, lights them once, and hands back a single mesh.
export function painter(standing = true) {
  const pos = [], col = [], c = new THREE.Color(), n = V(), dark = new THREE.Color('#5a3f8c');
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const api = {
    add(geo, color, x = 0, y = 0, z = 0, { rot = [0, 0, 0], scale = [1, 1, 1], top = null, glow = 0 } = {}) {
      const g = (geo.index ? geo.toNonIndexed() : geo.clone()); q.setFromEuler(e.set(...rot)); g.applyMatrix4(m4.compose(V(x, y, z), q, V(...(Array.isArray(scale) ? scale : [scale, scale, scale]))));
      const p = g.attributes.position, nor = g.attributes.normal; g.computeBoundingBox(); const lo = g.boundingBox.min.y, hi = g.boundingBox.max.y - lo || 1, t = top && new THREE.Color(top), base = new THREE.Color(color);
      for (let i = 0; i < p.count; i++) {
        n.fromBufferAttribute(nor, i).normalize(); c.copy(base); if (t) c.lerp(t, (p.getY(i) - lo) / hi);
        const light = Math.max(glow, Math.min(1, (n.dot(SUN) + 0.7) / 1.5)), near = standing ? Math.min(1, 0.72 + p.getY(i) * 0.7) : 1;
        const r = c.r, gg = c.g, b = c.b; c.lerp(dark, (1 - light) * 0.42).multiplyScalar((0.72 + 0.36 * light) * Math.max(glow, near));
        if (glow > 0.9) c.setRGB(r, gg, b);
        pos.push(p.getX(i), p.getY(i), p.getZ(i)); col.push(c.r, c.g, c.b);
      }
      return api;
    },
    build(material) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      return new THREE.Mesh(g, material || new THREE.MeshBasicMaterial({ vertexColors: true }));
    },
  };
  return api;
}
export function rounded(w, h, d, r = 0.05) {
  const s = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r;
  s.absarc(x, y, r, 0, Math.PI / 2); s.absarc(-x, y, r, Math.PI / 2, Math.PI); s.absarc(-x, -y, r, Math.PI, Math.PI * 1.5); s.absarc(x, -y, r, Math.PI * 1.5, Math.PI * 2);
  const b = Math.min(r, d / 2 - 0.001) * 0.7, g = new THREE.ExtrudeGeometry(s, { depth: d - b * 2, bevelSize: b * 0.6, bevelThickness: b, bevelSegments: 2, curveSegments: 4 }); g.translate(0, 0, -d / 2 + b); return g;
}
const words = (text, w, h, bg, fg, font) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 4); return new THREE.CanvasTexture(c); };

export function makeYard(scene) {
  const yard = new THREE.Group(); scene.add(yard);
  // Lawn with mowing stripes, fading into the hills.
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#7ccf5a'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 16; i += 2) { g.fillStyle = 'rgba(255,255,170,.17)'; g.fillRect(i * 32, 0, 32, 512); }
  for (let i = 0; i < 2600; i++) { g.strokeStyle = i % 2 ? 'rgba(40,120,50,.2)' : 'rgba(225,255,150,.24)'; g.lineWidth = 1.4; const x = Math.random() * 512, y = Math.random() * 512; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.random() * 4 - 2, y - 7); g.stroke(); }
  const glow = g.createRadialGradient(256, 256, 20, 256, 256, 170); glow.addColorStop(0, 'rgba(255,255,190,.38)'); glow.addColorStop(1, 'rgba(255,255,190,0)'); g.fillStyle = glow; g.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(c); tex.anisotropy = 4;
  const lawn = new THREE.Mesh(new THREE.CircleGeometry(13, 48), new THREE.MeshBasicMaterial({ map: tex })); lawn.rotation.x = -Math.PI / 2; yard.add(lawn);

  const p = painter(), ball = new THREE.IcosahedronGeometry(1, 3), post = rounded(0.34, 1.15, 0.1, 0.06), tube = new THREE.CylinderGeometry(1, 1, 1, 20);
  for (const [x, y, z, r, a] of [[-9, -3.4, -17, 7, '#86d08a'], [7, -4.4, -18, 8.4, '#74c582'], [-1, -5.6, -20, 9.6, '#a4dd9a'], [15, -4, -15, 7, '#8dd28c'], [-16, -4, -14, 7, '#79c986']]) p.add(ball, a, x, y, z, { scale: [r, r * 0.9, r * 0.6], glow: 0.7 });
  // Picket fence all the way round the back.
  for (let i = 0; i < 38; i++) {
    const a = Math.PI * (1 + (i + 0.5) / 38), R = 6.6, x = Math.cos(a) * R, z = Math.sin(a) * R * 0.86, rot = -a - Math.PI / 2;
    p.add(post, '#fff8ee', x, 0.6, z, { rot: [0, rot, 0] }); p.add(new THREE.ConeGeometry(0.21, 0.24, 4), '#fff8ee', x, 1.27, z, { rot: [0, rot + Math.PI / 4, 0], scale: [1, 1, 0.5] });
    for (const y of [0.42, 0.9]) p.add(rounded(0.62, 0.12, 0.05, 0.02), '#f1e3d3', x, y, z - 0.09, { rot: [0, rot, 0] });
  }
  // Bushes and flowers along it.
  for (let i = 0; i < 15; i++) { const a = Math.PI * (1.03 + (i * 0.94) / 14), x = Math.cos(a) * 5.9, z = Math.sin(a) * 5.0, r = 0.42 + (i % 3) * 0.12; if (Math.abs(x + 2.2) < 1.2) continue; for (const [dx, dy, k] of [[0, 0.3, 1], [0.35, 0.2, 0.7], [-0.36, 0.22, 0.75]]) p.add(ball, ['#4fb35a', '#5cc064', '#47a856'][i % 3], x + dx, dy * r * 2, z, { scale: r * k, top: '#a6e27a' }); for (let f = 0; f < 5; f++) p.add(ball, ['#ff7fb4', '#ffd84d', '#ffffff', '#b58bff'][(i + f) % 4], x + (f - 2) * 0.2, 0.42 + ((f * 7) % 5) * 0.1, z + r * 0.82, { scale: 0.062, glow: 0.8 }); }
  for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 1.9 + (i % 7) * 0.42, x = Math.cos(a) * r, z = Math.sin(a) * r * 0.8 - 0.9; if (Math.abs(x) < 1.0 && z > -1.6) continue; const col = ['#ffffff', '#ffd84d', '#ff9ac6'][i % 3]; p.add(tube, '#4fae52', x, 0.08, z, { scale: [0.012, 0.16, 0.012] }); for (let k = 0; k < 5; k++) p.add(ball, col, x + Math.cos(k * 1.257) * 0.042, 0.175, z + Math.sin(k * 1.257) * 0.042, { scale: [0.034, 0.018, 0.034], glow: 0.85 }); p.add(ball, '#ffb02e', x, 0.185, z, { scale: 0.024, glow: 0.8 }); }
  // Her house.
  const H = [-1.72, 0, -3.2], hr = 0.5, at = (x, y, z) => [H[0] + x * Math.cos(hr) + z * Math.sin(hr), y, H[2] - x * Math.sin(hr) + z * Math.cos(hr)];
  p.add(rounded(1.7, 1.25, 1.4, 0.08), '#ff9a76', ...at(0, 0.66, 0), { rot: [0, hr, 0], top: '#ffb48f' });
  for (const y of [0.3, 0.62, 0.94]) p.add(rounded(1.74, 0.03, 1.44, 0.01), '#e97f5d', ...at(0, y, 0), { rot: [0, hr, 0] });
  const gable = new THREE.Shape(); gable.moveTo(-0.86, 0); gable.lineTo(0.86, 0); gable.lineTo(0, 0.82); const gab = new THREE.ExtrudeGeometry(gable, { depth: 1.36, bevelEnabled: false }); gab.translate(0, 0, -0.68); p.add(gab, '#ffb48f', ...at(0, 1.27, 0), { rot: [0, hr, 0] });
  for (const s of [-1, 1]) { const g2 = rounded(1.36, 0.13, 1.8, 0.05); g2.rotateZ(-s * 0.76); g2.translate(s * 0.49, 0, 0); p.add(g2, '#5d8bf4', ...at(0, 1.72, 0), { rot: [0, hr, 0], top: '#84aaff' }); }
  const arch = new THREE.Shape(); arch.moveTo(-0.4, 0); arch.lineTo(0.4, 0); arch.lineTo(0.4, 0.5); arch.absarc(0, 0.5, 0.4, 0, Math.PI); const rim = new THREE.ExtrudeGeometry(arch, { depth: 0.05, bevelSize: 0.05, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 14 });
  p.add(rim, '#fff3e2', ...at(0, 0.06, 0.7), { rot: [0, hr, 0] }); p.add(new THREE.ShapeGeometry(arch, 14), '#6b3a4a', ...at(0, 0.06, 0.79), { rot: [0, hr, 0], glow: 0.95 });
  p.add(rounded(0.92, 0.3, 0.08, 0.07), '#fff3e2', ...at(0, 1.36, 0.74), { rot: [0, hr, 0] });
  // A big tree with a swing of light under it.
  p.add(new THREE.CylinderGeometry(0.24, 0.4, 2.5, 12), '#a8714c', 2.15, 1.2, -4.0); for (const [x, y, z, r] of [[2.9, 3.2, -3.7, 1.25], [2.0, 2.8, -3.5, 0.85], [3.9, 2.85, -3.6, 0.95], [3.2, 4.0, -3.8, 0.95], [2.4, 3.7, -3.6, 0.8]]) p.add(ball, '#4eaf57', x - 0.8, y, z - 0.4, { scale: r, top: '#a7e277' });
  for (const [x, y, z] of [[2.0, 2.4, -2.72], [2.8, 2.7, -2.5], [3.5, 3.4, -2.72], [2.6, 3.6, -2.85], [3.9, 2.5, -2.72], [3.1, 2.2, -2.68]]) p.add(ball, '#ff5b5b', x - 0.8, y, z - 0.4, { scale: 0.12, top: '#ff9a7a' });
  // Toy basket.
  p.add(new THREE.CylinderGeometry(0.36, 0.28, 0.36, 18), '#e6ad66', 1.3, 0.18, -1.75, { top: '#f6cf90' }); p.add(ball, '#c9ef45', 1.22, 0.42, -1.7, { scale: 0.15 }); p.add(ball, '#ff7fb4', 1.46, 0.4, -1.74, { scale: 0.13 }); p.add(ball, '#63b7ff', 1.32, 0.42, -1.92, { scale: 0.13 });
  yard.add(p.build());
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.24), new THREE.MeshBasicMaterial({ map: words('NOVA', 256, 76, '#fff3e2', '#7b4a9e', '700 62px Fredoka, sans-serif') })); sign.position.set(...at(0, 1.36, 0.8)); sign.rotation.y = hr; yard.add(sign);
  for (const [x, z, w] of [[-1.62, -3.0, 3.1], [2.15, -3.9, 3.4], [1.3, -1.72, 1.0]]) { const s = shadowDisc(w, 0.36); s.position.set(x, 0.012, z); yard.add(s); }

  // Grass that leans with the breeze and under her paws.
  const blade = new THREE.BufferGeometry(), bp = [], bh = [];
  for (let k = 0; k < 4; k++) { const a = k * 1.7, x = Math.cos(a) * 0.035, z = Math.sin(a) * 0.035, w = 0.013, l = 0.09 + (k % 2) * 0.05, dx = Math.cos(a) * 0.035; bp.push(x - w, 0, z, x + w, 0, z, x + dx, l, z + Math.sin(a) * 0.035); bh.push(0, 0, 1); }
  blade.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); blade.setAttribute('aH', new THREE.Float32BufferAttribute(bh, 1));
  const many = 620, spots = new Float32Array(many * 4); for (let i = 0; i < many; i++) { const a = Math.random() * 6.283, r = 0.55 + Math.pow(Math.random(), 0.7) * 5; spots.set([Math.cos(a) * r, Math.sin(a) * r * 0.85 - 0.6, 0.7 + Math.random() * 0.9, Math.random()], i * 4); }
  const tufts = new THREE.InstancedBufferGeometry(); tufts.index = null; tufts.attributes = blade.attributes; tufts.setAttribute('aSpot', new THREE.InstancedBufferAttribute(spots, 4)); tufts.instanceCount = many;
  const grass = new THREE.Mesh(tufts, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uTime: { value: 0 }, uPup: { value: V(0, 0, 0) } },
    vertexShader: 'attribute vec4 aSpot; attribute float aH; uniform float uTime; uniform vec3 uPup; varying vec3 vC; void main(){ float c=cos(aSpot.w*6.28), s=sin(aSpot.w*6.28); vec3 p=position*aSpot.z; p.xz=mat2(c,-s,s,c)*p.xz; p.xz+=aSpot.xy; vec2 d=p.xz-uPup.xz; float n=exp(-dot(d,d)*3.0); p.x+=aH*(sin(uTime*1.8+aSpot.x*2.0+aSpot.y)*0.025)+aH*n*0.08*sign(d.x); p.y*=1.0-n*0.7; vC=mix(vec3(0.36,0.68,0.3),vec3(0.72,0.93,0.42),aH)*(0.92+0.16*aSpot.w); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0); }',
    fragmentShader: 'precision mediump float; varying vec3 vC; void main(){ gl_FragColor=vec4(vC,1.0); }' })); grass.frustumCulled = false; yard.add(grass);

  // One butterfly that goes where it likes.
  const wing = new THREE.CircleGeometry(0.075, 10); wing.scale(1, 0.8, 1); wing.translate(0.07, 0, 0); const wm = new THREE.MeshBasicMaterial({ color: '#ffb43d', side: THREE.DoubleSide });
  const fly = new THREE.Group(), wings = [1, -1].map((s) => { const h = new THREE.Group(), w = new THREE.Mesh(wing, wm); w.rotation.x = -Math.PI / 2; if (s < 0) w.scale.x = -1; h.add(w); fly.add(h); return h; }); fly.position.set(1.4, 1.5, -1); scene.add(fly);
  const goal = V(1, 1.4, -0.5); let rest = 0;
  return {
    yard, fly, grass,
    step(dt, t, pup) {
      grass.material.uniforms.uTime.value = t; grass.material.uniforms.uPup.value.copy(pup);
      wings.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * (0.25 + 0.85 * Math.abs(Math.sin(t * 13))); });
      rest -= dt; if (rest < 0 || fly.position.distanceTo(goal) < 0.15) { rest = 2 + Math.random() * 3; goal.set((Math.random() - 0.5) * 2.6, 1.0 + Math.random() * 1.1, -1.4 + Math.random() * 1.4); }
      const d = goal.clone().sub(fly.position); fly.position.addScaledVector(d.normalize(), dt * 0.55); fly.position.y += Math.sin(t * 6) * dt * 0.25; fly.rotation.y = Math.atan2(d.x, d.z);
    },
  };
}
