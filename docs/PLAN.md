# Guardian — guitar learning app: plan

*Draft 2, for review. "Guardian" is a working name taken from the repo. Open questions are at the end. A clickable mockup of the main screens exists as a private claude.ai artifact.*

**Player:** right-handed, between beginner and intermediate, may have some beginner habits. Plays both acoustic and electric.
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

---

## 1. Principles

1. **Music first.** Every skill is there to get you playing songs. Sessions are at least 50 % songs and jamming.
2. **Technique without nagging.** Work on one habit at a time, with clear drawings and a short drill.
3. **Measure where it helps.** The mic checks tuning, strings that ring, notes and timing, and you can always override it.
4. **Small, steady steps.** Have a weekly goal (e.g. 5 days or 100 min), sessions of 5 to 45 min, and no streak to lose.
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

Your own songs are entered as chord charts: chords, sections, strum pattern and tempo, with no lyrics needed. The coach can draft a chart for you to check against the recording. Built-in songs are traditional or public domain, because the app can't ship tabs of copyrighted songs.

---

## 3. The Road: progress to intermediate

### Structure

There are 4 stages with 2 levels each, so 8 levels. Each level has 6–7 skills, and each skill has a checkpoint. Advanced (2 more levels) is hidden as "beyond your goal".

| Stage | Levels | Rough time at 20–30 min/day* |
|---|---|---|
| Foundations | L1 Set-up · L2 First chords & first jam | 1–2 months |
| Beginner | L3 Core open chords · L4 Rhythm & songs | 3–6 months |
| Improver | L5 Barre & power chords · L6 Lead & fingerpicking | 6–12 months |
| Intermediate | L7 Fretboard & theory · L8 Musicality | 6–12 months |

\*Very rough, and it varies a lot from person to person. From where you are now, expect roughly 1–2 years of regular practice to reach the finish line.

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
| **20 min (default)** | 2 warm-up · 5 focus (a drill for your song or current skill) · 8 your song · 3 jam · 2 quick check (your habit or a review) |
| **30 min** | 3 warm-up · 5 focus · 5 rhythm/technique · 10 your song · 5 jam · 2 quick check |

- Songs and jamming make up 50–80 % of every session.
- You choose which guitar you're playing today. Blocks and tips adapt: strumming and songs suit the acoustic; riffs, lead, bends and palm muting suit the electric.
- **The session player runs in music-stand mode:** full screen, big diagrams, a mic indicator, metronome beats, and timers that move you on automatically. Tap anywhere to pause. The screen stays awake.
- **Weekly goal:** days or minutes per week, with no daily streak.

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

---

## 12. Screens (see the mockup)

| Screen | What it shows |
|---|---|
| Today | journey bar, level bar, today's session (5/20/30 min, acoustic/electric), your song's readiness, weekly goal, one habit, monthly recording |
| Songs | your songs with readiness, the chord chart with the hard bars marked, "what this song needs", loop / play along / play along with the original / record |
| Jam | backing tracks, notes on the fretboard (3 notes or the full box), how to jam, player |
| Road | 8 level nodes on a line, stage labels, the skills in the selected level, skill detail (how it's checked, best vs target, drill), the finish line |
| Learn | guide chips, 4 illustrated steps with "do this" and "common mistake", why it matters, self-check, drill |
| Session | music-stand mode: big chord diagrams (standard or "as you see it"), changes counter, pace, metronome beats, mic indicator |
| Tuner | gauge and strings, plus string check with per-string results and a diagnosis |
| Coach | conversation, what the coach sees, quick questions |

**Layout:** a sidebar on the left (Today, Songs, Jam, Road, Learn, Tuner, Coach, with the progress card and Settings at the bottom). Dark theme for the music stand, with an amber accent, blue for "correct" and orange for "fix". In portrait or Split View the sidebar becomes a bottom tab bar.

---

## 13. Tech & hosting

- **Built entirely in the cloud.** The app is a web app (React + TypeScript + Vite) installed as a PWA that works offline. GitHub Actions builds it and publishes it to **GitHub Pages**, so the repo needs to be public. On the iPad you open it in Safari and add it to the Home Screen.
- **Audio** uses the Web Audio API: pitch detection, onset detection (timing, counting strums) and plucked-string synthesis. Backing tracks are generated on the device.
- **Data** stays on the iPad (IndexedDB), with backup and restore to a file. There are no secrets in the repo.
- **AI:** the iPad calls the Claude API directly with your key, which is stored only on the iPad.
- **Native later, if needed:** the web app can be wrapped with Capacitor and built in Xcode on the Mac Mini, for example to get Apple's Vision hand tracking.

---

## 14. Build phases

- **1a: usable every day.** App shell (landscape, sidebar, PWA, offline, backup); Today with the session player; Songs (built-in songs, your own chord charts, readiness); the Road (8 levels, bars, finish line); tuner, string check, metronome and one-minute changes; guides for holding, pick grip, strumming and the fretting hand, with the mirror view; the first-week checks.
- **1b: more fun.** Jam with backing tracks, the strum trainer with timing feedback, the coach chat, playing along with the original, recordings and the monthly then-and-now, and the content for Levels 3–4.
- **2: Improver.** Levels 5–6 (barre, power chords, palm muting, pentatonic, bends, fingerpicking), the troubleshooter, coach feedback on exercise data, the weekly plan, and chord-chart drafting.
- **3: Intermediate.** Levels 7–8, ear training, quizzes on notes on the neck, and improvisation feedback. Optional: the Advanced levels and a native wrap.

---

## 15. Open questions

1. **Which songs, artists or styles do you want to play?** This decides the built-in content and your first song goals.
2. **How much time is realistic per week?** The default is a weekly goal of 5 days and 100 minutes.
3. **Feedback on the mockup:** what feels right, and what's missing?
