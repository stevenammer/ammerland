(function () {
  const main = document.getElementById('main'), title = document.getElementById('title');
  const Art = window.FriendScenes;
  function node(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }
  function button(text, action, className) {
    const el = node('button', className, text);
    el.type = 'button';
    el.addEventListener('click', action);
    return el;
  }
  let open = false, wasAt = 0;
  function show(heading, parts, inside) {
    open = inside;
    title.textContent = heading;
    main.replaceChildren(...parts);
    scrollTo(0, inside ? 0 : wasAt);
  }
  document.getElementById('back').addEventListener('click', (e) => { if (open) { e.preventDefault(); list(); } });
  function list() {
    const wall = node('div', 'wall');
    for (const s of window.MORE_SCENES) {
      const b = button('', () => { wasAt = window.scrollY; play(s); }, 'frame row');
      if (Art) b.append(Art.picture(s.title));
      b.append(node('span', 'name', s.title));
      wall.append(b);
    }
    show('More pretend scenes', [node('p', 'hello', 'These people and moments are made up.'), wall], false);
  }
  function play(scene) {
    const alone = scene.speaker === 'You';
    const stage = Art ? Art.stage(scene.title, alone ? ['', scene.speakerLine] : [scene.speaker, scene.speakerLine]) : node('div', 'stage');
    const notice = node('p', 'card');
    notice.setAttribute('role', 'status');
    notice.hidden = true;
    const choices = [...scene.choices].sort(() => Math.random() - 0.5).map(([say, feedback]) => {
      const b = button(say, () => {
        for (const c of choices) c.classList.toggle('said', c === b);
        if (stage.talk) stage.talk('You', say, true);
        notice.textContent = feedback;
        notice.hidden = false;
        notice.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }, 'row');
      return b;
    });
    const side = node('div', 'side'), both = node('div', 'play');
    side.append(node('p', 'story', scene.setting), node('p', 'goal', scene.goal), node('h2', '', 'What could you say?'), ...choices, notice, button('More scenes', list, 'plain'));
    both.append(stage, side);
    show(scene.title, [both], true);
  }
  list();
})();
