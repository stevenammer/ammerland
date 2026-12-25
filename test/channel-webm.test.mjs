// Cutting an episode, and what is left behind: frames only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { picture } from '../channel/server/clean.mjs';
import { film } from './channel-kit.mjs';

const { cut, read } = createRequire(import.meta.url)('../channel/server/webm.js');
const frames = (bytes) => Buffer.from(bytes).toString('latin1').match(/\[(picture|sound) \d+\]/g) || [];

test('a cut keeps only the frames inside it, from a whole picture on', () => {
  const done = cut(film({ seconds: 6 }), 2, 4);
  const at = frames(done.bytes).map((f) => Number(f.match(/\d+/)[0]));
  assert.equal(Math.min(...at), 2000); assert.equal(Math.max(...at), 3900);
  assert.ok(frames(done.bytes)[0].startsWith('[picture 2000') || frames(done.bytes)[1].startsWith('[picture 2000'));
  assert.ok(done.seconds > 1.8 && done.seconds < 2.1);
  // Starting between two whole pictures waits for the next one, so nothing from before the cut is kept to draw it.
  assert.equal(cut(film({ seconds: 6 }), 2.5, null).start, 3);
  assert.equal(cut(film({ seconds: 6, voice: true }), 2.5, null).start, 2.5);
});
test('the new file reads back the same, starts at zero and can be cut again', () => {
  const once = cut(film({ seconds: 5 }), 0, null).bytes, twice = cut(once, 0, null).bytes;
  assert.deepEqual(Buffer.from(once), Buffer.from(twice));
  const made = read(once);
  assert.deepEqual([made.blocks[0].time, made.video.w, made.video.h, made.blocks.filter((b) => b.key && b.track === made.video.n).length], [0, 320, 240, 5]);
});
test('names, tags, dates and places hidden in a recording do not come through', () => {
  for (const voice of [false, true]) {
    const raw = film({ voice, secret: '28.5384N 81.3789W' });
    assert.ok(raw.includes('28.5384N'));
    const done = Buffer.from(cut(raw, 0, null).bytes);
    assert.ok(!done.includes('28.5384N')); assert.ok(!done.includes('LOCATION')); assert.ok(!done.includes('Phone'));
    assert.equal(frames(done).length, frames(raw).length);
  }
});
test('a recording cut off by the app closing still opens, up to the last whole frame', () => {
  const raw = film({ seconds: 3, unfinished: true });
  assert.equal(frames(cut(raw, 0, null).bytes).length, frames(film({ seconds: 3 })).length - 1);
});
test('anything else is refused', () => {
  const good = film();
  for (const bad of [Buffer.alloc(0), Buffer.from('not a film at all'), good.subarray(0, 60), Buffer.from(good.toString('latin1').replace('V_VP8', 'V_XXX'), 'latin1'), Buffer.from(good.toString('latin1').replace('webm', 'mkv_'), 'latin1')]) assert.throws(() => cut(bad, 0, null));
  assert.throws(() => cut(good, 99, null));
});

test('pictures lose camera details, comments and anything stuck on the end', () => {
  const seg = (m, body) => { const h = Buffer.from([0xff, m, 0, 0]); h.writeUInt16BE(body.length + 2, 2); return Buffer.concat([h, body]); };
  const jpg = Buffer.concat([Buffer.from([0xff, 0xd8]), seg(0xe0, Buffer.from('JFIF\0\x01\x01\0\0\x01\0\x01\0\0', 'latin1')), seg(0xe1, Buffer.from('Exif\0\0GPS 28.5')), seg(0xfe, Buffer.from('GPS 28.5')), seg(0xdb, Buffer.alloc(65)), seg(0xc0, Buffer.alloc(15)), seg(0xda, Buffer.alloc(10)), Buffer.from([1, 2, 0xff, 0, 3, 0xff, 0xd9]), Buffer.from('GPS 28.5')]);
  const done = picture(jpg);
  assert.equal(done.ext, 'jpg'); assert.ok(!done.bytes.includes('GPS')); assert.ok(!done.bytes.includes('Exif'));
  assert.deepEqual(done.bytes.subarray(-7), Buffer.from([1, 2, 0xff, 0, 3, 0xff, 0xd9]));
  const chunk = (type, body) => { const n = Buffer.alloc(4); n.writeUInt32BE(body.length); return Buffer.concat([n, Buffer.from(type), body, Buffer.alloc(4)]); };
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', Buffer.alloc(13)), chunk('eXIf', Buffer.from('GPS')), chunk('tEXt', Buffer.from('GPS')), chunk('IDAT', Buffer.from([1])), chunk('IEND', Buffer.alloc(0)), Buffer.from('GPS')]);
  assert.ok(!picture(png).bytes.includes('GPS'));
  const riff = (type, body) => { const n = Buffer.alloc(4); n.writeUInt32LE(body.length); return Buffer.concat([Buffer.from(type), n, body, Buffer.alloc(body.length % 2)]); };
  const inside = Buffer.concat([Buffer.from('WEBP'), riff('VP8X', Buffer.from([0x2c, 0, 0, 0, 0, 0, 0, 0, 0, 0])), riff('VP8 ', Buffer.from('abcd')), riff('EXIF', Buffer.from('GPS '))]);
  const webp = picture(riff('RIFF', inside)); assert.ok(!webp.bytes.includes('GPS')); assert.equal(webp.bytes.readUInt32LE(4), webp.bytes.length - 8); assert.equal(webp.bytes[20], 0);
  for (const bad of [Buffer.from('<svg onload="alert(1)"></svg>'), jpg.subarray(0, 40), png.subarray(0, 50), Buffer.alloc(20)]) assert.equal(picture(bad), null);
});
