// What a seeker really sees. The room is drawn twice, very small, from the seeker's own eyes: with the hider and without.
// Whatever differs between the two little pictures is what gives the hider away.
import * as THREE from './vendor/three.module.js';
import { compare, SIDE } from './hunt.js';

const ROOM = 1, HIDER = 2;
export const TAG = 0.5; // the hider's paint leaves this in the picture's fourth channel

export function makeSight(renderer, scene) {
  const target = new THREE.WebGLRenderTarget(SIDE, SIDE, { colorSpace: THREE.SRGBColorSpace, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
  // Same colours and same shaders as the screen, so nothing has to be compiled again mid-game.
  target.isXRRenderTarget = true;
  const camera = new THREE.PerspectiveCamera(20, 1, 0.2, 14), gl = renderer.getContext(), size = SIDE * SIDE * 4;
  const buffers = [gl.createBuffer(), gl.createBuffer()], shots = [new Uint8Array(size), new Uint8Array(size)];
  for (const b of buffers) { gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.bufferData(gl.PIXEL_PACK_BUFFER, size, gl.STREAM_READ); }
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  const mark = (d, on) => { const set = (o) => (on ? o.layers.enable(HIDER) : o.layers.disable(HIDER)); d.root.traverse(set); if (d.shadow) set(d.shadow); d.paint.u.tag.value = on ? TAG : 1; };
  let job = null;
  const cost = { looks: 0, draw: 0, read: 0, worst: 0 };
  function draw(eye, d) {
    const far = eye.distanceTo(d.root.position), spread = Math.min(1.2, Math.asin(Math.min(0.93, 0.95 / Math.max(1.02, far))));
    camera.position.copy(eye);
    camera.fov = spread * 2 * 180 / Math.PI;
    camera.near = 0.12;
    camera.updateProjectionMatrix();
    camera.lookAt(d.root.position);
    camera.updateMatrixWorld();
    const was = { target: renderer.getRenderTarget(), auto: renderer.shadowMap.autoUpdate, need: renderer.shadowMap.needsUpdate, seen: d.root.visible, shade: d.shadow?.visible };
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = false;
    d.root.visible = true;
    if (d.shadow) d.shadow.visible = true;
    mark(d, true);
    renderer.setRenderTarget(target);
    for (const [i, layers] of [[0, [ROOM, HIDER]], [1, [ROOM]]]) {
      camera.layers.disableAll();
      layers.forEach((l) => camera.layers.enable(l));
      renderer.clear();
      renderer.render(scene, camera);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffers[i]);
      gl.readPixels(0, 0, SIDE, SIDE, gl.RGBA, gl.UNSIGNED_BYTE, 0);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    }
    mark(d, false);
    d.root.visible = was.seen;
    if (d.shadow) d.shadow.visible = was.shade;
    renderer.setRenderTarget(was.target);
    renderer.shadowMap.autoUpdate = was.auto;
    renderer.shadowMap.needsUpdate = was.need;
    return { far, spread };
  }
  function collect() {
    buffers.forEach((b, i) => { gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, shots[i]); });
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  }
  const timed = (kind, t) => { const ms = performance.now() - t; cost[kind] += ms; cost.worst = Math.max(cost.worst, ms); };
  return {
    cost, camera,
    // Everything that belongs to the room, and every lamp, is in the seeker's picture.
    room(group) { group.traverse((o) => o.layers.enable(ROOM)); scene.children.forEach((o) => { if (o.isLight) o.layers.enableAll(); }); },
    get busy() { return !!job; },
    // One look. The answer comes a frame or two later, so the game never waits for the graphics chip.
    look(eye, d, done) {
      if (job) return false;
      const t = performance.now(), view = draw(eye, d);
      job = { fence: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), view, done, age: 0 };
      gl.flush();
      cost.looks++;
      timed('draw', t);
      return true;
    },
    pump(now = false) {
      if (!job) return;
      const state = now ? 0 : gl.clientWaitSync(job.fence, 0, 0);
      if (!now && state === gl.TIMEOUT_EXPIRED && ++job.age < 30) return;
      const t = performance.now(), { view, done, fence } = job;
      gl.deleteSync(fence);
      job = null;
      collect();
      const seen = compare(shots[0], shots[1], view.spread);
      timed('read', t);
      done({ ...seen, far: view.far });
    },
    drop() { if (job) { gl.deleteSync(job.fence); job = null; } },
    shots,
  };
}
