// First on every page of the channel build: the ways out that a content policy doesn't cover are taken away.
for (const name of ['RTCPeerConnection', 'webkitRTCPeerConnection', 'WebTransport']) { try { Object.defineProperty(window, name, { value: undefined }); } catch (e) { /* not in this WebView */ } }
