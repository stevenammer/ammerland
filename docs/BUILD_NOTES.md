# Original build notes
Offline Android app built from the family web app's committed files.
Build: `npm ci && npm run build && npx cap sync android && cd android && ./gradlew assembleDebug` (JDK 21).
Test: `node --test test/app.test.mjs` after building.
Left out because they need the home server: videos, family board, shop, needs list, study from photo, book adding.
Family channel (off unless asked for): `CHANNEL=1 npm run build && npx cap sync android && cd android && ./gradlew assembleDebug -PchannelServer=https://NAME`. Without both, the app has no network permission. Server and invites: `channel/server`. Browser walk: `test/channel-browser.mjs`.

## How Do I Spell?
- Word list `overlay/how-spell/words.js` was written by hand for this app; no third-party list or licence.
- Hearing words: the tablet's offline text-to-speech voice. Speaking words: Android's on-device recognizer only (Android 12+), no network fallback, no audio kept. The mic button hides when it is not there.
- Still to check on the tablet: that an offline English voice and on-device English recognition are installed.
- If there is no on-device recognition: Vosk `vosk-model-small-en-us-0.15` (about 40 MB download, Apache 2.0) with the Vosk Android library (Apache 2.0, a few MB more), limited to this word list. Not downloaded; ask first.

## Recorded voices
- `overlay/voices` holds lines made ahead of time on the family laptop with Kokoro v1.0 (weights Apache 2.0; made with kokoro-onnx, MIT). Only the sound is shipped, not the model. The Piper voices also on that laptop were not used: their licences do not suit this.
- `overlay/shared/voice-player.js` plays a recording when the exact words have one and uses the tablet's own voice for everything else.
- More lines: `scripts/voice-lines.mjs`, then `scripts/make-voices.py` (speak, check, pack).
