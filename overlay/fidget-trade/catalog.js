// Every toy the game has ever had. Ids are what saves remember, so they never change.
export const FIDGETS = [
  ['spinner-blue', 'Blue Spinner', '🔵', 'common'],
  ['spinner-red', 'Red Spinner', '🔴', 'common'],
  ['popit-rainbow', 'Rainbow Popper', '🌈', 'common'],
  ['cube', 'Fidget Cube', '🎲', 'common'],
  ['slime-green', 'Green Slime', '🟢', 'common'],
  ['squishy-star', 'Squishy Star', '⭐', 'rare'],
  ['putty-glitter', 'Glitter Putty', '✨', 'rare'],
  ['tangle-purple', 'Purple Tangle', '🟣', 'rare'],
  ['bubble-pop', 'Bubble Popper', '🫧', 'rare'],
  ['crystal-spinner', 'Crystal Spinner', '💎', 'epic'],
  ['glow-orb', 'Glow Orb', '🔮', 'epic'],
  ['holo-cube', 'Holo Cube', '🟨', 'epic'],
  ['golden-spinner', 'Golden Spinner', '🏆', 'legendary'],
  ['unicorn-slime', 'Unicorn Slime', '🦄', 'legendary'],
  ['dumpling-squish', 'Dumpling Squish', '🥟', 'common'],
  ['sushi-squish', 'Sushi Roll Squish', '🍣', 'rare'],
  ['boba-squish', 'Boba Bubble Cup', '🧋', 'rare'],
  ['mochi-squish', 'Mochi Cloud', '🍡', 'rare'],
  ['ice-cream-squish', 'Sparkle Ice Cream', '🍦', 'epic'],
  ['sky-bubble-pad', 'Sky Bubble Pad', '🔵', 'common'],
  ['sunset-bubble-pad', 'Sunset Bubble Pad', '🟠', 'rare'],
  ['grape-goo-ball', 'Grape Goo Ball', '🟣', 'common'],
  ['lime-goo-ball', 'Lime Goo Ball', '🟢', 'rare'],
  ['dna-snap-ball', 'DNA Snap Ball', '🧬', 'epic'],
  ['jiggly-glitter-blob', 'Jiggly Glitter Blob', '✨', 'epic'],
  ['plushie-keychain', 'Pocket Plush Keychain', '🧸', 'rare'],
  ['color-shift-orb', 'Color-Shift Orb', '🌈', 'epic'],
  ['pop-tube', 'Pop Tube', '🪗', 'common'],
  ['duck-squish', 'Mini Duck Squish', '🐤', 'common'],
  ['toast-foam', 'Slow-Rise Toast', '🍞', 'rare'],
  ['berry-foam', 'Slow-Rise Berry', '🍓', 'rare'],
  ['panda-foam', 'Slow-Rise Panda', '🐼', 'epic'],
  ['galaxy-goo-ball', 'Galaxy Goo Ball', '🌌', 'legendary'],
  ['rainbow-mochi', 'Rainbow Mochi Gem', '🌟', 'legendary'],
  ['spinner-neon', 'Neon Green Spinner', '💚', 'common'],
  ['spinner-galaxy', 'Galaxy Spinner', '🌌', 'rare'],
  ['popit-heart', 'Heart Popper', '💗', 'common'],
  ['popit-keychain', 'Pocket Popper Keychain', '🔑', 'common'],
  ['popit-unicorn', 'Unicorn Popper', '🦄', 'epic'],
  ['cube-infinity', 'Infinity Cube', '🧊', 'rare'],
  ['cube-wood', 'Wooden Click Cube', '🪵', 'rare'],
  ['tangle-neon', 'Neon Tangle', '🟢', 'common'],
  ['tangle-metallic', 'Metallic Tangle Jr', '⚙️', 'epic'],
  ['slime-butter', 'Butter Slime', '🧈', 'rare'],
  ['slime-cloud', 'Cloud Slime', '☁️', 'rare'],
  ['slime-crunchy', 'Crunchy Bead Slime', '🫘', 'epic'],
  ['slime-glow', 'Glow-in-the-Dark Slime', '🌟', 'legendary'],
  ['putty-magnetic', 'Magnetic Putty', '🧲', 'epic'],
  ['putty-colorchange', 'Color-Change Putty', '🎨', 'rare'],
  ['orb-plasma', 'Plasma Orb', '⚡', 'legendary'],
  ['orb-bouncy', 'Bouncy Light Orb', '🔆', 'rare'],
  ['orb-phoenix', 'Phoenix Fire Orb', '🔥', 'legendary'],
  ['bracelet-snap', 'Snap Bracelet Band', '📿', 'common'],
  ['bracelet-charm', 'Charm Fidget Bracelet', '💫', 'rare'],
  ['roller-marble', 'Marble Mesh Roller', '🔮', 'rare'],
  ['roller-gel', 'Gel Bead Roller', '🫧', 'common'],
  ['kaleido-mini', 'Mini Kaleidoscope', '🔯', 'epic'],
  ['tube-rainbow', 'Rainbow Pop Tube', '🌈', 'common'],
  ['tube-glitter', 'Glitter Pop Tube', '✨', 'rare'],
  ['noodle-stretch', 'Stretchy Noodle Ball', '🍜', 'common'],
  ['burger-squish', 'Squishy Burger', '🍔', 'rare'],
  ['donut-squish', 'Sprinkle Donut Squish', '🍩', 'rare'],
  ['timer-liquid', 'Liquid Motion Timer', '⏳', 'epic'],
  ['puzzle-twist', 'Twisty Brain Puzzle', '🧩', 'rare'],
  ['sand-kinetic', 'Kinetic Sand Tin', '🏖️', 'common'],
  ['jelly-cat', 'Jelly Cat Squish', '🐱', 'epic'],
  ['plush-dragon', 'Baby Dragon Plush Clip', '🐉', 'legendary'],
].map(([id, name, emoji, rarity]) => ({ id, name, emoji, rarity }));
export const FOOTPRINTS = {
    'spinner-blue': '1x1', 'spinner-red': '1x1', 'popit-rainbow': '2x2', 'cube': '1x1', 'slime-green': '1x1',
    'squishy-star': '1x1', 'putty-glitter': '1x1', 'tangle-purple': '2x1', 'bubble-pop': '1x2',
    'crystal-spinner': '2x1', 'glow-orb': '1x1', 'holo-cube': '2x2',
    'golden-spinner': 'L', 'unicorn-slime': '1x2',
    'dumpling-squish': '1x1', 'sushi-squish': '2x1', 'boba-squish': '1x2', 'mochi-squish': '1x1',
    'ice-cream-squish': '1x2', 'sky-bubble-pad': '2x1', 'sunset-bubble-pad': '2x1', 'grape-goo-ball': '1x1',
    'lime-goo-ball': '1x1', 'dna-snap-ball': '1x2', 'jiggly-glitter-blob': '2x2', 'plushie-keychain': '1x1',
    'color-shift-orb': '1x1', 'pop-tube': '1x2', 'duck-squish': '1x1', 'toast-foam': '1x1',
    'berry-foam': '1x1', 'panda-foam': 'L', 'galaxy-goo-ball': '2x2', 'rainbow-mochi': 'L',
    'spinner-neon': '1x1', 'spinner-galaxy': 'L', 'popit-heart': '2x1', 'popit-keychain': '1x1',
    'popit-unicorn': 'L', 'cube-infinity': '2x1', 'cube-wood': '1x1', 'tangle-neon': '2x1',
    'tangle-metallic': '2x1', 'slime-butter': '1x1', 'slime-cloud': '2x1', 'slime-crunchy': '2x2',
    'slime-glow': 'L', 'putty-magnetic': '1x1', 'putty-colorchange': '1x1', 'orb-plasma': '2x2',
    'orb-bouncy': '1x1', 'orb-phoenix': '2x2', 'bracelet-snap': '2x1', 'bracelet-charm': '2x1',
    'roller-marble': '1x1', 'roller-gel': '1x1', 'kaleido-mini': '1x1', 'tube-rainbow': '1x2',
    'tube-glitter': '1x2', 'noodle-stretch': '2x1', 'burger-squish': '1x1', 'donut-squish': '1x1',
    'timer-liquid': '1x2', 'puzzle-twist': '2x1', 'sand-kinetic': '1x1', 'jelly-cat': 'L',
    'plush-dragon': '2x2'
};

