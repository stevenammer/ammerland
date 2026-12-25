
importScripts("lineart.js");
var session = null;
self.onmessage = function (e) {
  var m = e.data;
  try {
    if (m.type === "load") {
      session = new self.KidLineArt.Session({ data: new Uint8ClampedArray(m.buffer), width: m.width, height: m.height });
      self.postMessage({ type: "loaded", id: m.id });
    } else if (m.type === "render" && session) {
      var ink = session.render(m.params);
      self.postMessage({ type: "ink", id: m.id, ink: ink.buffer, width: session.w, height: session.h }, [ink.buffer]);
    }
  } catch (err) { self.postMessage({ type: "error", id: m.id, message: String(err && err.message || err) }); }
};
