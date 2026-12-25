// Her name: typed by a grown-up, kept on the tablet, used where it belongs, and fine when blank.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { boot, parentPage } from './parent-harness.mjs';

test('a grown-up types a name, it is kept, and blank takes it away', async () => {
  const env = parentPage();
  await env.create('1234');
  assert.equal(env.$('name').value, '');
  env.$('name').value = '  Robin  ';
  await env.submit('limits');
  assert.equal(env.get('kid.name'), 'Robin');
  assert.equal(env.window.myName(), 'Robin');
  env.$('name').value = ' ';
  await env.submit('limits');
  assert.equal(env.get('kid.name'), null);
  assert.equal(env.window.myName(), '');
});
test('without the PIN the name cannot be changed', async () => {
  const env = parentPage({ 'kid.name': 'Robin' });
  env.$('name').value = 'Someone';
  await env.submit('limits');
  assert.equal(env.get('kid.name'), 'Robin');
});
test('a strange or very long name is made safe to show', () => {
  const env = boot({ store: { 'kid.name': '<b>"Robin"</b>  of the very long wood' } });
  assert.doesNotMatch(env.window.myName(), /[<>"]/);
  assert.ok(env.window.myName().length <= 20);
});
test('the certificate starts with her name, and what she types there wins', () => {
  const line = readFileSync(new URL('../overlay/nova/book.js', import.meta.url), 'utf8').match(/if \(\['', 'Kid'.*\n/)[0];
  const name = (certName, me) => { const s = { certName }; new Function('s', 'window', line)(s, { myName: () => me }); return s.certName; };
  assert.deepEqual([name('', 'Robin'), name('Kid', 'Robin'), name('', ''), name('Captain', 'Robin')], ['Robin', 'Robin', '', 'Captain']);
});
test('her name goes on her room, her world and her work, and all three read well without one', () => {
  const say = (name) => { const w = boot({ store: name ? { 'kid.name': name } : {} }).window; return [w.myOwn('Room'), w.myOwn('Craft', true), w.myBy('Authored')]; };
  assert.deepEqual(say('Robin'), ["Robin's Room", 'RobinCraft', 'Authored by Robin']);
  assert.deepEqual(say('Iris')[0], "Iris' Room");
  assert.deepEqual(say(''), ['My Room', 'MyCraft', 'Authored by Me']);
});
