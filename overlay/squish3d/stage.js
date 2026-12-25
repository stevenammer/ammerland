// The canvas behind the buttons: capped sharpness, slows its own resolution if the tablet struggles,
// and stops completely when hidden or when the grown-up cover is up.
import { THREE } from './soft.js';

export function covered() {
  return document.hidden || !!document.getElementById('parent-cover')?.isConnected || document.documentElement.hasAttribute('data-paused');
}

export function makeStage(canvas, { onFrame, onPause, onResume, onResize }) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    window.noGL?.();
    throw e;
  }
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  let quality = 1, width = 0, height = 0, last = 0, paused = false, slow = 0, frames = 0, spent = 0;
  const api = { renderer, scene, camera, fps: 0 };
  function size() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    const cap = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(1500000 / (w * h)));
    renderer.setPixelRatio(Math.max(0.6, cap * quality));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    width = w; height = h;
    if (onResize) onResize(w, h);
  }
  function loop(now) {
    api.raf = requestAnimationFrame(loop);
    if (covered()) {
      if (!paused) { paused = true; if (onPause) onPause(); }
      last = 0;
      return;
    }
    if (paused) { paused = false; if (onResume) onResume(); }
    if (canvas.clientWidth !== width || canvas.clientHeight !== height) size();
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
    last = now;
    spent += dt; frames++;
    if (frames >= 45) {
      api.fps = frames / spent;
      slow = api.fps < 46 ? slow + 1 : 0;
      if (slow >= 2 && quality > 0.6) { quality -= 0.15; slow = 0; size(); }
      frames = 0; spent = 0;
    }
    onFrame(dt, now / 1000);
    renderer.render(scene, camera);
  }
  api.raf = requestAnimationFrame(loop);
  document.addEventListener('visibilitychange', () => { if (document.hidden && onPause) { paused = true; onPause(); } });
  new MutationObserver(() => { if (covered() && !paused) { paused = true; if (onPause) onPause(); } })
    .observe(document.documentElement, { childList: true, attributes: true, attributeFilter: ['data-paused'] });
  addEventListener('pagehide', () => { cancelAnimationFrame(api.raf); if (onPause) onPause(); });
  addEventListener('pageshow', (e) => { if (e.persisted) api.raf = requestAnimationFrame(loop); });
  api.size = size;
  return api;
}
