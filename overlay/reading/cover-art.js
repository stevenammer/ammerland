// The painted cover and page pictures for the books on her library shelf.
(function (root) {
  const cham = (x, w, y, more) => ['who-chameleon', x, w, y, more];
  const right = { flip: true }, blue = { hue: 190 }, green = { hue: 95 };
  // Cover first, then one picture for each page.
  const BOOKS = {
    'chameleons-and-color': ['#2f6b4f', ['place-jungle', [cham(4, 92, 14)]],
      ['place-jungle', [cham(30, 40, 6)]], ['place-forest', [cham(12, 38, 6), ['who-butterfly', 66, 13, 52]]], ['place-jungle', [['who-girl', 14, 17, 2], ['thing-telescope', 33, 16, 24, right], cham(58, 34, 6)]]],
    'robo-and-the-supply-swap': ['#35608f', ['place-cabin', [['who-robot', 14, 72, 6, blue]]],
      ['place-cabin', [['who-robot', 22, 22, 3, blue], ['thing-chest', 48, 22, 3]]], ['place-cabin', [['who-robot', 36, 22, 3, blue], ['who-girl2', 18, 14, 2], ['who-boy2', 62, 13, 2]]], ['place-mountain', [['who-robot', 18, 22, 3, blue], ['thing-car', 50, 26, 4]]]],
    'rounding-robot-club': ['#8a5a2b', ['place-city', [['who-robot', -4, 60, 14], ['who-robot', 44, 60, 3, blue]]],
      ['place-city', [['who-robot', 16, 21, 3], ['thing-present', 41, 19, 3], ['who-robot', 64, 21, 3, blue]]], ['place-classroom', [['who-robot', 28, 21, 3], ['who-robot', 54, 21, 3, blue]]], ['place-classroom', [['who-robot', 24, 21, 3], ['who-robot', 47, 21, 3, green], ['thing-rocket', 72, 14, 4]]]],
    'the-chameleon-dance': ['#4b4a86', ['place-nightforest', [cham(6, 86, 10), ['who-butterfly', 52, 34, 58]]],
      ['place-forest', [cham(18, 40, 5), ['thing-map', 62, 20, 6]]], ['place-pond', [cham(16, 38, 4), ['who-butterfly', 60, 14, 46]]], ['place-nightforest', [cham(22, 38, 5), ['who-butterfly', 58, 14, 40], ['thing-lantern', 76, 12, 5]]]],
    'the-missing-game-piece': ['#7a3b4b', ['place-library', [['who-girl2', 2, 50, 3], ['who-boy', 48, 48, 3]]],
      ['place-library', [['who-boy2', 24, 13, 2], ['who-girl', 42, 13, 2], ['who-boy', 60, 13, 2]]], ['place-library', [['who-girl2', 30, 13, 2], ['thing-ball', 47, 10, 3, { hue: 40 }], ['who-boy', 60, 13, 2]]], ['place-library', [['who-girl2', 18, 13, 2], ['who-boy', 35, 13, 2], ['who-girl', 52, 13, 2], ['who-boy2', 69, 13, 2]]]],
    'the-slime-cats-color-quest': ['#6a3f7d', ['place-cave', [['who-kitten', -2, 58, 12, green], ['who-kitten', 42, 58, 2]]],
      ['place-cave', [['who-kitten', 26, 20, 3, green], ['who-kitten', 52, 20, 3]]], ['place-garden', [['who-kitten', 22, 20, 3, green], ['thing-star', 45, 11, 6], ['who-kitten', 59, 20, 3]]], ['place-nightforest', [['who-kitten', 20, 20, 3, green], ['who-kitten', 42, 20, 3], ['thing-moonface', 68, 11, 40], ['thing-star', 82, 9, 20]]]],
  };
  const CLOTH = ['#7a3b4b', '#2f5d62', '#4b4a86', '#8a5a2b', '#3f6b46'];
  const PLACES = ['place-treehouse', 'place-castle', 'place-meadow', 'place-mountain', 'place-autumn', 'place-clouds', 'place-island'];
  const sum = (text) => [...String(text)].reduce((n, c) => n + c.charCodeAt(0), 0);
  // A book she or a grown-up added gets its own cloth and a place, always the same one.
  const added = (name) => [CLOTH[sum(name) % 5], [PLACES[sum(name) % 7], []]];
  root.CoverArt = {
    BOOKS,
    cloth: (id, name) => (BOOKS[id] || added(name))[0],
    cover: (frame, id, name) => root.SceneArt.paint(frame, ...(BOOKS[id] || added(name))[1]),
    page: (frame, id, name, n) => {
      const book = BOOKS[id] || added(name);
      return root.SceneArt.paint(frame, ...(book.length > 2 ? book[2 + Math.min(n, book.length - 3)] : [book[1][0], [cham(30, 40, 5)]]));
    },
  };
})(window);
