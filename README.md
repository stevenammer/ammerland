# Ammerland

A dad's Christmas present: an offline Android app for a kid, built over about three days with Claude agents. A walkable 3D room, typing lessons and typing games, study decks, photo-to-coloring-page, dress up, a block world, painted hide and seek, slime, squishies to collect and trade, reading, spelling and a room to make their own.

No ads, no strangers, no internet permission. A grown-up PIN sets play time.

The newest features (3D room, typing, study decks, photo coloring) pass the builder tests but haven't been tried on a tablet yet.

## Run it
    cd app && python3 -m http.server 8000
Open http://localhost:8000 and set a PIN under Grown-ups.

## What's here
| Folder | What |
|---|---|
| `app/` | The built web app, ready to serve |
| `overlay/`, `scripts/` | The source written for this app |
| `android/` | The Android wrapper |
| `channel/`, `films/` | Family sharing and movie features. Built, switched off, not tested on a device |
| `test/` | The builders' tests |
| `docs/STUDY.md` | How it was built and how the agents did, with limits stated |
| `docs/TIMELINE.md` | Every change, in order |

## What isn't here
The app was layered over a private family web app. `scripts/build-www.mjs` expects that source, so rebuilding `app/` from scratch won't work without it. Edit `app/` directly. Some tests need it too.

Also left out: anything about the child or family, the original joke collection (it quotes other people), and quizzes about published books.

Android: copy `app/` to `www/`, then `npm ci && npx cap sync android && cd android && ./gradlew assembleDebug -Plocked` (JDK 21).

## Licences
Code: MIT. Original starter books: CC BY 4.0. Fonts and vendored libraries keep their own licences, beside each one.
