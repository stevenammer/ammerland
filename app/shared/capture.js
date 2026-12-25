
(function () {
  "use strict";
  if (window.__kidCaptureLoaded) return;
  window.__kidCaptureLoaded = true;
  var DRAFT = "kid.capture.draft.v1";
  var JOURNAL = "kid.journal.entries.v1";

  function safeGet(key) { try { return localStorage.getItem(key); } catch (_) { return null; } }
  function safePut(key, value) { try { localStorage.setItem(key, value); return true; } catch (_) { return false; } }

  window.KidCapture = window.KidCapture || {};
  window.KidCapture.attachVoice = function (button, onText, onStatus, onStart) {
    var recorder = null, chunks = [], stream = null, busy = false, recordingTimer = null, voiceContext;
    function status(message) { if (onStatus) onStatus(message); }
    function releaseCapture() {
      clearTimeout(recordingTimer); recordingTimer = null;
      if (stream) stream.getTracks().forEach(function (track) { track.stop(); });
      stream = null; recorder = null; chunks = [];
    }
    function reset() {
      releaseCapture(); busy = false; voiceContext = undefined;
      button.disabled = false; button.textContent = "🎙️ Talk";
      button.setAttribute("aria-pressed", "false");
    }
    function finishRequest() {
      busy = false; button.disabled = false;
      button.textContent = "🎙️ Talk"; button.setAttribute("aria-pressed", "false");
    }
    button.addEventListener("click", async function () {
      if (busy && recorder && recorder.state === "recording") {
        status("Sending your recording to the family computer to turn it into words…"); recorder.stop(); return;
      }
      if (busy) return;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
        status("Voice input is unavailable here. You can type your words instead."); return;
      }
      busy = true;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        recorder = new MediaRecorder(stream);
        chunks = [];
        recorder.addEventListener("dataavailable", function (event) { if (event.data && event.data.size) chunks.push(event.data); });
        recorder.addEventListener("stop", async function () {
          var type = recorder && recorder.mimeType || "audio/webm";
          var blob = new Blob(chunks, { type: type });
          releaseCapture();
          if (!blob.size) { reset(); status("I didn't hear anything. You can try again or type."); return; }
          button.disabled = true; button.textContent = "⌛ Working…";
          button.setAttribute("aria-pressed", "true");
          var body = new FormData(); body.append("audio", blob, "note.webm");
          try {
            var response = await fetch("/api/local-stt", { method: "POST", body: body, credentials: "same-origin" });
            if (!response.ok) throw new Error("unavailable");
            var result = await response.json();
            if (!result || typeof result.text !== "string" || !result.text.trim()) throw new Error("empty");
            var feedback = onText(result.text.trim(), voiceContext);
            status(typeof feedback === "string" && feedback ? feedback : "Words added to your draft. You can edit them.");
          } catch (_) { status("Voice typing isn't ready right now. Your draft is safe; you can type instead."); }
          finally { voiceContext = undefined; finishRequest(); }
        });
        recorder.addEventListener("error", function () { reset(); status("Voice typing stopped. Your saved draft is safe; you can type instead."); });
        recorder.start();
        if (typeof onStart === "function") voiceContext = onStart();
        button.textContent = "⏹ Stop"; button.setAttribute("aria-pressed", "true");
        status("Listening. Stop sends this recording to the family computer. It stops automatically after 30 seconds.");
        recordingTimer = setTimeout(function () {
          if (recorder && recorder.state === "recording") {
            status("30 seconds is up. Sending your recording to the family computer now."); recorder.stop();
          }
        }, 29_000);
      } catch (_) {
        reset(); status("Microphone unavailable. You can type your words instead.");
      }
    });
  };

  function mount() {
    if (document.getElementById("kid-capture-host")) return;
    var host = document.createElement("div"); host.id = "kid-capture-host";
    var shadow = host.attachShadow({ mode: "open" });
    shadow.innerHTML = "<style>" +
      "*{box-sizing:border-box;font-family:system-ui,sans-serif}button{font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}" +
      ".take{position:fixed;left:max(10px,env(safe-area-inset-left));bottom:max(10px,env(safe-area-inset-bottom));z-index:2147483001;width:calc(50vw - 16px);max-width:300px;min-height:54px;padding:7px 10px;border:2px solid #fff;border-radius:18px;background:linear-gradient(135deg,#7350ff,#ff5f9f);color:#fff;font-size:clamp(13px,4vw,17px);font-weight:800;box-shadow:0 4px 14px #321c6366;white-space:nowrap}" +
      ".take:active{transform:scale(.97)}.scrim{position:fixed;inset:0;background:#241a3dcc;z-index:2147483100;display:none}" +
      ":host(.keyboard) .take{display:none}:host(.tool-open) .take{display:none}" +
      ".sheet{position:fixed;z-index:2147483101;left:0;right:0;bottom:var(--kid-viewport-bottom,0px);max-height:min(92dvh,var(--kid-visible-height,92dvh));overflow:auto;overscroll-behavior:contain;background:#fffaf2;color:#29233b;border-radius:24px 24px 0 0;padding:14px 16px max(22px,env(safe-area-inset-bottom));box-shadow:0 -8px 30px #241a3d55;display:none}" +
      ".open .scrim,.open .sheet{display:block}.top{display:flex;align-items:center;gap:8px}.top h2{flex:1;margin:0;font-size:22px;color:#38245c}.x{width:46px;height:46px;border:0;border-radius:50%;background:#eee5fa;color:#38245c;font-size:24px}" +
      ".hint{margin:8px 0;color:#5b5270;font-size:15px}.voice{min-height:48px;padding:8px 14px;border:2px solid #38245c;border-radius:14px;background:#7350ff;color:white;font-size:16px;font-weight:800}.status{min-height:24px;margin:7px 0;color:#5b5270;font-size:14px}" +
      "textarea{display:block;width:100%;min-height:180px;max-height:45vh;resize:vertical;padding:12px;border:3px solid #d9c9f4;border-radius:14px;background:white;color:#29233b;font:18px/1.45 system-ui,sans-serif}" +
      ".save{width:100%;min-height:52px;margin-top:12px;border:0;border-radius:15px;background:#45a85c;color:white;font-size:17px;font-weight:800}.saved{min-height:20px;margin-top:8px;color:#4b6c4c;font-size:14px}" +
      "@media(min-width:700px){.take{left:calc(50% - 324px);bottom:14px;width:300px}.sheet{left:50%;right:auto;bottom:50%;transform:translate(-50%,50%);width:min(600px,92vw);max-height:88vh;border-radius:24px}:host(.keyboard) .sheet{left:0;right:0;bottom:var(--kid-viewport-bottom,0px);transform:none;width:100%;max-height:min(92vh,var(--kid-visible-height,92vh));border-radius:24px 24px 0 0}}" +
      "@media(max-width:350px){.take{font-size:13px;padding-inline:5px}}" +
      "@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important}}" +
      ":host(.portal) .take{position:static;width:100%;max-width:none;left:auto;bottom:auto}" +
      "</style><button class='take' type='button'>📝 Take a note</button><div class='wrap'><div class='scrim'></div><section class='sheet' role='dialog' aria-modal='true' aria-label='Take a note'><div class='top'><h2>📝 Take a note</h2><button class='x' type='button' aria-label='Close'>×</button></div><p class='hint'>Typed notes stay as a draft in this browser. If you talk, your recording is sent to the family computer when you tap Stop or after 30 seconds so it can turn your voice into words. The words come back here as a draft. Add them to your journal when you're ready.</p><button class='voice' type='button' aria-pressed='false'>🎙️ Talk</button><p class='status' aria-live='polite'>Tap Talk to say your note. Typing works anytime.</p><textarea maxlength='600' aria-label='Your note' placeholder='Write anything you want to remember…'></textarea><button class='save' type='button'>Save to my journal</button><div class='saved' role='status' aria-live='polite'></div></section></div>";
    var portalTools = document.getElementById("portalTools");
    if (portalTools) host.classList.add("portal");
    (portalTools || document.documentElement).appendChild(host);
    var q = function (s) { return shadow.querySelector(s); };
    var wrap = q(".wrap"), area = q("textarea"), saved = q(".saved"), status = q(".status");
    function fitVisibleViewport() {
      var viewport = window.visualViewport;
      if (!viewport) return;
      host.style.setProperty("--kid-visible-height", viewport.height + "px");
      host.style.setProperty("--kid-viewport-bottom", Math.max(0, window.innerHeight - viewport.offsetTop - viewport.height) + "px");
    }
    fitVisibleViewport();
    if (window.visualViewport) { window.visualViewport.addEventListener("resize", fitVisibleViewport); window.visualViewport.addEventListener("scroll", fitVisibleViewport); }
    function persistDraft() {
      var ok = safePut(DRAFT, area.value);
      if (ok) saved.textContent = area.value ? "Draft saved on this device." : "";
      else saved.textContent = "This browser couldn't save the draft. Copy your words before closing this note.";
      return ok;
    }
    function open() {
      area.value = safeGet(DRAFT) || "";
      saved.textContent = area.value ? "Draft saved on this device." : "";
      status.textContent = "Tap Talk to say your note. Typing works anytime.";
      wrap.classList.add("open");
      document.dispatchEvent(new CustomEvent("kid:tool-open", {detail:true}));
      setTimeout(function () { area.focus(); area.scrollIntoView({ block: "nearest" }); }, 60);
    }
    window.KidCapture.openNote = open;
    function close() { if (!area.value || persistDraft()) { wrap.classList.remove("open"); document.dispatchEvent(new CustomEvent("kid:tool-open", {detail:false})); } }
    area.addEventListener("input", persistDraft);
    q(".take").addEventListener("click", open);
    q(".x").addEventListener("click", close);
    q(".scrim").addEventListener("click", close);
    document.addEventListener("keydown", function (event) { if (event.key === "Escape") close(); });
    q(".save").addEventListener("click", function () {
      var text = area.value.trim();
      if (!text) { status.textContent = "Write or say a little something first."; area.focus(); return; }
      var entries;
      try { entries = JSON.parse(safeGet(JOURNAL) || "[]"); } catch (_) { entries = []; }
      if (!Array.isArray(entries)) entries = [];
      var id = window.crypto && crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random();
      entries.push({ id: id, text: text.slice(0, 600), createdAt: new Date().toISOString() });
      if (!safePut(JOURNAL, JSON.stringify(entries))) {
        status.textContent = "Couldn't save to your journal. Your draft is still here; copy it before closing."; return;
      }
      try { localStorage.removeItem(DRAFT); } catch (_) {}
      wrap.classList.remove("open");
      document.dispatchEvent(new CustomEvent("kid:tool-open", {detail:false}));
      window.dispatchEvent(new CustomEvent("kid:journal-updated"));
    });
    window.KidCapture.attachVoice(q(".voice"), function (text) {
      var before = area.value;
      var spacer = before && !/\s$/.test(before) ? " " : "";
      area.value = before + spacer + text;
      area.setSelectionRange(area.value.length, area.value.length); persistDraft(); area.focus();
    }, function (message) { status.textContent = message; });
    document.addEventListener("focusin", function (event) {
      var target = event.composedPath ? event.composedPath()[0] : event.target;
      host.classList.toggle("keyboard", !!(target && /^(INPUT|TEXTAREA)$/.test(target.tagName || "")));
    }, true);
    document.addEventListener("focusout", function () { setTimeout(function () {
      var active = document.activeElement;
      while (active && active.shadowRoot && active.shadowRoot.activeElement) active = active.shadowRoot.activeElement;
      host.classList.toggle("keyboard", !!(active && /^(INPUT|TEXTAREA)$/.test(active.tagName || "")));
    }, 120); }, true);
    document.addEventListener("kid:tool-open", function (event) { host.classList.toggle("tool-open", !!event.detail); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
