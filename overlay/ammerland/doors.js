// Every place she can go from her room, and which thing in the room opens it. The toy box lists them all.
(function (root) {
  // cut: show that thing's own painted picture in the toy box.
  // app: the name used in saves and pictures. thing: what she taps in the room (none: toy box only).
  const DOORS = [
    { app: 'fidget-trade', thing: 'shelf', href: '/fidget-trade/index.html#drawers' },
    { app: 'fidget-trade', name: 'swap', thing: 'swapboard', href: '/fidget-trade/index.html#trade' },
    { app: 'slime-maker', thing: 'slime', href: '/slime-maker/index.html' },
    { app: 'blocks', thing: 'blocks', href: '/blocks/index.html' },
    { app: 'hide3d', thing: 'chameleon', href: '/hide3d/index.html' },
    { app: 'dress-to-impress', thing: 'wardrobe', href: '/dress-to-impress/index.html' },
    { app: 'dress-to-impress', name: 'glam', thing: 'vanity', href: '/dress-to-impress/index.html#glam' },
    { app: 'reading', thing: 'bookcase', href: '/reading/index.html' },
    { app: 'book-maker', thing: 'desk', href: '/book-maker/index.html' },
    { app: 'coloring', thing: 'easel', href: '/coloring/index.html' },
    { app: 'how-spell', thing: 'letters', href: '/how-spell/index.html' },
    { app: 'typing', thing: 'typer', href: '/typing/index.html' },
    { app: 'study', thing: 'study', href: '/study/index.html' },
    { app: 'nova', thing: 'pup', href: '/nova/index.html' },
    { app: 'journal', thing: 'diary', href: '/journal/index.html' },
    { app: 'shop', cut: 'chest', idle: true, href: '/shop/index.html' }, // looking in the shop isn't playing: no quest star
    { app: 'talk-practice', href: '/talk-practice/index.html' },
    { app: 'chores', href: '/chores/index.html' },
    { app: 'schedule', href: '/schedule/index.html' },
    { app: 'room', href: '/room/index.html' },
    { app: 'decorate', pic: 'room', href: '/decorate/index.html' },
    { app: 'channel', thing: 'tv', href: '/my-channel/index.html' },
    // Movie Night joins here when it is built in (films/build.mjs), and shows only while there is something to watch.
  ];
  for (const d of DOORS) { d.name = d.name || d.app; if (d.name === 'swap' || d.name === 'glam') d.cut = d.thing; }
  if (typeof module === 'object' && module.exports) module.exports = DOORS; else root.DOORS = DOORS;
})(this);
