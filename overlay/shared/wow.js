// Game feel on every screen: tap sparkle and sound, a title card as a game opens, confetti on rewards.
// Animations use transform and opacity only, so they stay smooth while a game is busy loading.
(function () {
  if (location.pathname.startsWith('/parent/')) return;
  // The book screens lay themselves out to fill the tablet, so none of the dressing below applies to them.
  const app = /\/stories\.html$/.test(location.pathname) ? 'stories' : location.pathname.split('/')[1] || '';
  const home = !app || app === 'index.html';
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // These screens are drawn whole by their own look files: no header, zoom or tints from here.
  const own = ['reading', 'journal', 'talk-practice'].includes(app);
  const info = window.ART && !(own && !/\/(index\.html)?$/.test(location.pathname)) && window.ART[app];

  const css = document.createElement('style');
  css.textContent = `
  @font-face{font-family:Fredoka;src:url(/shared/fonts/fredoka.woff2) format('woff2');font-display:block}
  .wow-layer{position:fixed;inset:0;pointer-events:none;z-index:2147483000;overflow:hidden}
  .wow-bit{position:absolute;left:0;top:0;will-change:transform,opacity}
  .wow-card{position:fixed;inset:0;z-index:2147483200;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;color:#fff;font:800 40px Fredoka,system-ui,sans-serif;text-shadow:0 3px 0 #0004;transition:opacity .28s,transform .28s;pointer-events:none}
  .wow-card svg{width:190px;height:190px;animation:wow-pop .55s cubic-bezier(.2,1.8,.4,1) both,wow-bob 1.4s .55s ease-in-out infinite}
  .wow-card small{font-size:20px;opacity:.95}
  .wow-card i{width:14px;height:14px;border-radius:50%;background:#fff;display:inline-block;margin:0 5px;animation:wow-hop .8s infinite}
  .wow-card i:nth-child(2){animation-delay:.12s}.wow-card i:nth-child(3){animation-delay:.24s}
  .wow-card.still *{animation:none!important;filter:none}
  .wow-card.still{text-shadow:none;transition:none}
  .wow-card.gone{opacity:0;transform:scale(1.12)}
  .wow-toast{position:fixed;left:50%;top:36%;text-align:center;z-index:2147483100;transform:translateX(-50%);background:linear-gradient(135deg,#ffd21f,#ff7a1f);color:#241a44;border:5px solid #fff;border-radius:28px;padding:8px 30px;font:800 clamp(34px,6vw,64px) Fredoka,system-ui,sans-serif;white-space:nowrap;box-shadow:0 14px 40px #0006;animation:wow-toast 2.2s cubic-bezier(.2,1.6,.4,1) both;pointer-events:none}
  body .wow-hero~* button[style], body .wow-hero~* .scene{color:#fff}
  .wow-hero~footer a{color:#241a44}
  .wow-toast small{display:block;font-size:.5em;font-weight:700}
  .wow-press{animation:wow-press .28s cubic-bezier(.3,2,.4,1)}
  .wow-hero{display:flex;align-items:center;gap:14px;width:min(680px,100% - 20px);margin:10px auto 14px;padding:12px 16px;border-radius:28px;border:4px solid #fff;color:#fff;font-family:Fredoka,system-ui,sans-serif;box-shadow:0 8px 0 #0002,0 14px 24px #0003;position:relative;z-index:5;box-sizing:border-box;align-self:center;flex:none}
  .wow-hero a{flex:none;width:60px;height:60px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;font-size:30px;text-decoration:none;color:#241a44}
  .wow-hero b{white-space:nowrap;flex:1;font-size:36px;font-weight:700;text-shadow:0 3px 0 #0004;text-align:left}
  .wow-hero span{width:84px;height:84px;flex:none;animation:wow-bob 2.4s ease-in-out infinite}
  .wow-hero svg{width:100%;height:100%;filter:drop-shadow(0 5px 6px #0004)}
  @keyframes wow-pop{from{transform:scale(0) rotate(-35deg)}to{transform:scale(1) rotate(0)}}
  @keyframes wow-bob{50%{transform:translateY(-14px) rotate(4deg)}}
  @keyframes wow-hop{40%{transform:translateY(-16px)}}
  @keyframes wow-press{40%{scale:.9}}
  @keyframes wow-toast{0%{opacity:0;scale:.2}14%{opacity:1;scale:1.08}22%,82%{opacity:1;scale:1}100%{opacity:0;scale:.9;translate:0 -30px}}`;
  document.documentElement.append(css);

  // ---------- sound: tiny synth notes, no files ----------
  let audio = null;
  const muted = () => localStorage.getItem('wow.muted') === '1';
  function note(freq, at, length, type, gain) {
    if (muted()) return;
    try {
      audio = audio || new AudioContext();
      if (audio.state === 'suspended') audio.resume();
      const t = audio.currentTime + at, o = audio.createOscillator(), g = audio.createGain();
      o.type = type || 'triangle'; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * 1.35, t + length);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain || 0.12, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + length + 0.02);
    } catch (e) { /* sound is a bonus, never a blocker */ }
  }
  const sound = {
    tap: () => note(520, 0, 0.09),
    open: () => [392, 523, 659].forEach((f, i) => note(f, i * 0.07, 0.14)),
    win: () => [523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.1, 0.26, 'square', 0.07)),
    stop: () => { if (audio) { audio.close(); audio = null; } },
  };
  addEventListener('pagehide', sound.stop);

  // ---------- particles ----------
  let layer = null;
  const colors = ['#ff5fa8', '#ffd21f', '#31d0ff', '#8ee53f', '#a24dff', '#ff7a1f'];
  // Tap sparkles from the Treasure Chest: what flies up when she taps, everywhere in the app.
  const TAPS = [
    { id: 'tp.hearts', name: 'Heart Taps', emoji: '💖', cost: 15, set: ['💖', '💗', '💕'] },
    { id: 'tp.stars', name: 'Star Taps', emoji: '🌟', cost: 15, set: ['⭐', '🌟', '✨'] },
    { id: 'tp.bubbles', name: 'Bubble Taps', emoji: '🫧', cost: 20, set: ['🫧'] },
    { id: 'tp.paws', name: 'Paw Taps', emoji: '🐾', cost: 20, set: ['🐾', '🦴'] },
    { id: 'tp.flowers', name: 'Flower Taps', emoji: '🌸', cost: 25, set: ['🌸', '🌼', '🌷'] },
    { id: 'tp.sweets', name: 'Candy Taps', emoji: '🍬', cost: 25, set: ['🍬', '🍭', '🧁'] },
    { id: 'tp.butterflies', name: 'Butterfly Taps', emoji: '🦋', cost: 35, set: ['🦋'] },
    { id: 'tp.rainbow', name: 'Rainbow Taps', emoji: '🌈', cost: 50, set: ['🌈', '☁️', '⭐', '💜'] },
  ];
  const tapLook = () => { try { const id = localStorage.getItem('kid.taps.v1'); return TAPS.find((t) => t.id === id); } catch (e) { return null; } };
  function bits(x, y, count, spread, fall, look) {
    if (calm || !document.body) return;
    if (!layer) { layer = document.createElement('div'); layer.className = 'wow-layer'; layer.setAttribute('aria-hidden', 'true'); document.body.append(layer); }
    for (let i = 0; i < count; i++) {
      const b = document.createElement('div'), size = 8 + Math.random() * 10, a = Math.random() * Math.PI * 2, d = spread * (0.35 + Math.random() * 0.65);
      b.className = 'wow-bit';
      b.style.cssText = `width:${size}px;height:${size * (i % 3 ? 1 : 0.55)}px;background:${colors[i % colors.length]};border-radius:${i % 3 === 1 ? '50%' : '3px'}`;
      if (look) { b.textContent = look.set[i % look.set.length]; b.style.cssText = `font-size:${size + 10}px;line-height:1`; }
      layer.append(b);
      const dx = Math.cos(a) * d, dy = Math.sin(a) * d;
      b.animate([
        { transform: `translate(${x}px,${y}px) rotate(0)`, opacity: 1 },
        { transform: `translate(${x + dx}px,${y + dy}px) rotate(${a * 3}rad)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${x + dx * 1.15}px,${y + dy + fall}px) rotate(${a * 6}rad)`, opacity: 0 },
      ], { duration: 500 + fall * 4 + Math.random() * 300, easing: 'cubic-bezier(.15,.7,.4,1)' }).onfinish = () => b.remove();
    }
  }
  function celebrate(text, sub) {
    if (!document.body) return;
    sound.win();
    if (!party(text)) {
      bits(innerWidth * 0.5, innerHeight * 0.3, 70, Math.min(innerWidth, 700) * 0.55, 260);
      setTimeout(() => { bits(innerWidth * 0.18, innerHeight * 0.45, 28, 180, 200); bits(innerWidth * 0.82, innerHeight * 0.45, 28, 180, 200); }, 180);
    }
    if (text) {
      const t = document.createElement('div'); t.className = 'wow-toast'; t.textContent = text; t.setAttribute('role', 'status');
      const line = document.createElement('small'); line.textContent = sub || cheer(); t.append(line);
      if (window.CelebrationKit) t.style.top = '62%'; // below the badge
      document.body.append(t); setTimeout(() => t.remove(), 2300);
    }
  }

  // ---------- a bigger party for a win ----------
  let endParty = null;
  function party(text) {
    if (!window.CelebrationKit) return false;
    if (endParty) endParty();
    const kind = /sticker/i.test(text || '') ? 'new-sticker' : /done|Ammer Buck/i.test(text || '') ? 'all-done' : 'big-win';
    const stage = document.createElement('div');
    stage.setAttribute('aria-hidden', 'true');
    stage.style.cssText = 'position:fixed;inset:0;z-index:2147482900;pointer-events:none';
    document.documentElement.append(stage);
    // Silent: the app's own win tune (and its mute button) is the only sound.
    const stop = window.CelebrationKit.celebrate(stage, kind, { muted: true, reducedMotion: calm, onDone: () => { stage.remove(); endParty = null; removeEventListener('pointerdown', stop, true); } });
    // Taps go straight through to the game; the first one also ends the party.
    const layerOn = stage.firstChild;
    if (layerOn) { layerOn.style.pointerEvents = 'none'; layerOn.lastChild.style.display = 'none'; }
    endParty = stop;
    addEventListener('pointerdown', stop, true);
    return true;
  }

  // ---------- title card ----------
  function card(key, waiting) {
    const [name, a, b, svg] = window.ART[key];
    const c = document.createElement('div'); c.className = 'wow-card';
    c.style.background = `radial-gradient(circle at 50% 35%,${a},${b})`;
    c.innerHTML = `${svg}<div></div>${waiting ? '<div aria-hidden="true"><i></i><i></i><i></i></div>' : ''}`;
    c.children[1].textContent = name;
    return c;
  }
  const leave = (c) => { c.classList.add('gone'); setTimeout(() => c.remove(), 320); };
  if (info) {
    const isDress = app === 'dress-to-impress';
    const c = card(app, isDress);
    if (isDress) c.classList.add('still'); // the game is loading behind it and needs the whole chip
    document.documentElement.append(c);
    const began = Date.now();
    const ready = () => (isDress ? document.readyState === 'complete' && !document.getElementById('status') : document.readyState !== 'loading');
    const check = setInterval(() => {
      if (Date.now() - began < 650 || (!ready() && Date.now() - began < 20000)) return;
      clearInterval(check); leave(c);
    }, 100);
  }

  function scene(a, b, svg) {
    const put = (art, x, y, size, turn) => `<g transform="translate(${x} ${y}) rotate(${turn} ${size / 2} ${size / 2})">${art.replace('<svg ', `<svg width="${size}" height="${size}" `)}</g>`;
    const stars = [[80, 120], [250, 60], [520, 130], [760, 40], [930, 150]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${7 + (i % 3) * 3}" fill="${i % 2 ? a : b}" opacity=".55"/>`).join('');
    const all = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 420" width="1000" height="420">${stars}<path d="M0 270Q230 130 500 260T1000 220V420H0z" fill="${a}" opacity=".45"/><path d="M0 350Q270 240 560 340T1000 320V420H0z" fill="${b}" opacity=".6"/>${put(svg, 90, 200, 170, -10)}${put(window.ART_CHAMELEON, 720, 210, 190, 0)}</svg>`;
    return `data:image/svg+xml,${encodeURIComponent(all)}`;
  }

  // A header in the game's own colours, in place of the plain title and back link.
  const HERO = ['typing', 'how-spell', 'coloring', 'chores', 'room', 'schedule', 'nova', 'fidget-trade', 'slime-maker'];
  if (info && HERO.includes(app) && /\/(index\.html)?$/.test(location.pathname)) {
    addEventListener('DOMContentLoaded', () => {
      const [name, a, b, svg] = info;
      // Sky, then a little landscape with this game's picture along the bottom, so short pages aren't half empty.
      document.documentElement.style.background = `url("${scene(a, b, svg)}") center bottom/100% auto no-repeat fixed, linear-gradient(180deg,${a}55,${b}33 55%,${a}22) fixed, #fff`;
      document.body.style.setProperty('background', 'transparent', 'important');
      document.documentElement.style.minHeight = '100%';
      const title = document.querySelector('h1:not([id])');
      const olds = [...document.querySelectorAll('a.page-back,a.back,footer a[href="/index.html"]')];
      for (const a of document.querySelectorAll('a,button')) if (/^\W*(Home|My Stuff)$/i.test(a.textContent.trim())) olds.push(a);
      const gone = title ? [...olds, title] : olds;
      for (const old of gone) old.style.setProperty('display', 'none', 'important');
      // A title bar with nothing left in it goes too.
      for (const old of gone) {
        const box = old.parentElement;
        if (box && box !== document.body && ![...box.children].some((c) => c.offsetParent) && !box.innerText.trim()) box.style.display = 'none';
      }
      const hero = document.createElement('div');
      hero.className = 'wow-hero';
      hero.style.background = `linear-gradient(135deg,${a},${b})`;
      hero.innerHTML = `<a href="/index.html" aria-label="Home">\u{1F3E0}</a><b></b><span>${svg}</span>`;
      hero.querySelector('b').textContent = name;
      document.body.prepend(hero);
    });
  }

  // ---------- per-game dressing: colour and size only, nothing that changes how a game plays ----------
  const tints = ['#ffe0ef', '#fff0c2', '#d9f6d0', '#d6f0ff', '#eadcff', '#ffe2cc'];
  const rainbow = (sel) => tints.map((t, i) => `${sel}:nth-child(6n+${i + 1}){background:${t}!important;color:#2b2148!important}`).join('');
  const LOOKS = {
    chores: rainbow('li') + 'li::after{content:"🧽";margin-left:auto;font-size:34px}li:nth-child(3n+2)::after{content:"🌿"}li:nth-child(3n){position:relative}li:nth-child(3n)::after{content:"🚗"}li{display:flex!important;align-items:center}li{border-width:4px!important;border-radius:22px!important;font-size:22px}#editBtn{color:#38245c!important}#celebrate.show{font-size:34px;background:#fff;border:6px solid #ffd21f;border-radius:30px}#celebrate.show::before{content:"🏆";display:block;font-size:110px;animation:wow-bob 1.4s ease-in-out infinite}',
    room: rainbow('.step') + '.step{border-color:#fff!important;box-shadow:0 6px 0 #0002}#newSticker{font-size:130px!important;animation:wow-bob 1.4s ease-in-out infinite}',
    schedule: rainbow('.pal') + rainbow('.bigrow') + '.pal{border-radius:20px!important;box-shadow:0 5px 0 #0002}@media screen{#big{background:linear-gradient(180deg,#bdf0ff,#ffe0ef)!important}.bigrow{border-color:#fff!important;box-shadow:0 6px 0 #0002}}@media screen and (min-width:700px) and (min-height:1000px){#big.open{display:flex!important;flex-direction:column;padding:4vw}#big h1{font-size:9vw}#bigList{flex:1;display:flex;flex-direction:column}.bigrow{flex:1;max-height:22vh}.bigrow .t{font-size:4.6vw;width:25vw}.bigrow .i{font-size:9vw}.bigrow .l{font-size:6vw}.bigtools button{font-size:3vw;min-height:56px}#bigList::after{content:"🌞 🌈 🌙";margin-top:auto;text-align:center;font-size:12vw}}',
    nova: '.wow-hero+*::before{content:"🐶";display:block;text-align:center;font-size:90px;animation:wow-bob 2s ease-in-out infinite}',
    coloring: '#c{box-shadow:0 0 0 8px #fff,0 0 0 16px #ffd21f,0 0 0 24px #ff5fa8;margin-top:26px;margin-bottom:30px}',
  };
  // Phone-width columns look tiny on a tablet, so the whole column is scaled up to fill it.
  const BIG = ['chores', 'room', 'schedule', 'nova'];
  // These have touch arithmetic: scale them only where zoom and pointer positions agree (current WebViews).
  const TOUCHY = ['coloring', 'slime-maker', 'fidget-trade'];
  // Bigger things to touch where a screen had room to spare. Sizes here are before the zoom.
  const TALL = {
    chores: 'li{min-height:104px;font-size:26px!important}li input[type=checkbox]{width:38px!important;height:38px!important}#editBtn{font-size:18px}',
    'fidget-trade': '.tabs{display:grid!important;grid-template-columns:repeat(4,1fr)}.tab{min-height:58px;font-size:15px!important}.pack-btn{width:270px!important;height:270px!important;font-size:130px!important}.pack-title{font-size:28px!important}.pack-caption{font-size:17px!important}',
    coloring: '#c{width:430px!important;height:430px!important}button:not(.wow-bit){min-height:54px;font-size:19px!important}input[type=range]{width:200px;height:40px}',
    nova: rainbow('button') + 'button{min-height:64px;font-size:19px!important;border-radius:20px!important}.wow-hero+*::before{font-size:150px}',
    schedule: '#app input,body input{padding-left:16px!important;min-height:56px}',
    'slime-maker': '#addinHint{font-size:18px!important;background:#fff;border-radius:14px;padding:4px 10px}#blobStage{background:#fff!important}',
  };
  const ZOOMED = 'body>:not(.wow-layer,.wow-toast,.wow-card,script,style,dialog,#big,#parent-cover,#kid-coin-pill)';
  if (LOOKS[app] || BIG.includes(app) || TOUCHY.includes(app) || app === 'hide-and-seek') {
    const style = document.createElement('style');
    const zoomAgrees = () => {
      const probe = document.createElement('div');
      probe.style.cssText = 'position:absolute;left:0;top:0;width:100px;height:1px;zoom:2;visibility:hidden';
      document.body.append(probe);
      const ok = Math.round(probe.getBoundingClientRect().width) === 200;
      probe.remove();
      return ok;
    };
    const dress = () => {
      style.textContent = '';
      const column = parseFloat(getComputedStyle(document.body).maxWidth);
      let extra = LOOKS[app] || '';
      const tall = innerWidth >= 700 && innerHeight >= 1000;
      // Slime Lab and Coloring are tall pages: keep all their buttons on screen.
      const z = Math.min(2, innerWidth / 580, app === 'slime-maker' ? innerHeight / 1060 : 2, app === 'coloring' ? innerHeight / 1030 : 2).toFixed(3);
      if (tall && app === 'hide-and-seek') extra += '.game-page{padding:10px!important}.game-shell{max-width:none!important}.game-header,.overlay,.game-footer{zoom:' + Math.min(2, innerWidth / 600).toFixed(3) + '}.game-shell{display:flex;flex-direction:column;height:calc(100vh - 20px);height:calc(100dvh - 20px);min-height:0!important}.play-area{flex:1;height:auto!important;min-height:0!important;max-height:none!important}';
      else if (tall && (BIG.includes(app) || (TOUCHY.includes(app) && zoomAgrees()))) extra += `${ZOOMED}{zoom:${z}}.app{min-height:0!important}#kid-coin-pill{font-size:18px}.wow-hero{margin-top:40px!important}body{min-height:0!important${column ? `;max-width:${Math.round(column * z)}px!important` : ''}}${TALL[app] || ''}`;
      else if (BIG.includes(app)) extra += `@media(min-width:1100px) and (min-height:700px){${ZOOMED}{zoom:1.35}}`;
      style.textContent = extra;
    };
    // Last in the page, so it wins over the game's own styles.
    addEventListener('DOMContentLoaded', () => { dress(); document.body.append(style); addEventListener('resize', dress); });
  }

  // Finishing something with no coins still gets a cheer.
  if (app === 'coloring') addEventListener('click', (e) => { if (e.target.id === 'print') celebrate('Masterpiece!'); });
  if (app === 'slime-maker') addEventListener('DOMContentLoaded', () => {
    const stage = document.getElementById('blobStage');
    let shown = false;
    if (stage) new MutationObserver(() => { const now = stage.style.display === 'block'; if (now && !shown) celebrate('Slime time!'); shown = now; }).observe(stage, { attributes: true, attributeFilter: ['style'] });
  });
  const CHEERS = ['Okay, that was actually impressive.', 'You win. The confetti is earned.', 'Ten out of ten. No notes.', 'You make this look easy. It\u2019s not.', 'Winner. Again. Try to act surprised.', 'You didn\u2019t just win. You styled on it.'];
  const cheer = () => CHEERS[Math.floor(Math.random() * CHEERS.length)];
  if (app === 'talk-practice') addEventListener('DOMContentLoaded', () => {
    const stage = document.getElementById('app');
    if (stage) new MutationObserver(() => { if (!stage.querySelector('.done-card')) return; celebrate('You did it!'); window.KidCoins?.earn(3, 'talk practice', 'talk', { key: 'talk', max: 3 }); }).observe(stage, { childList: true });
  });

  addEventListener('pointerdown', (e) => {
    const hit = e.target.closest && e.target.closest('button,a[href],summary,[role=button],label,input[type=checkbox]');
    if (!hit || hit.disabled) return;
    sound.tap();
    const look = tapLook();
    bits(e.clientX, e.clientY, look ? 7 : 9, look ? 72 : 56, 24, look);
    hit.classList.remove('wow-press'); void hit.offsetWidth; hit.classList.add('wow-press');
  }, true);

  // A finished quiz is worth a cheer whatever the score.
  if (app === 'reading') addEventListener('DOMContentLoaded', () => {
    let shown = false;
    new MutationObserver(() => {
      const quiz = document.querySelector('[role=dialog][aria-label^="Quiz"]');
      const done = !!quiz && /\bResults\b/.test(quiz.textContent);
      if (done && !shown) celebrate('Quiz done!', 'You finished every question.');
      shown = done;
    }).observe(document.body, { childList: true, subtree: true });
  });

  // Every coin a game awards passes through this one event.
  let lastWin = 0;
  addEventListener('kid:coins', (e) => {
    if (!e.detail || e.detail.type !== 'earn' || !(e.detail.granted > 0) || Date.now() - lastWin < 1500) return;
    lastWin = Date.now();
    celebrate(`+${window.KidCoins.label(e.detail.granted)}!`);
  });

  // Hide and seek has no coins: cheer when its result appears.
  addEventListener('DOMContentLoaded', () => {
    const result = app === 'hide-and-seek' && document.getElementById('result');
    if (result) new MutationObserver(() => { if (!result.hidden) celebrate('You did it!'); }).observe(result, { attributes: true, attributeFilter: ['hidden', 'class', 'style'] });
  });

  window.WOW = { celebrate, bits, TAPS, sound, card, muted, setMuted: (v) => { try { localStorage.setItem('wow.muted', v ? '1' : '0'); } catch (e) {} }, home };
})();
