// The Treasure Chest, the one shop. Everything is bought with Ammer Bucks she earned by playing and making; there is nothing here
// for real money, nothing runs out, and anything can be given back for a minute.
(function () {
  const C = window.KidCoins, U = window.KidUnlocks, K = window.KidShopCatalog, L = window.KidShopLogic;
  const $ = (id) => document.getElementById(id);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function button(cls, text, tap) { const b = el('button', cls, text); b.type = 'button'; b.onclick = tap; return b; }
  function img(src) { const i = new Image(); i.alt = ''; i.src = src; return i; }
  const price = (n) => { const s = el('span'); s.append(el('i', 'coin'), ` ${n}`); return s; };

  // ---------- pictures ----------
  const TINT = { box: '#ffe0ec', sparkle: '#e9e0ff', tap: '#ddf6ea', glow: '#fff1c9', squishy: '#dff3ff' };
  function art(kind, item) {
    const a = el('div', 'art');
    a.style.setProperty('--tint', TINT[kind] || '#ffe9d6');
    if (kind === 'box') a.append(img(`pics/${item.id.replace('.', '-')}.svg`));
    else if (kind === 'squishy') a.append(img(`pics/sq-${item.id}.webp`));
    else if (kind === 'glow') a.style.background = item.css === 'rainbow' ? 'conic-gradient(#ff8fbd,#ffe08a,#8fe0b0,#8fd0ff,#c6a5ff,#ff8fbd)' : `radial-gradient(circle,#fff 12%,${item.css})`;
    else a.append(item.emoji);
    return a;
  }

  // ---------- shelves ----------
  const TABS = [
    { id: 'squishies', name: 'Squishies', kinds: [['box', 'Surprise boxes', 'A new squishy for your collection. If you have it already, some Ammer Bucks come back.']] },
    { id: 'dress', name: 'Fashion', kinds: [['sparkle', 'Sparkles', 'Wear them in your fashion show.'], ['glow', 'Glows', 'A soft light all around your show.']] },
    { id: 'mine', name: 'My things' },
  ];
  if (K && K.LISTS.tap) TABS.splice(2, 0, { id: 'taps', name: 'Tap magic', kinds: [['tap', 'Tap magic', 'What flies up when you tap, all over Ammerland.']] });
  let tab = TABS.find((t) => `#${t.id}` === location.hash) || TABS[0];

  function card(kind, item) {
    const box = el('div', 'item'), mine = kind !== 'box' && U.has(item.id), have = C.balance();
    box.append(art(kind, item), el('strong', '', item.name));
    if (item.blurb) box.append(el('small', '', item.blurb));
    if (item.odds) {
      const odds = el('div', 'odds');
      for (const [r, n] of Object.entries(item.odds)) if (n) odds.append(el('span', '', `${r} ${n}%`));
      box.append(odds);
    }
    if (mine) { box.append(useButton(kind, item)); return box; }
    const wished = L.isWished(item.id);
    if (kind !== 'box') {
      const heart = button('heart', wished ? '♥' : '♡', () => { L.toggleWish(item.id); draw(); });
      heart.setAttribute('aria-pressed', String(wished));
      heart.setAttribute('aria-label', wished ? `Take ${item.name} off my wishes` : `Wish for ${item.name}`);
      box.append(heart);
    }
    if (have < item.cost) {
      const save = el('div', 'save', `${C.label(item.cost - have)} to go`), bar = el('i');
      bar.style.setProperty('--part', `${Math.round((have / item.cost) * 100)}%`);
      save.append(bar); box.append(save);
    }
    const buy = button(`buy${have < item.cost ? ' no' : ''}`, '', () => (C.balance() < item.cost ? say(`${C.label(item.cost - C.balance())} more and it's yours. Play or make something to earn.`) : choose(kind, item)));
    buy.append(price(item.cost));
    buy.setAttribute('aria-label', `${item.name}, ${C.label(item.cost)}`);
    box.append(buy);
    return box;
  }
  function useButton(kind, item) {
    if (kind === 'tap') {
      const on = window.TapShop.on() === item.id;
      const b = button('buy mine', on ? '✓ On' : 'Turn on', () => { window.TapShop.set(on ? '' : item.id); if (ask.open) ask.close(); draw(); });
      b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', `${item.name}, ${on ? 'on. Turn off' : 'turn on'}`);
      return b;
    }
    const go = el('a', 'buy mine', kind === 'squishy' ? 'Play' : 'Wear it');
    go.href = kind === 'squishy' ? '/fidget-trade/index.html' : '/dress-to-impress/index.html';
    go.addEventListener('click', () => { if (kind === 'sparkle' || kind === 'glow') wear(kind, item); });
    return go;
  }
  // Puts it on her look, so it's there when Dress Up opens. (The save belongs to shared/dress-sparkle.js.)
  function wear(kind, item) {
    try {
      const KEY = 'kid.dress.sparkle.v1', old = JSON.parse(localStorage.getItem(KEY) || 'null'), s = old && Array.isArray(old.placed) ? old : { placed: [], glow: '' };
      if (kind === 'glow') s.glow = item.id;
      else if (!s.placed.some((p) => p.id === item.id)) s.placed.push({ id: item.id });
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch (e) { /* it can still be put on from the Sparkles button there */ }
  }
  function section(title, about, cards, wide) {
    const grid = el('div', `grid${wide ? ' wide' : ''}`);
    grid.append(...cards);
    return [el('h2', '', title), ...(about ? [el('p', 'about', about)] : []), grid];
  }
  function mine() {
    const out = [], wishes = L.wishList().map((id) => K.lookup(id)).filter((h) => h && !U.has(h.item.id));
    if (wishes.length) out.push(...section('My wishes', '', wishes.map((h) => card(h.kind, h.item))));
    const all = L.owned();
    if (all.length) out.push(...section('Mine', '', all.map(({ kind, item }) => (kind === 'squishy' ? squishy(item) : card(kind, item)))));
    if (!out.length) out.push(el('p', 'none', 'Things you buy live here. Tap a ♡ on anything you love and it waits for you here too.'));
    const jokes = el('a', 'link', 'My joke book (always free)'); jokes.href = 'jokes.html';
    out.push(jokes);
    return out;
  }
  function squishy(item) { const box = el('div', 'item'); box.append(art('squishy', item), el('strong', '', item.name), useButton('squishy', item)); return box; }

  let shown = null;
  function draw() {
    // Her purse would not open: no made-up number, nothing to buy. saves.js offers Try again and the way back to her room.
    if (!C.known()) {
      $('balance').textContent = '?'; $('purse').setAttribute('aria-label', 'Your Ammer Bucks would not open'); $('tabs').replaceChildren();
      $('shelf').replaceChildren(el('p', 'none', "Your Ammer Bucks wouldn't open just now. They're safe!"), button('buy', 'Try again', () => location.reload()));
      return;
    }
    const now = C.balance();
    $('balance').textContent = now;
    $('purse').setAttribute('aria-label', C.label(now));
    if (shown !== null && shown !== now) { $('purse').classList.remove('bump'); void $('purse').offsetWidth; $('purse').classList.add('bump'); }
    shown = now;
    $('tabs').replaceChildren(...TABS.map((t) => {
      const b = button('', t.name, () => { tab = t; history.replaceState(null, '', `#${t.id}`); draw(); scrollTo(0, 0); });
      b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(t === tab));
      return b;
    }));
    $('shelf').replaceChildren(...(tab.kinds ? tab.kinds.flatMap(([kind, title, about]) => section(title, about, K.LISTS[kind].map((i) => card(kind, i)), kind === 'box')) : mine()));
  }

  // ---------- buying ----------
  let quiet = 0;
  function say(words) { $('say').textContent = words; $('say').hidden = false; clearTimeout(quiet); quiet = setTimeout(() => { $('say').hidden = true; }, 3500); }
  const ask = $('ask');
  function choose(kind, item) {
    const row = el('div', 'choices');
    row.append(button('buy no', 'Not now', () => ask.close()), button('buy', 'Yes!', () => buy(kind, item)));
    ask.className = '';
    ask.replaceChildren(art(kind, item), el('h2', '', `Get the ${item.name}?`), el('p', '', `It costs ${C.label(item.cost)}. You'll have ${C.balance() - item.cost} left.`), row);
    ask.showModal();
  }
  function buy(kind, item) {
    const r = L.buy(kind, item.id);
    if (!r.ok) { ask.close(); say(r.reason === 'owned' ? 'You already have that one.' : "That didn't work, so nothing was spent."); draw(); return; }
    offerBack(r.purchase);
    draw();
    if (kind === 'box') { open(r.purchase, item); return; }
    done(art(kind, item), `${item.name} is yours!`, '', useButton(kind, item));
  }
  function done(picture, title, words, action, rarity) {
    const row = el('div', 'choices');
    row.append(button('buy no', 'Close', () => ask.close()), action);
    ask.className = 'out';
    ask.replaceChildren(picture, ...(rarity ? [el('span', `rarity ${rarity}`, rarity)] : []), el('h2', '', title), ...(words ? [el('p', '', words)] : []), row);
    if (window.WOW) window.WOW.celebrate();
  }
  // What was in it is already saved before the box starts to shake.
  function open(p, box) {
    const show = () => {
      if (!ask.open || now !== ask.dataset.turn) return;
      const link = useButton('squishy', p.squishy);
      done(art('squishy', p.squishy), p.squishy.name, p.dup ? `You have this one, so ${C.label(p.refund)} came back.` : 'A new one for your collection!', link, p.squishy.rarity);
    };
    const now = ask.dataset.turn = String(Date.now());
    ask.className = 'shaking';
    ask.replaceChildren(art('box', box), el('h2', '', "What's inside?"));
    setTimeout(show, calm ? 200 : 1450);
  }

  // ---------- changed my mind ----------
  let last = null, ticking = 0;
  function offerBack(p) {
    last = p;
    clearInterval(ticking);
    const tick = () => { if (last !== p || Date.now() > p.until) { clearInterval(ticking); last = null; $('undo').hidden = true; } };
    $('undo').firstElementChild.textContent = `Got ${p.squishy ? p.squishy.name : p.name}.`;
    $('undo').hidden = false;
    ticking = setInterval(tick, 500);
  }
  $('undo').lastElementChild.onclick = () => {
    if (!last) return;
    const r = L.undo(last);
    if (r.ok && last.id === window.TapShop?.on()) window.TapShop.set('');
    last = null; $('undo').hidden = true;
    say(r.ok ? 'No problem. Your Ammer Bucks are back.' : "It's been a little too long to give that back.");
    draw();
  };

  if (![C, U, K, L].every(Boolean)) { $('shelf').append(el('p', 'none', 'The shop is resting. Your Ammer Bucks are safe.')); return; }
  addEventListener('storage', draw);
  // What came in quietly since she was last here: old sparks, points and stars, and what the games counted.
  const news = C.news();
  if (news.length) {
    $('news').textContent = `New in your purse: ${news.map((n) => (n.id === 'start' ? `a welcome gift of ${n.coins}` : n.id === 'later' ? `${n.coins} saved from before` : `${n.coins} from ${n.word}s`)).join(', ')}.`;
    $('news').hidden = false;
  }
  draw();
})();
