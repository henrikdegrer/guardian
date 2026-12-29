<img src="mockup/brand/banner.png" alt="GuitAIr" width="560">

# GuitAIr — guitar learning app: plan

*Draft 6, for review. The app is called **GuitAIr**; in the logo "AI" is bold and amber. The repository keeps its old name, `guardian`, so the web address stays the same. Open questions are at the end. The clickable mockup is in [mockup/](mockup/README.md); the real app has started in [app/](../app/README.md).*

**Player:** right-handed, between beginner and intermediate, may have some beginner habits. Plays both acoustic and electric, about 3 × 20 minutes a week. Wants to play melodies from tab as well as chords.
**Goal:** become a solid intermediate player. Advanced stays optional.
**Device:** iPad Pro 13" in landscape (1376 × 1032 pt), installed to the Home Screen. Portrait and Split View still work.

### What changed in draft 2, and why

Draft 1 was strong on structure and measurement but leaned towards drills and tests, with only about a quarter of each session spent playing music. That's the most common way adult learners lose motivation, so draft 2 makes these changes:

- **Songs at the centre.** You pick songs you love, and drills exist to unlock them. More than half of each session is playing music.
- **The road ends at your goal.** There are 8 levels to intermediate, with a concrete finish line. Advanced is hidden unless the goal changes.
- **Fun from day one.** The first launch is a jam over a backing track, not a 15-minute test. The technique audit is spread over the first week as 1-minute checks.
- **One habit at a time,** framed positively. At most 1–2 habits are active.
- **The mic is a helper, not a judge.** Tolerances are generous, and you can override it ("the app got it wrong").
- **Jam mode early.** There's simple improvisation from Level 2, and free play counts as practice.
- **A weekly goal instead of a fragile daily streak.** A 5-minute "short day" also counts.
- **Choice.** Pick your song, swap an exercise, and choose which guitar you're playing today.
- **Honest progress bars.** Only passed skills move the bars, and your best results show inside each skill.

### Added in draft 3

- **Christmas songs:** a collection of six carols, all using chords you already know.
- **Melodies with tab:** every song can have a melody part next to its chords, shown as tab with the words under the notes, in five difficulty levels you pick per song.
- **A full-screen song player** that shows a whole song's tab or chord chart at once, plus more tab on the Songs screen itself.
- **No copyright limits in your personal version** (section 2).
- **Weekly goal of 3 × 20 minutes,** with the time estimates adjusted to match.
- **The mockup is in the repo,** with screenshots, so it can open full screen on the iPad.
- **Ideas for more Claude API features** (section 11), still to decide.

### Added in draft 4

- **New name and logo:** GuitAIr. The logo is an amber guitar pick with a spark for the AI, on a dark tile with six tab lines. The same picture is the Home Screen icon.
- **A bigger song library:** 33 Christmas songs and 25 famous songs, easiest first, each with the chords it needs, chord shapes, strum, capo and the hard part (section 2).
- **Photo check and PDF import** are the first Claude features (section 11), with two new screens.

### Added in draft 5

- **The real app has started.** Open https://henrikdegrer.github.io/guardian/app/ on the iPad and add it to the Home Screen. The first version has:
  - the menu, and offline use once the app has been opened;
  - Songs: the three lists, the tab at five levels, chord shapes and charts, sound with a count-in, a tempo control, and a loop that starts on the hard part;
  - Add a song from a PDF or photo: Claude reads the page with your own API key into chords and tab, you check it and play it, and it is saved on the iPad only;
  - Settings: the API key, the model, and backup and restore of your songs.
