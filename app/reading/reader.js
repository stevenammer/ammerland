(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };
  var Logic = window.KidReaderLogic, Library = window.KidLibrary;
  var SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  var book = null, allWords = [], sectionIndex = [], position = 0, displayedSection = 0;
  var recognition = null, wantsListening = false, listening = false, restartTimer = null, restartTimes = [];
  var paceTimer = null, progressTimer = null, lookupController = null, swipeStart = null, suppressWordClick = false;
  var definitionCache = new Map();

  function showError(message) {
    $("readerApp").hidden = true; $("manualControls").hidden = true; $("readerError").hidden = false;
    var paragraph = $("readerError").querySelector("p"); if (message) paragraph.textContent = message;
  }
  function restartBook() {
    setPaceRunning(false); stopVoice(false); closeDictionary();
    setPosition(0, true); $("restartBook").hidden = true;
    $("readerStatus").textContent = "Starting again. Your finished-book points and quiz stay earned.";
  }

  function buildWordIndex() {
    allWords = []; sectionIndex = [];
    book.sections.forEach(function (section, index) {
      var start = allWords.length;
      section.paragraphs.forEach(function (paragraph) { allWords = allWords.concat(Logic.wordsFrom(paragraph)); });
      sectionIndex.push({ section: index, start: start, end: allWords.length });
    });
  }

  function sectionForPosition(wordIndex) {
    if (!sectionIndex.length) return 0;
    if (wordIndex >= allWords.length) return sectionIndex.length - 1;
    for (var index = 0; index < sectionIndex.length; index++) {
      if (wordIndex >= sectionIndex[index].start && wordIndex < sectionIndex[index].end) return index;
    }
    for (var after = 0; after < sectionIndex.length; after++) if (sectionIndex[after].end > wordIndex) return after;
    return sectionIndex.length - 1;
  }

  function stateFor(index) {
    if (position >= allWords.length || index < position) return "past";
    if (index === position) return "current";
    return "future";
  }

  function renderSection(sectionNumber) {
    displayedSection = Math.max(0, Math.min(sectionNumber, book.sections.length - 1));
    var section = book.sections[displayedSection], meta = sectionIndex[displayedSection], article = $("readerText"), nextWordIndex = meta.start;
    $("textQualityWarning").hidden = !window.KidExtract.textQuality(section.paragraphs.join(" ")).needsReview;
    article.innerHTML = "";
    if (!section.paragraphs.length) {
      var empty = document.createElement("p"); empty.textContent = "No readable words were found on this page."; empty.className = "empty-page"; article.appendChild(empty);
    }
    section.paragraphs.forEach(function (paragraph) {
      var p = document.createElement("p"), lastWordIndex = nextWordIndex;
      Logic.tokenizeText(paragraph).forEach(function (token) {
        var element;
        if (token.isWord) {
          element = document.createElement("button"); element.type = "button"; element.className = "word segment";
          element.setAttribute("data-word-index", String(nextWordIndex)); element.setAttribute("aria-label", token.text + ". Tap for its meaning and to move here.");
          lastWordIndex = nextWordIndex; nextWordIndex += 1;
          element.addEventListener("click", function () {
            if (suppressWordClick) { suppressWordClick = false; return; }
            setPosition(Number(element.getAttribute("data-word-index")), true);
            lookupWord(element, token.text);
          });
        } else {
          element = document.createElement("span"); element.className = "segment";
        }
        element.setAttribute("data-reveal-index", String(lastWordIndex)); element.textContent = token.text; p.appendChild(element);
      });
      article.appendChild(p);
    });
    updateDisplay(false);
  }

  function updateDisplay(scroll) {
    var finished = position >= allWords.length;
    Array.prototype.forEach.call($("readerText").querySelectorAll(".segment"), function (element) {
      element.classList.remove("past", "current", "future");
      var index = Number(element.getAttribute(element.hasAttribute("data-word-index") ? "data-word-index" : "data-reveal-index"));
      var state = stateFor(index); element.classList.add(state);
      if (element.hasAttribute("data-word-index")) element.tabIndex = state === "current" || finished && index === allWords.length - 1 ? 0 : -1;
    });
    $("doneCard").classList.toggle("show", finished);
    $("restartBook").hidden = position <= 0;
    $("backWord").disabled = position <= 0;
    $("nextWord").disabled = finished;
    $("progressText").textContent = finished ? allWords.length + " words · finished!" : "Word " + (position + 1) + " of " + allWords.length;
    $("sectionLabel").textContent = book.sections[displayedSection].label + " of " + book.sections.length;
    $("previousSection").disabled = displayedSection <= 0;
    $("nextSection").disabled = displayedSection >= book.sections.length - 1;
    if (scroll) {
      var current = $("readerText").querySelector(".word.current");
      if (current) current.scrollIntoView({ behavior: window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
    }
  }

  function queueProgressSave() {
    clearTimeout(progressTimer);
    progressTimer = setTimeout(function () { Library.saveProgress(book.key, position).catch(function () {}); }, 300);
  }

  function setPosition(next, scroll) {
    next = Math.max(0, Math.min(Math.floor(Number(next) || 0), allWords.length));
    var oldSection = displayedSection;
    position = next;
    var newSection = sectionForPosition(position);
    if (newSection !== oldSection) renderSection(newSection); else updateDisplay(scroll);
    if (newSection !== oldSection && scroll) updateDisplay(true);
    queueProgressSave();
  }

  function lineStartIndices() {
    var starts = [], lastTop = null;
    Array.prototype.forEach.call($("readerText").querySelectorAll(".word"), function (element) {
      var top = element.offsetTop;
      if (lastTop === null || top > lastTop + 2) { starts.push(Number(element.getAttribute("data-word-index"))); lastTop = top; }
    });
    return starts;
  }
  function moveLine(direction) {
    closeDictionary();
    var starts = lineStartIndices(), next;
    if (direction > 0) {
      next = starts.filter(function (index) { return index > position; })[0];
      if (next == null) next = sectionIndex[displayedSection].end;
    } else {
      var currentLineStart = null;
      for (var i = starts.length - 1; i >= 0; i--) { if (starts[i] <= position) { currentLineStart = starts[i]; break; } }
      if (currentLineStart != null && currentLineStart < position) next = currentLineStart;
      else {
        var atIndex = starts.indexOf(currentLineStart);
        next = atIndex > 0 ? starts[atIndex - 1] : Math.max(0, sectionIndex[displayedSection].start - 1);
      }
    }
    setPosition(next, true);
    $("readerStatus").textContent = position >= allWords.length ? "You made it to the end!" : "You are in charge. Keep going when you’re ready.";
  }

  function goToSection(sectionNumber) {
    sectionNumber = Math.max(0, Math.min(sectionNumber, sectionIndex.length - 1));
    position = sectionIndex[sectionNumber].start;
    renderSection(sectionNumber); updateDisplay(true); queueProgressSave(); closeDictionary();
  }

  function setPaceRunning(running) {
    var wasRunning = !!paceTimer;
    clearInterval(paceTimer); paceTimer = null;
    $("paceButton").textContent = running ? "Ⅱ Pause" : "▶ Play";
    if (!running) { if (wasRunning && !listening && !wantsListening) $("readerStatus").textContent = "My pace is paused. Tap Play to go on, or tap a word."; return; }
    stopVoice(false);
    $("readerStatus").textContent = "Moving one word at a time. Tap Pause whenever you want.";
    paceTimer = setInterval(function () {
      if (position >= allWords.length) { setPaceRunning(false); return; }
      if (window.KidPace && window.KidPace.lines) { if (window.KidPace.due()) moveLine(1); } else setPosition(position + 1, true);
    }, window.KidPace ? window.KidPace.ms : 1200);
  }

  function setListeningUI(active) {
    listening = active;
    $("voiceButton").classList.toggle("listening", active);
    $("voiceButton").textContent = active ? "■ Stop listening" : "Listen to me read";
  }

  function stopVoice(announce) {
    wantsListening = false; clearTimeout(restartTimer);
    if (recognition) { try { recognition.stop(); } catch (_) {} }
    setListeningUI(false);
    if (announce) $("readerStatus").textContent = "Voice following is paused. Tap words or use the buttons below.";
  }

  function isRestartRunaway() {
    var now = Date.now();
    restartTimes = restartTimes.filter(function (t) { return now - t <= 5000; });
    restartTimes.push(now);
    return restartTimes.length > 20;
  }
  function startRecognition() {
    if (!SpeechRecognition || !$("voiceMode").checked || listening) return;
    recognition = new SpeechRecognition();
    recognition.continuous = false; recognition.interimResults = false; recognition.lang = "en-US";
    recognition.onstart = function () {
      if (!wantsListening) { try { recognition.stop(); } catch (_) {} return; }
      setListeningUI(true); $("readerStatus").textContent = "I’m listening. Read the highlighted word out loud.";
    };
    recognition.onresult = function (event) {
      var transcript = "";
      for (var index = event.resultIndex; index < event.results.length; index++) {
        if (event.results[index].isFinal) transcript += " " + event.results[index][0].transcript;
      }
      if (!transcript.trim()) return;
      var match = Logic.matchTranscript(allWords, position, transcript, { lookahead: 9, repeatWindow: 3 });
      if (match.nextIndex > position) {
        setPosition(match.nextIndex, true);
        $("readerStatus").textContent = position >= allWords.length ? "I heard it. You reached the end!" : "I’m with you. Keep reading!";
      } else {
        $("readerStatus").textContent = "I’m still listening. You can tap the next word if I missed it.";
      }
    };
    recognition.onerror = function (event) {
      if (event.error === "aborted") return;
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        wantsListening = false; $("voiceMode").checked = false; $("voiceButton").disabled = true;
        $("readerStatus").textContent = "The microphone wasn’t available. Tap words, swipe, or use Play instead.";
      } else if (event.error !== "no-speech" && event.error !== "network") {
        $("readerStatus").textContent = "I lost the sound for a moment. The word buttons still work.";
      }
    };
    recognition.onend = function () {
      setListeningUI(false);
      if (!wantsListening) return;
      if (isRestartRunaway()) {
        wantsListening = false; $("voiceMode").checked = false; $("voiceButton").disabled = true;
        $("readerStatus").textContent = "Voice following isn’t staying on for this device. Tap words, swipe, or use Play instead.";
        return;
      }
      restartTimer = setTimeout(startRecognition, 250);
    };
    wantsListening = true;
    try { recognition.start(); }
    catch (_) { restartTimer = setTimeout(startRecognition, 350); }
  }

  function toggleVoice() {
    if (listening || wantsListening) stopVoice(true);
    else { setPaceRunning(false); startRecognition(); }
  }

  function positionDictionary(anchor) {
    var popover = $("dictionary"), rect = anchor.getBoundingClientRect(), width = Math.min(330, window.innerWidth - 24);
    var left = Math.max(12, Math.min(rect.left + rect.width / 2 - width / 2, window.innerWidth - width - 12));
    var top = rect.bottom + 10;
    if (top + Math.min(260, popover.offsetHeight || 200) > window.innerHeight - 10) top = Math.max(10, rect.top - Math.min(260, popover.offsetHeight || 200) - 10);
    popover.style.left = left + "px"; popover.style.top = top + "px";
  }

  function requestJson(url, outerSignal, maxMs) {
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, maxMs);
    if (outerSignal) {
      if (outerSignal.aborted) controller.abort();
      else outerSignal.addEventListener("abort", function () { controller.abort(); });
    }
    return fetch(url, { signal: controller.signal }).then(function (response) {
      clearTimeout(timer);
      if (response.status === 404) return null;
      if (!response.ok) throw new Error("lookup failed");
      return response.json();
    }, function (error) { clearTimeout(timer); throw error; });
  }

  function fetchDefinitions(word, signal) {
    return Promise.resolve({ definitions: [], failed: true });
    var primaryUrl = "https://api.dictionaryapi.dev/api/v2/entries/en/" + encodeURIComponent(word);
    var backupUrl = "https://api.datamuse.com/words?sp=" + encodeURIComponent(word) + "&md=d&max=1";
    return requestJson(primaryUrl, signal, 3500)
      .then(function (data) { return Logic.primaryDefinitionNodes(data); })
      .catch(function () { return null; })
      .then(function (primaryDefinitions) {
        if (primaryDefinitions && primaryDefinitions.length) return { definitions: primaryDefinitions, failed: false };
        return requestJson(backupUrl, signal, 3500)
          .then(function (data) { return { definitions: Logic.backupDefinitionNodes(data), failed: false }; })
          .catch(function () { return { definitions: [], failed: primaryDefinitions === null }; });
      });
  }

  function showDefinitions(word, definitions) {
    var body = $("dictionaryBody"); body.innerHTML = "";
    if (!definitions.length) {
      var gentle = document.createElement("p"); gentle.textContent = "I couldn’t find this one. It might be a name or a special story word. Ask a grown-up and keep going!"; body.appendChild(gentle); return;
    }
    definitions.forEach(function (definition) {
      var p = document.createElement("p");
      if (definition.part) { var part = document.createElement("small"); part.textContent = definition.part + ": "; p.appendChild(part); }
      p.appendChild(document.createTextNode(definition.text)); body.appendChild(p);
    });
  }

  function showDictionaryProblem() {
    if (window.KidWordHelp) { window.KidWordHelp.show($("dictionaryWord").textContent, $("dictionaryBody")); return; }
    var body = $("dictionaryBody"); body.innerHTML = "";
    var gentle = document.createElement("p");
    gentle.textContent = "The dictionary is taking a little break. Ask a grown-up about this word and keep going!";
    body.appendChild(gentle);
  }

  function lookupWord(anchor, rawWord) {
    var word = Logic.normalizeWord(rawWord); if (!word) return;
    if (lookupController) lookupController.abort();
    $("dictionaryWord").textContent = rawWord; $("dictionaryBody").textContent = "Looking for a friendly definition…";
    $("dictionary").hidden = false; positionDictionary(anchor);
    if (definitionCache.has(word)) { showDefinitions(word, definitionCache.get(word)); positionDictionary(anchor); return; }
    var controller = new AbortController(), timedOut = false;
    lookupController = controller;
    var timeout = setTimeout(function () { timedOut = true; controller.abort(); }, 9000);
    fetchDefinitions(word, controller.signal)
      .then(function (result) {
        clearTimeout(timeout); if (lookupController !== controller) return;
        if (result.failed) { showDictionaryProblem(); positionDictionary(anchor); return; }
        definitionCache.set(word, result.definitions); showDefinitions(word, result.definitions); positionDictionary(anchor);
      })
      .catch(function (error) {
        clearTimeout(timeout); if (error.name === "AbortError" && !timedOut) return;
        if (lookupController !== controller) return;
        showDictionaryProblem(); positionDictionary(anchor);
      });
  }

  function closeDictionary() {
    if (lookupController) { lookupController.abort(); lookupController = null; }
    $("dictionary").hidden = true;
  }

  function openBook() {
    var key = new URLSearchParams(location.search).get("book") || "";
    if (!key) { showError("Choose Read along from a saved book in the reading app."); return; }
    Library.getBook(key).then(function (storedBook) {
      if (!Library.validBookShape(storedBook)) { showError("That saved copy could not be opened. Ask a grown-up to save the book again."); return; }
      book = storedBook; buildWordIndex();
      if (!allWords.length) { showError("No readable words were found in this saved copy."); return; }
      var restart = new URLSearchParams(location.search).get("restart") === "1";
      position = restart ? 0 : Math.max(0, Math.min(book.progress.wordIndex, allWords.length));
      var displayTitle = book.displayTitle || book.title;
      $("bookTitle").textContent = displayTitle; document.title = displayTitle + " · Read along";
      $("readerApp").hidden = false; $("manualControls").hidden = false;
      var supported = !!SpeechRecognition;
      $("voiceMode").checked = supported; $("voiceMode").disabled = !supported; $("voiceButton").disabled = !supported;
      if (!supported) $("readerStatus").textContent = "Voice following isn’t available here. Tap words, swipe, or use Play.";
      renderSection(sectionForPosition(position));
      if (restart) { queueProgressSave(); $("readerStatus").textContent = "Starting again. Your finished-book points and quiz stay earned."; if (history.replaceState) history.replaceState(null, "", "reader.html?book=" + encodeURIComponent(key)); }
    }).catch(function () { showError("This browser could not open its private reading library. Try reopening the reading app."); });
  }

  $("backWord").onclick = function () { moveLine(-1); };
  $("nextWord").onclick = function () { moveLine(1); };
  $("paceButton").onclick = function () { setPaceRunning(!paceTimer); };
  $("voiceButton").onclick = toggleVoice;
  $("voiceMode").onchange = function () {
    $("voiceButton").disabled = !this.checked;
    if (!this.checked) stopVoice(true);
    else $("readerStatus").textContent = "Voice following is ready. Tap Listen to me read when you want.";
  };
  $("revealMode").onchange = function () {
    $("readerText").classList.toggle("reveal", this.checked);
    $("readerStatus").textContent = this.checked ? "Spotlight on. Only your current word is showing." : "All the words are showing.";
  };
  $("previousSection").onclick = function () { goToSection(displayedSection - 1); };
  $("nextSection").onclick = function () { goToSection(displayedSection + 1); };
  $("dictionaryClose").onclick = closeDictionary;
  $("restartBook").onclick = restartBook;
  document.addEventListener("pointerdown", function (event) { if (!$("dictionary").hidden && !$("dictionary").contains(event.target) && !event.target.classList.contains("word")) closeDictionary(); });
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") closeDictionary();
    if (event.target && /INPUT|BUTTON/.test(event.target.tagName)) return;
    if (event.key === "ArrowRight") { event.preventDefault(); moveLine(1); }
    if (event.key === "ArrowLeft") { event.preventDefault(); moveLine(-1); }
  });
  $("readerText").addEventListener("pointerdown", function (event) { swipeStart = { x: event.clientX, y: event.clientY }; suppressWordClick = false; });
  $("readerText").addEventListener("pointerup", function (event) {
    if (!swipeStart) return;
    var dx = event.clientX - swipeStart.x, dy = event.clientY - swipeStart.y; swipeStart = null;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      suppressWordClick = true; moveLine(dx < 0 ? 1 : -1);
      setTimeout(function () { suppressWordClick = false; }, 0);
    }
  });
  window.addEventListener("pagehide", function () {
    clearTimeout(progressTimer); setPaceRunning(false); stopVoice(false);
    if (book) Library.saveProgress(book.key, position).catch(function () {});
  });

  openBook();
})();
