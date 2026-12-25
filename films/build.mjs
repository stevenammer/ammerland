// Adds the movie center to pages that are already built. build-www.mjs calls this only when FILMS=1,
// after everything else, so without the flag not one built byte changes.
import { cp, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const SAFE = `<meta http-equiv="Content-Security-Policy" content="default-src 'self' data: blob: 'unsafe-inline' 'unsafe-eval'; object-src 'none'; form-action 'self'; base-uri 'self'">\n<script src="/films/guard.js"></script>`;

export async function add(out) {
  const change = async (file, ...pairs) => {
    let text = await readFile(path.join(out, file), 'utf8');
    for (const [from, to] of pairs) {
      if (text.split(from).length !== 2) throw new Error(`${file} changed: check the movie center still fits (${from})`);
      text = text.replace(from, () => to);
    }
    await writeFile(path.join(out, file), text);
  };
  // The same guards and time limits, in the same order, as on every other page.
  const home = await readFile(path.join(out, 'index.html'), 'utf8');
  const shared = home.match(/<script src="\/shared\/(?:saves|parent-logic|parent|art|party|wow)\.js"><\/script>/g) || [];
  if (shared.length !== 6 || !shared[0].includes('saves') || !shared[2].includes('parent.js')) throw new Error('the shared scripts changed: check the movie center still loads the time limit first');
  await cp(path.join(here, 'overlay'), out, { recursive: true });
  await change('films/index.html', ['<!-- shared -->', shared.join('\n')]);
  // The home screen only learns how to ask whether there is anything to watch. No door is written into the page.
  const ready = '<script src="/films/logic.js"></script>\n<script src="/films/ready.js"></script>\n', first = '<script src="/shared/home.js"></script>';
  await change('index.html', home.includes(first) ? [first, ready + first] : ['</body>', ready + '</body>']);
  await change('ammerland/doors.js', ["href: '/my-channel/index.html' },", `href: '/my-channel/index.html' },
    { app: 'films', thing: 'tv', when: () => root.moviesReady(), href: '/films/index.html' },
    { app: 'films', name: 'trivia', when: () => root.moviesReady('trivia'), href: '/films/index.html#trivia' },`]);
  await change('shared/art.js', ['  window.ART = art;', `  art.films = ['Movie Night', '#c8203f', '#3a0f3c', ${JSON.stringify(await readFile(path.join(here, 'overlay/shared/pics/tile-films.svg'), 'utf8')).replace('<svg ', '<svg aria-hidden=\\"true\\" focusable=\\"false\\" ')}];\n  window.ART = art;`]);
  await change('parent/index.html', ['</body>', '<link rel="stylesheet" href="/films/grownup.css">\n<script src="/films/grownup.js"></script>\n</body>']);
  // No page may talk to anything but the app itself, even though the app now can.
  for (const file of await readdir(out, { recursive: true })) {
    if (!file.endsWith('.html') || file.includes('vendor/')) continue;
    const text = await readFile(path.join(out, file), 'utf8'), fenced = text.replace(/<head([^>]*)>/i, `<head$1>\n${SAFE}`);
    if (fenced === text) throw new Error(`${file} has no head`);
    await writeFile(path.join(out, file), fenced);
  }
}
