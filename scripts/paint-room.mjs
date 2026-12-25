// Paints the bedroom, its furniture, Floofers and the present into overlay/ammerland/pics/. Laptop only; the tablet just shows the pictures.
//   npm run build && node scripts/paint-room.mjs            everything
//   node scripts/paint-room.mjs look tall rosy out.png 0.6 10   one quick look at the whole room
import http from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const root = fileURLToPath(new URL('../', import.meta.url)), out = path.join(root, 'overlay/ammerland/pics');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const server = http.createServer(async (q, r) => { const f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0]))); try { const b = await readFile(f); r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(b); } catch (e) { r.writeHead(404); r.end(); } }).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const CLOSE = { smile: { model: 'floofers', args: ['smile'], height: 3, y: 1.25 }, happy: { model: 'floofers', args: ['happy', 'up'], height: 3, y: 1.25 }, box: { model: 'giftbox', height: 5.4, y: 1.6 }, lid: { model: 'giftlid', height: 5.4, y: 0.6 }, chameleon: { model: 'chameleon', height: 2.6, y: 0.9 }, pup: { model: 'pup', height: 2.4, y: 0.7 }, chest: { model: 'chest', height: 2.8, y: 0.9 }, kitty: { model: 'kitty', args: ['smile'], height: 3.5, y: 1.42 }, chammy: { model: 'chammy', args: ['happy', 'up'], height: 3.5, y: 1.42 }, cat: { model: 'cat', height: 1.8, y: 0.4 } };
const png = (s) => Buffer.from(s.split(',')[1], 'base64');
// Pillow writes the webp files: smaller and cleaner than the browser's.
const webp = (buffer, file, quality) => execFileSync('python3', ['-I', '-c', 'import sys,io;from PIL import Image;Image.open(io.BytesIO(sys.stdin.buffer.read())).save(sys.argv[1],"WEBP",quality=int(sys.argv[2]),method=6,alpha_quality=88)', file, String(quality)], { input: buffer });
try {
  const page = await browser.newPage();
  page.on('console', (m) => { if (m.type() === 'error') console.log(m.text()); }); page.on('pageerror', (e) => console.log(String(e)));
  await page.goto(`http://127.0.0.1:${server.address().port}/scripts/room-art/index.html`);
  await page.waitForFunction(() => window.sceneReady, null, { timeout: 30000 });
  const shoot = (o) => page.evaluate((x) => window.shoot(x), o), [mode, a, b, c, d, e] = process.argv.slice(2);
  if (mode === 'look') { const s = await shoot({ layout: a, theme: b, scale: +d || 0.6, samples: +e || 10 }); await writeFile(c, png(s.png)); if (a === 'tall') { const w = await shoot({ layout: 'wide', theme: b, scale: +d || 0.6, samples: +e || 10 }); await writeFile(c + '.wide.png', png(w.png)); for (const [n, x] of Object.entries(CLOSE)) await writeFile(`${c}.${n}.png`, png((await page.evaluate((o) => window.portrait(o), { ...x, size: 420, samples: 10 })).png)); } }
  else if (mode === 'one') { const s = await page.evaluate((x) => window.portrait(x), { model: a, args: b ? b.split(',') : [], samples: 24, height: +d || 3, y: +e || 1.3 }); await writeFile(c, png(s.png)); }
  else await everything(new Set((mode || '').split(',').filter(Boolean)));
  // only: names to repaint (room, friends, gift or a thing); the map is always written whole, so the first run must do everything.
  // Stops by itself after PAINT_SECONDS and carries on next time from PAINT_NOTES, so it never holds the laptop for long.
  async function everything(only) {
    const notes = process.env.PAINT_NOTES, done = notes ? JSON.parse(await readFile(notes, 'utf8').catch(() => '{}')) : {}, until = Date.now() + (Number(process.env.PAINT_SECONDS) || 1e6) * 1000;
    const once = async (key, make) => { if (key in done) return done[key]; if (Date.now() > until) throw new Error('more to paint'); done[key] = (await make()) || true; if (notes) await writeFile(notes, JSON.stringify(done)); return done[key]; };
    const { LAYOUTS, THEMES, FRAME } = await page.evaluate(() => ({ LAYOUTS: window.LAYOUTS, THEMES: window.THEMES, FRAME: window.FRAME })), want = (n) => !only.size || only.has(n);
    await mkdir(out, { recursive: true });
    const file = path.join(root, 'overlay/ammerland/map.js'), old = only.size ? JSON.parse((await readFile(file, 'utf8')).replace(/^[^{]*/, '').replace(/;\s*$/, '')) : {};
    const map = { themes: Object.fromEntries(Object.entries(THEMES).map(([k, t]) => [k, { name: t.name, wall: t.wall, floor: t.boards[0], rug: t.rug[0] }])) };
    for (const layout of ['tall', 'wide']) {
      const things = {};
      if (want('room')) for (const theme of Object.keys(THEMES)) await once(`room-${layout}-${theme}`, async () => { const s = await shoot({ layout, theme, what: 'room', scale: 1, samples: 40 }); webp(png(s.png), path.join(out, `room-${layout}-${theme}.webp`), 86); });
      for (const [id, [, y, , , wall]] of Object.entries({ ...LAYOUTS[layout].things, lampoff: LAYOUTS[layout].things.lamp })) {
        if (!want(id) && old[layout].things[id]) { things[id] = old[layout].things[id]; continue; }
        const s = await once(`${layout}-${id}`, async () => { const k = await shoot({ layout, what: id, scale: 1.5, samples: 28 }); if (id !== 'floofers') webp(png(k.png), path.join(out, `${layout}-${id}.webp`), 88); return { rect: k.rect, spots: k.spots }; }), [x, top, w, h] = s.rect;
        // Wall things sit behind; on the floor, nearer is in front.
        things[id] = { x, y: top, w, h, z: id === 'window' ? 1 : id === 'curtains' ? 2 : wall ? 3 : Math.round(y / 10), spots: Object.fromEntries(Object.entries(s.spots).map(([k, v]) => [k.slice(id.length + 1), v])) };
      }
      // A friend's picture is a square with room to wave in; it stands where Floofers was measured.
      const f = things.floofers; if (!f.square) { const size = f.h * 1.42; Object.assign(f, { x: +(f.x + f.w / 2 - size / 2).toFixed(1), y: +(f.y + f.h - size * 0.955).toFixed(1), w: +size.toFixed(1), h: +size.toFixed(1), square: true }); }
      map[layout] = { ...FRAME[layout], things };
    }
    if (want('friends')) for (const who of ['floofers', 'chammy', 'kitty']) for (const [m, arms] of [['smile', 'down'], ['happy', 'up'], ['wow', 'up'], ['sleep', 'down']]) {
      await once(`${who}-${m}`, async () => { const s = await page.evaluate((o) => window.portrait(o), { model: who, args: [m, arms], size: 520, height: 3.5, y: 1.42, pitch: 16, samples: 32, whole: true }); webp(png(s.png), path.join(out, `${who}-${m}.webp`), 88); });
    }
    map.gift = old.gift || {};
    if (want('gift')) for (const [part, model] of [['box', 'giftbox'], ['lid', 'giftlid']]) map.gift[part] = await once(`gift${part}`, async () => { const s = await page.evaluate((o) => window.portrait(o), { model, size: 900, height: 5.4, y: part === 'box' ? 1.9 : 0.6, pitch: 14, samples: 36 }); webp(png(s.png), path.join(out, `gift${part}.webp`), 88); return s.rect; });
    await writeFile(file, `// Written by scripts/paint-room.mjs: where each painted thing sits, in design pixels.\nwindow.ROOM_MAP = ${JSON.stringify(map)};\n`);
  }
} finally { await browser.close(); server.close(); }
