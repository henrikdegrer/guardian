# MusicAI

A teacher for the guitar and the piano, for the iPad on the music stand. Large music, one thing to do at a time, and nothing to tap while you play.

## Put it on the iPad

1. Open **https://henrikdegrer.github.io/guardian/app/** in Safari.
2. Tap **Share**, then **Add to Home Screen**.
3. Open it from there. It fills the screen, and it works without a connection after the first time.

It needs iPadOS 18.4 or newer. Before that the screen can go dark while you play, and with wireless headphones the light runs ahead of the sound.

A new version comes by itself when you open the app with a connection. If you still see the old one, close the app in the app switcher and open it again. If GuitAIr is already on your Home Screen, it becomes MusicAI and keeps your songs and your place in the lessons. The name under the icon stays the old one until you add the app again; make a backup first, because a new icon can start with an empty storage.

## What it does

- **Guitar or piano.** The switch at the top right changes the instrument. Each one has its own road, its own sessions and its own list of songs, and the app remembers where you were in both.
- **Today.** The next 20 minutes, or 15 at the piano, planned from what you have done: getting ready, something new, an exercise, a song. Or a song that plays from one tap.
- **Road.** All steps from the first sound to whole songs. Each one has pictures of what your hands do, common mistakes with drawings that move from the wrong way to the right way, exercises, songs, and a check at the end. You can read a step without taking it, and you can skip ahead.
- **So far.** Your own numbers over the weeks, for each instrument: sessions, the first and the newest count of every exercise, songs played to the end, and a few first times. You choose how many sessions make a full week.
- **Songs.** Songs with tab or notes, chords and sound, first the ones you can play now. At the piano the list says how to begin a song: with the tune, one low note, two notes or whole chords. A tap anywhere pauses. On pause you find the speed, the level, repeat, the fingers, two buttons for smaller and larger notes, and a full screen of the notes, with the fingers when you want them there.
- **Add a song.** Photograph a sheet and Claude reads it into chords and tab, or into notes for both hands.
- **Settings.** Dark or light, backup, your Claude key, starting over.

The app cannot hear you. It asks how it went.

## Photograph a sheet

You need your own key for Claude: sign in at platform.claude.com, open "API keys", create one and paste it in **Settings**. Every sheet you read is billed to it.

1. **Songs → Add a song → Take a photo.** Hold the iPad upright first, then lower it over the page until the page fills the picture. An iPad that lies flat cannot tell which way is up; the turn button beside the page helps.
2. **Photograph the next page** if there is one, up to 8. Tap a page to see it large. If you can read the small print, Claude can too. The arrow moves a page one place forward.
3. **Read with Claude.** One page takes a minute or two. You can use the rest of the app meanwhile, but keep it open and do not lock the iPad.
4. **Check the song.** Your page stands beside the song. What Claude was not sure about is listed; a tap shows the bar. Play it, correct the title or the speed, and save it.

The pages, and an answer you have not checked yet, stay on the iPad until you save the song or remove the pages. The photos are not added to Photos. If the camera stays black, close the app completely and open it again, or take the photo with the Camera app and use **Choose files**.

## Your data

- Songs, progress, settings and the key are stored in the browser of the device and nowhere else. There is no server.
- **Settings → Make a backup** writes your own songs, your place in the lessons of both instruments, how you left the songs and your fingerings into one file. The key is never in it. Restoring adds to what is there. Backups of GuitAIr, and those from before the piano, still work.
- The app on the Home Screen has its own storage, apart from Safari. Enter the key in the app you opened from the Home Screen.
- Every page published under `henrikdegrer.github.io` shares this storage in Safari and could read the key. Publish only pages you trust there.
- A sheet leaves the device only when you tap Read. It goes to Anthropic with your key. If the model declines a page, Anthropic may pass it to another model; the check names the one that answered. The built page may talk to no other address (the content policy in `vite.config.ts`).

## Work on it

```
cd app
npm install
npm run dev                      # the app at http://localhost:5173
OUT=/tmp/musicai npx vite build  # a build to try, in another folder
npm run build                    # checks the types, then writes ../docs/app, which GitHub Pages serves
```

| Folder | What is in it |
| --- | --- |
| `src/shell` | the three places Today, Road and Songs, and the frame of a session |
| `src/lessons` | the steps (`guitar.ts`, `piano/`), what a session holds (`plan.ts`), how it runs (`day.ts`), its pages (`views/`), and the quick questions: what they ask (`things.ts`), what their pages show (`thingPages.ts`) and what the answers say (`quiz.ts`) |
| `src/piano` | the piano: its songs and their levels, the written notes, the keyboard, its sound |
| `src/stand` | the page of music, the tools on pause, the full screen |
| `src/music` | a song as something to show and play, the sound, the drawings, and `theme.css` with the colours |
| `src/components` | adding a song, checking it, the settings |
| `src/lib` | storage, progress, the chosen instrument (`instrument.ts`), the request to Claude (`claude.ts`) and the form of its answer (`sheet.ts`) |
| `public` | the icons, the manifest, `look.js` (the look before the app has started) and `sw.js` (use without a connection) |

The names in the storage (`guitair.…`) and of the caches (`guitair-…`) are from the time when the app was called GuitAIr. They have to stay, or players lose their songs. What is stored for the piano has the same names with `.piano` at the end.

`python3 tools/melodies/build.py` writes the songs and chord shapes from `tools/melodies/` into `src/data/library.json`.

## Tests

```
node tools/tests/lessons.mjs                    # plays both roads many times, without a browser; with --guitar in half the time
node tools/tests/lessons.mjs --evenings         # writes tools/tests/evenings.json anew when a step of the piano has changed: read what is different in it
node tools/tests/piano-road.mjs                 # checks the words, songs and exercises of the piano's steps
node tools/tests/piano-words.mjs                # holds what the first five steps of the piano say about the notes against the notes
node tools/tests/piano-words-spring.mjs         # the same for steps 7 to 21: the songs that took the place of the carols, and the winter step
node tools/tests/hands.mjs                      # checks the fingers below the music at every moment of every song, and what the piano's steps say about the hand
node tools/tests/band.mjs                       # plays every tune with a clock of its own, looks when the page is told what, and whether the guitar strums every chord of a bar
node tools/tests/quiz.mjs                       # checks the quick questions, and what a session makes of the answers
node tools/tests/tunes.mjs                      # holds the tab of the guitar and the notes of the piano against each other, song by song
node tools/tests/guitar-words.mjs               # holds what the guitar's steps say about their songs against the songs, in winter and outside winter
node tools/tests/look.mjs                       # checks where the colours may stand, that every colour can be read, and the fonts
node tools/tests/tab.mjs                        # works out every page of tab at four sizes: what can be read, and that no name, word or rest gets lost
node tools/tests/app.js                         # drives the built app in Chromium, all parts side by side
APP=/tmp/musicai node tools/tests/app.js songs  # one part, on a build in another folder
```

The parts are the files in `tools/tests/app/`: `import`, `camera` and `songs` (your own songs, the backup, the settings), `offline` (without a connection, and the update from an earlier version), and one each for the lessons, the stand and the places of the app. `piano` reads a sheet for the piano, `piano-shell` has the switch, the piano's sessions, its road and its songs, `piano-tools` its exercises, and `piano-days` what a player notices from one evening to the next. `fingers` has the keys, the neck and the shapes below the music, `full` the same in the full screen, with every song, and `quiz` the quick questions of both instruments.

Claude and the camera are simulated, so the test needs no key and sends nothing. A real camera, a real read and Safari on the iPad have to be tried by hand.
