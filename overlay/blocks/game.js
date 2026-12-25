import * as THREE from '../hide3d/vendor/three.module.js';
import * as G from './world.js';
import { W, H, D, SEA } from './world.js'; // these change with the island that is open
import { buildChunk, findLamps, findRoofs, roofAt, speckle, CHUNK } from './mesher.js';
import { paintAtlas, paintCracks, picture, icon } from './textures.js';
import { makeHero, makePick } from './creatures.js';
import { herd, fillHerd, moveHerd, herdSave, newDay } from './animals.js';
import { makeBody, moveBody, touching, inWater, floorAt, RADIUS, TALL } from './physics.js';
import * as Q from './quests.js';
import * as audio from './audio.js';
import * as E from './eyes.js';

const { sfx } = audio;
const $ = (s) => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- saved things ----------
let storage;
try { storage = localStorage; } catch (e) { storage = { getItem: () => null, setItem: () => { throw e; } }; }
const metaSlot = G.openSlot(storage, G.META_KEY, G.decodeMeta);
const meta = metaSlot.data || { v: G.VERSION, scene: '', goals: [], block: G.PLANKS };
const saveMeta = () => G.writeSlot(storage, metaSlot.key, JSON.stringify(meta));
const careSlot = G.openSlot(storage, G.CARE_KEY, G.decodeCare);
const care = careSlot.data || { v: 1, bar: [], berries: 0, found: 0, pin: '', pets: {}, at: {} };
const saveCare = () => { if (scene_) { care.pets[scene_] = herdSave(); if (walking && body.ground) care.at[scene_] = [body.pos.x, body.pos.y, body.pos.z, view.yaw].map((v) => Math.round(v * 100) / 100); } return G.writeSlot(storage, careSlot.key, JSON.stringify(care)); };

let cells, scene_, slot, keeper, time = 0.2, dirtySave = false, history_ = [], told = false, began = {};
// Every change is on the disk before the finger's work is done: nothing waits for a timer,
// so Back, Home or the app being closed the same moment can't lose it.
function saveNow() {
  if (dirtySave && keeper.save(time)) dirtySave = false;
}

// ---------- renderer ----------
const canvas = $('#view');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  $('#loading b').textContent = 'This tablet could not start 3D.';
  window.noGL?.();
  throw e;
}
renderer.outputColorSpace = THREE.SRGBColorSpace;
let quality = 1;
function ratio() {
  // Never more than about 1.6 million pixels: plenty sharp, and kind to a small tablet.
  return Math.min(window.devicePixelRatio || 1, Math.sqrt(1.6e6 / (innerWidth * innerHeight))) * quality;
}
const scene = new THREE.Scene();
scene.background = new THREE.Color('#8fd3ff');
scene.fog = new THREE.Fog('#bfe6ff', 55, 130);
const camera = new THREE.PerspectiveCamera(42, 1, 0.2, 400);
const hemi = new THREE.HemisphereLight('#cfe9ff', '#b98f66', 1.7);
const sun = new THREE.DirectionalLight('#ffe2b0', 2.0);
scene.add(hemi, sun);

const atlas = paintAtlas();
const texture = new THREE.CanvasTexture(atlas);
texture.colorSpace = THREE.SRGBColorSpace;
texture.minFilter = THREE.LinearMipmapLinearFilter;
const shared = { night: { value: 0 }, time: { value: 0 }, edge: { value: new THREE.Vector2(32, 32) } };
// Little flashes of light that wander over the water.
function glint(shader) {
  shader.uniforms.moon = shared.night;
  shader.uniforms.clock = shared.time;
  shader.vertexShader = 'varying vec3 vWet;\n' + shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvWet = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  shader.fragmentShader = 'varying vec3 vWet;\nuniform float clock;\nuniform float moon;\n' + shader.fragmentShader.replace('#include <output_fragment>',
    `float tw = sin(vWet.x * 4.3 + clock * 1.5 + 2.0 * sin(vWet.z * 1.7)) * sin(vWet.z * 3.7 - clock * 1.2 + 2.0 * sin(vWet.x * 1.3));
    outgoingLight += mix(vec3(1.0, 0.95, 0.8), vec3(0.35, 0.45, 0.8), moon) * pow(max(tw, 0.0), 24.0) * 0.9;
    #include <output_fragment>`);
}
// Lamps add warm light to what is near them: more as it gets dark, and all day long under a roof.
// glow holds: lamp light, how far indoors, how much it sways, and how tall it is.
function lampGlow(material, waves) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.night = shared.night;
    shader.uniforms.clock = shared.time;
    shader.uniforms.edge = shared.edge;
    shader.vertexShader = 'attribute vec4 glow;\nvarying vec2 vGlow;\nuniform float clock;\nuniform vec2 edge;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvGlow = glow.xy;' + (waves
        ? '\nif (fract(position.y) > 0.5) transformed.y += sin(clock * 1.6 + position.x * 1.3 + position.z * 0.9) * 0.05 * step(0.5, position.x) * step(position.x, edge.x - 0.5) * step(0.5, position.z) * step(position.z, edge.y - 0.5) - 0.03;'
        // Flowers and grass lean in the breeze, and lie flat right in front of her nose.
        : '\nif (glow.z > 0.0) { transformed.y -= glow.w * (1.0 - smoothstep(0.9, 2.1, distance(cameraPosition, position))); transformed.xz += vec2(sin(clock * 1.7 + position.x * 1.3 + position.z * 0.7), cos(clock * 1.3 + position.z)) * 0.045; }'));
    shader.fragmentShader = 'varying vec2 vGlow;\nuniform float night;\n' + shader.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.7, 0.36) * vGlow.x * max(night, vGlow.y) * 1.7;');
    if (waves) glint(shader);
  };
  material.customProgramCacheKey = () => 'glow' + waves;
  return material;
}
const materials = {
  solid: lampGlow(new THREE.MeshLambertMaterial({ map: texture, vertexColors: true, alphaTest: 0.45 }), false),
  water: lampGlow(new THREE.MeshLambertMaterial({ map: texture, vertexColors: true, transparent: true, opacity: 0.86, depthWrite: false }), true),
};

// ---------- the land ----------
const chunks = new Map(), dirty = new Set(), KINDS_OF_MESH = ['solid', 'water'];
let lamps = [], roof;
function geometry(data) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(data.position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(data.normal, 4, true));
  g.setAttribute('uv', new THREE.BufferAttribute(data.uv, 2, true));
  g.setAttribute('color', new THREE.BufferAttribute(data.color, 4, true));
  g.setAttribute('glow', new THREE.BufferAttribute(data.glow, 4, true));
  g.setIndex(new THREE.BufferAttribute(data.index, 1));
  g.computeBoundingSphere();
  return g;
}
function rebuild(cx, cz) {
  const key = cx + ',' + cz;
  let entry = chunks.get(key);
  if (!entry) {
    entry = { x: (cx + 0.5) * CHUNK, z: (cz + 0.5) * CHUNK };
    for (const name of KINDS_OF_MESH) {
      entry[name] = new THREE.Mesh(new THREE.BufferGeometry(), materials[name]);
      entry[name].matrixAutoUpdate = false;
      scene.add(entry[name]);
    }
    chunks.set(key, entry);
  }
  const data = buildChunk(cells, cx, cz, lamps, roof);
  for (const name of KINDS_OF_MESH) {
    entry[name].geometry.dispose();
    entry[name].geometry = geometry(data[name]);
    entry[name].visible = entry[name + 'Any'] = data[name].count > 0;
  }
}
function rebuildAll() {
  for (const entry of chunks.values()) for (const name of KINDS_OF_MESH) { scene.remove(entry[name]); entry[name].geometry.dispose(); }
  chunks.clear();
  lamps = findLamps(cells); roof = findRoofs(cells);
  dirty.clear();
  for (let z = 0; z < D / CHUNK; z++) for (let x = 0; x < W / CHUNK; x++) rebuild(x, z);
}
function touched(x, z) {
  const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
  // Shadows and lamp light reach into neighbouring pieces. The tapped one jumps the queue.
  const waiting = [...dirty];
  dirty.clear();
  dirty.add(cx + ',' + cz);
  for (const key of waiting) dirty.add(key);
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const a = cx + dx, b = cz + dz;
    if (a >= 0 && b >= 0 && a < W / CHUNK && b < D / CHUNK) dirty.add(a + ',' + b);
  }
}
// One piece a frame, so a tap never makes a slow tablet stutter.
function redrawSome() {
  const [key] = dirty;
  dirty.delete(key);
  rebuild(...key.split(',').map(Number));
}
// Pieces lost in the haze on a big island are not drawn at all.
function hideFar() {
  const far = scene.fog.far + CHUNK;
  for (const c of chunks.values()) {
    const near = Math.hypot(c.x - camera.position.x, c.z - camera.position.z) < far;
    c.solid.visible = near && c.solidAny; c.water.visible = near && c.waterAny;
  }
}

