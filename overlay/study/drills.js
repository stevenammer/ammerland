// Fresh numbers every time, made on the tablet. Each question has the same shape as a deck question.
const pick = (rnd, a, b) => a + Math.floor(rnd() * (b - a + 1));
const digit = (n, place) => Math.floor(n / place) % 10;

export const DRILLS = [
  { id: 'add', title: 'Add and trade', blurb: 'Big numbers, one place at a time.', make: add },
  { id: 'take', title: 'Take away', blurb: 'Trade a ten when you need more ones.', make: take },
  { id: 'round', title: 'Number neighbors', blurb: 'Which ten or hundred is closest?', make: round },
  { id: 'times', title: 'Times tables', blurb: 'Rows of dots you can count.', make: times },
];

function add(rnd) {
  const a = pick(rnd, 124, 579), b = pick(rnd, 118, 399), ones = digit(a, 1) + digit(b, 1);
  return { type: 'number', q: `${a} + ${b}`, answer: String(a + b), lesson: 'add',
    hint: `Start with the ones: ${digit(a, 1)} + ${digit(b, 1)}.`,
    idea: ones > 9 ? `${digit(a, 1)} + ${digit(b, 1)} makes ${ones} ones. Trade 10 of them for 1 ten and keep ${ones - 10}.` : `${digit(a, 1)} + ${digit(b, 1)} makes ${ones} ones. No trade needed there. Now add the tens.`,
    why: `${a} + ${b} = ${a + b}.`, practice: 'Add the ones first, then the tens, then the hundreds.' };
}
function take(rnd) {
  const a = pick(rnd, 321, 899), b = pick(rnd, 112, a - 105), short = digit(a, 1) < digit(b, 1);
  return { type: 'number', q: `${a} − ${b}`, answer: String(a - b), lesson: 'take',
    hint: `Look at the ones: ${digit(a, 1)} take away ${digit(b, 1)}. Are there enough?`,
    idea: short ? `${digit(a, 1)} ones is not enough to take away ${digit(b, 1)}. Trade 1 ten for 10 ones, so you have ${digit(a, 1) + 10}.` : 'There are enough ones. Take them away, then check the tens.',
    why: `${a} − ${b} = ${a - b}. You can check it: ${a - b} + ${b} = ${a}.`, practice: 'Check each place. If there are too few, trade one from the next place.' };
}
function round(rnd) {
  const place = rnd() < 0.6 ? 10 : 100;
  let n; do n = pick(rnd, 101, 989); while (n % place === 0);
  const min = Math.floor(n / place) * place, max = min + place, mid = min + place / 2, answer = n >= mid ? max : min;
  return { type: 'number', q: `Round ${n} to the nearest ${place === 10 ? 'ten' : 'hundred'}.`, answer: String(answer), lesson: 'round' + place,
    hint: `${n} sits between ${min} and ${max}.`, line: { min, max, midpoint: mid, value: n },
    idea: `Halfway between ${min} and ${max} is ${mid}. Is ${n} before it, or not?`,
    why: n === mid ? `${n} is exactly halfway, and halfway goes up: ${max}.` : `${n} is ${n > mid ? 'past' : 'before'} ${mid}, so it is closer to ${answer}.`, practice: 'Find the two neighbors, then the halfway number.' };
}
function times(rnd) {
  const a = pick(rnd, 2, 10), b = pick(rnd, 2, 10);
  return { type: 'number', q: `${a} × ${b}`, answer: String(a * b), lesson: 'times' + a, dots: { rows: a, across: b },
    hint: `Think of ${a} rows with ${b} in each row.`,
    idea: a > 2 ? `${a - 1} rows make ${(a - 1) * b}. Add one more row of ${b}.` : `It is ${b} + ${b}.`,
    why: `${a} × ${b} = ${a * b}, and ${b} × ${a} is the same.`, practice: `Count by ${b}s.` };
}

// Five different questions.
export function drillRound(id, rnd = Math.random) {
  const drill = DRILLS.find((d) => d.id === id), out = [], seen = new Set();
  while (drill && out.length < 5) {
    const q = drill.make(rnd);
    if (!seen.has(q.q)) { seen.add(q.q); out.push(q); }
  }
  return out;
}

// Her own spelling list: plain words, each once.
export function cleanWords(text) {
  const out = [];
  for (const raw of String(text || '').toLowerCase().replace(/[’`]/g, "'").split(/[^a-z'-]+/)) {
    const w = raw.replace(/^['-]+|['-]+$/g, '');
    if (w && w.length <= 24 && !out.includes(w)) out.push(w);
  }
  return out;
}
