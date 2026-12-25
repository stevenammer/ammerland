import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fc from 'fast-check';
import { boot, parentPage } from './parent-harness.mjs';
const logic = createRequire(import.meta.url)('../overlay/shared/parent-logic.js');

const hour = fc.integer({ min: 0, max: 23 });
const maybe = (arb) => fc.option(arb, { nil: null });
const settings = fc.record({ from: maybe(hour), to: maybe(fc.integer({ min: 0, max: 24 })), minutes: fc.integer({ min: 0, max: 1440 }) });
const at = (h, m = 0) => new Date(2026, 11, 22, h, m);

// ---------- block rules ----------
test('property: hours match an hour-by-hour model, including blank sides and overnight', () => {
  fc.assert(fc.property(maybe(hour), maybe(fc.integer({ min: 0, max: 24 })), hour, (from, to, h) => {
    let open = true;
    if (from !== null || to !== null) {
      const start = from ?? 0, end = to ?? 24, allowed = new Set();
      if (start !== end) for (let x = start; x !== end % 24 || (start === 0 && end === 24 && !allowed.has(x)); x = (x + 1) % 24) allowed.add(x);
      open = allowed.has(h);
    }
    assert.equal(logic.blocked({ from, to }, 0, at(h)), open ? null : 'hours');
  }), { numRuns: 3000 });
});
test('property: the minute limit trips exactly at minutes times 60; 0 is no limit', () => {
  fc.assert(fc.property(fc.integer({ min: 0, max: 1440 }), fc.integer({ min: 0, max: 100000 }), (minutes, used) => {
    assert.equal(logic.blocked({ minutes }, used, at(12)), minutes > 0 && used >= minutes * 60 ? 'time' : null);
  }), { numRuns: 1000 });
  assert.equal(logic.blocked({ minutes: 1 }, 59.9, at(12)), null);
  assert.equal(logic.blocked({ minutes: 1 }, 60, at(12)), 'time');
});
test('property: more play never unblocks, and closed hours win', () => {
  fc.assert(fc.property(settings, fc.nat(90000), fc.nat(90000), hour, (s, used, more, h) => {
    const before = logic.blocked(s, used, at(h)), after = logic.blocked(s, used + more, at(h));
    if (before) assert.notEqual(after, null);
    if (logic.blocked({ ...s, minutes: 0 }, 0, at(h))) assert.equal(after, 'hours');
  }), { numRuns: 1000 });
});
test('day key and daily total', () => {
  assert.equal(logic.dayKey(new Date(2026, 0, 3)), '2026-1-3');
  assert.deepEqual(logic.addUsed({ day: 'a', seconds: 5 }, 'a', 2), { day: 'a', seconds: 7 });
  assert.deepEqual(logic.addUsed({ day: 'a', seconds: 5 }, 'b', 2), { day: 'b', seconds: 2 });
  assert.deepEqual(logic.addUsed({ day: 'a', seconds: 'x' }, 'a', 2), { day: 'a', seconds: 2 });
});

// ---------- PIN rules ----------
test('property: no run of wrong guesses ever opens the door, and it allows 5 per 5 minutes', () => {
  fc.assert(fc.property(fc.array(fc.nat(120000), { maxLength: 80 }), (gaps) => {
    let state = { tries: 0, lockedUntil: 0 }, now = 1e12;
    const checked = [];
    for (const gap of gaps) {
      now += gap;
      const r = logic.tryPin({ stored: 'right', hash: 'wrong', now, ...state });
      assert.ok(r.result === 'wrong' || r.result === 'locked');
      if (r.result === 'wrong') checked.push(now);
      state = r;
    }
    for (let i = 5; i < checked.length; i++) assert.ok(Math.floor(i / 5) === Math.floor((i - 5) / 5) || checked[i] - checked[i - 5] >= 300000);
  }), { numRuns: 500 });
});
test('PIN outcomes', () => {
  const base = { stored: 'h', hash: 'h', tries: 3, lockedUntil: 1000, now: 1000 };
  assert.deepEqual(logic.tryPin(base), { result: 'ok', tries: 0, lockedUntil: 1000 });
  assert.deepEqual(logic.tryPin({ ...base, stored: null }), { result: 'created', tries: 0, lockedUntil: 1000 });
  assert.deepEqual(logic.tryPin({ ...base, hash: 'x' }), { result: 'wrong', tries: 4, lockedUntil: 1000 });
  assert.deepEqual(logic.tryPin({ ...base, hash: 'x', tries: 4 }), { result: 'wrong', tries: 0, lockedUntil: 301000 });
  assert.deepEqual(logic.tryPin({ ...base, lockedUntil: 61001 }), { result: 'locked', waitMinutes: 2, tries: 3, lockedUntil: 61001 });
});

