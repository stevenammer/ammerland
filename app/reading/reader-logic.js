(function (global) {
  "use strict";

  var WORD_PATTERN = /[A-Za-z]+(?:['\u2019-][A-Za-z]+)?/g;

  function normalizeWord(value) {
    return String(value || "")
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\u2019/g, "'")
      .replace(/^[^a-z]+|[^a-z]+$/g, "");
  }

  function tokenizeText(text) {
    var value = String(text || ""), tokens = [], last = 0, match;
    WORD_PATTERN.lastIndex = 0;
    while ((match = WORD_PATTERN.exec(value))) {
      if (match.index > last) tokens.push({ text: value.slice(last, match.index), isWord: false, normalized: "" });
      tokens.push({ text: match[0], isWord: true, normalized: normalizeWord(match[0]) });
      last = match.index + match[0].length;
    }
    if (last < value.length) tokens.push({ text: value.slice(last), isWord: false, normalized: "" });
    return tokens;
  }

  function wordsFrom(text) {
    return tokenizeText(text).filter(function (token) { return token.isWord; }).map(function (token) { return token.normalized; });
  }

  function editDistance(left, right) {
    left = normalizeWord(left); right = normalizeWord(right);
    if (left === right) return 0;
    if (!left.length) return right.length;
    if (!right.length) return left.length;
    var previous = [], current = [], row, column;
    for (column = 0; column <= right.length; column++) previous[column] = column;
    for (row = 1; row <= left.length; row++) {
      current[0] = row;
      for (column = 1; column <= right.length; column++) {
        current[column] = Math.min(
          current[column - 1] + 1,
          previous[column] + 1,
          previous[column - 1] + (left[row - 1] === right[column - 1] ? 0 : 1)
        );
      }
      previous = current.slice();
    }
    return previous[right.length];
  }

  function wordSimilarity(left, right) {
    left = normalizeWord(left); right = normalizeWord(right);
    if (!left || !right) return 0;
    if (left === right) return 1;
    if (Math.min(left.length, right.length) <= 3) return 0;
    return 1 - editDistance(left, right) / Math.max(left.length, right.length);
  }

  function acceptableMatch(spoken, expected, similarity) {
    if (spoken === expected) return true;
    var length = Math.max(spoken.length, expected.length);
    if (length <= 4) return false;
    return similarity >= (length <= 6 ? 0.78 : 0.7);
  }

  function matchTranscript(expectedWords, startIndex, transcript, options) {
    options = options || {};
    var lookahead = Math.max(1, Number(options.lookahead) || 9);
    var repeatWindow = Math.max(0, Number(options.repeatWindow) || 3);
    var expected = (expectedWords || []).map(normalizeWord);
    var spokenWords = Array.isArray(transcript) ? transcript.map(normalizeWord).filter(Boolean) : wordsFrom(transcript);
    var cursor = Math.max(0, Math.min(Number(startIndex) || 0, expected.length));
    var matches = [];

    spokenWords.forEach(function (spoken) {
      var currentSimilarity = cursor < expected.length ? wordSimilarity(spoken, expected[cursor]) : 0;
      if (cursor < expected.length && acceptableMatch(spoken, expected[cursor], currentSimilarity)) {
        matches.push({ spoken: spoken, expectedIndex: cursor, skipped: 0 });
        cursor += 1;
        return;
      }
      var isRepeat = false;
      for (var behind = Math.max(0, cursor - repeatWindow); behind < cursor; behind++) {
        var behindSimilarity = wordSimilarity(spoken, expected[behind]);
        if (acceptableMatch(spoken, expected[behind], behindSimilarity)) { isRepeat = true; break; }
      }
      if (isRepeat) return;

      var bestIndex = -1, bestScore = -1, end = Math.min(expected.length, cursor + lookahead);
      for (var index = cursor + 1; index < end; index++) {
        var similarity = wordSimilarity(spoken, expected[index]);
        if (!acceptableMatch(spoken, expected[index], similarity)) continue;
        var score = similarity - (index - cursor) * 0.025;
        if (score > bestScore) { bestScore = score; bestIndex = index; }
      }
      if (bestIndex >= 0) {
        matches.push({ spoken: spoken, expectedIndex: bestIndex, skipped: bestIndex - cursor });
        cursor = bestIndex + 1;
        return;
      }
    });
    return { nextIndex: cursor, matches: matches, spokenWords: spokenWords };
  }

  function primaryDefinitionNodes(data) {
    var definitions = [];
    (Array.isArray(data) ? data : []).forEach(function (entry) {
      (entry.meanings || []).forEach(function (meaning) {
        (meaning.definitions || []).forEach(function (item) {
          if (item.definition && definitions.length < 2) definitions.push({ part: meaning.partOfSpeech || "", text: item.definition });
        });
      });
    });
    return definitions;
  }

  var DATAMUSE_PART_OF_SPEECH_NAMES = { n: "noun", v: "verb", adj: "adjective", adv: "adverb", u: "" };
  function backupDefinitionNodes(data) {
    var definitions = [], defs = Array.isArray(data) && data[0] && Array.isArray(data[0].defs) ? data[0].defs : [];
    defs.forEach(function (raw) {
      if (definitions.length >= 2) return;
      var tab = String(raw || "").indexOf("\t");
      var part = tab > -1 ? raw.slice(0, tab).trim() : "";
      var text = (tab > -1 ? raw.slice(tab + 1) : raw).trim();
      if (text) definitions.push({ part: DATAMUSE_PART_OF_SPEECH_NAMES[part] != null ? DATAMUSE_PART_OF_SPEECH_NAMES[part] : part, text: text });
    });
    return definitions;
  }

  global.KidReaderLogic = {
    backupDefinitionNodes: backupDefinitionNodes,
    editDistance: editDistance,
    matchTranscript: matchTranscript,
    normalizeWord: normalizeWord,
    primaryDefinitionNodes: primaryDefinitionNodes,
    tokenizeText: tokenizeText,
    wordSimilarity: wordSimilarity,
    wordsFrom: wordsFrom
  };
})(typeof window !== "undefined" ? window : globalThis);
