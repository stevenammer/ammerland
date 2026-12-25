// Runs the real parent scripts in a fake browser with a clock the test controls.
import { readFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';
import { JSDOM } from 'jsdom';

const src = (p) => readFileSync(new URL('../overlay/' + p, import.meta.url), 'utf8');

export function boot({ page = '/reading/index.html', html = '<body></body>', store = {}, start = new Date(2026, 11, 22, 12).getTime(), visible = true, session = {}, device = null, before = null } = {}) {
  const dom = new JSDOM('<!doctype html><html><head></head>' + html + '</html>', { url: 'https://localhost' + page, runScripts: 'outside-only' });
  const window = dom.window;
  // A grown-up has set a PIN unless the test says otherwise (an empty one means not yet).
  for (const [k, v] of Object.entries({ ...(device ? {} : { 'parent.pin': 'h' }), ...store })) if (v !== '') window.localStorage.setItem(k, v);
  for (const [k, v] of Object.entries(session)) window.sessionStorage.setItem(k, v);
  if (device) window.DeviceStore = device;
  if (before) before(window);
  const env = { window, doc: window.document, time: start, mono: 0, visible, timers: [], waits: [], spoken: 0, full: false };
  window.process = process; // lets mutation tools switch mutants on inside the page
  window.requestAnimationFrame = (fn) => fn();
  const Real = window.Date;
  window.Date = class extends Real {
    constructor(...args) { super(...(args.length ? args : [env.time])); }
    static now() { return env.time; }
  };
  Object.defineProperty(window.performance, 'now', { value: () => env.mono });
  Object.defineProperty(window.document, 'visibilityState', { get: () => (env.visible ? 'visible' : 'hidden') });
  window.setInterval = (fn, ms) => env.timers.push({ fn, ms, next: env.mono + ms });
  window.speechSynthesis = { cancel: () => { env.spoken++; } };
  Object.defineProperty(window, 'crypto', { value: webcrypto });
  window.TextEncoder = TextEncoder;
  window.Uint8Array = Uint8Array;
  const real = window.Storage.prototype.setItem;
  window.Storage.prototype.setItem = function (k, v) { if (env.full) throw new Error('full'); return real.call(this, k, v); };
  window.eval(src('shared/saves.js'));
  window.eval(src('shared/parent-logic.js'));
  window.eval(src('shared/parent.js'));
  env.ready = () => window.document.dispatchEvent(new window.Event('DOMContentLoaded', { bubbles: true }));
  env.pass = (seconds) => {
    const end = env.mono + seconds * 1000;
    for (;;) {
      const due = env.timers.filter((t) => t.next <= end).sort((a, b) => a.next - b.next)[0];
      if (!due) break;
      env.time += due.next - env.mono; env.mono = due.next; due.next += due.ms; due.fn();
    }
    env.time += end - env.mono; env.mono = end;
  };
  // Time goes by with no timer firing, as when a page is busy or about to be left.
  env.skip = (seconds) => { env.mono += seconds * 1000; env.time += seconds * 1000; };
  env.show = (on) => { env.visible = on; window.document.dispatchEvent(new window.Event('visibilitychange', { bubbles: true })); };
  env.used = () => JSON.parse(window.localStorage.getItem('parent.used'))?.seconds;
  env.cover = () => window.document.getElementById('parent-cover');
  env.get = (k) => window.localStorage.getItem(k);
  return env;
}

export function parentPage(store = {}, options = {}) {
  store = { 'parent.pin': '', ...store };
  const page = src('parent/index.html').match(/<body>[\s\S]*<\/body>/)[0].replace(/<script[\s\S]*?<\/script>/g, '');
  const env = boot({ page: '/parent/index.html', html: page, store, ...options });
  for (const script of options.scripts || []) env.window.eval(script);
  env.window.eval(src('parent/parent-page.js'));
  env.ready();
  const $ = (id) => env.doc.getElementById(id);
  env.$ = $;
  env.submit = async (id) => {
    const event = new env.window.Event('submit', { cancelable: true });
    const done = $(id)['onsubmit'](event);
    await done;
    return event.defaultPrevented;
  };
  env.enter = async (pin) => { $('pin').value = pin; return env.submit('gate'); };
  // A new PIN is typed twice.
  env.create = async (pin) => { await env.enter(pin); return env.enter(pin); };
  return env;
}
