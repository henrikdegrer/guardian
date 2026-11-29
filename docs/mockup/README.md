<img src="brand/banner.png" alt="GuitAIr" width="720">

# GuitAIr mockup

A clickable mockup of the guitar app, designed for an iPad Pro 13" in landscape (1376 × 1032 points). The screens link to each other and most buttons respond. The song player plays sound: the melody tab at the level you pick, or the chords strummed, after a one-bar count-in. The camera, the microphone, the AI and saved progress aren't connected yet, so the photo check and the PDF import show sample results.

18 songs have a tab in five difficulty levels: 11 Christmas carols and 7 of My songs, all of them free to share. Two of them are a guitar part rather than the sung melody: the 12-bar blues riff and the picking pattern for House of the Rising Sun. Songs still under copyright come as chord charts; their melodies come from a PDF you import, and stay on the iPad.

## Open it on the iPad

1. On GitHub, open the repository's **Settings → Pages**. Under *Build and deployment*, set *Source* to **Deploy from a branch**, choose the branch `claude/beautiful-brahmagupta-c5g3xi` and the folder `/docs`, then press **Save**.
2. After a minute or two, open **https://henrikdegrer.github.io/guardian/mockup/** in Safari.
3. For full screen, tap **Share → Add to Home Screen**, then open it from the Home Screen. If you added it before the app was renamed, delete the old icon first so the GuitAIr name and icon show.

## Files

- `*.dc.html`: one file per screen. They were made on a claude.ai design canvas, which has its own runtime.
- `support.js`: a small player that runs the same files in any browser.
- `canvas.json`: the canvas layout.
- `brand/`: the logo (`logo.svg`), the app icon (`app-icon.svg`, and `apple-touch-icon.png` for the Home Screen) and the banner above.
- The melody tabs are written in `tools/melodies/songs.txt`. Run `python3 tools/melodies/build.py` to copy them into the Songs screen and the song player.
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
![Song player, choosing one of the 18 songs](screenshots/SongPlay-songs.png)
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