// ---------- sea, sky ----------
// The same ripples as the water blocks, one picture to a block, so the two join up.
const sea = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(picture(atlas, 12)) }));
sea.material.map.colorSpace = THREE.SRGBColorSpace;
sea.material.map.wrapS = sea.material.map.wrapT = THREE.RepeatWrapping;
sea.rotation.x = Math.PI / 2;
// Level with the outermost water blocks, which lie still, so there is no crack between them.
sea.position.y = SEA - 0.19;
// A ring of water from the edge of the island's square out to the horizon.
function fitSea() {
  const far = 200, shape = new THREE.Shape([new THREE.Vector2(-far, -far), new THREE.Vector2(W + far, -far), new THREE.Vector2(W + far, D + far), new THREE.Vector2(-far, D + far)]);
  shape.holes.push(new THREE.Path([new THREE.Vector2(0, 0), new THREE.Vector2(0, D), new THREE.Vector2(W, D), new THREE.Vector2(W, 0)]));
  sea.geometry.dispose();
  sea.geometry = new THREE.ShapeGeometry(shape);
  clouds.position.set(W / 2, big() ? 8 : 0, D / 2);
  stars.position.set(W / 2, 0, D / 2);
}
sea.material.side = THREE.DoubleSide;
sea.material.onBeforeCompile = glint;
sea.material.customProgramCacheKey = () => 'sea';
scene.add(sea);
// The sky deepens overhead and pales at the horizon; it follows the colours of the time of day.
const dome = new THREE.Mesh(new THREE.SphereGeometry(250, 24, 12), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false,
  uniforms: { top: { value: scene.background }, low: { value: scene.fog.color } },
  vertexShader: 'varying float up; void main(){ up = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform vec3 top, low; varying float up; void main(){ gl_FragColor = vec4(mix(low, top * vec3(0.5, 0.7, 0.98), smoothstep(0.0, 0.55, up)), 1.0);\n#include <encodings_fragment>\n}',
}));
dome.renderOrder = -10; dome.frustumCulled = false;
scene.add(dome);
// Blossom drifting by day, fireflies by night.
const MOTES = 70;
const motes = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 2, 16, 16, 15);
  r.addColorStop(0, '#fff'); r.addColorStop(0.5, 'rgba(255,255,255,.8)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 32, 32);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MOTES * 3), 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, size: 0.22 }));
  points.frustumCulled = false;
  scene.add(points);
  return points;
})();
function moveMotes(clock) {
  const night = shared.night.value > 0.6, at = motes.geometry.attributes.position, p = at.array, cx = view.target.x, cz = view.target.z;
  for (let i = 0; i < MOTES; i++) {
    const h = (i * 0.618) % 1, fall = night ? Math.sin(clock * 0.5 + i) * 0.12 + h * 0.45 : 1 - ((h + clock * (0.035 + (i % 5) * 0.006)) % 1);
    // Always round about her, wherever she walks.
    p[i * 3] = cx + (((i * 7.31 - cx) % 26) + 26) % 26 - 13 + Math.sin(clock * 0.6 + i) * 1.1;
    p[i * 3 + 1] = SEA + 0.8 + fall * 9;
    p[i * 3 + 2] = cz + (((i * 11.17 - cz) % 26) + 26) % 26 - 13 + Math.cos(clock * 0.5 + i * 2) * 1.1;
  }
  at.needsUpdate = true;
  motes.material.color.set(night ? '#fff27a' : '#ffd1e6');
  motes.material.size = night ? 0.24 + Math.sin(clock * 3) * 0.05 : 0.2;
}

function disc(inner, outer, size) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 8, 64, 64, 64);
  r.addColorStop(0, inner); r.addColorStop(0.42, inner); r.addColorStop(0.5, outer); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, fog: false, depthWrite: false, transparent: true }));
  s.scale.setScalar(size);
  scene.add(s);
  return s;
}
const sunDisc = disc('#fff6c8', 'rgba(255,214,90,.55)', 26);
const moonDisc = disc('#eef3ff', 'rgba(170,190,255,.35)', 16);
const stars = (() => {
  const p = [];
  for (let i = 0; i < 260; i++) {
    const a = speckle(i, 1) * 6.283, y = 0.04 + speckle(i, 2) * 0.9, r = Math.sqrt(1 - y * y);
    p.push(Math.cos(a) * r * 180, y * 180, Math.sin(a) * r * 180);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  const points = new THREE.Points(g, new THREE.PointsMaterial({ color: '#fff7d6', size: 2.4, sizeAttenuation: false, fog: false, transparent: true }));
  scene.add(points);
  return points;
})();
const clouds = (() => {
  const puff = new THREE.IcosahedronGeometry(1, 1), mat = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#6a7590', fog: false });
  const mesh = new THREE.InstancedMesh(puff, mat, 40), m = new THREE.Matrix4();
  for (let i = 0; i < 40; i++) {
    const g = Math.floor(i / 4), a = g * 0.63 + 0.4, r = 55 + (g % 3) * 14, j = i % 4;
    m.makeScale(3.4 - j * 0.45, 1.5 - (j % 2) * 0.3, 2.4).setPosition(Math.cos(a) * r + j * 2.6 - 4, 17 + (g % 4) * 3 + (j % 2), Math.sin(a) * r + (j % 2) * 1.5);
    mesh.setMatrixAt(i, m);
  }
  const spin = new THREE.Group();
  spin.add(mesh);
  scene.add(spin);
  return spin;
})();

// ---------- day and night ----------
const CYCLE = 420; // seconds for a whole day and night
const SKY = [
  // time, sky, horizon, sun colour, sun strength, sky light, ground light, strength, night
  [0.00, '#ffb9a0', '#ffd9b0', '#ffc28a', 1.2, '#ffd9d0', '#a97c6c', 1.15, 0.3],
  [0.08, '#8fd3ff', '#cdeeff', '#ffe6b8', 1.35, '#d6ecff', '#b9946a', 1.15, 0],
  [0.40, '#8fd3ff', '#cdeeff', '#ffe0a8', 1.35, '#d6ecff', '#b9946a', 1.15, 0],
  [0.50, '#ff9e7a', '#ffd08a', '#ff9a50', 1.5, '#ffc9b0', '#8d6470', 1.15, 0.35],
  [0.60, '#26306e', '#4c4f96', '#9fb4ff', 0.7, '#8ea2e8', '#4a4470', 1.05, 1],
  [0.90, '#26306e', '#4c4f96', '#9fb4ff', 0.7, '#8ea2e8', '#4a4470', 1.05, 1],
  [1.00, '#ffb9a0', '#ffd9b0', '#ffc28a', 1.2, '#ffd9d0', '#a97c6c', 1.15, 0.3],
];
const ca = new THREE.Color(), cb = new THREE.Color();
const mix = (out, a, b, k) => out.copy(ca.set(a)).lerp(cb.set(b), k);
let nightNow = 0, opening = false;
function lightSky() {
  let i = 0;
  while (i < SKY.length - 2 && time >= SKY[i + 1][0]) i++;
  const a = SKY[i], b = SKY[i + 1], k = clamp((time - a[0]) / (b[0] - a[0]), 0, 1);
  mix(scene.background, a[1], b[1], k);
  mix(scene.fog.color, a[2], b[2], k);
  mix(sun.color, a[3], b[3], k);
  sun.intensity = a[4] + (b[4] - a[4]) * k;
  mix(hemi.color, a[5], b[5], k);
  mix(hemi.groundColor, a[6], b[6], k);
  hemi.intensity = a[7] + (b[7] - a[7]) * k;
  const night = a[8] + (b[8] - a[8]) * k;
  shared.night.value = night;
  mix(sea.material.color, '#ffffff', '#c3ccec', night);
  stars.material.opacity = clamp(night * 1.4 - 0.4, 0, 1);
  stars.visible = stars.material.opacity > 0;
  clouds.children[0].material.emissive.set('#6a7590').multiplyScalar(1 - night * 0.8);
  // The sun crosses the sky by day, the moon by night.
  const arc = (t, out) => out.set(W / 2 + Math.cos(t * Math.PI) * 90, Math.sin(t * Math.PI) * 55 + 4, D / 2 - 80);
  arc(clamp(time / 0.55, 0, 1), sunDisc.position);
  arc(clamp((time - 0.55) / 0.42, 0, 1), moonDisc.position);
  sunDisc.visible = time < 0.55 || time > 0.97;
  moonDisc.visible = !sunDisc.visible;
  sun.position.set(0.45, 0.8, 0.4);
  if (night > 0.6 !== nightNow > 0.6) {
    $('#sky').textContent = night > 0.6 ? '🌙' : '☀️';
    audio.setNight(night > 0.6);
    if (night > 0.6 && !opening) count('night', 1);
  }
  nightNow = night;
}

// ---------- animals ----------
// Soft round shadows, so nobody looks as if they float.
const blobs = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 4, 32, 32, 31);
  r.addColorStop(0, 'rgba(30,16,60,.5)'); r.addColorStop(0.6, 'rgba(30,16,60,.28)'); r.addColorStop(1, 'rgba(30,16,60,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 16);
  mesh.frustumCulled = false;
  scene.add(mesh);
  return mesh;
})();
function moveBlobs() {
  let n = 0;
  const spot = (x, y, z, s) => blobs.setMatrixAt(n++, mm.makeScale(s, 1, s).setPosition(x, y + 0.03, z));
  for (const a of herd.list) spot(a.mesh.position.x, a.floor, a.mesh.position.z, (a.young ? 0.6 : 1.05) * (1 - a.lift * 0.4));
  if (walking && !inside && hero.visible) { const f = floorAt(cells, body.pos.x, body.pos.y - 0.5, body.pos.z); if (f) spot(body.pos.x, f.y, body.pos.z, 0.9); }
  blobs.count = n;
  blobs.instanceMatrix.needsUpdate = true;
}
// Hearts over the animal she last met, and a berry over one that would like one.
const heartsAt = $('#hearts'), wishAt = $('#wish');
let loved = null, lovedFor = 0;
function float(node, a, up) {
  pos.copy(a.mesh.position); pos.y += (a.young ? 0.8 : 1.25) + a.lift + up;
  const far = pos.distanceTo(camera.position);
  pos.project(camera);
  const seen = pos.z < 1 && far < 16 && Math.abs(pos.x) < 1 && pos.y < 0.85 && pos.y > -1;
  node.hidden = !seen;
  if (seen) node.style.transform = `translate(${((pos.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - pos.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%,-100%)`;
}
function showBubbles(dt) {
  lovedFor -= dt;
  if (loved && lovedFor > 0 && herd.list.includes(loved)) float(heartsAt, loved, 0); else heartsAt.hidden = true;
  let near = null, best = 7;
  if (inside) for (const a of herd.list) {
    const far = Math.hypot(a.mesh.position.x - body.pos.x, a.mesh.position.z - body.pos.z);
    if (a !== loved && a.hearts < 5 && !a.asleep && far < best) { near = a; best = far; }
  }
  if (near) float(wishAt, near, 0); else wishAt.hidden = true;
}
function showHearts(a) { loved = a; lovedFor = 3.5; heartsAt.textContent = '♥'.repeat(a.hearts) + '♡'.repeat(5 - a.hearts); }
function greet(a) {
  a.heading = Math.atan2(camera.position.x - a.mesh.position.x, camera.position.z - a.mesh.position.z);
  const p = a.mesh.position;
  if (care.berries > 0 && a.hearts < 5) {
    care.berries--; a.hearts++; a.eating = 1.1; a.follow = 45; a.walk = 0; a.wait = 1.4;
    sfx.munch(); setTimeout(() => sfx[a.info.voice](), 620);
    burst(p.x, p.y + 0.9, p.z, '#ff5fa8', 14, true);
    toast(a.hearts === 5 ? `${a.info.name} is your best friend!` : `Yum! ${a.info.name} will come along with you.`, 2200);
    showBerries(); saveCare();
    if (a.hearts === 5) { sfx.love(); count('friend', 1); }
  } else {
    a.jump = 0.7; a.walk = 0; a.wait = 2; if (a.hearts) a.follow = Math.max(a.follow, 25);
    sfx[a.info.voice]();
    burst(p.x, p.y + 0.9, p.z, '#ff5fa8', 6, true);
    toast(a.hearts >= 5 ? `${a.info.name} loves you!` : `${a.info.name} says hi! It likes berries.`);
  }
  showHearts(a);
  if (!a.met) { a.met = true; count('hello', herd.list.filter((b) => b.met).length, true); }
}
function showBerries() { $('#berries').hidden = !care.berries; $('#berries b').textContent = care.berries; }

