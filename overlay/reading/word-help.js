// What a word means, in words a child knows. For the books that ship with the tablet; nothing is looked up anywhere.
(function (root) {
  const MEANS = {
    lizard: 'A small animal with scales, four legs and a long tail.', special: 'Not like the others.', feature: 'A part of something that makes it stand out.', pattern: 'Shapes or colors that repeat.',
    simply: 'In an easy way.', copy: 'To make something look the same.', communicate: 'To share a message.', temperature: 'How hot or cold something is.', example: 'One thing that shows what you mean.',
    darker: 'Closer to black.', warmth: 'A nice, warm feeling.', blend: 'To mix in so it is hard to see.', surroundings: 'Everything around you.', exact: 'Just the same, with nothing different.', background: 'What is behind something.',
    movement: 'When something moves.', habit: 'Something you do again and again.', direction: 'The way something is going or facing.', notice: 'To see something and think about it.', sticky: 'It holds on to things that touch it.', insect: 'A small animal with six legs, like an ant.',
    scientist: 'A person who finds out how the world works.', careful: 'Taking your time so nothing goes wrong.', observation: 'Something you noticed by looking closely.', explain: 'To help someone understand.', photograph: 'A picture taken with a camera.', nearby: 'Close to here.', clue: 'Something that helps you find an answer.', question: 'Something you ask.',
    workshop: 'A room where people build and fix things.', bridge: 'Something you cross to get over water or a road.', kit: 'A set of parts for making something.', bolt: 'A metal pin that holds parts together.', washer: 'A small flat ring that goes under a bolt.', tray: 'A flat holder for carrying things.', beneath: 'Under.', workbench: 'A strong table for building things.', equal: 'The same amount.', value: 'How much something is worth.', trade: 'To swap one thing for another.', wobbling: 'Rocking from side to side.', label: 'A little sign that says what something is.', sort: 'To put things into groups.', celebrated: 'Did something fun because of good news.', parade: 'A line of people marching for fun.',
    tile: 'A flat square used to cover a floor or wall.', delivery: 'Something brought to your door.', round: 'To change a number to an easy one close by. It can also mean shaped like a ball.', nearest: 'The closest one.', halfway: 'Right in the middle.', estimate: 'A good guess about how many.', inventory: 'A list of everything you have.', carefully: 'Slowly, so nothing goes wrong.', rocket: 'A ship that flies to space.',
    fern: 'A green plant with leaves like feathers.', fork: 'A place where a path splits in two.', crowded: 'Very full.', thorny: 'Covered in sharp points.', vine: 'A long plant that climbs.', stream: 'A small river.', moth: 'An insect like a butterfly that flies at night.', fluttered: 'Moved its wings fast and lightly.', shifted: 'Changed a little.', costume: 'Clothes for pretending to be someone.', nervous: 'A bit scared or worried.', tucked: 'Put away in a snug place.', adventure: 'An exciting trip.', giant: 'Very, very big.',
    clatter: 'A lot of knocking sounds.', wooden: 'Made of wood.', planet: 'A big round world in space.', group: 'Some people or things together.', searched: 'Looked everywhere.', spotted: 'Saw.', nodded: 'Moved their head to say yes.',
    imaginary: 'Not real. You make it up in your mind.', supplies: 'Things you need for a job.', lab: 'A room for trying out science.', shimmered: 'Shone with soft, moving light.', puddle: 'A little pool on the ground.', chart: 'A picture that shows facts.', pretend: 'Make-believe.', jar: 'A glass pot with a lid.', arrow: 'A sign that points the way.', gust: 'A quick, strong wind.', flipped: 'Turned over.', beetle: 'An insect with a hard, shiny back.', snail: 'A slow little animal with a shell.', visitor: 'Someone who comes to see you.', grin: 'A big smile.', fresh: 'New.',
  };
  function find(word) {
    const w = String(word).toLowerCase().replace(/’/g, "'").replace(/'s$/, '').replace(/[^a-z]/g, '');
    return [w, w.replace(/s$/, ''), w.replace(/es$/, ''), w.replace(/ies$/, 'y'), w.replace(/ing$/, ''), w.replace(/ed$/, ''), w.replace(/d$/, '')].map((k) => (Object.hasOwn(MEANS, k) ? MEANS[k] : '')).find(Boolean) || '';
  }
  const muted = () => root.localStorage.getItem('wow.muted') === '1';
  // True when the word was said out loud.
  const say = (word) => !muted() && !!root.KidSpeech && root.KidSpeech.fallback(String(word), { rate: 0.8 });
  function show(word, box) {
    const p = root.document.createElement('p'), b = root.document.createElement('button');
    p.textContent = find(word) || 'Say it slowly, one part at a time. A grown-up can tell you what it means.';
    b.type = 'button'; b.className = 'btn gold'; b.textContent = muted() ? 'Sound is off' : 'Hear it again';
    b.disabled = muted();
    b.addEventListener('click', () => say(word));
    box.replaceChildren(p, b);
    say(word);
  }
  root.KidWordHelp = { find, say, show, muted, MEANS };
})(window);
