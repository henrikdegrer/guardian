<img src="brand/banner.png" alt="GuitAIr" width="720">

# GuitAIr mockup

The real app has started and lives in [`app/`](../../app/README.md): open **https://henrikdegrer.github.io/guardian/app/** on the iPad. It has the songs, the player and the import from a PDF or photo. The screens below are the design for the rest.

A clickable mockup of the guitar app, designed for an iPad Pro 13" in landscape (1376 × 1032 points). The screens link to each other and most buttons respond. The song player plays sound: the melody tab at the level you pick, or the chords strummed, after a one-bar count-in. The camera, the microphone, the AI and saved progress aren't connected yet, so the photo check and the PDF import show sample results.

37 songs have a tab in five difficulty levels: 21 Christmas carols, 3 famous tunes and 13 of My songs. They are traditional, old enough to be out of copyright, or our own; the tune of Staffan var en stalledräng comes from a sheet marked "trad.", and nobody has compared it with an old print. Three of them are a guitar part rather than the sung melody: the 12-bar blues riff, the riff in E and the picking pattern for House of the Rising Sun. Another 34 songs, still under copyright, are chord charts: the player strums them and shows a picking pattern built from the chord shapes. Their melodies come from a PDF you import, and stay on the iPad. The player can loop any bars, and "Loop the hard part" on the Songs screen starts it on a song's hard bars.

## Open it on the iPad

1. On GitHub, open the repository's **Settings → Pages**. Under *Build and deployment*, set *Source* to **Deploy from a branch**, choose the branch `claude/beautiful-brahmagupta-c5g3xi` and the folder `/docs`, then press **Save**.
2. After a minute or two, open **https://henrikdegrer.github.io/guardian/mockup/** in Safari.
3. For full screen, tap **Share → Add to Home Screen**, then open it from the Home Screen. If you added it before the app was renamed, delete the old icon first so the GuitAIr name and icon show.

## Files

- `*.dc.html`: one file per screen. They were made on a claude.ai design canvas, which has its own runtime.
- `support.js`: a small player that runs the same files in any browser.
- `canvas.json`: the canvas layout.
- `brand/`: the logo (`logo.svg`), the app icon (`app-icon.svg`, and `apple-touch-icon.png` for the Home Screen) and the banner above.
- The songs are written in `tools/melodies/songs.txt` and the chord shapes in `tools/melodies/chords.txt`. The mockup keeps the songs it had: `python3 tools/melodies/build.py` now writes only the songs of the app. To copy the newest songs into the Songs screen and the song player as well, run `python3 tools/melodies/build.py docs/mockup`; the numbers of songs in the texts of the mockup then have to be changed by hand. `tools/melodies/ly2tab.py` turns a LilyPond melody into lines for `songs.txt`.
- `tools/tests/mockup.js` checks every screen in Chromium and retakes the screenshots: `node tools/tests/mockup.js docs/mockup`.
- `screenshots/`: one picture per screen, taken in Chromium.

## Screens

### Today
![Today](screenshots/Main.png)

### Road to Intermediate
![Road to Intermediate](screenshots/Road.png)

### Songs
![Songs](screenshots/Songs.png)

### Christmas songs
![Christmas songs](screenshots/Songs-christmas.png)

### Famous songs, easiest first
![Famous songs](screenshots/Songs-famous.png)

### Melody as tab, difficulty 1–5
![Melody as tab](screenshots/Songs-melody.png)
![Melody at difficulty 5, chord melody](screenshots/Songs-melody-level5.png)
![We Three Kings as tab](screenshots/Songs-melody-carol.png)

### Song player (full screen)
![Song player, melody](screenshots/SongPlay-melody.png)
![Song player, choosing a song](screenshots/SongPlay-songs.png)
![Song player, looping the hard part](screenshots/SongPlay-loop.png)
![Song player, a picking pattern for a chord-only song](screenshots/SongPlay-picking.png)
![Song player, playing: the current note lights up](screenshots/SongPlay-playing.png)
![Song player, difficulty 5](screenshots/SongPlay-level5.png)
![Song player, chords](screenshots/SongPlay-chords.png)

### Add a song from a PDF
![Add a song from a PDF](screenshots/ImportSong.png)

### Photo check
![Photo check](screenshots/PhotoCheck.png)

### Learn: fretting hand
![Learn: fretting hand, step 1](screenshots/Learn.png)
![Learn: fretting hand, step 2](screenshots/Learn-step2.png)

### Practice session (music-stand mode)
![Practice session](screenshots/Session.png)

### Tuner and string check
![Tuner](screenshots/Tuner.png)
![String check](screenshots/Tuner-string-check.png)

### Jam
![Jam](screenshots/Jam.png)

### Coach
![Coach](screenshots/Coach.png)

### Logo
![The GuitAIr logo and app icon](screenshots/Brand.png)
