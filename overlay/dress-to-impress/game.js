// The Dress Up screen: dressing room, saved designs, lookbook, the show and its results.
// 3D lives in stage.js, wardrobe rules in logic.js, judges and rivals in show.js.
(function () {
  const L = window.DressLogic, S = window.DressSaves, W = window.DressShow, K = window.DressLooks, voice = window.DressVoice, sound = window.DressSounds;
  const { CATEGORIES, THEMES } = L;
  const $ = (id) => document.getElementById(id);
  const storage = window.localStorage;
  const el = (tag, props, ...kids) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...kids.filter((k) => k != null));
    return node;
  };
  const button = (text, onClick, props) => el('button', { type: 'button', textContent: text, onclick: onClick, ...props });
  const press = (node, on) => node.setAttribute('aria-pressed', String(!!on));
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // She starts with hair on; "none" is still there to choose.
  const HAIR = { girl: 'hair_brown_bob_PLACEHOLDER', boy: 'hair_brown_short_crop' };
  const withHair = (next) => L.wear(next, 'hair', HAIR[next.body]);
  // A plain outfit to begin with: something to change, not a blank doll.
  const START = { girl: ['top_purple_tshirt', 'bottom_light_blue_jeans', 'shoes_pink_sneakers_PLACEHOLDER'], boy: ['top_blue_tshirt', 'bottom_blue_jeans', 'shoes_white_sneakers'] };
  const starter = (body) => START[body].reduce((l, id) => L.wear(l, id.split('_')[0], id), withHair(L.emptyLook(body)));
  let career = W.career(S.one(storage, S.KEYS.career));
  const mayWear = (id) => W.canWear(career, id);
  // She comes back to exactly what she was making, even if the tablet was switched off mid-tap.
  const kept = S.one(storage, S.KEYS.now);
  let look = kept && kept.look ? L.lookFrom(kept.look) : starter('girl');
  let theme = kept && THEMES[kept.theme] ? kept.theme : W.tonight(new Date());
  const keepNow = () => S.write(storage, S.KEYS.now, { look: L.savedLook(look, theme), theme });
  let category = 'top', slot = 'top', part = 'main';
  let phase = 'dressing';
  const undo = [];

  // ---------- the 3D stage (arrives a moment after the buttons) ----------
  let stage = null;
  const waiting = [];
  const whenStage = (fn) => { if (stage) fn(); else waiting.push(fn); };
  function stageReady() {
    stage = window.DressStage;
    if (!stage) return;
    stage.mount($('stage'));
    stage.setTheme(theme);
    stage.dress(look);
    if (location.hash === '#glam') stage.focus('glam'); // straight in close on her face
    paintSwatches();
    while (waiting.length) waiting.shift()();
    document.documentElement.classList.add('ready');
    document.body.dataset.ready = '1';
    if (!stage.ok) { $('loading').textContent = '👗'; document.documentElement.classList.remove('ready'); }
  }
  addEventListener('dress-stage', stageReady);

  // ---------- dressing room ----------
  const ME = 'dress.me';
  const myself = () => { try { const m = JSON.parse(storage.getItem(ME)); return m && typeof m === 'object' ? { skin: m.skin | 0, eyes: m.eyes | 0 } : null; } catch (e) { return null; } };
  if (myself() && !look.me) look.me = myself();
  // Saved first, on this very tap, before anything is drawn. nextSlot is what her colours change now.
  function change(next, nextSlot, undoing) {
    if (!undoing) { undo.push(look); if (undo.length > 30) undo.shift(); }
    look = next;
    keepNow();
    if (nextSlot) slot = nextSlot;
    if (!look.items[slot]) slot = L.SLOTS.find((s) => look.items[s] && L.tabOf(s) === category) || category;
    if (stage) stage.dress(look, true);
    showSelection();
  }
  function undoLast() {
    if (!undo.length) return;
    sound.play('whoosh');
    const body = look.body;
    change(undo.pop(), '', true);
    if (body !== look.body || category === 'me') showCategory(category);
  }
  const specOf = (s) => K.SPEC[look.items[s]] || {};
  function showSelection() {
    const worn = new Set(Object.values(look.items));
    for (const b of $('grid').querySelectorAll('button.wear')) {
      if (!b.dataset.item) { press(b, !L.SLOTS.some((s) => look.items[s] && L.tabOf(s) === category)); continue; }
      const style = look.styles[L.wornIn(look, b.dataset.item)];
      if (b.dataset.design) press(b, worn.has(b.dataset.item) && style && style.color === b.dataset.color && style.type === Number(b.dataset.type));
      else press(b, worn.has(b.dataset.item));
    }
    const style = look.styles[slot], choices = partsOf(slot);
    if (!choices.some(([p]) => p === part)) part = 'main';
    $('style').classList.toggle('idle', category === 'me' || !look.items[slot]);
    $('parts').replaceChildren(...(choices.length > 1 ? choices.map(([p, name]) => {
      const b = button(name, () => { part = p; sound.play('pop'); showSelection(); if (stage) stage.focus(p === 'skirt' ? 'skirt' : slot); });
      const dot = el('i'); dot.style.background = colorNow(p); b.prepend(dot); press(b, p === part);
      return b;
    }) : []));
    const now = colorNow(part), touched = part === 'main' ? style : part === 'ink' || (style && style[part]);
    for (const b of $('swatches').children) press(b, touched && b.dataset.color === now);
    const type = part === 'skirt' ? ((style || {}).skirt || {}).type : (style || {}).type;
    $('patterns').classList.toggle('off', part === 'trim' || part === 'ink');
    for (const b of $('patterns').querySelectorAll('[data-type]')) press(b, Number(b.dataset.type) === (type || 0));
    $('undo').disabled = !undo.length;
    showWearing();
    paintSwatches();
  }
  // Which parts of this piece can have their own colour, in her words.
  function partsOf(s) {
    const spec = specOf(s), style = look.styles[s] || {}, out = [['main', spec.dress ? 'Top' : 'Color']];
    if (!look.items[s]) return out;
    if (spec.dress) out.push(['skirt', 'Skirt']);
    if (style.type) out.push(['ink', 'Pattern']);
    if (spec.t) out.push(['trim', 'Trim']);
    return out;
  }
  function colorNow(p) {
    const spec = specOf(slot), style = look.styles[slot] || {}, main = style.color || spec.c || '#ff6fae';
    return p === 'ink' ? style.pattern || L.patternColorFor(main) : p === 'trim' ? style.trim || spec.t || '#ffffff' : p === 'skirt' ? (style.skirt || {}).color || main : main;
  }
  // Everything she has on, as little pictures on the stage. Tap one to colour it.
  const ORDER = ['head', 'hair', 'face', 'neck', 'back', 'over', 'top', 'bottom', 'wrist', 'hand', 'accessory', 'legs', 'shoes'];
  const picture = (id) => `thumbs/${id.split('_')[0]}/${id}.png`;
  function showWearing() {
    const list = ORDER.filter((s) => look.items[s] && !(s === 'bottom' && L.isDress(look)));
    $('wearing').replaceChildren(...list.map((s) => {
      const id = look.items[s], b = button('', () => { sound.play('pop'); slot = s; if (L.tabOf(s) === category) showSelection(); else showCategory(L.tabOf(s), s); if (stage) stage.focus(s); }, { ariaLabel: `Color the ${L.displayName(id)}` });
      b.append(el('img', { src: picture(id), alt: '' }));
      if (look.styles[s]) { const dot = el('i'); dot.style.background = look.styles[s].color; b.append(dot); }
      press(b, s === slot && category !== 'me');
      return b;
    }));
  }
  // Pattern buttons show the pattern itself, in the colour she picked.
  let swatchColor = '';
  function paintSwatches() {
    const color = part === 'skirt' ? colorNow('skirt') : (look.styles[slot] || {}).color || '#b36bd9';
    if (!stage || color === swatchColor) return;
    swatchColor = color;
    for (const b of $('patterns').querySelectorAll('[data-type]')) {
      b.style.backgroundImage = `url(${stage.swatch(Number(b.dataset.type), color, L.patternColorFor(color))})`;
      b.classList.add('drawn');
    }
  }
  function cell(name, id, onClick, src) { // one tile
    const b = button('', onClick, { className: 'wear', title: name, ariaLabel: name });
    b.dataset.item = id;
    b.append(src ? el('img', { src, alt: '', loading: 'lazy' }) : '🚫');
    return el('div', { className: 'cell' }, b);
  }
  function meChoices() {
    const row = (name, ...kids) => el('div', { className: 'wide' }, el('h3', { textContent: name }), ...kids);
    const dot = (label, hex, on, pick, text) => { const b = button(text || (hex ? '' : '🚫'), pick, { ariaLabel: label }); if (hex) b.style.background = hex; press(b, on); return b; };
    const own = { skin: 0, eyes: look.body === 'boy' ? 1 : 0, ...look.me };
    const setMe = (key, i) => () => { const me = { ...own, [key]: i }; S.write(storage, ME, me); sound.play('pop'); change({ ...look, me }); showCategory('me'); };
    const makeup = look.paint || {};
    const setPaint = (key, i) => () => { const next = { ...makeup, [key]: i }; if (!i) delete next[key]; const out = { ...look, paint: next }; if (!Object.keys(next).length) delete out.paint; sound.play(i ? 'sparkle' : 'whoosh'); change(out); showCategory('me'); };
    const paints = (name, key, list) => row(name, ...list.map((hex, i) => dot(`${name} ${i || 'off'}`, hex, (makeup[key] || 0) === i, setPaint(key, i))));
    return [
      row('Doll', dot('Girl doll', '', look.body === 'girl', () => setBody('girl'), '👧'), dot('Boy doll', '', look.body === 'boy', () => setBody('boy'), '👦')),
      row('Face paint', ...K.ART.map((icon, i) => dot(`Face paint ${i || 'off'}`, '', (makeup.art || 0) === i, setPaint('art', i), icon))),
      paints('Lips', 'lips', K.LIPS), paints('Eye sparkle', 'lids', K.LIDS), paints('Cheeks', 'cheeks', K.CHEEKS),
      row('Eyes', ...K.EYES.map((hex, i) => dot(`Eyes ${i + 1}`, hex, own.eyes === i, setMe('eyes', i), '👁️'))),
      row('Skin', ...K.SKIN.map((hex, i) => dot(`Skin ${i + 1}`, hex, own.skin === i, setMe('skin', i)))),
    ];
  }
  function showCategory(next, wantSlot) {
    const same = category === next;
    category = next;
    if (wantSlot) slot = wantSlot;
    else if (next !== 'me' && (!look.items[slot] || L.tabOf(slot) !== next)) slot = L.SLOTS.find((s) => look.items[s] && L.tabOf(s) === next) || next;
    for (const b of $('tabs').children) press(b, b.dataset.category === category);
    const grid = $('grid'), top = same && grid.dataset.category === category ? grid.scrollTop : 0;
    grid.dataset.category = category;
    grid.replaceChildren(...(category === 'me' ? meChoices() : shelfCells()));
    grid.scrollTop = top;
    showSelection();
  }
  function shelfCells() {
    const pickItem = (id) => () => {
      if (!mayWear(id)) { const more = W.waitFor(id) - career.shows; sound.play('pop'); toast(`🎁 A present! It opens after ${more} more ${more === 1 ? 'show' : 'shows'}.`); return; }
      sound.play('pop');
      const result = L.choose(look, category, id);
      part = 'main';
      change(result.look, result.slot);
      if (stage) stage.focus(category);
    };
    const shelf = (name, cells) => [el('h3', { textContent: name }), ...cells];
    const none = cell('None', '', () => { sound.play('whoosh'); let bare = look; for (const s of L.SLOTS) if (bare.items[s] && L.tabOf(s) === category) bare = L.wear(bare, s, ''); change(bare); });
    // Her own saved designs lead.
    const mine = [];
    for (const design of S.list(storage, S.KEYS.designs)) {
      if (L.tabOf(design.category) !== category || !L.allowed(look.body, design.category, design.base_item_id)) continue;
      const box = cell(design.name || 'My design', design.base_item_id, () => { sound.play('sparkle'); part = 'main'; change(wearMine(design), design.category); }, picture(design.base_item_id));
      box.firstChild.dataset.design = design.id;
      box.firstChild.dataset.color = design.color;
      box.firstChild.dataset.type = design.pattern_type || 0;
      const dot = el('i', { className: 'dot' });
      dot.style.background = design.color;
      box.append(dot, button('×', () => {
        S.write(storage, S.KEYS.designs, S.list(storage, S.KEYS.designs).filter((d) => d.id !== design.id));
        showCategory(category);
      }, { className: 'remove', ariaLabel: `Delete ${design.name}` }));
      mine.push(box);
    }
    const shelves = L.shelves(look.body, category, (id) => K.SPEC[id].kind).map(({ name, ids }) => {
      const cells = [...ids.filter(mayWear), ...ids.filter((id) => !mayWear(id))].map((id) => {
        const locked = !mayWear(id), box = cell(L.displayName(id) + (locked ? ', a present for later' : ''), id, pickItem(id), picture(id));
        if (locked) { box.classList.add('locked'); box.append(el('i', { className: 'tag', textContent: '🎁' })); }
        else if (THEMES[theme].matches.includes(id)) box.append(el('i', { className: 'tag', textContent: THEMES[theme].emoji }));
        return box;
      });
      return [name, cells];
    });
    shelves[0][1].unshift(none);
    return [...(mine.length ? shelf('My designs', mine) : []), ...shelves.flatMap(([name, cells]) => shelf(name, cells))];
  }
  const wearMine = (design) => L.wearDesign(design.category === 'bottom' && L.isDress(look) ? L.wear(look, 'top', '') : look, design);
  const baseColor = () => (look.styles[slot] || {}).color || specOf(slot).c || '#ff6fae';
  function setBody(body) {
    sound.play('pop');
    const next = L.changeBody(look, body);
    change(look.items.hair && !next.items.hair ? withHair(next) : next);
    showCategory(category);
  }
  function setTheme(name) {
    theme = name;
    const t = THEMES[name];
    $('themeButton').textContent = `${t.emoji} ${name}`;
    $('themeButton').title = t.hint;
    const root = document.documentElement.style;
    root.setProperty('--stage', t.color);
    root.setProperty('--stage-top', L.darken(t.color, 0.2));
    root.setProperty('--floor', L.lighten(t.color, 0.2));
    root.setProperty('--page', L.lighten(t.color, 0.4));
    if (stage) stage.setTheme(name);
    showFans();
  }
  function newRound() {
    let next = W.tonight(new Date());
    while (next === theme) next = L.pick(Object.keys(THEMES));
    setTheme(next);
    look = { ...starter(look.body), ...(look.me ? { me: look.me } : {}) };
    undo.length = 0;
    keepNow();
    backToDressing();
  }
  function backToDressing() {
    phase = 'dressing';
    voice.stop();
    sound.halt();
    $('show').hidden = true;
    busy();
    resetClock();
    if (stage) { stage.room(); stage.mount($('stage')); stage.dress(look); stage.focus('all'); }
    showFans();
    showCategory(category);
  }
  // Her fans and rank, on the stage.
  function showFans() {
    const l = W.level(career.fans);
    $('fans').textContent = `${career.fans ? `💜 ${career.fans} fans` : '💜 New here'} · ${l.name}`;
    $('fans').hidden = !career.shows;
  }

  // ---------- the round clock: friendly, and off with one tap ----------
  const ROUND = 300;
  let clockOn = storage.getItem(S.KEYS.clock) !== 'off', left = ROUND, clockAt = performance.now();
  function showClock() {
    const m = Math.floor(left / 60), s = String(Math.ceil(left) % 60).padStart(2, '0');
    $('clock').textContent = clockOn ? `⏰ ${Math.floor(Math.ceil(left) / 60)}:${s}` : '♾️';
    $('clock').setAttribute('aria-label', clockOn ? `Clock, ${m} minutes left. Tap to turn it off.` : 'No clock. Tap to turn it on.');
    $('clock').classList.toggle('soon', clockOn && left <= 30);
  }
  function resetClock() { left = ROUND; showClock(); }
  function tick() {
    const now = performance.now(), dt = Math.min(1, (now - clockAt) / 1000);
    clockAt = now;
    if (!clockOn || phase !== 'dressing' || paused() || !$('modal').hidden || document.body.dataset.ready !== '1') return;
    left = Math.max(0, left - dt);
    showClock();
    if (left > 0) return;
    left = 120; showClock();
    sound.play('sparkle');
    openModal("The show's about to start!", el('p', { textContent: 'Ready to walk? You can have more time, too.' }),
      el('div', { className: 'choices' }, button('🌟 Show it off!', showOff, { className: 'primary' }), button('⏰ 2 more minutes', closeModal), button('♾️ No clock', () => { closeModal(); toggleClock(); })));
  }
  function toggleClock() {
    clockOn = !clockOn;
    S.write(storage, S.KEYS.clock, clockOn ? 'on' : 'off');
    sound.play('pop');
    resetClock();
    toast(clockOn ? '⏰ Five minutes until the show!' : '♾️ Clock off. Take all the time you like!');
  }

  function saveDesign() {
    const c = slot, id = look.items[c];
    if (!id) return;
    const design = L.designOf(look, c, baseColor());
    if (!S.write(storage, S.KEYS.designs, [...S.list(storage, S.KEYS.designs), design])) { toast("No room left to save. Ask a grown-up!"); return; }
    sound.play('sparkle');
    change(L.wearDesign(look, design), c);
    showCategory(category);
    toast('Saved! 💾');
  }

  // ---------- small shared pieces ----------
  let toastTimer = 0;
  function toast(text) {
    $('toast').textContent = text;
    $('toast').hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { $('toast').hidden = true; }, 2600);
  }
  // Hides the sparkle closet's buttons while something else is on screen.
  const busy = () => document.body.classList.toggle('busy', !$('modal').hidden || phase !== 'dressing');
  function openModal(title, ...body) {
    $('modalTitle').textContent = title;
    $('modalBody').replaceChildren(...body);
    $('modal').hidden = false;
    $('modalBody').scrollTop = 0;
    busy();
  }
  function closeModal() { $('modal').hidden = true; $('modalBody').replaceChildren(); busy(); }

  function pickTheme() {
    const choices = Object.entries(THEMES).map(([name, t]) => {
      const b = button('', () => { setTheme(name); keepNow(); closeModal(); showCategory(category); });
      b.append(el('b', { textContent: t.emoji }), name + (name === W.tonight(new Date()) ? '\n💜💜 Double fans today' : ''));
      press(b, name === theme);
      return b;
    });
    openModal('Pick a theme', el('p', { textContent: 'Themes are just for fun ideas. Dress however you like!' }), el('div', { className: 'choices' }, ...choices));
  }
  function howToPlay() {
    const steps = [
      ['1. Get dressed 👗', 'Tap clothes to put them on, and tap again to take them off. Jackets go over tops and dresses, and you can wear lots of extras at once.'],
      ['2. Make it yours 🎨', 'Tap a piece on the stage, then pick a color or a pattern. The buttons above the colors change just the trim, the pattern or the skirt. The 🙂 tab has face paint.'],
      ['3. Show it off 🌟', 'Two other models walk, then you! Tap a pose and the cameras flash.'],
      ['4. Win ribbons 🎀', 'Three judges say what they love. Every show brings fans, and some shows bring a present for your wardrobe.'],
      ['The clock ⏰', 'Tap the clock to turn it off. There is no rush.'],
    ];
    openModal('How to play', ...steps.flatMap(([h, p]) => [el('h3', { textContent: h }), el('p', { textContent: p })]),
      button("Let's play!", closeModal, { className: 'primary', id: 'tutorialGo' }));
  }

  // ---------- little pictures, drawn one per frame so nothing stalls ----------
  const queue = [];
  function drawNext() {
    const next = queue.shift();
    if (next && next.canvas.isConnected && stage) next.draw(next.canvas);
    if (queue.length) requestAnimationFrame(drawNext);
  }
  function doll(wanted) {
    return drawn(280, 350, (canvas) => stage.portrait(canvas, wanted));
  }
  function drawn(width, height, draw) {
    const canvas = el('canvas', { width, height });
    queue.push({ canvas, draw });
    if (queue.length === 1) whenStage(() => requestAnimationFrame(drawNext));
    return canvas;
  }

  // ---------- lookbook ----------
  // Three ribbons for every theme, one from each judge.
  function ribbonWall() {
    const won = Object.keys(career.ribbons).length, themes = Object.keys(THEMES), next = W.nextGift(career);
    return el('details', { className: 'ribbons', open: true }, el('summary', { textContent: `🎀 My ribbons: ${won} of ${themes.length * 3}` }),
      el('div', {}, ...themes.map((name) => el('p', {}, el('b', { textContent: THEMES[name].emoji }), ...Object.entries(W.RIBBONS).map(([judge, [icon, kind]]) => {
        const has = career.ribbons[`${name}|${judge}`];
        return el('span', { textContent: icon, className: has ? 'won' : '', ariaLabel: `${name} ${kind} Ribbon${has ? '' : ', not yet'}`, role: 'img' });
      })))),
      next ? el('p', { textContent: `🎁 Next present in ${next.more} ${next.more === 1 ? 'show' : 'shows'}!` }) : null);
  }
  function lookbook() {
    const saved = S.list(storage, S.KEYS.looks).reverse();
    if (!saved.length) { openModal('My Lookbook', ribbonWall(), el('p', { textContent: 'No saved looks yet! Play a round and tap Save to Lookbook.' })); return; }
    openModal('My Lookbook', ribbonWall(), el('div', { className: 'looks' }, ...saved.map((entry) => el('figure', {},
      // A damaged entry shows a question mark, never a half-made doll.
      Object.keys(L.lookFrom(entry, look.body).items).length ? doll(L.lookFrom(entry, look.body)) : el('span', { className: 'lost', textContent: '❓' }),
      el('figcaption', { textContent: (entry.theme || 'Saved look') + (entry.stars ? `  ${'⭐'.repeat(entry.stars)}` : '') }),
      button('👗 Wear this look', () => {
        const next = L.lookFrom(entry, look.body);
        // A damaged entry never undresses the doll she has now.
        if (!Object.keys(next.items).length) { toast("That one won't open. Pick another!"); return; }
        if (!next.me && look.me) next.me = look.me;
        if (THEMES[entry.theme]) setTheme(entry.theme);
        closeModal();
        change(next);
        showCategory(category);
      }),
      button('🗑️ Remove', () => {
        S.write(storage, S.KEYS.looks, S.list(storage, S.KEYS.looks).filter((e) => e.id !== entry.id));
        lookbook();
      }),
    ))));
  }

  // ---------- sparkle shop (same ids and prices as the shop page) ----------
  function shop() {
    const catalog = window.KidShopCatalog, coins = window.KidCoins, unlocks = window.KidUnlocks;
    if (!catalog || !coins || !unlocks) { openModal('Treasure Chest', el('p', { textContent: 'The Treasure Chest is resting right now.' })); return; }
    if (!coins.known()) { openModal('Treasure Chest', el('p', { textContent: 'Your Ammer Bucks wouldn’t open just now. They’re safe!' }), button('Try again', () => location.reload()), button('Back to my room', () => { location.href = '/index.html'; })); return; }
    const balance = el('h3'), message = el('p', { textContent: 'Tap a sparkle to get it. Sparkles you own can be placed on your look!' });
    const grid = el('div', { className: 'choices', id: 'shopGrid' });
    let armed = '';
    const items = [...catalog.SPARKLES.map((i) => ({ ...i, kind: 'sparkle' })), ...catalog.GLOWS.map((i) => ({ ...i, kind: 'glow' }))];
    const paint = () => {
      balance.textContent = `You have ${coins.label(coins.balance())}.`;
      grid.replaceChildren(...items.map((item) => {
        const owned = unlocks.has(item.id);
        const line = owned ? (item.kind === 'sparkle' ? 'Yours! Tap to place' : 'Yours!')
          : armed === item.id ? `Tap again to get it for ${coins.label(item.cost)}` : coins.label(item.cost);
        const b = button('', () => choose(item));
        b.dataset.id = item.id;
        b.append(el('b', { textContent: item.emoji }), `${item.name}\n${line}`);
        return b;
      }));
    };
    const choose = (item) => {
      if (unlocks.has(item.id)) {
        if (item.kind !== 'sparkle') { message.textContent = `You already have ${item.name}. Pick it from Sparkles on your look!`; return; }
        closeModal();
        const closet = $('hd-open');
        if (closet && !$('hd-panel').classList.contains('open')) closet.click();
        return;
      }
      if (armed !== item.id) { armed = item.id; paint(); return; }
      armed = '';
      const result = L.buy(coins, unlocks, item.id, item.cost);
      if (result.ok) { sound.play('sparkle'); message.textContent = `You got ${item.name}!`; }
      else if (result.reason === 'not_enough') message.textContent = `You need ${coins.label(Math.max(result.need, 1))} more. Keep dressing up to earn them!`;
      else if (result.reason === 'owned') message.textContent = 'You already have it!';
      else message.textContent = 'The shop is resting right now. Try again in a bit.';
      paint();
    };
    paint();
    openModal('Sparkle shop', balance, message, grid);
  }
  const earn = (amount, key) => {
    const result = window.KidCoins && window.KidCoins.earn(amount, key, 'dress', { key, max: 3 });
    return result && !result.error ? result : null;
  };

  // ---------- the runway show ----------
  const flash = (strength) => { if (!calm) $('flash').animate([{ opacity: 0 }, { opacity: strength, offset: 0.14 }, { opacity: 0 }], 420); };
  // The music waits while the time cover or the "go back?" question is up.
  const paused = () => document.hidden || !!$('parent-cover') || document.documentElement.hasAttribute('data-paused');
  setInterval(() => { sound.hold(paused()); voice.check(); sound.duck(voice.talking); if (stage && stage.talking) stage.talking(voice.talking); }, 250);
  // Someone speaks, and the show waits for them to finish.
  const speak = (who, text) => { const on = voice.say(who, text); if (stage) stage.talking(on); sound.duck(on); };
  const me = window.myName ? window.myName() : '';
  const CAPTION = { walk: me ? `Here comes ${me}!` : 'Here you come!', pose: 'Strike a pose!', twirl: 'Twirl!', judges: 'And the judges say...' };
  let plan = null;
  function showOff() {
    if (phase !== 'dressing') return;
    phase = 'runway';
    closeModal();
    busy();
    keepNow();
    sound.play('cheer');
    // The judges look at what she has on right now, and so do the other models.
    const result = W.judge(look, theme), rivals = W.lineup(theme, career);
    plan = { result, rivals, ...W.places(result.total, rivals) };
    $('show').hidden = false;
    $('runway').hidden = false;
    $('rating').hidden = true;
    for (const id of ['cheers', 'photos']) $(id).replaceChildren();
    for (const id of ['nameplate', 'said', 'poses']) $(id).hidden = true;
    $('caption').textContent = '';
    const [icon, name, line] = $('curtain').firstElementChild.children;
    icon.textContent = THEMES[theme].emoji; name.textContent = theme;
    line.textContent = `with ${rivals[0].name}, ${rivals[1].name} and ${me || 'you'}!`;
    $('curtain').className = 'shut';
    whenStage(() => {
      if (phase !== 'runway') return;
      stage.mount($('catwalk'));
      stage.dress(look);
      if (!stage.startShow(theme, { rivals, cards: result.cards, drapes: L.darken(THEMES[theme].color, 0.25) }, { onCue: cue, onDone: rate })) rate();
    });
  }
  function cue(name, more) {
    if (phase !== 'runway') return;
    const mine = ['walk', 'pose', 'twirl'].includes(name);
    if (['rival', 'judges'].includes(name) || mine) { voice.stop(); stage.talking(false); }
    if (CAPTION[name]) $('caption').textContent = CAPTION[name];
    if (['rival', 'judges'].includes(name) || mine) { $('nameplate').hidden = name !== 'rival' && name !== 'walk'; $('poses').hidden = name !== 'pose'; $('said').hidden = true; $('photos').hidden = name === 'judges'; }
    if (name === 'ready') { sound.loop('music'); $('curtain').className = 'open'; }
    if (name === 'rival') plate(plan.rivals[more].name, plan.rivals[more].about, plan.rivals[more].hello), speak(plan.rivals[more].id, `I'm ${plan.rivals[more].name}. ${plan.rivals[more].hello}`);
    if (name === 'walk') { plate(`${me || 'You'}!`, W.level(career.fans).name); if (me) speak('host', CAPTION.walk); sound.play('cheer'); cheers(3); }
    if (name === 'cheer') { sound.play('cheer'); cheers(2); }
    if (name === 'photo') { takePhoto(); cheers(1); }
    if (name === 'judges') { sound.halt(); sound.play('drum'); }
    if (name === 'card') {
      const card = plan.result.cards[more];
      sound.play('pop');
      const [who, line] = $('said').children;
      who.textContent = card.name; line.textContent = card.line;
      $('said').hidden = false;
      speak(card.id, card.line);
    }
    if (name === 'finale') {
      $('caption').textContent = 'Ta-da! What a look!';
      sound.play('fanfare');
      sound.play('applause');
      flash(0.6);
      cheers(3);
    }
  }
  function plate(name, about, hello) {
    const [b, span] = $('nameplate').children;
    b.textContent = name; span.textContent = about;
    if (hello) $('caption').textContent = `“${hello}”`;
    $('nameplate').hidden = false;
  }
  const cheers = (count) => { for (let i = 0; i < count; i++) cheer(i, count); };
  function cheer(i, count) {
    const lines = ['Woo!', 'Yay!', 'You go!', 'Amazing!', 'Love it!', 'So cool!', 'Work it!', 'Wow!', '💖', '👏', '⭐'];
    const crowd = ['#f2b6c6', '#b6d7f2', '#f2e2a6', '#c6e8c2', '#d9c2f0', '#f2c6a6'];
    const slot = 72 / count;
    const s = el('span', { textContent: L.pick(lines), onanimationend: () => s.remove() });
    Object.assign(s.style, { left: `${6 + slot * i + Math.random() * slot * 0.4}%`, top: `${66 + Math.random() * 10}%`, color: L.lighten(L.pick(crowd), 0.25) });
    $('cheers').append(s);
  }
  function takePhoto() {
    sound.play('camera');
    const snap = el('canvas', { width: 256, height: 256 });
    stage.photo(snap);
    flash(0.85);
    snap.dataset.photo = '1';
    const frame = el('figure', {}, snap);
    frame.style.rotate = `${$('photos').children.length % 2 ? 5 : -5}deg`;
    $('photos').append(frame);
    while ($('photos').children.length > 3) $('photos').firstChild.remove();
  }

  // ---------- rating ----------
  let telling = 0;
  const STAR = '<svg viewBox="0 0 100 100"><path d="M50 5l12 30 33 3-25 21 8 33-28-18-28 18 8-33L5 38l33-3z"/></svg>';
  function rate() {
    if (phase !== 'runway') return;
    phase = 'rating';
    voice.stop();
    sound.halt();
    const { result, place, order, rivals } = plan, { stars, cards } = result;
    const done = W.finish(career, result, theme, place, rivals, new Date());
    career = done.career;
    S.write(storage, S.KEYS.career, career);
    $('show').hidden = false;
    $('runway').hidden = true;
    $('rating').hidden = false;
    $('info').scrollTop = 0;
    if (stage) { stage.rate(order.map((o) => (o.her ? 'her' : rivals.indexOf(o)))); stage.mount($('podium')); }
    sound.play(place === 1 ? 'fanfare' : 'cheer');
    sound.play('applause');
    $('title').textContent = ['🥇 First place!', '🥈 Second place! So close!', '🥉 Third place! On the podium!'][place - 1];
    $('ribbon').textContent = `${done.ribbon.icon} ${done.ribbon.name}${done.ribbon.fresh ? '. New!' : ' again!'}`;
    const l = W.level(career.fans), bar = el('i'), next = W.nextGift(career);
    bar.style.width = `${Math.round(l.part * 100)}%`;
    $('career').replaceChildren(el('p', { textContent: `💜 +${done.fans} fans${done.special ? ' (double today!)' : ''}. ${done.leveled ? `You're a ${l.name} now!` : l.next ? `Next: ${l.next}` : l.name}` }), el('div', { className: 'bar' }, bar),
      ...(!done.gift && next ? [el('p', { textContent: `🎁 Next present in ${next.more} ${next.more === 1 ? 'show' : 'shows'}` })] : []));
    $('gift').hidden = !done.gift;
    if (done.gift) {
      const id = done.gift, fits = L.SLOTS.some((s) => L.allowed(look.body, s, id));
      $('gift').replaceChildren(el('img', { src: picture(id), alt: '' }), el('div', {}, el('b', { textContent: `🎁 A present: ${L.displayName(id)}!` }),
        fits ? button('Put it on', () => { const c = id.split('_')[0], next = L.choose(look, c, id); undo.push(look); look = next.look; slot = next.slot; category = c; keepNow(); sound.play('sparkle'); backToDressing(); }, { className: 'primary' }) : el('span', { textContent: "It's in your wardrobe now." })));
    }
    $('judges').replaceChildren(...cards.map((card) => talker(card.id, () => card.line, drawn(150, 150, (canvas) => stage.judge(canvas, card.id)),
      el('figcaption', {}, el('b', { textContent: `${card.name} ${card.job}` }), el('span', { textContent: [card.line, ...(card.more || []).slice(0, 1)].join(' ') })), el('strong', { textContent: String(card.points), ariaLabel: `${card.points} out of 10` }))));
    $('stars').innerHTML = STAR.repeat(5);
    $('stars').setAttribute('aria-label', `${stars} out of 5 stars`);
    [...$('stars').children].slice(0, stars).forEach((node, i) => setTimeout(() => {
      if (phase !== 'rating' || !node.isConnected) return;
      node.classList.add('lit');
      sound.play('sparkle');
    }, 350 * (i + 1)));
    const reward = earn(3, 'dress.show');
    $('earned').hidden = !reward;
    if (reward) $('earned').textContent = reward.granted > 0 ? `+${window.KidCoins.label(reward.granted)} for your runway show!${reward.waiting ? ` ${reward.waiting} more tomorrow!` : ''}` : reward.waiting ? `Great job! ${window.KidCoins.label(reward.waiting)} for you tomorrow!` : "You've earned plenty today. Great job!";
    $('save').textContent = '💾 Save to Lookbook';
    $('save').disabled = false;
    friends(rivals, place);
    // Once the clapping settles: how she did, any present, then a word from each of the others.
    clearTimeout(telling);
    telling = setTimeout(() => {
      if (phase !== 'rating' || !$('modal').hidden) return;
      voice.sayAll([['host', `${$('title').textContent} You won the ${done.ribbon.name}!${done.gift ? ` And a present: ${L.displayName(done.gift)}!` : ''}`], ...rivals.map((r, i) => [r.id, $('friends').children[i].querySelector('span').textContent])]);
    }, 1900);
  }
  function saveLook() {
    const saved = [...S.list(storage, S.KEYS.looks), L.savedLook(look, theme, plan ? plan.result.stars : undefined)].slice(-L.MAX_LOOKS);
    if (!S.write(storage, S.KEYS.looks, saved)) { toast("No room left to save. Ask a grown-up!"); return; }
    const reward = earn(2, 'dress.look');
    $('save').textContent = '✅ Saved!' + (reward && reward.granted > 0 ? ` +${window.KidCoins.label(reward.granted)}` : reward && reward.waiting ? ` ${reward.waiting} more tomorrow!` : '');
    $('save').disabled = true;
    sound.play('sparkle');
  }
  // Tap anyone on this screen to hear their line again.
  function talker(who, line, picture, ...rest) {
    const node = el('figure', {}, button('', () => voice.say(who, line()), { className: 'hear', ariaLabel: 'Hear it again' }), ...rest);
    node.firstChild.append(picture, el('i', { textContent: '🔊' }));
    node.dataset.who = who;
    return node;
  }
  // The other models have something nice to say, and she can cheer for them too.
  function friends(rivals, place) {
    $('friends').replaceChildren(...rivals.map((rival) => {
      const heart = button('💗', () => {
        if (heart.getAttribute('aria-pressed') === 'true') return;
        press(heart, true);
        heart.textContent = '💖';
        heart.previousSibling.lastChild.textContent = 'Thank you! That made my whole day!';
        sound.play('cheer');
        voice.say(rival.id, 'Thank you! That made my whole day!');
      }, { ariaLabel: `Cheer for ${rival.name}` });
      press(heart, false);
      const said = el('span', { textContent: W.rivalSays(rival, look, place) });
      return talker(rival.id, () => said.textContent, drawn(150, 150, (canvas) => stage.portrait(canvas, rival.look, [1.58, 0.95, 0.9])), el('figcaption', {}, el('b', { textContent: rival.name }), said), heart);
    }));
  }

  // A picture of the look on a themed card, then the tablet's print screen.
  async function printLook() {
    const t = THEMES[theme], canvas = el('canvas', { width: 900, height: 1100 }), c = canvas.getContext('2d');
    const box = (color, x, y, w, h) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
    box(L.lighten(t.color, 0.15), 0, 0, 900, 1100);
    box('#fffdf6', 36, 36, 828, 1028);
    box(L.lighten(t.color, 0.45), 60, 200, 780, 700);
    c.textAlign = 'center';
    c.fillStyle = '#48275f'; c.font = '600 52px Fredoka, sans-serif'; c.fillText('My Dress Up look', 450, 125);
    c.fillStyle = '#a8326e'; c.font = '600 36px Fredoka, sans-serif'; c.fillText(theme, 450, 178);
    if (stage && stage.ok) {
      const figure = el('canvas', { width: 640, height: 800 });
      stage.portrait(figure, look);
      c.drawImage(figure, 130, 100 + 100);
    }
    const stars = plan ? plan.result.stars : L.score(look, theme);
    c.font = '80px sans-serif';
    c.fillStyle = '#ffb300';
    c.fillText('★'.repeat(stars) + '☆'.repeat(5 - stars), 450, 1030);
    const img = el('img', { src: canvas.toDataURL('image/png'), alt: 'My look' });
    $('printcard').replaceChildren(img);
    await img.decode().catch(() => {});
    if (window.catchCard) window.catchCard(img); else window.print();
  }

  // ---------- wiring ----------
  for (const c of [...CATEGORIES, 'me']) {
    const label = c === 'me' ? 'Me' : L.LABELS[c];
    const b = button(c === 'me' ? '🙂' : L.ICONS[c], () => { sound.play('pop'); showCategory(c); if (stage) stage.focus(c); }, { ariaLabel: label, title: label });
    b.append(el('small', { textContent: label }));
    b.dataset.category = c;
    $('tabs').append(b);
  }
  // A tap on a colour changes the part she has picked; the arrow puts that part back.
  const recolor = (hex) => {
    if (!look.items[slot]) return;
    sound.play('whoosh');
    if (part === 'main') return change(L.paint(look, slot, hex, (look.styles[slot] || {}).type || 0), slot);
    if (hex) return change(L.paintPart(look, slot, part, hex, undefined, specOf(slot).c), slot);
    const next = L.copyLook(look), style = next.styles[slot];
    if (style && part === 'ink') style.pattern = L.patternColorFor(style.color); else if (style) delete style[part];
    return change(next, slot);
  };
  $('swatches').append(button('⭕', () => recolor(null), { className: 'original', ariaLabel: 'Original color' }), ...L.SWATCHES.map((hex, i) => {
    const b = button('', () => recolor(hex), { ariaLabel: `Color ${i + 1}` });
    b.dataset.color = hex;
    b.style.background = hex;
    return b;
  }));
  $('patterns').append(...L.PATTERNS.map((name, type) => {
    const b = button(name, () => {
      if (!look.items[slot]) return;
      sound.play('whoosh');
      change(part === 'skirt' ? L.paintPart(look, slot, 'skirt', '', type, specOf(slot).c) : L.paint(look, slot, baseColor(), type), slot);
    }, { ariaLabel: name });
    b.dataset.type = type;
    return b;
  }), button('💾', saveDesign, { id: 'saveDesign', ariaLabel: 'Save my design' }));
  const POSE = [['hip', '💁', 'Model'], ['peace', '✌️', 'Peace'], ['heart', '💗', 'Heart'], ['blow', '😘', 'Kiss'], ['hero', '🦸', 'Hero'], ['star', '🤩', 'Star jump'], ['curtsy', '👑', 'Curtsy'], ['disco', '🕺', 'Disco'], ['shy', '😊', 'Shy'], ['wave', '👋', 'Wave']];
  $('poses').append(...POSE.map(([name, icon, label]) => button(icon, () => { sound.play('pop'); if (stage) stage.strike(name); }, { ariaLabel: label })));
  $('undo').onclick = undoLast;
  $('clock').onclick = toggleClock;
  setInterval(tick, 500);
  $('themeButton').onclick = pickTheme;
  $('lookbook').onclick = lookbook;
  $('shop').onclick = shop;
  $('help').onclick = howToPlay;
  $('home').addEventListener('click', voice.stop);
  $('home').onclick = () => location.assign('/index.html');
  $('modalClose').onclick = closeModal;
  $('surprise').onclick = () => { sound.play('sparkle'); change({ ...L.surprise(look.body, Math.random, mayWear), ...(look.me ? { me: look.me } : {}), ...(look.paint ? { paint: look.paint } : {}) }); showCategory(category); };
  $('done').onclick = showOff;
  $('again').onclick = newRound;
  $('keep').onclick = backToDressing;
  $('save').onclick = saveLook;
  $('print').onclick = printLook;
  // One tap moves on to the next part of the show.
  $('skip').onclick = () => { voice.stop(); if (stage && stage.mode === 'show') stage.next(); };
  addEventListener('pagehide', () => { voice.stop(); sound.stop(); });

  setTheme(theme);
  keepNow();
  showClock();
  showCategory(category);
  // The buttons are painted first; the 3D picture loads right behind them.
  const loadStage = () => import('./stage.js').catch((e) => { console.warn('3D did not load', e); $('loading').textContent = '👗'; });
  requestAnimationFrame(() => setTimeout(loadStage, 0));
  // Old saved designs come across before anything that lists them is offered.
  Promise.race([S.importOld(window.indexedDB, storage), new Promise((r) => setTimeout(r, 2000))]).then(() => {
    if (location.hash === '#glam') { category = 'hair'; } // the Glam Station in her room opens on hair
    showCategory(category);
    // How to play waits behind its button. The first time, one small hint and nothing in the way.
    if (!storage.getItem(S.KEYS.seen)) { S.write(storage, S.KEYS.seen, '1'); toast('👗 Tap clothes to put them on!'); }
  });
})();
