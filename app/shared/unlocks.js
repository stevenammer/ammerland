
(function (root, factory) {
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.KidUnlocks = api;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this), function (root) {
  "use strict";
  var KEY = "kid.unlocks.v1";
  function load() {
    try {
      var s = JSON.parse(root.localStorage.getItem(KEY));
      if (s && typeof s === "object" && s.items && typeof s.items === "object" && !Array.isArray(s.items)) return s;
    } catch (e) {}
    return { v: 1, items: {} };
  }
  function save(s) { try { root.localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  return {
    KEY: KEY,
    has: function (id) { return !!load().items[id]; },
    grant: function (id) { var s = load(); if (!s.items[id]) { s.items[id] = { t: Date.now() }; save(s); } },
    revoke: function (id) { var s = load(); if (s.items[id]) { delete s.items[id]; save(s); } },
    list: function () { return Object.keys(load().items); }
  };
});