// ---------- butterflies and bits ----------
const BITS = 90;
const bits = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshBasicMaterial(), BITS);
bits.frustumCulled = false;
const live = [], mm = new THREE.Matrix4(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
for (let i = 0; i < BITS; i++) { bits.setMatrixAt(i, zero); bits.setColorAt(i, ca.set('#fff')); }
scene.add(bits);
let bitAt = 0;
function burst(x, y, z, color, n, floaty = false) {
  for (let k = 0; k < n; k++) {
    const i = bitAt = (bitAt + 1) % BITS;
    bits.setColorAt(i, ca.set(color).offsetHSL(0, 0, (Math.random() - 0.5) * 0.25));
    live[i] = { x, y, z, vx: (Math.random() - 0.5) * 3, vy: floaty ? 1 + Math.random() * 1.5 : 1.5 + Math.random() * 3, vz: (Math.random() - 0.5) * 3, life: 0.8, g: floaty ? 1 : 10 };
  }
  bits.instanceColor.needsUpdate = true;
}
function moveBits(dt) {
  let any = false;
  live.forEach((b, i) => {
    if (!b) return;
    any = true;
    b.life -= dt; b.vy -= b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    if (b.life <= 0) { bits.setMatrixAt(i, zero); delete live[i]; return; }
    bits.setMatrixAt(i, mm.makeScale(b.life, b.life, b.life).setPosition(b.x, b.y, b.z));
  });
  if (any) bits.instanceMatrix.needsUpdate = true;
}
const flutter = (() => {
  const wing = new THREE.CircleGeometry(0.16, 8);
  wing.translate(0.15, 0, 0); wing.rotateX(-Math.PI / 2);
  const mesh = new THREE.InstancedMesh(wing, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 12);
  ['#ff5fa8', '#ffd23f', '#a78bfa', '#ff8a3d', '#4fd8ff', '#ff6b6b'].forEach((c, i) => { mesh.setColorAt(i * 2, ca.set(c)); mesh.setColorAt(i * 2 + 1, ca.set(c)); });
  mesh.frustumCulled = false;
  scene.add(mesh);
  return mesh;
})();
const q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), pos = new THREE.Vector3();
function moveFlutter(clock) {
  for (let i = 0; i < 6; i++) {
    const a = clock * (0.18 + i * 0.02) + i * 1.9;
    pos.set(W / 2 + Math.sin(a) * (5 + i) + Math.sin(a * 3.1), SEA + 3 + Math.sin(a * 4 + i) * 0.5 + (i % 3), D / 2 + Math.cos(a * 1.3) * (4 + i));
    const flap = Math.sin(clock * 14 + i) * 1.0;
    for (const s of [0, 1]) {
      q.setFromEuler(e.set(0, a + Math.PI * s, flap, 'YXZ'));
      // One that strays into the lens would fill the screen with a wing.
      flutter.setMatrixAt(i * 2 + s, pos.distanceTo(camera.position) < 3 ? zero : mm.compose(pos, q, one));
    }
  }
  flutter.instanceMatrix.needsUpdate = true;
}

