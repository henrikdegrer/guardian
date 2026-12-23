# GuitAIr app

The real app. Open **https://henrikdegrer.github.io/guardian/app/** in Safari on the iPad, then tap **Share → Add to Home Screen** and open it from there.

## What it does

- **Songs.** Three lists (My songs, Christmas, Famous). A song shows its tab at five levels or its chords, with three ways to strum: once a chord, every beat, or the pattern. It plays with a one-bar count-in, follows the music on the screen, changes tempo, and loops the hard part or any bars you tap. The screen stays on while a song is open. Where a chart fits a record, the song names the record and the capo.
- **Add a song.** Photograph the pages of a sheet with the iPad, or choose pictures or a PDF you have. Claude reads them into chords and tab. You check the result against your pages, play it, correct the title or tempo, and save it to My songs.
- **Settings.** Your Claude API key, the model that reads sheets, and backup and restore of your songs.

Today, the Road, Jam, the guides, the tuner, the coach and the photo check are not in the app yet. They are still screens in the [mockup](../docs/mockup/README.md).

## Photographing a sheet

1. **Add a song → Take a photo.** Hold the iPad upright first, then lower it over the page until the page fills the picture. An iPad that lies flat can't tell which way is up, so a page may come out sideways; the turn button under the page fixes that.
2. **Photograph the next page** for a longer song, up to 8 pages. The arrow moves a page forward, and a tap shows it large, so you can see whether the small print is sharp.
3. **Read with Claude.** One page can take a minute or two, several pages some minutes. You can use the other screens meanwhile, but keep the app open.

The photos are not saved in Photos. The app keeps the pages, and an answer you haven't checked yet, until you save the song or remove the pages, also if you close the app in between.

If the camera stays black, use the app in full screen, or close it completely and open it again. You can always take the photo with the Camera app and pick it with **Choose a PDF or pictures**.

## Your key and your songs

- The API key, your pages and your songs are stored in the browser on the device and nowhere else. The key is never part of a backup file.
- The app on the Home Screen has its own storage, separate from Safari. Enter the key in the app you opened from the Home Screen.
- Browser storage is shared by every page on `henrikdegrer.github.io`, so any other site published under that address could read the key. Publish only pages you trust there.
- Pages leave the device only when you press **Read with Claude**. They go to Anthropic with your key, and the read is billed to that key.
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
- `src/lib/engine.ts` turns a song into the tab at a level, the picking pattern and the loop. `src/lib/strum.ts` turns a chord and a pattern into strokes. `src/lib/audio.ts` makes the sound, also in Silent Mode. `src/lib/claude.ts` and `src/lib/sheet.ts` hold the request to Claude and the form of its answer. `src/lib/store.ts` keeps songs and settings on the device.
- `src/lib/files.ts` gets a photo, picture or PDF ready to send, `src/lib/pages.ts` holds the pages in order, and `src/lib/draft.ts` keeps them on the device until the song is saved. `src/components/PageStrip.tsx` shows them.
- `public/sw.js` stores the built files on the device so the app opens without a connection. The build writes the list of files into it.

## What is tested

`tools/tests/app.js` drives the built app in Chromium, in parts that run side by side (`node tools/tests/app.js camera` runs one of them):

- `songs` and `layout`: the lists, the tab, sound, the loop, and every song at two widths
- `import`: the key, a song from a picture and from a PDF, what happens when a read fails, backup and restore
- `camera`: the camera button, several pages, turning and moving them, and what is sent to Claude
- `offline`: opening the app with the server gone

Claude and the camera are simulated in that test, so it needs no key and sends nothing. Three things are therefore not covered yet: a real read by Claude, a real camera, and Safari on the iPad.