// What each toy is made of. It decides how it looks, squashes, rises and sounds.
const FOAM = ['toast-foam', 'berry-foam', 'panda-foam', 'dumpling-squish', 'mochi-squish', 'burger-squish', 'donut-squish', 'sushi-squish', 'squishy-star', 'duck-squish', 'slime-cloud', 'slime-butter', 'sand-kinetic', 'noodle-stretch'];
const GEL = ['jelly-cat', 'boba-squish', 'grape-goo-ball', 'lime-goo-ball', 'slime-green', 'slime-crunchy', 'slime-glow', 'unicorn-slime', 'glow-orb', 'color-shift-orb', 'orb-bouncy', 'roller-gel', 'roller-marble', 'timer-liquid', 'putty-colorchange', 'putty-magnetic'];
const GLITTER = ['jiggly-glitter-blob', 'putty-glitter', 'galaxy-goo-ball', 'rainbow-mochi', 'ice-cream-squish', 'orb-plasma', 'orb-phoenix', 'tube-glitter', 'crystal-spinner', 'spinner-galaxy', 'holo-cube'];
const PLUSH = ['plushie-keychain', 'plush-dragon'];
const MADE_OF_KIND = { squishy: 'foam', ball: 'gel', slime: 'gel', cube: 'rubber', plush: 'plush', orb: 'glitter', putty: 'gel', roller: 'gel', kaleido: 'glitter' };
export function madeOf(toy) {
  if (toy.custom) return MADE_OF_KIND[toy.category] || 'rubber';
  return FOAM.includes(toy.id) ? 'foam' : GEL.includes(toy.id) ? 'gel' : GLITTER.includes(toy.id) ? 'glitter' : PLUSH.includes(toy.id) ? 'plush' : 'rubber';
}

