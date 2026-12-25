// A make-believe idea when the page looks blank. Nothing is typed, saved or sent.
(function (root) {
  const IDEAS = {
"journal": [
"If a spoon could talk, what would it complain about at breakfast?",
"Draw a door that only opens for very polite knock-knock jokes. What's behind it?",
"Invent a holiday for houseplants. How would everyone celebrate it?",
"Write a thank-you note from a sock to the shoe that carries it everywhere.",
"A cloud is feeling grumpy today. What silly thing could cheer it up?",
"Design a hat for a penguin who wants to look fancy at the beach.",
"What would a library whisper if it could talk after closing time?",
"Invent a sandwich with three ingredients that should never meet. Give it a brave name.",
"If bicycles could dream, what would they dream about on a rainy night?",
"Write a menu for a restaurant run entirely by frogs.",
"A robot learns to giggle. What joke finally makes it laugh?",
"Describe a treehouse with one room that's completely upside down.",
"Invent a sport that can only be played while hopping and humming.",
"What does the moon do on its day off? Draw or write the whole schedule.",
"Write a postcard from a goldfish who's visiting the ocean for the first time.",
"Design a backpack that carries snacks, silly notes, and one very small trumpet.",
"If shadows could swap places for a day, whose shadow would cause the most mischief?",
"Invent a new crayon color. What's it called, and what does it smell like?",
"A snowman wants a summer job. Write the world's funniest job application for it.",
"What would happen if all the chairs in a room started a dance party?",
"Write a weather report for a town where it rains popcorn on Tuesdays.",
"Design a tiny house for a ladybug who loves big parties.",
"If a kite could send a letter, who would it write to and what would it say?",
"Invent a machine that turns grumpy mornings into giggly ones. How does it work?",
"A pirate parrot has retired. What cozy hobby does it take up?",
"Describe a garden where the flowers tell jokes instead of blooming.",
"Write instructions for teaching a cat to play the drums, politely.",
"What treasure would a dragon keep if it collected silly things instead of gold?",
"Invent a board game where the pieces are snacks and nobody wants to win too fast.",
"If stars could play hide-and-seek, where would the sneakiest star hide?"
],
"book-maker": [
"Make a tiny book about a button that rolls away on a grand adventure.",
"Create a picture book where every page has one more duck than the page before.",
"Write and draw a field guide to imaginary bugs that live in a teapot.",
"Make a comic about a superhero whose only power is finding lost socks.",
"Build a book of maps for places that don't exist yet. Name every street something silly.",
"Create a recipe book for meals a friendly monster would cook.",
"Make a flip book of a frog learning to tap dance. It doesn't have to be perfect.",
"Write a story in exactly ten sentences, then draw one picture for each sentence.",
"Make a book where the hero is a very brave piece of toast.",
"Create a catalog of inventions that solve tiny problems, like itchy elbows.",
"Draw a book about a lighthouse that guides lost balloons home.",
"Make a mystery book where the missing thing is a single giggle.",
"Write a book of interviews with talking furniture. The sofa has opinions.",
"Create a counting book that counts down from ten wiggly worms to one sleepy worm.",
"Make a book with a door on every page. What's behind the last one?",
"Write a guidebook for visiting the moon on a budget of three cookies.",
"Draw a story about a raincoat that wants to be a superhero cape.",
"Make a book where the words get bigger whenever the character shouts. Keep the shouting friendly.",
"Create a book of silly laws for a town run by owls.",
"Write a story backwards, starting with the happiest ending you can imagine.",
"Make a picture book about a seed that's nervous about growing. Cheer it on.",
"Build a book shaped like a house, with a story in every room.",
"Create a book of postcards from a traveling teacup.",
"Write a book where each chapter title is a sound, like boing, splish, and ta-da.",
"Make a book about a band of vegetables rehearsing for a big concert.",
"Draw a book about a bridge that tickles everyone who crosses it.",
"Create a joke book where every joke is told by a different animal.",
"Make a book with no words at all, just pictures that tell a funny story.",
"Write a book about a library book that wants to be read out loud in a silly voice.",
"Create the first page of a book you'd love to find in a treasure chest.",
"Start your story like this: The toaster dinged, and out popped a tiny map instead of toast.",
"Start your story like this: Nobody expected the garden gnome to win the dance contest, but...",
"Start your story like this: On the morning the puddles turned purple, Milo the mouse packed a very small bag.",
"Start your story like this: The elevator stopped between floors, and someone inside started humming a mystery tune.",
"Start your story like this: It was a perfectly ordinary Tuesday until the mailbox began to giggle.",
"Start your story like this: The lighthouse keeper found a note in a bottle that simply said, \"Nice hat.\"",
"Start your story like this: Every clock in the town struck thirteen, and the baker just shrugged.",
"Start your story like this: The smallest dragon in the valley was afraid of birthday candles, so...",
"Start your story like this: A mysterious set of footprints led from the kitchen straight to the cookie jar, then vanished.",
"Start your story like this: The library's oldest book sneezed, and all the bookmarks jumped.",
"Start your story like this: When the kite finally came down, it was carrying a tiny brass key.",
"Start your story like this: The robot vacuum had one secret: it collected lost puzzle pieces and built something at night.",
"Start your story like this: Somewhere under the stairs, a door appeared that hadn't been there at breakfast.",
"Start your story like this: The penguins had practiced their parade for weeks, but the band was running late.",
"Start your story like this: A single snowflake landed on the windowsill and refused to melt.",
"Start your story like this: The treehouse club had one rule: no boring snacks allowed.",
"Start your story like this: Captain Pickle set sail in a bathtub, looking for the legendary Isle of Bubbles.",
"Start your story like this: The moon looked closer than usual tonight, close enough to wave at.",
"Start your story like this: Inside the old piano, someone had hidden a whole tiny orchestra.",
"Start your story like this: The scarecrow's hat blew away, and every crow in the field offered to help find it.",
"Start your story like this: It started with a hiccup that made the teacups dance.",
"Start your story like this: The night train only stopped at stations that weren't on any map.",
"Start your story like this: The last slice of pie had a note under it: \"Save me for the hero.\""
]
};
  if (typeof module === 'object' && module.exports) { module.exports = IDEAS; return; }
  root.addEventListener('DOMContentLoaded', () => {
    const app = root.location.pathname.split('/')[1];
    const list = IDEAS[app];
    const anchor = root.document.querySelector(app === 'journal' ? '.mic-wrap' : '#newBookBtn');
    if (!list || !anchor) return;
    const bulb = app === 'journal' ? '' : '\u{1F4A1} '; // the journal draws its own
    const box = root.document.createElement('div');
    box.id = 'idea-box';
    box.style.cssText = 'margin:12px 0;text-align:center;color:#38245c';
    const button = root.document.createElement('button');
    button.type = 'button';
    button.textContent = bulb + 'Give me a make-believe idea';
    button.style.cssText = 'font:700 18px Fredoka,system-ui,sans-serif;min-height:56px;padding:8px 18px;border:3px solid #ffb000;border-radius:28px;background:#fff6cc;color:#38245c';
    const words = root.document.createElement('p');
    words.setAttribute('role', 'status');
    words.hidden = true;
    words.style.cssText = 'margin:10px 0 0;padding:14px;border-radius:18px;background:#fff;border:3px solid #ffd21f;font:700 19px/1.4 Fredoka,system-ui,sans-serif';
    // Every idea once, in a mixed order, before any repeats.
    let pile = [];
    button.addEventListener('click', () => {
      if (!pile.length) pile = [...list].sort(() => Math.random() - 0.5);
      words.textContent = pile.pop();
      words.hidden = false;
      button.textContent = bulb + 'Another idea';
    });
    box.append(button, words);
    if (app === 'journal') anchor.before(box); else anchor.after(box);
  });
})(this);
