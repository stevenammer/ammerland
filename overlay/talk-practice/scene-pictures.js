// Which place and which made-up people stand in each pretend scene. She is always the girl in yellow.
(function (root) {
  const you = (x) => ['who-girl', x == null ? 12 : x, 22, 3];
  const girl2 = (x) => ['who-girl2', x, 17.5, 3], boy = (x) => ['who-boy', x, 18, 3], boy2 = (x) => ['who-boy2', x, 15.5, 3];
  const mom = (x) => ['who-mom', x, 17, 3], dad = (x) => ['who-dad', x, 28, 3], gran = (x) => ['who-grandma', x, 21, 3], pop = (x) => ['who-grandpa', x, 31, 3];
  const thing = (id, x, w, y) => ['thing-' + id, x, w, y];
  const SCENES = {
    friends: ['place-classroom', [you(14), thing('map', 41, 16, 4), boy(62)]],
    join: ['place-playground', [you(8), boy2(44), thing('ball', 62, 9, 3), girl2(74)]],
    adult: ['place-classroom', [you(14), gran(58)]],
    pause: ['place-livingroom', [gran(26), you(46)]],
    done: ['place-meadow', [you(20), ['who-chameleon', 48, 38, 4]]],
    'Ordering a Snack': ['place-city', [you(12), thing('cupcake', 42, 12, 4), dad(60)]],
    'Joining a Game': ['place-playground', [you(8), boy(46), girl2(68)]],
    'Saying No Kindly': ['place-bedroom', [you(14), thing('star', 40, 11, 5), boy2(64)]],
    'Asking a Teacher for Help': ['place-classroom', [you(14), thing('book', 40, 13, 4), gran(62)]],
    'Finding Help in a Store': ['place-library', [you(14), pop(58)]],
    'Borrowing a Pencil': ['place-classroom', [you(16), boy(60)]],
    'When a Friend Feels Sad': ['place-livingroom', [you(14), thing('teddy', 40, 14, 3), boy2(62)]],
    'Saying Sorry After a Bump': ['place-classroom', [you(16), thing('book', 42, 12, 3), girl2(60)]],
    'Asking for a Turn': ['place-playground', [you(16), boy(62)]],
    'When You Don\'t Like a Food': ['place-kitchen', [you(12), dad(58)]],
    'Asking for a Break': ['place-livingroom', [thing('balloon', 2, 14, 46), you(16), thing('cake', 41, 16, 3), dad(62)]],
    'When Words Feel Unkind': ['place-playground', [you(12), thing('ball', 42, 10, 3), boy2(64)]],
    'Asking to Sit Together': ['place-classroom', [you(14), thing('apple', 44, 10, 4), girl2(62)]],
    'Speaking Up About a Mistake': ['place-library', [you(14), thing('book', 41, 13, 4), gran(62)]],
    'Asking for Help at Home': ['place-bedroom', [you(16), dad(58)]],
    'Sharing an Idea in a Group': ['place-classroom', [you(8), girl2(42), boy(66)]],
    'Disagreeing With a Friend': ['place-bedroom', [you(14), thing('car', 38, 19, 4), boy(64)]],
    'Asking a Question at the Doctor': ['place-livingroom', [you(16), thing('teddy', 41, 13, 3), pop(58)]],
    'Thanking Someone Who Helped': ['place-city', [you(14), thing('book', 41, 13, 4), mom(64)]],
    'Joining a Conversation': ['place-meadow', [you(8), boy2(46), girl2(68)]],
  };
  // The picture, with one speech bubble at a time: hers on the left, theirs on the right.
  function stage(key, bubble) {
    const box = document.createElement('div'), art = document.createElement('div');
    box.className = 'stage';
    art.className = 'art';
    if (root.SceneArt && SCENES[key]) root.SceneArt.paint(art, ...SCENES[key]);
    box.append(art);
    box.talk = (who, words, mine) => {
      const old = box.querySelector('.bubble');
      if (old) old.remove();
      const b = document.createElement('div'), name = document.createElement('small'), said = document.createElement('p');
      b.className = 'bubble' + (mine ? ' mine' : who ? '' : ' tells');
      name.textContent = who; said.textContent = words;
      if (who) b.append(name);
      b.append(said);
      box.append(b);
    };
    if (bubble) box.talk(...bubble);
    return box;
  }
  function picture(key) {
    const art = document.createElement('span');
    art.className = 'art';
    if (root.SceneArt && SCENES[key]) root.SceneArt.paint(art, ...SCENES[key]);
    return art;
  }
  root.FriendScenes = { SCENES, stage, picture };
})(window);