// ---------- goals ----------
const GOALS = [...G.GOALS, ...Q.QUESTS];
const tally = { ten: 0, flowers: 0, lamp: 0 };
function count(id, value, absolute) {
  const goal = GOALS.find((g) => g.id === id);
  if (!goal || meta.goals.includes(id)) return;
  tally[id] = absolute ? value : (tally[id] || 0) + value;
  if (tally[id] >= (goal.need || 1)) {
    meta.goals.push(id); saveMeta();
    if (care.pin === id) care.pin = '';
    setTimeout(() => { sfx.win(); party(); toast(`⭐ ${goal.text}: done!`, 3200); }, 250);
  }
  showGoal();
}
let shownGoal = '';
function showGoal() {
  const left = GOALS.filter((g) => !meta.goals.includes(g.id)), next = left.find((g) => g.id === care.pin) || left[0];
  const have = next ? Math.min(next.need || 1, tally[next.id] || 0) : 0;
  const text = next ? next.text + (next.need > 1 && next.id !== 'stroll' ? ` (${have}/${next.need})` : '') : `All ${GOALS.length} stars! Build anything.`;
  if (text !== shownGoal) $('#goalText').textContent = shownGoal = text;
}
// Building goals are looked at once she pauses, not on every tap.
let look = 0;
const lookSoon = () => { clearTimeout(look); look = setTimeout(() => { if (!covered()) for (const id of Q.finished(cells, began, meta.goals, herd.list.filter((a) => !a.info.swim).map((a) => a.mesh.position))) count(id, 1); }, 600); };
function party() {
  const box = $('#confetti');
  for (let i = 0; i < 46; i++) {
    const bit = document.createElement('i');
    bit.style.cssText = `left:${Math.random() * 100}%;background:hsl(${i * 47},95%,62%);animation-delay:${Math.random() * 0.5}s`;
    box.append(bit);
    setTimeout(() => bit.remove(), 2900);
  }
}
let toastTimer = 0;
function toast(text, ms = 1800) {
  const t = $('#toast');
  t.textContent = text;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

// ---------- camera and walking ----------
const view = { yaw: 0.65, pitch: 0.68, dist: 44, target: new THREE.Vector3(W / 2, SEA + 1.5, D / 2) };
const show = { yaw: view.yaw, pitch: view.pitch, dist: view.dist, target: view.target.clone() };
let walking = false, hero = null;
// Walking starts in her own eyes; the big button steps back to see the whole friend.
let inside = false, eyeY = 0, ownEyes = true;
const body = makeBody();
let heading = 0, stepT = 0, dip = 0;
const stick = { x: 0, y: 0, id: null };
const keys = new Set();
const big = () => W > 32;
const use = (node, name) => node.querySelector('use').setAttribute('href', '#i-' + name);

const freeAt = (x, y, z) => !touching(cells, x, y, z);
// Put the walker on their feet somewhere open, near where the camera is looking.
function landHero() {
  const home = G.sceneById(scene_).spawn, middle = Math.hypot(view.target.x - W / 2, view.target.z - D / 2) < 1;
  body.vx = body.vy = body.vz = 0; body.ground = true;
  const tx = clamp(home && middle ? home[0] : Math.floor(view.target.x), 2, W - 3), tz = clamp(home && middle ? home[1] : Math.floor(view.target.z) + (middle ? 4 : 0), 2, D - 3);
  for (let r = 0; r < W / 2; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    const x = tx + dx, z = tz + dz;
    if (Math.max(Math.abs(dx), Math.abs(dz)) !== r || x < 1 || z < 1 || x >= W - 1 || z >= D - 1) continue;
    const y = G.topSolid(cells, x, z) + 1;
    if (y >= SEA && y <= SEA + (big() ? 12 : 4) && G.cube(G.get(cells, x, y - 1, z)) && freeAt(x + 0.5, y, z + 0.5) && G.get(cells, x, y, z) !== G.WATER) { Object.assign(body.pos, { x: x + 0.5, y, z: z + 0.5 }); return home && middle && !r ? home[2] : null; }
  }
  Object.assign(body.pos, { x: W / 2 + 0.5, y: H, z: D / 2 + 0.5 });
  return null;
}
// Puts the camera in her eyes or back outside, at once: no swooping.
function lens() {
  inside = walking && ownEyes;
  camera.fov = inside ? (camera.aspect < 1 ? 75 : 65) : 42;
  camera.near = inside ? 0.06 : 0.2;
  camera.updateProjectionMatrix();
  // On a big island the far side fades away while walking: it feels bigger, and there is less to draw.
  scene.fog.near = big() ? (walking ? 26 : 95) : 55; scene.fog.far = big() ? (walking ? 62 : 230) : 130;
  if (hero) hero.visible = walking && !inside;
  if (walking) {
    view.pitch = inside ? 0.25 : 0.45;
    view.dist = 9;
    view.target.set(body.pos.x, body.pos.y + 1.1, body.pos.z);
    eyeY = E.eyeHeight(cells, body.pos);
  }
  show.yaw = view.yaw; show.pitch = view.pitch; show.dist = view.dist; show.target.copy(view.target);
  $('#aim').hidden = !inside;
  $('#eyes').hidden = !walking;
  use($('#eyes'), inside ? 'me' : 'eye');
  $('#eyes span').textContent = inside ? 'See me' : 'My eyes';
  $('#closer').hidden = $('#farther').hidden = inside;
  $('#turn').hidden = walking;
  if (!inside) { outline.visible = ghost.visible = hand.visible = false; hint(''); }
}
// As many side buttons to a column as fit above the thumb controls; the rest make a second column.
function fitSide() {
  const side = $('#side'), shown = [...side.children].filter((b) => !b.hidden);
  const limit = $('#remove').getBoundingClientRect().top;
  side.style.gridTemplateRows = '';
  const top = side.getBoundingClientRect().top, gap = 8;
  const tall = Math.max(...shown.map((b) => b.offsetHeight));
  side.style.gridTemplateRows = `repeat(${Math.max(1, Math.min(shown.length, Math.floor((limit - 6 - top + gap) / (tall + gap))))}, auto)`;
}
// Back where she was standing last time, if there is still room there.
function comeIn() {
  setWalking(true);
  const [x, y, z, yaw] = care.at[scene_] || [];
  if (!(x > 1 && z > 1 && x < W - 1 && z < D - 1 && y >= 1 && y < H + 2) || !freeAt(x, y + 0.01, z) || freeAt(x, y - 0.6, z)) return;
  Object.assign(body.pos, { x, y: y + 0.01, z });
  view.yaw = yaw; heading = yaw + Math.PI;
  lens();
}
function setWalking(on) {
  walking = on;
  $('#walk').setAttribute('aria-pressed', on);
  use($('#walk'), on ? 'fly' : 'walk');
  $('#walk span').textContent = on ? 'Fly' : 'Walk';
  $('#stick').hidden = $('#jump').hidden = !on;
  stopDig();
  if (on) {
    if (!hero) { hero = makeHero(); scene.add(hero); }
    const facing = landHero();
    ownEyes = true;
    view.yaw = facing ?? E.openYaw(cells, body.pos, view.yaw);
    heading = view.yaw + Math.PI;
    hero.position.copy(body.pos); hero.rotation.y = heading;
    toast('Drag to look. Round stick to walk.', 2600);
  } else {
    // On a big island, rise up from where she is; a small one shows all of itself.
    if (big()) { view.target.set(clamp(body.pos.x, 14, W - 14), SEA + 1.5, clamp(body.pos.z, 14, D - 14)); view.dist = Math.min(fitDistance(), 48); } else { view.target.set(W / 2, SEA + 1.5, D / 2); view.dist = fitDistance(); }
    view.pitch = 0.68;
  }
  lens();
  resize();
  stick.x = stick.y = 0; knob();
}
function walk(dt) {
  let x = stick.x, y = stick.y;
  if (keys.has('ArrowUp')) y = -1; if (keys.has('ArrowDown')) y = 1;
  if (keys.has('ArrowLeft')) x = -1; if (keys.has('ArrowRight')) x = 1;
  // A small push strolls, a full push runs; the very middle is still.
  const push = Math.min(1, Math.hypot(x, y)), strong = push < 0.12 ? 0 : (0.3 + 0.7 * (push - 0.12) / 0.88) / push;
  x *= strong; y *= strong;
  const c = Math.cos(show.yaw), s = Math.sin(show.yaw), p = body.pos, wet = inWater(cells, p);
  const wish = { x: x * c + y * s, z: -x * s + y * c };
  const did = moveBody(cells, body, wish, dt, jumpHeld !== null || keys.has(' '));
  const under = G.get(cells, Math.floor(p.x), Math.floor(p.y - 0.1), Math.floor(p.z));
  if (did.step) sfx.step(under);
  if (did.jumped) sfx.jump();
  if (did.bounced) { sfx.bounce(); burst(p.x, p.y + 0.1, p.z, '#7fe3c4', 8, true); }
  if (did.landed > 5) { sfx.land(under, did.landed); dip = Math.min(1, did.landed / 14); if (under) burst(p.x, p.y + 0.1, p.z, G.colorOf(under), 5); }
  if (!wet !== !wasWet) { wasWet = wet; if (wet || body.vy > 1) sfx.splash(); }
  if (strong) {
    heading = Math.atan2(wish.x, wish.z);
    count('stroll', body.travelled, true);
    if (p.y >= SEA + 11) count('high', 1);
  }
  if (p.y < 0.5) landHero();
  stepT += Math.hypot(body.vx, body.vz) * dt;
  hero.position.copy(p);
  hero.position.y += body.ground ? Math.abs(Math.sin(stepT * 2.4)) * 0.08 : 0;
  const turn = heading - hero.rotation.y;
  hero.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 12);
  view.target.set(p.x, p.y + 1.1, p.z);
}
let wasWet = false;
function jump() { if (walking) body.wants = 0.16; }
function fitDistance() {
  const tall = camera.aspect < 1, k = W / 32;
  return clamp(tall ? 34 / camera.aspect + 8 : 47, 36, 82) * (big() ? k * 0.92 : 1);
}
const farthest = () => (big() ? 150 : 90);
// The box round the block in the middle of her view, and a see-through one where the new block will go.
const outline = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: '#20123f', transparent: true, opacity: 0.75 }));
const ghost = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.96, 0.96), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.22, depthWrite: false }));
outline.visible = ghost.visible = false;
scene.add(outline, ghost);
const aimed = () => G.whole(cells, E.aim(cells, camera.position, show.yaw, show.pitch));
// Where a tap would put the chosen block: water and flowers make room for it.
const spotFor = (hit) => ((hit.block === G.WATER && tool !== G.WATER) || (hit.block === G.FLOWER && tool !== G.FLOWER) ? hit : hit.place);
// What a tap does to a block that does something, or '' for one that is just a block.
function useOf(block) {
  if (G.isDoor(block)) return G.doorOpen(block) ? 'Close' : 'Open';
  if (G.isBed(block)) return 'Sleep';
  if (block === G.CHEST) return 'Open';
  if (block === G.BERRY) return 'Pick';
  if (block === G.MUSIC && tool !== G.MUSIC) return 'Play';
  return '';
}
let hinted = '';
function hint(text) {
  if (text === hinted) return;
  hinted = text;
  if (text) $('#hint').textContent = text;
  $('#hint').classList.toggle('show', !!text);
}
function showAim() {
  const hit = aimed();
  outline.visible = !!hit;
  ghost.visible = false;
  const animal = !removing && !dig && animalNear(hit)(...aimAt);
  if (animal) { outline.visible = false; hint(care.berries && animal.hearts < 5 ? 'Feed' : 'Pet'); return; }
  hint(hit && !removing && !dig ? useOf(hit.block) : '');
  if (!hit) return;
  const thin = G.touchOf(hit.block, (dx, dz) => G.get(cells, hit.x + dx, hit.y, hit.z + dz)), b = thin ? thin[0] : [0, 0, 0, 1, 1, 1];
  outline.position.set(hit.x + (b[0] + b[3]) / 2, hit.y + (b[1] + b[4]) / 2, hit.z + (b[2] + b[5]) / 2);
  outline.scale.set(b[3] - b[0] + 0.02, b[4] - b[1] + 0.02, b[5] - b[2] + 0.02);
  outline.material.color.set(removing ? '#ff2d4a' : '#20123f');
  const at = spotFor(hit);
  if (removing || dig || hinted || !G.inside(at.x, at.y, at.z)) return;
  ghost.position.set(at.x + 0.5, at.y + 0.5, at.z + 0.5);
  ghost.material.color.set(G.colorOf(tool));
  ghost.visible = true;
}
// The chosen block, held in the corner of her view, or the pick while she digs. Held so close
// that nothing in the world can get in front of it.
const hand = new THREE.Group(), pick = makePick();
pick.rotation.set(0, 0.35, 0.3); pick.scale.setScalar(1.55); pick.position.set(-0.1, 0.25, 0);
let held = 0, swing = 0, sway = 0;
function holdBlock(block) {
  held = block;
  for (const old of [...hand.children]) { hand.remove(old); if (old !== pick) old.geometry.dispose(); }
  if (block === -1) { hand.add(pick); return; }
  const one = G.createCells(), x = 3, z = 3;
  const list = G.isDoor(block) ? [[x, 3, z, G.DOOR], [x, 4, z, G.DOOR + 8]] : G.isBed(block) ? [[x, 3, z, G.BED], [x, 3, z - 1, G.BED + 4]] : [[x, 3, z, block]];
  for (const [a, b, c, id] of list) one[G.index(a, b, c)] = id;
  const data = buildChunk(one, 0, 0, [], new Int8Array(W * D).fill(-1)), size = list.length > 1 ? 0.6 : G.SHAPE[block] === 1 ? 1 : 1.25;
  for (const name of KINDS_OF_MESH) {
    if (!data[name].count) continue;
    const g = geometry(data[name]);
    g.translate(-3.5, G.isDoor(block) ? -4 : G.SHAPE[block] === 1 ? -3.5 : -3.35, G.isBed(block) ? -3 : -3.5);
    g.scale(size, size, size);
    const mesh = new THREE.Mesh(g, materials[name]);
    mesh.frustumCulled = false;
    hand.add(mesh);
  }
}
camera.add(hand);
scene.add(camera);
function showHand(dt) {
  hand.visible = inside;
  const want = removing || dig ? -1 : tool;
  if (held !== want) { holdBlock(want); sway = 1; }
  if (dig && swing <= 0) swing = 1;
  swing = Math.max(0, swing - dt * 4.2); sway = Math.max(0, sway - dt * 5);
  // Sits left of the jump button, whatever the shape of the screen.
  const depth = 0.2, tall = Math.tan(camera.fov * Math.PI / 360) * depth, wide = tall * camera.aspect;
  const size = tall * Math.min(0.26, 0.36 * camera.aspect), down = handDown * tall - size * 0.4;
  const kick = Math.sin(swing * Math.PI), go = Math.min(1, Math.hypot(body.vx, body.vz) / 4) * (body.ground ? 1 : 0);
  hand.position.set(wide * (camera.aspect < 1 ? 0.4 : 0.52) + Math.sin(stepT * 2.02) * size * 0.07 * go - kick * size * 0.7, -down + Math.abs(Math.cos(stepT * 2.02)) * size * 0.08 * go - sway * size - kick * size * 0.15 - body.vy * size * 0.012, -depth);
  hand.rotation.set(0.3 - kick * 1.0, -0.7, kick * 0.25);
  hand.scale.setScalar(size);
}
function placeCamera(dt) {
  if (inside) {
    const k = 1 - Math.exp(-dt * 26);
    show.yaw += (view.yaw - show.yaw) * k;
    show.pitch += (view.pitch - show.pitch) * k;
    eyeY = E.follow(cells, body.pos, eyeY, dt, body.ground);
    dip = Math.max(0, dip - dt * 5);
    camera.position.set(body.pos.x, eyeY - Math.sin(dip * Math.PI) * 0.09, body.pos.z);
    const d = E.lookDir(show.yaw, show.pitch);
    camera.lookAt(body.pos.x + d.x, camera.position.y + d.y, body.pos.z + d.z);
    camera.updateMatrixWorld();
    showAim();
    showHand(dt);
    return;
  }
  const k = Math.min(1, dt * 10);
  show.yaw += (view.yaw - show.yaw) * k;
  show.target.lerp(view.target, k);
  // Walking: tilt past whatever is behind the friend.
  const want = walking ? E.behindView(cells, show.target, show.yaw, view.pitch, view.dist) : view;
  show.pitch += (want.pitch - show.pitch) * k;
  show.dist += (want.dist - show.dist) * (want.dist < show.dist && walking ? Math.min(1, dt * 14) : k);
  const flat = Math.cos(show.pitch), dir = pos.set(Math.sin(show.yaw) * flat, Math.sin(show.pitch), Math.cos(show.yaw) * flat);
  // Boxed right in: better no friend than one that fills the screen.
  if (hero) hero.visible = walking && show.dist > 3;
  camera.position.copy(show.target).addScaledVector(dir, Math.max(0.3, show.dist));
  camera.lookAt(show.target);
}

