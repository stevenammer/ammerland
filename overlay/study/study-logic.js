export function checkAnswer(question, answer) {
  const got = String(answer ?? '').trim().toLowerCase();
  const want = Array.isArray(question.answer) ? question.answer : [question.answer];
  return want.some((x) => String(x).trim().toLowerCase() === got || (typeof x === 'number' && Number(got) === x));
}
export function feedbackFor(question, right) {
  return right ? { title: 'You got it!', body: question.why || 'Nice careful thinking.' } : { title: `The answer is ${question.answer}.`, body: question.why || question.idea || 'Look at the hint, then try another one.' };
}
export function spellingDiff(word, value) {
  const want = String(word).toLowerCase(), got = String(value).trim().toLowerCase();
  return { correct: want === got, letters: [...want].map((ch, i) => ({ ch, ok: got[i] === ch })) };
}
