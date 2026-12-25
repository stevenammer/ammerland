(function (root) {
  function closed(from, to, hour) {
    if (from == null && to == null) return false;
    const start = from ?? 0, end = to ?? 24;
    return start <= end ? hour < start || hour >= end : hour < start && hour >= end;
  }
  function blocked(settings, usedSeconds, now) {
    if (closed(settings.from, settings.to, now.getHours())) return 'hours';
    if (settings.minutes > 0 && usedSeconds >= settings.minutes * 60) return 'time';
    return null;
  }
  function dayKey(now) { return now.getFullYear() + '-' + (now.getMonth() + 1) + '-' + now.getDate(); }
  function addUsed(used, day, seconds, now) {
    const same = used.day === day || (now != null && used.at > now);
    const out = { day: same ? used.day : day, seconds: (same ? Number(used.seconds) || 0 : 0) + seconds };
    if (now != null) out.at = Math.max(now, Number(used.at) || 0);
    return out;
  }
  function gate({ pin, settings, used, now }) {
    if (!pin) return 'setup';
    if (!settings) return 'damaged';
    const limited = settings.minutes > 0 || settings.from != null || settings.to != null;
    if (limited && used.at - now.getTime() > 300000) return 'clock';
    return blocked(settings, used.seconds, now);
  }
  function tryPin({ stored, hash, tries, lockedUntil, now }) {
    const wait = lockedUntil - now;
    if (wait > 0) return { result: 'locked', waitMinutes: Math.ceil(wait / 60000), tries, lockedUntil };
    if (!stored) return { result: 'created', tries: 0, lockedUntil };
    if (hash === stored) return { result: 'ok', tries: 0, lockedUntil };
    if (tries + 1 >= 5) return { result: 'wrong', tries: 0, lockedUntil: now + 300000 };
    return { result: 'wrong', tries: tries + 1, lockedUntil };
  }
  const api = { blocked, gate, dayKey, addUsed, tryPin };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.parentLogic = api;
})(this);
