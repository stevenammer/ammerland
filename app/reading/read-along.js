(function (global) {
  "use strict";

  var SpeechRecognition = global.SpeechRecognition || global.webkitSpeechRecognition;
  var STUCK_MS = 2200;        // How long with no progress before help is offered automatically.
  var STUCK_CHECK_MS = 350;
  var LONG_WORD_LENGTH = 7;   // Heuristic for "long or unusual" -- worth preloading its audio.
  var PRELOAD_COUNT = 6;
  var MIC_NOTICE_KEY = "kidReadAlongMicNoticeSeen";
  var MIC_DISABLED_KEY = "kidReadAlongMicDisabled";
  var SESSIONS_KEY = "kidReadAlongSessions";
  var MAX_STORED_SESSIONS = 50;


  function isLongOrUnusual(word) {
    return typeof word === "string" && word.replace(/[^a-z]/gi, "").length >= LONG_WORD_LENGTH;
  }

  function pickPreloadWords(rawWords, fromIndex, count, isCached) {
    var picks = [];
    for (var i = Math.max(0, fromIndex); i < rawWords.length && picks.length < count; i++) {
      var word = rawWords[i];
      if (word && isLongOrUnusual(word) && !(isCached && isCached(word))) picks.push({ index: i, word: word });
    }
    return picks;
  }

  function shouldAutoHelp(now, lastProgressAt, stuckMs, alreadyAutoHelped) {
    return !alreadyAutoHelped && (now - lastProgressAt) >= stuckMs;
  }

  function computeDebrief(stats) {
    var wordsCovered = Math.max(0, Math.floor(stats.wordsCovered || 0));
    var independentCount = Math.max(0, Math.floor(stats.independentCount || 0));
    var helpedCount = Math.max(0, Math.floor(stats.helpedCount || 0));
    var elapsedMs = Math.max(0, Number(stats.elapsedMs) || 0);
    var exampleWord = stats.exampleWord || null;
    var micUsed = !!stats.micUsed;

    var lines = [];
    var headline = wordsCovered > 0 ? "Great reading!" : "Nice start!";

    if (wordsCovered > 0) lines.push("You read " + wordsCovered + " word" + (wordsCovered === 1 ? "" : "s") + " today!");
    else lines.push("You opened the book today. Every page you turn counts.");

    if (micUsed && exampleWord) lines.push("You figured out “" + exampleWord + "” all by yourself.");

    if (helpedCount > 0) lines.push("You practiced " + helpedCount + " tricky word" + (helpedCount === 1 ? "" : "s") + ". Tap any word below to hear it again.");
    else if (micUsed) lines.push("You did not need help on a single word. Wow!");

    var minutes = elapsedMs / 60000;
    var pace = null;
    if (micUsed && minutes >= 0.15 && wordsCovered > 0) {
      pace = Math.round(wordsCovered / minutes);
      if (pace > 0 && pace < 400) lines.push("You read about " + pace + " words a minute.");
      else pace = null;
    }

    return { headline: headline, lines: lines, pace: pace, wordsCovered: wordsCovered, independentCount: independentCount, helpedCount: helpedCount };
  }

  function buildSessionRecord(book, debrief, helpedWords, now) {
    return {
      bookKey: book.key,
      title: book.title,
      at: new Date(now).toISOString(),
      wordsCovered: debrief.wordsCovered,
      independentCount: debrief.independentCount,
      helpedCount: debrief.helpedCount,
      pace: debrief.pace,
      helpedWords: helpedWords.slice(0, 20)
    };
  }

  function loadSessions(storage) {
    try {
      var raw = storage.getItem(SESSIONS_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) { return []; }
  }

  function saveSession(storage, record) {
    try {
      var sessions = loadSessions(storage);
      sessions.push(record);
      if (sessions.length > MAX_STORED_SESSIONS) sessions = sessions.slice(sessions.length - MAX_STORED_SESSIONS);
      storage.setItem(SESSIONS_KEY, JSON.stringify(sessions));
      return true;
    } catch (e) { return false; }
  }

  var ReadAlong = {
    isLongOrUnusual: isLongOrUnusual,
    pickPreloadWords: pickPreloadWords,
    shouldAutoHelp: shouldAutoHelp,
    computeDebrief: computeDebrief,
    buildSessionRecord: buildSessionRecord,
    loadSessions: loadSessions,
    saveSession: saveSession,
    SESSIONS_KEY: SESSIONS_KEY,
    STUCK_MS: STUCK_MS
  };
  global.KidReadAlong = ReadAlong;


  if (typeof document === "undefined") return;

  function $(id) { return document.getElementById(id); }

  function boot() {
    var launchButton = $("readAlongLaunch");
    if (!launchButton) return; // This page did not add the hook; nothing to do.
    var Library = global.KidLibrary, Logic = global.KidReaderLogic;
    if (!Library || !Logic) return;

    var overlay = null, els = {};
    var book = null, rawWords = [], normalizedWords = [], sectionIndex = [];
    var position = 0, startPosition = 0, displayedSection = 0;
    var independent = {}, helped = {}, autoHelped = {}, helpedOrder = [];
    var lastProgressAt = 0, sessionStartedAt = 0, micUsedThisSession = false;
    var recognition = null, wantsListening = false, listening = false, restartTimer = null, restartTimes = [], stuckInterval = null;
    var audioCache = {}; // normalized word -> object URL
    var preloadedOrInFlight = {};
    var currentAudio = null;

    function storage() { try { return global.localStorage; } catch (e) { return null; } }

    function buildOverlay() {
      overlay = document.createElement("div");
      overlay.className = "ra-overlay"; overlay.id = "raOverlay"; overlay.hidden = true;
      overlay.innerHTML =
        '<div class="ra-panel" role="dialog" aria-label="Read aloud with me">' +
          '<div class="ra-header"><h2 id="raTitle">Read aloud with me</h2><button class="ra-close" id="raClose" type="button" aria-label="Close read aloud">×</button></div>' +
          '<div class="ra-notice" id="raNotice" hidden>' +
            '<p>When voice listening is on, this device may send what it hears to Google to turn it into text. Only one page at a time is ever listened to.</p>' +
            '<button type="button" id="raNoticeOk">Okay, got it</button>' +
          '</div>' +
          '<div class="ra-mic-toggle"><span>For grown-ups: voice listening</span><button type="button" id="raMicToggle"></button></div>' +
          '<p class="ra-status" id="raStatus" aria-live="polite"></p>' +
          '<div id="raReadingView">' +
            '<article class="ra-text" id="raText" aria-label="Book text"></article>' +
            '<div class="ra-controls">' +
              '<button class="ra-btn ra-mic" id="raMicButton" type="button">Start listening</button>' +
              '<button class="ra-btn ra-secondary" id="raHelpButton" type="button">Help with this word</button>' +
              '<button class="ra-btn ra-secondary" id="raPrevPage" type="button">← Page</button>' +
              '<button class="ra-btn ra-secondary" id="raNextPage" type="button">Page →</button>' +
              '<button class="ra-btn ra-wide" id="raFinishButton" type="button">I’m done for now</button>' +
            '</div>' +
          '</div>' +
          '<div class="ra-debrief" id="raDebrief">' +
            '<h3 id="raDebriefHeadline"></h3>' +
            '<div class="ra-debrief-card" id="raDebriefCard"></div>' +
            '<div id="raPracticeWrap" hidden><p class="ra-practice-title">Words to practice</p><div class="ra-practice-list" id="raPracticeList"></div></div>' +
            '<div class="ra-controls"><button class="ra-btn ra-wide" id="raKeepReading" type="button">Back to the book</button></div>' +
          '</div>' +
        '</div>';
      document.body.appendChild(overlay);

      els.title = $("raTitle"); els.status = $("raStatus"); els.text = $("raText");
      els.micButton = $("raMicButton"); els.helpButton = $("raHelpButton");
      els.prevPage = $("raPrevPage"); els.nextPage = $("raNextPage"); els.finishButton = $("raFinishButton");
      els.readingView = $("raReadingView"); els.debrief = $("raDebrief");
      els.debriefHeadline = $("raDebriefHeadline"); els.debriefCard = $("raDebriefCard");
      els.practiceWrap = $("raPracticeWrap"); els.practiceList = $("raPracticeList");
      els.notice = $("raNotice"); els.micToggle = $("raMicToggle");

      $("raClose").onclick = closeSession;
      $("raNoticeOk").onclick = function () { els.notice.hidden = true; try { storage() && storage().setItem(MIC_NOTICE_KEY, "1"); } catch (e) {} };
      els.micToggle.onclick = toggleMicPreference;
      els.micButton.onclick = toggleListening;
      els.helpButton.onclick = function () { helpWord(position, "manual-button"); };
      els.prevPage.onclick = function () { changePage(-1); };
      els.nextPage.onclick = function () { changePage(1); };
      els.finishButton.onclick = finishSession;
      $("raKeepReading").onclick = function () { overlay.hidden = true; global.location.reload(); };
      els.text.addEventListener("click", function (event) {
        var el = event.target.closest && event.target.closest(".ra-word");
        if (!el) return;
        var index = Number(el.getAttribute("data-ra-index"));
        helpWord(index, "tap");
      });
    }

    function micDisabled() { var s = storage(); return !!(s && s.getItem(MIC_DISABLED_KEY) === "1"); }
    function refreshMicToggleLabel() {
      els.micToggle.textContent = micDisabled() ? "OFF – turn on" : "ON – turn off";
    }
    function toggleMicPreference() {
      var s = storage(); if (!s) return;
      var next = micDisabled() ? "0" : "1";
      try { s.setItem(MIC_DISABLED_KEY, next); } catch (e) {}
      refreshMicToggleLabel();
      applyMicAvailability();
      if (next === "1") stopListening(false);
    }
    function applyMicAvailability() {
      var available = !!SpeechRecognition && !micDisabled();
      els.micButton.hidden = !available;
      if (!available) {
        els.status.textContent = SpeechRecognition
          ? "Voice listening is off. Tap any word any time to hear it."
          : "Voice listening isn’t available on this device. Tap any word to hear it.";
      }
    }

    function buildWordIndex() {
      rawWords = []; normalizedWords = []; sectionIndex = [];
      book.sections.forEach(function (section, sIndex) {
        var start = rawWords.length;
        section.paragraphs.forEach(function (paragraph) {
          Logic.tokenizeText(paragraph).forEach(function (token) {
            if (token.isWord) { rawWords.push(token.text); normalizedWords.push(token.normalized); }
          });
        });
        sectionIndex.push({ section: sIndex, start: start, end: rawWords.length });
      });
    }

    function sectionForPosition(index) {
      for (var i = 0; i < sectionIndex.length; i++) if (index >= sectionIndex[i].start && index < sectionIndex[i].end) return i;
      return sectionIndex.length ? sectionIndex.length - 1 : 0;
    }

    function wordState(index) {
      if (index < position) return "ra-past";
      if (index === position) return "ra-current";
      return "";
    }

    function renderSection(sectionNumber) {
      displayedSection = Math.max(0, Math.min(sectionNumber, book.sections.length - 1));
      var section = book.sections[displayedSection], next = sectionIndex[displayedSection].start;
      els.text.innerHTML = "";
      section.paragraphs.forEach(function (paragraph) {
        var p = document.createElement("p");
        Logic.tokenizeText(paragraph).forEach(function (token) {
          var el;
          if (token.isWord) {
            el = document.createElement("button"); el.type = "button"; el.className = "ra-word";
            el.setAttribute("data-ra-index", String(next));
            el.setAttribute("aria-label", token.text + ". Tap to hear it read aloud.");
            next += 1;
          } else { el = document.createElement("span"); }
          el.textContent = token.text; p.appendChild(el);
        });
        els.text.appendChild(p);
      });
      refreshHighlighting();
    }

    function refreshHighlighting() {
      Array.prototype.forEach.call(els.text.querySelectorAll(".ra-word"), function (el) {
        el.classList.remove("ra-current", "ra-past", "ra-helped");
        var index = Number(el.getAttribute("data-ra-index"));
        var state = wordState(index);
        if (state) el.classList.add(state);
        if (helped[index]) el.classList.add("ra-helped");
      });
      els.status.textContent = statusLine();
    }

    function statusLine() {
      var total = rawWords.length;
      if (position >= total) return "You reached the end of this page’s words!";
      return listening ? "I’m listening. Read the highlighted word out loud." : "Word " + (position + 1) + " of " + total;
    }

    function setPosition(next) {
      next = Math.max(0, Math.min(Math.floor(next), rawWords.length));
      var oldSection = displayedSection;
      position = next;
      var newSection = sectionForPosition(Math.min(position, rawWords.length - 1));
      if (newSection !== oldSection) renderSection(newSection); else refreshHighlighting();
      var currentEl = els.text.querySelector('.ra-word[data-ra-index="' + position + '"]');
      if (currentEl) currentEl.scrollIntoView({ block: "center" });
      maybePreload();
      if (position >= rawWords.length) stopListening(true);
    }

    function changePage(direction) { goToSection(displayedSection + direction); }
    function goToSection(sectionNumber) {
      sectionNumber = Math.max(0, Math.min(sectionNumber, sectionIndex.length - 1));
      position = sectionIndex[sectionNumber].start;
      renderSection(sectionNumber);
      lastProgressAt = Date.now();
    }

    function maybePreload() {
      var picks = pickPreloadWords(rawWords, position, PRELOAD_COUNT, function (word) {
        var key = Logic.normalizeWord(word); return !!(audioCache[key] || preloadedOrInFlight[key]);
      });
      picks.forEach(function (pick) {
        var key = Logic.normalizeWord(pick.word);
        preloadedOrInFlight[key] = true;
        fetchWordAudio(pick.word).catch(function () {});
      });
    }


    function fetchWordAudio(rawWord) {
      var key = Logic.normalizeWord(rawWord);
      if (audioCache[key]) return Promise.resolve(audioCache[key]);
      return fetch("/.netlify/functions/say-word", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ word: key })
      }).then(function (response) {
        if (!response.ok) throw new Error("say-word unavailable");
        return response.blob();
      }).then(function (blob) {
        var url = URL.createObjectURL(blob);
        audioCache[key] = url;
        return url;
      });
    }

    function speakWithBrowser(word) {
      if (global.KidWordHelp && global.KidWordHelp.muted()) return;
      if (global.KidSpeech) { global.KidSpeech.fallback(word, { rate: 0.85 }); return; }
      if (!global.speechSynthesis || !global.SpeechSynthesisUtterance) return;
      try {
        global.speechSynthesis.cancel();
        var utterance = new global.SpeechSynthesisUtterance(word);
        utterance.rate = 0.85; utterance.lang = "en-US";
        global.speechSynthesis.speak(utterance);
      } catch (e) {}
    }

    function helpWord(index, reason) {
      if (index < 0 || index >= rawWords.length) return;
      var word = rawWords[index];
      helped[index] = true;
      delete independent[index];
      if (helpedOrder.indexOf(word) === -1) helpedOrder.push(word);
      autoHelped[index] = true;
      lastProgressAt = Date.now();
      refreshHighlighting();
      var el = els.text.querySelector('.ra-word[data-ra-index="' + index + '"]');
      if (el) { el.classList.add("ra-flash"); setTimeout(function () { el.classList.remove("ra-flash"); }, 600); }
      els.status.textContent = "Here’s the word: “" + word + "”. You can do it!";
      fetchWordAudio(word)
        .then(function (url) { playAudio(url); })
        .catch(function () { speakWithBrowser(word); });
    }

    function playAudio(url) {
      try {
        if (currentAudio) { currentAudio.pause(); }
        currentAudio = new global.Audio(url);
        currentAudio.play().catch(function () {});
      } catch (e) {}
    }


    function isRestartRunaway() {
      var now = Date.now();
      restartTimes = restartTimes.filter(function (t) { return now - t <= 5000; });
      restartTimes.push(now);
      return restartTimes.length > 20;
    }

    function setListeningUI(active) {
      listening = active;
      els.micButton.classList.toggle("ra-listening", active);
      els.micButton.textContent = active ? "■ Stop listening" : "Start listening";
      els.status.textContent = statusLine();
    }

    function stopListening(quiet) {
      wantsListening = false; clearTimeout(restartTimer); clearInterval(stuckInterval); stuckInterval = null;
      if (recognition) { try { recognition.stop(); } catch (e) {} }
      setListeningUI(false);
      if (!quiet) els.status.textContent = "Voice listening paused. Tap a word any time to hear it.";
    }

    function startListening() {
      if (!SpeechRecognition || micDisabled() || listening || position >= rawWords.length) return;
      micUsedThisSession = true;
      recognition = new SpeechRecognition();
      recognition.continuous = false; recognition.interimResults = false; recognition.lang = "en-US";
      recognition.onstart = function () {
        if (!wantsListening) { try { recognition.stop(); } catch (e) {} return; }
        setListeningUI(true); lastProgressAt = Date.now();
      };
      recognition.onresult = function (event) {
        var transcriptWords = [];
        for (var i = event.resultIndex; i < event.results.length; i++) {
          if (event.results[i].isFinal) transcriptWords = transcriptWords.concat(Logic.wordsFrom(event.results[i][0].transcript));
        }
        if (!transcriptWords.length) return;
        if (transcriptWords.indexOf("help") !== -1) { helpWord(position, "voice-help"); return; }
        var match = Logic.matchTranscript(normalizedWords, position, transcriptWords, { lookahead: 9, repeatWindow: 3 });
        if (match.nextIndex > position) {
          for (var w = position; w < match.nextIndex; w++) if (!helped[w]) independent[w] = true;
          lastProgressAt = Date.now();
          setPosition(match.nextIndex);
        }
      };
      recognition.onerror = function (event) {
        if (event.error === "aborted" || event.error === "no-speech" || event.error === "network") return;
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          wantsListening = false; var s = storage(); try { s && s.setItem(MIC_DISABLED_KEY, "1"); } catch (e) {}
          applyMicAvailability();
          els.status.textContent = "The microphone wasn’t available. Tap a word any time to hear it.";
        }
      };
      recognition.onend = function () {
        setListeningUI(false);
        if (!wantsListening) return;
        if (isRestartRunaway()) { wantsListening = false; els.status.textContent = "Voice listening isn’t staying on here. Tap a word to hear it."; return; }
        restartTimer = setTimeout(startListening, 250);
      };
      wantsListening = true;
      try { recognition.start(); } catch (e) { restartTimer = setTimeout(startListening, 350); }
      clearInterval(stuckInterval);
      stuckInterval = setInterval(checkStuck, STUCK_CHECK_MS);
    }

    function checkStuck() {
      if (!listening || position >= rawWords.length) return;
      if (shouldAutoHelp(Date.now(), lastProgressAt, STUCK_MS, autoHelped[position])) helpWord(position, "stuck-timeout");
    }

    function toggleListening() {
      if (listening || wantsListening) stopListening(false);
      else {
        var s = storage();
        if (!s || s.getItem(MIC_NOTICE_KEY) !== "1") els.notice.hidden = false;
        startListening();
      }
    }


    function openSession() {
      var key = new global.URLSearchParams(global.location.search).get("book") || "";
      if (!key) return;
      Library.getBook(key).then(function (storedBook) {
        if (!Library.validBookShape(storedBook)) { els.status.textContent = "This book could not be opened for read along."; return; }
        book = storedBook;
        buildWordIndex();
        if (!rawWords.length) { els.status.textContent = "No readable words were found in this book."; return; }
        position = Math.max(0, Math.min(book.progress.wordIndex, rawWords.length));
        startPosition = position;
        independent = {}; helped = {}; autoHelped = {}; helpedOrder = [];
        sessionStartedAt = Date.now(); lastProgressAt = sessionStartedAt; micUsedThisSession = false;
        els.title.textContent = book.displayTitle || (document.getElementById("bookTitle") || {}).textContent || book.title;
        els.readingView.hidden = false; els.debrief.classList.remove("ra-show");
        refreshMicToggleLabel(); applyMicAvailability();
        renderSection(sectionForPosition(position));
        overlay.hidden = false;
      }).catch(function () { els.status.textContent = "This device could not open its reading library."; });
    }

    function closeSession() {
      stopListening(true);
      if (book) Library.saveProgress(book.key, position).catch(function () {});
      overlay.hidden = true;
    }

    function finishSession() {
      stopListening(true);
      var exampleWord = null, bestLength = 0;
      Object.keys(independent).forEach(function (indexKey) {
        var word = rawWords[Number(indexKey)];
        if (word && word.length > bestLength) { bestLength = word.length; exampleWord = word.toLowerCase(); }
      });
      var debrief = computeDebrief({
        wordsCovered: position - startPosition,
        independentCount: Object.keys(independent).length,
        helpedCount: Object.keys(helped).length,
        elapsedMs: Date.now() - sessionStartedAt,
        exampleWord: exampleWord,
        micUsed: micUsedThisSession
      });
      renderDebrief(debrief);
      var s = storage();
      if (s && book) saveSession(s, buildSessionRecord(book, debrief, helpedOrder, Date.now()));
      if (book) Library.saveProgress(book.key, position).catch(function () {});
      els.readingView.hidden = true;
      els.debrief.classList.add("ra-show");
    }

    function renderDebrief(debrief) {
      els.debriefHeadline.textContent = debrief.headline;
      els.debriefCard.innerHTML = "";
      debrief.lines.forEach(function (line) {
        var p = document.createElement("p"); p.textContent = line; els.debriefCard.appendChild(p);
      });
      var practiceWords = helpedOrder.slice(0, 10);
      els.practiceWrap.hidden = practiceWords.length === 0;
      els.practiceList.innerHTML = "";
      practiceWords.forEach(function (word) {
        var btn = document.createElement("button"); btn.type = "button"; btn.className = "ra-practice-word"; btn.textContent = word;
        btn.onclick = function () { fetchWordAudio(word).then(playAudio).catch(function () { speakWithBrowser(word); }); };
        els.practiceList.appendChild(btn);
      });
    }

    launchButton.addEventListener("click", function () {
      if (!overlay) buildOverlay();
      openSession();
    });
  }

  if (global.document && global.document.readyState !== "loading") boot();
  else if (global.document) global.document.addEventListener("DOMContentLoaded", boot);
})(typeof window !== "undefined" ? window : globalThis);
