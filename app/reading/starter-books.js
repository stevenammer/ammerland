(function (global) {
  "use strict";

  var loaded;
  function getJson(path) {
    return fetch(path, { credentials: "same-origin" }).then(function (response) {
      if (!response.ok) throw new Error("Could not load " + path + ".");
      return response.json();
    });
  }
  function checkBook(book, file) {
    if (!book || typeof book.title !== "string" || !book.title.trim() || !Array.isArray(book.sections) ||
        !book.sections.length || book.sections.length > 30 || book.sections.some(function (section) { return typeof section !== "string" || !section.trim(); })) {
      throw new Error("A starter book is missing its title or reading text.");
    }
    if (!/^[a-z0-9-]+\.svg$/i.test(book.cover || "")) throw new Error("A starter book has an invalid cover path.");
    var questions = book.quiz && book.quiz.questions;
    if (!Array.isArray(questions) || questions.length !== 6) throw new Error("A starter book needs six quiz questions.");
    questions.forEach(function (question) {
      if (!question || typeof question.q !== "string" || !Array.isArray(question.choices) || question.choices.length < 2 ||
          !Number.isInteger(question.answer) || question.answer < 0 || question.answer >= question.choices.length ||
          !question.choices.every(function (choice) { return typeof choice === "string" && choice.trim(); }) ||
          typeof question.evidenceQuote !== "string" || !book.sections.some(function (section) { return section.indexOf(question.evidenceQuote) !== -1; })) {
        throw new Error("A starter quiz question is missing its answer or text evidence.");
      }
    });
    book.id = file.replace(/\.json$/i, "");
    book.coverPath = "starter-books/" + book.cover;
    return book;
  }
  function load() {
    if (loaded) return loaded;
    loaded = getJson("starter-books/manifest.json").then(function (manifest) {
      if (!manifest || !Array.isArray(manifest.books) || !manifest.books.length || manifest.books.length > 30 ||
          !manifest.books.every(function (file) { return typeof file === "string" && /^[a-z0-9-]+\.json$/i.test(file); })) {
        throw new Error("The starter-book list is invalid.");
      }
      return Promise.all(manifest.books.map(function (file) {
        return getJson("starter-books/" + file).then(function (book) { return checkBook(book, file); });
      }));
    }).catch(function (error) { loaded = null; throw error; });
    return loaded;
  }
  global.KidStarterBooks = { load: load };
})(typeof window !== "undefined" ? window : globalThis);
