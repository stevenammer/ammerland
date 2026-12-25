// Her own things, read from the games' saves so the room can show them. Nothing here is ever written, and nothing is made up:
// a save that is empty or will not open simply gives nothing.
(function (root) {
  const obj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const read = (storage, key) => { try { return JSON.parse(storage.getItem(key)); } catch (e) { return null; } };
  const list = (v) => (Array.isArray(v) ? v.filter(obj) : []);
  const safe = (id) => typeof id === 'string' && /^[\w-]{1,60}$/.test(id);

  // Newest first: the game adds each new squishy at the end.
  function squishies(storage, most = 12) {
    const save = read(storage, 'fidgetTradeSave_v1');
    if (!obj(save) || !obj(save.owned)) return [];
    const made = new Map(list(save.custom).map((c) => [c.id, c]));
    return Object.keys(save.owned).filter((id) => Number(save.owned[id]) > 0 && safe(id)).reverse().slice(0, most).map((id) => {
      const own = made.get(id);
      if (!own) return { id, src: `/fidget-trade/thumbs/${id}.webp`, turn: 0 };
      return { id, src: `/fidget-trade/thumbs/shape-${safe(own.category) ? own.category : 'squishy'}.webp`, turn: Math.round((Number(own.hue) || 205) - 205) };
    });
  }
  // The last look she saved, as the two pieces that hang best.
  function outfit(storage) {
    const look = list(read(storage, 'dress.lookbook')).filter((l) => obj(l.items)).pop();
    if (!look) return [];
const ids = Object.values(look.items).filter(safe);
    return ['top', 'bottom', 'shoes', 'legs'].map((kind) => ids.find((id) => id.startsWith(kind + '_'))).filter(Boolean).slice(0, 2).map((id) => ({ id, src: `/dress-to-impress/thumbs/${id.split('_')[0]}/${id}.png` }));
  }
  // What she drew on the old drawing pad, as strokes, until the new studio has a picture of it.
  const drawing = (storage) => { const s = read(storage, 'coloring.free.v1'); return Array.isArray(s) ? s.filter(obj) : []; };
  const picture = (v) => (typeof v === 'string' && /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(v) ? v : null);
  // From the art studio: the picture on her easel is her newest, the one in the frame is the one she hung.
  function artwork(storage) {
    const g = read(storage, 'coloring.gallery.v1'), hung = read(storage, 'coloring.poster.v1');
    const pic = (id) => { try { return safe(id) ? picture(storage.getItem(`coloring.pic.${id}.v1`)) : null; } catch (e) { return null; } };
    const items = list(obj(g) ? g.items : null).sort((x, y) => (Number(y.at) || 0) - (Number(x.at) || 0));
    let newest = null; for (const i of items) if ((newest = pic(i.id))) break;
    return { newest, hung: obj(hung) ? picture(hung.img) : null };
  }
  function books(storage, store, most = 3) {
    try {
      return store.list(storage).books.slice(0, most).map((b) => {
        const drawn = (b.cover && b.cover.draw) || (b.pages.map((p) => p.pic && p.pic.draw).find(Boolean));
        return { id: b.id, title: String(b.title || 'My book').slice(0, 60), color: /^#[0-9a-f]{3,8}$/i.test(b.backdrop) ? b.backdrop : '#ffd9a8', src: drawn ? store.getPic(storage, drawn) : null };
      });
    } catch (e) { return []; }
  }
  // Null when the purse will not open, which is not the same as empty.
  const bucks = (storage) => { try { storage.getItem('kid.coins.v1'); } catch (e) { return null; } const c = read(storage, 'kid.coins.v1'); return obj(c) && c.balance > 0 ? Math.floor(c.balance) : 0; };
  const api = { squishies, outfit, drawing, artwork, books, bucks };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.RoomThings = api;
})(this);
