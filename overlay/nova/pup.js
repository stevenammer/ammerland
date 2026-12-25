// Nova: one seamless furry skin over a skeleton. Paws are planted by the ground they stand on,
// so every pose, trot and stretch is worked out as she goes and nothing slides.
import { THREE, SHADE, Spring, shadowDisc } from '../squish3d/soft.js';
import { BONES, NAMES, REST } from './bones.js';
import { MESH } from './pup-mesh.js';
import { COATS, paint } from './coat.js';

const bytes = (s) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const FUR = 0.042;

const FURV = `
#include <common>
#include <skinning_pars_vertex>
attribute vec3 color; attribute float aFur;
uniform float uShell, uTime; uniform vec4 uHand; uniform vec2 uWind;
varying vec3 vC, vN, vView, vRest; varying float vFur, vY, vStroke;
void main(){
  vec3 objectNormal = normal, transformed = position;
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  vec4 w = modelMatrix * vec4(transformed, 1.0);
  vec3 n = normalize(mat3(modelMatrix) * objectNormal);
  float len = aFur * ${FUR.toFixed(3)};
  // Under a hand the fur lies flat, and the skin gives a little.
  vec3 to = w.xyz - uHand.xyz; float near = exp(-dot(to, to) / 0.045) * uHand.w;
  w.xyz -= n * near * 0.035;
  vec3 droop = vec3(uWind.x, -0.55, uWind.y) * uShell * uShell;
  w.xyz += (n * uShell * (1.0 - near * 0.75) + droop * 0.5) * len;
  vC = color; vRest = position; vFur = aFur; vN = n; vY = w.y; vStroke = near;
  vView = cameraPosition - w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FURF = `
