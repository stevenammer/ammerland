(function (global) {
  "use strict";

  function wordsIn(text) {
    return (String(text || "").match(/[A-Za-z]+(?:['\u2019-][A-Za-z]+)?/g) || []).length;
  }

  function cleanExtractedText(text) {
    return String(text || "").replace(/\s+/g, " ").trim();
  }

  function cleanReadingText(text) {
    return String(text || "")
      .replace(/\r\n?/g, "\n")
      .split("\n")
      .map(function (line) { return line.replace(/[\t ]+/g, " ").trim(); })
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  function paragraphsIn(text) {
    var cleaned = cleanReadingText(text);
    if (!cleaned) return [];
    var paragraphs = cleaned.split(/\n\s*\n/).map(cleanExtractedText).filter(Boolean);
    return paragraphs.length > 1 ? paragraphs : [cleanExtractedText(cleaned)];
  }

  function quizContext(sections, limit) {
    limit = limit || 56000;
    var usable = sections.map(cleanExtractedText).filter(function (section) { return !!section; });
    if (!usable.length) throw new Error("No readable text was found.");
    var total = usable.reduce(function (sum, section) { return sum + section.length; }, 0);
    if (total <= limit) return usable.map(function (section, index) { return "[Section " + (index + 1) + "]\n" + section; }).join("\n\n");
    var count = Math.min(18, usable.length), selected = [], budget = Math.max(900, Math.floor(limit / count));
    for (var index = 0; index < count; index++) selected.push(usable[Math.round(index * (usable.length - 1) / Math.max(1, count - 1))]);
    return selected.map(function (section, index) { return "[Section " + (index + 1) + "]\n" + section.slice(0, budget); }).join("\n\n");
  }

  function status(callback, message) {
    if (typeof callback === "function") callback(message);
  }

  function textQuality(text, confidence) {
    var value = String(text || ""), tokens = value.match(/\S+/g) || [], count = Math.max(1, tokens.length);
    var letters = value.match(/[A-Za-z]+/g) || [];
    var fragments = letters.filter(function (word) { return word.length === 1 && !/^[ai]$/i.test(word); }).length;
    var symbols = (value.match(/[|\\~^¢§�]/g) || []).length;
    var mixed = tokens.filter(function (word) { return /[A-Za-z]/.test(word) && /[0-9]/.test(word); }).length;
    var reasons = [];
    if (/�/.test(value)) reasons.push("broken text encoding");
    if (fragments >= 4 && fragments / Math.max(1, letters.length) > 0.08) reasons.push("many broken letter fragments");
    if (symbols >= 3 && symbols / count > 0.025) reasons.push("unexpected scan symbols");
    if (mixed >= 3 && mixed / count > 0.08) reasons.push("mixed letters and numbers");
    if (value.trim() && typeof confidence === "number" && Number.isFinite(confidence) && confidence < 65) reasons.push("low OCR confidence");
    return { needsReview: reasons.length > 0, reasons: reasons, words: wordsIn(value) };
  }

  async function createOcrReader(onStatus) {
    if (!global.Tesseract || !global.Tesseract.createWorker) throw new Error("The page reader did not load. Check your connection and try again.");
    var label = "Reading page…";
    var worker = await global.Tesseract.createWorker("eng", 1, { logger: function (entry) {
      if (entry.status === "recognizing text") status(onStatus, label + " " + Math.round((entry.progress || 0) * 100) + "%");
    }});
    return {
      close: function () { return worker.terminate(); },
      read: async function (file, pageLabel, originalText) {
        label = pageLabel;
        var candidates = [];
        for (var mode of ["3", "11"]) {
          await worker.setParameters({ tessedit_pageseg_mode: mode, user_defined_dpi: "300" });
          var result = await worker.recognize(file), text = cleanReadingText(result.data.text);
          var quality = textQuality(text, result.data.confidence);
          if (wordsIn(originalText) >= 12 && quality.words < Math.max(3, Math.floor(wordsIn(originalText) / 4))) {
            quality.needsReview = true;
          }
          candidates.push({ text: text, quality: quality });
          if (text && !quality.needsReview) return text;
          status(onStatus, pageLabel + " Checking another page layout…");
        }
        if (candidates.every(function (item) { return !item.text; }) && wordsIn(originalText) < 3) return "";
        throw new Error(pageLabel + " could not be read reliably. Nothing new was saved or sent for a quiz. Try a clearer scan or a text-based EPUB.");
      }
    };
  }

  async function ocrImage(file, label, onStatus) {
    var reader = await createOcrReader(onStatus);
    try { return await reader.read(file, label, ""); }
    finally { await reader.close(); }
  }

  async function extractImages(files, onStatus) {
    var sections = [], reader = await createOcrReader(onStatus);
    try { for (var index = 0; index < files.length; index++) {
      var label = "Reading page " + (index + 1) + " of " + files.length + "\u2026";
      status(onStatus, label);
      var opened = null, canvas = null;
      try {
        if (global.KidImageInput) {
          opened = await global.KidImageInput.open(files[index]);
          var ratio = Math.min(1, Math.sqrt(12000000 / (opened.width * opened.height)), 8192 / Math.max(opened.width, opened.height));
          canvas = document.createElement("canvas"); canvas.width = Math.max(1, Math.round(opened.width * ratio)); canvas.height = Math.max(1, Math.round(opened.height * ratio));
          canvas.getContext("2d").drawImage(opened.source, 0, 0, canvas.width, canvas.height);
        }
        sections.push(await reader.read(canvas || files[index], label, ""));
      } finally { if (opened) opened.close(); if (canvas) { canvas.width = 0; canvas.height = 0; } }
    }} finally { await reader.close(); }
    return sections;
  }

  async function pdfPageText(pdf, pageNumber) {
    var page = await pdf.getPage(pageNumber), content = await page.getTextContent(), lines = [], current = [];
    content.items.forEach(function (item) {
      if (item.str) current.push(item.str);
      if (item.hasEOL && current.length) { lines.push(current.join(" ")); current = []; }
    });
    if (current.length) lines.push(current.join(" "));
    return cleanReadingText(lines.join("\n"));
  }

  async function ocrPdfPage(pdf, pageNumber, reader, originalText) {
    var page = await pdf.getPage(pageNumber), natural = page.getViewport({ scale: 1 });
    var scale = Math.min(300 / 72, Math.sqrt(12000000 / (natural.width * natural.height)), 8192 / Math.max(natural.width, natural.height));
    var viewport = page.getViewport({ scale: scale }), canvas = document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
    try {
      await page.render({ canvasContext: canvas.getContext("2d"), viewport: viewport }).promise;
      return await reader.read(canvas, "PDF page " + pageNumber + " of " + pdf.numPages, originalText);
    } finally { canvas.width = 0; canvas.height = 0; }
  }

  async function extractPdf(file, onStatus) {
    if (!global.pdfjsLib) global.pdfjsLib = await import("/shared/vendor/pdfjs/pdf.js");
    global.pdfjsLib.GlobalWorkerOptions.workerSrc = "/shared/vendor/pdfjs/pdf.worker.js";
    var pdf = await global.pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false, enableScripting: false }).promise, sections = [], reader = null, index;
    sections.warnings = [];
    try { for (index = 1; index <= pdf.numPages; index++) {
      status(onStatus, "Reading PDF page " + index + " of " + pdf.numPages + "\u2026");
      var text;
      try { text = await pdfPageText(pdf, index); } catch (error) { text = ""; }
      if (wordsIn(text) < 3 || textQuality(text).needsReview) {
        status(onStatus, "Checking the scan on PDF page " + index + " of " + pdf.numPages + "…");
        if (!reader) reader = await createOcrReader(onStatus);
        try {
          text = await ocrPdfPage(pdf, index, reader, text);
        } catch (error) {
          sections.warnings.push({ page: index, message: String(error && error.message || "Page could not be read reliably") });
          text = "";
        }
      }
      sections.push(text);
    }
    return sections;
    } finally {
      if (reader) await reader.close();
      if (pdf.destroy) await pdf.destroy();
    }
  }

  function epubSectionText(doc) {
    var body = doc.body || doc.documentElement;
    var selector = "h1,h2,h3,h4,h5,h6,p,li,blockquote";
    var blocks = Array.prototype.slice.call(body.querySelectorAll(selector)).filter(function (node) { return !node.querySelector(selector); });
    var paragraphs = blocks.map(function (node) { return cleanExtractedText(node.textContent || ""); }).filter(Boolean);
    return cleanReadingText(paragraphs.length ? paragraphs.join("\n\n") : body.textContent || "");
  }

  async function extractEpub(file, onStatus) {
    if (!global.JSZip) throw new Error("The EPUB reader did not load. Check your connection and try again.");
    var zip = await global.JSZip.loadAsync(await file.arrayBuffer());
    var names = await epubSpine(zip);
    var sections = [];
    for (var index = 0; index < names.length; index++) {
      status(onStatus, "Reading EPUB section " + (index + 1) + " of " + names.length + "\u2026");
      var raw = await zipText(zip, names[index], 2500000);
      raw = raw.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "").replace(/<(img|iframe|link|object|embed|audio|video|source)\b[^>]*>/gi, "");
      var doc = new DOMParser().parseFromString(raw, "text/html");
      Array.prototype.forEach.call(doc.querySelectorAll("script,style"), function (node) { node.remove(); });
      var section = epubSectionText(doc);
      if (wordsIn(section) >= 20) sections.push(section);
    }
    if (!sections.length) throw new Error("No readable chapter text was found in this EPUB.");
    return sections;
  }

  function safeZipPath(value, base) {
    try { value = decodeURIComponent(String(value || "").split("#")[0]); } catch (_) { throw new Error("This book has an unreadable internal path."); }
    if (!value || /^(?:[a-z]+:|\/|\\)/i.test(value)) throw new Error("This book has an unsafe internal path.");
    var parts = String(base || "").split("/").filter(Boolean);
    for (var part of value.split("/")) { if (!part || part === ".") continue; if (part === "..") { if (!parts.length) throw new Error("Unsafe book path."); parts.pop(); } else parts.push(part); }
    return parts.join("/");
  }
  async function zipText(zip, name, limit) {
    var entry = zip.file(name);
    if (!entry || entry.dir) throw new Error("This book is missing a required document.");
    if (entry._data && entry._data.uncompressedSize > limit) throw new Error("That book document is too large to read safely.");
    var raw = await entry.async("text"); if (raw.length > limit) throw new Error("That book document is too large.");
    if (/<!DOCTYPE|<!ENTITY/i.test(raw)) throw new Error("This document uses unsupported XML declarations.");
    return raw;
  }
  function xmlDocument(raw) {
    var doc = new DOMParser().parseFromString(raw, "application/xml");
    if (doc.getElementsByTagName("parsererror").length) throw new Error("This book has an unreadable document.");
    return doc;
  }
  async function epubSpine(zip) {
    var container = xmlDocument(await zipText(zip, "META-INF/container.xml", 1000000));
    var rootfile = container.getElementsByTagNameNS("*", "rootfile")[0];
    if (!rootfile) throw new Error("This EPUB is missing its reading order.");
    var packagePath = safeZipPath(rootfile.getAttribute("full-path")), base = packagePath.slice(0, packagePath.lastIndexOf("/") + 1);
    var pack = xmlDocument(await zipText(zip, packagePath, 2000000)), manifest = {};
    Array.prototype.forEach.call(pack.getElementsByTagNameNS("*", "item"), function (item) { manifest[item.getAttribute("id")] = item; });
    var names = Array.prototype.map.call(pack.getElementsByTagNameNS("*", "itemref"), function (ref) {
      if (ref.getAttribute("linear") === "no") return null;
      var item = manifest[ref.getAttribute("idref")]; if (!item) throw new Error("This EPUB is missing a chapter.");
      return safeZipPath(item.getAttribute("href"), base);
    }).filter(Boolean);
    if (!names.length || names.length > 500 || Object.keys(zip.files).length > 2000) throw new Error("This EPUB has no usable reading order or is too large.");
    if (zip.file("META-INF/encryption.xml")) throw new Error("This EPUB has encrypted content. Use its library reader instead.");
    var expanded = Object.values(zip.files).reduce(function (total, entry) { return total + (entry._data && entry._data.uncompressedSize || 0); }, 0);
    if (expanded > 60000000) throw new Error("This EPUB expands beyond the book size limit.");
    return names;
  }
  async function extractDocx(file, onStatus) {
    if (!global.JSZip) throw new Error("The document reader did not load. Refresh and try again.");
    var head = new Uint8Array(await file.slice(0,4).arrayBuffer());
    if (head[0] !== 0x50 || head[1] !== 0x4b || head[2] !== 3 || head[3] !== 4) throw new Error("That is not a valid DOCX file.");
    var zip = await global.JSZip.loadAsync(await file.arrayBuffer());
    if (Object.keys(zip.files).length > 2000 || Object.keys(zip.files).some(function (name) { return /vbaproject/i.test(name); })) throw new Error("This document has unsupported active content or too many parts.");
    status(onStatus, "Reading the Word document on this device…");
    var doc = xmlDocument(await zipText(zip,"word/document.xml",2500000));
    var paragraphs = Array.prototype.map.call(doc.getElementsByTagNameNS("*","p"), function (p) { return Array.prototype.map.call(p.getElementsByTagNameNS("*","t"), function (t) { return t.textContent; }).join(""); }).filter(Boolean);
    if (!paragraphs.length) throw new Error("No readable text was found in this Word document.");
    return [cleanReadingText(paragraphs.join("\n\n"))];
  }
  function isImageFile(file) { return /^image\//i.test(file.type || "") || /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif|tiff?)$/i.test(file.name || ""); }

  async function extractBook(files, onStatus) {
    files = Array.prototype.slice.call(files || []);
    if (!files.length) throw new Error("Choose page photos, a PDF, EPUB, or DOCX first.");
    if (files.length > 40 || files.reduce(function (n,f) { return n + f.size; },0) > 50*1024*1024) throw new Error("Choose up to 40 photos or one document, no more than 50 MB.");
    var allImages = files.every(isImageFile);
    if (!allImages && files.length !== 1) throw new Error("Choose several page photos, or just one PDF, EPUB, or DOCX.");
    var file = files[0], lowerName = String(file.name || "").toLowerCase();
    if (allImages) return { sourceType: "images", sections: await extractImages(files, onStatus) };
    if (file.type === "application/pdf" || /\.pdf$/i.test(lowerName)) {
      var pdfSections = await extractPdf(file, onStatus);
      return { sourceType: "pdf", sections: pdfSections, warnings: pdfSections.warnings || [] };
    }
    if (file.type === "application/epub+zip" || /\.epub$/i.test(lowerName)) return { sourceType: "epub", sections: await extractEpub(file, onStatus) };
    if (/\.docx$/i.test(lowerName) || file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") return { sourceType: "docx", sections: await extractDocx(file,onStatus) };
    throw new Error("Choose page photos, a PDF, EPUB, or DOCX. Other document types aren't supported yet.");
  }

  global.KidExtract = {
    cleanExtractedText: cleanExtractedText,
    cleanReadingText: cleanReadingText,
    extractBook: extractBook,
    extractEpub: extractEpub,
    extractDocx: extractDocx,
    epubSpine: epubSpine,
    isImageFile: isImageFile,
    extractImages: extractImages,
    extractPdf: extractPdf,
    ocrImage: ocrImage,
    paragraphsIn: paragraphsIn,
    quizContext: quizContext,
    textQuality: textQuality,
    wordsIn: wordsIn
  };
})(typeof window !== "undefined" ? window : globalThis);
