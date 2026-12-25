// Recordings, between the page and the app's private files. Used by the Record screen and by My Channel.
(function (root) {
  const door = root.DeviceChannel, STEP = 393216;
  const text = (blob) => new Promise((resolve, reject) => { const r = new root.FileReader(); r.onload = () => resolve(String(r.result).split(',')[1] || ''); r.onerror = reject; r.readAsDataURL(blob); });
  const rest = () => new Promise((r) => root.setTimeout(r, 0));
  // On the disk before it answers. False when it could not be kept.
  async function keep(id, part, blob) {
    for (let at = 0; at < blob.size; at += STEP) {
      if (door.append(id, part, await text(blob.slice(at, at + STEP))) < 0) return false;
      if (blob.size > STEP) await rest();
    }
    return true;
  }
  async function open(id) {
    const parts = [];
    for (let at = 0; ;) {
      const b64 = door.bytes(id, at);
      if (!b64) break;
      const bin = root.atob(b64), piece = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) piece[i] = bin.charCodeAt(i);
      parts.push(piece); at += piece.length;
      if (parts.length % 8 === 0) await rest();
    }
    const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let at = 0; for (const p of parts) { out.set(p, at); at += p.length; }
    return out;
  }
  const blob = (bytes, kind) => new root.Blob([bytes], { type: kind === 'voice' ? 'audio/webm' : 'video/webm' });
  // Sound off in the app means sound off here, whatever the player's own button says.
  function quiet(player) {
    const off = () => !!(root.WOW && root.WOW.muted());
    player.muted = off();
    player.addEventListener('volumechange', () => { if (off() && !player.muted) player.muted = true; });
  }
  function player(bytes, kind, poster) {
    const p = root.document.createElement(kind === 'voice' ? 'audio' : 'video');
    p.controls = true; p.setAttribute('controlslist', 'nodownload nofullscreen noremoteplayback noplaybackrate'); p.setAttribute('playsinline', '');
    p.disableRemotePlayback = true; if ('disablePictureInPicture' in p) p.disablePictureInPicture = true;
    if (poster && kind !== 'voice') p.poster = poster;
    p.src = root.URL.createObjectURL(blob(bytes, kind));
    quiet(p);
    p.done = () => { p.pause(); root.URL.revokeObjectURL(p.src); p.removeAttribute('src'); p.load(); };
    return p;
  }
  const clock = (s) => Math.floor(Math.max(0, s) / 60) + ':' + String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0');
  root.Tape = { keep, open, player, clock };
})(window);
