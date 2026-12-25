
(function (root, factory) {
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.KidShopEquip = api;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this), function (root) {
  "use strict";
  var KEY = "kid.shop.v1";
  function equipState() {
    try {
      var s = JSON.parse(root.localStorage.getItem(KEY));
      if (s && s.equip && typeof s.equip === "object") return { frame: typeof s.equip.frame === "string" ? s.equip.frame : "", stickers: Array.isArray(s.equip.stickers) ? s.equip.stickers : [] };
    } catch (e) {}
    return { frame: "", stickers: [] };
  }
  function has(id) { try { return !!(root.KidUnlocks && root.KidUnlocks.has(id)); } catch (e) { return false; } }
  function frameClass() {
    try {
      var K = root.KidShopCatalog, id = equipState().frame; if (!K || !id || !has(id)) return "";
      var f = K.find(K.FRAMES, id); return f && /^[a-z]+$/.test(f.key) ? "fr-" + f.key : "";
    } catch (e) { return ""; }
  }
  function stickers() {
    var out = [];
    try {
      var K = root.KidShopCatalog; if (!K) return out;
      equipState().stickers.forEach(function (id) {
        var p = K.find(K.STICKERS, id); if (p && has(id)) p.set.forEach(function (e) { if (out.length < 8) out.push(e); });
      });
    } catch (e) {}
    return out;
  }
  function colorPackColors() {
    var out = [];
    try {
      var K = root.KidShopCatalog; if (!K) return out;
      K.COLORPACKS.forEach(function (p) { if (has(p.id)) p.colors.forEach(function (c) { if (/^#[0-9a-f]{6}$/i.test(c) && out.indexOf(c) < 0) out.push(c); }); });
    } catch (e) {}
    return out;
  }
  return { KEY: KEY, frameClass: frameClass, stickers: stickers, colorPackColors: colorPackColors };
});
