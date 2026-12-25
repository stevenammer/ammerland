(function (global) {
  "use strict";
  var MAX_ZIP_BYTES = 60 * 1024 * 1024, MAX_TEXT_CHARS = 2500000;
  function fail(message) { throw new Error(message); }
  function clean(value) { return String(value || "").replace(/\s+/g, " ").trim(); }
  function localName(node) { return String(node && (node.localName || node.nodeName) || "").split(":").pop(); }
  function safePath(name) {
    name = decodeURIComponent(String(name || "")).replace(/\\/g, "/");
    if (!name || name.charAt(0) === "/" || name.split("/").indexOf("..") !== -1 || /^[a-z]+:/i.test(name)) fail("EPUB contains an unsafe path.");
    return name.replace(/^\.\//, "");
  }
  function resolvePath(base, href) {
    var root = "https://epub.invalid/" + (base ? base.replace(/^\/+|[^/]*$/g, function (x) { return x === "/" ? x : ""; }) : "");
    var url; try { url = new URL(String(href || ""), root); } catch (_) { fail("EPUB contains an invalid chapter path."); }
    if (url.origin !== "https://epub.invalid") fail("EPUB chapter path leaves the archive.");
    return safePath(decodeURIComponent(url.pathname).replace(/^\//, ""));
  }
  function xml(data) { var doc = new DOMParser().parseFromString(data, "application/xml"); if (doc.querySelector("parsererror")) fail("EPUB metadata is malformed."); return doc; }
  function textFrom(doc, cleanText) {
    Array.prototype.forEach.call(doc.querySelectorAll("script,style,nav,noscript,svg"), function (node) { node.remove(); });
    var body = doc.body || doc.documentElement, nodes = Array.prototype.slice.call(body.querySelectorAll("h1,h2,h3,h4,h5,h6,p,li,blockquote"));
    nodes = nodes.filter(function (node) { return !node.querySelector("h1,h2,h3,h4,h5,h6,p,li,blockquote"); });
    var sections = nodes.map(function (node) { return cleanText(node.textContent || ""); }).filter(Boolean);
    return cleanText(sections.length ? sections.join("\n\n") : body.textContent || "");
  }
  async function extract(file, onStatus, helpers) {
    if (!global.JSZip || !global.DOMParser) fail("The EPUB reader did not load.");
    helpers = helpers || {}; var cleanText = helpers.cleanText || clean;
    var zip = await global.JSZip.loadAsync(await file.arrayBuffer()), entries = zip.files, names = Object.keys(entries), total = 0;
    names.forEach(function (name) { safePath(name); var entry = entries[name]; if (!entry.dir && entry._data && Number(entry._data.uncompressedSize) > 0) total += Number(entry._data.uncompressedSize); });
    if (total > MAX_ZIP_BYTES) fail("EPUB is too large to process.");
    var containerName = "META-INF/container.xml"; if (!entries[containerName]) fail("EPUB is missing its container metadata.");
    var container = xml(await entries[containerName].async("text")), rootfile = Array.prototype.slice.call(container.getElementsByTagNameNS("*", "rootfile"))[0] || container.querySelector("rootfile");
    if (!rootfile) fail("EPUB is missing its package file.");
    var opfName = safePath(rootfile.getAttribute("full-path")); if (!entries[opfName]) fail("EPUB package file is missing.");
    var opf = xml(await entries[opfName].async("text")), base = opfName.replace(/[^/]*$/, ""), manifest = {};
    Array.prototype.forEach.call(opf.getElementsByTagNameNS("*", "item"), function (item) { var id = item.getAttribute("id"), href = item.getAttribute("href"); if (id && href) manifest[id] = resolvePath(base, href); });
    var spine = Array.prototype.slice.call(opf.getElementsByTagNameNS("*", "itemref")).map(function (item) { return item.getAttribute("idref"); }).filter(Boolean);
    if (!spine.length) fail("EPUB has no reading spine.");
    if (entries["META-INF/encryption.xml"]) {
      var encryption = await entries["META-INF/encryption.xml"].async("text");
      var encrypted = []; Array.prototype.forEach.call(xml(encryption).getElementsByTagNameNS("*", "CipherReference"), function (node) { encrypted.push(resolvePath("", node.getAttribute("URI"))); });
      if (spine.some(function (id) { return encrypted.indexOf(manifest[id]) !== -1; })) fail("Encrypted EPUB chapter text is not supported.");
    }
    var sections = [], chars = 0;
    for (var i = 0; i < spine.length; i++) {
      var chapter = manifest[spine[i]]; if (!chapter || !entries[chapter]) fail("EPUB spine refers to a missing chapter.");
      if (typeof onStatus === "function") onStatus("Reading EPUB section " + (i + 1) + " of " + spine.length + "…");
      var doc = new DOMParser().parseFromString(await entries[chapter].async("text"), "text/html");
      var section = textFrom(doc, cleanText); if (!section) continue;
      chars += section.length; if (chars > MAX_TEXT_CHARS) fail("EPUB text exceeds the 2.5 million character limit.");
      sections.push(section);
    }
    if (!sections.length) fail("No readable chapter text was found in this EPUB.");
    return sections;
  }
  global.KidEpubExtract = { extract: extract, resolvePath: resolvePath };
})(typeof window !== "undefined" ? window : globalThis);
