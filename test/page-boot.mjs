// Opens a built page in jsdom with its own scripts, reading files from www/ and nothing else.
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { JSDOM } from 'jsdom';

// A page's own timers must not keep the test run alive.
function quietTimers(w) {
  const live = new Map();
  let n = 0;
  const start = (make, again) => (f, ms, ...rest) => { const id = ++n, t = make(() => { if (!again) live.delete(id); f(...rest); }, ms); t.unref(); live.set(id, t); return id; };
  const stop = (id) => { clearTimeout(live.get(id)); live.delete(id); };
  w.setTimeout = start(setTimeout); w.setInterval = start(setInterval, true);
  w.clearTimeout = w.clearInterval = w.cancelAnimationFrame = stop;
  w.requestAnimationFrame = (f) => w.setTimeout(() => f(w.performance.now()), 16);
}

export async function page(file, { store = {}, query = '', before } = {}) {
  const at = (src) => join('www', src.startsWith('/') ? src : join(dirname(file), src));
  const html = readFileSync(join('www', file), 'utf8').replace(/<script([^>]*) src="([^"]+)"([^>]*)><\/script>/g, (all, a, src, b) => (/module/.test(a + b) || !existsSync(at(src)) ? '' : `<script>${readFileSync(at(src), 'utf8').replace(/<\/script/g, '<\\/script')}</script>`));
  const errors = [];
  const dom = new JSDOM(html, {
    url: `https://localhost/${file}${query}`, runScripts: 'dangerously',
    beforeParse(w) {
      quietTimers(w);
      w.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: () => () => {}, set: () => true });
      w.matchMedia = () => ({ matches: true, addEventListener() {} });
      w.scrollTo = () => {}; w.HTMLElement.prototype.scrollIntoView = () => {};
      w.confirm = () => { throw new Error('a system box was shown'); };
      w.fetch = async (url) => { const f = at(String(url)); return existsSync(f) ? { ok: true, json: async () => JSON.parse(readFileSync(f, 'utf8')) } : { ok: false, json: async () => ({}) }; };
      w.addEventListener('error', (e) => errors.push(e.message));
      for (const [k, v] of Object.entries({ 'parent.pin': 'a'.repeat(64), 'parent.settings': '{}', ...store })) w.localStorage.setItem(k, v);
      if (before) before(w);
    },
  });
  await new Promise((r) => setTimeout(r, 120));
  const w = dom.window, $ = (s) => w.document.querySelector(s), all = (s) => [...w.document.querySelectorAll(s)];
  return { w, $, all, errors, tick: () => new Promise((r) => setTimeout(r, 20)), press: (text, from) => all((from || '') + ' button').find((b) => b.textContent.trim() === text).click() };
}
