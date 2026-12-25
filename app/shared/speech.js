
(function (global) {
  "use strict";

  var MAX_TEXT_CHARS = 280;
  var allowedPurposes = { reading: true, study: true, spelling: true, nova: true };
  var urls = Object.create(null);
  var active = null;
  var requestNumber = 0;

  function clean(text) { return String(text || "").replace(/\s+/g, " ").trim(); }
  function safeRate(rate) {
    rate = Number(rate);
    return Number.isFinite(rate) ? Math.max(0.65, Math.min(1.25, rate)) : 0.9;
  }
  function keyFor(text, purpose) { return purpose + "\u0000" + text; }

  function chunks(text) {
    if (text.length <= MAX_TEXT_CHARS) return [text];
    var remaining = text, parts = [];
    while (remaining.length) {
      if (remaining.length <= MAX_TEXT_CHARS) { parts.push(remaining); break; }
      var boundary = Math.max(remaining.lastIndexOf(". ", MAX_TEXT_CHARS), remaining.lastIndexOf("? ", MAX_TEXT_CHARS), remaining.lastIndexOf("! ", MAX_TEXT_CHARS));
      if (boundary < 1) boundary = remaining.lastIndexOf(" ", MAX_TEXT_CHARS);
      if (boundary < 1) return [];
      parts.push(remaining.slice(0, boundary + 1).trim());
      remaining = remaining.slice(boundary + 1).trim();
    }
    return parts;
  }

  function finishActive() {
    var current = active;
    active = null;
    if (current && current.done) current.done();
  }

  function clearPlayback() {
    if (active && active.audio) {
      try { active.audio.pause(); active.audio.currentTime = 0; } catch (e) {}
    }
    active = null;
    try { if (global.speechSynthesis) global.speechSynthesis.cancel(); } catch (e) {}
  }

  function stop() {
    requestNumber += 1;
    clearPlayback();
  }

  function fallback(text, options, continuingRequest) {
    options = options || {};
    if (continuingRequest) clearPlayback();
    else stop();
    if (!global.speechSynthesis || !global.SpeechSynthesisUtterance) {
      if (options.onerror) options.onerror(new Error("No speech is available."));
      return false;
    }
    try {
      var utterance = new global.SpeechSynthesisUtterance(text);
      utterance.lang = "en-US";
      utterance.rate = safeRate(options.rate);
      var local = { done: options.onend };
      active = local;
      utterance.onend = function () { if (active === local) finishActive(); };
      utterance.onerror = function () {
        if (active === local) active = null;
        if (options.onerror) options.onerror(new Error("Device speech could not play."));
      };
      global.speechSynthesis.speak(utterance);
      return true;
    } catch (error) {
      if (active) active = null;
      if (options.onerror) options.onerror(error);
      return false;
    }
  }

  function fetchAudio(text, purpose) {
    var key = keyFor(text, purpose);
    if (urls[key]) return Promise.resolve(urls[key]);
    return global.fetch("/.netlify/functions/say-word", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: text, purpose: purpose })
    }).then(function (response) {
      if (!response.ok) throw new Error("read-aloud unavailable");
      return response.blob();
    }).then(function (blob) {
      var url = global.URL.createObjectURL(blob);
      urls[key] = url;
      return url;
    });
  }

  function playRemote(url, text, options) {
    if (!global.Audio) return fallback(text, options, true);
    clearPlayback();
    var audio;
    try { audio = new global.Audio(url); } catch (error) { return fallback(text, options, true); }
    audio.playbackRate = safeRate(options.rate);
    var current = { audio: audio, done: options.onend };
    active = current;
    audio.onended = function () { if (active === current) finishActive(); };
    audio.onerror = function () {
      if (active !== current) return;
      active = null;
      fallback(text, options, true);
    };
    try {
      var playing = audio.play();
      if (playing && playing.catch) playing.catch(function () {
        if (active !== current) return;
        active = null;
        fallback(text, options, true);
      });
      return true;
    } catch (error) {
      if (active === current) active = null;
      return fallback(text, options, true);
    }
  }

  function playPart(parts, index, purpose, options, request) {
    if (request !== requestNumber) return Promise.resolve(false);
    var partOptions = {};
    Object.keys(options).forEach(function (key) { partOptions[key] = options[key]; });
    partOptions.onend = function () {
      if (request !== requestNumber) return;
      if (index + 1 < parts.length) playPart(parts, index + 1, purpose, options, request);
      else if (options.onend) options.onend();
    };
    return fetchAudio(parts[index], purpose).then(function (url) {
      if (request !== requestNumber) return false;
      return playRemote(url, parts[index], partOptions);
    }).catch(function () {
      if (request !== requestNumber) return false;
      return fallback(parts[index], partOptions, true);
    });
  }

  function speak(rawText, options) {
    options = options || {};
    var text = clean(rawText);
    var purpose = allowedPurposes[options.purpose] ? options.purpose : "";
    var parts = chunks(text);
    if (!purpose || !text || !parts.length || /[\u0000-\u001f\u007f]/.test(text)) {
      if (options.onerror) options.onerror(new Error("This read-aloud phrase is not allowed."));
      return Promise.resolve(false);
    }
    stop();
    var request = ++requestNumber;
    return playPart(parts, 0, purpose, options, request);
  }

  global.KidSpeech = { speak: speak, stop: stop, fallback: fallback, maxChars: MAX_TEXT_CHARS };
})(window);