// ---------- building ----------
let tool = G.PICKABLE.includes(meta.block) ? meta.block : G.PLANKS, removing = false, slots = 8;
const locked = (b) => G.TREASURES.indexOf(b) >= care.found;
function pickTool(block) {
  removing = block === 0;
  if (!removing) {
    tool = block;
    if (meta.block !== block) { meta.block = block; saveMeta(); }
  }
  for (const b of document.querySelectorAll('.block')) b.classList.toggle('on', !removing && Number(b.dataset.block) === tool);
  $('#remove').classList.toggle('on', removing);
  document.body.classList.toggle('digging', removing);
}
const icons = new Map();
function iconOf(block) {
  if (!icons.has(block)) icons.set(block, icon(atlas, block));
  const c = document.createElement('canvas'), from = icons.get(block);
  c.width = from.width; c.height = from.height;
  c.getContext('2d').drawImage(from, 0, 0);
  return c;
}
// The row at the bottom: as many of her blocks as fit, always with the chosen one among them.
function showBar() {
  const list = care.bar = [...new Set([...care.bar, ...G.FIRST_BAR])].filter((b) => G.PICKABLE.includes(b) && !locked(b)).slice(0, 8);
  slots = clamp(Math.floor((innerWidth - (innerWidth > 1000 ? 460 : 16)) / ($('#bag').offsetWidth + 6)) - 1, 4, 8);
  if (list.indexOf(tool) < 0 || list.indexOf(tool) >= slots) { const at = list.indexOf(tool); if (at >= 0) list.splice(at, 1); list.splice(slots - 1, at < 0 && list.length >= 8 ? 1 : 0, tool); care.bar = list.slice(0, 8); }
  $('#blocks').textContent = '';
  for (const block of care.bar.slice(0, slots)) {
    const b = document.createElement('button');
    b.className = 'block';
    b.dataset.block = block;
    b.setAttribute('aria-label', G.nameOf(block));
    b.append(iconOf(block));
    b.onclick = () => { audio.unlock(); pickTool(block); sfx.tap(); toast(G.nameOf(block), 900); };
    $('#blocks').append(b);
  }
  pickTool(removing ? 0 : tool);
}
// From the bag, a block takes the place of the one in her hand.
function takeFromBag(block) {
  const at = care.bar.indexOf(block), now = Math.max(0, care.bar.indexOf(tool));
  if (at < 0 || at >= slots) { if (at >= 0) care.bar[at] = care.bar[now]; care.bar[now] = block; }
  removing = false; tool = block;
  showBar(); pickTool(block); saveCare();
}
function openShelf() {
  closePanels();
  const box = $('#shelves');
  box.textContent = '';
  for (const shelf of G.SHELVES) {
    const h = document.createElement('h3'), row = document.createElement('div');
    h.textContent = shelf.name === 'Treasures' && care.found < G.TREASURES.length ? 'Treasures (look for chests on Wander Isle)' : shelf.name;
    row.className = 'row';
    for (const block of shelf.blocks) {
      const b = document.createElement('button'), secret = locked(block);
      b.dataset.block = block;
      b.className = secret ? 'secret' : block === tool ? 'on' : '';
      b.append(iconOf(block), secret ? '?' : G.nameOf(block));
      b.onclick = () => {
        if (secret) { sfx.nope(); return toast('This one is in a treasure chest somewhere!', 2200); }
        sfx.tap(); takeFromBag(block); closePanels(); toast(G.nameOf(block), 900);
      };
      row.append(b);
    }
    box.append(h, row);
  }
  $('#shelf').hidden = false;
}

