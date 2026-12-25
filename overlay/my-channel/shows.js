// Her shows, kept with her other saves. Pictures have their own saves, so typing a caption never rewrites them.
(function (root) {
  const SHOW = 'my-channel.show.', PIC = 'my-channel.pic.', MOST = 1500000, SCENES = 20;
  const store = root.localStorage;
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const read = (k) => { try { return JSON.parse(store.getItem(k)); } catch (e) { return null; } };
  const keys = (front) => Array.from({ length: store.length }, (_, i) => store.key(i)).filter((k) => k && k.startsWith(front));
  // False when it could not be kept; the last good copy stays.
  const write = (k, v) => { try { store.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const text = (v, most) => (typeof v === 'string' ? v.slice(0, most) : '');
  const all = (front) => keys(front).map((k) => { const v = read(k); return v && typeof v === 'object' ? { ...v, id: k.slice(front.length) } : null; }).filter(Boolean).sort((a, b) => (b.at || 0) - (a.at || 0));

  function pics() { return all(PIC).filter((p) => /^data:image\//.test(p.image)); }
  function pic(id) { const p = read(PIC + id); return p && /^data:image\//.test(p.image) ? p.image : ''; }
  // Returns its id, or '' when there is no room. Other games' saves always keep most of the space.
  function addPic(from, image) {
    const used = keys(PIC).reduce((n, k) => n + (store.getItem(k) || '').length, 0), id = newId();
    return image && used + image.length <= MOST && write(PIC + id, { from, image, at: Date.now() }) ? id : '';
  }
  function show(id) {
    const s = read(SHOW + id);
    if (!s || !Array.isArray(s.scenes)) return null;
    return { id, at: s.at || 0, title: text(s.title, 60), front: text(s.front, 80), scenes: s.scenes.filter((x) => x && (typeof x.pic === 'string' || typeof x.book === 'string')).slice(0, SCENES).map((x) => ({ ...(x.pic ? { pic: x.pic } : { book: x.book, name: text(x.name, 80) }), say: text(x.say, 200) })) };
  }
  const shows = () => all(SHOW).map((s) => show(s.id)).filter(Boolean);
  const save = (s) => write(SHOW + s.id, { v: 1, title: s.title, front: s.front, scenes: s.scenes, at: s.at });
  const usedBy = (id) => shows().filter((s) => s.scenes.some((x) => x.pic === id));
  function dropPic(id) { if (usedBy(id).length) return false; store.removeItem(PIC + id); return true; }
  root.Shows = { SCENES, newId, pics, pic, addPic, dropPic, usedBy, show, shows, save, drop: (id) => store.removeItem(SHOW + id) };
})(window);
