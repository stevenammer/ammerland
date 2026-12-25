
(function (root) {
  "use strict";

  var FORMATS = {
    jpeg: ["image/jpeg", ".jpg", ".jpeg"],
    png: ["image/png", ".png"],
    webp: ["image/webp", ".webp"],
    gif: ["image/gif", ".gif"],
    bmp: ["image/bmp", "image/x-ms-bmp", ".bmp"],
    avif: ["image/avif", ".avif"],
    heic: ["image/heic", "image/heic-sequence", ".heic"],
    heif: ["image/heif", "image/heif-sequence", ".heif"],
    tiff: ["image/tiff", ".tif", ".tiff"]
  };
  var ALLOWED = Object.keys(FORMATS);
  var MAX_FILE_BYTES = 40 * 1024 * 1024;
  var MAX_PIXELS = 20 * 1000 * 1000;
  var MIME_TO_FORMAT = {};
  var scriptLoads = {};
  var heifRuntime = null;
  ALLOWED.forEach(function (format) {
    FORMATS[format].forEach(function (value) {
      if (value.charAt(0) === ".") return;
      MIME_TO_FORMAT[value] = format;
    });
  });

  function sniff(bytes) {
    if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpeg";
    if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) return "png";
    if (bytes.length >= 12 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP") return "webp";
    if (bytes.length >= 6 && (ascii(bytes, 0, 6) === "GIF87a" || ascii(bytes, 0, 6) === "GIF89a")) return "gif";
    if (bytes.length >= 2 && ascii(bytes, 0, 2) === "BM") return "bmp";
    if (bytes.length >= 4 && (ascii(bytes, 0, 4) === "II*\u0000" || ascii(bytes, 0, 4) === "MM\u0000*")) return "tiff";
    if (bytes.length >= 12 && ascii(bytes, 4, 8) === "ftyp") {
      var brands = ascii(bytes, 8, Math.min(bytes.length, 32));
      if (/avif|avis/.test(brands)) return "avif";
      if (/heic|heix|hevc|hevx|heim|heis/.test(brands)) return "heic";
      if (/mif1|msf1/.test(brands)) return "heif";
    }
    return null;
  }
  function ascii(bytes, from, to) {
    var s = "";
    for (var i = from; i < to; i++) s += String.fromCharCode(bytes[i]);
    return s;
  }
  function extension(name) {
    var match = /\.([^.]+)$/.exec(String(name || "").toLowerCase());
    return match ? "." + match[1] : "";
  }
  function fileFormat(file, bytes) {
    var actual = sniff(bytes);
    var mime = String(file.type || "").toLowerCase().split(";")[0].trim();
    var hinted = MIME_TO_FORMAT[mime] || null;
    if (!hinted) {
      var ext = extension(file.name);
      ALLOWED.some(function (format) {
        if (FORMATS[format].indexOf(ext) !== -1) { hinted = format; return true; }
        return false;
      });
    }
    if (actual) return actual;
    if (bytes.length) return null;
    return hinted;
  }
  function readHeader(file) {
    return file.slice(0, 64).arrayBuffer().then(function (buffer) { return new Uint8Array(buffer); });
  }
  function loadScript(path, ready) {
    if (ready()) return Promise.resolve();
    if (scriptLoads[path]) return scriptLoads[path];
    scriptLoads[path] = new Promise(function (resolve, reject) {
      var script = document.createElement("script");
      script.src = path;
      script.async = true;
      script.onload = function () {
        if (ready()) resolve();
        else { delete scriptLoads[path]; reject(new Error("decoder unavailable")); }
      };
      script.onerror = function () { delete scriptLoads[path]; reject(new Error("decoder unavailable")); };
      document.head.appendChild(script);
    });
    return scriptLoads[path];
  }
  function checkDimensions(width, height) {
    if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1 || width * height > MAX_PIXELS) {
      var error = new Error("That picture is too large to open here. Choose a picture with fewer than 20 million pixels.");
      error.code = "PICTURE_DIMENSIONS";
      throw error;
    }
  }
  function canvasSource(width, height, rgba) {
    checkDimensions(width, height);
    if (!rgba || rgba.length !== width * height * 4) throw new Error("This browser couldn't prepare that picture. Try a JPG, PNG, or WebP photo.");
    var canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    var ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("This browser couldn't prepare that picture. Try a JPG, PNG, or WebP photo.");
    ctx.putImageData(new ImageData(new Uint8ClampedArray(rgba), width, height), 0, 0);
    return { source: canvas, width: width, height: height, close: function () {} };
  }
  function friendlyDecodeFailure(error, kind) {
    if (error && (error.code === "PICTURE_DIMENSIONS" || /multiple (?:images|pages)/i.test(error.message || ""))) return error;
    return new Error("This browser couldn't open that " + kind + " picture. Try a JPG, PNG, or WebP photo.");
  }
  function decodeHeif(file, format) {
    return loadScript("/shared/vendor/libheif-js-1.23.5/libheif-bundle.js", function () { return typeof window.libheif === "function"; })
      .then(function () {
        if (!heifRuntime) heifRuntime = window.libheif();
        return heifRuntime;
      }).then(function (libheif) { return file.arrayBuffer().then(function (buffer) { return { libheif: libheif, bytes: new Uint8Array(buffer) }; }); })
      .then(function (data) {
        var images;
        try { images = new data.libheif.HeifDecoder().decode(data.bytes); }
        catch (_) { throw new Error("This browser couldn't open that picture. Try a JPG, PNG, or WebP photo."); }
        if (!images || !images.length) throw new Error("This browser couldn't open that picture. Try a JPG, PNG, or WebP photo.");
        if (images.length !== 1) throw new Error("This HEIC picture has multiple images. Choose a single still picture to continue.");
        var image = images[0], width = image.get_width(), height = image.get_height();
        checkDimensions(width, height);
        var data = new Uint8ClampedArray(width * height * 4);
        return new Promise(function (resolve, reject) {
          try {
            image.display({ data: data, width: width, height: height }, function (displayed) {
              if (!displayed || !displayed.data) { reject(new Error("This browser couldn't open that picture. Try a JPG, PNG, or WebP photo.")); return; }
              try {
                var opened = canvasSource(width, height, displayed.data);
                opened.format = format;
                resolve(opened);
              } catch (error) { reject(error); }
            });
          } catch (_) { reject(new Error("This browser couldn't open that picture. Try a JPG, PNG, or WebP photo.")); }
        });
      }).catch(function (error) { throw friendlyDecodeFailure(error, "HEIC"); });
  }
  function decodeTiff(file) {
    return loadScript("/shared/vendor/pako-1.0.11/pako.min.js", function () { return !!window.pako; })
      .then(function () { return loadScript("/shared/vendor/utif-3.1.0/UTIF.js", function () { return !!window.UTIF; }); })
      .then(function () { return file.arrayBuffer(); })
      .then(function (buffer) {
        var ifds;
        try { ifds = window.UTIF.decode(buffer); }
        catch (_) { throw new Error("This browser couldn't open that picture. Try a JPG, PNG, or WebP photo."); }
        if (!ifds || !ifds.length) throw new Error("This browser couldn't open that picture. Try a JPG, PNG, or WebP photo.");
        if (ifds.length !== 1) throw new Error("This TIFF picture has multiple pages. Choose a single-page picture to continue.");
        var ifd = ifds[0], width = Number(ifd.width || (ifd.t256 && ifd.t256[0])), height = Number(ifd.height || (ifd.t257 && ifd.t257[0]));
        checkDimensions(width, height);
        try { window.UTIF.decodeImage(buffer, ifd); }
        catch (_) { throw new Error("This browser couldn't open that picture. Try a JPG, PNG, or WebP photo."); }
        var opened = canvasSource(width, height, window.UTIF.toRGBA8(ifd));
        opened.format = "tiff";
        return opened;
      }).catch(function (error) { throw friendlyDecodeFailure(error, "TIFF"); });
  }
  function decodeWithFallback(file, format, nativeError) {
    if (format === "heic" || format === "heif") return decodeHeif(file, format);
    if (format === "tiff") return decodeTiff(file);
    return Promise.reject(nativeError || new Error("This browser couldn't open that picture. Try a JPG, PNG, or WebP photo."));
  }
  function open(file) {
    if (!file || typeof file.slice !== "function") return Promise.reject(new Error("Choose a picture file."));
    if (Number(file.size) > MAX_FILE_BYTES) return Promise.reject(new Error("That picture is too large. Choose a smaller photo and try again."));
    return readHeader(file).then(function (head) {
      var format = fileFormat(file, head);
      if (!format) throw new Error("That picture type isn't supported. Try a JPG, PNG, WebP, GIF, BMP, AVIF, HEIC, or TIFF picture.");
      if (window.createImageBitmap) {
        return window.createImageBitmap(file, { imageOrientation: "from-image" }).then(function (bitmap) {
          try { checkDimensions(bitmap.width, bitmap.height); }
          catch (error) { bitmap.close(); throw error; }
          return { source: bitmap, width: bitmap.width, height: bitmap.height, format: format, close: function () { bitmap.close(); } };
        }).catch(function (nativeError) {
          if (nativeError && nativeError.code === "PICTURE_DIMENSIONS") throw nativeError;
          return viaImage(file, format).catch(function (imageError) { return decodeWithFallback(file, format, imageError || nativeError); });
        });
      }
      return viaImage(file, format).catch(function (nativeError) { return decodeWithFallback(file, format, nativeError); });
    });
  }
  function viaImage(file, format) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file), image = new Image(), settled = false;
      function finish(err) {
        if (settled) return;
        settled = true;
        URL.revokeObjectURL(url);
        if (err) reject(new Error("This browser couldn't open that picture. Try a JPG, PNG, or WebP photo, or update the tablet browser."));
        else {
          try { checkDimensions(image.naturalWidth, image.naturalHeight); }
          catch (error) { reject(error); return; }
          resolve({ source: image, width: image.naturalWidth, height: image.naturalHeight, format: format, close: function () {} });
        }
      }
      image.onload = function () { finish(image.naturalWidth > 0 && image.naturalHeight > 0 ? null : true); };
      image.onerror = function () { finish(true); };
      image.src = url;
    });
  }
  function normalize(file, options) {
    options = options || {};
    return open(file).then(function (opened) {
      try {
        var maxSide = Math.max(1, Number(options.maxSide) || 1600);
        var scale = Math.min(1, maxSide / Math.max(opened.width, opened.height));
        var canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(opened.width * scale));
        canvas.height = Math.max(1, Math.round(opened.height * scale));
        var ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("This browser couldn't prepare that picture. Try again or choose another one.");
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(opened.source, 0, 0, canvas.width, canvas.height);
        return new Promise(function (resolve, reject) {
          canvas.toBlob(function (blob) {
            opened.close();
            if (!blob || blob.type !== "image/jpeg") { reject(new Error("This browser couldn't prepare that picture. Try again or choose another one.")); return; }
            var reader = new FileReader();
            reader.onload = function () { resolve({ blob: blob, base64: String(reader.result).split(",")[1] || "", width: canvas.width, height: canvas.height, format: opened.format }); };
            reader.onerror = function () { reject(new Error("This browser couldn't prepare that picture. Try again or choose another one.")); };
            reader.readAsDataURL(blob);
          }, "image/jpeg", 0.84);
        });
      } catch (error) {
        opened.close();
        throw error;
      }
    });
  }

  root.KidImageInput = { open: open, normalize: normalize, sniff: sniff };
})(window);
