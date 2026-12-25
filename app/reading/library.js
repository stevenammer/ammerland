(function (global) {
  "use strict";

  var DB_NAME = "kid-reading-library";
  var DB_VERSION = 1;
  var STORE = "books";

  function keyForTitle(title) {
    return String(title || "").normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleLowerCase("en-US");
  }

  function plainObject(value) {
    return !!value && typeof value === "object" && !Array.isArray(value);
  }

  function safeSourceUrl(value) {
    if (typeof value !== "string") return "";
    try {
      var url = new URL(value);
      if (url.protocol !== "https:" || url.username || url.password || url.port) return "";
      return url.href;
    } catch (e) { return ""; }
  }

  function validBookShape(book) {
    if (!plainObject(book) || book.version !== 1 || typeof book.title !== "string" || !book.title.trim() ||
        typeof book.key !== "string" || book.key !== keyForTitle(book.title) ||
        ["images", "pdf", "epub", "docx", "starter"].indexOf(book.sourceType) === -1 ||
        typeof book.fullText !== "string" || !book.fullText.trim() || !Array.isArray(book.sections) || !book.sections.length ||
        !Number.isInteger(book.wordCount) || book.wordCount < 1 || typeof book.createdAt !== "string" || typeof book.updatedAt !== "string" ||
        !plainObject(book.progress) || !Number.isInteger(book.progress.wordIndex) || book.progress.wordIndex < 0 || book.progress.wordIndex > book.wordCount) return false;
    var validSections = book.sections.every(function (section, index) {
      return plainObject(section) && section.index === index && typeof section.label === "string" &&
        Array.isArray(section.paragraphs) && section.paragraphs.every(function (paragraph) { return typeof paragraph === "string" && !!paragraph.trim(); });
    });
    if (!validSections) return false;
    if (book.displayTitle != null && (typeof book.displayTitle !== "string" || !book.displayTitle.trim() || book.displayTitle.length > 100)) return false;
    if (book.starterId != null && (typeof book.starterId !== "string" || !/^[a-z0-9-]{1,80}$/i.test(book.starterId))) return false;
    if (book.coverPath != null && (typeof book.coverPath !== "string" || !/^starter-books\/[a-z0-9-]+\.svg$/i.test(book.coverPath))) return false;
    if (book.sourceUrl != null && safeSourceUrl(book.sourceUrl) !== book.sourceUrl) return false;
    var rebuilt = book.sections.map(function (section) { return section.paragraphs.join("\n\n"); }).filter(Boolean).join("\n\n");
    var counted = (rebuilt.match(/[A-Za-z]+(?:['\u2019-][A-Za-z]+)?/g) || []).length;
    return book.fullText === rebuilt && book.wordCount === counted;
  }

  function requestPromise(request) {
    return new Promise(function (resolve, reject) {
      request.onsuccess = function () { resolve(request.result); };
      request.onerror = function () { reject(request.error || new Error("The reading library could not be opened.")); };
    });
  }

  function openLibrary() {
    if (!global.indexedDB) return Promise.reject(new Error("This browser cannot save a reading library on this device."));
    return new Promise(function (resolve, reject) {
      var request = global.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = function () {
        var db = request.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "key" });
      };
      request.onsuccess = function () { resolve(request.result); };
      request.onerror = function () { reject(request.error || new Error("The reading library could not be opened.")); };
      request.onblocked = function () { reject(new Error("Close the other reading tab, then try again.")); };
    });
  }

  function withStore(mode, operation) {
    return openLibrary().then(function (db) {
      return new Promise(function (resolve, reject) {
        var transaction = db.transaction(STORE, mode), result;
        transaction.oncomplete = function () { db.close(); resolve(result); };
        transaction.onerror = function () { db.close(); reject(transaction.error || new Error("The reading library could not be updated.")); };
        transaction.onabort = transaction.onerror;
        try { result = operation(transaction.objectStore(STORE)); }
        catch (error) { db.close(); reject(error); }
      });
    });
  }

  function getBook(titleOrKey) {
    var key = keyForTitle(titleOrKey);
    return openLibrary().then(function (db) {
      var transaction = db.transaction(STORE, "readonly"), request = transaction.objectStore(STORE).get(key);
      return requestPromise(request).finally(function () { db.close(); });
    });
  }

  function listBooks() {
    return openLibrary().then(function (db) {
      var transaction = db.transaction(STORE, "readonly"), request = transaction.objectStore(STORE).getAll();
      return requestPromise(request).then(function (books) {
      return (books || []).filter(validBookShape).sort(function (left, right) { return (left.displayTitle || left.title).localeCompare(right.displayTitle || right.title); });
      }).finally(function () { db.close(); });
    });
  }

  function makeBook(title, sourceType, rawSections, previous, provenance) {
    var Extract = global.KidExtract;
    if (!Extract) throw new Error("The book reader did not load. Refresh and try again.");
    title = String(title || "").trim();
    var sections = (rawSections || []).map(function (text, index) {
      return { index: index, label: (["epub","docx","starter"].indexOf(sourceType) >= 0 ? "Section " : "Page ") + (index + 1), paragraphs: Extract.paragraphsIn(text) };
    });
    var fullText = sections.map(function (section) { return section.paragraphs.join("\n\n"); }).filter(Boolean).join("\n\n");
    var now = new Date().toISOString();
    var book = {
      version: 1,
      key: keyForTitle(title),
      title: title,
      sourceType: sourceType,
      sections: sections,
      fullText: fullText,
      wordCount: Extract.wordsIn(fullText),
      progress: { wordIndex: previous && previous.fullText === fullText && previous.progress ? previous.progress.wordIndex : 0 },
      createdAt: previous && previous.createdAt || now,
      updatedAt: now
    };
    provenance = provenance && typeof provenance === "object" ? provenance : {};
    var sourceUrl = safeSourceUrl(provenance.sourceUrl);
    if (sourceUrl) book.sourceUrl = sourceUrl;
    if (typeof provenance.sourceName === "string" && provenance.sourceName.trim()) book.sourceName = provenance.sourceName.trim().slice(0, 120);
    if (!book.sourceUrl && previous && previous.sourceUrl) book.sourceUrl = previous.sourceUrl;
    if (!book.sourceName && previous && previous.sourceName) book.sourceName = previous.sourceName;
    var displayTitle = provenance.displayTitle || previous && previous.displayTitle;
    if (typeof displayTitle === "string" && displayTitle.trim() && displayTitle.length <= 100) book.displayTitle = displayTitle.trim();
    var starterId = provenance.starterId || previous && previous.starterId;
    var coverPath = provenance.coverPath || previous && previous.coverPath;
    if (typeof starterId === "string" && /^[a-z0-9-]{1,80}$/i.test(starterId)) book.starterId = starterId;
    if (typeof coverPath === "string" && /^starter-books\/[a-z0-9-]+\.svg$/i.test(coverPath)) book.coverPath = coverPath;
    if (!validBookShape(book)) throw new Error("No readable text was found to save in the reading library.");
    return book;
  }

  function saveBook(title, sourceType, sections, provenance) {
    return getBook(title).catch(function () { return null; }).then(function (previous) {
      if (sourceType === "starter" && previous && (previous.sourceType !== "starter" || previous.starterId !== provenance?.starterId)) {
        throw new Error("That saved title belongs to another book. Its text has not been changed.");
      }
      var book = makeBook(title, sourceType, sections, previous, provenance);
      return withStore("readwrite", function (store) { store.put(book); return book; });
    });
  }

  function saveProgress(titleOrKey, wordIndex) {
    return getBook(titleOrKey).then(function (book) {
      if (!validBookShape(book)) throw new Error("That saved book could not be read.");
      book.progress.wordIndex = Math.max(0, Math.min(Math.floor(Number(wordIndex) || 0), book.wordCount));
      book.updatedAt = new Date().toISOString();
      return withStore("readwrite", function (store) { store.put(book); return book; });
    });
  }

  function renameDisplayTitle(titleOrKey, displayTitle) {
    displayTitle = String(displayTitle || "").trim();
    if (!displayTitle || displayTitle.length > 100) return Promise.reject(new Error("Use a title from 1 to 100 characters."));
    return getBook(titleOrKey).then(function (book) {
      if (!validBookShape(book)) return null;
      book.displayTitle = displayTitle;
      return withStore("readwrite", function (store) { store.put(book); return book; });
    });
  }

  global.KidLibrary = {
    getBook: getBook,
    keyForTitle: keyForTitle,
    listBooks: listBooks,
    makeBook: makeBook,
    renameDisplayTitle: renameDisplayTitle,
    saveBook: saveBook,
    saveProgress: saveProgress,
    validBookShape: validBookShape
  };
})(typeof window !== "undefined" ? window : globalThis);
