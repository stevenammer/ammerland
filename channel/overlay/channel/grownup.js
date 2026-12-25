// The grown-up's part of the channel, on the Grown-ups page behind the PIN: who is in the family, pausing
// everything, and taking things down. Posts, hearts and comments don't wait here. The PIN just typed is checked
// a second time by the app itself, and only that check opens the grown-up's key.
(function () {
  const C = window.Channel, door = window.DeviceChannel, $ = (id) => document.getElementById(id);
  if (!C || !door) return;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const button = (text, run, cls) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = run; return b; };
  const WORDS = { drawing: 'Drawing', book: 'Book', outfit: 'Outfit', note: 'Message', video: 'Video episode', voice: 'Voice episode' };
  const box = el('section'); box.id = 'channel'; box.hidden = true;
  $('limits').after(box);
  let review = null, said = '', sure = '', made = null, visit = 0;
  const open = new Set();

  let typed = '';
  $('gate').addEventListener('submit', () => { typed = $('pin').value; }, true);
  new MutationObserver(() => {
    const inside = !$('limits').hidden;
    if (inside === !box.hidden) return;
    visit++;
    if (!inside) { door.lock(); box.hidden = true; box.replaceChildren(); review = made = null; said = sure = ''; return; }
    const ok = door.unlock(typed); typed = '';
    box.hidden = false;
    if (!ok) { box.replaceChildren(el('h2', '', 'Family channel'), el('p', '', 'Locked after too many wrong PINs. Wait five minutes, then open this page again.')); return; }
    refresh();
  }).observe($('limits'), { attributes: true, attributeFilter: ['hidden'] });
  addEventListener('pagehide', () => door.lock());

  // "Make it new" also takes the drafts and copies kept on the tablet. What the family has is taken down below.
  const wipe = window.parentWipe;
  window.parentWipe = async () => { const cleared = door.clear(); const done = await wipe(); if (!box.hidden) draw(); return cleared && done; };

  function why(r) {
    if (r.status === -1) return 'Type the PIN again: leave this page and come back.';
    if (r.status === 0) return "The family server can't be reached. Nothing changed there.";
    if (r.status === 401) return r.out.error === 'code' ? 'That code did not work. Codes last 30 minutes and work once.' : 'The family server does not know this tablet. Connect it again below.';
    if (r.status === 429) return r.out.error === 'devices' ? 'They already have five devices. Remove and invite them again.' : 'Too many tries. Wait ten minutes.';
    if (r.out.error === 'name') return 'Someone already has that name, or an invite for it is waiting.';
    if (r.out.error === 'length') return 'Type a name, up to 30 letters.';
    return 'That did not work (' + r.status + ').';
  }
  async function act(what, arg, on, done) {
    const mine = visit, r = await C.ask(what, arg, on);
    if (mine !== visit) return r;
    sure = ''; said = r.ok ? done || '' : why(r);
    await refresh(true);
    return r;
  }
  async function refresh(keep) {
    const mine = visit;
    if (!keep) said = '';
    if (C.state().paired) {
      const r = await C.ask('review');
      if (mine !== visit) return;
      review = r.ok ? r.out : null;
      if (!r.ok && !said) said = why(r);
    }
    draw();
  }
  // A second tap on the same button, so nothing is removed by a slip.
  const twice = (id, first, second, run) => button(sure === id ? second : first, () => { if (sure === id) run(); else { sure = id; draw(); } }, sure === id ? 'stop' : '');
  function fold(name, title, ...inside) {
    const d = el('details'); d.open = open.has(name); d.append(el('summary', '', title), ...inside);
    d.addEventListener('toggle', () => { if (d.open) open.add(name); else open.delete(name); });
    return d;
  }
  async function invite(what, arg) {
    const mine = visit, r = await C.ask(what, arg);
    if (mine !== visit) return;
    made = r.ok ? r.out : null; said = r.ok ? '' : why(r);
    await refresh(true);
  }

  function draw() {
    const now = C.state(), out = [el('h2', '', 'Family channel')], status = el('p', 'status', said);
    status.setAttribute('role', 'status'); out.push(status);
    if (!now.ready) { box.replaceChildren(...out, el('p', '', 'This app was built without a family server.')); return; }
    if (!now.open) { box.replaceChildren(...out, el('p', '', 'Time ran out. Leave this page and type the PIN again.')); return; }
    if (now.paired) {
      const paused = now.paused || (review && review.paused);
      out.push(el('p', '', paused ? 'Sharing is PAUSED. The family sees nothing and nothing goes out.' : 'What gets posted goes straight to the people below. You don’t approve each thing; you can take anything down.'),
        paused ? button('Turn sharing back on', () => act('pause', '', false, 'Sharing is back on.'), 'yes') : button('Pause all sharing', async () => {
          const r = await act('pause', '', true, 'Paused.');
          if (!r.ok && r.status !== -1) { said = 'Nothing more leaves this tablet. The family server could not be told yet, so they can still see older posts until this tablet is online.'; draw(); }
        }, 'stop'));
    }
    if (review) {
      out.push(el('h3', '', 'Who is in the family'));
      if (!review.people.length) out.push(el('p', '', 'Nobody yet. Only people you invite here can see the channel.'));
      for (const p of review.people) {
        const card = el('article');
        card.append(el('b', '', p.name), el('p', '', p.devices ? 'Signed in on ' + (p.devices === 1 ? 'one device' : p.devices + ' devices') : 'Signed out'),
          twice('m' + p.id, 'Remove ' + p.name, 'Yes, remove. Their comments go too', () => act('revoke', p.id, false, p.name + ' is removed and signed out.')), button('Invite another device', () => invite('again', p.id)));
        out.push(card);
      }
      for (const i of review.invites) {
        const card = el('article');
        card.append(el('b', '', 'Invited: ' + i.name), el('p', '', 'Not used yet. Good until ' + new Date(i.expires).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }) + '.'), button('Cancel this invite', () => { if (made && made.id === i.id) made = null; act('uninvite', i.id, false, 'Cancelled.'); }));
        if (made && made.id === i.id) {
          const code = made.code.replace(/(.{4})(?=.)/g, '$1-'), show = el('div', 'code');
          show.append(el('p', '', 'Send this to ' + made.name + ' from your phone. It works once, and it’s only shown now.'), el('b', '', made.site), el('b', 'big', code));
          card.prepend(show);
        }
        out.push(card);
      }
      const name = el('input'); name.maxLength = 30; name.autocomplete = 'off'; name.setAttribute('aria-label', 'Name of the person to invite'); name.placeholder = 'Name, like Grandma';
      out.push(name, button('Invite someone', () => invite('invite', name.value), 'yes'));

      const about = (c) => { const p = review.posts.find((x) => x.id === c.post); return p ? ' on ' + (p.title || WORDS[p.kind] || 'a post') : ''; };
      if (review.posts.length) out.push(fold('posts', 'Take down a post', ...review.posts.map((p) => {
        const card = el('article');
        card.append(el('b', '', (WORDS[p.kind] || 'Post') + (p.title ? ': ' + p.title : '')), twice('p' + p.id, 'Take it down', 'Yes, delete it for everyone', () => act('removePost', p.id, false, 'Taken down and deleted.')));
        return card;
      })));
      if (review.comments.length) out.push(fold('comments', 'Take down a comment', ...review.comments.map((c) => {
        const card = el('article');
        card.append(el('b', '', c.from + about(c) + (c.held ? ' (not shown to anyone)' : '')), el('p', 'words', c.text), twice('c' + c.id, 'Take it down', 'Yes, delete it and its answers', () => act('removeComment', c.id, false, 'Taken down.')));
        return card;
      })));
    }
    const field = el('input'); field.maxLength = 12; field.autocapitalize = 'characters'; field.autocomplete = 'off'; field.setAttribute('aria-label', 'Connection code');
    const link = fold('link', now.paired ? 'Connection' : 'Connect this tablet', el('p', '', 'Type the 10 letter code from the family server.'), field,
      button('Connect', () => act('pair', field.value.toUpperCase().replace(/[^A-Z0-9]/g, ''), false, 'Connected.')));
    if (!now.paired) link.open = true;
    if (now.paired) link.append(twice('off', 'Disconnect this tablet', 'Yes, disconnect', () => { sure = ''; said = door.unpair() ? 'Disconnected.' : 'That did not work.'; review = made = null; draw(); }));
    out.push(link);
    box.replaceChildren(...out);
  }
})();
