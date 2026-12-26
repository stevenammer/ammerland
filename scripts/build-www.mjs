// Builds www/ from the family web app. Offline apps only; names and outside links removed.
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = process.env.APP_SOURCE || path.join(os.homedir(), 'family-web-app');
const out = process.env.OUT || path.join(root, 'www');
const lite = process.env.LITE === '1'; // fallback gift build: hide and seek plus reading
const apps = (lite ? ['reading', 'hide-and-seek', 'spell', 'shared'] : ['reading', 'hide-and-seek', 'fidget-trade', 'coloring', 'slime-maker', 'book-maker', 'journal', 'chores', 'schedule', 'room', 'talk-practice', 'nova', 'spell', 'study', 'shared', 'shop/jokes.html']);
// CHANNEL=1 adds her family channel. Without it not one built file changes.
const channel = process.env.CHANNEL === '1';
if (channel && lite) throw new Error('the small build has no channel');
const skip = /(\/tests?(\/|$))|(\.(py|md|zip|import|mjs)$)|__pycache__|\/sw\.js$/;
const name = ['hai', 'ley'].join('');
const cap = name[0].toUpperCase() + name.slice(1);

// Code comments in the family app quote the grown-ups by name; none of that ships.
const grownUp = ['Ste', 'ven'].join('');

