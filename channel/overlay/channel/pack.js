// Turns something she made into a post, and talks to the app's one locked door. No page here uses the network itself.
(function (root) {
  const MOST = 6000000;
  const LINK = /https?:|www\.|\S@\S+\.\S|[a-z0-9-]{2,}\.(com|net|org|io|co|tv|me|app|gg|ly|be|us|uk|xyz|info|link|site|online|shop|biz|dev)\b/i;
  const door = root.DeviceChannel;
  const waiting = new Map();
  let ticket = 0;
  root.__channel = (n, status, text) => {
    const done = waiting.get(n);
    if (!done) return;
    waiting.delete(n);
    let out = {}; try { out = JSON.parse(text) || {}; } catch (e) {}
    done({ ok: status === 200, status, out });
  };
  const ask = (what, arg, on) => new Promise((resolve) => {
    if (!door) return resolve({ ok: false, status: 0, out: {} });
    const n = ++ticket;
    waiting.set(n, resolve);
    root.setTimeout(() => root.__channel(n, 0, ''), 120000);
    door.ask(n, what, String(arg == null ? '' : arg), !!on);
  });
  const none = { ready: false, paired: false, open: false, paused: false, drafts: [], outbox: [], replies: [], sent: [], why: {} };
  const parse = (text) => { try { return JSON.parse(text); } catch (e) { return null; } };
  const state = () => (door && parse(door.state())) || none;
  const item = (id) => (door ? parse(door.item(id)) : null);
  const reply = (id) => (door ? parse(door.reply(id)) : null);
  const seen = () => (door ? parse(door.seen() || 'null') : null);
  const newId = () => Array.from(root.crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
  const names = (list) => (list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1]);

  // The one line every Post button has above it.
  function who() {
    const feed = seen();
    if (state().paused) return 'Sharing is paused, so nobody sees it yet. It goes out when a grown-up turns sharing back on.';
    if (!feed) return 'Only the family a grown-up invited will see this.';
    if (!feed.people.length) return 'Nobody is on your channel yet. Whoever a grown-up invites later will see it.';
    return names(feed.people) + ' will see this, and anyone in the family a grown-up invites later. No strangers.';
  }

  // Everything she writes is plain words. Web addresses are caught here so she hears about it at once.
  const linked = (title, pages) => [title, ...pages.flatMap((p) => [p.text, ...(p.choices || []).map((c) => c.label)])].some((t) => LINK.test(t || ''));
  function pack(kind, title, pages, more) {
    return JSON.stringify({ v: 2, kind, title: String(title || '').trim().slice(0, 120), at: Date.now(), pages, ...more });
  }
  const big = (text) => new TextEncoder().encode(text).length > MOST;
  // Kept on the tablet only. Returns its id, or ''.
  function draft(kind, title, pages, more) {
    const text = pack(kind, title, pages, more);
    return big(text) ? '' : door.draft(text);
  }
  // Out it goes: 'ok', or why it stayed a draft.
  function post(id, kind, title, pages, more) {
    if (!state().paired) return 'off';
    if (linked(title, pages)) return 'link';
    const text = pack(kind, title, pages, more);
    if (big(text)) return 'big';
    if (!door.publish(id, text)) return 'full';
    ask('send');
    return 'ok';
  }
  // Straight from a game: kept as a draft first, so nothing is lost if posting can't happen.
  function share(kind, title, pages) {
    if (linked(title, pages)) return 'link';
    const id = draft(kind, title, pages);
    return id ? post(id, kind, title, pages) : 'full';
  }
  function say(where, text) {
    const words = String(text || '').trim();
    if (!words) return 'empty';
    if (LINK.test(words)) return 'link';
    if (!door.say(JSON.stringify({ id: newId(), ...where, text: words.slice(0, 200) }))) return 'off';
    ask('send');
    return 'ok';
  }
  const SAID = {
    ok: 'Posted! It is on its way to your family.',
    kept: 'Saved in your drafts. Only you can see it.',
    full: 'That could not be kept. The tablet may be full, or there are lots of drafts.',
    big: 'That one is too big to share.',
    link: "There's a web address in it. Take that out, then post it.",
    empty: 'Write something first.',
    off: 'It is safe in your drafts. A grown-up needs to connect your channel before you can post.',
  };
  const WHY = { link: SAID.link, picture: 'Pick the picture for the front again, then post it.', big: SAID.big, long: 'That episode is too long.', refused: 'Your channel could not take this one.' };
  const { picture, blank, book, sheet } = root.Craft || {};
  root.Channel = { ask, state, item, reply, seen, who, picture, blank, book, sheet, draft, post, share, say, names, pack, SAID, why: (w) => WHY[w] || WHY.refused, on: !!door };
})(window);
