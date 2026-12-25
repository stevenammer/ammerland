import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';

test('every home tile has a local picture', async () => {
  // The tiles live in the toy box now; one picture can serve two doors.
  const apps = [...new Set(createRequire(import.meta.url)('../overlay/ammerland/doors.js').filter((d) => !d.cut && d.app !== 'channel').map((d) => d.pic || d.app))];
  assert.equal(apps.length, 15); // the flat hide-and-seek tile is retired
  for (const app of apps) {
    const file = `overlay/shared/pics/tile-${app}.${['hide3d', 'blocks', 'fidget-trade', 'slime-maker', 'dress-to-impress'].includes(app) ? 'jpg' : 'svg'}`;
    const body = await readFile(file);
    if (file.endsWith('.svg')) assert.doesNotMatch(body.toString(), /<script|<foreignObject|\son[a-z]+=|href=/i, file);
  }
});
