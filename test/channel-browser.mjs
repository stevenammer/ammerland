// A walk through the whole thing in a real browser: the built pages, the app's real native code and a local server.
// Not part of the quick tests. Run: CHANNEL=1 OUT=/some/folder/www node scripts/build-www.mjs
//   then: node test/channel-browser.mjs /some/folder/www /some/folder/shots   (serves on 127.0.0.1 only, stops by itself)
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { app, channel, post } from './channel-kit.mjs';

const [www, shots] = process.argv.slice(2);
mkdirSync(shots, { recursive: true });
const c = await channel({ now: Date.now }), a = app(c.origin);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
// Stands in for the tablet's bridge: same calls, same order of arguments, answered by the real Java.
const SHIM = `<script>(() => {
  const go = (...w) => { const x = new XMLHttpRequest(); x.open('POST', '/__door', false); x.send(JSON.stringify(w)); return x.responseText; };
  const bool = (...w) => go(...w) === 'true';
  const words = (...w) => { const t = go(...w); return t === 'null' ? null : t; };
  window.DeviceChannel = { state: () => go('state'), seen: () => go('seen'), draft: (t) => go('draft', t), redraft: (i, t) => bool('redraft', i, t), append: (i, p, b) => Number(go('append', i, p, b)), uncut: (i) => bool('uncut', i), item: (i) => words('item', i), reply: (i) => words('reply', i), bytes: (i, at) => go('bytes', i, at),
    publish: (i, t) => bool('publish', i, t), say: (t) => go('say', t), drop: (i) => bool('drop', i), takeBack: (w, i) => bool('takeBack', w, i), forget: (i) => bool('forget', i), unlock: (p) => bool('unlock', p), lock: () => { go('lock'); }, clear: () => bool('clear'), unpair: () => bool('unpair'),
    ask: (n, what, arg, on) => { fetch('/__door', { method: 'POST', body: JSON.stringify([what, arg, String(on)]) }).then((r) => r.text()).then((t) => { const at = t.indexOf(' '); window.__channel && window.__channel(n, Number(t.slice(0, at)), t.slice(at + 1)); }); } };
  const p = Storage.prototype, set = p.setItem; p.setItem = function (k, v) { set.call(this, k, v); if (k === 'parent.pin' && this === localStorage) go('save', k, v); };
})();</script>`;
const site = createServer(async (req, res) => {
  if (req.url === '/__door') { const parts = []; for await (const p of req) parts.push(p); res.end(await a.call(...JSON.parse(Buffer.concat(parts)))); return; }
  const file = path.join(www, path.normalize(decodeURIComponent(req.url.split('?')[0])).replace(/\/$/, '/index.html'));
  if (!file.startsWith(www) || !existsSync(file)) { res.writeHead(404); res.end(); return; }
  let body = readFileSync(file);
  if (file.endsWith('.html')) body = body.toString().replace(/<head([^>]*)>/i, `<head$1>${SHIM}`);
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' }); res.end(body);
});
await new Promise((r) => site.listen(0, '127.0.0.1', r));
const driver = spawn(process.env.PYTHON || path.join(os.homedir(), 'agents/malcolm/.venv/bin/python'), [fileURLToPath(new URL('./channel-browser.py', import.meta.url)), `http://127.0.0.1:${site.address().port}`, shots], { stdio: ['pipe', 'pipe', 'inherit'] });
// The walk asks for invites and codes the way a grown-up would run the admin command.
let rest = '';
driver.stdout.on('data', (d) => {
  rest += d; const lines = rest.split('\n'); rest = lines.pop();
  for (const line of lines) {
    const tell = (x) => driver.stdin.write(x + '\n');
    if (line === '?code') tell(c.store.addCode('tablet').code);
    else if (line === '?origin') tell(c.origin);
    else if (line === '?posts') tell(c.store.read().posts.length);
    else if (line === '?seconds') tell(c.store.read().posts.filter((p) => p.media).map((p) => p.media.seconds).join(','));
    else if (line === '?files') tell(readdirSync(path.join(c.dir, 'media')).length);
    else console.log(line);
  }
});
const code = await new Promise((r) => driver.on('exit', r));
a.stop(); site.closeAllConnections(); site.close(); await c.stop();
process.exit(code);
