import * as THREE from './vendor/three.module.js';
if (navigator.maxTouchPoints > 0) document.documentElement.classList.add('touch-input');
import { ARENA, PAINTS, COVER, OBSTACLES, canSeekerSee, lineOfSight, moveWithinArena, nearestCover, paintMatch, findPath, isSafeHome } from './game-core.js';

const el = id => document.getElementById(id);
const canvas = el('game');
const state = {
  paint: 'fern', playing: false, paused: false, time: 75, captured: false,
  player: { x: 0, z: 6 }, seeker: { x: 0, z: -2.4 }, seekHeading: Math.PI,
  seekMode: 'patrol', targetIndex: 0, seekTarget: null, seekPath: [], seenTime: 0,
  hide: false, peek: false, input: { x: 0, z: 0 }, keys: new Set(), lastFrame: 0,
};
const patrol = [{ x: 0, z: -2.4 }, { x: 5, z: -2.4 }, { x: 5, z: 2.5 }, { x: 0, z: 2.7 }, { x: -5, z: 2.6 }, { x: -5, z: -2.35 }, { x: 0, z: -2.4 }];
const colors = Object.fromEntries(PAINTS.map(p => [p.id, new THREE.Color(p.color)]));
let scene, camera, renderer, fallbackCtx = null, fallbackScale = 1, gameReady = false, playerGroup, seekerGroup, seekerCone, ground, clock, soundOn = false, audioContext;
let gameObjects = [];

