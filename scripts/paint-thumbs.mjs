// Paints overlay/fidget-trade/thumbs/ from the 3D models. Run after changing a model:
//   npm run build && (cd www && python3 -m http.server 8793) & node scripts/paint-thumbs.mjs
import { mkdir, writeFile } from 'node:fs/promises';
import { FIDGETS } from '../overlay/fidget-trade/catalog.js';
import { FRIENDS } from '../overlay/fidget-trade/models.js';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');

const out = new URL('../overlay/fidget-trade/thumbs/', import.meta.url);
await mkdir(out, { recursive: true });
const shapes = ['squishy', 'ball', 'slime', 'cube', 'plush', 'orb', 'spinner', 'popit', 'putty', 'tangle', 'bracelet', 'roller', 'kaleido', 'tube'];
const names = [...FIDGETS.map((f) => 'toy:' + f.id), ...FRIENDS.map((f) => 'friend:' + f.id), ...shapes.map((s) => 'shape:' + s)];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const page = await browser.newPage();
await page.goto((process.env.BASE || 'http://127.0.0.1:8793') + '/fidget-trade/index.html');
await page.waitForFunction(() => window.squishReady);
for (const name of names) {
  const url = await page.evaluate((n) => window.paintThumb(n), name);
  const file = name.startsWith('toy:') ? name.slice(4) : name.replace(':', '-');
  await writeFile(new URL(file + '.webp', out), Buffer.from(url.split(',')[1], 'base64'));
}
await browser.close();
console.log(`painted ${names.length} pictures`);
