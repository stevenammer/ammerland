import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { boot } from './parent-harness.mjs';

const require = createRequire(import.meta.url);
const S = require('../overlay/how-spell/match.js');
const words = require('../overlay/how-spell/words.js');
const src = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

// What a young writer puts, then what they meant.
const TABLE = `frend friend|becuz because|sed said|lafe laugh|elefant elephant|wuz was|uv of|skool school|wensday Wednesday|febuary February|bootiful beautiful|pepul people|enuf enough|thru through|nite night|luv love|cum come|sum some|wont want|wat what|wen when|hoo who|bekos because|frind friend|freind friend|littel little|appel apple|tabel table|brid bird|gril girl|hors horse|jup jump|goin going|lik like|hav have|giv give|mite might|rane rain|trane train|bote boat|kat cat|kitin kitten|pupy puppy|buny bunny|dinasor dinosaur|jiraf giraffe|zebru zebra|munky monkey|tigr tiger|lyon lion|fone phone|foto photo|nife knife|rite right|rong wrong|chrane train|jragon dragon|ynicorn unicorn|unacorn unicorn|prinses princess|mermade mermaid|ranbo rainbow|choklit chocolate|samwich sandwich|pasketti spaghetti|brekfist breakfast|favrit favorite|diffrent different|suprise surprise|sizzers scissors|libary library|tomorow tomorrow|yestrday yesterday|muther mother|bruther brother|sistr sister|granma grandma|bafroom bathroom|fank thank|wif with|dis this|dat that|teh the|howse house|flowr flower|clowd cloud|berthday birthday|crismas Christmas|halloeen Halloween|skard scared|hapy happy|exited excited|peese piece|pleez please|sory sorry|luk look|buk book|shooz shoes|sox socks|jamas pajamas|brella umbrella|hart heart|erth earth|wurld world|lisen listen|anser answer|qween queen|kween queen|chikin chicken|terdle turtle|buterfly butterfly|catapiller caterpillar|brella umbrella`;

test('real child misspellings find the word among four choices', () => {
  const rows = TABLE.split('|').map((r) => r.split(' '));
  assert.ok(rows.length >= 50);
  const missed = rows.filter(([typed, meant]) => !S.suggest(typed).includes(meant));
  assert.deepEqual(missed, []);
  const first = rows.filter(([typed, meant]) => S.suggest(typed)[0] === meant).length;
  assert.ok(first / rows.length >= 0.85, `${first} of ${rows.length} came first`);
});

test('the examples from the request come first', () => {
  for (const [typed, meant] of [['frend', 'friend'], ['becuz', 'because'], ['sed', 'said'], ['lafe', 'laugh'], ['elefant', 'elephant']]) assert.equal(S.suggest(typed)[0], meant);
});

test('nonsense gets no guess, and a choice is never more than four', () => {
  for (const typed of ['', 'xqzv', 'qqqqqqqqqq', '123']) assert.deepEqual(S.suggest(typed), []);
  assert.ok(S.suggest('cat').length <= 4);
});

// Scrambled (rot13) so the file itself stays clean.
const unscramble = (s) => s.replace(/[a-z]/g, (c) => String.fromCharCode((c.charCodeAt(0) - 97 + 13) % 26 + 97));
const BLOCKED = unscramble(`shpx shpxre shpxvat fuvg fuvggl ovgpu onfgneq nff nffubyr qvpx pbpx chffl phag gjng jnaxre cevpx fyhg juber fxnax
  avttre avttn snttbg snt qlxr ergneq fcvp puvax xvxr tbbx pbba genaal ubzb frk frkl cbea cbeab ahqr anxrq obbo obbof gvgf gvggvrf
  cravf intvan ohgg ohggubyr nahf cbbc crr cvff qnza qnzarq uryy penc ghea jgs fghcvq vqvbg qhzo xvyy xvyyrq qvr qrnq qrngu
  zheqre tha thaf oybbql fhvpvqr qeht qehtf orre jvar ibqxn jujvfxrl qehax fzbxr pvtnerggr incr encr obare ubeal frzra betnfz chor`).split(/\s+/)
  // Two ordinary words in that line are allowed: "turn" and campfire "smoke".
  .filter((w) => !['turn', 'smoke'].includes(w));

test('no rude or grown-up word is in the list', () => {
  const bare = new Set(words.map((w) => w.toLowerCase().replace(/[^a-z]/g, '')));
  assert.deepEqual(BLOCKED.filter((w) => bare.has(w)), []);
});

test('rude words and near misses are never suggested, typed or spoken', () => {
  for (const bad of BLOCKED) {
    for (const typed of [bad, bad + 's', bad.slice(0, -1), bad.replace(/[aeiou]/, 'u')]) {
      for (const found of [...S.suggest(typed), ...S.fromSpeech([typed, `how do you spell ${typed}`])]) assert.ok(!BLOCKED.includes(found.toLowerCase()) && words.includes(found), `${typed} -> ${found}`);
    }
  }
  assert.deepEqual(S.fromSpeech(['s***']), []);
});

test('what the microphone heard is matched to the list', () => {
  assert.equal(S.fromSpeech(['elephant'])[0], 'elephant');
  assert.equal(S.fromSpeech(['How do you spell friend'])[0], 'friend');
  assert.equal(S.fromSpeech(['ice cream'])[0], 'icecream');
  assert.ok(S.fromSpeech(['their']).includes('their'));
  assert.deepEqual(S.fromSpeech(null), []);
});

