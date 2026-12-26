const choices = (answer, other) => [...new Set([answer, ...other])].sort(() => Math.random() - .5);
export function prepareQuiz(deck) {
  return deck.cards.map(([front, back], i) => {
    const all = deck.cards.map((c) => c[1]);
    const answers = choices(back, all.filter((x) => x !== back)).slice(0, 3);
    return { type: 'choice', q: front, choices: answers, answer: answers.indexOf(back), hint: `Think about: ${front}.`, idea: back, why: back, steps: i ? [] : ['Read the question slowly.', 'Pick the answer that fits best.'] };
  });
}
export function flashcards(deck) { return deck.cards.map(([front, back]) => ({ front, back, ask: 'Tap to flip it over.', emoji: '🦉' })); }
export function deckDrill(missed) { return { questions: missed.slice(0, 3) }; }
export function practiceNext(missed) { return missed.length ? ['Try the cards you missed once more.', 'Use a hint when you need one.'] : ['Try a new deck when you are ready.']; }
