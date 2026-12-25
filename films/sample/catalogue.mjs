// Writes catalogue.json for the pretend library. Every name, credit and "source" is made up.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ACTORS } from './art.mjs';
const S = 'Pretend Film Yearbook, page ', c = (actor, as, page, checked = true) => ({ actor, as, source: page ? S + page : '', checked });
const fact = (text, page, ask, checked = true) => ({ text, source: page ? S + page : '', checked, ...(ask ? { ask: { question: ask[0], right: ask[1], wrong: ask.slice(2) } } : {}) });
const film = (file, title, year, rating, about, cast, facts) => ({ file: file + '.mp4', poster: `poster-${file}.webp`, title, year, rating, minutes: 1, about, cast, facts });
const JUNO = 'juno-applewick', OTTO = 'otto-bramblefinch', MIMI = 'mimi-starfoxglove', THEO = 'theo-quillwhistle', DOT = 'dot-marigoldby', BAX = 'baxter-plumwobble';
export const catalogue = {
  v: 1,
  actors: Object.entries(ACTORS).map(([id, a]) => ({ id, name: a.name, picture: `face-${id}.webp`, facts: id === OTTO ? [fact('Otto baked real bread to get ready for The Moon Bakery.', 12)] : id === MIMI ? [fact('Mimi learned to row a boat for Captain Puddle.', 31), fact('Mimi is secretly a duck.', 0, null, false)] : [] })),
  films: [
    film('moon-bakery', 'The Moon Bakery', 2021, 'G', 'The moon is hungry, so Pip opens a bakery on it. Then the bread starts to float away.', [c(JUNO, 'Pip', 10), c(OTTO, 'Grandpa Crumb', 10), c(DOT, 'The Comet', 0, false)],
      [fact('The floating bread was made of painted sponge.', 11, ['What was the floating bread made of?', 'Painted sponge', 'Real toast', 'Paper plates']), fact('The moon set was as tall as a house.', 11, ['How tall was the moon set?', 'As tall as a house', 'As tall as a cat', 'As tall as a shoe']), fact('A baker says there is a secret sequel.', 0, ['Is there a sequel?', 'Yes', 'No'], false)]),
    film('robot-picnic', 'Robot Picnic', 2022, 'G', 'Bolt has never had lunch. Poppy plans him the best picnic ever, if the ants will share.', [c(THEO, 'Bolt', 14), c(MIMI, 'Poppy', 14)],
      [fact('Bolt’s antenna was a painted broom handle.', 15, ['What was Bolt’s antenna made from?', 'A broom handle', 'A spoon', 'A straw'])]),
    film('captain-puddle', 'Captain Puddle', 2023, 'G', 'It has rained for a week. Captain Puddle sails the street in a bathtub to find the sun.', [c(MIMI, 'Captain Puddle', 30), c(BAX, 'Splash', 30)],
      [fact('The umbrella sail was nine umbrellas sewn together.', 31, ['How many umbrellas made the sail?', 'Nine', 'Two', 'Fifty'])]),
    film('sock-mystery', 'The Great Sock Mystery', 2020, 'PG', 'Every left sock in town is gone. Detective Daisy Darn follows the fluff.', [c(DOT, 'Detective Daisy Darn', 21), c(THEO, 'Laundry Lou', 21)],
      [fact('The film used 412 socks.', 22, ['How many socks did the film use?', '412', '12', '5'])]),
    film('snow-dragon', 'Snow Day for Dragons', 2024, 'G', 'A baby dragon has never seen snow, and keeps melting it.', [c(JUNO, 'Hazel', 40), c(DOT, 'Winter', 40)],
      [fact('The snow was made from soap bubbles.', 41, ['What was the snow made from?', 'Soap bubbles', 'Sugar', 'Feathers'])]),
    film('tall-tree', 'Up the Very Tall Tree', 2025, 'PG', 'Three friends climb a tree so tall it has its own weather.', [c(BAX, 'Twig', 50), c(JUNO, 'Rosie', 50), c(OTTO, 'Old Mr. Bark', 50)], []),
    film('not-yet', 'Not Looked At Yet', 2025, 'G', 'Nobody has said yes to this one.', [c(THEO, 'The King', 60)], [fact('This must never show.', 60)]),
    { ...film('locked-lagoon', 'Locked Lagoon', 2019, 'G', 'A copy-locked film.', [], []), poster: '' },
    { ...film('grown-ups-only', 'Grown-Ups Only', 2019, 'R', 'Never offered, even to a grown-up on the tablet.', [], []), poster: '' },
  ],
};
if (process.argv[2] && process.argv[1] === fileURLToPath(import.meta.url)) writeFileSync(process.argv[2], JSON.stringify(catalogue, null, 2) + '\n');
