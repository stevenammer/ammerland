// One wallet for the whole app. Every game and tool pays into it and there is one shop to spend it in.
// Coins only go down when she spends them. Nothing here ever costs real money.
//
// The one rule for what she had before there was one wallet: every spark, point and star is a coin.
// It is moved across once; the old number stays in its game's own save, untouched.
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.KidCoins = api;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  const KEY = 'kid.coins.v1', CURRENCY = { singular: 'Ammer Buck', plural: 'Ammer Bucks', icon: '\u{1FA99}' };
  const DAILY_CAP = 60, SALES_CAP = 60, MAX_LATER = 120, UNDO_MS = 60000, MAX_LEDGER = 400, STARTER = 30;
  const word = (n) => (Number(n) === 1 ? CURRENCY.singular : CURRENCY.plural), label = (n) => `${n} ${word(n)}`;
  const plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const num = (n) => { n = Math.floor(Number(n)); return Number.isFinite(n) && n > 0 ? n : 0; };
  const sum = (o) => (plain(o) ? Object.values(o).reduce((n, v) => n + num(v), 0) : 0);
  const size = (v) => (Array.isArray(v) ? v.length : plain(v) ? Object.keys(v).length : 0);

  // Games that keep a count of what she has done are paid from that count, so none of them has to know
  // about the wallet. Only a new best counts: making and binning the same thing twice pays once.
  // `falls`: a number that goes down when it is spent in its own place (reading points buy family rewards there).
  const TALLIES = [
    { id: 'sparks', word: 'spark', key: 'fidgetTradeSave_v1', of: (s, now) => num(s.sparks) + Math.min(360, num((now - (s.lastTick || now)) / 60000)), missing: STARTER, once: true, was: true },
    { id: 'points', word: 'reading point', key: 'kid.reading.state.v1', of: (s) => num(s.points), falls: true, was: true },
    { id: 'stars', word: 'hiding star', key: 'hide3d.v1', of: (s) => sum(s.hide) + sum(s.seek) + sum(s.two), was: true },
    { id: 'badges', word: 'hiding badge', key: 'hide3d.v1', of: (s) => size(s.stickers), pays: 2 },
    { id: 'goals', word: 'island quest', key: 'blocks.v1', of: (s) => size(s.goals), pays: 3 },
    { id: 'slimes', word: 'slime', key: 'kids_slime_maker_v1', of: size, pays: 3 },
    { id: 'pages', word: 'coloring page', key: 'coloring.pages.v1', of: size, pays: 3 },
    { id: 'words', word: 'spelling word', key: 'kid.spell.words.v1', of: size, pays: 1 },
    { id: 'typing', word: 'typing star', key: 'kid.typing.v1', of: (s) => num(s.stars), pays: 2 },
    { id: 'chests', word: 'quest sticker', key: 'wow.stickers', of: size, pays: 5 },
  ];

  function dayKey(ms) {
    const d = new Date(ms == null ? Date.now() : ms);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  const newDay = () => ({ d: dayKey(), earned: 0, sold: 0, keys: {} });
  const fresh = () => ({ v: 1, balance: 0, earnedTotal: 0, spentTotal: 0, ledger: [], saleReceipts: [], day: newDay(), later: 0, tally: {}, news: {} });
  function sane(s) {
    if (!plain(s) || !Number.isFinite(s.balance) || s.balance < 0) return null;
    const out = { ...s, ...fresh(), balance: Math.floor(s.balance), earnedTotal: num(s.earnedTotal), spentTotal: num(s.spentTotal) };
    out.saleReceipts = Array.isArray(s.saleReceipts) ? s.saleReceipts.filter((id) => typeof id === 'string') : [];
    out.ledger = Array.isArray(s.ledger) ? s.ledger.filter((e) => plain(e) && Number.isFinite(e.amt) && Number.isFinite(e.t)).slice(-MAX_LEDGER) : [];
    if (plain(s.day) && typeof s.day.d === 'string') out.day = { d: s.day.d, earned: num(s.day.earned), sold: num(s.day.sold), keys: plain(s.day.keys) ? s.day.keys : {} };
    if (plain(s.tally)) for (const [id, t] of Object.entries(s.tally)) if (plain(t)) out.tally[id] = { seen: num(t.seen), owed: num(t.owed) };
    if (plain(s.news)) for (const [id, n] of Object.entries(s.news)) if (num(n)) out.news[id] = num(n);
    out.later = Math.min(MAX_LATER, num(s.later));
    // A new day starts a new allowance. A clock moved back does not: what she has had today still counts.
    if (out.day.d < dayKey()) out.day = newDay(); else out.day.d = dayKey();
    return out;
  }
  // Read afresh every time: another page may have changed it.
  function load() {
    let s = null;
    // Not being able to look is not the same as an empty purse: this throws, and every answer below says so.
    const raw = root.localStorage.getItem(KEY);
    if (raw) {
      try { s = sane(JSON.parse(raw)); } catch (e) { s = null; }
      if (!s) try { root.localStorage.setItem(KEY + '.corrupt', raw); } catch (e) { /* full */ }
    }
    return s || fresh();
  }
  // The balance and the reason for it are one save, so they cannot disagree.
  function store(s) { try { root.localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch (e) { return false; } }
  function tell(detail) { try { root.dispatchEvent(new root.CustomEvent('kid:coins', { detail })); } catch (e) { /* no page */ } }
  function push(s, entry) { s.ledger.push({ t: Date.now(), ...entry }); s.ledger = s.ledger.slice(-MAX_LEDGER); }
  const text = (v, most) => String(v || '').slice(0, most);

  // earn(amount, reason, appId, { key, max }): at most `max` awards a day for one key.
  // What goes over the day's limit is not lost: it waits (up to two days' worth) and settle() pays it from the next day.
  function earn(amount, reason, appId, opts = {}) {
    const s = load(), want = num(amount);
    const res = { granted: 0, requested: want, capped: false, repeat: false, waiting: 0, balance: s.balance, dayEarned: s.day.earned, dailyCap: DAILY_CAP };
    if (!want) return res;
    if (opts.key) {
      const used = num(s.day.keys[opts.key]);
      if (used >= (opts.max || 1)) { res.repeat = true; return res; }
      s.day.keys[opts.key] = used + 1;
    }
    const give = Math.min(want, Math.max(0, DAILY_CAP - s.day.earned));
    const wait = Math.min(want - give, MAX_LATER - s.later);
    res.capped = give < want;
    s.later += wait;
    if (give) {
      s.balance += give; s.earnedTotal += give; s.day.earned += give;
      push(s, { amt: give, reason: text(reason || 'reward', 60), app: text(appId, 30), type: 'earn' });
    }
    if (!store(s)) return { ...res, error: true };
    Object.assign(res, { granted: give, waiting: wait, balance: s.balance, dayEarned: s.day.earned });
    tell({ type: 'earn', granted: give, balance: s.balance });
    return res;
  }
  function spend(amount, itemId) {
    const s = load(), cost = num(amount);
    if (!cost) return { ok: false, balance: s.balance, reason: 'bad_amount' };
    if (s.balance < cost) return { ok: false, balance: s.balance, reason: 'not_enough', need: cost - s.balance };
    const id = 's' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
    s.balance -= cost; s.spentTotal += cost;
    push(s, { amt: -cost, reason: 'bought ' + text(itemId || 'item', 60), item: String(itemId || ''), id, type: 'spend' });
    if (!store(s)) return { ok: false, balance: s.balance + cost, reason: 'storage_full' };
    tell({ type: 'spend', balance: s.balance });
    return { ok: true, balance: s.balance, spendId: id, undoUntil: Date.now() + UNDO_MS };
  }
  // A friend buying one of her toys. It has its own daily limit, so trading up and selling can't replace playing.
  const canSell = (amount) => load().day.sold + num(amount) <= SALES_CAP;
  function sell(amount, title) {
    const s = load(), n = num(amount);
    if (!n || s.day.sold + n > SALES_CAP) return { ok: false, balance: s.balance, reason: n ? 'tomorrow' : 'bad_amount' };
    s.balance += n; s.day.sold += n;
    push(s, { amt: n, reason: 'sold ' + text(title, 60), type: 'sale' });
    if (!store(s)) return { ok: false, balance: s.balance - n, reason: 'storage_full' };
    tell({ type: 'sale', granted: n, balance: s.balance });
    return { ok: true, granted: n, balance: s.balance };
  }
  function claimSale(receipt) {
    const s = load(), n = receipt && receipt.amount, id = receipt && receipt.id;
    if (!Number.isInteger(n) || n < 1 || n > 150 || typeof id !== 'string' || !/^[A-Za-z0-9-]{8,80}$/.test(id)) return { ok: false, reason: 'invalid_receipt' };
    if (s.saleReceipts.includes(id)) return { ok: true, repeat: true, granted: 0, balance: s.balance };
    s.saleReceipts.push(id); s.balance += n; s.earnedTotal += n;
    push(s, { amt: n, id, reason: 'sold ' + text(receipt.title || 'my creation', 60), app: 'family-shop', type: 'sale' });
    if (!store(s)) return { ok: false, reason: 'storage_full' };
    tell({ type: 'sale', granted: n, balance: s.balance });
    return { ok: true, granted: n, balance: s.balance };
  }
  function refund(amount, reason) {
    const s = load(), n = num(amount);
    if (!n) return { ok: false, balance: s.balance };
    s.balance += n; push(s, { amt: n, reason: text(reason || 'refund', 60), type: 'refund' });
    if (!store(s)) return { ok: false, balance: s.balance - n };
    tell({ type: 'refund', balance: s.balance });
    return { ok: true, balance: s.balance };
  }
  // Works for 60 seconds. extraBack: coins from a duplicate refund to take back, so it comes out even.
  function undoSpend(spendId, extraBack) {
    const s = load(), e = s.ledger.findLast ? s.ledger.findLast((x) => x.id === spendId) : s.ledger.filter((x) => x.id === spendId).pop();
    if (!e || e.type !== 'spend' || e.undone) return { ok: false, balance: s.balance, reason: 'unknown' };
    if (Date.now() - e.t > UNDO_MS) return { ok: false, balance: s.balance, reason: 'too_late' };
    e.undone = true; s.balance -= e.amt; s.spentTotal = Math.max(0, s.spentTotal + e.amt);
    const back = Math.min(num(extraBack), s.balance);
    if (back) { s.balance -= back; push(s, { amt: -back, reason: 'undo: refund returned', type: 'undo' }); }
    push(s, { amt: -e.amt, reason: 'undo: ' + e.reason, type: 'undo' });
    if (!store(s)) return { ok: false, balance: s.balance, reason: 'storage_full' };
    tell({ type: 'undo', balance: s.balance });
    return { ok: true, balance: s.balance };
  }

  // Brings in what the games' own saves say she has done since last time. What does not fit in today's
  // limit waits for tomorrow; nothing is dropped. The first time, everything comes across at once.
  function settle(now = Date.now()) {
    const s = load(), before = JSON.stringify(s);
    let came = 0, earned = 0;
    const late = Math.min(s.later, Math.max(0, DAILY_CAP - s.day.earned));
    if (late) {
      s.later -= late; s.balance += late; s.earnedTotal += late; s.day.earned += late; s.news.later = num(s.news.later) + late;
      came += late; earned += late;
      push(s, { amt: late, reason: 'saved from before', type: 'earn' });
    }
    for (const t of TALLIES) {
      let raw = null, save = null;
      try { raw = root.localStorage.getItem(t.key); } catch (e) { return 0; }
      if (raw != null) { try { save = JSON.parse(raw); } catch (e) { continue; } if (!save || typeof save !== 'object') continue; }
      const mine = s.tally[t.id], first = !mine;
      if (t.once && !first) continue;
      const count = save ? num(t.of(save, now)) : t.missing || 0, had = first ? 0 : mine.seen;
      if (first && !count && !t.once) continue;
      const due = (first ? 0 : mine.owed) + Math.max(0, count - had) * (t.pays || 1);
      // Moving in is not earning: it is hers already, so no limit applies and her level stays as it was.
      const give = first ? due : Math.min(due, Math.max(0, DAILY_CAP - s.day.earned));
      s.tally[t.id] = { seen: t.falls ? count : Math.max(count, had), owed: due - give };
      if (!give) continue;
      s.balance += give; came += give;
      if (!first) { s.earnedTotal += give; s.day.earned += give; }
      const from = first && !save ? 'start' : t.id;
      s.news[from] = num(s.news[from]) + give;
      if (!first) earned += give;
      push(s, { amt: give, reason: `${t.word}s`, app: t.id, type: first ? 'moved' : 'earn' });
    }
    if (JSON.stringify(s) === before) return 0;
    if (!store(s)) return 0;
    // What was hers already is not a win to cheer about; the shop tells her about it once.
    if (came) tell({ type: earned ? 'earn' : 'moved', granted: earned || came, balance: s.balance });
    return came;
  }
  // What came in since the home screen last said so: [{ id, word, coins }]. Reading it clears it.
  function news() {
    const s = load(), list = [...TALLIES, { id: 'start', word: 'welcome gift' }, { id: 'later', word: 'saved from before' }].filter((t) => s.news[t.id]).map((t) => ({ id: t.id, word: t.word, coins: s.news[t.id] }));
    if (list.length) { s.news = {}; store(s); }
    return list;
  }

  // A page must never stop because of the wallet.
  const safe = (fn, otherwise) => (...args) => { try { return fn(...args); } catch (e) { return otherwise; } };
  const api = {
    KEY, currency: CURRENCY, word, label, dailyCap: DAILY_CAP, salesCap: SALES_CAP, undoMs: UNDO_MS, TALLIES, dayKey,
    // known: her purse could be opened. When it could not, balance() is 0 for sums only: screens show shown(), never a made-up number.
    known: safe(() => !!load(), false), shown: safe(() => String(load().balance), '?'),
    balance: safe(() => load().balance, 0), ledger: safe(() => load().ledger.reverse(), []), waiting: safe(() => load().later, 0), todayEarned: safe(() => load().day.earned, 0), earnedTotal: safe(() => load().earnedTotal, 0),
    earn: safe(earn, { granted: 0, error: true }), spend: safe(spend, { ok: false, reason: 'error' }), refund: safe(refund, { ok: false }),
    undoSpend: safe(undoSpend, { ok: false, reason: 'error' }), claimSale: safe(claimSale, { ok: false }), sell: safe(sell, { ok: false }), canSell: safe(canSell, false),
    settle: safe(settle, 0), news: safe(news, []), _reset() {},
  };
  if (root.document && root.localStorage) {
    api.settle();
    // Reading points can be earned and spent in one visit, so they are looked at after every tap there.
    if (/^\/reading\//.test(root.location.pathname)) root.addEventListener('click', () => root.setTimeout(api.settle, 0));
    root.addEventListener('pagehide', () => api.settle());
  }
  return api;
});
