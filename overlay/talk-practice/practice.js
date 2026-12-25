// Three pretend talks, played out as little scenes. The rules, the made-up lines and the
// safety pause live in purelogic.js. Nothing she types is kept, checked or sent.
import { SCENARIOS, SAFETY_MESSAGE, advance, createSession, partnerLine, partnerReply } from './purelogic.js';

const app = document.getElementById('app'), title = document.getElementById('title');
const { stage, picture } = window.FriendScenes;
let session = null, starter = '';

function node(tag, className, ...inside) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  el.append(...inside.filter(Boolean));
  return el;
}
function button(label, action, className = 'plain') {
  const el = node('button', className, label);
  el.type = 'button';
  el.addEventListener('click', action);
  return el;
}
const step = (action, input) => { session = advance(session, action, input).session; render(); };
const notNow = () => button('Not now', () => { starter = ''; step('skip'); });
function show(heading, ...parts) {
  title.textContent = heading;
  app.replaceChildren(...parts);
  scrollTo(0, 0);
}
const play = (scene, ...side) => node('div', 'play', scene, node('div', 'side', ...side));
// "Riley (a pretend practice partner) asks: ‘Hi!’" becomes a name over the words they say.
function spoken(line) {
  const m = /^(.*?)[:,]\s*‘(.*)’$/s.exec(line);
  return m ? [m[1], m[2]] : ['', line];
}

function home() {
  const wall = node('div', 'wall few');
  for (const scene of Object.values(SCENARIOS)) {
    wall.append(button('', () => { session = createSession(scene.id); starter = ''; render(); }, 'frame scene-card'));
    wall.lastChild.append(picture(scene.id), node('span', 'name', scene.title));
  }
  const more = document.getElementById('moreCard').content.firstElementChild.cloneNode(true);
  more.prepend(picture('Joining a Conversation'));
  wall.append(more);
  show('Friend Skills', wall, node('p', 'hello after', 'Pretend practice, just for fun. Nothing you type is sent or saved. Please don’t use real names. You can stop anytime or ask a grown-up to help.'));
}

function choose() {
  const scene = SCENARIOS[session.scenarioId];
  const starters = scene.starters.map((line) => {
    const pick = button(line, () => {
      starter = starter === line ? '' : line;
      for (const b of starters) b.setAttribute('aria-pressed', String(b.textContent === starter));
    }, 'starter-choice');
    pick.setAttribute('aria-pressed', String(line === starter));
    return pick;
  });
  show(scene.title, play(stage(scene.id, ['', scene.setup]),
    node('p', 'goal', scene.goal),
    scene.safety && node('p', 'story', 'You are practicing how to get adult help. You are not responsible for stopping or fixing the unkind behavior.'),
    node('h2', '', 'Pick some words, if you like'),
    ...starters,
    node('details', '', node('summary', '', 'Need a hint?'), node('p', '', scene.hint)),
    node('div', 'acts', notNow(), button('Try this scene', () => step('partner'), 'gold'))));
}

function partner() {
  const scene = SCENARIOS[session.scenarioId];
  const input = node('textarea', 'practice-input');
  Object.assign(input, { id: 'practice-answer', maxLength: 180, rows: 2, autocomplete: 'off', spellcheck: false });
  const label = node('label', '', 'What could you say? Type it, say it out loud, or leave it blank.');
  label.htmlFor = 'practice-answer';
  show('Your turn', play(stage(scene.id, spoken(partnerLine(session))),
    starter && node('p', 'goal', `You picked: “${starter}”`),
    node('section', 'card', label, input, node('p', 'small', scene.safety ? 'This is pretend, and nobody is listening. You can practice asking an adult for help. Don’t use real names or details.' : 'This is pretend, and nobody is listening. Don’t use real names or private details.')),
    node('div', 'acts', notNow(), button('Show the pretend reply', () => {
      const typed = input.value;
      input.value = '';
      starter = '';
      step('respond', typed);
    }, 'gold'))));
}

function reflect() {
  const scene = SCENARIOS[session.scenarioId];
  show('They answered', play(stage(scene.id, spoken(partnerReply(session))),
    node('section', 'card', node('p', '', scene.id === 'join' && session.variant === 1 ? scene.refusalFeedback : scene.feedback), node('p', 'small', 'No grade. Your words were not checked. This is just practice.')),
    node('div', 'acts', button('Done for now', () => step('finish')), button('Try it another way', () => step('retry'), 'gold'))));
}

function safety() {
  show('Let’s pause', play(stage('pause'),
    node('section', 'card safety-card', node('p', '', SAFETY_MESSAGE), node('p', '', 'You can ask a trusted grown-up to stay with you. You do not have to tell this app anything more.')),
    node('div', 'acts', button('Not now', () => step('return'), 'gold'))));
}

function done() {
  show('Friend Skills', play(stage('done'),
    node('section', 'card done-card', node('h2', 'big', 'Thanks for practicing'), node('p', '', 'You can try a different pretend scene another time. There are no timers or grades.')),
    node('div', 'acts', button('Choose another scene', () => { session = null; starter = ''; render(); }, 'gold'))));
}

function render() {
  ({ choose, partner, reflect, safety }[session ? session.step : ''] || (session ? done : home))();
}
// The round button steps out of a scene first, then goes Home.
document.getElementById('back').addEventListener('click', (e) => {
  if (!session) return;
  e.preventDefault();
  session = null; starter = '';
  render();
});
render();
