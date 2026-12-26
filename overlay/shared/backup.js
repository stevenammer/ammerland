// One file with all of her saves and pictures. The file says what it is and carries its own checksum,
// so a damaged, foreign or newer file is refused before anything on the tablet is touched.
(function (root) {
  const APP = 'my-effort-backup', VERSION = 1;
  const parse = (text) => { try { return JSON.parse(text); } catch (e) { return undefined; } };
  const plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  // Letters outside plain English are written as \u codes, so the file is the same in every program.
  const ascii = (text) => text.replace(/[\u007f-\uffff]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
  const digest = async (text) => Array.from(new root.Uint8Array(await root.crypto.subtle.digest('SHA-256', new root.TextEncoder().encode(text)))).map((b) => b.toString(16).padStart(2, '0')).join('');

  // ---------- the file ----------
  async function pack(body, made) {
    const text = ascii(JSON.stringify(body));
    return `${JSON.stringify({ app: APP, version: VERSION, made, length: text.length, sha256: await digest(text) })}\n${text}`;
  }
  const saves = (v) => plain(v) && Object.values(v).every((s) => typeof s === 'string');
  const base = (d) => plain(d) && typeof d.name === 'string' && d.version > 0 && Array.isArray(d.stores)
    && d.stores.every((s) => plain(s) && typeof s.name === 'string' && Array.isArray(s.rows) && Array.isArray(s.indexes));
  async function unpack(file) {
    const cut = file.indexOf('\n'), head = parse(file.slice(0, cut < 0 ? 0 : Math.min(cut, 1000)));
    if (!plain(head) || head.app !== APP) return { ok: false, reason: 'other' };
    if (!(head.version >= 1)) return { ok: false, reason: 'damaged' };
    if (head.version > VERSION) return { ok: false, reason: 'newer' };
    const text = file.slice(cut + 1);
    if (text.length !== head.length || (await digest(text)) !== head.sha256) return { ok: false, reason: 'damaged' };
    const body = parse(text);
    if (!plain(body) || !saves(body.saves) || !Array.isArray(body.databases) || !body.databases.every(base)) return { ok: false, reason: 'damaged' };
    return { ok: true, body, made: Number(head.made) || 0 };
  }

  // ---------- pictures kept in databases ----------
  const wait = (request) => new Promise((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = request.onblocked = () => reject(request.error || new Error('busy')); });
  const over = (tx) => new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onabort = tx.onerror = () => reject(tx.error || new Error('stopped')); });
  const b64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192)); return root.btoa(s); };
  const bytes = (text) => root.Uint8Array.from(root.atob(text), (c) => c.charCodeAt(0));
  // JSON has no pictures, dates or byte arrays, so those are written as { $: kind, ... }.
  async function encode(v) {
    if (v === undefined) return { $: 'none' };
    if (v === null || typeof v !== 'object') return typeof v === 'number' && !Number.isFinite(v) ? { $: 'number', v: String(v) } : v;
    if (v instanceof root.Date) return { $: 'date', v: v.getTime() };
    if (root.Blob && v instanceof root.Blob) return { $: 'blob', type: v.type, v: b64(new root.Uint8Array(await v.arrayBuffer())) };
    if (v instanceof root.ArrayBuffer) return { $: 'buffer', v: b64(new root.Uint8Array(v)) };
    if (root.ArrayBuffer.isView(v)) return { $: 'view', type: v.constructor.name, v: b64(new root.Uint8Array(v.buffer, v.byteOffset, v.byteLength)) };
    if (Array.isArray(v)) { const out = []; for (const e of v) out.push(await encode(e)); return out; }
    const out = {};
    for (const [k, e] of Object.entries(v)) out[k] = await encode(e);
    return '$' in v ? { $: 'plain', v: Object.entries(out) } : out;
  }
  function decode(v) {
    if (v === null || typeof v !== 'object') return v;
    if (Array.isArray(v)) return v.map(decode);
    if (!('$' in v)) return Object.fromEntries(Object.entries(v).map(([k, e]) => [k, decode(e)]));
    switch (v.$) {
      case 'none': return undefined;
      case 'number': return Number(v.v);
      case 'date': return new root.Date(v.v);
      case 'blob': return new root.Blob([bytes(v.v)], { type: v.type });
      case 'buffer': return bytes(v.v).buffer;
      case 'view': if (!/^(Uint8|Int8|Uint8Clamped|Uint16|Int16|Uint32|Int32|Float32|Float64)Array$/.test(v.type)) break; return new root[v.type](bytes(v.v).buffer);
      case 'plain': return Object.fromEntries(v.v.map(([k, e]) => [k, decode(e)]));
    }
    throw new Error('unknown value');
  }
  async function dump() {
    if (!root.indexedDB || !root.indexedDB.databases) return [];
    const out = [];
    for (const { name } of await root.indexedDB.databases()) {
      if (name.startsWith('/')) continue; // the old dress-up engine's; its saves were copied across long ago
      const db = await wait(root.indexedDB.open(name));
      try {
        const stores = [], list = [...db.objectStoreNames];
        if (list.length) {
          const tx = db.transaction(list);
          // Everything is read first: a transaction closes itself while a picture is being encoded.
          const raw = await Promise.all(list.map(async (each) => {
            const s = tx.objectStore(each);
            const [keys, values] = await Promise.all([wait(s.getAllKeys()), wait(s.getAll())]);
            return { name: each, keyPath: s.keyPath, auto: s.autoIncrement, keys, values,
              indexes: [...s.indexNames].map((i) => { const x = s.index(i); return { name: i, keyPath: x.keyPath, unique: x.unique, multiEntry: x.multiEntry }; }) };
          }));
          for (const { keys, values, ...store } of raw) stores.push({ ...store, rows: await encode(keys.map((k, i) => [k, values[i]])) });
        }
        out.push({ name, version: db.version, stores });
      } finally { db.close(); }
    }
    return out;
  }
  // Each database changes in one transaction: all of it or none.
  async function fill(databases) {
    const there = root.indexedDB && root.indexedDB.databases ? await root.indexedDB.databases() : [];
    const list = databases.map((d) => ({ ...d }));
    // One that is on the tablet but not in the backup is emptied, not deleted.
    for (const { name, version } of there) if (!name.startsWith('/') && !list.some((d) => d.name === name)) list.push({ name, version, stores: [] });
    for (const d of list) {
      const now = there.find((t) => t.name === d.name);
      const request = root.indexedDB.open(d.name, Math.max(d.version, now ? now.version : 0));
      request.onupgradeneeded = () => {
        for (const s of d.stores) {
          if (request.result.objectStoreNames.contains(s.name)) continue;
          const made = request.result.createObjectStore(s.name, { keyPath: s.keyPath, autoIncrement: s.auto });
          for (const i of s.indexes) made.createIndex(i.name, i.keyPath, { unique: i.unique, multiEntry: i.multiEntry });
        }
      };
      const db = await wait(request);
      try {
        const names = [...db.objectStoreNames];
        if (!names.length) continue;
        const rows = d.stores.filter((s) => names.includes(s.name)).map((s) => [s.name, s.keyPath, decode(s.rows)]);
        const tx = db.transaction(names, 'readwrite'), done = over(tx);
        try {
          for (const name of names) tx.objectStore(name).clear();
          for (const [name, path, all] of rows) for (const [key, value] of all) if (path == null) tx.objectStore(name).put(value, key); else tx.objectStore(name).put(value);
        } catch (e) { done.catch(() => {}); tx.abort(); throw e; }
        await done;
      } finally { db.close(); }
    }
  }

  // ---------- all of it ----------
  const collect = async () => ({ saves: Object.fromEntries(root.mySaves.all()), databases: await dump() });
  // Everything goes back or nothing changes. Resolves true, false (nothing changed) or 'again' (not undone yet;
  // the next screen that opens finishes undoing it).
  async function restore(body) {
    const S = root.mySaves;
    let before;
    try { before = await collect(); if (before.saves['kid.name'] && !body.saves['kid.name']) body = { ...body, saves: { ...body.saves, 'kid.name': before.saves['kid.name'] } }; if (!S.begin(JSON.stringify(body), JSON.stringify(before))) return false; } catch (e) { return false; }
    try {
      S.swap(body.saves); S.step('pictures');
      await fill(body.databases);
      S.end();
      return true;
    } catch (e) { return undo(before); }
  }
  async function undo(before) {
    try { root.mySaves.step('back'); } catch (e) { /* no room even for the note: go on */ }
    try { root.mySaves.swap(before.saves); await fill(before.databases); root.mySaves.end(); return false; } catch (e) { return 'again'; }
  }
  // A restore that was cut off after the saves went in: finish the pictures.
  async function finish() {
    const S = root.mySaves, state = S.journal('state');
    if (!state || state === 'saves') return;
    const before = parse(S.journal('old'));
    if (state === 'back') { await undo(before); return; }
    try { await fill(parse(S.journal('new')).databases); S.end(); } catch (e) { await undo(before); }
  }

  // ---------- what is in it, in words ----------
  function count(body) {
    const get = (key) => parse(body.saves[key] ?? 'null'), keys = Object.keys(body.saves);
    const size = (v) => (Array.isArray(v) ? v.length : plain(v) ? Object.keys(v).length : 0);
    const rows = body.databases.reduce((n, d) => n + d.stores.reduce((m, s) => m + s.rows.length, 0), 0);
    const mine = keys.filter((k) => k.startsWith('kid.books.v2.')).map((k) => get(k)).filter(plain);
    const old = get('kids_book_maker_v1'), known = new Set(mine.map((b) => b.id));
    const toys = get('fidgetTradeSave_v1');
    return [
      ['Books made', mine.filter((b) => !b.gone).length + (Array.isArray(old) ? old.filter((b) => plain(b) && !known.has(b.id)).length : 0)],
      ['Pictures', keys.filter((k) => k.startsWith('kid.books.pic.')).length + size(get('coloring.pages.v1')) + rows],
      ['Outfits', size(get('dress.lookbook'))],
      ['Squishies', plain(toys) && plain(toys.owned) ? Object.values(toys.owned).reduce((n, v) => n + (Number(v) || 0), 0) : 0],
      ['Slimes', size(get('kids_slime_maker_v1'))],
      ['Block worlds', size(keys.filter((k) => /^blocks\.v1\.(?!friends$)/.test(k)))],
      ['Journal pages', size(get('kid.journal.entries.v1'))],
      ['Typing rounds', Math.floor(Number((get('kid.typing.v1') || {}).rounds) || 0)],
      ['Books read', size((get('kid.reading.state.v1') || {}).readIds)],
      ['Ammer Bucks', Math.floor(Number((get('kid.coins.v1') || {}).balance) || 0)],
      ['Treasures', size((get('kid.unlocks.v1') || {}).items)],
    ];
  }

  const api = { VERSION, pack, unpack, collect, restore, finish, count, encode, decode, name: (body) => (body.saves['kid.name'] || '').trim().slice(0, 20) };
  root.Backup = api;
  const self = root.document && root.document.currentScript;
  if (self && self.dataset.finish) finish();
})(typeof window !== 'undefined' ? window : globalThis);
