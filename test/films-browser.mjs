// A walk through the movie center in a real browser: the built pages, the app's real native code and a local film server.
// Not part of the quick tests. Run: FILMS=1 OUT=/some/folder/www node scripts/build-www.mjs
//   then: node test/films-browser.mjs /some/folder/www /some/folder/shots   (serves on 127.0.0.1 only, stops by itself)
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { app, films, YES } from './films-kit.mjs';

const [www, shots] = process.argv.slice(2);
mkdirSync(shots, { recursive: true });
const k = await films({ yes: [] }), a = app(k.origin, true);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
// Stands in for the tablet's bridge: same calls, answered by the real Java.
const SHIM = `<script>(() => {
  const go = (...w) => { const x = new XMLHttpRequest(); x.open('POST', '/__door', false); x.send(JSON.stringify(w)); return x.responseText; }, bool = (...w) => go(...w) === 'true';
  window.DeviceFilms = { state: () => go('state'), list: () => go('list'), rent: (i) => go('rent', i), giveBack: (i) => bool('giveBack', i), unlock: (p) => bool('unlock', p), lock: () => { go('lock'); }, cap: (b) => bool('cap', b), clear: () => bool('clear'), unpair: () => bool('unpair'), awake: () => {},
    ask: (n, what, x, y, yes) => { fetch('/__door', { method: 'POST', body: JSON.stringify([what, x, y, String(yes)]) }).then((r) => r.text()).then((t) => { const at = t.indexOf(' '); window.__films && window.__films(n, Number(t.slice(0, at)), t.slice(at + 1)); }); } };
  const p = Storage.prototype, set = p.setItem; p.setItem = function (k, v) { set.call(this, k, v); if (k === 'parent.pin' && this === localStorage) go('save', k, v); };
})();</script>`;
const site = createServer(async (req, res) => {
  if (req.url === '/__door') { const parts = []; for await (const p of req) parts.push(p); res.end(await a.call(...JSON.parse(Buffer.concat(parts)))); return; }
  const film = /^\/_films\/(play|picture|look)\/([a-f0-9]{32})$/.exec(req.url);
  if (film && film[1] === 'play') {
    const [, from, to] = /bytes=(\d+)-(\d*)/.exec(req.headers.range || 'bytes=0-'), all = await a.play(film[2], from, to ? Number(to) + 1 : 2e9);
    if (typeof all === 'string') { res.writeHead(403); res.end(); return; }
    const size = Number((await a.call('play', film[2], 0, 0)).split(' ')[0]);
    res.writeHead(206, { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${from}-${Number(from) + all.length - 1}/${size}` }); res.end(all); return;
  }
  if (film) { const r = await a.call('picture', film[2], String(film[1] === 'look')); if (r === 'none') { res.writeHead(403); res.end(); return; } const [type, body] = r.split(' '); res.writeHead(200, { 'Content-Type': type }); res.end(Buffer.from(body, 'base64')); return; }
  const file = path.join(www, path.normalize(decodeURIComponent(req.url.split('?')[0])).replace(/\/$/, '/index.html'));
  if (!file.startsWith(www) || !existsSync(file)) { res.writeHead(404); res.end(); return; }
  let body = readFileSync(file);
  if (file.endsWith('.html')) body = body.toString().replace(/<head([^>]*)>/i, `<head$1>${SHIM}`);
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' }); res.end(body);
});
await new Promise((r) => site.listen(0, '127.0.0.1', r));
const driver = spawn(process.env.PYTHON || path.join(os.homedir(), 'agents/malcolm/.venv/bin/python'), [fileURLToPath(new URL('./films-browser.py', import.meta.url)), `http://127.0.0.1:${site.address().port}`, shots], { stdio: ['pipe', 'pipe', 'inherit'] });
// Stopped early, it takes its browser with it.
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => driver.kill('SIGTERM'));
// The walk asks for what a grown-up would do at the server.
let rest = '';
driver.stdout.on('data', async (d) => {
  rest += d; const lines = rest.split('\n'); rest = lines.pop();
  for (const line of lines) {
    let out = 'done';
    if (line === '?code') out = k.store.addCode();
    else if (line === '?yes') await k.yes(...YES);
    else if (line.startsWith('?no ')) k.no(line.slice(4));
    else if (line === '?shelf') out = Object.keys((await a.state()).shelf).length;
    else if (line === '?down') await k.down();
    else if (line === '?up') await k.up();
    else { console.log(line); continue; }
    driver.stdin.write(out + '\n');
  }
});
const code = await new Promise((r) => driver.on('exit', r));
a.stop(); site.closeAllConnections(); site.close(); await k.stop();
process.exit(code);
