
(function (root) {
  "use strict";

  var LINE_AT = 110;

  function grow(mask, w, h, r) { // square dilation, separable
    if (r <= 0) return mask;
    var tmp = new Uint8Array(w * h), out = new Uint8Array(w * h), x, y, j;
    for (y = 0; y < h; y++) {
      var run = 0, row = y * w, last = -1e9;
      for (x = 0; x < w; x++) if (mask[row + x]) last = x, tmp[row + x] = 1; else tmp[row + x] = 0;
      var d = 1e9;
      for (x = 0; x < w; x++) { if (mask[row + x]) d = 0; else d++; if (d <= r) tmp[row + x] = 1; }
      d = 1e9;
      for (x = w - 1; x >= 0; x--) { if (mask[row + x]) d = 0; else d++; if (d <= r) tmp[row + x] = 1; }
    }
    for (x = 0; x < w; x++) {
      var dd = 1e9;
      for (y = 0; y < h; y++) { if (tmp[y * w + x]) dd = 0; else dd++; if (dd <= r) out[y * w + x] = 1; }
      dd = 1e9;
      for (y = h - 1; y >= 0; y--) { if (tmp[y * w + x]) dd = 0; else dd++; if (dd <= r) out[y * w + x] = 1; }
    }
    return out;
  }

  function wallsFromInk(ink, w, h) {
    var n = w * h, walls = new Uint8Array(n);
    for (var i = 0; i < n; i++) walls[i] = ink[i] >= LINE_AT ? 1 : 0;
    return walls;
  }

  
  function bucketFill(paint, ink, w, h, sx, sy, rgb, opts) {
    opts = opts || {};
    sx = Math.round(sx); sy = Math.round(sy);
    if (sx < 0 || sy < 0 || sx >= w || sy >= h) return null;
    var n = w * h, gap = opts.gap == null ? 2 : opts.gap, tol = opts.tolerance == null ? 255 : opts.tolerance;
    var walls = opts.walls || wallsFromInk(ink, w, h);
    if (walls[sy * w + sx]) return null; // tapped right on a line
    var barrier = grow(walls, w, h, gap);

    var start = sy * w + sx;
    if (barrier[start]) {
      var found = -1;
      for (var rr = 1; rr <= gap + 1 && found < 0; rr++) {
        for (var dy = -rr; dy <= rr && found < 0; dy++) for (var dx = -rr; dx <= rr; dx++) {
          var xx = sx + dx, yy = sy + dy;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
          if (!barrier[yy * w + xx]) { found = yy * w + xx; break; }
        }
      }
      if (found < 0) { barrier = walls; } else start = found; // fall back to the plain walls
    }

    var si = start * 4, sr = paint[si], sg = paint[si + 1], sb = paint[si + 2], sa = paint[si + 3];
    function similar(p) {
      var i = p * 4;
      var ar = paint[i + 3] === 0 ? 255 : paint[i], ag = paint[i + 3] === 0 ? 255 : paint[i + 1], ab = paint[i + 3] === 0 ? 255 : paint[i + 2];
      var br = sa === 0 ? 255 : sr, bg = sa === 0 ? 255 : sg, bb = sa === 0 ? 255 : sb;
      return Math.max(Math.abs(ar - br), Math.abs(ag - bg), Math.abs(ab - bb)) <= tol;
    }

    var mark = new Uint8Array(n), stack = new Int32Array(n), sp = 0;
    stack[sp++] = start; mark[start] = 1;
    var minX = w, minY = h, maxX = -1, maxY = -1;
    while (sp) {
      var p = stack[--sp], x = p % w, y = (p - x) / w;
      var l = x, r = x;
      while (l > 0 && !barrier[p - (x - l) - 1] && !mark[p - (x - l) - 1] && similar(p - (x - l) - 1)) { l--; mark[y * w + l] = 1; }
      while (r < w - 1 && !barrier[y * w + r + 1] && !mark[y * w + r + 1] && similar(y * w + r + 1)) { r++; mark[y * w + r] = 1; }
      for (var xi = l; xi <= r; xi++) {
        for (var d = -1; d <= 1; d += 2) {
          var yy2 = y + d; if (yy2 < 0 || yy2 >= h) continue;
          var q = yy2 * w + xi;
          if (!barrier[q] && !mark[q] && similar(q)) { mark[q] = 1; stack[sp++] = q; }
        }
      }
    }

    var region = mark;
    for (var step = 0; step < gap; step++) {
      var add = [];
      for (var i = 0; i < n; i++) {
        if (region[i] || walls[i]) continue;
        var xx2 = i % w, yy3 = (i - xx2) / w;
        if ((xx2 > 0 && region[i - 1]) || (xx2 < w - 1 && region[i + 1]) || (yy3 > 0 && region[i - w]) || (yy3 < h - 1 && region[i + w])) add.push(i);
      }
      for (var a = 0; a < add.length; a++) region[add[a]] = 1;
    }

    var R = rgb[0], G = rgb[1], B = rgb[2], changed = false;
    for (var k = 0; k < n; k++) {
      if (!region[k]) continue;
      var o = k * 4;
      if (paint[o] === R && paint[o + 1] === G && paint[o + 2] === B && paint[o + 3] === 255) continue;
      paint[o] = R; paint[o + 1] = G; paint[o + 2] = B; paint[o + 3] = 255; changed = true;
      var kx = k % w, ky = (k - kx) / w;
      if (kx < minX) minX = kx; if (kx > maxX) maxX = kx; if (ky < minY) minY = ky; if (ky > maxY) maxY = ky;
    }
    return changed ? { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 } : null;
  }

  

  function History(opts) {
    opts = opts || {};
    this.minSteps = opts.minSteps || 20;     // never forget fewer than this many steps
    this.maxSteps = opts.maxSteps || 40;
    this.maxBytes = opts.maxBytes || 96 * 1024 * 1024;
    this.undoStack = []; this.redoStack = [];
  }
  History.prototype.bytes = function () {
    var t = 0, s = this.undoStack, i;
    for (i = 0; i < s.length; i++) t += s[i].before.length + s[i].after.length;
    s = this.redoStack;
    for (i = 0; i < s.length; i++) t += s[i].before.length + s[i].after.length;
    return t;
  };
  History.prototype.push = function (rect, before, after) {
    this.undoStack.push({ rect: rect, before: before, after: after });
    this.redoStack.length = 0;
    while (this.undoStack.length > this.maxSteps ||
           (this.undoStack.length > this.minSteps && this.bytes() > this.maxBytes)) this.undoStack.shift();
  };
  History.prototype.canUndo = function () { return this.undoStack.length > 0; };
  History.prototype.canRedo = function () { return this.redoStack.length > 0; };
  History.prototype.undo = function () { var e = this.undoStack.pop(); if (!e) return null; this.redoStack.push(e); return { rect: e.rect, pixels: e.before }; };
  History.prototype.redo = function () { var e = this.redoStack.pop(); if (!e) return null; this.undoStack.push(e); return { rect: e.rect, pixels: e.after }; };
  History.prototype.clear = function () { this.undoStack.length = 0; this.redoStack.length = 0; };

  function cropRGBA(buf, w, rect) {
    var out = new Uint8ClampedArray(rect.w * rect.h * 4);
    for (var y = 0; y < rect.h; y++) {
      var s = ((rect.y + y) * w + rect.x) * 4;
      out.set(buf.subarray(s, s + rect.w * 4), y * rect.w * 4);
    }
    return out;
  }
  function pasteRGBA(buf, w, rect, pixels) {
    for (var y = 0; y < rect.h; y++) buf.set(pixels.subarray(y * rect.w * 4, (y + 1) * rect.w * 4), ((rect.y + y) * w + rect.x) * 4);
  }
  function diffRect(a, b, w, h) { // bounding box of differing pixels between two RGBA buffers
    var minX = w, minY = h, maxX = -1, maxY = -1;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var i = (y * w + x) * 4;
      if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2] || a[i + 3] !== b[i + 3]) {
        if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
    }
    return maxX < 0 ? null : { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
  }

  root.KidFill = { LINE_AT: LINE_AT, bucketFill: bucketFill, wallsFromInk: wallsFromInk, grow: grow, History: History, cropRGBA: cropRGBA, pasteRGBA: pasteRGBA, diffRect: diffRect };
})(typeof globalThis !== "undefined" ? globalThis : self);
