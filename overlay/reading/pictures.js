// The picture library and how a page's picture is put on screen. Shared by the story shelf and the book maker.
(function (root) {
  const SETS = {
 who: 'girl girl2 boy boy2 grandma grandpa mom dad wizard princess knight astronaut pirate superhero fairy dragon unicorn puppy kitten bunny fox bear panda owl frog turtle elephant giraffe lion monkey penguin whale octopus dino trex horse chick mouse hedgehog chameleon butterfly bee robot monster ghost alien snowman',
 thing: 'balloon present cake cupcake icecream pizza apple cookie key map chest crown wand book lantern umbrella kite ball teddy bike boat car train rocket balloonride house tree flower mushroom star heart rainbow sun moonface cloud egg shell pumpkin guitar telescope',
 place: 'meadow forest nightforest beach underwater space moon castle throne bedroom kitchen livingroom classroom library playground garden farm city mountain snow desert jungle cave island clouds treehouse pond volcano candyland ship carnival autumn rainy christmas cabin',
  };
  const WORDS = { girl2: 'girl', boy2: 'boy', trex: 't-rex', dino: 'dinosaur', nightforest: 'night forest', livingroom: 'living room', treehouse: 'tree house', candyland: 'candy land', icecream: 'ice cream', balloonride: 'hot air balloon', moonface: 'sleepy moon', underwater: 'under the sea', throne: 'castle hall', chest: 'treasure', mom: 'mom', dad: 'dad' };
  const list = Object.entries(SETS).flatMap(([kind, names]) => names.split(' ').map((key) => ({ id: kind + '-' + key, kind, name: WORDS[key] || key })));
  const known = new Set(list.map((a) => a.id));
  const url = (id) => '/reading/art/' + id + '.webp';

  function img(src, className, alt) {
    const el = document.createElement('img');
    el.className = className; el.alt = alt || ''; el.draggable = false; el.decoding = 'async'; el.src = src;
    return el;
  }
  // A page picture: a library place fills the frame, a friend or thing sits on a soft sky, a painting fills it.
  // Stickers lie on top, wherever she dragged them. `get` turns a drawing's id into its picture.
  function show(frame, page, book, get, legacy) {
    frame.replaceChildren();
    frame.style.background = '';
    frame.className = 'picture';
    const pic = page && page.pic;
    const stickers = (page && page.stickers && legacy && page.stickers) || [];
    const colour = page && /^#[0-9a-f]{6}$/i.test(page.backdrop) ? page.backdrop : '';
    if (pic && pic.lib && known.has(pic.lib)) {
      const thing = !pic.lib.startsWith('place-');
      if (thing) frame.classList.add('friend');
      frame.append(img(url(pic.lib), thing ? 'cut' : 'full', list.find((a) => a.id === pic.lib).name));
    } else if (pic && pic.draw && get && get(pic.draw)) {
      frame.append(img(get(pic.draw), 'full', 'My drawing'));
    } else if (stickers.length) frame.style.background = book.backdrop;
    else if (!colour) frame.classList.add('empty');
    if (colour) frame.style.background = colour;
    for (const st of stickers) frame.append(legacy(st));
    return frame;
  }
  const api = { list, url, show, known };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.BookPictures = api;
})(this);
