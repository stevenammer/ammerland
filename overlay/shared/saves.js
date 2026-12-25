// Every save also goes to the app's own private files, written and read back before setItem returns.
// The WebView puts localStorage on disk later, so on its own it can lose the last few saves.
(function (root) {
  // Raw text is fine as it is. Something that starts like JSON and does not parse was cut short.
  function readable(value) {
    if (value == null) return false;
    if (!/^\s*[[{]/.test(value)) return true;
    try { JSON.parse(value); return true; } catch (e) { return false; }
  }
  const store = root.DeviceStore;
  const storage = root.localStorage, proto = root.Storage.prototype;
  const set = proto.setItem, remove = proto.removeItem, get = proto.getItem;

  // ---------- a save that will not open ----------
  // "Could not read it" must never look like "there is nothing there", or a game starts empty and saves over the good one.
  // A read that fails is tried again, then looked for in the private files. If it still will not open, nothing may be
  // written to that save until the next page, and she is told so with a way back.
  const stuck = new Set();
  const again = (work) => { for (let left = 3; ; left--) try { return work(); } catch (e) { if (left <= 1) throw e; } };
  // The grown-ups' play clock has its own rule for this: no reading means no play (parent.js).
  const guarded = (key) => !/^(parent\.|gone:|broken:|restore:|saves\.)/.test(key);
  // There is a file for it, but it did not open.
  const shut = (key) => !!(store && store.unreadable) && again(() => store.unreadable(key));
  function open(key) {
    let value = null, failed = null;
    try { value = again(() => get.call(storage, key)); } catch (e) { failed = e; }
    if (value != null) return value;
    if (!failed && !shut(key)) return null; // a normal first start
    if (store) try { value = store.get(key); } catch (e) { value = null; }
    if (value != null) return value;
    throw failed || new root.DOMException('not readable', 'NotReadableError');
  }
  proto.getItem = function (key) {
    if (this !== storage) return get.call(this, key);
    key = String(key);
    if (stuck.has(key)) throw new root.DOMException('not readable', 'NotReadableError');
    try { return open(key); } catch (e) {
      if (guarded(key)) { stuck.add(key); sorry(key); }
      throw e;
    }
  };
  // Every write asks this first. Reading it here also covers a game that saves without ever having looked.
  function allowed(key) {
    if (!guarded(key)) return true;
    if (!stuck.has(key)) try { open(key); return true; } catch (e) { stuck.add(key); sorry(key); }
    return false;
  }
  root.savesStuck = (key) => (key == null ? stuck.size > 0 : stuck.has(key));
  // Shared by every screen: worth a word, but not worth stopping her game.
  const SHARED = /^(wow\.|kid\.(coins|unlocks|taps|name|rewards)\b)/;
  function sorry(key) {
    const doc = root.document;
    // In the shop her purse and what she has bought are the whole point, so there it is worth stopping for.
    const shopping = /^\/shop\//.test(root.location.pathname) && /^kid\.(coins|unlocks)\b/.test(key);
    if (SHARED.test(key) && !shopping) { warn('Some of your things would not open. They are safe!'); return; }
    if (doc.getElementById('save-stuck')) return;
    const home = /^\/(index\.html)?$/.test(root.location.pathname), box = doc.createElement('div'), card = doc.createElement('div'), title = doc.createElement('b'), words = doc.createElement('p');
    box.id = 'save-stuck'; box.setAttribute('role', 'alertdialog'); box.setAttribute('aria-label', 'I couldn’t open your things');
    box.style.cssText = 'position:fixed;inset:0;z-index:2147483100;display:grid;place-items:center;padding:20px;background:#3b1f5ce0;font:600 21px/1.3 Fredoka,system-ui,sans-serif;color:#4a2350;text-align:center;user-select:none';
    card.style.cssText = 'max-width:460px;padding:30px 26px 26px;border-radius:34px;background:#fff8fc;box-shadow:0 0 0 7px #fff,0 9px 0 7px #e9b3cf';
    title.textContent = 'I couldn’t open your things'; title.style.cssText = 'display:block;font-size:30px;line-height:1.1;color:#e8457e';
    words.textContent = 'They’re still here and they’re safe. Let’s try one more time!'; words.style.cssText = 'margin:14px 0 20px';
    const button = (text, color, tap) => { const b = doc.createElement('button'); b.type = 'button'; b.textContent = text; b.style.cssText = `display:block;width:100%;min-height:64px;margin:12px 0 0;border:0;border-radius:22px;background:${color};color:#fff;font:700 23px Fredoka,system-ui,sans-serif`; b.onclick = tap; return b; };
    card.append(title, words, button('Try again', '#2f9e5c', () => root.location.reload()));
    // At home there is nowhere to go back to, so she can carry on; what would not open stays untouched.
    card.append(home ? button('Look around my room', '#7a4fd0', () => box.remove()) : button('Back to my room', '#7a4fd0', () => { root.location.href = '/index.html'; }));
    box.append(card);
    // What she does here is not a move in the game underneath.
    for (const kind of ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'click']) box.addEventListener(kind, (e) => e.stopPropagation());
    doc.documentElement.append(box);
  }

  // "Make it new". Everything goes except what a grown-up set up, so a new game's save is covered too.
  const KEEP = new Set(['parent.pin', 'parent.settings', 'parent.tries', 'parent.locked', 'kid.portal.pin.v1',
    'kid.reading.books.v1', 'kid.reading.rewards.v1', 'kid.reading.goals.v1', 'kid.reading.sound-muted.v1',
    'kid.rewards.fx.v1', 'wow.muted', 'kid.name']);
  // 'pending:<when>' until everything is gone, then 'done:<when>'.
  const MARK = 'parent.wiped';
  // 'gone:<key>' records a removal until that key is saved again.
  const GONE = 'gone:';
  // Coloring pages, the reading library, and the old dress-up game (which would be copied across again).
  const DATABASES = ['kid-coloring', 'kid-reading-library', '/userfs'];
  const mark = () => (store ? store.get(MARK) : storage.getItem(MARK)) || '';
  const names = () => Array.from({ length: storage.length }, (_, i) => storage.key(i));
  function note(value) {
    if (store && !store.put(MARK, value)) throw new Error('not saved');
    set.call(storage, MARK, value);
  }
  function wipe(when) {
    const gone = (key) => key !== MARK && !KEEP.has(key);
    if (store) for (const key of JSON.parse(store.keys()).filter(gone)) if (!store.remove(key)) throw new Error('not removed');
    for (const key of names().filter(gone)) remove.call(storage, key);
    // Some screens keep a second copy here (Christmas does).
    const session = root.sessionStorage;
    for (const key of Array.from({ length: session.length }, (_, i) => session.key(i))) {
      if (key !== 'parent.ok' && key !== 'saves.restored') remove.call(session, key);
    }
    // Never copy the old dress-up saves across again, even if their database could not be deleted.
    if (store) store.put('dress.imported', '1');
    set.call(storage, 'dress.imported', '1');
    // Asked for now, so these run before anything a later script opens.
    const idb = root.indexedDB;
    const drops = idb ? DATABASES.map((name) => new Promise((resolve) => {
      const request = idb.deleteDatabase(name);
      request.onsuccess = () => resolve(true);
      request.onerror = () => resolve(false);
    })) : [];
    // A failure is reported, not retried later: a retry would take what was made since.
    return Promise.all(drops).then((done) => { note('done:' + when); return done.every(Boolean); });
  }
  // Resolves true only when all of it is gone.
  root.parentWipe = () => {
    try {
      const when = String(Date.now());
      note('pending:' + when);
      return wipe(when).catch(() => false);
    } catch (e) { return Promise.resolve(false); }
  };

  // ---------- putting a backup back ----------
  // What a backup holds: everything of hers. Never a PIN, a token, the grown-up limits or this file's own notes.
  const JOURNAL = 'restore:';
  const hers = (key) => !/^(parent\.|gone:|broken:|restore:|saves\.)/.test(key) && !/(^|[.\-_])(pin|token|secret)([.\-_]|$)/i.test(key);
  const all = () => new Map(names().filter(hers).map((key) => [key, storage.getItem(key)]));
  // Makes her saves exactly these. Throws if one will not go in; the caller puts the old ones back.
  function swap(saves) {
    const next = new Map(Object.entries(saves).filter(([key, value]) => hers(key) && typeof value === 'string'));
    const have = new Set([...names(), ...(store ? JSON.parse(store.keys()) : [])].filter(hers));
    for (const key of have) {
      if (next.has(key)) continue;
      if (store && !(store.put(GONE + key, '1') && store.remove(key))) throw new Error('not removed');
      remove.call(storage, key);
    }
    // Shrinking ones first, so there is never more on the tablet than the larger of the two.
    const grows = ([key, value]) => value.length - (storage.getItem(key) || '').length;
    for (const [key, value] of [...next].sort((a, b) => grows(a) - grows(b))) {
      if (store && !store.put(key, value)) throw new Error('not saved');
      set.call(storage, key, value);
      if (store) store.remove(GONE + key);
    }
  }
  // The old and new saves both sit in the private files until it is finished, so a tablet that
  // dies half way ends up with one or the other, never a mixture.
  root.mySaves = {
    all, swap,
    begin(fresh, before) {
      if (!store) return true;
      const ok = store.put(JOURNAL + 'new', fresh) && store.put(JOURNAL + 'old', before) && store.put(JOURNAL + 'state', 'saves');
      if (!ok) this.end();
      return ok;
    },
    step(state) { if (store && !store.put(JOURNAL + 'state', state)) throw new Error('not saved'); },
    journal: (part) => (store ? store.get(JOURNAL + part) : null),
    end() { if (store) for (const part of ['state', 'new', 'old']) store.remove(JOURNAL + part); },
  };
  function finishRestore() {
    const state = store && store.get(JOURNAL + 'state');
    if (!state) return;
    // 'saves': nothing else had started yet. 'back': it failed and was being undone.
    if (state === 'saves') {
      try { swap(JSON.parse(store.get(JOURNAL + 'new')).saves); store.put(JOURNAL + 'state', 'pictures'); }
      catch (e) { store.put(JOURNAL + 'state', 'back'); }
    }
    if (store.get(JOURNAL + 'state') === 'back') swap(JSON.parse(store.get(JOURNAL + 'old')).saves);
    // The pictures are in a database, which cannot be finished before the page goes on.
    const script = root.document.createElement('script');
    script.src = '/shared/backup.js'; script.dataset.finish = '1';
    root.document.documentElement.append(script);
  }

  function warn(words) {
    const doc = root.document;
    if (doc.getElementById('save-warning')) return;
    const note = doc.createElement('div');
    note.id = 'save-warning';
    note.setAttribute('role', 'alert');
    note.textContent = words || 'That did not save. Ask a grown-up!';
    note.style.cssText = 'position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:2147483647;background:#fff;color:#8a1030;border:4px solid #8a1030;border-radius:16px;padding:10px 18px;font:700 20px system-ui;pointer-events:none';
    doc.documentElement.append(note);
    root.setTimeout(() => note.remove(), 5000);
  }

  // Finish a wipe that was cut off, before anything reads or copies the old saves.
  try {
    const now = mark();
    if (now.startsWith('pending:')) wipe(now.slice(8)).catch(() => {});
    else if (store && now && storage.getItem(MARK) !== now) {
      // The WebView never wrote the removal to disk. Its leftovers must not be copied back to the files.
      const kept = new Set(JSON.parse(store.keys()));
      for (const key of names()) if (!kept.has(key) && !KEEP.has(key)) remove.call(storage, key);
      set.call(storage, MARK, now);
    }
  } catch (e) { warn(); }
  // Without the app's private files (a plain browser) a save that will not open is still never written over.
  if (!store) {
    proto.setItem = function (key, value) {
      if (this === storage && !allowed(String(key))) { warn(); throw new root.DOMException('not saved', 'NotReadableError'); }
      return set.call(this, key, value);
    };
    proto.removeItem = function (key) { if (this === storage && !allowed(String(key))) { warn(); return; } remove.call(this, key); };
    return;
  }
  try { finishRestore(); } catch (e) { warn(); }

  // Bring back the good copies before any game reads its save. The first page after the app
  // starts trusts the files over the WebView; later pages only repair what is missing or broken.
  try {
    const cold = !root.sessionStorage.getItem('saves.restored');
    const kept = new Set(JSON.parse(store.keys()));
    for (const key of kept) {
      if (key.startsWith('broken:') || key.startsWith(JOURNAL)) continue;
      // Removed, but the WebView may not have written that to disk: do not copy it back.
      if (key.startsWith(GONE)) {
        if (!kept.has(key.slice(GONE.length))) remove.call(storage, key.slice(GONE.length));
        continue;
      }
      const good = store.get(key);
      let mine = null;
      try { mine = again(() => get.call(storage, key)); } catch (e) { continue; } // reading it later finds the file's copy
      if (good == null || good === mine) continue;
      // A damaged file never replaces anything: mend it from this copy, or keep it aside and say so.
      if (!readable(good)) {
        if (readable(mine)) store.put(key, mine);
        else { store.put('broken:' + key, good); warn('A save could not be opened. Ask a grown-up!'); }
        continue;
      }
      if (!(cold || !readable(mine))) continue;
      try { set.call(storage, key, good); } catch (e) { /* the file copy stays for next time */ }
    }
    // Saves from before this version, and anything broken with no good copy (kept aside, not lost).
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (kept.has(key)) continue;
      let value = null;
      try { value = again(() => get.call(storage, key)); } catch (e) { continue; }
      // Its file is there and will not open. Keep that file out of the way instead of writing over it.
      if (shut(key) && !store.aside(key)) continue;
      store.put(readable(value) ? key : 'broken:' + key, value);
    }
    root.sessionStorage.setItem('saves.restored', '1');
  } catch (e) { warn(); }

  // A save that cannot be confirmed fails out loud and leaves the last good copy in both places.
  proto.setItem = function (key, value) {
    if (this !== storage) return set.call(this, key, value);
    key = String(key);
    if (!allowed(key)) { warn(); throw new root.DOMException('not saved', 'NotReadableError'); }
    try {
      const before = storage.getItem(key);
      set.call(this, key, value);
      if (!store.put(String(key), String(value))) {
        if (before == null) remove.call(this, key); else set.call(this, key, before);
        throw new root.DOMException('not saved', 'QuotaExceededError');
      }
      if (store.get(GONE + key) != null) store.remove(GONE + key);
    } catch (e) { warn(); throw e; }
  };
  proto.removeItem = function (key) {
    if (this === storage) {
      if (!allowed(String(key)) || !store.remove(String(key))) { warn(); return; }
      store.put(GONE + key, '1');
    }
    remove.call(this, key);
  };
})(this);
