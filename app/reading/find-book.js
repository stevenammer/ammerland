(function () {
  "use strict";
  var ENDPOINT = "/.netlify/functions/book-jobs";
  var JOBS_KEY = "kid.reading.book-jobs.v1";
  var FAMILY_TOKEN_KEY = "kid.reading.family-upload-token.v1";
  var jobs = loadJobs(), timer = null, active = null, importing = {};
  var $ = function (id) { return document.getElementById(id); };
  var statusNames = {
    queued: "Queued", identifying: "Reading the cover…", searching: "Searching library sources…",
    needs_confirmation: "Choose the matching book", downloading: "Downloading the book…",
    extracting: "Preparing the reading text…", quiz: "Refreshing the reading quiz…",
    ready: "Book found — ready to save", reader_ready: "Book found — quiz needs retry", not_found: "No importable book found",
    error: "Something went wrong"
  };
  function loadJobs() { try { var value = JSON.parse(localStorage.getItem(JOBS_KEY)); return Array.isArray(value) ? value : []; } catch (e) { return []; } }
  function saveJobs() { try { localStorage.setItem(JOBS_KEY, JSON.stringify(jobs.slice(-20))); } catch (e) {} }
  function say(message, error) { var node = $("bookJobStatus"); node.textContent = message || ""; node.className = "book-job-status" + (error ? " error" : ""); }
  function clearResults() { var node = $("bookJobResults"); while (node.firstChild) node.removeChild(node.firstChild); }
  function textNode(tag, value) { var node = document.createElement(tag); node.textContent = value == null ? "" : String(value); return node; }
  function safeUrl(value) {
    if (!value || !String(value).trim()) return "";
    try { var url = new URL(String(value), location.href); return /^(https?:)$/.test(url.protocol) ? url.href : ""; } catch (e) { return ""; }
  }
  function addLink(parent, label, value) {
    var href = safeUrl(value); if (!href) return;
    var a = document.createElement("a"); a.textContent = label; a.href = href; a.target = "_blank"; a.rel = "noopener noreferrer"; parent.appendChild(a);
  }
  async function resizeCover(file) {
    if (!file) return null;
    var image = await window.KidImageInput.normalize(file, { maxSide: 1200 });
    return "data:image/jpeg;base64," + image.base64;
  }
  function request(path, options) {
    return fetch(ENDPOINT + path, options).then(function (response) {
      return response.json().catch(function () { return {}; }).then(function (data) {
        if (!response.ok) throw new Error(data.error || data.message || "The book helper is unavailable right now."); return data;
      });
    });
  }
  function auth(job) { return { "Authorization": "Bearer " + job.token }; }
  function familyAuth() { var token = ""; try { token = localStorage.getItem(FAMILY_TOKEN_KEY) || ""; } catch (e) {} return token ? { "X-Kid-Family-Token": token } : {}; }
  function jobRecord(data) { return { id: String(data.id), token: String(data.token), status: data.status || "queued" }; }
  function activeJob() { return active || jobs[jobs.length - 1]; }
  function renderCandidates(data, job) {
    clearResults(); var root = $("bookJobResults");
    if (data.message) root.appendChild(textNode("p", data.message));
    if (Array.isArray(data.sources) && data.sources.length) {
      var sourceWrap = document.createElement("div"); sourceWrap.className = "job-links";
      data.sources.forEach(function (source, index) {
        if (source && typeof source === "object") {
          var label = source.name || ("Library source " + (index + 1));
          sourceWrap.appendChild(textNode("span", label + ": " + (source.message || source.status || "checked")));
        }
      });
      if (sourceWrap.childNodes.length) root.appendChild(sourceWrap);
    }
    (Array.isArray(data.candidates) ? data.candidates : []).forEach(function (candidate) {
      if (!candidate || typeof candidate !== "object") return;
      var card = document.createElement("div"); card.className = "job-candidate";
      card.appendChild(textNode("b", candidate.title || "Untitled result"));
      if (candidate.source) card.appendChild(textNode("small", candidate.source));
      if (candidate.author) card.appendChild(textNode("div", "by " + candidate.author));
      if (candidate.publisher || candidate.year) card.appendChild(textNode("small", [candidate.publisher, candidate.year].filter(Boolean).join(" · ")));
      var links = document.createElement("div"); links.className = "job-links";
      addLink(links, candidate.access === "borrow" ? "Borrow / library" : candidate.access === "preview" ? "Preview" : candidate.access === "review" ? "Review" : "Source", candidate.url);
      if (candidate.access === "download") addLink(links, "Download source", candidate.downloadUrl);
      card.appendChild(links);
      if (data.status === "needs_confirmation" && candidate.access === "download" && candidate.downloadUrl) {
        var choose = document.createElement("button"); choose.className = "quiet-button"; choose.type = "button"; choose.textContent = "Choose this book";
        choose.onclick = function () { choose.disabled = true; say("Confirming this book…"); request("", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + job.token }, body: JSON.stringify({ action: "select", id: job.id, token: job.token, candidateId: candidate.id }) }).then(poll).catch(function (e) { choose.disabled = false; say(e.message, true); }); };
        card.appendChild(choose);
      }
      root.appendChild(card);
    });
    if (["not_found", "error"].indexOf(data.status) !== -1) {
      var retry = document.createElement("button"); retry.className = "quiet-button"; retry.type = "button"; retry.textContent = "Try again";
      retry.onclick = function () { retry.disabled = true; say("Starting another search…"); request("", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + job.token }, body: JSON.stringify({ action: "retry", id: job.id, token: job.token }) }).then(function (result) { job.status = result.status || "queued"; saveJobs(); poll(); }).catch(function (e) { retry.disabled = false; say(e.message, true); }); };
      root.appendChild(retry);
    }
    if (data.status === "reader_ready" && !data.quiz) {
      var quizRetry = document.createElement("button"); quizRetry.className = "quiet-button"; quizRetry.type = "button"; quizRetry.textContent = "Retry quiz";
      quizRetry.onclick = function () { quizRetry.disabled = true; say("Retrying the quiz…"); request("", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + job.token }, body: JSON.stringify({ action: "retry", id: job.id, token: job.token }) }).then(function (result) { job.status = result.status || "queued"; job.imported = false; saveJobs(); populateJobs(); poll(); }).catch(function (e) { quizRetry.disabled = false; say(e.message, true); }); };
      root.appendChild(quizRetry);
    }
  }
  function importArtifact(data, job, quiet) {
    if (importing[job.id]) return importing[job.id];
    importing[job.id] = doImport(data, job, quiet).finally(function () { delete importing[job.id]; });
    return importing[job.id];
  }
  function doImport(data, job, quiet) {
    if (job.imported && job.title) {
      return window.KidLibrary.getBook(job.title).then(function (book) {
        if (book && window.KidLibrary.validBookShape(book)) { window.KidBookQuiz(data.quiz); if (!quiet) say(data.quiz ? "Saved to Read along with a quiz." : "Saved to Read along. Retry the quiz below."); return; }
        job.imported = false; return doImport(data, job, quiet);
      });
    }
    return request("?id=" + encodeURIComponent(job.id) + "&artifact=1", { headers: auth(job) }).then(function (artifact) {
      if (!artifact || !artifact.title || !Array.isArray(artifact.sections)) throw new Error("The returned book text was incomplete.");
      return window.KidBookImport(artifact, data.quiz).then(function () { job.imported = true; job.title = artifact.title; job.status = data.status; saveJobs(); populateJobs(); if (!quiet) say(data.quiz ? "Saved “" + artifact.title + "” to Read along with a quiz." : "Saved “" + artifact.title + "” to Read along. The quiz can be retried below."); });
    });
  }
  function poll() {
    clearTimeout(timer);
    var job = activeJob(); if (!job) return Promise.resolve(); active = job;
    return request("?id=" + encodeURIComponent(job.id), { headers: auth(job) }).then(function (data) {
      if (active !== job) return;
      job.status = data.status || job.status; saveJobs(); populateJobs();
      var offline = data.workerOnline === false && ["queued", "identifying", "searching"].indexOf(job.status) >= 0;
      say(offline ? "Waiting for the computer worker to come online…" : (statusNames[job.status] || job.status || "Working…"), job.status === "error");
      renderCandidates(data, job);
      if (job.status === "ready" || job.status === "reader_ready") {
        return importArtifact(data, job).catch(function (e) {
          say("Book found, but it could not be saved: " + e.message, true);
          var retry = textNode("button", "Retry saving to this device"); retry.type = "button"; retry.onclick = poll; $("bookJobResults").appendChild(retry);
        });
      }
      if (["not_found", "error"].indexOf(job.status) === -1) { clearTimeout(timer); timer = setTimeout(poll, 7000); }
    }).catch(function (e) { if (active !== job) return; say("Waiting for the book helper… " + e.message, true); clearTimeout(timer); timer = setTimeout(poll, 9000); });
  }
  function createJob() {
    var title = $("findTitle").value.trim(), author = $("findAuthor").value.trim(), file = ($("coverPhoto").files || [])[0];
    if (!title && !file) { say("Add a title or choose a cover photo first.", true); return; }
    var urls = $("libraryUrls").value.split(",").map(function (item) { return safeUrl(item.trim()); }).filter(Boolean);
    try { localStorage.setItem("kid.reading.library-urls.v1", JSON.stringify(urls)); } catch (e) {}
    var button = $("findBookButton"); button.disabled = true; say("Preparing your search…"); clearResults();
    resizeCover(file).then(function (cover) {
      return request("", { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, familyAuth()), body: JSON.stringify({ action: "create", cover: cover, title: title, author: author, libraryUrls: urls }) });
    }).then(function (data) {
      var job = jobRecord(data); job.title = title; jobs.push(job); active = job; saveJobs(); populateJobs(); say(statusNames[job.status] || "Queued"); poll();
    }).catch(function (e) { say(e.message, true); }).finally(function () { button.disabled = false; });
  }
  function bytesToBase64(bytes) {
    var text = "", step = 0x8000;
    for (var i = 0; i < bytes.length; i += step) text += String.fromCharCode.apply(null, bytes.subarray(i, Math.min(i + step, bytes.length)));
    return btoa(text);
  }
  async function computerUpload(files, title) {
    files = Array.prototype.slice.call(files || []);
    var types = { pdf: "application/pdf", epub: "application/epub+zip", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", heic: "image/heic", heif: "image/heif", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };
    files = await Promise.all(files.map(async function (file) {
      var suffix = file.name.split(".").pop().toLowerCase();
      var type = file.type && file.type !== "application/octet-stream" ? file.type : types[suffix];
      if (window.KidExtract.isImageFile(file) && !["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"].includes(type)) {
        var picture = await window.KidImageInput.normalize(file, { maxSide: 2400 });
        return new File([picture.blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
      }
      return type && type !== file.type ? new File([file], file.name, { type: type }) : file;
    }));
    var total = files.reduce(function (sum, file) { return sum + Number(file.size || 0); }, 0);
    if (!files.length || total > 50 * 1024 * 1024) throw new Error("Choose up to 50 MB of files.");
    var images = files.every(window.KidExtract.isImageFile);
    if (files.length > 40 || (!images && files.length !== 1) || (images && files.some(function (file) { return file.size <= 0; }))) throw new Error("Choose one PDF, EPUB or DOCX, or up to 40 non-empty photos.");
    var data = await request("", { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, familyAuth()), body: JSON.stringify({ action: "create", title: title || "", author: "", upload: { files: files.map(function (file) { return { name: file.name, type: file.type, size: file.size }; }), allowAzureOcr: false } }) });
    var job = jobRecord(data); job.title = title || "Upload"; jobs.push(job); active = job; saveJobs(); populateJobs();
    var chunkSize = 512 * 1024;
    for (var fileIndex = 0; fileIndex < files.length; fileIndex++) {
      var bytes = new Uint8Array(await files[fileIndex].arrayBuffer()), chunks = Math.ceil(bytes.length / chunkSize);
      for (var chunkIndex = 0; chunkIndex < chunks; chunkIndex++) {
        say("Uploading file " + (fileIndex + 1) + " of " + files.length + "…");
        await request("", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + job.token }, body: JSON.stringify({ action: "upload-chunk", id: job.id, fileIndex: fileIndex, chunkIndex: chunkIndex, data: bytesToBase64(bytes.subarray(chunkIndex * chunkSize, Math.min(bytes.length, (chunkIndex + 1) * chunkSize))) }) });
      }
    }
    await request("", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + job.token }, body: JSON.stringify({ action: "upload-complete", id: job.id }) });
    say("Upload queued. The family computer will continue in the background."); poll();
    return job;
  }
  window.KidComputerUpload = computerUpload;
  function transferExport() { var job = activeJob(); if (!job) { say("Find a book first, then its access code will appear here.", true); return; } var code = job.id + "." + job.token; if (!navigator.clipboard) { window.prompt("Copy this private access code:", code); return; } navigator.clipboard.writeText(code).then(function () { say("Access code copied. Anyone with it can access this job."); }, function () { window.prompt("Copy this private access code:", code); }); }
  function transferImport() { var code = window.prompt("Paste the access code (id.token). It grants access to this book job:"); if (!code) return; var pieces = code.trim().split("."); if (pieces.length < 2 || !pieces[0] || !pieces.slice(1).join(".")) { say("That access code is not valid.", true); return; } var job = { id: pieces.shift(), token: pieces.join("."), status: "queued" }; jobs.push(job); active = job; saveJobs(); populateJobs(); poll(); }
  function populateJobs() { var select = $("jobChooser"); while (select.firstChild) select.removeChild(select.firstChild); jobs.forEach(function (job, index) { var option = document.createElement("option"); option.value = String(index); option.textContent = (job.title || "Search") + " · " + (statusNames[job.status] || job.status || "queued"); select.appendChild(option); }); if (active) select.value = String(jobs.indexOf(active)); }
  $("jobChooser").onchange = function () { var job = jobs[Number(this.value)]; if (!job) return; active = job; clearTimeout(timer); clearResults(); poll(); };
  function updateOceanSearch() {
    var query = [$("findTitle").value.trim(), $("findAuthor").value.trim()].filter(Boolean).join(" ");
    $("oceanBookSearch").href = "#" + (query ? "?s=" + encodeURIComponent(query) : "");
  }
  $("findTitle").addEventListener("input", updateOceanSearch);
  $("findAuthor").addEventListener("input", updateOceanSearch);
  updateOceanSearch();
  $("findBookButton").onclick = createJob; $("exportBookJob").onclick = transferExport; $("importBookJob").onclick = transferImport; populateJobs();
  try { $("familyUploadToken").value = localStorage.getItem(FAMILY_TOKEN_KEY) || ""; } catch (e) {}
  $("saveFamilyUploadToken").onclick = function () { var token = $("familyUploadToken").value.trim(); try { if (token) localStorage.setItem(FAMILY_TOKEN_KEY, token); else localStorage.removeItem(FAMILY_TOKEN_KEY); } catch (e) {} say(token ? "Family upload code saved on this device." : "Family upload code cleared."); };
  try { var urls = JSON.parse(localStorage.getItem("kid.reading.library-urls.v1") || "[]"); if (Array.isArray(urls)) $("libraryUrls").value = urls.join(", "); } catch (e) {}
  jobs.forEach(function (job) { if (job && job.id && job.token && (!job.imported || ["not_found", "error"].indexOf(job.status) === -1)) active = job; });
  if (active) poll();
  jobs.forEach(function (job) {
    if (!job || !job.id || !job.token || job.imported) return;
    request("?id=" + encodeURIComponent(job.id), { headers: auth(job) }).then(function (data) {
      job.status = data.status || job.status; saveJobs(); populateJobs();
      if (["ready", "reader_ready"].indexOf(job.status) >= 0) return importArtifact(data, job, true);
    }).catch(function () {});
  });
})();
