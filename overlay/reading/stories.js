// The short stories as page-turn books, with questions to talk about at the back. Nothing is scored or saved.
(function () {
  const { el, button, sentences } = window.BookReader, pictures = window.BookPictures;
  const main = document.getElementById('main'), home = document.getElementById('home');
  // Cover first, then the pictures the story walks through.
  const ART = {
    'Pip and the Lost Button': 'who-mouse who-mouse place-garden who-mouse thing-flower',
    'Nina Fixes the Kite': 'thing-kite who-girl thing-tree who-grandpa thing-kite',
    'The Sleepy Train': 'thing-train thing-train place-mountain thing-sun thing-train',
    'Sam Shares the Umbrella': 'thing-umbrella thing-umbrella place-rainy who-boy',
    'Dot the Duck Learns to Swim': 'who-chick place-pond who-chick place-pond',
    'The Clock That Ticked Backwards': 'place-kitchen place-kitchen who-kitten who-grandma place-kitchen thing-sun',
    'Priya and the Paper Boat Race': 'thing-boat who-girl2 place-pond thing-boat place-meadow',
    'The Library Ladder': 'place-library place-library place-rainy who-whale thing-book',
    'Tomato Trouble': 'thing-flower who-boy place-garden who-girl2 place-garden thing-sun',
    'The Night the Stars Blinked': 'thing-star place-bedroom who-dad place-nightforest place-space thing-boat',
    'The Map in the Attic': 'thing-map thing-map thing-key place-autumn thing-chest thing-map',
    'The Robot Who Learned to Wait': 'who-robot place-classroom who-robot thing-house who-robot',
    'A Bridge of Books': 'thing-book place-mountain thing-book place-pond thing-lantern thing-book',
    'The Garden Contest': 'thing-flower place-garden who-bunny who-frog who-grandma thing-flower',
    'The Lighthouse Cat': 'who-kitten place-island who-kitten thing-lantern place-ship who-kitten',
    'The Hat That Barked': 'who-puppy place-livingroom who-boy2 who-puppy thing-heart',
    'Soup for a Snail': 'place-garden who-girl2 place-garden thing-flower who-girl2',
    'Pancake Cloud': 'who-dad who-dad place-kitchen who-girl thing-boat',
    'The Library Duck': 'thing-umbrella place-library who-boy place-library thing-book',
    'Mr. Buttons Gets a Haircut': 'thing-crown place-bedroom who-grandma who-girl thing-crown',
    'The Quiet Kazoo Band': 'who-bee who-boy2 place-bedroom who-girl2 who-bee thing-moonface',
    'The Map to Nowhere': 'thing-map thing-map who-girl place-garden thing-star thing-cookie',
  };
  const artFor = (title) => (ART[title] || 'thing-book place-meadow').split(' ');

  // About two sentences a page, so each page has room for big print.
  function split(text) {
    const pages = [];
    let line = '';
    for (const s of sentences(text)) {
      if (line && (line + s).length > 170) { pages.push(line.trim()); line = ''; }
      line += s;
    }
    if (line.trim()) pages.push(line.trim());
    return pages;
  }
  const painter = (art) => (frame) => pictures.show(frame, { pic: { lib: art } });

  function spec(story) {
    const parts = split(story.text), art = artFor(story.title).slice(1), pages = {};
    const total = parts.length + story.questions.length;
    parts.forEach((text, i) => {
      pages['p' + i] = { number: i + 1, text, paint: painter(art[Math.floor(i * art.length / parts.length)]), next: i + 1 < total ? (i + 1 < parts.length ? 'p' + (i + 1) : 'q0') : null };
    });
    story.questions.forEach(([ask, answer], i) => {
      pages['q' + i] = {
        number: parts.length + i + 1, heading: 'Think about it', text: ask, paint: painter(artFor(story.title)[0]),
        next: i + 1 < story.questions.length ? 'q' + (i + 1) : null,
        extra() {
          const box = el('div', 'answer'), reply = el('p', '', answer);
          reply.hidden = true;
          const peek = button('Show the answer', () => { reply.hidden = false; peek.hidden = true; }, 'btn paper peek');
          box.append(peek, reply);
          return box;
        },
      };
    });
    return { title: story.title, start: 'p0', pages };
  }

  function shelf() {
    main.hidden = false;
    main.replaceChildren(...[1, 2, 3].flatMap((level) => {
      const row = el('div', 'shelf');
      row.append(...window.SHORT_STORIES.filter((s) => s.level === level).map((story) => {
        const tome = button('', () => { main.hidden = true; home.hidden = true; window.BookReader.open(document.body, spec(story), () => { home.hidden = false; shelf(); }); }, 'tome row');
        const cover = el('div', 'picture');
        painter(artFor(story.title)[0])(cover);
        tome.style.setProperty('--cloth', ['#7a3b4b', '#2f5d62', '#4b4a86', '#8a5a2b', '#3f6b46'][window.SHORT_STORIES.indexOf(story) % 5]);
        tome.append(cover, el('span', 'name', story.title));
        return tome;
      }));
      return [el('h2', 'shelf-label', ['Short and sweet', 'A bit longer', 'Big reads'][level - 1]), row];
    }));
  }
  shelf();
  window.storySpec = spec;
})();