// Changes blocks, with all that follows from it, and saves at once. list is [[x, y, z, block]].
function change(list, remember = true) {
  const changes = G.ripple(cells, list);
  if (!changes.length) return false;
  if (remember) { history_.push(changes.map(([i]) => [i, cells[i]])); if (history_.length > 80) history_.shift(); $('#undo').disabled = false; }
  write(changes);
  return true;
}
function write(changes) {
  let light = false;
  for (const [i, block] of changes) {
    const x = i % W, z = Math.floor(i / W) % D;
    if (G.LIGHT[cells[i]] || G.LIGHT[block]) light = true;
    cells[i] = block;
    keeper.touch(Math.floor(i / (W * D)));
    roof[x + W * z] = roofAt(cells, x, z);
  }
  for (const [i] of changes) touched(i % W, Math.floor(i / W) % D);
  if (light) lamps = findLamps(cells);
  dirtySave = true;
  saveNow();
  lookSoon();
}
function undo() {
  const last = history_.pop();
  if (!last) return;
  if (last.cells) { restore(last); toast('It is all back!'); } else write(last);
  sfx.tap();
  $('#undo').disabled = !history_.length;
}
function towerHeight(x, y, z) {
  let n = 1;
  for (let yy = y - 1; yy > 0; yy--) {
    // Only what stands clear of the ground around it counts as tower.
    const open = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dz]) => !G.solid(G.get(cells, x + dx, yy, z + dz))).length;
    if (open < 3 || !G.solid(G.get(cells, x, yy, z))) break;
    n++;
  }
  return n;
}
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function hitAt(px, py) {
  ndc.set((px / innerWidth) * 2 - 1, -(py / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  return G.whole(cells, G.raycast(cells, ray.ray.origin, ray.ray.direction));
}
function animalAt(px, py, hit) {
  let best = null, bestD = 42;
  for (const a of herd.list) {
    pos.copy(a.mesh.position); pos.y += 0.45;
    const far = pos.distanceTo(camera.position);
    pos.project(camera);
    if (pos.z > 1) continue;
    const d = Math.hypot((pos.x + 1) / 2 * innerWidth - px, (1 - pos.y) / 2 * innerHeight - py);
    // Not one hiding behind a wall.
    if (d < bestD && !(hit && hit.t < far - 1.5 && G.opaque(hit.block))) { best = a; bestD = d; }
  }
  return best;
}
// Close up an animal is big on the screen, so a touch anywhere on it (or looking at it) counts.
function animalNear(hit) {
  const spots = [];
  for (const a of herd.list) {
    pos.copy(a.mesh.position); pos.y += 0.45;
    const far = pos.distanceTo(camera.position);
    if (far > E.REACH || (hit && hit.t < far - 0.8 && G.opaque(hit.block))) continue;
    pos.project(camera);
    if (pos.z > 1) continue;
    spots.push({ a, far, x: (pos.x + 1) / 2 * innerWidth, y: (1 - pos.y) / 2 * innerHeight, r: Math.max(42, 0.45 * innerHeight / 2 / Math.tan(camera.fov * Math.PI / 360) / far) });
  }
  spots.sort((p, q) => p.far - q.far);
  return (px, py) => spots.find((s) => Math.hypot(s.x - px, s.y - py) < s.r)?.a || null;
}

let aimAt = [0, 0], handDown = 0.5;
function act(px, py) {
  const hit = inside ? aimed() : hitAt(px, py);
  let animal;
  if (inside) { const near = animalNear(hit); animal = near(px, py) || near(...aimAt); } else animal = animalAt(px, py, hit);
  if (animal) return greet(animal);
  if (!hit) return inside ? toast('Look at a block close by.', 1200) : undefined;
  if (useOf(hit.block)) return useBlock(hit);
  build(hit);
}
function useBlock({ x, y, z, block }) {
  swing = 1;
  if (G.isDoor(block)) {
    const low = (block - G.DOOR) & 8 ? y - 1 : y, open = !G.doorOpen(block), kind = (block & 3) + G.DOOR + (open ? 4 : 0);
    // It won't shut on whoever is standing in it.
    const p = body.pos;
    if (!open && walking && Math.floor(p.x) === x && Math.floor(p.z) === z && Math.abs(p.y - low) < 1.5) { sfx.nope(); return toast('Step out of the doorway first.', 1200); }
    change([[x, low, z, kind], [x, low + 1, z, kind + 8]], false);
    return sfx.door(open);
  }
  if (G.isBed(block)) return sleepTillMorning();
  if (block === G.MUSIC) {
    sfx.chime(y * 2 + (x + z) % 3 - 6);
    return burst(x + 0.5, y + 1.1, z + 0.5, ['#ff5fa8', '#ffd23f', '#4fd8ff', '#8ee53f'][(x + y + z) % 4], 5, true);
  }
  if (block === G.BERRY) {
    // The berries are safe in her pocket before the bush is bare.
    care.berries = Math.min(99, care.berries + 2); saveCare(); showBerries();
    change([[x, y, z, G.BUSH]], false);
    sfx.pick(); burst(x + 0.5, y + 0.9, z + 0.5, '#e0458c', 10, true);
    return toast('2 berries! Animals love them.', 1600);
  }
  if (block === G.CHEST) {
    const prize = G.TREASURES[care.found];
    if (prize) care.found++; else care.berries = Math.min(99, care.berries + 6);
    saveCare(); showBerries();
    change([[x, y, z, G.CHEST_OPEN]], false);
    sfx.chest(); burst(x + 0.5, y + 1, z + 0.5, '#ffd23f', 24, true);
    if (prize) setTimeout(() => showPrize(prize), 500); else toast('6 berries inside!', 2000);
    count('treasure', 1);
  }
}
function showPrize(block) {
  const c = $('#prize canvas'), g = c.getContext('2d');
  g.clearRect(0, 0, 208, 208); g.drawImage(iconOf(block), 0, 0, 208, 208);
  $('#prize b').textContent = `You found: ${G.nameOf(block)}!`;
  $('#prize span').textContent = { [G.BOUNCE]: 'Jump on it and see.', [G.MUSIC]: 'Tap it. Higher ones play higher notes.', [G.STARLAMP]: 'It shines in the dark.' }[block] || 'It is in your bag now.';
  $('#prize').hidden = false;
  takeFromBag(block);
  party();
}
$('#prize').onclick = () => { $('#prize').hidden = true; sfx.tap(); };
function build(hit) {
  const { x, y, z } = spotFor(hit);
  // Stairs climb away from her; a door faces her.
  const fit = G.fits(cells, x, y, z, tool, G.facingOf(view.yaw));
  if (fit.why) { sfx.nope(); return toast(fit.why); }
  const p = body.pos;
  const onHer = walking && G.solid(tool) && fit.list.some(([a, b, c]) => Math.abs(p.x - a - 0.5) < 0.5 + RADIUS && Math.abs(p.z - c - 0.5) < 0.5 + RADIUS && b + 1 > p.y + 0.01 && b < p.y + TALL);
  // Under her feet is allowed: she rides up on top of it, as long as there is room for her head up there.
  const lift = onHer && fit.list.length === 1 && y <= Math.floor(p.y + 0.01) && !touching(cells, p.x, y + 1, p.z);
  if (onHer && !lift) { sfx.nope(); return toast('You are standing there!', 1200); }
  if (!change(fit.list)) return;
  if (lift) { p.y = y + 1; body.vy = Math.max(0, body.vy); body.ground = body.vy === 0; }
  swing = 1;
  tool === G.WATER ? sfx.splash() : sfx.place(tool);
  popAt(x, y, z);
  burst(x + 0.5, y + 0.3, z + 0.5, G.colorOf(tool), 6);
  count('ten', 1);
  if (tool === G.FLOWER) count('flowers', 1);
  if (tool === G.LAMP || tool === G.LANTERN || tool === G.STARLAMP) count('lamp', 1);
  if (tool === G.WATER) count('splash', 1);
  if (G.solid(tool)) count('tall', Math.max(tally.tall || 0, towerHeight(x, y, z)), true);
}
// A quick bright puff where a block lands.
const pop = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false }));
pop.visible = false; scene.add(pop);
let popT = 0;
function popAt(x, y, z) { pop.position.set(x + 0.5, y + 0.5, z + 0.5); popT = 1; }

// ---------- digging ----------
// Cracks spread, crumbs fly, and the block gives way. Lifting the finger early leaves it whole.
const cracks = new THREE.Mesh(new THREE.BoxGeometry(1.004, 1.004, 1.004), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(paintCracks()), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
cracks.material.map.repeat.set(0.25, 1);
cracks.visible = false; scene.add(cracks);
let dig = null;
function startDig(px, py, once) { dig = { px, py, once, at: '', far: 0, tick: 0, rest: 0 }; }
function stopDig() { dig = null; cracks.visible = false; $('#aim').style.setProperty('--dug', 0); }
function digMore(dt) {
  if (!dig) return;
  if (dig.rest > 0) { dig.rest -= dt; return; }
  const hit = inside ? aimed() : hitAt(dig.px, dig.py);
  if (!hit) { cracks.visible = false; if (dig.once || !inside) { stopDig(); if (inside) toast('Look at a block close by.', 1200); } return; }
  const { x, y, z, block } = hit, at = x + ',' + y + ',' + z;
  if (y === 0) { stopDig(); sfx.nope(); return toast('That is the bottom of the sea!'); }
  if (dig.at !== at) { dig.at = at; dig.far = 0; dig.tick = 0; }
  if (block === G.CHEST) { stopDig(); return useBlock(hit); } // a chest opens, it never breaks
  dig.far += dt / G.digTime(block); dig.tick -= dt;
  if (dig.tick <= 0) { dig.tick = 0.13; sfx.dig(block, dig.far); burst(x + 0.5 + (hit.place.x - x) * 0.55, y + 0.5 + (hit.place.y - y) * 0.55, z + 0.5 + (hit.place.z - z) * 0.55, G.colorOf(block), 3); }
  cracks.visible = G.cube(block);
  cracks.position.set(x + 0.5, y + 0.5, z + 0.5);
  cracks.material.map.offset.x = Math.min(3, Math.floor(dig.far * 4)) * 0.25;
  $('#aim').style.setProperty('--dug', Math.min(100, Math.round(dig.far * 100)));
  if (dig.far < 1) return;
  // Below sea level the sea fills the hole back in.
  const flood = y < SEA && [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]].some(([dx, dy, dz]) => G.get(cells, x + dx, y + dy, z + dz) === G.WATER);
  change([[x, y, z, block !== G.WATER && flood ? G.WATER : G.AIR]]);
  block === G.WATER ? sfx.splash() : sfx.break(block);
  burst(x + 0.5, y + 0.5, z + 0.5, G.colorOf(block), 16);
  cracks.visible = false; $('#aim').style.setProperty('--dug', 0);
  // In her eyes a held finger goes on to the next block; from the sky it is one at a time.
  if (dig.once || !inside) stopDig(); else { dig.at = ''; dig.rest = 0.14; }
}

// ---------- sleeping, and a new day ----------
let dreaming = false;
function sleepTillMorning() {
  if (dreaming) return;
  dreaming = true;
  sfx.sleep(); toast('Good night…', 1500);
  $('#dream').classList.add('on');
  setTimeout(() => {
    time = 0.06; lightSky(); morning();
    dirtySave = true; saveNow();
    $('#dream').classList.remove('on'); dreaming = false;
    sfx.morning(); count('dream', 1);
  }, 1500);
}
function morning() {
  const bushes = [];
  cells.forEach((b, i) => { if (b === G.BUSH) bushes.push([i, G.BERRY]); });
  if (bushes.length) write(bushes);
  const baby = newDay(scene);
  toast(baby ? `Good morning! A baby ${baby.info.name} was born!` : 'Good morning!', 2600);
  if (baby) sfx.love();
  saveCare();
}