- **Not in the app yet:** Today, the Road, Jam, the guides, the tuner, the coach and the photo check. They are still mockup screens.
- **15 more chord shapes** (Am7, Cadd9, F#m, Bb and others), so that songs you add show a chord box more often.

### Added in draft 6

- **Add a song with the camera.** Photograph the pages of a sheet in the app, up to 8 for one song. Turn a page that came out sideways, look at it large, and compare it with what Claude found. The pages stay on the iPad until the song is saved.

---

## 1. Principles

1. **Music first.** Every skill is there to get you playing songs. Sessions are at least 50 % songs and jamming.
2. **Technique without nagging.** Work on one habit at a time, with clear drawings and a short drill.
3. **Measure where it helps.** The mic checks tuning, strings that ring, notes and timing, and you can always override it.
4. **Small, steady steps.** A weekly goal (default: 3 sessions of 20 minutes), sessions of 5 to 45 minutes, and no streak to lose. Optional 5-minute short days in between count as a bonus.
5. **Always know where you are.** One road to intermediate, with a clear finish line.
6. **Built for playing, not tapping.** The iPad sits on a stand 60–80 cm away, so text and diagrams are big and buttons are large. Timers and the mic move you forward, and the screen stays awake.

---

## 2. The core loop: songs first

1. **Pick a song** you love, or a built-in traditional one.
2. The app works out **what the song needs**: its chords, chord changes, strum pattern and tempo. It shows a **readiness meter**, for example "80 % ready: C ↔ G changes 34/40 a minute, tempo 84/100 bpm".
3. **Short targeted drills** close the gaps: loop the hard bars slowly, do one-minute changes on the hard pair, and use a tempo ladder.
4. **Play it:** along with a backing track (drums + bass), or along with the original recording. For the original, you play it on Spotify or YouTube and the chord chart scrolls in time after you tap in the tempo.
5. **Record a take.** Once a month you compare "then vs now".
6. **"By heart" songs** go into your repertoire and come back for occasional review.

**Melodies too.** A song can have a melody part as well as chords. The Songs screen switches between the chord chart and the melody as tab, with the words under the notes to show the rhythm. The app can play the melody so you hear how it goes, and the mic follows each note as you play; single notes are easy for it to hear. Every melody comes in **five difficulty levels**, chosen per song:

1. The main notes only; the app plays the rest.
2. The whole melody in open position.
3. The melody plus a bass note for each chord of a bar.
4. The melody higher up the neck, an octave up where it fits.
5. Chord melody, with the chords under the melody.

The app builds levels 1, 3, 4 and 5 from the level 2 tab and the chord chart.

**Any song you like.** In your personal version nothing is off limits. You can add any song as chords or tab by typing it in, importing a photo or PDF of a tab you own, or letting the coach draft the chords. Your songs stay on your iPad. Only the songs that ship inside the app stay traditional or public domain, because they also end up in the public repo; a public version of the app would need licensed songs.

**Built-in shelves, easiest first:**

- **Christmas (33 songs):** traditional carols such as Silent Night, Jingle Bells, O Christmas Tree, Deck the Halls and Joy to the World, six Swedish ones, plus well-known pop songs such as Rudolph, Feliz Navidad, Last Christmas, Fairytale of New York and All I Want for Christmas Is You.
- **Famous (61 songs):** easy, fun songs such as Knockin' on Heaven's Door, Horse with No Name, Stand By Me, Bad Moon Rising, Three Little Birds, Country Roads, Wonderwall, Let It Be and Wish You Were Here, and tunes that everybody knows, such as Gubben Noak, Morning Mood, Brahms' Lullaby, Swan Lake and The Entertainer.

Each song shows the chords it needs, with the new ones marked; chord diagrams; the strum; the capo; and the hard part to loop. Songs still under copyright come as chord charts only, with no lyrics or melody tab, because the repo is public. To get the full tab for your own copy, import your sheet from a PDF; it stays on your iPad.

**Tabs (74 songs):** 21 carols (Silent Night, Jingle Bells, O Christmas Tree, Up on the Housetop, Away in a Manger, I Saw Three Ships, We Wish You a Merry Christmas, Deck the Halls, Joy to the World, O Come All Ye Faithful, Angels We Have Heard on High, O Little Town of Bethlehem, God Rest Ye Merry Gentlemen, We Three Kings, Ding Dong Merrily on High, Räven raskar över isen, Nu är det jul igen, Sankta Lucia, Nu tändas tusen juleljus, Hej tomtegubbar, Staffan var en stalledräng), 39 famous tunes (When the Saints Go Marching In, Vem kan segla förutan vind, Für Elise, the eleven easy ones for the first steps: Gubben Noak, Largo from the New World, Mary Had a Little Lamb, Imse vimse spindel, Big Ben, Vi äro musikanter, Små grodorna, Can-can, Morning Mood, Old MacDonald Had a Farm and Spring from The Four Seasons, thirteen classical tunes, hymns and folk songs for the later steps of the piano: Blott en dag, My Bonnie, Brahms' Lullaby, In the Hall of the Mountain King, Pachelbel's Canon, Tryggare kan ingen vara, Den blomstertid nu kommer, Vintern rasat, La donna è mobile, O store Gud, Greensleeves, Vårvindar friska and Morning Has Broken, and twelve classical tunes and old hits: Swan Lake, Habanera, Toreador Song, Eine kleine Nachtmusik, William Tell Overture, Minuet in G, The Blue Danube, The Entertainer, Daisy Bell, La cumparsita, Dark Eyes and Spanish Romance) and 14 of My songs (Ode to Joy, Scarborough Fair, Amazing Grace, Oh! Susanna, Drunken Sailor, Twinkle Twinkle, Happy Birthday, Frère Jacques, Aura Lea, Auld Lang Syne, a 12-bar blues riff, a riff in E, a bass walk in C that was written for the lessons, and the fingerpicking pattern for House of the Rising Sun). Each has the words under the notes, where it has words that are free (the German ones of The Blue Danube and the Russian ones of Dark Eyes are left out), a chord chart that matches it bar by bar, and a pickup where the song starts before bar 1. Most follow published public-domain scores; the sources of the easy tunes, of these thirteen and of these twelve stand at the top of `songs.txt`; Oh! Susanna, Up on the Housetop, Nu tändas tusen juleljus, Hej tomtegubbar, Staffan var en stalledräng and the House of the Rising Sun pattern follow sheets you supplied. House of the Rising Sun's sung melody isn't included: the version with it is a copyrighted arrangement, so it belongs in the PDF import.

**Chord charts (34 songs):** every song still under copyright that has chords gets the main part as a bar-by-bar chart, simplified and written from memory, so check it against a recording. The player strums it and builds a picking pattern from the chord shapes (thumb on the bass note, fingers on strings 3, 2 and 1).

**Loop:** the player loops any bars; tap one bar for the start and another for the end. "Loop the hard part" on the Songs screen opens the player with the song's hard bars looping.

All songs live in `tools/melodies/songs.txt` and the chord shapes in `tools/melodies/chords.txt`; a small script builds them into the screens and into the app.

---

## 3. The Road: progress to intermediate

### Structure

There are 4 stages with 2 levels each, so 8 levels. Each level has 6–7 skills, and each skill has a checkpoint. Advanced (2 more levels) is hidden as "beyond your goal".

| Stage | Levels | Rough time at 3 × 20 min a week* |
|---|---|---|
| Foundations | L1 Set-up · L2 First chords & first jam | 2–4 months |
| Beginner | L3 Core open chords · L4 Rhythm & songs | 6–12 months |
| Improver | L5 Barre & power chords · L6 Lead & fingerpicking | 1–2 years |
| Intermediate | L7 Fretboard & theory · L8 Musicality | 1–2 years |

\*Very rough, and it varies a lot from person to person. From where you are now, expect roughly 2–4 years at 3 × 20 minutes a week. Short extra days, even 5 minutes of chord changes or a melody, shorten that noticeably, because frequent practice beats long practice for hand skills.

### The finish line: you're intermediate when you can

- play open and barre chords cleanly and in time
- strum and fingerpick steadily with a metronome
- play 10 songs by heart
- learn a new song from a chord chart on your own
- improvise over a blues or rock backing track
- name the notes on strings 6 and 5, and know which chords belong to a key

### Bars

- **Journey bar** (in the sidebar on every screen, and large on Today and Road): it's split into the 4 stages, with a "you are here" marker and a goal flag at the end. It reads like "43 %".
- **Level nodes** on the Road screen: 8 stops along a line, coloured by state: done, started, current, or not started.
- **Level bar:** shows the skills passed in the selected level.
- **Only passed skills move the bars.** Partial progress shows on each skill as your best result against the target (for example "76 / 80 bpm"), so the bars stay honest.
- **Soft gates:** you can open and practise any level. The daily session focuses on your current level, plus any open habit from earlier levels.
- **Review:** passed skills come back after roughly 1, 3 and 8 weeks. Failing a review marks the skill "rusty" but doesn't lower the bar.

### Checkpoint types

| Type | Examples |
|---|---|
| Mic (automatic) | tuning, every string of a chord rings, notes, timing against the metronome, changes per minute counted from strums, a bend reaching its pitch |
| Self-check | posture, pick grip, thumb position (checklist + mirror view) |
| Quiz | string names, tab reading, notes on the neck, keys |
| Coach | improvising: the app measures and the coach gives feedback |

---

## 4. Curriculum: 8 levels

Targets are first proposals.

**L1 Set-up** (7 skills): tuning (all strings within ±5 cents in under 2 min) · posture · pick grip · thumb and fingertips · fret walk (frets 1–4 on every string, each note clean) · chord diagrams and tab (quiz) · light pressure.

**L2 First chords & first jam** (6): Em, Am · E, A, D (string check) · steady downstrokes (70 bpm, 80 % within ±60 ms) · changes 20/min · **first jam: 3 notes over a backing track** · first song.

**L3 Core open chords** (6): G (3- and 4-finger), C, Dm · changes 30/min · anchor fingers (Am↔C, G↔D) · down-up strumming with a hand that never stops · keeping the rhythm through changes · a song with 4 chords.

**L4 Rhythm & songs** (7): D-DU-UDU at 80 bpm · accents and muted strums · 7th chords · changes 40/min · a riff from tab · capo and keys (quiz) · two songs with two different patterns.

**L5 Barre & power chords** (6): power chords (best on electric) · palm muting · F in three steps (Fmaj7 → small F → full barre) · Bm · barre chord changes 30/min · a song with F and Bm.

**L6 Lead & fingerpicking** (7): alternate picking · minor pentatonic box 1 · hammer-ons and slides · bends and vibrato (electric) · fingerpicking patterns (acoustic) · 16th-note strumming · 12-bar blues.

**L7 Fretboard & theory** (6): notes on strings 6 and 5 (20 correct in 60 s) · movable barre chords · major scale, one position · keys and chord families (I–IV–V–vi) · pentatonic boxes 1–2 · Travis picking.

**L8 Musicality** (6): improvise for 2 minutes (coach feedback) · sus, add9, maj7 and m7 chords · ear training (intervals, major vs minor) · a melody by ear · groove with a drum loop · **10 songs by heart**.

**Melody track**, running alongside the levels: L2 the Jingle Bells chorus on two strings · L3 Silent Night in open position · L4 melodies from tab with rhythm · L6 melodies higher up the neck · L8 a melody by ear.

**Beyond your goal (hidden):** L9 Fretboard mastery (CAGED, triads, modes, 16ths at 100 bpm) · L10 Style & performance.

---

## 5. The first week

- **First launch, under 2 minutes to music:** choose your guitars and goal, tune, then jam over a backing track with 3 notes.
- **Days 1–7:** each session ends with one 1-minute check (posture, pick grip, thumb, a string check on a few chords, one-minute changes, strumming timing). This places you on the road without a big test.
- **The result:** skills you already have are passed. You get at most 1–2 habits to work on, framed as "one habit at a time".

---

## 6. Today: the daily session

| Length | Content |
|---|---|
| **5 min, a short day** | 1 min warm-up + 4 min playing your song. It still counts. |
| **20 min (default)** | 2 warm-up (often a melody from tab) · 5 focus (a drill for your song or current skill) · 8 your song · 3 jam · 2 quick check (your habit or a review) |
| **30 min** | 3 warm-up · 5 focus · 5 rhythm/technique · 10 your song · 5 jam · 2 quick check |

- Songs and jamming make up 50–80 % of every session.
- You choose which guitar you're playing today. Blocks and tips adapt: strumming and songs suit the acoustic; riffs, lead, bends and palm muting suit the electric.
- **The session player runs in music-stand mode:** full screen, big diagrams, a mic indicator, metronome beats, and timers that move you on automatically. Tap anywhere to pause. The screen stays awake.
- **Weekly goal:** 3 sessions of 20 minutes by default, with no daily streak. A 5-minute short day in between is a bonus.

---

## 7. Jam

- **Backing tracks** in A or A minor (folk strum, blues shuffle, slow rock, funk), all playable with the same notes.
- **"Notes that sound good here"** on a fretboard view: a starter mode with 3 notes, then the full pentatonic box. The home note (A) is highlighted.
- **Short tips:** start with one note, leave space, end on the home note, and slide to a dot if a note sounds wrong.
- Jam time counts towards the weekly goal, and you can record your jams.

---

## 8. Technique guides & illustrations

Each guide has the same format: why it matters, 3–6 illustrated steps with "do this" and "common mistake" drawn side by side, a self-check (optionally with the mirror view), a 2-minute drill and a checkpoint.

Guides cover holding the guitar (sitting, and standing with a strap), pick grip, strumming, fretting hand, chord changes, barre chords, single-note picking, fingerpicking, muting and palm muting, bends and vibrato, healthy playing, and your guitar's setup. For each guide, the key points are as in draft 1. For example, for the fretting hand: thumb behind the neck, arched fingers on the tips, just behind the fret wire, and the least pressure that sounds clean.

**Illustration style**
- Clean vector drawings with simplified hands in a neutral tone.
- **Three viewpoints:** the neck seen end-on (for thumb, palm, arch and muting), "as you see it" (looking down at the neck, low E on top), and standard chord diagrams.
- Finger colours are the same everywhere: 1 blue, 2 green, 3 amber, 4 purple. Fingers are also numbered.
- Moving shapes are outlined; for example, in C ↔ G, fingers 2 and 3 keep their shape and move over one string.
- **Mirror view:** the front camera with the checklist laid over the image.
- Later: attach your own photos or clips.

---

## 9. Common mistakes, what's hard, exercises

The tables in draft 1 still apply: 16 common mistakes with symptom, fix and drill; the 10 things students find hardest; and the exercise library. They feed the first-week checks, the troubleshooter and the coach. Key exercises: one-minute changes, string check, fret walk, minimum pressure, air changes, strumming ladder, muted strums, the open-string change, the tempo ladder, the F path, and the monthly recording.

---

## 10. Acoustic + electric

- Choose which guitar you're playing today on the Today screen.
- Acoustic: strumming, songs, fingerpicking. Electric: riffs, power chords, palm muting, bends, lead.
- Learn barre chords on the electric first, because its lighter strings make it easier, then move them to the acoustic.
- **Mic and electric:** play through an amp, or a USB-C audio interface into the iPad. Unplugged, an electric is too quiet for reliable detection.
- There are electric-specific guides, such as amp basics, clean vs. drive, and standing with a strap.

---

## 11. Tools & AI coach

- **Tools:** tuner, string check (which string is muted, and the likely cause), metronome, chord-change counter, strum trainer, recorder, and a chord and scale library with sound.
- **Coach (Claude, using your own API key, stored only on the iPad):**
  - a chat that knows your level, song, habit and measurements
  - a weekly plan
  - "what's wrong and how do I fix it", based on the measured data
  - drafting chord charts for songs you add
  - feedback on improvisation

  The coach never hears audio; the app measures.

**Chosen first: photo check and PDF import.**

- **Photo check:** hold a chord, take a photo with the iPad camera, and Claude marks the photo with numbered pins: thumb, finger arch, wrist and neck angle. You get one thing to fix first and a link to check it with sound in the tuner. It's a second opinion, not a teacher. The photo is sent only when you press the button, and it isn't kept.
- **Add a song from photos or a PDF:** photograph the pages with the iPad, or pick a PDF. Claude reads it and returns the title, key, time, tempo, capo, the chords bar by bar and the melody as tab. The app checks that against its own format and asks you about bars it isn't sure of, such as a D7 that might be a D. The song is saved to My songs on the iPad.

**More the Claude API could do (to decide later):**

- **Make a song fit your hands:** Claude suggests a capo position or easier chord shapes (for example Fmaj7 instead of F) so you can play a song now.
- **Exercises written for you:** short drills and melodies as tab, aimed at your weak spots. The app plays them back, so a wrong note is easy to hear.
- **A coach that acts in the app:** "make Wednesday a 10-minute session with only Silent Night" changes the plan, tempo or song list directly.
- **Hands-free questions:** ask with your voice while holding the guitar (iPad dictation) and hear the answer read aloud.
- **Monthly progress letter:** a short summary of what improved, based on your practice log and the measurements from your recordings.

Cost: a typical question, photo check or PDF page costs a few cents, so normal use is a few dollars a month.

---

## 12. Screens (see the mockup)

| Screen | What it shows |
|---|---|
| Today | journey bar, level bar, today's session (5/20/30 min, acoustic/electric), your song's readiness, weekly goal, one habit, monthly recording |
| Songs | My songs (12), Christmas (27) and Famous (24), easiest first, with difficulty and readiness; a switch between the chord chart (hard bars marked, chord diagrams) and the melody as tab with difficulty 1–5; "what this song needs"; loop / backing track / with the original / record; add a song from a PDF |
| Song player | full screen: a whole song's tab or chord chart at once, with the chord shapes, strum pattern, difficulty 1–5, tempo and play |
| Jam | backing tracks, notes on the fretboard (3 notes or the full box), how to jam, player |
| Road | 8 level nodes on a line, stage labels, the skills in the selected level, skill detail (how it's checked, best vs target, drill), the finish line |
| Learn | guide chips, 4 illustrated steps with "do this" and "common mistake", why it matters, self-check, drill |
| Session | music-stand mode: big chord diagrams (standard or "as you see it"), changes counter, pace, metronome beats, mic indicator |
| Tuner | gauge and strings, plus string check with per-string results and a diagnosis |
| Coach | conversation, what the coach sees, quick questions |
| Photo check | the photo with numbered pins, what Claude sees, one thing to fix first, tips for a good photo (opened from Learn) |
| Add a song from a PDF | four steps (file, page, check, save), the page, what Claude found, the chords bar by bar, the melody tab, bars to confirm |
| Logo | the GuitAIr logo, the Home Screen icon, small sizes, colours |

**Layout:** a sidebar on the left (Today, Songs, Jam, Road, Learn, Tuner, Coach, with the progress card and Settings at the bottom). Dark theme for the music stand, with an amber accent, blue for "correct" and orange for "fix". In portrait or Split View the sidebar becomes a bottom tab bar.

---

## 13. Tech & hosting

- **Built entirely in the cloud.** The app is a web app (React + TypeScript + Vite) installed as a PWA that works offline. **GitHub Pages** serves it from the `docs/` folder of the public repo: the built app is in `docs/app`, next to the mockup in `docs/mockup`. For now the app is built in the cloud session and the built files are committed; a GitHub Actions build can replace that later. On the iPad you open it in Safari and add it to the Home Screen.
- **Audio** uses the Web Audio API: pitch detection, onset detection (timing, counting strums) and plucked-string synthesis. Backing tracks are generated on the device.
- **Data** stays on the iPad (IndexedDB), with backup and restore to a file. There are no secrets in the repo.
- **AI:** the iPad calls the Claude API directly with your key, which is stored only on the iPad. The page may connect only to Anthropic (a content security policy), and the key is never written to a backup.
- **Native later, if needed:** the web app can be wrapped with Capacitor and built in Xcode on the Mac Mini, for example to get Apple's Vision hand tracking.

---

## 14. Build phases

- **1a: usable every day.** App shell (landscape, sidebar, PWA, offline, backup); Today with the session player; Songs (the Christmas and Famous shelves, your own chord charts, melody tabs with difficulty 1–5, readiness), adding a song from a PDF, and the full-screen song player; the Road (8 levels, bars, finish line); tuner, string check, metronome and one-minute changes; guides for holding, pick grip, strumming and the fretting hand, with the mirror view; the first-week checks.
  - *Done so far:* the app shell with offline use and backup, Songs with the player, and adding a song from photos or a PDF.
  - *Next:* Today with the session player, the Road, the tuner and string check, and the guides.
- **1b: more fun.** Jam with backing tracks, the strum trainer with timing feedback, the coach chat, the photo check, playing along with the original, recordings and the monthly then-and-now, and the content for Levels 3–4.
- **2: Improver.** Levels 5–6 (barre, power chords, palm muting, pentatonic, bends, fingerpicking), the troubleshooter, coach feedback on exercise data, the weekly plan, and chord-chart drafting.
- **3: Intermediate.** Levels 7–8, ear training, quizzes on notes on the neck, and improvisation feedback. Optional: the Advanced levels and a native wrap.

---

## 15. Open questions

1. **Feedback on the mockup:** what feels right, and what's missing?
2. **Swedish Christmas songs too?** For example Nu tändas tusen juleljus or Hej tomtegubbar.
3. **Personal app or a product?** Selling it changes a few early choices: a private repo, a server that holds the API key, and licences for famous songs.
