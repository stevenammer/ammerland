// Recording an episode, and getting it ready. The camera and microphone are asked for when she taps Record
// and let go of the moment she stops, looks away, or play time runs out. Every second is on the disk as it
// happens, so closing the app loses at most the last one.
(function () {
  const C = window.Channel, T = window.Tape, door = window.DeviceChannel, $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const MOST = 180;
  let kind = 'video', side = 'user', run = null, player = null;

  const press = (group, name, value) => { for (const b of $(group).children) b.setAttribute('aria-pressed', b.dataset[name] === value); };
  $('kind').onclick = (e) => { const b = e.target.closest('button'); if (!b || run) return; kind = b.dataset.kind; press('kind', 'kind', kind); $('side').hidden = kind === 'voice'; $('idle').textContent = kind === 'voice' ? '🎙️' : '🎬'; };
  $('side').onclick = (e) => { const b = e.target.closest('button'); if (!b || run) return; side = b.dataset.side; press('side', 'side', side); };
  const tell = (words) => { $('tell').textContent = words; };
  const covered = () => !!document.getElementById('parent-cover');
  const off = (stream) => { for (const t of stream ? stream.getTracks() : []) { t.onended = null; t.stop(); } };

  function calm() {
    if (run) { off(run.stream); clearInterval(run.timer); if (run.ears) run.ears.close(); }
    run = null; $('live').srcObject = null;
    for (const id of ['live', 'ears', 'count', 'lamp', 'hold']) $(id).hidden = true;
    $('idle').hidden = false; $('kind').hidden = false; $('side').hidden = kind === 'voice'; $('go').textContent = 'Record'; $('go').className = ''; $('go').disabled = false;
  }
  $('go').onclick = () => (run ? stop() : start());
  $('hold').onclick = () => {
    const r = run && run.recorder; if (!r || run.stopped) return;
    if (r.state === 'recording') { r.pause(); run.done += performance.now() - run.since; run.since = 0; } else if (r.state === 'paused') { r.resume(); run.since = performance.now(); }
    $('hold').textContent = run.since ? 'Pause' : 'Go on'; $('lamp').classList.toggle('rest', !run.since);
  };

  async function start() {
    if (!door || !window.MediaRecorder || !navigator.mediaDevices) return tell("This tablet can't record here.");
    const mine = run = { stopped: false, done: 0, since: 0 };
    $('go').disabled = true; $('kind').hidden = $('side').hidden = true; tell('');
    try {
      mine.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 },
        video: kind === 'video' && { facingMode: side, width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24, max: 30 } },
      });
    } catch (e) {
      calm();
      return tell(e && e.name === 'NotAllowedError' ? 'The camera or microphone is not allowed yet. Ask a grown-up to help.' : "The camera or microphone didn't start. Try again, or record just your voice.");
    }
    if (mine !== run || covered() || document.visibilityState !== 'visible') { off(mine.stream); if (mine === run) calm(); return; }
    $('idle').hidden = true;
    if (kind === 'video') { const v = $('live'); v.hidden = false; v.className = side === 'user' ? '' : 'out'; v.srcObject = mine.stream; v.play().catch(() => {}); }
    else meter(mine);
    $('go').textContent = 'Stop'; $('go').className = 'stop'; $('go').disabled = false;
    $('count').hidden = false;
    for (const n of [3, 2, 1]) { $('count').textContent = n; await new Promise((r) => setTimeout(r, 700)); if (mine !== run) return; }
    $('count').hidden = true;

    const id = C.draft(kind, '', [{ text: '' }]);
    if (!id) { calm(); return tell(C.SAID.full); }
    const want = kind === 'voice' ? 'audio/webm;codecs=opus' : ['video/webm;codecs=vp8,opus', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t));
    let recorder;
    // A whole picture every second, so an episode can be cut to the second without making it again.
    try { recorder = new MediaRecorder(mine.stream, { mimeType: want, videoBitsPerSecond: 1200000, audioBitsPerSecond: 64000, videoKeyFrameIntervalDuration: 1000 }); } catch (e) { door.drop(id); calm(); return tell("This tablet can't record here."); }
    let line = Promise.resolve(), good = true, full = false;
    recorder.ondataavailable = (e) => { line = line.then(async () => { if (good && e.data.size && !(await T.keep(id, 'raw', e.data).catch(() => false))) { good = false; full = true; stop(); } }); };
    recorder.onstop = async () => {
      await line;
      if (mine === run) calm();
      if (document.visibilityState === 'visible' && !covered() && !full) location.replace('record.html?draft=' + id);
      else tell(full ? 'The tablet is full, so it stopped there. What was kept is in your drafts.' : 'It stopped. Your episode is in your drafts.');
    };
    recorder.onerror = () => stop();
    for (const t of mine.stream.getTracks()) t.onended = () => stop();
    mine.recorder = recorder; recorder.start(1000); mine.since = performance.now();
    $('lamp').hidden = false; $('lamp').className = ''; $('lamp').textContent = '0:00'; $('hold').hidden = false; $('hold').textContent = 'Pause';
    mine.timer = setInterval(() => {
      const s = (mine.done + (mine.since ? performance.now() - mine.since : 0)) / 1000;
      $('lamp').textContent = T.clock(s) + (s > MOST - 30 ? '  ' + Math.max(0, Math.ceil(MOST - s)) + ' left' : '');
      if (s >= MOST) stop();
    }, 250);
  }
  // Bars that move with her voice, so she can tell it's listening.
  function meter(mine) {
    $('ears').hidden = false;
    try {
      mine.ears = new AudioContext();
      const a = mine.ears.createAnalyser(), data = new Uint8Array(64), bars = [...$('ears').children]; a.fftSize = 128;
      mine.ears.createMediaStreamSource(mine.stream).connect(a);
      (function move() { if (run !== mine) return; a.getByteFrequencyData(data); bars.forEach((b, i) => { b.style.transform = 'scaleY(' + Math.max(0.08, data[2 + i * 5] / 255) + ')'; }); setTimeout(move, 60); })();
    } catch (e) { /* the bars are only for show */ }
  }
  function stop() {
    const mine = run;
    if (!mine || mine.stopped) return;
    if (!mine.recorder) { calm(); return tell('Stopped before it started. Nothing was kept.'); }
    mine.stopped = true; $('go').disabled = true; $('hold').hidden = true; clearInterval(mine.timer);
    if (mine.recorder.state !== 'inactive') mine.recorder.stop();
    off(mine.stream);
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible' && run && run.stream) stop(); });
  addEventListener('pagehide', stop);
  // The time-limit cover goes over everything: recording stops with it.
  new MutationObserver(() => { if (covered()) { stop(); if (player) player.pause(); } }).observe(document.documentElement, { childList: true });

  // ---------- getting it ready ----------
  const id = new URLSearchParams(location.search).get('draft');
  if (id && door) edit().catch(broken);
  function broken() {
    $('make').hidden = true; $('edit').hidden = false;
    const b = el('button', 'btn', '🗑️ Throw it away'); b.onclick = () => { door.drop(id); location.replace('record.html'); };
    $('edit').replaceChildren(el('p', 'card', "This recording can't be opened. It may have stopped before the first second."), b);
  }
  async function edit() {
    const made = C.item(id);
    if (!made || !C.state().drafts.includes(id)) { location.replace('index.html'); return; }
    $('make').hidden = true; $('edit').hidden = false; $('name').textContent = 'Get it ready'; $('screen').append(el('p', '', 'Getting it ready…'));
    const raw = await T.open(id), whole = window.WebM.cut(raw, 0, null), end = Math.max(1, Math.ceil(whole.seconds));
    kind = made.kind;
    let trim = Array.isArray(made.trim) && made.trim[1] <= end ? made.trim.slice() : [0, end], front = (made.pages[0] || {}).image || '';
    player = T.player(whole.bytes, kind, front); $('screen').replaceChildren(player);
    const cover = el('img'); cover.alt = ''; if (kind === 'voice') player.before(cover);
    if (window.WOW && window.WOW.muted()) $('screen').append(el('p', '', '🔇 Sound is off. Turn it on from the home screen.'));
    await new Promise((r) => { if (player.readyState) r(); player.onloadedmetadata = r; player.onerror = r; setTimeout(r, 8000); });

    const keep = () => door.redraft(id, C.pack(kind, $('title').value, [{ text: '', ...(front ? { image: front } : {}) }], { trim, seconds: Math.round(Math.min(trim[1], whole.seconds) - trim[0]) }));
    const from = $('from'), to = $('to'); from.max = to.max = end; from.value = trim[0]; to.value = trim[1];
    const span = () => { $('span').textContent = T.clock(trim[0]) + ' to ' + T.clock(trim[1]); };
    from.oninput = () => { from.value = Math.min(Number(from.value), trim[1] - 1); trim[0] = Number(from.value); player.pause(); player.currentTime = trim[0]; span(); };
    to.oninput = () => { to.value = Math.max(Number(to.value), trim[0] + 1); trim[1] = Number(to.value); player.pause(); player.currentTime = Math.max(trim[0], trim[1] - 0.5); span(); };
    from.onchange = to.onchange = keep; span();
    // The preview plays only the part that will be posted.
    player.addEventListener('play', () => { if (player.currentTime < trim[0] || player.currentTime >= Math.min(trim[1], whole.seconds) - 0.6) player.currentTime = trim[0]; });
    player.addEventListener('timeupdate', () => { if (!player.paused && trim[1] < end && player.currentTime >= trim[1]) { player.pause(); player.currentTime = trim[0]; } });
    $('title').value = made.title || ''; $('title').oninput = keep; $('who').textContent = '👀 ' + C.who();

    const choose = (image, b) => { front = image; if (kind === 'voice') cover.src = image; else player.poster = image; for (const x of $('thumbs').children) x.setAttribute('aria-pressed', x === b); keep(); };
    const thumb = (image) => { const b = el('button'), i = el('img'); i.src = image; i.alt = ''; b.append(i); b.setAttribute('aria-label', 'Use this picture'); b.setAttribute('aria-pressed', image === front); b.onclick = () => choose(image, b); $('thumbs').append(b); return b; };
    const shot = () => (player.videoWidth ? C.picture(player, 0.8) : '');
    if (kind === 'video') {
      const seek = (s) => new Promise((r) => { const done = () => { player.removeEventListener('seeked', done); r(); }; player.addEventListener('seeked', done); player.currentTime = s; setTimeout(done, 3000); });
      if (front) thumb(front);
      for (const part of front ? [0.3, 0.7] : [0.15, 0.5, 0.85]) { await seek(trim[0] + (Math.min(trim[1], whole.seconds) - trim[0]) * part); const s = shot(); if (s) { const b = thumb(s); if (!front) choose(s, b); } }
      await seek(trim[0]);
      const now = el('button', '', '📸 What you see now');
      now.onclick = () => { const s = shot(); if (!s) return; const b = thumb(s); now.after(b); choose(s, b); while ($('thumbs').children.length > 6) $('thumbs').lastChild.remove(); };
      $('thumbs').append(now);
    } else {
      if (front) cover.src = front;
      for (const [face, a, b2] of [['🎙️', '#ff3d77', '#7a2bd0'], ['🦄', '#8ee53f', '#31d0ff'], ['🎵', '#ffd21f', '#ff7a1f'], ['🌙', '#4b2aa8', '#1a1140']]) {
        const [c, x] = C.sheet(640, 480), g = x.createLinearGradient(0, 0, 640, 480); g.addColorStop(0, a); g.addColorStop(1, b2);
        x.fillStyle = g; x.fillRect(0, 0, 640, 480); x.font = '220px system-ui'; x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(face, 320, 250);
        const image = C.picture(c, 0.85), b = thumb(image); if (!front) choose(image, b);
      }
    }
    const busy = (on) => { for (const b of ['post', 'later', 'bin']) $(b).disabled = on; };
    $('later').onclick = () => { keep(); location.replace('index.html'); };
    $('bin').onclick = () => { $('bin').textContent = 'Really throw it away?'; $('bin').classList.add('danger'); $('bin').onclick = () => { door.drop(id); location.replace('index.html'); }; };
    $('post').onclick = async () => {
      const title = $('title').value.trim(); keep();
      if (!C.state().paired) { $('told').textContent = C.SAID.off; return; }
      if (!front) { $('told').textContent = 'Pick a picture for the front first.'; return; }
      player.pause(); busy(true); $('told').textContent = 'Wrapping it up…';
      let how = 'full';
      try {
        // Cut for real: what was trimmed off never leaves the tablet, and is deleted from it once posted.
        const done = window.WebM.cut(raw, trim[0], trim[1] >= end ? null : trim[1]);
        if (door.uncut(id) && await T.keep(id, 'cut', new Blob([done.bytes]))) how = C.post(id, kind, title, [{ text: '', image: front }], { seconds: Math.round(done.seconds) });
      } catch (e) { how = 'full'; }
      if (how === 'ok') { location.replace('index.html'); return; }
      $('told').textContent = C.SAID[how]; busy(false);
    };
    document.documentElement.dataset.ready = 'edit';
  }
})();