function makeRenderer() {
  let gl = null;
  try { gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power', stencil: false, depth: true }) || canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power', stencil: false, depth: true }); } catch { gl = null; }
  if (gl) {
    try {
      renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: false, alpha: false, powerPreference: 'low-power', stencil: false, depth: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
      renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
      renderer.shadowMap.enabled = false;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.setClearColor(0xc7e9c7, 1);
      gameReady = true; return true;
    } catch (error) { console.info('3D graphics could not start:', error?.message || error); }
  }
  try {
    fallbackCtx = canvas.getContext('2d');
    if (fallbackCtx) {
      gameReady = true; el('modeBadge').hidden = false;
      console.info('Using the playable 2D garden because WebGL is unavailable.'); return false;
    }
  } catch (error) { console.info('2D canvas could not start:', error?.message || error); }
  const notice = el('noWebgl'); if (notice) notice.hidden = false;
  return false;
}
function material(color, roughness = 1) { return new THREE.MeshLambertMaterial({ color, flatShading: true, roughness }); }
function box(parent, x, y, z, sx, sy, sz, color, opts = {}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material(color));
  mesh.position.set(x, y, z); if (opts.rotation) mesh.rotation.y = opts.rotation;
  mesh.castShadow = false; mesh.receiveShadow = false; parent.add(mesh); return mesh;
}
function round(parent, x, y, z, radius, height, color, sides = 7) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius * .86, radius, height, sides, 1), material(color));
  mesh.position.set(x, y, z); parent.add(mesh); return mesh;
}
function sphere(parent, x, y, z, radius, color, detail = 0) {
  const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(radius, detail), material(color));
  mesh.position.set(x, y, z); parent.add(mesh); return mesh;
}
function createGarden() {
  scene = new THREE.Scene(); scene.background = new THREE.Color(0xc7e9c7); scene.fog = new THREE.Fog(0xc7e9c7, 23, 42);
  camera = new THREE.OrthographicCamera(-10, 10, 7.5, -7.5, .1, 70);
  camera.position.set(9, 13, 11); camera.lookAt(0, 0, 0);
  scene.add(new THREE.HemisphereLight(0xf6fff2, 0x719866, .95));
  const sunlight = new THREE.DirectionalLight(0xffe7ae, .72); sunlight.position.set(-6, 15, 8); scene.add(sunlight);
  ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), material(0x93c983)); ground.rotation.x = -Math.PI / 2; ground.position.y = -.06; scene.add(ground);
  const groundTile = new THREE.BoxGeometry(2, .03, 2);
  for (let gx = -10; gx < 10; gx += 2) for (let gz = -8; gz < 8; gz += 2) {
    const tile = new THREE.Mesh(groundTile, material(((gx + gz) / 2) % 2 === 0 ? 0x9ed28b : 0x91c67f));
    tile.position.set(gx + 1, -.035, gz + 1); scene.add(tile);
  }
  box(scene, 0, .015, 0, 2.7, .05, 18, 0xd5c796);
  box(scene, 0, .02, -2.5, 18, .05, 1.35, 0xd5c796);
  for (let i = -3; i <= 3; i++) {
    box(scene, i * 2.25, .035, 2.4 + (i % 2) * .4, 1.1, .08, .72, i % 2 ? 0xe4d5ae : 0xd3c393, { rotation: -.08 });
  }
  gardenBed(-6, -4, 0x4d8e57, 0xee9bb1, 'fern');
  gardenBed(6.5, -5, 0x8c6d7a, 0xad70a0, 'berry');
  roseArch(); gardenBed(6.5, 4, 0x78934f, 0xf0be51, 'sun');
  mossyLog(0, -6);
  for (const [x, z] of [[-2, -5.5], [3.6, -4.5], [-3.8, 5.4], [3.5, 5.5]]) tree(x, z);
  fence(-2.8, 0, .75, 3.5); fence(3, 0, .8, 3.2); fence(0, 3.6, 3.4, .65);
  for (let n = 0; n < 44; n++) {
    const x = -9 + ((n * 37) % 180) / 10, z = -7.5 + ((n * 53) % 150) / 10;
    if (Math.abs(x) < 1.1 && Math.abs(z) < 2.5) continue;
    const hue = [0xffd66f, 0xffa7bd, 0xffffff, 0xb79be8][n % 4];
    round(scene, x, .12, z, .07, .14, hue, 5);
  }
  box(scene, 0, .035, 6.1, 2.3, .07, 1.25, 0xffe7a7);
  round(scene, 0, .15, 6.1, .36, .2, 0x74b989, 6);
  textlessSign(-.55, 6.85, 'HOME', 0x54866c);
  createAvatar(); createSeeker();
  const border = material(0x709c6d);
  for (const [x, z, sx, sz] of [[0, -8.15, 20, .3], [0, 8.15, 20, .3], [-10.15, 0, .3, 16], [10.15, 0, .3, 16]]) {
    const fenceMesh = new THREE.Mesh(new THREE.BoxGeometry(sx, .45, sz), border); fenceMesh.position.set(x, .22, z); scene.add(fenceMesh);
  }
}
function gardenBed(x, z, leaf, bloom, kind) {
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.72, 1.65, .14, 8), material(0x7c7650)); pad.position.set(x, .02, z); scene.add(pad);
  const count = kind === 'sun' ? 7 : 8;
  for (let i = 0; i < count; i++) {
    const angle = i / count * Math.PI * 2;
    const px = x + Math.cos(angle) * .72, pz = z + Math.sin(angle) * .62;
    round(scene, px, .59, pz, .48, 1.12, leaf, 6);
    sphere(scene, px, 1.2 + (i % 2) * .12, pz, .12, bloom, 0);
  }
  for (let i = 0; i < 5; i++) {
    const px = x - .5 + (i % 3) * .45, pz = z - .35 + Math.floor(i / 3) * .5;
    box(scene, px, .63, pz, .11, .78, .11, 0x61965c);
    sphere(scene, px, 1.08, pz, .22, bloom, 0);
    sphere(scene, px, 1.21, pz, .09, 0xffefb1, 0);
  }
}
function tree(x, z) {
  box(scene, x, 1.2, z, .72, 2.4, .72, 0x8b6443);
  box(scene, x - .45, 2.6, z, 1.25, .8, 1.1, 0x5d9d62);
  box(scene, x + .38, 3.05, z + .15, 1.05, .8, 1.1, 0x6eaa68);
  box(scene, x, 3.46, z - .22, .95, .65, .95, 0x87bb72);
  sphere(scene, x + .36, 3.56, z + .18, .12, 0xffde82, 0);
}
function fence(x, z, sx, sz) {
  box(scene, x, .5, z, sx, .95, sz, 0x9f795a);
  if (sx > sz) { box(scene, x, 1, z, sx, .16, sz + .08, 0xc19164); for (let t = -1; t <= 1; t++) box(scene, x + t * .9, .52, z, .16, .8, sz + .1, 0xb68a62); }
  else { box(scene, x, 1, z, sx + .08, .16, sz, 0xc19164); for (let t = -1; t <= 1; t++) box(scene, x, .52, z + t * .9, sx + .1, .8, .16, 0xb68a62); }
}
function roseArch() {
  box(scene, -6.7, 1.1, 3.8, .24, 2.2, .22, 0x956e64); box(scene, -5.7, 1.1, 3.8, .24, 2.2, .22, 0x956e64); box(scene, -6.2, 2.18, 3.8, 1.25, .22, .22, 0x956e64);
  for (let i = 0; i < 8; i++) { const x = -6.75 + (i % 4) * .34, y = .6 + Math.floor(i / 4) * 1.4; sphere(scene, x, y, 3.67, .22, i % 3 ? 0xed92b0 : 0xfaafc5, 0); }
  gardenBed(-6.7, 4.3, 0x638f5b, 0xee94b4, 'rose');
}
function mossyLog(x, z) {
  const log = new THREE.Mesh(new THREE.BoxGeometry(2.4, .78, .7), material(0x8e704f)); log.position.set(x, .42, z); log.rotation.y = -.14; scene.add(log);
  for (let i = -2; i <= 2; i++) sphere(scene, x + i * .37, .86 + (i % 2) * .08, z + .05, .32, 0x6e9e61, 0);
}
function textlessSign(x, z, label, color) {
  box(scene, x, .48, z, .13, .9, .13, 0x92714f);
  const board = box(scene, x, 1.05, z, 1.05, .35, .12, color); board.rotation.y = -.12;
  const sign = document.createElement('canvas'); sign.width = 256; sign.height = 96;
  const ink = sign.getContext('2d'); ink.fillStyle = '#fff4d5'; ink.fillRect(7, 7, 242, 82);
  ink.fillStyle = '#476f5c'; ink.font = '900 47px system-ui'; ink.textAlign = 'center'; ink.textBaseline = 'middle'; ink.fillText(label, 128, 49);
  const map = new THREE.CanvasTexture(sign); map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
  sprite.position.set(x, 1.07, z - .08); sprite.scale.set(1.02, .38, 1); scene.add(sprite);
}
function createAvatar() {
  playerGroup = new THREE.Group(); scene.add(playerGroup);
  box(playerGroup, 0, .55, 0, .72, .65, .44, 0x4e9b69);
  const belly = box(playerGroup, 0, .48, -.229, .42, .39, .035, 0xb5d99b);
  const head = box(playerGroup, 0, 1.08, 0, .62, .56, .56, 0x4e9b69);
  for (const side of [-1, 1]) {
    sphere(playerGroup, side * .16, 1.12, -.3, .075, 0xffffff);
    sphere(playerGroup, side * .16, 1.12, -.36, .038, 0x294f50);
    box(playerGroup, side * .48, .42, 0, .16, .18, .18, 0x456454);
    box(playerGroup, side * .2, .12, 0, .19, .24, .3, 0x5b5847);
  }
  sphere(playerGroup, 0, .94, -.31, .05, 0xf5b269);
  playerGroup.userData.paintParts = [playerGroup.children[0], playerGroup.children[2]];
}
function createSeeker() {
  seekerGroup = new THREE.Group(); scene.add(seekerGroup);
  box(seekerGroup, 0, .52, 0, .8, .72, .7, 0x647f8b);
  box(seekerGroup, 0, 1.1, -.02, .65, .47, .62, 0x8da3a4);
  box(seekerGroup, 0, 1.16, -.345, .46, .18, .03, 0xffecad);
  for (const s of [-1, 1]) sphere(seekerGroup, s * .13, 1.17, -.38, .052, 0x334d5a);
  box(seekerGroup, -.23, .08, 0, .22, .16, .52, 0x344c56); box(seekerGroup, .23, .08, 0, .22, .16, .52, 0x344c56);
  const antenna = new THREE.Group(); seekerGroup.add(antenna);
  box(antenna, 0, 1.5, 0, .08, .38, .08, 0x62787e); sphere(antenna, 0, 1.72, 0, .14, 0xf6c758);
  const vertices = [0, .035, 0];
  const halfFov = Math.PI * .30, sightRange = 6.7, segments = 28;
  for (let i = 0; i <= segments; i++) { const a = -halfFov + 2 * halfFov * i / segments; vertices.push(Math.sin(a) * sightRange, .035, -Math.cos(a) * sightRange); }
  const indices = []; for (let i = 1; i <= segments; i++) indices.push(0, i, i + 1);
  const vision = new THREE.BufferGeometry(); vision.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3)); vision.setIndex(indices); vision.computeVertexNormals();
  const wedge = new THREE.Mesh(vision, new THREE.MeshBasicMaterial({ color: 0xf8d879, transparent: true, opacity: .19, depthWrite: false, side: THREE.DoubleSide }));
  seekerGroup.add(wedge); seekerCone = wedge; seekerGroup.rotation.y = state.seekHeading + Math.PI;
}
function setPaint(id) {
  state.paint = id; const paint = PAINTS.find(p => p.id === id); const color = colors[id];
  for (const part of playerGroup?.userData.paintParts || []) part.material.color.copy(color);
  if (renderer && scene && camera) renderer.render(scene, camera); else if (fallbackCtx) drawFallback();
  document.querySelectorAll('.paint-choice').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.paint === id)));
  el('paintTip').textContent = paint.zone === 'flower' ? `${paint.name} shines near the rose arch and berry bush.` : `${paint.name} blends best near leafy patches.`;
}
function makePalette() {
  const palette = el('palette'); palette.replaceChildren();
  for (const paint of PAINTS) {
    const button = document.createElement('button'); button.type = 'button'; button.className = 'paint-choice'; button.dataset.paint = paint.id;
    button.setAttribute('aria-pressed', String(paint.id === state.paint));
    button.innerHTML = `<span class="paint-swatch" style="--paint:${paint.color}"></span><span>${paint.name}</span>`;
    button.addEventListener('click', () => { setPaint(paint.id); beep(420, .055); }); palette.append(button);
  }
}
function resize() {
  if (!renderer && !fallbackCtx) return;
  const width = Math.max(1, canvas.clientWidth), height = Math.max(1, canvas.clientHeight), aspect = width / height;
  if (fallbackCtx) { fallbackScale = Math.min(width / 21.3, height / 17.3); const dpr = Math.min(window.devicePixelRatio || 1, 1.35); canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr); fallbackCtx.setTransform(dpr, 0, 0, dpr, 0, 0); return; }
  const visibleHeight = aspect < 1.05 ? 18.7 : 15.8;
  camera.left = -visibleHeight * aspect / 2; camera.right = visibleHeight * aspect / 2;
  camera.top = visibleHeight / 2; camera.bottom = -visibleHeight / 2; camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
}
function updateCamera() {
  const zoom = state.peek ? .78 : 1;
  const target = new THREE.Vector3(state.player.x * .36, .3, state.player.z * .36 - .1);
  camera.position.set(target.x + 9.7 * zoom, 13.3 * zoom, target.z + 10.7 * zoom); camera.lookAt(target);
}
function startRound() {
  state.player = { x: 0, z: 6 }; state.seeker = { x: 0, z: -2.4 }; state.seekHeading = Math.PI;
  state.targetIndex = 0; state.seekMode = 'patrol'; state.seekTarget = null; state.seekPath = []; state.seenTime = 0;
  state.time = 75; state.captured = false; state.hide = false; state.peek = false; state.playing = true; state.paused = false; state.input = { x: 0, z: 0 };
  el('setup').hidden = true; el('result').hidden = true; el('pauseOverlay').hidden = true; el('hud').hidden = false;
  el('keyboardHelp').hidden = matchMedia('(pointer: coarse)').matches;
  el('touchControls').hidden = !matchMedia('(pointer: coarse)').matches;
  el('status').textContent = 'The bot is on patrol'; el('hint').textContent = 'The green HOME circle is a safe spot. Find cover that matches your paint!';
  state.keys.clear(); syncHud(); beep(550, .08); requestAnimationFrame(frame);
}
function endRound(found, skipped = false) {
  if (!state.playing) return;
  state.playing = false; state.paused = false; state.captured = found;
  el('hud').hidden = true; el('pauseOverlay').hidden = true; el('result').hidden = false;
  el('resultIcon').textContent = skipped ? '🌱' : found ? '🌼' : '🏆';
  el('resultTitle').textContent = skipped ? 'Round skipped' : found ? 'Found! Great hiding!' : 'You hid the whole time!';
  el('resultCopy').textContent = skipped ? 'You can start a fresh round whenever you feel ready.' : found ? 'The little bot spotted your colors. That was a lovely hiding round. Want another try?' : 'The seeker checked the garden, but you stayed cleverly tucked away. You win this round!';
  beep(found ? 300 : 740, .12); beep(found ? 250 : 920, .12, .12);
}
function pauseGame() { if (!state.playing) return; state.paused = true; el('pauseOverlay').hidden = false; state.keys.clear(); state.input = { x: 0, z: 0 }; }
function resumeGame() { if (!state.playing) return; state.paused = false; el('pauseOverlay').hidden = true; state.lastFrame = 0; requestAnimationFrame(frame); }
function setHide(on) {
  state.hide = on; if (el('hideButton')) el('hideButton').setAttribute('aria-pressed', String(on)); if (on) { state.input = { x: 0, z: 0 }; el('hint').textContent = 'Shhh… staying still helps you blend in.'; }
  else if (state.playing) el('hint').textContent = 'Find a cozy place that matches your paint.';
}
function syncHud() {
  el('timer').textContent = `${Math.floor(state.time / 60)}:${String(Math.ceil(state.time % 60)).padStart(2, '0')}`;
  const cover = nearestCover(state.player.x, state.player.z);
  const match = paintMatch(state.paint, cover);
  const inside = cover.inside;
  const value = inside ? Math.round(54 + match * 44) : Math.max(8, Math.round(34 - cover.distance * 3));
  el('meter').style.width = `${value}%`;
  el('stealthText').textContent = inside ? (match > .88 ? `Great match by the ${cover.name.toLowerCase()}!` : `Cover by the ${cover.name.toLowerCase()}, but paint stands out.`) : `Closest: ${cover.name.toLowerCase()}`;
}
function moveSeeker(dt) {
  const bot = state.seeker;
  const hider = state.player;
  const safe = isSafeHome(hider.x, hider.z);
  const sees = canSeekerSee(bot, hider, state.seekHeading, state.paint, OBSTACLES, { hidden: state.hide });
  if (sees) {
    state.seekMode = 'search'; state.seekTarget = { ...hider }; state.seekPath = []; state.seenTime += dt;
  } else {
    state.seenTime = Math.max(0, state.seenTime - dt * .6);
    if (state.seekMode === 'search' && state.seekTarget && !state.seekPath.length) state.seekPath = findPath(bot, state.seekTarget);
  }
  if (state.seenTime >= 1.1) { endRound(true); return; }
  if (state.seekMode === 'search' && !state.seekTarget) state.seekMode = 'patrol';
  let target;
  if (state.seekMode === 'search') {
    if (state.seekPath.length && Math.hypot(state.seekPath[0].x - bot.x, state.seekPath[0].z - bot.z) < .25) state.seekPath.shift();
    target = state.seekPath[0] || state.seekTarget;
    if (Math.hypot(target.x - bot.x, target.z - bot.z) < .65) {
      state.seekMode = 'patrol'; state.seekTarget = null; state.seekPath = []; state.targetIndex = (state.targetIndex + 1) % patrol.length;
      el('status').textContent = 'Bot is checking a clue';
    }
  }
  if (state.seekMode === 'patrol') {
    target = patrol[state.targetIndex];
    if (Math.hypot(target.x - bot.x, target.z - bot.z) < .45) state.targetIndex = (state.targetIndex + 1) % patrol.length;
    target = patrol[state.targetIndex];
  }
  const dx = target.x - bot.x, dz = target.z - bot.z, dist = Math.hypot(dx, dz);
  if (dist > .02) {
    const speed = state.seekMode === 'search' ? 1.65 : 1.18;
    const step = Math.min(dist, speed * dt);
    const next = moveWithinArena(bot, dx / dist * step, dz / dist * step, 1);
    bot.x = next.x; bot.z = next.z; state.seekHeading = Math.atan2(dx, dz);
    if (seekerGroup) seekerGroup.rotation.y = state.seekHeading + Math.PI;
  }
  if (safe) el('status').textContent = 'You are safe at home';
  else if (state.seekMode === 'search') el('status').textContent = sees ? 'The bot spotted a color flicker!' : 'Bot is checking a clue';
  else el('status').textContent = sees ? 'The bot is looking this way!' : 'The bot is on patrol';
  if (seekerGroup) seekerGroup.position.set(bot.x, 0, bot.z);
}
function readInput() {
  let x = state.input.x, z = state.input.z;
  if (state.keys.has('ArrowLeft') || state.keys.has('a')) x -= 1;
  if (state.keys.has('ArrowRight') || state.keys.has('d')) x += 1;
  if (state.keys.has('ArrowUp') || state.keys.has('w')) z -= 1;
  if (state.keys.has('ArrowDown') || state.keys.has('s')) z += 1;
  const len = Math.hypot(x, z); if (len > 1) { x /= len; z /= len; }
  return { x, z };
}
function updatePlayer(dt) {
  const input = state.hide ? { x: 0, z: 0 } : readInput();
  if (Math.hypot(input.x, input.z) > .08) {
    const camAngle = Math.PI / 4;
    const dx = input.x * Math.cos(camAngle) + input.z * Math.sin(camAngle);
    const dz = -input.x * Math.sin(camAngle) + input.z * Math.cos(camAngle);
    const next = moveWithinArena(state.player, dx * dt * 3.5, dz * dt * 3.5);
    state.player.x = next.x; state.player.z = next.z; state.hide = false;
    playerGroup.rotation.y = Math.atan2(-dx, -dz);
  }
  if (playerGroup) {
    playerGroup.position.set(state.player.x, 0, state.player.z);
    const bob = Math.sin(performance.now() / 110) * .035 * (Math.hypot(input.x, input.z) > .08 ? 1 : .18);
    playerGroup.position.y = bob;
  }
}
function frame(now) {
  if (!state.playing || state.paused || !gameReady) return;
  const dt = Math.min(.05, state.lastFrame ? (now - state.lastFrame) / 1000 : 0); state.lastFrame = now;
  state.time = Math.max(0, state.time - dt);
  updatePlayer(dt); moveSeeker(dt); if (camera) updateCamera();
  const cover = nearestCover(state.player.x, state.player.z);
  if (cover.inside && state.hide) el('hint').textContent = `Perfectly still by the ${cover.name.toLowerCase()}…`;
  syncHud(); if (renderer) renderer.render(scene, camera); else drawFallback();
  if (state.time <= 0 && state.playing) endRound(false);
  if (state.playing) requestAnimationFrame(frame);
}
function drawFallback() {
  if (!fallbackCtx) return;
  const ctx = fallbackCtx, w = canvas.clientWidth, h = canvas.clientHeight, scale = fallbackScale * (state.peek ? 1.22 : 1);
  const sx = (x) => w / 2 + (x - state.player.x) * scale, sy = (z) => h / 2 + (z - state.player.z) * scale;
  const rect = (x, z, rw, rh, fill, radius = 0) => { ctx.fillStyle = fill; const px = sx(x - rw / 2), py = sy(z - rh / 2); if (radius) { ctx.beginPath(); ctx.roundRect(px, py, rw * scale, rh * scale, radius); ctx.fill(); } else ctx.fillRect(px, py, rw * scale, rh * scale); };
  ctx.clearRect(0, 0, w, h); ctx.fillStyle = '#91c67f'; ctx.fillRect(0, 0, w, h);
  for (let x = -10; x < 10; x += 2) for (let z = -8; z < 8; z += 2) { ctx.fillStyle = ((x + z) / 2) % 2 ? '#99ce86' : '#8fc47d'; ctx.fillRect(sx(x), sy(z), 2 * scale, 2 * scale); }
  rect(0, 0, 2.7, 18, '#d5c796'); rect(0, -2.5, 18, 1.35, '#d5c796');
  for (const [spot, color] of COVER.map((spot, i) => [spot, ['#63a36e','#bd83ae','#df90ae','#e9bd58','#6e9e61'][i]])) {
    ctx.fillStyle = '#877b56'; ctx.beginPath(); ctx.ellipse(sx(spot.x), sy(spot.z), (spot.radius + .22) * scale, (spot.radius + .22) * scale, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(sx(spot.x), sy(spot.z), spot.radius * scale, spot.radius * scale, 0, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; ctx.fillStyle = '#ffedaa'; ctx.beginPath(); ctx.arc(sx(spot.x + Math.cos(a) * .45), sy(spot.z + Math.sin(a) * .45), .09 * scale, 0, 7); ctx.fill(); }
  }
  ctx.fillStyle = '#ffeda3'; ctx.beginPath(); ctx.arc(sx(0), sy(6.1), 1.18 * scale, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#88bd79'; ctx.beginPath(); ctx.arc(sx(0), sy(6.1), .74 * scale, 0, Math.PI * 2); ctx.fill();
  rect(0, 6.68, 2.3, 1.0, '#ffe7a7', 5); ctx.fillStyle = '#54866c'; ctx.font = '900 11px system-ui'; ctx.textAlign = 'center'; ctx.fillText('HOME', sx(0), sy(6.68) + 4);
  const bot = state.seeker, angle = state.seekHeading, range = 5.9;
  ctx.fillStyle = '#f5cf69aa'; ctx.beginPath(); ctx.moveTo(sx(bot.x), sy(bot.z)); ctx.arc(sx(bot.x), sy(bot.z), range * scale, Math.PI / 2 - angle - .95, Math.PI / 2 - angle + .95); ctx.closePath(); ctx.fill();
  for (const o of OBSTACLES) rect(o.x, o.z, o.w, o.d, o.h > 2 ? '#956b49' : '#9c7958', 5);
  const paint = PAINTS.find(p => p.id === state.paint);
  ctx.fillStyle = '#647f8b'; ctx.beginPath(); ctx.roundRect(sx(bot.x) - .34 * scale, sy(bot.z) - .3 * scale, .68 * scale, .6 * scale, 7); ctx.fill();
  ctx.fillStyle = '#fff0b0'; ctx.beginPath(); ctx.arc(sx(bot.x), sy(bot.z) - .16 * scale, .13 * scale, 0, 7); ctx.fill();
  const p = state.player;
  ctx.fillStyle = paint?.color || '#4e9b69'; ctx.beginPath(); ctx.roundRect(sx(p.x) - .24 * scale, sy(p.z) - .25 * scale, .48 * scale, .5 * scale, 8); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(sx(p.x) - .07 * scale, sy(p.z) - .07 * scale, .035 * scale + 1.3, 0, 7); ctx.arc(sx(p.x) + .07 * scale, sy(p.z) - .07 * scale, .035 * scale + 1.3, 0, 7); ctx.fill();
}

function beep(frequency, duration, delay = 0) {
  if (!soundOn) return;
  try {
    audioContext ||= new AudioContext(); const osc = audioContext.createOscillator(), gain = audioContext.createGain();
    osc.type = 'sine'; osc.frequency.value = frequency; gain.gain.value = .045;
    osc.connect(gain); gain.connect(audioContext.destination); const at = audioContext.currentTime + delay;
    gain.gain.setValueAtTime(.045, at); gain.gain.exponentialRampToValueAtTime(.001, at + duration);
    osc.start(at); osc.stop(at + duration);
  } catch { /* Audio is an optional local setting. */ }
}
function bindControls() {
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('keydown', event => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' '].includes(event.key)) event.preventDefault();
    if (key === ' ' && state.playing) setHide(true); else state.keys.add(key);
  });
  window.addEventListener('keyup', event => { const key = event.key.length === 1 ? event.key.toLowerCase() : event.key; state.keys.delete(key); if (key === ' ') setHide(false); });
  window.addEventListener('blur', () => { state.keys.clear(); setHide(false); state.peek = false; });
  el('start').addEventListener('click', startRound); el('again').addEventListener('click', startRound);
  el('backToPaint').addEventListener('click', () => { el('result').hidden = true; el('setup').hidden = false; });
  el('pause').addEventListener('click', pauseGame); el('resume').addEventListener('click', resumeGame);
  el('skip').addEventListener('click', () => endRound(false, true));
  el('soundToggle').addEventListener('click', event => { soundOn = !soundOn; event.currentTarget.setAttribute('aria-pressed', String(soundOn)); event.currentTarget.setAttribute('aria-label', soundOn ? 'Turn sound effects off' : 'Turn sound effects on'); event.currentTarget.querySelector('span').textContent = soundOn ? 'Sound on' : 'Sound off'; event.currentTarget.firstChild.textContent = soundOn ? '🔊 ' : '🔈 '; if (soundOn) { beep(520, .07); audioContext?.resume?.(); } });
  const joystick = el('joystick'), knob = joystick.querySelector('.stick-knob'); let activePointer = null;
  const updateStick = event => {
    const box = joystick.getBoundingClientRect(), cx = box.left + 54, cy = box.top + 57;
    const dx = event.clientX - cx, dy = event.clientY - cy, limit = 32, length = Math.hypot(dx, dy), scale = length > limit ? limit / length : 1;
    const x = dx * scale, y = dy * scale; knob.style.transform = `translate(${x}px,${y}px)`;
    state.input = { x: x / limit, z: y / limit };
    if (Math.hypot(x, y) > 8) setHide(false);
  };
  joystick.addEventListener('pointerdown', event => { activePointer = event.pointerId; joystick.setPointerCapture(activePointer); updateStick(event); event.preventDefault(); });
  joystick.addEventListener('pointermove', event => { if (event.pointerId === activePointer) updateStick(event); });
  const release = event => { if (event.pointerId !== activePointer) return; activePointer = null; state.input = { x: 0, z: 0 }; knob.style.transform = ''; };
  joystick.addEventListener('pointerup', release); joystick.addEventListener('pointercancel', release); joystick.addEventListener('lostpointercapture', release);
  el('hideButton').addEventListener('pointerdown', event => { event.preventDefault(); setHide(!state.hide); });
  el('peekButton').addEventListener('pointerdown', event => { event.preventDefault(); state.peek = true; event.currentTarget.setAttribute('aria-pressed', 'true'); }); el('peekButton').addEventListener('pointerup', event => { state.peek = false; event.currentTarget.setAttribute('aria-pressed', 'false'); }); el('peekButton').addEventListener('pointercancel', event => { state.peek = false; event.currentTarget.setAttribute('aria-pressed', 'false'); });
  window.addEventListener('keydown', event => { if (event.key.toLowerCase() === 'q') state.peek = true; }); window.addEventListener('keyup', event => { if (event.key.toLowerCase() === 'q') state.peek = false; });
}

makePalette(); bindControls();
const has3d = makeRenderer(); if (has3d) { createGarden(); setPaint(state.paint); resize(); updateCamera(); renderer.render(scene, camera); } else if (fallbackCtx) { resize(); drawFallback(); }