// ---------- touch ----------
const pointers = new Map();
let gesture = null, holdTimer = 0;
const spread = () => { const [a, b] = [...pointers.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
canvas.addEventListener('pointerdown', (ev) => {
  audio.unlock();
  if (pointers.size >= 2) return;
  try { canvas.setPointerCapture(ev.pointerId); } catch (e) { /* a made-up pointer in a test */ }
  pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
  clearTimeout(holdTimer);
  if (pointers.size === 1) {
    gesture = { x: ev.clientX, y: ev.clientY, at: performance.now(), moved: false, done: false };
    // Holding still digs. With the pick out it starts almost at once.
    holdTimer = setTimeout(() => { if (gesture && !gesture.moved && pointers.size === 1) { gesture.done = true; startDig(gesture.x, gesture.y, false); } }, removing ? 130 : 380);
  } else {
    if (gesture) gesture.moved = true;
    if (!inside) stopDig();
    gesture.pinch = spread();
  }
});
canvas.addEventListener('pointermove', (ev) => {
  const p = pointers.get(ev.pointerId);
  if (!p || !gesture) return;
  const dx = ev.clientX - p.x, dy = ev.clientY - p.y;
  p.x = ev.clientX; p.y = ev.clientY;
  // In her eyes there is nothing to zoom: any sliding finger just looks around.
  if (pointers.size === 2 && !inside) {
    const now = spread(), was = gesture.pinch;
    view.dist = clamp(view.dist * (was.d / Math.max(20, now.d)), walking ? 6 : 12, walking ? 18 : farthest());
    if (!walking) {
      const k = view.dist / innerHeight * 0.8, mx = now.x - was.x, my = now.y - was.y;
      view.target.x = clamp(view.target.x - (mx * Math.cos(view.yaw) + my * Math.sin(view.yaw)) * k, 4, W - 4);
      view.target.z = clamp(view.target.z - (-mx * Math.sin(view.yaw) + my * Math.cos(view.yaw)) * k, 4, D - 4);
    }
    gesture.pinch = now;
    return;
  }
  // Little fingers wobble: only a real slide turns the view.
  if (!gesture.moved && Math.hypot(ev.clientX - gesture.x, ev.clientY - gesture.y) < 18) return;
  gesture.moved = true;
  if (dig && !inside) stopDig();
  view.yaw -= dx * (inside ? 0.006 : 0.008);
  view.pitch = clamp(view.pitch + dy * (inside ? 0.005 : 0.006), inside ? -1.1 : 0.12, inside ? 1.52 : 1.4);
});
function lift(ev) {
  if (!pointers.delete(ev.pointerId)) return;
  if (pointers.size) return;
  clearTimeout(holdTimer);
  // A slow little tap that had only just begun to dig was meant as a tap.
  const barely = gesture && gesture.done && !removing && dig && dig.far < 0.45 && performance.now() - gesture.at < 620;
  const tap = ev.type === 'pointerup' && gesture && !gesture.moved && (!gesture.done || barely);
  if (dig && !dig.once) stopDig();
  if (tap) { if (removing) startDig(gesture.x, gesture.y, true); else act(gesture.x, gesture.y); }
  gesture = null;
}
canvas.addEventListener('pointerup', lift);
canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());

const pad = $('#stick');
function knob() { const reach = (pad.offsetWidth || 160) * 0.3; pad.firstElementChild.style.transform = `translate(${stick.x * reach}px,${stick.y * reach}px)`; }
function steer(ev) {
  const r = pad.getBoundingClientRect();
  let x = (ev.clientX - r.x - r.width / 2) / (r.width * 0.34), y = (ev.clientY - r.y - r.height / 2) / (r.width * 0.34);
  const m = Math.max(1, Math.hypot(x, y));
  stick.x = x / m; stick.y = y / m; knob();
}
pad.addEventListener('pointerdown', (ev) => { audio.unlock(); stick.id = ev.pointerId; try { pad.setPointerCapture(ev.pointerId); } catch (e) { /* test pointer */ } steer(ev); });
pad.addEventListener('pointermove', (ev) => { if (ev.pointerId === stick.id) steer(ev); });
const letGo = (ev) => { if (ev.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; knob(); } };
pad.addEventListener('pointerup', letGo);
pad.addEventListener('pointercancel', letGo);
// Held down, she keeps hopping (and swims up), like the block games she knows.
let jumpHeld = null;
$('#jump').addEventListener('pointerdown', (ev) => { audio.unlock(); jumpHeld = ev.pointerId; try { $('#jump').setPointerCapture(ev.pointerId); } catch (e) { /* test pointer */ } jump(); });
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) $('#jump').addEventListener(type, (ev) => { if (ev.pointerId === jumpHeld) jumpHeld = null; });
addEventListener('keydown', (ev) => { keys.add(ev.key); if (ev.key === ' ') jump(); });
addEventListener('keyup', (ev) => keys.delete(ev.key));

// ---------- buttons and panels ----------
const PANELS = ['#places', '#goals', '#sure', '#shelf'];
function closePanels() { for (const p of PANELS) $(p).hidden = true; }
// A little map of an island, painted from its blocks as seen from above.
function mapOf(world) {
  const [w, h, d] = world.size, c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = w; c.height = d;
  const picture = g.createImageData(w, d), color = new THREE.Color();
  for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) {
    let y = h - 1;
    while (y > 0 && !world.cells[x + w * (z + d * y)]) y--;
    color.set(G.colorOf(world.cells[x + w * (z + d * y)] || G.WATER)).convertLinearToSRGB();
    const k = 0.78 + Math.min(0.35, (y - SEA) * 0.045), i = (x + w * z) * 4;
    picture.data[i] = color.r * 255 * k; picture.data[i + 1] = color.g * 255 * k; picture.data[i + 2] = color.b * 255 * k; picture.data[i + 3] = 255;
  }
  g.putImageData(picture, 0, 0);
  return c;
}
function peek(id) {
  if (id === scene_) return { cells, size: [W, H, D] };
  const size = [W, H, D], saved = G.openSlot(storage, G.worldKey(id), G.decodeWorld).data;
  if (saved) return saved;
  const world = G.buildScene(id);
  G.setSize(size);
  return world;
}
const beforeKey = () => G.worldKey(scene_) + '.before';
const savedText = (key) => { try { return storage.getItem(key); } catch (e) { return null; } };
function openPlaces() {
  closePanels();
  const list = $('#placeList');
  list.textContent = '';
  for (const s of G.SCENES) {
    const b = document.createElement('button');
    b.className = 'place' + (s.id === scene_ ? ' on' : '');
    b.dataset.scene = s.id;
    const hintLine = document.createElement('small');
    hintLine.textContent = s.hint;
    b.append(mapOf(peek(s.id)), s.name, hintLine);
    b.onclick = () => { audio.unlock(); sfx.tap(); closePanels(); if (s.id !== scene_) { openScene(s.id); comeIn(); } };
    list.append(b);
  }
  $('#before').hidden = !G.decodeWorld(savedText(beforeKey()));
  $('#places').hidden = false;
}
function openGoals() {
  closePanels();
  $('#goalList').textContent = '';
  for (const g of GOALS) {
    const done = meta.goals.includes(g.id), li = document.createElement('li');
    li.className = done ? 'done' : g.id === care.pin ? 'pin' : '';
    li.innerHTML = `<i>${g.icon}</i><span>${g.text}${g.hint && !done ? `<small>${g.hint}</small>` : ''}</span>${done ? '<i>⭐</i>' : ''}`;
    if (!done) li.onclick = () => { sfx.tap(); care.pin = g.id; saveCare(); showGoal(); closePanels(); };
    $('#goalList').append(li);
  }
  $('#goals').hidden = false;
}
function openScene(id) {
  if (scene_) { saveNow(); saveCare(); }
  scene_ = G.sceneById(id).id;
  slot = G.openWorld(storage, scene_);
  const fresh = G.buildScene(scene_), world = slot.data || fresh;
  began = Q.countUp(fresh.cells);
  history_ = []; $('#undo').disabled = true;
  dirtySave = false;
  meta.scene = scene_; saveMeta();
  stand(world);
  // An old save that will not open is left exactly as it is; this one is kept beside it.
  if (slot.skipped && !told) { told = true; toast(slot.rescued ? 'Your last good copy of this island is back.' : 'An older world could not open. It is kept safe.', 4000); }
}
// Puts an island on the screen.
function stand(world) {
  G.setSize(world.size);
  cells = world.cells; time = world.time;
  keeper = G.makeKeeper(storage, slot, cells); keeper.ready();
  shared.edge.value.set(W, D);
  fitSea();
  stopDig(); loved = null;
  rebuildAll();
  steady = 0; pace = 18;
  fillHerd(scene, cells, care.pets[scene_]);
  if (walking) setWalking(false);
  view.target.set(W / 2, SEA + 1.5, D / 2); view.dist = fitDistance(); view.yaw = 0.65; view.pitch = 0.68;
  Object.assign(body.pos, { x: W / 2, y: SEA + 1, z: D / 2 });
  lens();
  nightNow = 0; $('#sky').textContent = '☀️'; audio.setNight(false);
  opening = true; lightSky(); opening = false;
}
const keepsake = () => ({ cells: cells.slice(), time, size: [W, H, D] });
function restore(world) { stand({ ...world, cells: world.cells.slice() }); dirtySave = true; saveNow(); }
function startOver() {
  // What was here is set aside first, on the disk and under Undo.
  const old = keepsake();
  if (!G.writeSlot(storage, beforeKey(), G.encodeWorld(cells, time))) return toast('That could not be set aside, so nothing changed.', 3000);
  restore(G.buildScene(scene_));
  history_ = [old]; $('#undo').disabled = false;
  toast('All fresh!');
}
function bringBack() {
  const world = G.decodeWorld(savedText(beforeKey()));
  if (!world) return;
  const now = keepsake();
  G.writeSlot(storage, beforeKey(), G.encodeWorld(cells, time));
  restore(world);
  history_ = [now]; $('#undo').disabled = false;
  toast('It is all back!');
}

