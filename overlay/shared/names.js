// What everything is called on screen. Saves never use these words, so a name can change without losing anything.
(function (root) {
  // "Sam's Room" when a grown-up typed a name, "My Room" when not.
  function names(me) {
    me = String(me || '').trim();
    const own = (thing) => (me ? `${me}${/s$/i.test(me) ? '’' : '’s'} ${thing}` : `My ${thing}`);
    return {
      world: 'Ammerland', home: own('Room'),
      reading: 'My Favorite Part of the Day', 'how-spell': 'How Do I Spell', hide3d: 'Hide and Seek', blocks: me ? `${me}Craft` : 'MyCraft',
      'dress-to-impress': 'Fashion Show', glam: 'Glam Station', 'fidget-trade': 'Fidget Collection', swap: 'Fidget Trading',
      coloring: me ? `Illustrated by ${me}` : 'Illustrated by Me', 'book-maker': me ? `Authored by ${me}` : 'Authored by Me', 'slime-maker': 'Slime Factory',
      journal: 'My Journal', chores: 'My Jobs', schedule: 'My Plans', room: 'Room Blitz', decorate: 'Decorate a Room', 'talk-practice': 'Friend Skills', nova: 'Pup Trainer', typing: 'Typing Academy',
      study: 'Brain Grower', shop: 'Treasure Chest', channel: 'My Channel', films: 'Movie Night', trivia: 'Movie Trivia', familytube: 'FamilyTube',
      clipboard: 'What Was I Supposed to Be Doing?', calendar: 'Calendar', chest: 'Treasure Chest', notebook: 'Dad, Can You...', toybox: 'Toy Box', money: 'Ammer Bucks',
    };
  }
  if (typeof module === 'object' && module.exports) { module.exports = names; return; }
  root.appNames = () => names(root.myName ? root.myName() : '');
})(this);