const files = () => {
  // A grown-up has already set a PIN, so no cover is up.
  const map = new Map([['parent.pin', 'h']]);
  return { map, put: (k, v) => (map.set(k, v), true), get: (k) => map.get(k) ?? null, remove: (k) => (map.delete(k), true), keys: () => JSON.stringify([...map.keys()]) };
};
// The real page with the real save and grown-up scripts, a fake voice and a fake ear.
function page({ ear, device = files(), store = {} } = {}) {
  const html = src('overlay/how-spell/index.html').match(/<body>[\s\S]*<\/body>/)[0].replace(/<script[\s\S]*?<\/script>/g, '');
  const said = [], heard = [];
  const env = boot({ page: '/how-spell/index.html', html, device, store, before: (w) => {
    if (ear !== null) w.DeviceListen = { available: () => ear !== false, start: () => heard.push('start'), finish: () => heard.push('finish'), stop: () => heard.push('stop') };
  } });
  env.window.SpeechSynthesisUtterance = function (text) { this.text = text; };
  env.window.speechSynthesis = { speak: (u) => said.push(u), cancel: () => {} };
  for (const f of ['words.js', 'match.js', 'page.js']) env.window.eval(src('overlay/how-spell/' + f));
  const $ = (s) => env.doc.querySelector(s);
  return {
    ...env, $, said, heard, device,
    type: (t) => { for (const c of t) $(`[data-key="${c}"]`).click(); },
    choice: (w) => $(`#choices [data-word="${w}"]`),
    hear: (m) => env.window.__heard(m),
    // Lets each line finish, so the next one is spoken.
    finish: () => { for (let i = 0; i < said.length; i++) said[i].onend(); },
  };
}

test('typing, choosing and hearing it spelled letter by letter, every time', () => {
  const p = page();
  p.type('sed');
  p.$('#find').click();
  p.choice('said').click();
  p.finish();
  assert.deepEqual(p.said.map((u) => u.text), ['said', 'S', 'A', 'I', 'D', 'said']);
  assert.equal(p.$('#letters').children.length, 4);
  for (const button of ['#choices [data-word="said"]', '#again']) {
    p.said.length = 0;
    p.$(button).click();
    assert.equal(p.said[0].text, 'said', button);
  }
});

test('my words are kept in both places, can be heard, and "Make it new" removes them', async () => {
  const p = page();
  p.type('frend');
  p.$('#find').click();
  p.choice('friend').click();
  p.$('#keep').click();
  assert.equal(p.get('kid.spell.words.v1'), '["friend"]');
  assert.equal(p.device.map.get('kid.spell.words.v1'), '["friend"]');
  for (let n = 0; n < 2; n++) {
    p.said.length = 0;
    p.$('#mine [data-word="friend"]').click();
    assert.equal(p.said[0].text, 'friend');
  }
  // After a restart it comes back from the app's files.
  assert.ok(page({ device: p.device }).$('#mine [data-word="friend"]'));
  assert.equal(await p.window.parentWipe(), true);
  assert.equal(p.get('kid.spell.words.v1'), null);
  assert.equal(p.device.map.has('kid.spell.words.v1'), false);
});

test('a damaged or tampered list shows nothing that is not a list word', () => {
  for (const saved of ['["zzz","friend"]', '{', '{"a":1}']) {
    const p = page({ store: { 'kid.spell.words.v1': saved } });
    assert.doesNotMatch(p.$('#mine').textContent, /zzz/);
  }
});

test('the mic button is hidden with no on-device recognition, and offered after a miss when there is', () => {
  for (const ear of [null, false]) assert.equal(page({ ear }).$('#mic').hidden, true);
  const p = page();
  assert.equal(p.$('#mic').hidden, false);
  p.type('xqzv');
  p.$('#find').click();
  assert.ok(p.$('#mic').classList.contains('offer'));
  assert.match(p.$('#msg').textContent, /mic/);
});

test('she speaks, gets list words to tap, and each tap says it', () => {
  const p = page();
  assert.deepEqual(p.heard, []);
  p.$('#mic').click();
  p.hear({ type: 'listening' });
  p.$('#mic').click();
  assert.deepEqual(p.heard, ['start', 'finish']);
  p.hear({ type: 'results', words: ['giraffe'] });
  p.choice('giraffe').click();
  assert.equal(p.said.at(-1).text, 'giraffe');
  assert.equal(p.window.localStorage.getItem('kid.spell.words.v1'), null);
});

test('permission says no, or nothing on the tablet can do it: the button goes away', () => {
  for (const type of ['denied', 'unavailable']) {
    const p = page();
    p.$('#mic').click();
    p.hear({ type });
    assert.equal(p.$('#mic').hidden, true, type);
  }
});

test('leaving or a time limit turns the mic off and drops a late answer', async () => {
  for (const leave of [(p) => p.show(false), (p) => p.doc.documentElement.append(Object.assign(p.doc.createElement('div'), { id: 'parent-cover' }))]) {
    const p = page();
    p.$('#mic').click();
    leave(p);
    await new Promise((r) => setTimeout(r, 0));
    assert.ok(p.heard.includes('stop'));
    p.hear({ type: 'results', words: ['giraffe'] });
    assert.equal(p.$('#choices').children.length, 0);
  }
});

test('native code only ever listens on the tablet and speaks with an offline voice', () => {
  const dir = 'android/app/src/main/java/org/effort/home/';
  const ear = src(dir + 'ListenBridge.java'), main = src(dir + 'MainActivity.java');
  assert.match(ear, /createOnDeviceSpeechRecognizer/);
  assert.doesNotMatch(ear + main, /createSpeechRecognizer|MediaRecorder|AudioRecord\b/);
  assert.match(main, /isNetworkConnectionRequired/);
  assert.match(main, /listener\.cancel\(\);\s+super\.onPause/);
  assert.match(src('overlay/shared/parent.js'), /DeviceListen\.stop/);
});
