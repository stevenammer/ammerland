const $ = (id) => document.getElementById(id);
const digest = async (text) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('parent:' + text)))).map((b) => b.toString(16).padStart(2, '0')).join('');
let open = false;
// A backup that was read and found whole, while its preview is on screen.
let picked = null;
// The first typing of a new PIN, held here only until it is typed again.
let chosen = null;
const ask = () => { $('ask').textContent = localStorage.getItem('parent.pin') ? 'Enter the PIN' : 'Choose a 4 digit PIN'; };
// Never claim a save that did not happen.
const keep = (work) => { try { work(); return true; } catch (e) { return false; } };
// A grown-up pressing a button vouches for the clock as it is now.
const trustClock = () => {
  let used; try { used = JSON.parse(localStorage.getItem('parent.used')); } catch (e) { return; }
  if (used) localStorage.setItem('parent.used', JSON.stringify({ ...used, at: Date.now() }));
};
// Blank takes the name away again.
const named = (typed) => { if (typed.trim()) localStorage.setItem('kid.name', typed.trim()); else if (localStorage.getItem('kid.name') != null) localStorage.removeItem('kid.name'); };
const plain = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
function typingProgress() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('kid.typing.v1')) || {}; } catch (e) {}
  const rounds = Number.isFinite(saved.rounds) && saved.rounds > 0 ? Math.floor(saved.rounds) : 0;
  const lessons = new Set();
  const known = new Set((window.Typing?.LESSONS || []).map((lesson) => lesson.id));
  for (const [tag, done] of Object.entries(plain(saved.passed) ? saved.passed : {})) if (done) {
    const id = tag.slice(tag.indexOf('.') + 1); if (!known.size || known.has(id)) lessons.add(id);
  }
  for (const [tag, best] of Object.entries(plain(saved.best) ? saved.best : {})) if (Number(best) >= 90) {
    const id = tag.slice(tag.indexOf('.') + 1); if (!known.size || known.has(id)) lessons.add(id);
  }
  const tricky = (mode) => Object.entries(plain(saved[mode]) ? saved[mode] : {})
    .filter(([, score]) => plain(score) && Number(score.tries) > 0)
    .map(([key, score]) => ({ key, tries: Number(score.tries), accuracy: Math.round(100 * Math.max(0, Number(score.hits) || 0) / Number(score.tries)) }))
    .sort((a, b) => a.accuracy - b.accuracy || b.tries - a.tries || a.key.localeCompare(b.key)).slice(0, 3)
    .map(({ key, accuracy }) => `${key} (${accuracy}% right)`).join(', ') || 'No keys yet.';
  $('typing-rounds').textContent = `${rounds} ${rounds === 1 ? 'round' : 'rounds'} typed.`;
  $('typing-lessons').textContent = `${lessons.size} ${lessons.size === 1 ? 'lesson' : 'lessons'} passed.`;
  $('typing-keys').textContent = `Typed on a keyboard, trickiest: ${tricky('keys')}`;
  $('typing-touch').textContent = `Tapped on the screen, trickiest: ${tricky('touch')}`;
}
function door() {
  open = false;
  chosen = null;
  ask();
  $('sure').hidden = true; $('wiped').textContent = '';
  $('preview').hidden = true; picked = null;
  $('pin').value = ''; $('error').textContent = ''; $('saved').textContent = '';
  $('limits').hidden = true; $('gate').hidden = false;
}
door();
// Leaving the app locks the settings again.
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') door(); });
$('gate').onsubmit = async (event) => {
  event.preventDefault();
  const typed = $('pin').value;
  if (!/^[0-9]{4}$/.test(typed)) { $('error').textContent = 'Use 4 numbers.'; return; }
  const hash = await digest(typed);
  const tried = window.parentLogic.tryPin({
    stored: localStorage.getItem('parent.pin'), hash, now: Date.now(),
    tries: Number(localStorage.getItem('parent.tries') || 0),
    lockedUntil: Number(localStorage.getItem('parent.locked') || 0),
  });
  $('error').textContent = '';
  if (tried.result === 'locked') { $('error').textContent = 'Too many tries. Wait ' + tried.waitMinutes + ' min.'; return; }
  keep(() => { localStorage.setItem('parent.tries', tried.tries); localStorage.setItem('parent.locked', tried.lockedUntil); });
  if (tried.result === 'wrong') { $('pin').value = ''; $('error').textContent = 'That PIN does not match.'; return; }
  if (tried.result === 'created' && chosen !== hash) {
    const again = chosen !== null;
    chosen = again ? null : hash;
    $('pin').value = '';
    if (again) { ask(); $('error').textContent = 'Those did not match. Start again.'; } else $('ask').textContent = 'Type the same PIN again';
    return;
  }
  chosen = null;
  if (tried.result === 'created' && !keep(() => localStorage.setItem('parent.pin', hash))) { $('error').textContent = 'Could not save the PIN. Free some space.'; return; }
  let s = {}; try { s = JSON.parse(localStorage.getItem('parent.settings')) || {}; } catch (e) {}
  $('name').value = window.myName();
  $('minutes').value = s.minutes || 0; $('from').value = s.from ?? ''; $('to').value = s.to ?? '';
  open = true;
  sessionStorage.setItem('parent.ok', Date.now() + 180000);
  $('gate').hidden = true; $('limits').hidden = false;
  typingProgress();
  await look();
};
$('limits').onsubmit = (event) => {
  event.preventDefault();
  if (!open) return;
  const n = (id) => ($(id).value === '' ? null : Number($(id).value));
  const saved = keep(() => { localStorage.setItem('parent.settings', JSON.stringify({ minutes: n('minutes') || 0, from: n('from'), to: n('to') })); trustClock(); named($('name').value); });
  $('name').value = window.myName();
  $('saved').textContent = saved ? 'Saved.' : 'Not saved. Free some space.';
};
$('reset').onclick = () => {
  if (!open) return;
  localStorage.removeItem('parent.used');
  $('saved').textContent = localStorage.getItem('parent.used') == null ? 'Today starts over.' : 'Not saved. Free some space.';
};
$('wrap').onclick = () => {
  if (!open) return;
  let room = {};
  try { room = JSON.parse(localStorage.getItem('kid.myroom.v1')) || {}; } catch (e) { room = {}; }
  try { localStorage.setItem('kid.myroom.v1', JSON.stringify({ ...room, seen: 0 })); $('wrapped').textContent = 'Wrapped. It opens the next time the home screen comes up.'; } catch (e) { $('wrapped').textContent = 'The tablet is full, so that did not save.'; }
};
$('fresh').onclick = () => { if (!open) return; $('wiped').textContent = ''; $('sure').hidden = false; };
$('no').onclick = () => { $('sure').hidden = true; };
$('yes').onclick = async () => {
  if (!open || $('sure').hidden) return;
  $('sure').hidden = true; $('saved').textContent = ''; $('wiped').textContent = 'Removing…';
  const done = await window.parentWipe();
  $('wiped').textContent = done ? 'All new.' : 'Not everything was removed. Try "Make it new" again.';
};

