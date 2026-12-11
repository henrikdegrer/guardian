# GuitAIr app

The real app, first version. Open **https://henrikdegrer.github.io/guardian/app/** in Safari on the iPad, then tap **Share → Add to Home Screen** and open it from there.

## What it does

- **Songs.** Three lists (My songs, Christmas, Famous). A song shows its tab at five levels or its chords, plays with a one-bar count-in, follows the music on the screen, changes tempo, and loops the hard part or any bars you tap. The screen stays on while a song is open.
- **Add a song.** Choose a PDF or a photo of a sheet you have. Claude reads it into chords and tab. You check it, play it, correct the title or tempo, and save it to My songs.
- **Settings.** Your Claude API key, the model that reads sheets, and backup and restore of your songs.

Today, the Road, Jam, the guides, the tuner, the coach and the photo check are not in the app yet. They are still screens in the [mockup](../docs/mockup/README.md).

## Your key and your songs

- The API key and your songs are stored in the browser on the device and nowhere else. The key is never part of a backup file.
- The app on the Home Screen has its own storage, separate from Safari. Enter the key in the app you opened from the Home Screen.
- Browser storage is shared by every page on `henrikdegrer.github.io`, so any other site published under that address could read the key. Publish only pages you trust there.
- A file leaves the device only when you press **Read with Claude**. It goes to Anthropic with your key, and the read is billed to that key.
- If the model declines a page, Anthropic may pass the request to another model it recommends. The review screen names the model that answered.
- The built page may connect only to Anthropic (a content security policy in `index.html`).

## Work on it

```
cd app
npm install
npm run dev      # the app at http://localhost:5173
npm run build    # type-checks, then writes ../docs/app, which GitHub Pages serves
cd .. && node tools/tests/app.js
```

- The songs and chord shapes are written in `tools/melodies/`. `python3 tools/melodies/build.py` writes them to `src/data/library.json` (and into the mockup).
- `src/lib/engine.ts` turns a song into the tab at a level, the picking pattern and the loop. `src/lib/audio.ts` makes the sound. `src/lib/claude.ts` and `src/lib/sheet.ts` hold the request to Claude and the form of its answer. `src/lib/store.ts` keeps songs and settings on the device.
- `public/sw.js` stores the built files on the device so the app opens without a connection. The build writes the list of files into it.

## What is tested

`tools/tests/app.js` drives the built app in Chromium: every song at two widths, sound, the loop, the key, an import from a picture and from a PDF, what happens when a read fails, backup and restore, and opening the app with the server gone.

Claude is simulated in that test, so it needs no key and sends nothing. Two things are therefore not covered yet: a real read by Claude, and Safari on the iPad.
