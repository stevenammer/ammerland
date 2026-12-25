
(function (root) {
  "use strict";

  var MAX_SIDE = 1100;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  

  function downscale(rgba, w, h, maxSide) {
    maxSide = maxSide || MAX_SIDE;
    var m = Math.max(w, h);
    if (m <= maxSide) return { data: rgba, width: w, height: h };
    var f = m / maxSide;
    var nw = Math.max(1, Math.round(w / f)), nh = Math.max(1, Math.round(h / f));
    var out = new Uint8ClampedArray(nw * nh * 4);
    for (var y = 0; y < nh; y++) {
      var y0 = Math.floor(y * h / nh), y1 = Math.max(y0 + 1, Math.floor((y + 1) * h / nh));
      for (var x = 0; x < nw; x++) {
        var x0 = Math.floor(x * w / nw), x1 = Math.max(x0 + 1, Math.floor((x + 1) * w / nw));
        var r = 0, g = 0, b = 0, a = 0, n = 0;
        for (var yy = y0; yy < y1; yy++) {
          var row = yy * w * 4;
          for (var xx = x0; xx < x1; xx++) {
            var i = row + xx * 4;
            r += rgba[i]; g += rgba[i + 1]; b += rgba[i + 2]; a += rgba[i + 3]; n++;
          }
        }
        var o = (y * nw + x) * 4;
        out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n; out[o + 3] = a / n;
      }
    }
    return { data: out, width: nw, height: nh };
  }

  

  function exifOrientation(bytes) {
    try {
      if (bytes[0] !== 0xFF || bytes[1] !== 0xD8) return 1;
      var p = 2;
      while (p + 4 < bytes.length) {
        if (bytes[p] !== 0xFF) return 1;
        var marker = bytes[p + 1], len = (bytes[p + 2] << 8) | bytes[p + 3];
        if (marker === 0xE1 && bytes[p + 4] === 0x45 && bytes[p + 5] === 0x78) { // "Ex"
          var t = p + 10, le = bytes[t] === 0x49;
          var u16 = function (o) { return le ? bytes[t + o] | (bytes[t + o + 1] << 8) : (bytes[t + o] << 8) | bytes[t + o + 1]; };
          var u32 = function (o) { return le ? (bytes[t + o] | (bytes[t + o + 1] << 8) | (bytes[t + o + 2] << 16) | (bytes[t + o + 3] << 24)) >>> 0
            : ((bytes[t + o] << 24) | (bytes[t + o + 1] << 16) | (bytes[t + o + 2] << 8) | bytes[t + o + 3]) >>> 0; };
          var ifd = u32(4), n = u16(ifd);
          for (var i = 0; i < n; i++) {
            var e = ifd + 2 + i * 12;
            if (u16(e) === 0x0112) { var v = u16(e + 8); return v >= 1 && v <= 8 ? v : 1; }
          }
          return 1;
        }
        p += 2 + len;
      }
    } catch (e) { /* fall through */ }
    return 1;
  }

  function applyOrientation(img, o) {
    if (!o || o === 1) return img;
    var w = img.width, h = img.height, swap = o >= 5;
    var nw = swap ? h : w, nh = swap ? w : h, out = new Uint8ClampedArray(nw * nh * 4);
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var nx, ny;
      switch (o) {
        case 2: nx = w - 1 - x; ny = y; break;
        case 3: nx = w - 1 - x; ny = h - 1 - y; break;
        case 4: nx = x; ny = h - 1 - y; break;
        case 5: nx = y; ny = x; break;
        case 6: nx = h - 1 - y; ny = x; break;
        case 7: nx = h - 1 - y; ny = w - 1 - x; break;
        default: nx = y; ny = w - 1 - x; break;
      }
      var s = (y * w + x) * 4, d = (ny * nw + nx) * 4;
      out[d] = img.data[s]; out[d + 1] = img.data[s + 1]; out[d + 2] = img.data[s + 2]; out[d + 3] = img.data[s + 3];
    }
    return { data: out, width: nw, height: nh };
  }

  

  function grayNormalize(img) {
    var n = img.width * img.height, d = img.data, g = new Float32Array(n), hist = new Uint32Array(256);
    for (var i = 0, p = 0; i < n; i++, p += 4) {
      var a = d[p + 3] / 255;
      var v = (0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2]) * a + 255 * (1 - a);
      g[i] = v; hist[v | 0]++;
    }
    var lo = 0, hi = 255, acc = 0, cut = n * 0.01;
    for (var k = 0; k < 256; k++) { acc += hist[k]; if (acc >= cut) { lo = k; break; } }
    acc = 0;
    for (k = 255; k >= 0; k--) { acc += hist[k]; if (acc >= cut) { hi = k; break; } }
    if (hi - lo < 24) { return g; } // already flat or nearly so; stretching would only amplify noise
    var s = 255 / (hi - lo);
    for (i = 0; i < n; i++) g[i] = clamp((g[i] - lo) * s, 0, 255);
    return g;
  }

  function gaussKernel(sigma) {
    var r = Math.max(1, Math.ceil(sigma * 3)), k = new Float32Array(2 * r + 1), sum = 0;
    for (var i = -r; i <= r; i++) { var v = Math.exp(-(i * i) / (2 * sigma * sigma)); k[i + r] = v; sum += v; }
    for (i = 0; i < k.length; i++) k[i] /= sum;
    return k;
  }

  function blur(src, w, h, sigma) {
    var k = gaussKernel(sigma), r = (k.length - 1) >> 1;
    var tmp = new Float32Array(w * h), out = new Float32Array(w * h);
    var x, y, i, j, acc;
    for (y = 0; y < h; y++) {
      var row = y * w;
      for (x = 0; x < w; x++) {
        acc = 0;
        for (j = -r; j <= r; j++) { var xx = x + j; xx = xx < 0 ? 0 : xx >= w ? w - 1 : xx; acc += src[row + xx] * k[j + r]; }
        tmp[row + x] = acc;
      }
    }
    for (x = 0; x < w; x++) {
      for (y = 0; y < h; y++) {
        acc = 0;
        for (j = -r; j <= r; j++) { var yy = y + j; yy = yy < 0 ? 0 : yy >= h ? h - 1 : yy; acc += tmp[yy * w + x] * k[j + r]; }
        out[y * w + x] = acc;
      }
    }
    return out;
  }

  function sobel(g, w, h) {
    var mag = new Float32Array(w * h), dir = new Uint8Array(w * h);
    for (var y = 1; y < h - 1; y++) {
      for (var x = 1; x < w - 1; x++) {
        var i = y * w + x;
        var a = g[i - w - 1], b = g[i - w], c = g[i - w + 1], d = g[i - 1], f = g[i + 1], gg = g[i + w - 1], hh = g[i + w], ii = g[i + w + 1];
        var gx = (c + 2 * f + ii) - (a + 2 * d + gg);
        var gy = (gg + 2 * hh + ii) - (a + 2 * b + c);
        mag[i] = Math.sqrt(gx * gx + gy * gy);
        var ax = Math.abs(gx), ay = Math.abs(gy);
        if (ay <= ax * 0.4142) dir[i] = 0;
        else if (ay >= ax * 2.4142) dir[i] = 2;
        else dir[i] = (gx * gy > 0) ? 1 : 3;
      }
    }
    return { mag: mag, dir: dir };
  }

  function nonMaxSuppress(mag, dir, w, h) {
    var out = new Float32Array(w * h);
    for (var y = 1; y < h - 1; y++) {
      for (var x = 1; x < w - 1; x++) {
        var i = y * w + x, m = mag[i];
        if (m <= 0) continue;
        var n1, n2;
        switch (dir[i]) {
          case 0: n1 = mag[i - 1]; n2 = mag[i + 1]; break;
          case 1: n1 = mag[i - w - 1]; n2 = mag[i + w + 1]; break;
          case 2: n1 = mag[i - w]; n2 = mag[i + w]; break;
          default: n1 = mag[i - w + 1]; n2 = mag[i + w - 1]; break;
        }
        if (m >= n1 && m >= n2) out[i] = m;
      }
    }
    return out;
  }

  function localMean(src, w, h, r) {
    var W = w + 1, ii = new Float64Array(W * (h + 1)), x, y;
    for (y = 0; y < h; y++) {
      var rs = 0;
      for (x = 0; x < w; x++) { rs += src[y * w + x]; ii[(y + 1) * W + x + 1] = ii[y * W + x + 1] + rs; }
    }
    var out = new Float32Array(w * h);
    for (y = 0; y < h; y++) {
      var y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
      for (x = 0; x < w; x++) {
        var x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
        var s = ii[y1 * W + x1] - ii[y0 * W + x1] - ii[y1 * W + x0] + ii[y0 * W + x0];
        out[y * w + x] = s / ((x1 - x0) * (y1 - y0));
      }
    }
    return out;
  }

  function percentile(arr, frac) {
    var mx = 0, i;
    for (i = 0; i < arr.length; i++) if (arr[i] > mx) mx = arr[i];
    if (mx <= 0) return { value: 0, max: 0 };
    var bins = new Uint32Array(512), total = 0;
    for (i = 0; i < arr.length; i++) { if (arr[i] > 0) { bins[Math.min(511, (arr[i] / mx * 511) | 0)]++; total++; } }
    var target = total * frac, acc = 0;
    for (i = 0; i < 512; i++) { acc += bins[i]; if (acc >= target) return { value: (i + 1) / 512 * mx, max: mx }; }
    return { value: mx, max: mx };
  }

  function hysteresis(nms, mean, w, h, T, kLocal, lowRatio) {
    var n = w * h, out = new Uint8Array(n), stack = new Int32Array(n), sp = 0, i;
    var hi = new Float32Array(n);
    for (i = 0; i < n; i++) hi[i] = Math.max(T, kLocal * mean[i]);
    for (i = 0; i < n; i++) if (nms[i] >= hi[i]) { out[i] = 1; stack[sp++] = i; }
    while (sp) {
      var p = stack[--sp], x = p % w, y = (p - x) / w;
      for (var dy = -1; dy <= 1; dy++) {
        var yy = y + dy; if (yy < 1 || yy >= h - 1) continue;
        for (var dx = -1; dx <= 1; dx++) {
          var xx = x + dx; if (xx < 1 || xx >= w - 1) continue;
          var q = yy * w + xx;
          if (!out[q] && nms[q] >= hi[q] * lowRatio && nms[q] > 0) { out[q] = 1; stack[sp++] = q; }
        }
      }
    }
    return out;
  }

  function dilate1(mask, w, h) { // 3x3 square
    var out = new Uint8Array(w * h);
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var v = 0;
      for (var dy = -1; dy <= 1 && !v; dy++) { var yy = y + dy; if (yy < 0 || yy >= h) continue;
        for (var dx = -1; dx <= 1; dx++) { var xx = x + dx; if (xx >= 0 && xx < w && mask[yy * w + xx]) { v = 1; break; } } }
      out[y * w + x] = v;
    }
    return out;
  }
  function erode1(mask, w, h) {
    var out = new Uint8Array(w * h);
    for (var y = 1; y < h - 1; y++) for (var x = 1; x < w - 1; x++) {
      var v = 1;
      for (var dy = -1; dy <= 1 && v; dy++) for (var dx = -1; dx <= 1; dx++) { if (!mask[(y + dy) * w + x + dx]) { v = 0; break; } }
      out[y * w + x] = v;
    }
    return out;
  }

  function despeckle(mask, w, h, minArea) {
    var n = w * h, seen = new Uint8Array(n), queue = new Int32Array(n);
    for (var s = 0; s < n; s++) {
      if (!mask[s] || seen[s]) continue;
      var head = 0, tail = 0; queue[tail++] = s; seen[s] = 1;
      while (head < tail) {
        var p = queue[head++], x = p % w, y = (p - x) / w;
        for (var dy = -1; dy <= 1; dy++) { var yy = y + dy; if (yy < 0 || yy >= h) continue;
          for (var dx = -1; dx <= 1; dx++) { var xx = x + dx; if (xx < 0 || xx >= w) continue;
            var q = yy * w + xx; if (mask[q] && !seen[q]) { seen[q] = 1; queue[tail++] = q; } } }
      }
      if (tail < minArea) for (var k = 0; k < tail; k++) mask[queue[k]] = 0;
    }
    return mask;
  }

  function boxBlurMask(mask, w, h, R) {
    var tmp = new Float32Array(w * h), out = new Float32Array(w * h), x, y, acc, inv = 1 / (2 * R + 1);
    for (y = 0; y < h; y++) {
      var row = y * w; acc = 0;
      for (x = -R; x <= R; x++) acc += mask[row + clamp(x, 0, w - 1)] ? 1 : 0;
      for (x = 0; x < w; x++) {
        tmp[row + x] = acc * inv;
        acc += (mask[row + clamp(x + R + 1, 0, w - 1)] ? 1 : 0) - (mask[row + clamp(x - R, 0, w - 1)] ? 1 : 0);
      }
    }
    for (x = 0; x < w; x++) {
      acc = 0;
      for (y = -R; y <= R; y++) acc += tmp[clamp(y, 0, h - 1) * w + x];
      for (y = 0; y < h; y++) {
        out[y * w + x] = acc * inv;
        acc += tmp[clamp(y + R + 1, 0, h - 1) * w + x] - tmp[clamp(y - R, 0, h - 1) * w + x];
      }
    }
    return out;
  }

  function thicken(mask, w, h, R) {
    var v = boxBlurMask(mask, w, h, R), n = w * h, out = new Uint8Array(n), t0 = 0.55 / (2 * R + 1), t1 = 0.9 / (2 * R + 1);
    for (var i = 0; i < n; i++) out[i] = v[i] <= t0 ? 0 : v[i] >= t1 ? 255 : ((v[i] - t0) / (t1 - t0) * 255) | 0;
    var s = new Uint8Array(n);
    for (var y = 1; y < h - 1; y++) for (var x = 1; x < w - 1; x++) {
      var p = y * w + x;
      s[p] = (4 * out[p] + 2 * (out[p - 1] + out[p + 1] + out[p - w] + out[p + w]) + out[p - w - 1] + out[p - w + 1] + out[p + w - 1] + out[p + w + 1]) >> 4;
    }
    return s;
  }

  function extendToBorder(ink, w, h, m) {
    var x, y, k;
    for (y = 0; y < h; y++) {
      for (x = 0; x < m && x < w; x++) if (ink[y * w + x] >= 128) { for (k = 0; k < x; k++) ink[y * w + k] = 255; break; }
      for (x = w - 1; x >= w - m && x >= 0; x--) if (ink[y * w + x] >= 128) { for (k = w - 1; k > x; k--) ink[y * w + k] = 255; break; }
    }
    for (x = 0; x < w; x++) {
      for (y = 0; y < m && y < h; y++) if (ink[y * w + x] >= 128) { for (k = 0; k < y; k++) ink[k * w + x] = 255; break; }
      for (y = h - 1; y >= h - m && y >= 0; y--) if (ink[y * w + x] >= 128) { for (k = h - 1; k > y; k--) ink[k * w + x] = 255; break; }
    }
    return ink;
  }

  function blank(img) { return new Uint8Array(img.width * img.height); }

  

  function paramsFrom(p) {
    p = p || {};
    return {
      lines: clamp(p.lines == null ? 0.5 : p.lines, 0, 1),       // fewer .. more lines
      thickness: clamp(p.thickness == null ? 0.35 : p.thickness, 0, 1), // thin .. thick
      detail: clamp(p.detail == null ? 0.5 : p.detail, 0, 1)     // simple .. detailed
    };
  }

  function Session(img) {
    this.img = img;
    this.w = img.width; this.h = img.height;
    this.scale = clamp(Math.max(img.width, img.height) / MAX_SIDE, 0.35, 1);
    this.gray = grayNormalize(img);
    this.cache = {};
    this.aborted = false;
  }

  Session.prototype.stages = function (params, state) {
    var self = this, w = this.w, h = this.h, P = paramsFrom(params), sc = this.scale, c = this.cache;
    var sigma = lerp(2.4, 0.8, P.detail) * Math.max(0.6, sc);
    var kBlur = "b" + sigma.toFixed(3);
    var kEdge = kBlur + "|l" + P.lines.toFixed(3) + "|d" + P.detail.toFixed(3);
    var kThin = kEdge + "|m";
    var R = Math.round(lerp(1, 4, P.thickness) * Math.max(0.75, sc) + 0.0001);
    R = Math.max(1, R);
    return [
      ["blur", function () {
        if (!c.blur || c.blur.key !== kBlur) { c.blur = { key: kBlur, g: blur(self.gray, w, h, sigma) }; c.sob = null; c.edge = null; c.thin = null; }
      }],
      ["edges", function () {
        if (!c.sob || c.sob.key !== kBlur) {
          var s = sobel(c.blur.g, w, h);
          var nms = nonMaxSuppress(s.mag, s.dir, w, h);
          var mean = localMean(s.mag, w, h, Math.max(8, Math.round(24 * sc)));
          var pc = percentile(s.mag, 1);
          c.sob = { key: kBlur, mag: s.mag, nms: nms, mean: mean, max: pc.max };
          c.edge = null; c.thin = null;
        }
      }],
      ["lines", function () {
        if (!c.edge || c.edge.key !== kEdge) {
          var s = c.sob;
          if (s.max <= 0) { c.edge = { key: kEdge, mask: new Uint8Array(w * h) }; c.thin = null; return; }
          var pc = percentile(s.nms, lerp(0.55, 0.15, P.lines));
          var T = Math.max(Math.min(pc.value, lerp(0.45, 0.25, P.lines) * s.max), lerp(0.2, 0.08, P.lines) * s.max);
          var kLocal = lerp(2.2, 1.2, P.detail);
          var mask = hysteresis(s.nms, s.mean, w, h, T, kLocal, 0.45);
          c.edge = { key: kEdge, mask: mask }; c.thin = null;
        }
      }],
      ["tidy", function () {
        if (!c.thin || c.thin.key !== kThin) {
          var m = erode1(dilate1(c.edge.mask, w, h), w, h); // close pinhole gaps
          for (var i = 0; i < m.length; i++) if (c.edge.mask[i]) m[i] = 1;
          m = dilate1(m, w, h); // bridge 1-2 px breaks so shapes close
          m = erode1(m, w, h);
          var minArea = Math.round(lerp(110, 22, P.detail) * Math.max(0.5, sc));
          c.thin = { key: kThin, mask: despeckle(m, w, h, minArea) };
        }
      }],
      ["thicken", function () { state.ink = extendToBorder(thicken(c.thin.mask, w, h, R), w, h, 8); }]
    ];
  };

  Session.prototype.render = function (params) {
    var state = {}, st = this.stages(params, state);
    for (var i = 0; i < st.length; i++) st[i][1]();
    return state.ink;
  };

  Session.prototype.renderAsync = function (params, yieldFn) {
    var state = {}, st = this.stages(params, state), i = 0, self = this;
    return new Promise(function (resolve, reject) {
      function step() {
        try {
          if (i >= st.length) return resolve(state.ink);
          st[i++][1]();
          Promise.resolve(yieldFn ? yieldFn() : null).then(step, reject);
        } catch (e) { reject(e); }
      }
      step();
    });
  };

  function convert(img, params) {
    var d = downscale(img.data, img.width, img.height, MAX_SIDE);
    var s = new Session(d);
    return { ink: s.render(params), width: d.width, height: d.height };
  }

  function simpler(params) {
    var P = paramsFrom(params);
    return { lines: clamp(P.lines - 0.15, 0, 1), detail: clamp(P.detail - 0.25, 0, 1), thickness: clamp(P.thickness + 0.05, 0, 1) };
  }

  var api = {
    MAX_SIDE: MAX_SIDE, downscale: downscale, exifOrientation: exifOrientation, applyOrientation: applyOrientation,
    Session: Session, convert: convert, simpler: simpler, paramsFrom: paramsFrom,
    _despeckle: despeckle, _thicken: thicken
  };
  root.KidLineArt = api;
})(typeof globalThis !== "undefined" ? globalThis : self);
