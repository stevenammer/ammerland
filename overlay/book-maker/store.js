// The books she makes. One save per book and one per drawing, so a change writes only a little.
// The old Story Maker list is only ever read: an edited or thrown-away old book gets a new save that covers it.
(function (root) {
  const OLD = 'kids_book_maker_v1', BOOK = 'kid.books.v2.', PIC = 'kid.books.pic.';
  const uid = (start) => start + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
  const obj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const parse = (text) => { try { return JSON.parse(text); } catch (e) { return undefined; } };
  const names = (s) => Array.from({ length: s.length }, (_, i) => s.key(i));

  const page = (extra) => Object.assign({ id: uid('p'), text: '', pic: null }, extra);
  const good = (b, id) => obj(b) && b.id === id && Array.isArray(b.pages) && b.pages.length > 0
    && b.pages.every((p) => obj(p) && typeof p.id === 'string' && (p.choices === undefined || (Array.isArray(p.choices) && p.choices.every(obj))));

  // A book from before: six pages of words and stickers over one colour.
  function fromOld(o) {
    if (!obj(o) || typeof o.id !== 'string' || !Array.isArray(o.pages) || !o.pages.length) return null;
    return {
      v: 2, id: o.id, title: String(o.title || ''), done: o.status === 'published', old: true,
      backdrop: typeof o.backdrop === 'string' ? o.backdrop : '#fff3d6', made: o.created_at || '', updated: o.updated_at || '',
      pages: o.pages.map((p, i) => ({
        id: 'o' + i, text: String((p && p.text) || ''), pic: null,
        stickers: Array.isArray(p && p.stickers) ? p.stickers.filter(obj) : [],
      })),
    };
  }

  // Every book that can be read, newest first, and the keys of anything that could not be.
  function list(storage) {
    const books = [], broken = [], covered = new Set();
    for (const key of names(storage)) {
      if (!key.startsWith(BOOK)) continue;
      const id = key.slice(BOOK.length), value = parse(storage.getItem(key));
      covered.add(id);
      if (obj(value) && value.id === id && value.gone === true) continue;
      if (good(value, id)) books.push(value); else broken.push(key);
    }
    const before = storage.getItem(OLD);
    if (before != null) {
      const all = parse(before);
      if (!Array.isArray(all)) broken.push(OLD);
      else for (const entry of all) {
        const book = fromOld(entry);
        if (!book) broken.push(OLD);
        else if (!covered.has(book.id)) books.push(book);
      }
    }
    books.sort((a, b) => String(b.updated).localeCompare(String(a.updated)));
    return { books, broken: [...new Set(broken)] };
  }

  // False means nothing changed on the tablet. A save that can't be read is never written over.
  function save(storage, book) {
    try {
      const key = BOOK + book.id, there = storage.getItem(key);
      if (there != null) { const v = parse(there); if (!(good(v, book.id) || (obj(v) && v.gone))) return false; }
      if (!good(book, book.id)) return false;
      book.updated = new Date().toISOString();
      storage.setItem(key, JSON.stringify(book));
      return true;
    } catch (e) { return false; }
  }

  const picsIn = (book) => book.pages.map((p) => p.pic && p.pic.draw).concat(book.cover && book.cover.draw).filter(Boolean);
  // Drawings no book uses any more. Left alone while any book is unreadable, since it may own them.
  function tidy(storage) {
    const { books, broken } = list(storage);
    if (broken.length) return 0;
    const used = new Set(books.flatMap(picsIn));
    let gone = 0;
    for (const key of names(storage)) if (key.startsWith(PIC) && !used.has(key.slice(PIC.length))) { storage.removeItem(key); gone++; }
    return gone;
  }
  function remove(storage, book) {
    try {
      const before = parse(storage.getItem(OLD));
      // An old book stays in the old list, so it needs a note saying it was thrown away.
      if (Array.isArray(before) && before.some((o) => o && o.id === book.id)) storage.setItem(BOOK + book.id, JSON.stringify({ id: book.id, gone: true }));
      else storage.removeItem(BOOK + book.id);
      return true;
    } catch (e) { return false; }
  }

  function savePic(storage, data) {
    const id = uid('d');
    try { storage.setItem(PIC + id, data); return id; } catch (e) { return null; }
  }
  // Only a picture made by the paint screen is ever put into a page.
  function getPic(storage, id) {
    const data = storage.getItem(PIC + id);
    return typeof data === 'string' && /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(data) ? data : null;
  }
  // Characters in every save; the browser gives about five million.
  const used = (storage) => names(storage).reduce((n, k) => n + k.length + (storage.getItem(k) || '').length, 0);

  // ---------- the shape of a story ----------
  const at = (book, id) => book.pages.findIndex((p) => p.id === id);
  // Where "next" goes from a page: null means the story ends there.
  function after(book, p) {
    if (p.end) return null;
    if (p.next && at(book, p.next) >= 0) return p.next;
    const following = book.pages[at(book, p.id) + 1];
    return following ? following.id : null;
  }
  // Turn a page into a "you choose" page: two new pages, each an ending until she writes on.
  function branch(book, pageId) {
    const i = at(book, pageId), from = book.pages[i];
    const ways = [page({ end: true }), page({ end: true })];
    // Whatever came next stays reachable: it follows the first way.
    const next = after(book, from);
    if (next) { delete ways[0].end; ways[0].next = next; }
    book.pages.splice(i + 1, 0, ...ways);
    delete from.end; delete from.next;
    from.choices = ways.map((w) => ({ label: '', to: w.id }));
    return ways;
  }
  // A new page straight after this one, which takes over where this one was going.
  function addAfter(book, pageId) {
    const i = at(book, pageId), from = book.pages[i], fresh = page();
    if (from.choices) { fresh.end = true; }
    else if (from.end) { delete from.end; fresh.end = true; from.next = fresh.id; }
    else if (from.next) { fresh.next = from.next; from.next = fresh.id; }
    else if (i === book.pages.length - 1) { /* plain order */ }
    book.pages.splice(i + 1, 0, fresh);
    return fresh;
  }
  function removePage(book, pageId) {
    if (book.pages.length < 2) return false;
    const i = at(book, pageId), gone = book.pages[i], onward = gone.choices ? null : after(book, gone);
    const back = i > 0 ? book.pages[i - 1] : null;
    for (const p of book.pages) {
      if (p === gone) continue;
      // Anything that pointed here points past it, or ends.
      if (p.next === pageId) { if (onward) p.next = onward; else { delete p.next; p.end = true; } }
      if (p.choices) p.choices = p.choices.map((c) => (c.to === pageId ? { label: c.label, to: onward || '' } : c));
    }
    if (back && !back.choices && !back.end && !back.next) {
      if (!onward) back.end = true;
      else if (!book.pages[i + 1] || book.pages[i + 1].id !== onward) back.next = onward;
    }
    book.pages.splice(i, 1);
    return true;
  }

  function fresh(kind) {
    const book = { v: 2, id: uid('b'), title: '', done: false, backdrop: '#fff3d6', made: new Date().toISOString(), updated: '', pages: [page()] };
    if (kind === 'choose') {
      const first = book.pages[0];
      branch(book, first.id);
    }
    return book;
  }

  const api = { OLD, BOOK, PIC, list, save, remove, tidy, savePic, getPic, used, after, branch, addAfter, removePage, fresh, fromOld, page };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.BookStore = api;
})(this);
