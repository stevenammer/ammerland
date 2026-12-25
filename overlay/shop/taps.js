// Adds the tap sparkles (drawn by wow.js) to the shared catalogue, so buying, wishes and giving back all work the same.
(function () {
  const K = window.KidShopCatalog, taps = window.WOW && window.WOW.TAPS, KEY = 'kid.taps.v1';
  if (!K || !taps) return;
  const known = K.lookup;
  K.LISTS.tap = taps;
  K.KEEPERS.push('tap');
  K.SHELVES.push({ id: 'taps', name: 'Tap sparkles', kind: 'tap', store: 'boutique' });
  K.lookup = (id) => { const item = taps.find((t) => t.id === id); return item ? { kind: 'tap', item, shelf: 'taps' } : known(id); };
  const read = () => { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } };
  window.TapShop = {
    on: read,
    set(id) { try { if (id) localStorage.setItem(KEY, id); else localStorage.removeItem(KEY); return true; } catch (e) { return false; } },
  };
})();
