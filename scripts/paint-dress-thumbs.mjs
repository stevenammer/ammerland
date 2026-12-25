// Paints overlay/dress-to-impress/thumbs/ from the 3D wardrobe. Run after changing a model:
//   npm run build && (cd www && python3 -m http.server 8793) & node scripts/paint-dress-thumbs.mjs
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const L = createRequire(import.meta.url)('../overlay/dress-to-impress/logic.js');
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const out = new URL('../overlay/dress-to-impress/thumbs/', import.meta.url);
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const page = await browser.newPage();
await page.addInitScript(() => { localStorage.setItem('parent.pin', 'h'); localStorage.setItem('parent.settings', '{"minutes":0}'); });
await page.goto((process.env.BASE || 'http://127.0.0.1:8793') + '/dress-to-impress/index.html');
await page.waitForFunction(() => document.body.dataset.ready === '1');
const jobs = new Map(); // girl first: a shared piece is painted once
for (const body of ['girl', 'boy']) for (const c of L.CATEGORIES) for (const id of L.ITEMS[body][c]) if (!jobs.has(id)) jobs.set(id, [c, id, body]);
for (const id of L.LEGS) jobs.set(id, ['legs', id, 'girl']);
for (const [c, id, body] of jobs.values()) {
  const url = await page.evaluate(([c, id, body]) => {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 168;
    window.DressStage.thumb(canvas, c, id, body);
    return canvas.toDataURL('image/png');
  }, [c, id, body]);
  await mkdir(new URL(c + '/', out), { recursive: true });
  await writeFile(new URL(`${c}/${id}.png`, out), Buffer.from(url.split(',')[1], 'base64'));
}
await browser.close();
console.log(`painted ${jobs.size} pictures`);