// Three packs. Each one shows everything that can be inside it.
export const PACKS = [
  { id: 'soft', name: 'Soft & Slow', made: ['foam', 'plush'], paper: ['#ff9cc4', '#ffd6e6', '#fff6e0'] },
  { id: 'jelly', name: 'Jelly & Glitter', made: ['gel', 'glitter'], paper: ['#3fb6ea', '#a8e8ff', '#ffe36e'] },
  { id: 'click', name: 'Pop & Twist', made: ['rubber'], paper: ['#8b5cf0', '#d6c2ff', '#ffd329'] },
];
export const inPack = (pack) => FIDGETS.filter((f) => pack.made.includes(madeOf(f)));

// What a toy is like, for friends who care about that sort of thing.
const FOOD = /dumpling|sushi|boba|mochi|ice-cream|toast|berry|burger|donut|noodle|butter/;
const TWISTY = /spinner|cube|tangle|puzzle|bracelet|kaleido|tube|roller|dna/, POPS = /popit|bubble|popper|pop-/, SPACE = /galaxy|orb|glow|plasma|star|holo|crystal|golden|metallic/;
export function likeness(toy) {
  const made = madeOf(toy), words = toy.custom ? toy.category : toy.id, out = [made];
  if (FOOD.test(words)) out.push('food');
  if (TWISTY.test(words)) out.push('twisty');
  if (POPS.test(words)) out.push('pops');
  if (SPACE.test(words)) out.push('space');
  if (/duck|panda|cat|dragon|unicorn|plush/.test(words)) out.push('animal');
  if (/rainbow|color|unicorn|sunset|kaleido/.test(words)) out.push('rainbow');
  return out;
}