// ---------- the cover on a game page ----------
const limit = (s) => ({ 'parent.settings': JSON.stringify(s) });
test('time runs out on screen, the cover appears and the page goes dead', () => {
  const env = boot({ store: limit({ minutes: 1 }), html: '<body><button>play</button><dialog open>edit</dialog><audio></audio></body>' });
  let paused = 0;
  env.window.HTMLMediaElement.prototype.pause = () => { paused++; };
  env.window.HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
  const heard = [];
  for (const type of ['keydown', 'pointerdown', 'touchstart', 'click']) env.window.addEventListener(type, () => heard.push(type));
  const poke = () => {
    const button = env.doc.querySelector('button');
    return ['keydown', 'pointerdown', 'touchstart', 'click'].map((type) => {
      const event = new env.window.Event(type, { bubbles: true, cancelable: true });
      button.dispatchEvent(event);
      return event.defaultPrevented;
    });
  };
  env.ready();
  env.pass(59);
  assert.equal(env.cover(), null);
  assert.deepEqual(poke(), [false, false, false, false]);
  assert.equal(heard.length, 4);
  env.pass(2);
  assert.ok(env.cover());
  assert.equal(env.cover().parentElement, env.doc.documentElement);
  assert.equal(env.doc.body.inert, true);
  assert.equal(env.doc.querySelector('dialog').open, false);
  assert.ok(paused > 0 && env.spoken > 0);
  assert.deepEqual(poke(), [true, true, true, true]);
  assert.equal(heard.length, 4);
  const link = env.cover().querySelector('a');
  assert.equal(link.getAttribute('href'), '/parent/index.html');
  const tap = new env.window.Event('pointerdown', { bubbles: true, cancelable: true });
  link.dispatchEvent(tap);
  assert.equal(tap.defaultPrevented, false);
  assert.match(env.cover().textContent, /All done for now/);
  assert.match(env.cover().style.cssText, /position: fixed.*z-index: 2147483647/);
});
test('redrawing the page or removing the cover does not get past it', () => {
  const env = boot({ store: limit({ minutes: 1 }) });
  env.ready();
  env.pass(61);
  env.doc.body.innerHTML = '<canvas></canvas>';
  assert.ok(env.cover());
  env.cover().remove();
  env.pass(1);
  assert.ok(env.cover());
  assert.equal(env.doc.querySelectorAll('#parent-cover').length, 1);
});
test('the cover lifts when a parent allows more', () => {
  const env = boot({ store: limit({ minutes: 1 }) });
  env.ready();
  env.pass(61);
  env.window.localStorage.setItem('parent.settings', JSON.stringify({ minutes: 5 }));
  env.pass(1);
  assert.equal(env.cover(), null);
  assert.equal(env.doc.body.inert, false);
});
test('a page opened after time is up is covered at once', () => {
  const env = boot({ store: { ...limit({ minutes: 1 }), 'parent.used': JSON.stringify({ day: '2026-12-22', seconds: 60 }) } });
  env.ready();
  assert.ok(env.cover());
});
test('closed hours cover the page', () => {
  const env = boot({ store: limit({ to: 12 }) });
  env.ready();
  assert.ok(env.cover());
});
test('a PIN and no limits means no cover', () => {
  for (const store of [{}, { 'parent.used': 'null' }]) {
    const env = boot({ store });
    env.ready();
    env.pass(5);
    assert.equal(env.cover(), null);
    assert.equal(env.used(), 5);
  }
});
test('hopping between games faster than the timer still counts', () => {
  let store = limit({ minutes: 1 }), env;
  for (let i = 0; i < 100; i++) {
    env = boot({ store });
    env.ready();
    env.skip(0.9);
    env.window.dispatchEvent(new env.window.Event('pagehide'));
    store = { ...store, 'parent.used': env.get('parent.used') };
  }
  assert.ok(Math.abs(env.used() - 90) < 0.001);
  assert.ok(env.cover());
});
test('time off screen is free, time on screen before leaving is not', () => {
  const env = boot({});
  env.ready();
  env.skip(0.5);
  env.show(false);
  assert.equal(env.used(), 0.5);
  env.pass(600);
  env.show(true);
  assert.equal(env.used(), 0.5);
  env.pass(2);
  assert.equal(env.used(), 2);
  const hidden = boot({ visible: false });
  hidden.ready();
  hidden.pass(10);
  assert.equal(hidden.used(), 0);
});
test('a long stall counts at most 30 seconds, and a new day starts at zero', () => {
  const env = boot({ store: { 'parent.used': JSON.stringify({ day: '2026-12-21', seconds: 9999 }) } });
  env.ready();
  env.skip(3600);
  env.show(true);
  assert.equal(env.used(), 30);
});
test('a full tablet cannot stop the clock', () => {
  const env = boot({ store: limit({ minutes: 1 }) });
  env.ready();
  env.pass(10);
  env.full = true;
  env.pass(30);
  assert.equal(env.used(), 10);
  assert.equal(env.cover(), null);
  env.pass(21);
  assert.ok(env.cover());
  env.full = false;
  env.pass(1);
  assert.equal(env.used(), 62);
  env.window.localStorage.removeItem('parent.used');
  env.pass(1);
  assert.equal(env.used(), 1);
});
test('a full tablet does not carry one day into the next', () => {
  const env = boot({ start: new Date(2026, 11, 22, 23, 59, 30).getTime() });
  env.ready();
  env.full = true;
  env.pass(40);
  env.full = false;
  env.pass(1);
  assert.ok(env.used() <= 12, String(env.used()));
});
test('the grown-ups page is never covered', () => {
  const env = boot({ page: '/parent/index.html', store: limit({ to: 1 }) });
  env.ready();
  env.pass(3);
  assert.equal(env.cover(), null);
  assert.equal(env.used(), undefined);
});
test('links out of the app do nothing', () => {
  const env = boot({ html: '<body><a id="out" href="https://example.com/x"><b>x</b></a><a id="in" href="/index.html">h</a><a id="file" href="data:text/plain,a">d</a><p>p</p></body>' });
  const stopped = (selector) => {
    const event = new env.window.MouseEvent('click', { bubbles: true, cancelable: true });
    let reached = false;
    const el = env.doc.querySelector(selector);
    el.addEventListener('click', (e) => { reached = true; e.preventDefault(); }, { once: true });
    el.dispatchEvent(event);
    return !reached;
  };
  assert.equal(stopped('#out b'), true);
  assert.equal(stopped('#in'), false);
  assert.equal(stopped('#file'), false);
  assert.equal(stopped('p'), false);
});