$('#back').onclick = () => {
  if (PANELS.some((p) => !$(p).hidden)) return closePanels();
  saveNow(); saveCare();
  location.assign('/index.html');
};
const press = (id, what) => { $(id).onclick = () => { audio.unlock(); sfx.tap(); what(); }; };
press('#scenes', openPlaces);
press('#goalBtn', openGoals);
press('#bag', openShelf);
press('#closePlaces', closePanels); press('#closeGoals', closePanels); press('#closeShelf', closePanels);
$('#shelf').addEventListener('click', (ev) => { if (ev.target === ev.currentTarget) closePanels(); });
$('#fresh').onclick = () => { $('#sure').hidden = false; $('#sure').scrollIntoView({ block: 'nearest' }); };
$('#no').onclick = () => { $('#sure').hidden = true; };
$('#yes').onclick = () => { closePanels(); startOver(); };
$('#before').onclick = () => { closePanels(); bringBack(); };
press('#remove', () => { pickTool(removing ? tool : 0); stopDig(); if (removing) toast(inside ? 'Tap to dig. Hold to keep digging.' : 'Tap a block to dig it up.'); });
$('#undo').onclick = () => { audio.unlock(); undo(); };
press('#walk', () => setWalking(!walking));
press('#eyes', () => { ownEyes = !ownEyes; stopDig(); lens(); fitSide(); toast(ownEyes ? 'Through your eyes' : 'There you are!', 1200); });
press('#turn', () => { view.yaw += Math.PI / 4; });
press('#closer', () => { view.dist = clamp(view.dist * 0.78, walking ? 6 : 12, walking ? 18 : farthest()); });
press('#farther', () => { view.dist = clamp(view.dist / 0.78, walking ? 6 : 12, walking ? 18 : farthest()); });
press('#sky', () => {
  // Day, then sunset, then night, then day again.
  time = time < 0.42 ? 0.5 : time < 0.58 ? 0.72 : 0.15;
  lightSky();
  if (time === 0.15) morning(); else toast(time === 0.5 ? 'Sunset' : 'Night time', 1200);
  dirtySave = true; saveNow();
});
const speaker = () => { $('#mute').textContent = audio.muted() ? '🔇' : '🔊'; };
$('#mute').onclick = () => { audio.unlock(); audio.setMuted(!audio.muted()); speaker(); };
speaker();

// ---------- size ----------
function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(ratio());
  renderer.setSize(innerWidth, innerHeight, false);
  showBar();
  const barTop = $('#blocks').getBoundingClientRect().top, wide = innerWidth > innerHeight;
  // Held sideways, thumbs rest in the bottom corners beside the blocks; upright, just above them.
  const rest = wide ? 14 : innerHeight - barTop + 18;
  pad.style.bottom = `${rest}px`;
  $('#jump').style.bottom = `${rest + (wide ? 4 : 8)}px`;
  const low = innerHeight <= 500;
  $('#remove').style.bottom = walking && !low ? `${rest + 126}px` : `${rest + 6}px`;
  $('#remove').style.right = low && !walking ? '14px' : '';
  // Keep the island in the clear space above the block buttons.
  const up = walking ? 0 : 40;
  camera.setViewOffset(innerWidth, innerHeight, 0, up, innerWidth, innerHeight);
  // The aim dot sits at the true middle of the picture.
  aimAt = [innerWidth / 2, innerHeight / 2 - up];
  $('#aim').style.top = $('#hint').style.top = `${aimAt[1]}px`;
  handDown = (barTop - 10 - aimAt[1]) / (innerHeight / 2);
  if (inside) camera.fov = camera.aspect < 1 ? 75 : 65;
  camera.updateProjectionMatrix();
  fitSide();
}
addEventListener('resize', () => { resize(); if (!walking) view.dist = fitDistance(); });

// ---------- loop ----------
let last = 0, clock = 0, pace = 16, steady = 0, frames = 0, asleep = false, triedAgain = false;
const covered = () => document.hidden || document.documentElement.hasAttribute('data-paused') || !!document.getElementById('parent-cover')?.isConnected;
function sleep() {
  if (!asleep) { asleep = true; saveNow(); saveCare(); stopDig(); stick.x = stick.y = 0; knob(); jumpHeld = null; pointers.clear(); gesture = null; clearTimeout(holdTimer); keys.clear(); }
  audio.pause();
  last = 0;
}
// Draw fewer pixels, then fewer extras, if the tablet can't keep up about 45 pictures a second.
function keepPace(ms) {
  if (ms > 100) return; // one hiccup, such as opening an island, is not being slow
  pace += (ms - pace) * 0.04;
  steady = pace > 22.5 ? Math.max(1, steady + 1) : pace < 17.5 ? Math.min(-1, steady - 1) : 0;
  if (steady > 50 && quality > 0.6) quality = quality === 1 ? 0.76 : 0.58;
  // Half a minute of easy going: try the sharper picture again, but only the once.
  else if (steady < -1800 && quality < 1 && !triedAgain) { quality = quality < 0.6 ? 0.76 : 1; triedAgain = true; } else return;
  steady = 0; pace = 18;
  motes.visible = flutter.visible = quality > 0.6;
  resize();
}
function tick(now) {
  requestAnimationFrame(tick);
  // The grown-ups' time limit covers the page, or the Back question is up: everything waits, quietly.
  if (covered()) return sleep();
  if (asleep) { asleep = false; audio.resume(); }
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  if (last) keepPace(now - last);
  last = now;
  step(dt);
  dome.position.copy(camera.position);
  moveMotes(performance.now() / 1000);
  renderer.render(scene, camera);
}
function step(dt) {
  clock += dt;
  shared.time.value = clock;
  const next = (time + dt / CYCLE) % 1, dawn = next < time;
  time = next;
  lightSky();
  if (dawn && !dreaming) morning();
  if (dirty.size) redrawSome();
  if (walking) walk(dt);
  placeCamera(dt);
  digMore(dt);
  if (big() && frames++ % 8 === 0) hideFar();
  moveHerd(dt, cells, walking ? body.pos : null, nightNow);
  moveBlobs();
  for (const a of herd.list) a.mesh.position.y += a.lift;
  showBubbles(dt);
  moveBits(dt);
  if (popT > 0) { popT = Math.max(0, popT - dt * 5); pop.visible = popT > 0; pop.material.opacity = popT * 0.55; pop.scale.setScalar(1.28 - popT * 0.26); }
  if (flutter.visible) moveFlutter(clock);
  clouds.rotation.y = clock * 0.008;
}
// Animals are lifted only for drawing; put their feet back before the next step.
const draw = renderer.render.bind(renderer);
renderer.render = (s, c) => { draw(s, c); for (const a of herd.list) { a.mesh.position.y -= a.lift; a.lift = 0; } };

document.addEventListener('visibilitychange', () => { if (document.hidden) sleep(); });
addEventListener('pagehide', () => { saveNow(); audio.shutdown(); });

if (!care.bar.length) care.bar = [...new Set([tool, ...G.FIRST_BAR])];
openScene(meta.scene || 'meadow');
showBar();
showGoal();
showBerries();
resize();
comeIn();
if (!metaSlot.data) openPlaces();
placeCamera(1);
renderer.compile(scene, camera);
renderer.render(scene, camera);
requestAnimationFrame(tick);
$('#loading').classList.add('gone');
setTimeout(() => $('#loading').remove(), 400);
window.blocksReady = performance.now();

// Read-only peek for automated screen checks.
window.blocks = {
  state: () => ({
    scene: scene_, key: slot.key, walking, inside, yaw: view.yaw, pitch: view.pitch, cam: camera.position.toArray(), size: [W, H, D],
    aim: inside ? aimed() : null, hint: hinted, holding: hand.visible ? held : 0, tool, removing, night: nightNow, time, draws: renderer.info.render.calls, tris: renderer.info.render.triangles,
    blocks: cells.reduce((n, b) => n + (b ? 1 : 0), 0), goals: meta.goals.slice(), hero: [body.pos.x, body.pos.y, body.pos.z], ground: body.ground, quality, pace, clock, waiting: dirty.size, unsaved: dirtySave, berries: care.berries, found: care.found,
    animals: herd.list.map((a) => { const v = a.mesh.position.clone(); v.y += 0.45; v.project(camera); return { kind: a.kind, hearts: a.hearts, young: a.young, asleep: a.asleep, x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, front: v.z < 1, at: a.mesh.position.toArray() }; }),
  }),
  at: (x, y, z) => G.get(cells, x, y, z),
  // Where on the screen the top of a column is.
  screen: (x, z) => { const v = new THREE.Vector3(x + 0.5, G.topSolid(cells, x, z) + 1, z + 0.5).project(camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; },
};
