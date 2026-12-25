
(function (root, factory) {
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.KidShopLogic = api;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this), function (root) {
  "use strict";
  var FIDGET_KEY = "fidgetTradeSave_v1";

  function env() { return { C: root.KidCoins, U: root.KidUnlocks, K: root.KidShopCatalog, F: root.KidFun, ls: root.localStorage }; }

  function readFidget(ls) {
    try { var s = JSON.parse(ls.getItem(FIDGET_KEY)); if (s && typeof s === "object") return s; } catch (e) {}
    return null;
  }
  function addToFidget(ls, K, sq) {
    var s = readFidget(ls) || { sparks: 30, owned: {}, lastTick: Date.now(), custom: [] };
    if (!Array.isArray(s.custom)) s.custom = [];
    if (!s.owned || typeof s.owned !== "object") s.owned = {};
    var fid = K.squishyFidgetId(sq.id);
    if (!s.custom.some(function (c) { return c.id === fid; })) {
      s.custom.push({ id: fid, name: sq.name, rarity: sq.rarity, emoji: sq.emoji, hue: sq.hue, category: sq.category, custom: true, badge: "FROM THE SHOP" });
    }
    s.owned[fid] = Math.max(1, Number(s.owned[fid]) || 0);
    ls.setItem(FIDGET_KEY, JSON.stringify(s));
  }
  function removeFromFidget(ls, K, sq) {
    var s = readFidget(ls); if (!s) return;
    var fid = K.squishyFidgetId(sq.id);
    s.custom = (Array.isArray(s.custom) ? s.custom : []).filter(function (c) { return c.id !== fid; });
    if (s.owned) delete s.owned[fid];
    if (s.placement) delete s.placement[fid];
    ls.setItem(FIDGET_KEY, JSON.stringify(s));
  }

  function itemFor(kind, id, K) {
    if (kind === "service" || !K.LISTS || !K.LISTS[kind]) return null;
    return K.find(K.LISTS[kind], id);
  }

  var SHOP_KEY = "kid.shop.v1";
  function freshShop() { return { v: 1, wish: [], hidden: [], equip: { frame: "", stickers: [] }, mute: false, deals: { d: "", ids: [] } }; }
  function strList(a) { return Array.isArray(a) ? a.filter(function (x) { return typeof x === "string" && x.length < 40; }).slice(0, 200) : []; }
  function readShop(ls) {
    var s = freshShop();
    try {
      var raw = JSON.parse(ls.getItem(SHOP_KEY));
      if (raw && typeof raw === "object") {
        s.wish = strList(raw.wish); s.hidden = strList(raw.hidden); s.mute = raw.mute === true;
        if (raw.equip && typeof raw.equip === "object") {
          if (typeof raw.equip.frame === "string") s.equip.frame = raw.equip.frame.slice(0, 40);
          s.equip.stickers = strList(raw.equip.stickers);
        }
        if (raw.deals && typeof raw.deals === "object" && typeof raw.deals.d === "string") s.deals = { d: raw.deals.d.slice(0, 12), ids: strList(raw.deals.ids).slice(0, 3) };
      }
    } catch (e) {}
    return s;
  }
  function writeShop(ls, s) { try { ls.setItem(SHOP_KEY, JSON.stringify(s)); } catch (e) {} }
  function dayKey(ms) {
    var d = new Date(ms == null ? Date.now() : ms);
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function seedFrom(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function mulberry(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function pickDeals(day, K, isOwned, isHidden) {
    var pool = [];
    K.KEEPERS.forEach(function (kind) {
      var sh = K.shelfOf(kind);
      if (isHidden && isHidden(sh.id)) return;
      K.LISTS[kind].forEach(function (it) { if (!isOwned(it.id)) pool.push({ id: it.id, kind: kind }); });
    });
    pool.sort(function (a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; });
    var rnd = mulberry(seedFrom("deals:" + day)), i, j, t;
    for (i = pool.length - 1; i > 0; i--) { j = Math.floor(rnd() * (i + 1)); t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
    var out = [], kinds = {};
    pool.forEach(function (p) { if (out.length < 3 && !kinds[p.kind]) { kinds[p.kind] = 1; out.push(p.id); } });
    pool.forEach(function (p) { if (out.length < 3 && out.indexOf(p.id) < 0) out.push(p.id); });
    return out;
  }
  function todaysDeals(e, now) {
    e = e || env();
    var day = dayKey(now), s = readShop(e.ls);
    if (s.deals.d !== day || !s.deals.ids.length) {
      s.deals = { d: day, ids: pickDeals(day, e.K, function (id) { return e.U.has(id); }, function (sh) { return s.hidden.indexOf(sh) >= 0; }) };
      writeShop(e.ls, s);
    }
    return s.deals.ids.slice();
  }
  function isDeal(id, e, now) { return todaysDeals(e, now).indexOf(id) >= 0; }
  function priceOf(id, e, now) {
    e = e || env();
    var hit = e.K.lookup(id); if (!hit) return 0;
    return hit.kind !== "box" && isDeal(id, e, now) ? e.K.dealPrice(hit.item.cost) : hit.item.cost;
  }

  function wishList(e) { e = e || env(); var s = readShop(e.ls); return s.wish.filter(function (id) { return !!e.K.lookup(id); }); }
  function isWished(id, e) { return wishList(e).indexOf(id) >= 0; }
  function setWish(id, on, e) {
    e = e || env(); if (!e.K.lookup(id)) return false;
    var s = readShop(e.ls), i = s.wish.indexOf(id);
    if (on && i < 0) s.wish.unshift(id); else if (!on && i >= 0) s.wish.splice(i, 1); else return on;
    writeShop(e.ls, s); return on;
  }
  function toggleWish(id, e) { return setWish(id, !isWished(id, e), e); }
  function wishProgress(id, balance, e, now) {
    var price = priceOf(id, e, now), have = Math.max(0, Number(balance) || 0);
    return { price: price, have: have, pct: price ? Math.min(100, Math.floor(have * 100 / price)) : 100, away: Math.max(0, price - have), ready: have >= price };
  }

  function hiddenShelves(e) { e = e || env(); return readShop(e.ls).hidden; }
  function setShelfHidden(shelf, hide, e) {
    e = e || env(); var s = readShop(e.ls), i = s.hidden.indexOf(shelf);
    if (hide && i < 0) s.hidden.push(shelf); else if (!hide && i >= 0) s.hidden.splice(i, 1); else return;
    writeShop(e.ls, s);
  }
  function getMute(e) { e = e || env(); return readShop(e.ls).mute; }
  function setMute(m, e) { e = e || env(); var s = readShop(e.ls); s.mute = !!m; writeShop(e.ls, s); }

  function isEquipped(kind, id, e) {
    e = e || env();
    try {
      var hit = e.K.lookup(id), it = hit && hit.item, fs;
      if (kind === "theme") return !!(e.F && e.F.load().palette === it.key);
      if (kind === "pattern") return !!(e.F && e.F.load().bg === it.key);
      if (kind === "buddy") return !!(e.F && e.F.load().mascot === it.emoji);
      var s = readShop(e.ls);
      if (kind === "frame") return s.equip.frame === id;
      if (kind === "stickers") return s.equip.stickers.indexOf(id) >= 0;
      void fs;
    } catch (er) {}
    return false;
  }
  function equip(kind, id, e) {
    e = e || env();
    try {
      var hit = e.K.lookup(id); if (!hit || hit.kind !== kind) return { ok: false, reason: "unknown" };
      if (!e.U.has(id)) return { ok: false, reason: "not_owned" };
      var it = hit.item, s;
      if (kind === "theme" || kind === "pattern" || kind === "buddy") {
        if (!e.F) return { ok: false, reason: "no_fun" };
        return kind === "theme" ? e.F.equipPalette(it.key) : kind === "pattern" ? e.F.equipBackground(it.key) : e.F.equipBuddy(it.emoji);
      }
      s = readShop(e.ls);
      if (kind === "frame") s.equip.frame = id;
      else if (kind === "stickers") { if (s.equip.stickers.indexOf(id) < 0) s.equip.stickers.push(id); }
      else return { ok: false, reason: "not_equippable" };
      writeShop(e.ls, s); return { ok: true };
    } catch (er) { return { ok: false, reason: "error" }; }
  }
  function unequip(kind, id, e) {
    e = e || env();
    try {
      if (kind === "theme" || kind === "pattern" || kind === "buddy") {
        if (e.F && isEquipped(kind, id, e)) e.F.unequip(kind === "theme" ? "palette" : kind === "pattern" ? "background" : "buddy");
        return { ok: true };
      }
      var s = readShop(e.ls);
      if (kind === "frame" && s.equip.frame === id) s.equip.frame = "";
      if (kind === "stickers") s.equip.stickers = s.equip.stickers.filter(function (x) { return x !== id; });
      writeShop(e.ls, s); return { ok: true };
    } catch (er) { return { ok: false, reason: "error" }; }
  }
  function owned(e) {
    e = e || env(); var out = [];
    e.K.KEEPERS.forEach(function (kind) {
      e.K.LISTS[kind].forEach(function (it) {
        if (e.U.has(it.id)) out.push({ kind: kind, shelf: e.K.shelfOf(kind).id, item: it, equipped: isEquipped(kind, it.id, e) });
      });
    });
    e.K.SQUISHIES.forEach(function (sq) { if (e.U.has("sq." + sq.id)) out.push({ kind: "squishy", shelf: "boxes", item: sq, equipped: false }); });
    return out;
  }

  function buy(kind, id, rnd, e, opts) {
    e = e || env(); opts = opts || {};
    try {
      var it = itemFor(kind, id, e.K);
      if (!it) return { ok: false, reason: "unknown" };
      if (kind !== "box" && e.U.has(it.id)) return { ok: false, reason: "owned" };
      var deal = !!(opts.deal && kind !== "box" && isDeal(it.id, e, opts.now));
      var price = deal ? e.K.dealPrice(it.cost) : it.cost;
      var sp = e.C.spend(price, it.id);
      if (!sp.ok) return { ok: false, reason: sp.reason, need: sp.need || 0, balance: sp.balance };
      var p = { kind: kind, id: it.id, name: it.name, cost: price, listCost: it.cost, deal: deal, spendId: sp.spendId, until: sp.undoUntil, balance: sp.balance };
      if (kind === "box") {
        var sq = e.K.pickSquishy(it, rnd);
        p.squishy = sq;
        if (e.U.has("sq." + sq.id)) {
          p.dup = true; p.refund = e.K.REFUND[sq.rarity] || 2;
          var r = e.C.refund(p.refund, "duplicate " + sq.name); p.balance = r.balance;
        } else {
          p.isNew = true; e.U.grant("sq." + sq.id);
          try { addToFidget(e.ls, e.K, sq); } catch (er) { p.fidgetFailed = true; }
        }
      } else {
        e.U.grant(it.id);
        if (isWished(it.id, e)) { p.wasWished = true; setWish(it.id, false, e); }
      }
      return { ok: true, purchase: p };
    } catch (er) { return { ok: false, reason: "error" }; }
  }

  function undo(p, e) {
    e = e || env();
    try {
      var r = e.C.undoSpend(p.spendId, p.dup ? p.refund : 0);
      if (!r.ok) return r;
      if (p.kind === "box") {
        if (p.isNew) { e.U.revoke("sq." + p.squishy.id); removeFromFidget(e.ls, e.K, p.squishy); }
      } else {
        try { unequip(p.kind, p.id, e); } catch (er2) {}
        e.U.revoke(p.id);
        if (p.wasWished) setWish(p.id, true, e);
      }
      return { ok: true, balance: r.balance };
    } catch (er) { return { ok: false, reason: "error" }; }
  }

  return { buy: buy, undo: undo, addToFidget: addToFidget, removeFromFidget: removeFromFidget, FIDGET_KEY: FIDGET_KEY,
    SHOP_KEY: SHOP_KEY, dayKey: dayKey, readShop: readShop, pickDeals: pickDeals, todaysDeals: todaysDeals, isDeal: isDeal, priceOf: priceOf,
    wishList: wishList, isWished: isWished, setWish: setWish, toggleWish: toggleWish, wishProgress: wishProgress,
    hiddenShelves: hiddenShelves, setShelfHidden: setShelfHidden, getMute: getMute, setMute: setMute,
    isEquipped: isEquipped, equip: equip, unequip: unequip, owned: owned };
});