function clean(text) {
  return text
    .replace(/^[ \t]*\/\/.*\n/gm, '')
    .replace(/^([ \t]*)\/\*[\s\S]*?\*\//gm, '$1')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(new RegExp(`\\b${grownUp}(?! Wright)(['’]s)?\\b`, 'g'), 'a grown-up$1')
    .replace(new RegExp(`${cap}(['’]|\\\\'|&#39;|&rsquo;)s `, 'g'), 'My ')
    .replace(new RegExp(name.toUpperCase(), 'g'), 'KID')
    .replace(new RegExp(cap, 'g'), 'Kid')
    .replace(new RegExp(name, 'g'), 'kid')
    .replace(new RegExp(`(["'\`])/(${[...apps, 'dress-to-impress', 'shop'].join('|')})/(?=["'\`#?])`, 'g'), '$1/$2/index.html')
    .replace(/href="\/"/g, 'href="/index.html"')
    .replace(' Voice typing, when set up, uses the family server\'s local helper.', '')
    .replace(/Sample: 30 min extra screen time/g, '30 minutes of extra screen time');
}

// A change to a family-app page. If that page moves on, the build stops instead of quietly dropping it.
function swap(text, from, to) {
  if (!text.includes(from)) throw new Error('the family app changed: no longer found: ' + from);
  return text.replace(from, () => to);
}

// The channel's hooks into the pages. Each stops the build if the page it joins has changed.
function withChannel(file, text) {
  const patch = (from, to) => {
    if (text.split(from).length !== 2) throw new Error(`${file} changed: check the channel still fits (${from})`);
    text = text.replace(from, () => to);
  };
  const scripts = '<script src="/channel/pack.js"></script>\n<script src="/channel/share.js"></script>\n';
  if (file.endsWith('.html')) {
    // No page may talk to anything but the app itself, even though the app now can.
    text = text.replace(/<head([^>]*)>/i, `<head$1>\n<meta http-equiv="Content-Security-Policy" content="default-src 'self' data: blob: 'unsafe-inline' 'unsafe-eval'; object-src 'none'; form-action 'self'; base-uri 'self'">\n<script src="/channel/guard.js"></script>`);
    if (!text.includes('/channel/guard.js')) throw new Error(`${file} has no head`);
  }
  // My Channel's door in her room opens the family version.
  if (file === path.join('ammerland', 'doors.js')) patch("'/my-channel/index.html'", "'/channel/index.html'");
  if (file === path.join('parent', 'index.html')) patch('<script src="parent-page.js"></script>', '<link rel="stylesheet" href="/channel/grownup.css">\n<script src="parent-page.js"></script>\n<script src="/channel/pack.js"></script>\n<script src="/channel/grownup.js"></script>');
  if (['coloring/index.html', 'coloring/pages.html', 'dress-to-impress/index.html', 'my-channel/index.html'].includes(file)) patch('</body>', scripts + '</body>');
  return text;
}

async function walk(dir) {
  const files = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...await walk(full)); else files.push(full);
  }
  return files;
}

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
// Only committed files: private data, downloads and tool environments stay behind.
// Some restricted runners return the completed Git output alongside EPERM. It is
// still the exact tracked-file inventory, so use it rather than dropping the build.
let trackedText;
try { trackedText = execFileSync('git', ['-C', source, 'ls-files', '-z', '--', ...apps], { encoding: 'utf8' }); }
catch (error) { if (typeof error.stdout !== 'string' || !error.stdout) throw error; trackedText = error.stdout; }
const tracked = trackedText.split('\0').filter(Boolean);
for (const file of tracked) {
  if (skip.test('/' + file) || /(^|\/)\./.test(file)) continue;
  await mkdir(path.dirname(path.join(out, file)), { recursive: true });
  await cp(path.join(source, file), path.join(out, file));
}
await cp(path.join(root, 'overlay'), out, { recursive: true });
// The walk-around room uses the same shapes the bedroom pictures were painted from.
await mkdir(path.join(out, 'room3d/art'), { recursive: true });
for (const file of ['kit.js', 'models.js', 'layout.js']) {
  const code = await readFile(path.join(root, 'scripts/room-art', file), 'utf8');
  await writeFile(path.join(out, 'room3d/art', file), code.replaceAll('/overlay/hide3d/vendor/', '/hide3d/vendor/'));
}
if (channel) {
  await cp(path.join(root, 'channel/overlay'), out, { recursive: true });
  // The same code cuts an episode on the tablet and cleans it on the server.
  await cp(path.join(root, 'channel/server/webm.js'), path.join(out, 'channel/webm.js'));
}
if (lite) {
  await rm(path.join(out, 'dress-to-impress'), { recursive: true, force: true });
  for (const app of ['squish3d', 'fidget-trade', 'slime-maker']) await rm(path.join(out, app), { recursive: true, force: true });
  await rm(path.join(out, 'decorate'), { recursive: true, force: true });
  await rm(path.join(out, 'coloring'), { recursive: true, force: true });
  await rm(path.join(out, 'talk-practice'), { recursive: true, force: true });
  await rm(path.join(out, 'blocks'), { recursive: true, force: true });
  await rm(path.join(out, 'shop'), { recursive: true, force: true });
  await rm(path.join(out, 'how-spell'), { recursive: true, force: true });
  await rm(path.join(out, 'study'), { recursive: true, force: true });
  await rm(path.join(out, 'my-channel'), { recursive: true, force: true });
  const home = path.join(out, 'index.html');
  const page = await readFile(home, 'utf8');
  const keep = page.split('\n').filter((line) => !/^<a href="\/(?!reading\/|hide3d\/|hide-and-seek\/|parent\/)/.test(line));
  await writeFile(home, keep.join('\n'));
}

for (const file of await walk(out)) {
  if (!/\.(html|js|css|json|svg|webmanifest)$/.test(file) || file.includes('/vendor/')) continue;
  let text = clean(await readFile(file, 'utf8'));
  if (file.endsWith('.html')) {
    text = text
      .replace(/<link[^>]+href="https?:\/\/[^"]*"[^>]*>\s*/g, '')
      .replace(/<script[^>]+src="https?:\/\/[^"]*"[^>]*><\/script>\s*/g, '')
      .replace(/<script[^>]+src="\/find-phone\/[^"]*"[^>]*><\/script>\s*/g, '')
      // The small offline workers are not shipped, so no page asks for one.
      .replace(/(["'])serviceWorker\1 in navigator/g, 'false')
      .replace(/<head([^>]*)>/i, '<head$1>\n<script src="/shared/saves.js"></script>\n<script src="/shared/parent-logic.js"></script>\n<script src="/shared/parent.js"></script>\n<script src="/shared/voice-player.js"></script>\n<script src="/shared/names.js"></script>\n<script src="/shared/art.js"></script>\n<script src="/shared/party.js"></script>\n<script src="/shared/wow.js"></script>');
  }
  // Pictures for the jobs list.
  if (file.endsWith('chores/index.html')) {
    text = text.replace('</head>', '<script src="/shared/chore-pics.js"></script>\n</head>')
      // Nothing about days in a row until there are some.
      .replace('🔥 0 day streak', '🌱 Ready when you are').replace('"🔥 " + state.streak + " day streak"', 'state.streak > 1 ? "🔥 " + state.streak + " days in a row" : state.streak ? "🌟 All done once" : "🌱 Ready when you are"');
  }
  // Extra stories, scenes and ideas, each behind its own button.
  const door = (href, label) => `<a href="${href}" style="display:block;margin:10px 0;padding:16px;border-radius:22px;border:3px solid #38245c;background:#fff6cc;color:#38245c;font:800 19px system-ui;text-align:center;text-decoration:none">${label}</a>`;
  if (file.endsWith('reading/index.html')) {
    text = text.replace('<h2>Pick a book and read now</h2>', door('/reading/stories.html', '&#128218; Short stories') + '\n    <h2>Pick a book and read now</h2>');
    // Nothing here can add screen time, so the starting reward says who gives it. A reward a grown-up typed is never touched.
    text = swap(text, 'return [{ id: uid(), name: DEFAULT_REWARD_NAME,', 'return [{ id: uid(), name: "30 more minutes of screen time, if a grown-up says yes",');
    text = swap(text, 'The starter 30-minute reward costs', 'The app can\'t add screen time or hand out rewards: when one is earned, you give it. The starter 30-minute reward costs');
    text = swap(text, 'toast("Enjoy your reward!")', 'toast("Show a grown-up your ticket!")');
    // The starting reward was never written down, so a ticket for it was forgotten on the next visit.
    text = swap(text, 'state.claimed.push(r.id); save(K_STATE, state);', 'state.claimed.push(r.id); save(K_REWARDS, rewards); save(K_STATE, state);');
    text = swap(text, 'if (soundMuted ||', 'if (soundMuted || localStorage.getItem("wow.muted") === "1" ||');
    // The starter books' shelf names are for the app, not for her.
    text = text.replaceAll('quizEsc(b.title)', 'quizEsc(displayBookTitle(b))').replaceAll('textContent = b.title;', 'textContent = displayBookTitle(b);');
    text = swap(text, '"Quiz for " + b.title', '"Quiz for " + displayBookTitle(b)');
    text = swap(text, 'textContent = book.title;', 'textContent = displayBookTitle(book);');
    text = swap(text, '"! +" + b.points + " points" : "+" + b.points + " points!"', '"! +" + b.points + (b.points === 1 ? " point" : " points") : "+" + b.points + (b.points === 1 ? " point!" : " points!")');
    text = swap(text, 'function speak(word) {\n      try {', 'function speak(word) {\n      try {\n        if (localStorage.getItem("wow.muted") === "1") return;');
    text = text.replaceAll('button.textContent = "🔊 Hear it"', 'button.textContent = "Hear it"');
    text = text.replace(/(data-feeling="\w+">)[^A-Za-z<]+/g, '$1');
    // A quiz made here from a book's own words joins the others. A second copy of a book earns nothing new.
    text = swap(text, '  function syncSourceBooks() {', '  window.KidQuizShelf = {\n    has: function (title) { return !!quizFor(title); },\n    add: function (title, quiz) { QUIZZES[normTitle(title)] = quiz; renderAll(); },\n    read: function (title) { return books.some(function (b) { return normTitle(b.title) === normTitle(title) && state.readIds.indexOf(b.id) !== -1; }); }\n  };\n  function syncSourceBooks() {');
    text = swap(text, 'var alreadyRead = state.readIds.indexOf(b.id) !== -1;', 'var sameAs = quiz.sameAs && quiz.sameAs();\n    var alreadyRead = !!sameAs || state.readIds.indexOf(b.id) !== -1;');
    text = swap(text, '{ key: b.id }', '{ key: sameAs || b.id }');
    text = swap(text, 'if (passed) { bankBook(b,', 'if (passed && !sameAs) { bankBook(b,');
    // After a miss, the sentence it came from.
    text = swap(text, "        });\n        html += '</div>';\n      });\n      html += '<p style=\"text-align:center;font-weight:800", "        });\n        var proof = q.evidence || q.evidenceQuote;\n        if (!correct && proof) html += '<p class=\"proof\">The book says: ' + quizEsc(/[\u201c\"]/.test(proof) ? proof : '\u201c' + proof + '\u201d') + '</p>';\n        html += '</div>';\n      });\n      html += '<p style=\"text-align:center;font-weight:800");
    text = swap(text, '</head>', '<link rel="stylesheet" href="library-look.css">\n</head>');
    text = swap(text, '</body>', '<script src="/shared/scene-art.js"></script>\n<script src="cover-art.js"></script>\n<script src="quiz-maker.js"></script>\n<script src="library-look.js"></script>\n</body>');
  }
  if (file.endsWith('reading/reader.html')) {
    text = swap(text, 'Tap Start reading, or use the buttons below.', 'Tap any word to hear it.');
    text = swap(text, '>Start reading<', '>Listen to me read<');
    text = swap(text, '</head>', '<link rel="stylesheet" href="book.css">\n<link rel="stylesheet" href="reader-look.css">\n</head>');
    text = swap(text, '</body>', '<script src="/shared/scene-art.js"></script>\n<script src="cover-art.js"></script>\n<script src="word-help.js"></script>\n<script src="reader-look.js"></script>\n</body>');
  }
  // The read-along card: her own title for the book, and Mute means mute.
  if (file.endsWith(path.join('reading', 'read-along.js'))) {
    text = swap(text, 'els.title.textContent = book.title;', 'els.title.textContent = book.displayTitle || (document.getElementById("bookTitle") || {}).textContent || book.title;');
    text = swap(text, 'function speakWithBrowser(word) {', 'function speakWithBrowser(word) {\n      if (global.KidWordHelp && global.KidWordHelp.muted()) return;');
  }
  // Coins make a sound of their own, and Mute at Home covers it.
  if (file.endsWith(path.join('shared', 'rewards.js'))) {
    text = swap(text, 'String(window.KidCoins.balance())', 'window.KidCoins.shown()');
    text = swap(text, '</span><b>0</b>', '</span><b></b>');
    text = swap(text, 'if (!fx().sound) return;', 'if (!fx().sound || localStorage.getItem("wow.muted") === "1") return;');
  }
  if (file.endsWith(path.join('reading', 'reader.js'))) {
    text = swap(text, 'function showDictionaryProblem() {', 'function showDictionaryProblem() {\n    if (window.KidWordHelp) { window.KidWordHelp.show($("dictionaryWord").textContent, $("dictionaryBody")); return; }');
    text = swap(text, ': "Start reading"', ': "Listen to me read"').replaceAll('Tap Start reading when you want.', 'Tap Listen to me read when you want.');
    text = text.replaceAll('"▶ My pace"', '"▶ Play"').replaceAll('Tap My pace to continue', 'Tap Play to go on').replaceAll('use My pace', 'use Play');
    // Her own speed, and a whole line at a time when she asks for lines.
    text = swap(text, 'setPosition(position + 1, true);\n    }, 1200);', 'if (window.KidPace && window.KidPace.lines) { if (window.KidPace.due()) moveLine(1); } else setPosition(position + 1, true);\n    }, window.KidPace ? window.KidPace.ms : 1200);');
  }
  if (file.endsWith(path.join('reading', 'read-along.js'))) text = text.replaceAll('🎙️ Start listening', 'Start listening').replace('🔊 Help with this word', 'Help with this word');
  if (file.endsWith('journal/index.html') || file.endsWith('book-maker/index.html')) {
    text = text.replace('</head>', '<script src="/shared/ideas.js"></script>\n</head>');
  }
  text = text.replace(/https:\/\/oceanofpdf\.com\/?/g, '#').replace(/oceanofpdf(\.com)?/gi, 'the library');
  // The games call these to pay coins; the home server used to add them to each page.
  if (file.endsWith('.html') && /Kid(Rewards|Coins)\b/.test(text) && !text.includes('/shared/rewards.js')) {
    text = text.replace('<script src="/shared/wow.js"></script>', '<script src="/shared/wow.js"></script>\n<script src="/shared/coins.js"></script>\n<script src="/shared/jokes.js"></script>\n<script src="/shared/rewards.js"></script>');
  }
  if (file.endsWith(path.join('talk-practice', 'index.html'))) text = text.replace('<script src="/shared/wow.js"></script>', '<script src="/shared/wow.js"></script>\n<script src="/shared/coins.js"></script>');
  // Dress Up has its own look and sounds: no extra effects, so it opens as fast as it can.
  // The 3D squishy and slime games are the same: their own look, sounds and home button.
  if (/(dress-to-impress|fidget-trade|slime-maker|nova|room|decorate|coloring)\/(index|pages)\.html$/.test(file)) {
    text = text.replace(/<script src="\/shared\/(art|wow|party)\.js"><\/script>\n?/g, '');
  }
  // No network here: Spell it reads the word list that ships, and tapping a word in a book asks nobody.
  if (file.endsWith(path.join('reading', 'index.html'))) {
    text = text.replace('</head>', '<script src="/spell/spell.js"></script>\n<style>#kid-spell-host{display:none!important}</style>\n</head>');
  }
  // One currency with one name, whoever wrote the page.
  if (/[\\/]shared[\\/]rewards\.js$/.test(file)) {
    text = text.replace(/" coin" \+ \(info\.granted === 1 \? "" : "s"\)/, '" Ammer Buck" + (info.granted === 1 ? "" : "s")')
      .replace("That's lots of coins for today. Come back tomorrow for more coins!", "That's lots of Ammer Bucks for today. Come back tomorrow for more!")
      .replace('You already got coins for that today.', 'You already got Ammer Bucks for that today.')
      .replace('My coins. Open the shop.', 'My Ammer Bucks. Open the Treasure Chest.');
    // What didn't fit in today is on its way, and she is told so.
    const was = text;
    text = text.replace('capped: res.capped,', 'capped: res.capped, waiting: res.waiting,')
      .replace('if (info.capped) note =', 'if (info.waiting) note = info.waiting + " more tomorrow! You\'ve earned all of today\'s."; else if (info.capped) note =');
    if (text.split('waiting').length !== was.split('waiting').length + 4) throw new Error('rewards.js changed: check it still says what waits for tomorrow');
  }
  if (file.endsWith(path.join('shop', 'jokes.html'))) text = text.replace('&larr; Shop', '&larr; Treasure Chest');
  // A photo must pass a safety check on the home server before it can be used, so offline the page always says no.
  if (file.endsWith(path.join('coloring', 'index.html'))) {
    text = text.replace(/<a [^>]*href="\/coloring\/photo\.html"[^>]*>[\s\S]*?<\/a>\s*/g, '');
  }
  if (file.endsWith(path.join('reading', 'reader.js'))) {
    const lookup = 'function fetchDefinitions(word, signal) {';
    if (!text.includes(lookup)) throw new Error('the book dictionary changed: check it still stays offline');
    text = text.replace(lookup, `${lookup}\n    return Promise.resolve({ definitions: [], failed: true });`);
  }
  // The small build has no Story Maker, so the story shelf does not offer it.
  if (lite && file.endsWith(path.join('reading', 'stories.html'))) {
    text = text.replace(/<a class="btn" href="\/book-maker\/index\.html">[^<]*<\/a>/, '');
  }
  // "Add to my show" on the drawing pads and the dress-up stage.
  if (!lite && ['coloring/index.html', 'coloring/pages.html', 'dress-to-impress/index.html'].includes(path.relative(out, file))) {
    if (text.split('</body>').length !== 2) throw new Error(`${file} changed: check Add to my show still fits`);
    text = text.replace('</body>', '<script src="/my-channel/craft.js"></script>\n<script src="/my-channel/shows.js"></script>\n<script src="/my-channel/clip.js"></script>\n</body>');
  }
  if (channel) text = withChannel(path.relative(out, file), text);
  await writeFile(file, text);
}
console.log(`built ${(await walk(out)).length} files`);
// FILMS=1 adds the movie center. Without it nothing here runs and nothing built changes.
if (process.env.FILMS === '1') {
  if (lite) throw new Error('the small build has no movie center');
  await (await import('../films/build.mjs')).add(out);
}
