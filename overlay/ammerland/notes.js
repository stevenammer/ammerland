// The clipboard, the calendar and the "Dad, Can You..." notebook: three little lists in one save, kept on the tablet.
(function (root) {
  const KEY = 'kid.mylists.v1', MOST = 60, LONG = 120;
  const obj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const words = (t) => String(t == null ? '' : t).replace(/\s+/g, ' ').trim().slice(0, LONG);
  const good = (list) => (Array.isArray(list) ? list : []).filter(obj).map((e) => ({ ...e, id: String(e.id || uid()), text: words(e.text), done: e.done === true })).filter((e) => e.text).slice(0, MOST);
  const uid = () => Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
  const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  function read(storage) {
    let raw = null, v = null;
    try { raw = storage.getItem(KEY); v = JSON.parse(raw); } catch (e) { v = null; }
    const damaged = raw != null && !obj(v);
    if (!obj(v)) v = {};
    const days = {};
    if (obj(v.days)) for (const [k, list] of Object.entries(v.days)) if (/^\d{4}-\d{2}-\d{2}$/.test(k)) { const kept = good(list); if (kept.length) days[k] = kept; }
    return { ...v, todo: good(v.todo), wishes: good(v.wishes), days, damaged };
  }
  // False means nothing changed on the tablet, so the screen can say so and keep what she typed.
  function write(storage, lists) {
    try {
      // Something here that will not open is put aside, never thrown away.
      if (lists.damaged) storage.setItem(KEY + '.broken', storage.getItem(KEY));
      const { damaged, ...keep } = lists;
      storage.setItem(KEY, JSON.stringify(keep));
      lists.damaged = false;
      return true;
    } catch (e) { return false; }
  }
  const listOf = (lists, which) => (which === 'todo' || which === 'wishes' ? lists[which] : lists.days[which] || []);
  function change(storage, which, edit) {
    const lists = read(storage), list = listOf(lists, which).slice(), said = edit(list);
    if (said) return said;
    if (which === 'todo' || which === 'wishes') lists[which] = list; else if (list.length) lists.days[which] = list; else delete lists.days[which];
    return write(storage, lists) ? 'ok' : 'unsaved';
  }
  const add = (storage, which, text) => change(storage, which, (list) => {
    const t = words(text);
    if (!t) return 'empty';
    if (list.length >= MOST) return 'full';
    list.push({ id: uid(), text: t, done: false });
    return '';
  });
  const tick = (storage, which, id) => change(storage, which, (list) => { const e = list.find((x) => x.id === id); if (!e) return 'gone'; e.done = !e.done; return ''; });
  const remove = (storage, which, id) => change(storage, which, (list) => { const i = list.findIndex((x) => x.id === id); if (i < 0) return 'gone'; list.splice(i, 1); return ''; });

  // Days that are the same for everybody, so the calendar is never blank. Months count from 0.
  function holiday(d) {
    const m = d.getMonth(), n = d.getDate(), week = Math.ceil(n / 7), day = d.getDay();
    const fixed = { '0-1': ['🎉', "New Year's Day"], '1-14': ['💗', "Valentine's Day"], '2-17': ['🍀', "St. Patrick's Day"], '6-4': ['🎆', 'Fourth of July'], '9-31': ['🎃', 'Halloween'], '11-24': ['🎄', 'Christmas Eve'], '11-25': ['🎁', 'Christmas Day'], '11-31': ['🥳', "New Year's Eve"] }[`${m}-${n}`];
    if (fixed) return fixed;
    if (m === 10 && day === 4 && week === 4) return ['🦃', 'Thanksgiving'];
    if (m === 4 && day === 0 && week === 2) return ['💐', "Mother's Day"];
    if (m === 5 && day === 0 && week === 3) return ['👔', "Father's Day"];
    return null;
  }
  const api = { KEY, MOST, read, add, tick, remove, dayKey, holiday, listOf };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.RoomNotes = api;
})(this);
