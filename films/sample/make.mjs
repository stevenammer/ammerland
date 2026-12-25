// Remakes the pretend library: posters, faces and short clips. Needs Chrome and ffmpeg, both on this computer; nothing is fetched.
//   node films/sample/make.mjs [python with playwright]
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ACTORS, FILMS, people, portrait, poster, scene } from './art.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), out = path.join(here, 'library'), tmp = mkdtempSync(path.join(os.tmpdir(), 'films-art-'));
const font = process.env.FONT || path.join(os.homedir(), 'family-web-app/shared/fonts/fredoka.woff2');
mkdirSync(out, { recursive: true });
// One small clip at a time, on one thread and at the lowest priority: this computer has other work.
const jobs = [], ff = (...a) => execFileSync('nice', ['-n', '15', 'ffmpeg', '-v', 'error', '-y', '-filter_complex_threads', '1', ...a.slice(0, -1), '-threads', '1', a.at(-1)]);
for (const k of Object.keys(ACTORS)) jobs.push([`face-${k}`, 264, 264, portrait(k)]);
for (const k of Object.keys(FILMS)) { jobs.push([`poster-${k}`, 400, 600, poster(k)], [`scene-${k}`, 640, 360, scene(k)]); people(k).forEach((p, i) => { const [, w, h] = /width="(\d+)" height="(\d+)"/.exec(p.svg); jobs.push([`who-${k}-${i}`, +w, +h, p.svg]); }); }
writeFileSync(path.join(tmp, 'jobs.json'), JSON.stringify(jobs));
writeFileSync(path.join(tmp, 'draw.py'), `import json,sys,base64
from playwright.sync_api import sync_playwright
d,font=sys.argv[1:]
f=base64.b64encode(open(font,'rb').read()).decode()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome'); g=b.new_page()
    for n,w,h,svg in json.load(open(d+'/jobs.json')):
        g.set_viewport_size({'width':w,'height':h})
        g.set_content('<style>@font-face{font-family:Fredoka;src:url(data:font/woff2;base64,'+f+')}*{margin:0}body{background:transparent}svg{display:block}</style>'+svg)
        g.evaluate("document.fonts.load('700 50px Fredoka')"); g.screenshot(path=d+'/'+n+'.png',omit_background=True)
    b.close()
`);
// The shared browser lock is held for the drawing only, not for the clips.
execFileSync('flock', ['/tmp/claude-1000/kid-browser.lock', 'timeout', '120', 'nice', '-n', '15', process.argv[2] || path.join(os.homedir(), 'agents/malcolm/.venv/bin/python'), path.join(tmp, 'draw.py'), tmp, font], { stdio: 'inherit' });
for (const k of Object.keys(ACTORS)) ff('-i', path.join(tmp, `face-${k}.png`), '-quality', '86', path.join(out, `face-${k}.webp`));
const tunes = [[262, 330, 392, 523], [294, 370, 440, 587], [330, 392, 494, 659], [220, 262, 330, 440], [349, 440, 523, 698], [196, 247, 294, 392], [262, 262, 262, 262]];
Object.keys(FILMS).forEach((k, n) => {
  ff('-i', path.join(tmp, `poster-${k}.png`), '-quality', '84', path.join(out, `poster-${k}.webp`));
  const who = people(k), LENGTH = 6, notes = tunes[n % tunes.length];
  const inputs = ['-loop', '1', '-framerate', '10', '-i', path.join(tmp, `scene-${k}.png`)];
  who.forEach((_, i) => inputs.push('-loop', '1', '-framerate', '10', '-i', path.join(tmp, `who-${k}-${i}.png`)));
  // Heads bob and drift, and a soft four-note tune goes round, so picture, sound and place in the film can all be checked.
  let chain = '', last = '0:v';
  who.forEach((p, i) => { chain += `[${last}][${i + 1}:v]overlay=x='${p.x.toFixed(0)}+14*sin(t*0.9+${i})':y='${(p.y + 14).toFixed(0)}-abs(12*sin(t*2.6+${i * 1.3}))'[v${i}];`; last = `v${i}`; });
  chain += `[${last}]drawbox=x=0:y=ih-8:w=iw:h=8:color=black@0.35:t=fill,drawbox=x=0:y=ih-8:w='8':h=8:color=white:t=fill,scale=480:270,format=yuv420p[v];`;
  const tone = `0.16*sin(2*PI*t*(${notes.map((f, i) => `${f}*eq(mod(floor(t*2),4),${i})`).join('+')}))*exp(-3*mod(t,0.5))`;
  chain += `aevalsrc='${tone.replaceAll(',', '\\,')}':s=44100:d=${LENGTH}[a]`;
  ff(...inputs, '-filter_complex', chain, '-map', '[v]', '-map', '[a]', '-t', String(LENGTH), '-c:v', 'libx264', '-profile:v', 'main', '-preset', 'veryfast', '-crf', '30', '-g', '10', '-c:a', 'aac', '-b:a', '32k', '-map_metadata', '-1', '-fflags', '+bitexact', '-movflags', '+faststart', path.join(out, `${k}.mp4`));
});
rmSync(tmp, { recursive: true, force: true });