// ---------- the grown-ups page ----------
test('settings stay shut until the right PIN', async () => {
  const env = parentPage();
  assert.equal(env.$('ask').textContent, 'Choose a 4 digit PIN');
  assert.equal(env.$('limits').hidden, true);
  assert.equal(await env.create('1234'), true);
  assert.equal(env.$('limits').hidden, false);
  assert.equal(env.$('gate').hidden, true);
  assert.match(env.get('parent.pin'), /^[0-9a-f]{64}$/);

  const again = parentPage({ 'parent.pin': env.get('parent.pin'), ...limit({ minutes: 20, from: 0, to: 19 }) });
  assert.equal(again.$('ask').textContent, 'Enter the PIN');
  await again.enter('9999');
  assert.equal(again.$('limits').hidden, true);
  assert.equal(again.$('error').textContent, 'That PIN does not match.');
  assert.equal(again.$('pin').value, '');
  assert.equal(again.get('parent.tries'), '1');
  await again.enter('1234');
  assert.equal(again.$('limits').hidden, false);
  assert.equal(again.get('parent.tries'), '0');
  assert.deepEqual([again.$('minutes').value, again.$('from').value, again.$('to').value], ['20', '0', '19']);
});
test('only four numbers can become the PIN', async () => {
  const env = parentPage();
  for (const bad of ['', '12', '12345', 'abcd', 'a1234', '1234a']) {
    env.$('pin').type = 'text';
    await env.enter(bad);
    assert.equal(env.get('parent.pin'), null, bad);
    assert.equal(env.$('error').textContent, 'Use 4 numbers.');
  }
});
test('the lock survives leaving the page, and even the right PIN waits', async () => {
  const first = parentPage();
  await first.create('1234');
  const env = parentPage({ 'parent.pin': first.get('parent.pin') });
  for (let i = 0; i < 5; i++) await env.enter('0000');
  const store = { 'parent.pin': env.get('parent.pin'), 'parent.locked': env.get('parent.locked'), 'parent.tries': env.get('parent.tries') };
  const reopened = parentPage(store);
  await reopened.enter('1234');
  assert.equal(reopened.$('limits').hidden, true);
  assert.equal(reopened.$('error').textContent, 'Too many tries. Wait 5 min.');
  reopened.skip(300);
  await reopened.enter('1234');
  assert.equal(reopened.$('limits').hidden, false);
});
test('save and reset do nothing while the door is shut', async () => {
  const used = JSON.stringify({ day: '2026-12-22', seconds: 50 });
  const env = parentPage({ 'parent.used': used });
  env.$('minutes').value = '99';
  await env.submit('limits');
  env.$('reset').click();
  assert.equal(env.get('parent.settings'), null);
  assert.equal(env.get('parent.used'), used);
  assert.equal(env.$('saved').textContent, '');
});
test('save and reset work once open, and leaving the app locks again', async () => {
  const env = parentPage({ 'parent.used': '{}', 'parent.settings': '{bad' });
  await env.create('1234');
  assert.deepEqual([env.$('minutes').value, env.$('from').value, env.$('to').value], ['0', '', '']);
  env.$('minutes').value = '30'; env.$('from').value = '7';
  assert.equal(await env.submit('limits'), true);
  assert.deepEqual(JSON.parse(env.get('parent.settings')), { minutes: 30, from: 7, to: null });
  assert.equal(env.$('saved').textContent, 'Saved.');
  env.$('minutes').value = ''; env.$('from').value = ''; env.$('to').value = '20';
  await env.submit('limits');
  assert.deepEqual(JSON.parse(env.get('parent.settings')), { minutes: 0, from: null, to: 20 });
  env.$('reset').click();
  assert.equal(env.get('parent.used'), null);
  assert.equal(env.$('saved').textContent, 'Today starts over.');
  env.show(true);
  assert.equal(env.$('limits').hidden, false);
  env.show(false);
  assert.equal(env.$('limits').hidden, true);
  assert.equal(env.$('gate').hidden, false);
  assert.equal(env.$('saved').textContent, '');
  env.$('minutes').value = '1';
  await env.submit('limits');
  assert.equal(JSON.parse(env.get('parent.settings')).minutes, 0);
});