precision highp float;
uniform float uShell, uFine; varying vec3 vC, vN, vView, vRest; varying float vFur, vY, vStroke;
float hash(vec3 p){ p = fract(p*0.3183099 + 0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float lump(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x), mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x), f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x), mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x), f.y), f.z); }
void main(){
  vec3 N = normalize(vN), Vw = normalize(vView);
  float strand = lump(vRest * vec3(112.0, 62.0, 112.0)), tuft = lump(vRest * vec3(21.0, 11.0, 21.0));
  if(uShell > 0.0 && strand * (0.66 + 0.62 * tuft) < 0.12 + uShell * 0.68) discard;
  vec3 n = normalize(N + (vec3(tuft, strand, 1.0 - tuft) - 0.5) * 0.36);
  float wrap = clamp((dot(n, normalize(vec3(-0.45, 0.8, 0.5))) + 0.6) / 1.6, 0.0, 1.0);
  vec3 shade = vC * vC * vec3(0.66, 0.6, 0.74) + vC * 0.12;
  vec3 col = mix(shade, vC * vec3(0.97, 0.95, 0.92), smoothstep(0.0, 0.85, wrap));
  col *= mix(mix(1.0, 0.8, min(1.0, vFur * 1.8)), 1.04, uShell) * (0.9 + 0.2 * strand);
  float nv = clamp(dot(N, Vw), 0.0, 1.0);
  col += (vC * 0.4 + 0.16) * pow(1.0 - nv, 2.6) * (0.25 + 0.75 * clamp(N.y * 0.6 + 0.5, 0.0, 1.0)) * 0.7;
  col += vec3(0.5, 0.72, 0.4) * vC * clamp(-N.y, 0.0, 1.0) * 0.16; // grass light from below
  col *= mix(0.8, 1.0, smoothstep(0.0, 0.35, vY));
  gl_FragColor = vec4(col, 1.0);
}`;

const GLOSSV = 'varying vec3 vN, vV, vO; void main(){ vO = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }';
export function glossy(color, gloss = 0.8) {
  return new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Color(color) }, uG: { value: gloss } }, vertexShader: GLOSSV,
    fragmentShader: `precision highp float; uniform vec3 uC; uniform float uG; varying vec3 vN, vV, vO; ${SHADE} void main(){ gl_FragColor = vec4(shade(uC, normalize(vN), normalize(vV), uG), 1.0); }` });
}
// Big wet eyes: a brown iris that looks where she looks, a soft ring, and two lights that stay put.
const eyeMaterial = () => new THREE.ShaderMaterial({
  uniforms: { uLook: { value: new THREE.Vector2() }, uWide: { value: 0 }, uIris: { value: new THREE.Color('#7a4526') } }, vertexShader: GLOSSV,
  fragmentShader: `precision highp float; uniform vec2 uLook; uniform float uWide; uniform vec3 uIris; varying vec3 vN, vV, vO;
  void main(){ vec3 o = normalize(vO), N = normalize(vN);
    float d = distance(o.xy, uLook) ; float size = 1.06 - 0.42 * uWide;
    vec3 white = vec3(0.98, 0.97, 0.95) * (0.78 + 0.22 * o.y);
    vec3 iris = uIris * (0.5 + 1.1 * smoothstep(0.35, -0.75, o.y - uLook.y)) ;
    vec3 col = mix(iris, vec3(0.06, 0.03, 0.05), smoothstep(size * 0.70, size * 0.52, d));
    col = mix(col, uIris * 0.25, smoothstep(size * 0.78, size * 0.98, d));
    col = mix(col, white, smoothstep(size * 0.97, size * 1.05, d));
    col += smoothstep(0.27, 0.2, distance(o.xy, vec2(-0.2, 0.4))) + 0.75 * smoothstep(0.12, 0.07, distance(o.xy, vec2(0.22, -0.36)));
    col += 0.14 * smoothstep(0.75, 1.0, length(N.xy));
    gl_FragColor = vec4(col, 1.0); }`,
});

// Where her body and paws go. Paws are [x, y, z] for the left one; the right is a mirror unless given.
const STAND = { hy: 0.62, hz: -0.32, hp: 0, roll: 0, cp: 0, np: 0, arm: [0.18, 0, 0.21], leg: [0.19, 0, -0.4], tail: 0.1, mouth: 0.3, ear: 0, lid: 0, flip: 0, brow: 0 };
export const POSES = {
  stand: STAND,
  sit: { ...STAND, hy: 0.3, hz: -0.3, hp: -0.86, cp: 0.1, np: 0.5, arm: [0.15, 0, 0.14], leg: [0.29, 0, -0.02], tail: -0.95 },
  down: { ...STAND, hy: 0.25, hz: -0.4, hp: 0.0, cp: -0.05, np: 0.0, arm: [0.19, 0.01, 0.52], leg: [0.34, 0, -0.2], tail: -0.7 },
  nap: { ...STAND, hy: 0.24, hz: -0.4, cp: 0.12, np: 0.62, arm: [0.24, 0.01, 0.5], leg: [0.34, 0, -0.2], tail: -0.95, mouth: 0, ear: -0.15, lid: 1 },
  bow: { ...STAND, hy: 0.66, hz: -0.36, hp: 0.62, cp: 0.12, np: -0.55, arm: [0.2, 0.01, 0.5], leg: [0.21, 0, -0.42], tail: 0.55, mouth: 0.75, ear: 0.25 },
  beg: { ...STAND, hy: 0.3, hz: -0.26, hp: -1.2, cp: 0, np: 0.95, arm: [0.15, 0.62, 0.42], leg: [0.27, 0, 0.0], tail: -0.8, mouth: 0.5, ear: 0.15 },
  five: { ...STAND, hy: 0.3, hz: -0.3, hp: -0.9, cp: 0.1, np: 0.55, arm: [0.15, 0, 0.14], armR: [-0.36, 0.84, 0.5], leg: [0.29, 0, -0.02], tail: -0.9, mouth: 0.5, roll: 0.05 },
  shake: { ...STAND, hy: 0.3, hz: -0.3, hp: -0.88, cp: 0.1, np: 0.55, arm: [0.15, 0, 0.14], armR: [-0.17, 0.44, 0.5], leg: [0.29, 0, -0.02], tail: -0.9, mouth: 0.4 },
  belly: { ...STAND, hy: 0.6, hz: -0.32, cp: 0.1, np: -0.25, flip: 1, arm: [0.2, 0.2, 0.42], leg: [0.33, 0.22, -0.52], tail: 0.3, mouth: 0.7, ear: 0.1 },
  sniff: { ...STAND, hy: 0.6, hp: 0.12, cp: 0.3, np: 0.75, mouth: 0, tail: 0.2 },
  eat: { ...STAND, hy: 0.58, hz: -0.36, hp: 0.3, cp: 0.4, np: 1.5, arm: [0.21, 0, 0.27], mouth: 0.2, tail: 0.3 },
  speak: { ...STAND, np: -0.35, mouth: 1.1, ear: 0.3, tail: 0.4 }, spin: { ...STAND, hp: -0.1, mouth: 0.6, tail: 0.5 },
  // Acting out how a dog feels, for the feelings cards.
  green: { ...STAND, hy: 0.25, hz: -0.4, np: -0.05, arm: [0.19, 0.01, 0.52], leg: [0.34, 0, -0.2], tail: -0.55, mouth: 0.7, lid: 0.25 },
  yellow: { ...STAND, hy: 0.44, hz: -0.42, hp: 0.05, cp: 0.05, np: 0.35, arm: [0.17, 0, 0.06], leg: [0.2, 0, -0.38], tail: -1.25, mouth: 0, ear: -0.75, wide: 1, away: 1 },
  red: { ...STAND, hy: 0.67, hz: -0.3, cp: -0.06, np: 0.1, arm: [0.2, 0, 0.23], tail: 0.75, mouth: 0, ear: 0.85, stiff: 1, lid: 0.22 },
};
const KEYS = ['hy', 'hz', 'hp', 'roll', 'cp', 'np', 'tail', 'mouth', 'ear', 'lid', 'flip', 'wide'];

export class Pup {
  constructor(scene, { shells = 6 } = {}) {
    this.group = new THREE.Group(); scene.add(this.group);
    this.rig = new THREE.Group(); this.group.add(this.rig);
    this.bones = {};
    for (const [name, up, at] of BONES) {
      const b = new THREE.Bone(); b.name = name;
      const from = up ? REST[up] : [0, 0, 0];
      b.position.set(at[0] - from[0], at[1] - from[1], at[2] - from[2]);
      (up ? this.bones[up] : this.rig).add(b);
      this.bones[name] = b;
    }
    this.rig.updateMatrixWorld(true);
    const { count } = MESH, geo = new THREE.BufferGeometry();
    const pos = Float32Array.from(new Int16Array(bytes(MESH.pos)), (v) => v / 16000);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(bytes(MESH.nor)), 3, true));
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(bytes(MESH.who)), 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(bytes(MESH.much)), 4, true));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    geo.setAttribute('aFur', new THREE.BufferAttribute(new Float32Array(count), 1));
    geo.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(MESH.index)), 1));
    this.geo = geo; this.part = new Uint8Array(bytes(MESH.part));
    this.uniforms = { uTime: { value: 0 }, uHand: { value: new THREE.Vector4() }, uWind: { value: new THREE.Vector2() }, uFine: { value: 1 } };
    const skeleton = new THREE.Skeleton(NAMES.map((n) => this.bones[n]));
    this.shells = [];
    for (let i = 0; i <= shells; i++) {
      const mat = new THREE.ShaderMaterial({ vertexShader: FURV, fragmentShader: FURF, uniforms: { ...this.uniforms, uShell: { value: i / shells } } });
      const mesh = new THREE.SkinnedMesh(geo, mat);
      mesh.frustumCulled = false; mesh.bind(skeleton, new THREE.Matrix4());
      // The skin itself last: the fur in front has already filled most of it in.
      mesh.renderOrder = i ? 1 : 2;
      this.group.add(mesh); this.shells.push(mesh);
    }
    this.face();
    this.shadow = shadowDisc(1.5, 0.5); this.group.add(this.shadow);
    this.dabs = [0, 1, 2, 3].map(() => { const d = shadowDisc(0.42, 0.5); this.group.add(d); return d; });

    this.p = {}; for (const k of KEYS) this.p[k] = new Spring(STAND[k] || 0, 95, 15);
    this.p.flip.k = 60; this.p.flip.damp = 13; this.p.lid.k = 260; this.p.lid.damp = 26; this.p.mouth.k = 160; this.p.mouth.damp = 18;
    this.paws = [[1, 'arm'], [-1, 'arm'], [1, 'leg'], [-1, 'leg']].map(([s, kind], i) => ({
      s, kind, bones: [['armL', 'foreL', 'pawL'], ['armR', 'foreR', 'pawR'], ['legL', 'shinL', 'footL'], ['legR', 'shinR', 'footR']][i],
      x: new Spring(STAND[kind][0] * s, 130, 19), y: new Spring(0, 130, 19), z: new Spring(STAND[kind][2], 130, 19),
    }));
    for (const w of this.paws) {
      const [a, b, c] = w.bones.map((n) => V(...REST[n]));
      w.l1 = a.distanceTo(b); w.l2 = b.distanceTo(c); w.d1 = b.clone().sub(a).normalize(); w.d2 = c.clone().sub(b).normalize();
      w.b1 = b.clone().sub(a); w.b2 = c.clone().sub(b);
    }
    this.headY = new Spring(0, 80, 13); this.headP = new Spring(0, 80, 13); this.tilt = new Spring(0, 90, 11);
    this.ears = [new Spring(0, 60, 6), new Spring(0, 60, 6)]; this.earOut = [new Spring(0, 60, 6), new Spring(0, 60, 6)];
    this.hop = new Spring(0, 120, 12); this.squash = new Spring(1, 180, 12);
    this.wag = 0.3; this.wagTo = 0.3; this.phase = 0; this.gait = 0; this.speed = 0; this.time = Math.random() * 9;
    this.blink = 2; this.look = null; this.lookAt = V(); this.tiltTo = 0; this.earStyle = 0; this.chew = 0; this.lick = 0; this.pant = 0;
    this.pose = 'stand'; this.joy = 0; this.scratch = 0; this.shakeOff = 0;
    this.setPose('stand');
    this.setCoat(COATS[0]);
  }
  face() {
    const head = this.bones.head, at = REST.head, add = (geo, mat, x, y, z, to = head, from = at) => { const m = new THREE.Mesh(geo, mat); m.position.set(x - from[0], y - from[1], z - from[2]); to.add(m); return m; };
    this.lids = [0, 1].map(() => { const m = glossy('#ffe9c9', 0.1); m.side = THREE.DoubleSide; return m; }); const lash = new THREE.MeshBasicMaterial({ color: '#3a2230' });
    this.eyes = [1, -1].map((s) => {
      const mat = eyeMaterial(), socket = new THREE.Group();
      socket.position.set(0.163 * s - at[0], 1.375 - at[1], 0.612 - at[2]); socket.rotation.y = 0.1 * s; head.add(socket);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.114, 26, 20), mat); eye.scale.set(0.93, 1.06, 0.8); socket.add(eye);
      const lid = (up) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.119, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), this.lids[s > 0 ? 0 : 1]); if (up) { const l = new THREE.Mesh(new THREE.TorusGeometry(0.119, 0.0075, 6, 30, Math.PI), lash); l.rotation.x = Math.PI / 2; m.add(l); } m.scale.set(0.95, 1.07, 0.84); if (!up) m.scale.y *= -1; socket.add(m); return m; };
      return { s, mat, eye, top: lid(true), low: lid(false) };
    });
    // Nose: a rounded triangle, wet.
    const nose = new THREE.SphereGeometry(0.075, 24, 18), np = nose.attributes.position;
    for (let i = 0; i < np.count; i++) { const y = np.getY(i) / 0.075; np.setXYZ(i, np.getX(i) * (1 + 0.26 * y), np.getY(i) * 0.76, np.getZ(i) * 0.68); }
    nose.computeVertexNormals();
    this.nose = add(nose, glossy('#3b2a33', 1.1), 0, 1.262, 0.835);
    // A smile line under it.
    const line = (pts) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), 14, 0.0085, 6);
    const ink = new THREE.MeshBasicMaterial({ color: '#4a2f3a' });
    add(line([[0, 1.215, 0.856], [0, 1.18, 0.86], [0, 1.155, 0.853]]), ink, 0, 0, 0);
    for (const s of [1, -1]) add(line([[0, 1.155, 0.853], [0.05 * s, 1.127, 0.846], [0.11 * s, 1.123, 0.812], [0.168 * s, 1.15, 0.738], [0.196 * s, 1.19, 0.675]]), ink, 0, 0, 0);
    for (const s of [1, -1]) for (const [x, y] of [[0.1, 1.2], [0.135, 1.178], [0.108, 1.163]]) add(new THREE.SphereGeometry(0.0075, 6, 5), ink, x * s, y, 0.825 - (x - 0.1) * 0.6);
    // Inside her mouth, and the tongue that hangs out when she's happy.
    const j = REST.jaw, pink = new THREE.SphereGeometry(0.1, 18, 12);
    const inner = add(pink, glossy('#7d2338', 0.2), 0, 1.112, 0.66, this.bones.jaw, j); inner.scale.set(0.92, 0.28, 1.35);
    const tongue = new THREE.SphereGeometry(0.066, 20, 14), tp = tongue.attributes.position;
    for (let i = 0; i < tp.count; i++) { const z = tp.getZ(i) / 0.066, x = tp.getX(i); tp.setXYZ(i, x * 1.02, tp.getY(i) * 0.26 - Math.pow(Math.max(0, z + 0.2), 2) * 0.045 - Math.max(0, 1 - Math.abs(x) / 0.014) * 0.005, z * 0.125); }
    tongue.computeVertexNormals(); tongue.translate(0, 0, 0.1);
    this.tongue = add(tongue, glossy('#ff7f9f', 0.7), 0, 1.12, 0.65, this.bones.jaw, j);
    // Collar and a star tag.
    this.collar = new THREE.Group(); const n = REST.neck; this.collar.position.set(0, 0.945 - n[1], 0.295 - n[2]); this.collar.rotation.x = 1.92; this.bones.neck.add(this.collar);
    this.band = new THREE.Mesh(new THREE.TorusGeometry(0.226, 0.036, 12, 40), glossy('#ff4f93', 0.6)); this.collar.add(this.band);
    const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.032 : 0.064; star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    this.tag = new THREE.Mesh(new THREE.ExtrudeGeometry(star, { depth: 0.014, bevelSize: 0.012, bevelThickness: 0.01, bevelSegments: 3 }), glossy('#ffcf3a', 1.1));
    this.tagAt = new THREE.Group(); this.tagAt.position.set(0, 0.86 - n[1], 0.555 - n[2]); this.tag.position.y = -0.07; this.tagAt.add(this.tag); this.bones.neck.add(this.tagAt);
    this.hat = new THREE.Group(); this.hat.position.set(0, 1.66 - at[1], 0.34 - at[2]); head.add(this.hat);
    // What she carries.
    this.grip = new THREE.Group(); this.grip.position.set(0, 1.1 - at[1], 0.84 - at[2]); head.add(this.grip);
  }
  setCoat(coat) {
    const pos = this.geo.attributes.position.array, nor = this.geo.attributes.normal, col = this.geo.attributes.color, fur = this.geo.attributes.aFur;
    for (let i = 0; i < this.part.length; i++) paint(coat, this.part[i], pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], nor.getY(i), col.array, fur.array, i);
    col.needsUpdate = fur.needsUpdate = true;
    this.lids.forEach((m, i) => m.uniforms.uC.value.set(i && coat.patch ? coat.patch : coat.base).multiplyScalar(0.93));
    this.coat = coat;
  }
  setPose(name, quick = false) {
    const p = POSES[name] || STAND; this.pose = name; this.now = p;
    for (const k of KEYS) { const s = this.p[k]; s.to = p[k] || 0; if (quick) { s.x = s.to; s.v = 0; } }
    for (const w of this.paws) {
      const own = w.kind === 'arm' && w.s < 0 && p.armR, at = own || p[w.kind];
      w.x.to = own ? at[0] : at[0] * w.s; w.y.to = at[1]; w.z.to = at[2];
      if (quick) for (const a of [w.x, w.y, w.z]) { a.x = a.to; a.v = 0; }
    }
    this.wagTo = p.stiff ? 0 : name === 'nap' ? 0 : name === 'yellow' ? 0 : 0.35;
  }
  // How long a leg that is changing place arcs up, so a sit is a step and not a slide.
  bounce(power = 1) { this.squash.v -= 2.2 * power; }
  jump(power = 1) { this.hop.v += 4.4 * power; }
  lookTo(point) { this.look = point ? this.lookAt.copy(point) : null; }

  step(dt) {
    const t = (this.time += dt), p = this.p, rig = this.rig, B = this.bones, now = this.now;
    for (const k of KEYS) p[k].step(dt);
    const stiff = !!now.stiff, run = clamp(this.speed / 2.4, 0, 1), walk = clamp(this.speed / 0.5, 0, 1);
    this.gait += dt * (this.speed ? 5.5 + this.speed * 4.6 : 0);
    const breath = Math.sin(t * (this.pant > 0.3 ? 9 : 2.2)) * (this.pant > 0.3 ? 0.012 : 0.009) * (stiff ? 0.3 : 1);
    const hop = Math.max(0, this.hop.step(dt)); this.squash.step(dt);
    const bob = walk * Math.abs(Math.sin(this.gait)) * (0.03 + run * 0.09);
    const jiggle = this.shakeOff > 0 ? Math.sin(t * 46) * Math.min(1, this.shakeOff * 3) : 0; this.shakeOff = Math.max(0, this.shakeOff - dt);

    // The whole of her: hops, tummy-up, a little squash.
    const flip = p.flip.x, sq = this.squash.x;
    rig.position.set(0, hop + flip * 0.88, 0); rig.rotation.set(0, 0, flip * Math.PI);
    rig.scale.set(1 + (1 - sq) * 0.4, sq, 1 + (1 - sq) * 0.4);
    B.hips.position.set(0, p.hy.x + bob + breath * 0.4, p.hz.x);
    const sway = Math.sin(this.phase) * this.wag * (this.pose === 'sit' ? 0.05 : 0.11), buck = Math.sin(this.gait) * run * 0.2;
    B.hips.rotation.set(p.hp.x + buck, sway, p.roll.x + sway * 0.4 + jiggle * 0.22);
    B.chest.rotation.set(p.cp.x - buck * 1.3 + breath, -sway * 1.2, -jiggle * 0.4);
    B.chest.scale.setScalar(1 + breath * 0.8);

    // Head: toward whatever she's watching.
    let wantY = 0, wantP = 0;
    if (this.look) {
      const o = B.neck.getWorldPosition(this._a || (this._a = V())), d = (this._b || (this._b = V())).copy(this.look).sub(o); d.y -= 0.33;
      const q = this.group.rotation.y, x = d.x * Math.cos(q) - d.z * Math.sin(q), z = d.x * Math.sin(q) + d.z * Math.cos(q);
      wantY = Math.atan2(x, Math.max(0.12, z)); if (flip > 0.5) wantY = 0;
      wantP = -Math.atan2(d.y, Math.max(0.3, Math.hypot(x, z)));
    }
    if (now.away) wantY = 0.75;
    this.headY.to = clamp(wantY, -1.15, 1.15); this.headP.to = clamp(wantP, -0.75, 0.6);
    this.headY.step(dt); this.headP.step(dt);
    this.tilt.to = this.tiltTo; this.tilt.step(dt);
    const pitch = p.hp.x + buck + p.cp.x - buck * 1.3, hY = this.headY.x, hP = flip > 0.5 ? 0 : this.headP.x, level = flip > 0.5 ? 0 : -pitch - buck * 0.4;
    B.neck.rotation.set(flip * 0.95 + level * 0.55 + p.np.x * 0.35 + hP * 0.35, hY * 0.4, 0);
    B.head.rotation.set(flip * 0.4 + level * 0.45 + (p.np.x - (this.pose === 'sit' || this.pose === 'five' || this.pose === 'shake' ? 0.5 : this.pose === 'beg' ? 0.95 : 0)) * 0.5 + hP * 0.65 + Math.sin(t * 1.3) * 0.015 + this.chewNod(t), hY * 0.6, this.tilt.x + jiggle * 0.5);

    // Ears swing behind the head's turns; perked or pinned by mood, up or floppy by her looks.
    const turnV = this.headY.v, nodV = this.headP.v + this.hop.v * 0.3, flap = run * Math.sin(this.gait * 1 + 0.6) * 0.35;
    for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1, n = i ? 'R' : 'L', perk = p.ear.x + [0, 0.25, 0.4][this.earStyle];
      this.earOut[i].to = clamp(-turnV * 0.05 * s + nodV * 0.04, -0.5, 0.6) + flap + (jiggle ? 0.5 * Math.sin(t * 46 + s) : 0);
      this.ears[i].to = clamp(nodV * 0.05, -0.4, 0.4);
      const out = this.earOut[i].step(dt), fwd = this.ears[i].step(dt), twitch = this.twitch && this.twitch.i === i ? Math.sin(t * 40) * 0.2 * Math.max(0, this.twitch.t -= dt) * 3 : 0;
      const up = Math.max(0, perk) * 1.5 + [0, 0.35, 0.9][this.earStyle], back = Math.max(0, -perk) * 1.0;
      B['ear' + n].rotation.set(fwd - back * 0.9 + twitch, back * 0.9 * s, (up + out * 0.8) * s + back * 0.1 * s);
      B['ear' + n + '2'].rotation.set(fwd * 0.7, 0, ([0.1, -0.75, 0.75][this.earStyle] * (this.earStyle ? 1 : up) + out * 0.7) * s);
    }

    // Tail: quicker and wider the happier she is.
    this.wag += (this.wagTo + this.joy * 0.9 - this.wag) * Math.min(1, dt * 4); this.joy = Math.max(0, this.joy - dt * 0.16);
    this.phase += dt * (6 + this.wag * 15);
    const w = Math.sin(this.phase) * Math.min(1.15, this.wag), tail = p.tail.x;
    B.tail1.rotation.set(-tail * 0.75 - pitch * 0.8, w * 0.75, w * 0.35); B.tail2.rotation.set(-tail * 0.35, Math.sin(this.phase - 0.6) * this.wag * 0.4, w * 0.2); B.tail3.rotation.set(-tail * 0.3, Math.sin(this.phase - 1.1) * this.wag * 0.45, 0);

    this.legs(dt, walk, run, flip, t);
    this.expression(dt, t, p, stiff);

    // Soft shadows under her tummy and each paw.
    const lift = 1 / (1 + hop * 1.6);
    this.shadow.scale.set(0.95 * lift, 1.15 * lift, 1); this.shadow.position.set(0, 0.006, (B.hips.position.z + 0.15)); this.shadow.material.opacity = lift;
    this.paws.forEach((w, i) => { const k = clamp(1 - (w.at.y + hop) * 2.2, 0, 1) * (1 - flip); this.dabs[i].visible = k > 0.03; this.dabs[i].material.opacity = k; this.dabs[i].position.set(w.at.x, 0.008, w.at.z + 0.03); });
    this.uniforms.uTime.value = t; this.uniforms.uWind.value.set(Math.sin(t * 1.7) * 0.25, Math.cos(t * 1.3) * 0.2);
  }
  chewNod(t) { return this.chew > 0 ? Math.sin(t * 17) * 0.05 : 0; }

  legs(dt, walk, run, flip, t) {
    const B = this.bones, rig = this.rig;
    this.group.updateMatrixWorld(true);
    const inv = (this._m || (this._m = new THREE.Matrix4())).copy(rig.matrixWorld).invert();
    const S = this._s || (this._s = V()), T = this._t || (this._t = V()), E = this._e || (this._e = V()), u = this._u || (this._u = V()), h = this._h || (this._h = V());
    const q = this._q || (this._q = new THREE.Quaternion()), pq = this._pq || (this._pq = new THREE.Quaternion()), rq = this._rq || (this._rq = new THREE.Quaternion()), k = this._k || (this._k = new THREE.Quaternion());
    rig.getWorldQuaternion(rq).invert();
    this.paws.forEach((w, i) => {
      const from = Math.hypot(w.x.to - w.x.x, w.z.to - w.z.x);
      w.x.step(dt); w.y.step(dt); w.z.step(dt);
      let x = w.x.x, y = Math.max(0, w.y.x) + Math.min(0.12, from * 0.5), z = w.z.x, toe = 0;
      if (walk > 0) {
        // Trotting on diagonals; at a run, front paws then back paws.
        const trot = i === 0 || i === 3 ? 0 : Math.PI, bound = w.kind === 'arm' ? 0.25 * w.s : Math.PI * 0.8 + 0.25 * w.s, a = this.gait + trot * (1 - run) + bound * run, st = 0.15 + run * 0.24;
        z += Math.sin(a) * st * walk; y += Math.max(0, Math.cos(a)) * (0.1 + run * 0.12) * walk; toe = -Math.cos(a) * 0.5 * walk;
      }
      if (this.scratch > 0 && i === 2) { x = 0.3; y = 0.75 + Math.sin(t * 34) * 0.07; z = 0.28; }
      if (this.kick > 0 && i === 2) { y += Math.sin(t * 30) * 0.12; z += Math.cos(t * 30) * 0.05; }
      if (this.reach && this.reach.i === i) { x = this.reach.x; y = this.reach.y; z = this.reach.z; }
      w.at = w.at || V(); w.at.set(x, y, z);
      const [up, mid, end] = w.bones.map((n) => B[n]);
      S.setFromMatrixPosition(up.matrixWorld).applyMatrix4(inv); T.set(x, y + 0.09, z);
      u.copy(T).sub(S); let d = Math.max(0.12, u.length()); u.divideScalar(d);
      const full = w.l1 + w.l2, s = clamp(d / (full * 0.995), 1, 1.35), a1 = w.l1 * s, a2 = w.l2 * s; d = Math.min(d, (a1 + a2) * 0.999); d = Math.max(d, Math.abs(a1 - a2) + 0.02);
      const c = clamp((a1 * a1 + d * d - a2 * a2) / (2 * a1 * d), -1, 1);
      // Elbows bend back; knees bend forward and a little out.
      h.set(w.kind === 'arm' ? 0.12 * w.s : 0.3 * w.s, w.kind === 'arm' ? 0 : 0.25, w.kind === 'arm' ? -1 : 1); if (flip > 0.5 && w.kind === 'leg') h.set(0.8 * w.s, 0, 0.6);
      h.addScaledVector(u, -h.dot(u)).normalize();
      E.copy(S).addScaledVector(u, a1 * c).addScaledVector(h, a1 * Math.sqrt(1 - c * c));
      up.parent.getWorldQuaternion(pq).premultiply(rq); // the parent's turn, in her own space
      u.copy(E).sub(S).normalize().applyQuaternion(k.copy(pq).invert()); q.setFromUnitVectors(w.d1, u); up.quaternion.copy(q);
      pq.multiply(q);
      T.copy(S).addScaledVector(this._f || (this._f = V()), 0);
      this._f.set(x, y + 0.09, z).sub(E).normalize().applyQuaternion(k.copy(pq).invert()); q.setFromUnitVectors(w.d2, this._f); mid.quaternion.copy(q);
      pq.multiply(q);
      mid.position.copy(w.b1).multiplyScalar(s); end.position.copy(w.b2).multiplyScalar(s);
      const dangle = flip > 0.5 ? 1.0 : w.y.x > 0.25 ? (this.pose === 'five' ? -1.25 : 0.65) : 0;
      end.quaternion.copy(pq.invert()).multiply(k.setFromAxisAngle(h.set(1, 0, 0), toe + dangle));
    });
  }
  expression(dt, t, p, stiff) {
    this.blink -= dt; if (this.blink < -0.13) this.blink = 1.6 + Math.random() * 3.4;
    this.chew = Math.max(0, this.chew - dt); this.lick = Math.max(0, this.lick - dt);
    if (this.scratch > 0) this.scratch -= dt; if (this.kick > 0) this.kick -= dt;
    const happy = clamp(this.bliss || 0, 0, 1), shut = this.blink < 0 ? 1 : clamp(p.lid.x + happy * 1.35, 0, 1);
    // Top lid comes down, and when she's blissful the bottom one comes up to meet it.
    for (const e of this.eyes) {
      const down = -1.2 + shut * (1.55 - happy * 0.35), up = 1.25 - happy * 0.85 * shut;
      e.top.rotation.x = down; e.low.rotation.x = up; e.top.visible = shut > 0.04; e.low.visible = happy * shut > 0.2;
      const dx = this.look ? clamp((this.headY.to - this.headY.x) * 0.5, -0.3, 0.3) : Math.sin(t * 0.6) * 0.06, dy = this.look ? clamp((this.headP.x - this.headP.to) * 0.5, -0.25, 0.25) : 0;
      e.mat.uniforms.uLook.value.set((this.now.away ? -0.5 : dx) - e.s * 0.1, dy); e.mat.uniforms.uWide.value = p.wide.x;
    }
    const open = this.chew > 0 ? 0.25 + 0.25 * Math.sin(t * 17) : this.bark > 0 ? 1.1 : clamp(p.mouth.x + this.pant * 0.35 + this.joy * 0.25, 0, 1.1) * (this.holding ? 0.35 : 1);
    if (this.bark > 0) this.bark -= dt;
    const puff = this.pant > 0.2 || p.mouth.x > 0.4 ? Math.sin(t * 9) * 0.04 : 0;
    B: { const j = this.bones.jaw; j.rotation.x = open * 0.42 + puff; }
    const out = this.lick > 0 ? 1 + Math.sin(t * 15) * 0.35 : clamp((open - 0.35) * 2, 0, 1) * (this.bark > 0 || this.chew > 0 || this.holding ? 0 : 1);
    this.tongueOut = (this.tongueOut || 0) + (out - (this.tongueOut || 0)) * Math.min(1, dt * 9);
    const g = this.tongueOut; this.tongue.scale.set(1, 1 + g * 0.2, 0.55 + g * 0.8); this.tongue.rotation.x = g * (this.lick > 0 ? -0.55 : 0.32) + puff; this.tongue.visible = g > 0.04 || open > 0.12;
    this.tagAt.rotation.x = -this.bones.neck.rotation.x - this.bones.chest.rotation.x - this.bones.hips.rotation.x; this.tag.rotation.z = Math.sin(t * 5) * 0.12 * (0.3 + this.wag);
  }
  // Fewer layers of fur when the tablet is working hard or she's far away.
  layers(n) { const all = this.shells.length - 1; this.shells.forEach((m, i) => { m.visible = i <= n; m.material.uniforms.uShell.value = (i / n) * (0.5 + (0.5 * n) / all); }); }

  // Which bit of her a finger is on. Cheap balls, not triangles.
  touch(ray) {
    const B = this.bones, list = this._z || (this._z = [['nose', 'head', [0, 0.18, 0.47], 0.09], ['earL', 'earL2', [0, -0.08, 0], 0.17], ['earR', 'earR2', [0, -0.08, 0], 0.17], ['head', 'head', [0, 0.32, 0.0], 0.36], ['chin', 'head', [0, 0.05, 0.27], 0.17], ['neck', 'neck', [0, 0.02, 0.05], 0.25], ['pawL', 'pawL', [0, 0, 0.05], 0.15], ['pawR', 'pawR', [0, 0, 0.05], 0.15], ['footL', 'footL', [0, 0, 0.05], 0.15], ['footR', 'footR', [0, 0, 0.05], 0.15], ['back', 'chest', [0, 0.0, 0.05], 0.3], ['back', 'hips', [0, 0, 0], 0.31], ['tail', 'tail3', [0, 0, 0], 0.2]].map(([zone, bone, at, r]) => ({ zone, bone, at: V(...at), r })));
    const ball = this._ball || (this._ball = new THREE.Sphere()), hit = this._hit || (this._hit = V());
    let best = null, near = 1e9;
    for (const z of list) {
      ball.center.copy(z.at).applyMatrix4(B[z.bone].matrixWorld); ball.radius = z.r;
      if (!ray.intersectSphere(ball, hit)) continue;
      const d = hit.distanceTo(ray.origin) - (z.zone === 'nose' ? 0.2 : 0); if (d < near) { near = d; best = { zone: z.zone, point: hit.clone() }; }
    }
    if (best && best.zone === 'back' && this.p.flip.x > 0.5) best.zone = 'belly';
    return best;
  }
  mouthAt(out = V()) { return this.grip.getWorldPosition(out); }
}