// ---------- backup ----------
// Android's file picker covers the app, which locks this page, so its answer shows above the PIN.
const device = window.DeviceBackup;
$('backup').hidden = !device;
const SAID = {
  saved: 'Backup saved.', cancelled: 'Nothing was saved or changed.', failed: 'The backup could not be saved there. Try another place.',
  picked: 'Backup opened. Type the PIN to see what is in it.', unreadable: 'That file could not be opened. Nothing was changed.',
  nopicker: 'This tablet has no file picker. Nothing was changed.',
};
const WRONG = {
  other: 'That file is not a My EFFORT backup. Nothing was changed.', damaged: 'That backup is damaged, so it was not used. Nothing was changed.',
  newer: 'That backup was made by a newer version of the app. Nothing was changed.',
};
window.__backup = (what) => { $('note').textContent = SAID[what] || ''; $('busy').textContent = ''; if (what === 'picked' && open) look(); };
let working = false;
$('export').onclick = async () => {
  if (!open || working) return;
  working = true; $('note').textContent = ''; $('busy').textContent = 'Getting it ready…';
  let ok = false;
  try {
    const now = new Date(), file = await window.Backup.pack(await window.Backup.collect(), now.getTime());
    ok = device.begin();
    for (let i = 0; ok && i < file.length; i += 500000) ok = device.add(file.slice(i, i + 500000));
    if (ok && open) device.save(`my-effort-backup-${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}.json`);
  } catch (e) { ok = false; }
  $('busy').textContent = ok ? '' : 'The backup could not be made. Free some space.';
  working = false;
};
$('import').onclick = () => { if (!open || working) return; $('note').textContent = ''; device.open(); };
// Reads a picked file, checks all of it, and shows what is in it next to what is here.
async function look() {
  const size = device ? device.waiting() : 0;
  if (!size || !open) return;
  $('note').textContent = 'Reading the backup…';
  const parts = [];
  for (let i = 0; i < size; i += 500000) parts.push(device.read(i, 500000));
  let found;
  try { found = await window.Backup.unpack(parts.join('')); } catch (e) { found = { ok: false, reason: 'damaged' }; }
  if (!found.ok) { device.forget(); $('note').textContent = WRONG[found.reason]; return; }
  const here = await window.Backup.collect().catch(() => null);
  if (!open) return;
  if (!here) { $('note').textContent = 'The tablet could not be read. Nothing was changed.'; return; }
  const now = window.Backup.count(here), name = window.Backup.name(found.body);
  $('about').textContent = `Made ${new Date(found.made).toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'short' })}${name ? `, for ${name}` : ''}.`;
  $('counts').replaceChildren(...window.Backup.count(found.body).map(([what, n], i) => {
    const row = document.createElement('tr');
    for (const text of [what, n, now[i][1]]) row.append(Object.assign(document.createElement('td'), { textContent: text }));
    return row;
  }));
  picked = found.body;
  $('note').textContent = '';
  $('preview').hidden = false;
  if ($('preview').scrollIntoView) $('preview').scrollIntoView();
}
$('leave').onclick = () => { picked = null; if (device) device.forget(); $('preview').hidden = true; $('note').textContent = 'Nothing was changed.'; };
$('putback').onclick = async () => {
  const body = picked;
  if (!open || !body || working) return;
  working = true; picked = null; $('preview').hidden = true;
  $('note').textContent = 'Putting it back. Keep the app open…';
  const done = await window.Backup.restore(body);
  working = false;
  if (done === true) device.forget();
  $('note').textContent = done === true ? 'Everything in the backup is back.' : done === false ? 'It could not be put back, so nothing was changed. Free some space.' : 'It could not be put back. Close the app and open it again to finish undoing it.';
  $('name').value = window.myName();
};
