// Saved designs, lookbook and "tutorial seen", plus a one-time copy of what the old game saved.
// The old game kept JSON files inside the browser database "/userfs". They are only read, never changed.
(function (root, api) {
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DressSaves = api;
})(this, (function () {
  const KEYS = { designs: 'dress.designs', looks: 'dress.lookbook', seen: 'dress.tutorialSeen', imported: 'dress.imported', now: 'dress.now', career: 'dress.career', clock: 'dress.clock' };
  function list(storage, key) {
    try { const v = JSON.parse(storage.getItem(key)); return Array.isArray(v) ? v.filter((e) => e && typeof e === 'object') : []; } catch (e) { return []; }
  }
  // One saved thing that is not a list. Null when missing or damaged.
  function one(storage, key) {
    try { const v = JSON.parse(storage.getItem(key)); return v && typeof v === 'object' && !Array.isArray(v) ? v : null; } catch (e) { return null; }
  }
  // False when storage is full, so the screen never claims something was saved when it was not.
  function write(storage, key, value) {
    try {
      // A list that will not read is set aside before a new one takes its place, never thrown away.
      const before = Array.isArray(value) ? storage.getItem(key) : null;
      if (before) { try { JSON.parse(before); } catch (e) { storage.setItem(key + '.broken', before); } } storage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value)); return true;
    } catch (e) { return false; }
  }
  // files: [{ path, text }]. Entries already here are kept once; nothing is removed.
  function merge(storage, files, maxLooks = 30) {
    let ok = true;
    for (const [name, key] of [['custom_designs.json', KEYS.designs], ['lookbook.json', KEYS.looks]]) {
      const mine = list(storage, key), known = new Set(mine.map((e) => e.id));
      const old = [];
      for (const file of files) {
        if (!file.path.endsWith('/' + name)) continue;
        let parsed = null;
        try { parsed = JSON.parse(file.text); } catch (e) { continue; }
        for (const entry of Array.isArray(parsed) ? parsed : []) {
          if (entry && typeof entry === 'object' && entry.id && !known.has(entry.id)) { known.add(entry.id); old.push(entry); }
        }
      }
      if (!old.length) continue;
      let all = [...old, ...mine];
      if (key === KEYS.looks) all = all.slice(-maxLooks);
      ok = write(storage, key, all) && ok;
    }
    if (files.some((f) => f.path.endsWith('/tutorial_seen.txt'))) ok = write(storage, KEYS.seen, '1') && ok;
    return ok;
  }
  // Resolves to the old files, or [] when the old game never ran here.
  function readOld(idb) {
    return new Promise((resolve, reject) => {
      const open = idb.open('/userfs');
      let absent = false;
      // Only a database that does not exist yet asks for an upgrade: cancel, so none is created.
      open.onupgradeneeded = () => { absent = true; open.transaction.abort(); };
      open.onerror = (event) => { event.preventDefault(); if (absent) resolve([]); else reject(open.error); };
      open.onsuccess = () => {
        const db = open.result, files = [];
        if (!db.objectStoreNames.contains('FILE_DATA')) { db.close(); resolve([]); return; }
        const tx = db.transaction('FILE_DATA', 'readonly');
        tx.objectStore('FILE_DATA').openCursor().onsuccess = (event) => {
          const cursor = event.target.result;
          if (!cursor) return;
          const path = String(cursor.key);
          if (cursor.value.contents && /\/(custom_designs\.json|lookbook\.json|tutorial_seen\.txt)$/.test(path)) files.push({ path, text: new TextDecoder().decode(cursor.value.contents) });
          cursor.continue();
        };
        tx.oncomplete = () => { db.close(); resolve(files); };
        tx.onabort = () => { db.close(); reject(tx.error); };
      };
    });
  }
  // Marked done only after a full read and write, so a failure tries again next time.
  async function importOld(idb, storage) {
    try {
      if (!idb || storage.getItem(KEYS.imported)) return;
      if (merge(storage, await readOld(idb))) write(storage, KEYS.imported, '1');
    } catch (e) { console.warn('old saves not read', e); }
  }
  return { KEYS, list, one, write, merge, readOld, importOld };
})());
