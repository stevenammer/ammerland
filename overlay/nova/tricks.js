// What Nova can learn in the yard. The first ones are from her real class, word for word; the rest are for fun.
export const TRICKS = [
  { id: 'focus', word: 'Look!', name: 'Look', lesson: 'focus', pose: 'stand', hold: 2.2 },
  { id: 'sit', word: 'Sit!', name: 'Sit', lesson: 'sit', pose: 'sit', hold: 2.2 },
  { id: 'touch', word: 'Touch!', name: 'Touch', lesson: 'touch', pose: 'stand', hold: 2.2 },
  { id: 'wait', word: 'Wait…', name: 'Wait', lesson: 'wait', pose: 'sit', hold: 3.2 },
  { id: 'five', word: 'High five!', name: 'High five', pose: 'five', hold: 2.2 },
  { id: 'shake', word: 'Shake!', name: 'Shake', pose: 'shake', hold: 2.2 },
  { id: 'spin', word: 'Spin!', name: 'Spin', pose: 'stand', hold: 1.6 },
  { id: 'beg', word: 'Sit pretty!', name: 'Sit pretty', pose: 'beg', hold: 2.2 },
  { id: 'roll', word: 'Roll over!', name: 'Roll over', pose: 'belly', hold: 1.8 },
  { id: 'speak', word: 'Speak!', name: 'Speak', pose: 'stand', hold: 1.6 },
  { id: 'bow', word: 'Take a bow!', name: 'Take a bow', pose: 'bow', hold: 2.2 },
];
// How long she thinks before she does it: long at first, almost at once when she knows it by heart.
export const thinking = (level, r = Math.random()) => Math.max(0.35, 2.1 - level * 0.36) + r * 0.5;
// Yes in the first second is just right, later still counts, and nothing is ever taken away.
export const worth = (after) => (after <= 1 ? 2 : 1);