test('grown-up corners inside games need the PIN first', async () => {
  const html = '<body><button id="editBtn"><b>edit</b></button><button id="tabParent">g</button><button id="other">o</button></body>';
  const env = boot({ html });
  let asked = 0;
  env.window.parentAsk = () => { asked++; };
  const reached = (selector) => {
    let hit = false;
    const el = env.doc.querySelector(selector);
    el.addEventListener('click', () => { hit = true; }, { once: true });
    el.dispatchEvent(new env.window.MouseEvent('click', { bubbles: true, cancelable: true }));
    return hit;
  };
  assert.equal(reached('#editBtn b'), false);
  assert.equal(reached('#tabParent'), false);
  assert.equal(reached('#other'), true);
  assert.equal(asked, 2);
  env.window.sessionStorage.setItem('parent.ok', String(env.time + 1000));
  assert.equal(reached('#editBtn b'), true);
  env.skip(1);
  assert.equal(reached('#tabParent'), false);
  const page = parentPage();
  await page.create('1234');
  assert.equal(Number(page.window.sessionStorage.getItem('parent.ok')), page.time + 180000);
});

test('server-only sections are hidden without hiding the Grown-up panel around them', () => {
  const html = '<body><div id="parent"><h2>Reading level journey</h2><div class="card" id="journey"></div>'
    + '<h2 id="h">Save progress</h2><div class="card" id="save"></div>'
    + '<div class="card" id="find"><h2>Find a book</h2></div>'
    + '<h2>Add a book</h2><div id="parentBooks"></div></div></body>';
  const env = boot({ html });
  env.doc.dispatchEvent(new env.window.Event('DOMContentLoaded', { bubbles: true }));
  const hidden = [...env.doc.querySelectorAll('[hidden]')].filter((el) => el.id !== 'parent-cover').map((el) => el.id || el.textContent);
  assert.deepEqual(hidden, ['h', 'save', 'find', 'Add a book']);
});
