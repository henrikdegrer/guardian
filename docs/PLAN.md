# Guardian — guitar learning app: content & layout plan

*Draft 1, for review. "Guardian" is a working name taken from the repo. Open questions are at the end.*

**Target device:** iPad Pro 13" in landscape (1376 × 1032 pt), installed to the Home Screen. Portrait and Split View still work.
**Player:** right-handed, between beginner and intermediate, possibly with some beginner habits.

---

## 1. Principles

1. **Technique before speed.** The app opens with a technique audit and keeps working on the habits it flags.
2. **Measure, don't guess.** Where possible the iPad's mic checks the result: tuning, whether every string rings, notes, timing. Everything else uses a checklist and a mirror view.
3. **Small daily steps.** Each day the app builds a 20-minute session from proven exercises.
4. **Always know where you are.** A journey bar from beginner to advanced, plus a bar for the current level.
5. **Built for playing, not tapping.** The iPad sits on a stand 60–80 cm away, so practice mode uses big text and diagrams and large buttons. Timers and mic results move you to the next step, and the screen stays awake.

---

## 2. The Road: progress system

### Structure

There are 5 stages with 2 levels each, so 10 levels. Each level has 5–7 skills, and each skill has a checkpoint.

| Stage | Levels | Typical time at ~20 min/day* |
|---|---|---|
| 1 Foundations | L1 Set-up & technique basics · L2 First chords & steady strumming | 1–2 months |
| 2 Beginner | L3 Core open chords · L4 Rhythm & songs | 3–6 months |
| 3 Improver | L5 Barre & power chords · L6 Lead & fingerpicking basics | 6–12 months |
| 4 Intermediate | L7 Fretboard & theory · L8 Musicality & ear | 1–2 years |
| 5 Advanced | L9 Fretboard mastery · L10 Style & performance | open-ended |

\*Very rough, and it varies a lot from person to person. The estimate is shown so a slow week doesn't feel like failure.

### Two bars

- **Journey bar:** shown at the top of Today and Road. Each of the 10 levels is worth 10 %, coloured by stage, with a "you are here" marker. It reads like "Level 4 of 10 · Rhythm & songs · 37 %".
- **Level bar:** the skills in your current level ("5 of 7 skills"), the next checkpoint, and your best result against the target.

Why two bars: going from beginner to advanced takes years, so a single bar barely moves for months, which kills motivation. The level bar moves every week.

### How the percentage is calculated

- Each level is 10 % of the road, and every skill inside a level counts equally.
- Measurable skills give **partial credit** towards the target. For example, 34 of 40 changes a minute counts as 85 % of that skill. Partial credit is capped at 90 % until you pass the checkpoint. Self-check skills count as either 0 or 100 %.
- Passed skills come back for **review** after roughly 1, 3 and 8 weeks. Failing a review marks the skill "rusty" but doesn't lower the bar.
- **Soft gates:** you can open and practise anything at any time. Your current level is the highest one you're working in. Unfinished skills from earlier levels, such as a flagged habit, keep showing up in daily sessions until you pass them.

### Checkpoint types

| | Type | Examples |
|---|---|---|
| 🎤 | Mic-verified (automatic) | tuning, every string of a chord rings, notes in an exercise, timing against the metronome, changes per minute (counted from strums), a bend reaching its pitch |
| ✅ | Self-check with mirror view | posture, pick grip, thumb position, wrist angle |
| ❓ | Quiz | string names, reading tab, notes on the neck, keys |
| 🤖 | AI-reviewed | improvising over a backing track, explaining what went wrong (the app measures, the AI interprets) |

### First launch: placement and technique audit (~15 min)

1. Tune the guitar.
2. Go through the posture, pick-grip and fretting-hand checklist with the mirror view. On the iPad Pro the front camera sits on the long edge, so landscape framing works.
3. Run a string check on Em, Am, C, G and D, plus F if you can play it.
4. Do one-minute changes on two chord pairs.
5. Strum along at 70 and 90 bpm to test timing.
6. Play the spider exercise at 60 bpm.
7. Optional: barre chords, the pentatonic scale, notes on the neck.

**Result:** skills you already have are marked as passed, you're placed on the road, and you get a **Habits to fix** list that daily sessions keep working on.

---

## 3. Curriculum: the 10 levels

The checkpoint targets are first proposals and easy to adjust.

### Stage 1: Foundations

**L1 Set-up & technique basics**

| Skill | Checkpoint |
|---|---|
| Parts of the guitar, string names (E A D G B E), finger numbers | ❓ quiz |
| Tuning with the tuner | 🎤 all 6 strings within ±5 cents in under 2 min |
| Sitting posture | ✅ checklist + mirror |
| Pick grip | ✅ checklist + mirror |
| Fretting hand: fingertips, close to the fret, thumb behind the neck | 🎤 fret walk: frets 1–4 on every string, each note at the right pitch and ringing for at least 1 s |
| Reading chord diagrams and tab | ❓ quiz |
| Minimum pressure | ✅ guided exercise |

**L2 First chords & steady strumming**

| Skill | Checkpoint |
|---|---|
| Em, Am | 🎤 string check: all strings ring |
| E, A, D | 🎤 string check |
| Downstrokes on every beat | 🎤 30 s at 70 bpm, 80 % of strums within ±60 ms |
| Changes Em↔Am, E↔A, A↔D | 🎤 20 changes/min each |
| Spider 1-2-3-4 on one string | 🎤 60 bpm, notes correct |
| First song (2–3 chords) | 🎤 play through without stopping |

### Stage 2: Beginner

**L3 Core open chords**

| Skill | Checkpoint |
|---|---|
| G (3- and 4-finger versions), C, Dm | 🎤 string check |
| Changes G↔C, C↔D, G↔D, Em↔C, Am↔Dm | 🎤 30/min each |
| Anchor-finger changes (Am↔C, G↔D with the 4-finger G) | 🎤 30/min |
| Down-up eighth notes with a hand that never stops | 🎤 70 bpm, steady |
| Keeping the rhythm through chord changes | 🎤 no gaps at changes, 70 bpm |
| A song with 3–4 chords, start to finish | 🎤 no stops |

**L4 Rhythm & songs**

| Skill | Checkpoint |
|---|---|
| The everyday pattern D-DU-UDU | 🎤 80 bpm |
| Accents and muted strums ("chucks") | 🎤 + ✅ |
| 7th chords: A7 D7 E7 G7 C7 B7 | 🎤 string check |
| Changes on 5 core chord pairs | 🎤 40/min |
| Single-note melody from tab | 🎤 notes correct |
| Capo and simple transposing | ❓ quiz |
| Two songs with different strumming patterns | 🎤 no stops |

### Stage 3: Improver

**L5 Barre & power chords**

| Skill | Checkpoint |
|---|---|
| Power chords on strings 6 and 5, moved along the neck | 🎤 |
| Palm muting | 🎤 + ✅ |
| F in three steps: Fmaj7 → small F → full barre F | 🎤 string check |
| Bm (A-shape barre) | 🎤 string check |
| Changes C↔F, Am↔F, G↔Bm | 🎤 30/min |
| A song with F and Bm | 🎤 |

**L6 Lead & fingerpicking basics**

| Skill | Checkpoint |
|---|---|
| Alternate picking, chromatic | 🎤 eighth notes at 80 bpm |
| Minor pentatonic, position 1 | 🎤 up and down, eighth notes at 80 bpm |
| Hammer-ons and pull-offs | 🎤 |
| Bends (half and whole step) and basic vibrato | 🎤 bend reaches the target pitch |
| Fingerpicking patterns (p-i-m-a) | 🎤 |
| 16th-note strumming | 🎤 70 bpm |
| 12-bar blues in A (shuffle) | 🎤 |

### Stage 4: Intermediate

**L7 Fretboard & theory**

| Skill | Checkpoint |
|---|---|
| Notes on strings 6 and 5 | ❓ 20 correct in 60 s |
| Movable barre chords (E and A shapes: major, minor, 7) | ❓ + 🎤 |
| Major scale (one position) and how chords are built | 🎤 + ❓ |
| Keys and chord families (I–IV–V–vi, Nashville numbers) | ❓ |
| Pentatonic positions 1–2 and connecting them | 🎤 |
| Travis picking (alternating bass) | 🎤 70 bpm |

**L8 Musicality & ear**

| Skill | Checkpoint |
|---|---|
| All 5 pentatonic positions | 🎤 |
| Improvise for 2 min over a 12-bar blues | 🤖 |
| sus2, sus4, add9, maj7 and m7 chords | 🎤 string check |
| Ear training: intervals, major vs. minor | ❓ (with audio) |
| Learn a simple melody by ear | 🎤 |
| Groove: lock in with a drum loop | 🎤 most notes within ±25 ms |

### Stage 5: Advanced

**L9 Fretboard mastery**

| Skill | Checkpoint |
|---|---|
| The CAGED system | ❓ + 🎤 |
| Triads on string sets | 🎤 |
| Modes (Dorian, Mixolydian) and when to use them | 🎤 + 🤖 |
| Alternate picking in 16th notes | 🎤 100 bpm |
| Arpeggios over chord changes | 🎤 |
| Transcribe a riff by ear | 🎤 |

**L10 Style & performance**

| Skill | Checkpoint |
|---|---|
| Improvise while targeting chord tones | 🤖 |
| Clean 16th notes at 120 bpm | 🎤 |
| Syncopation and advanced rhythm | 🎤 |
| A style track: blues, fingerstyle, rock or jazz | mixed |
| Perform a 3-minute piece, recorded and reviewed | 🤖 |

---

## 4. Technique guides (Learn)

Every guide follows the same format:

1. **Why it matters:** one line.
2. **Steps:** 3–6 illustrated steps you swipe through.
3. **Correct vs. wrong:** the common mistakes drawn side by side with the right way.
4. **Self-check:** a checklist, optionally with the mirror view.
5. **Drill:** a 2–3 minute exercise that locks the technique in, ending in a checkpoint.

| Guide | What the illustrations show |
|---|---|
| Holding the guitar (sitting) | The waist of the guitar rests on your right thigh and its back against your chest. Keep the top upright; don't tilt it back to see the fretboard. The neck points slightly up, with the headstock about shoulder height. Your right forearm rests on the upper edge of the body. Relaxed shoulders, a chair without armrests. |
| Standing with a strap | Set the strap so the guitar sits at the same height as when you're seated. |
| Pick grip | Curl your index finger and lay the pick on the side of its last joint. Press the pick down with the flat of your thumb, leaving 2–3 mm of tip showing. Hold it looser for strumming and firmer for single notes. A medium-thin pick (~0.6 mm) is good for strumming. |
| Strumming | The motion comes from the wrist and a rotating forearm, like turning a doorknob. The hand swings down and up constantly like a pendulum: down on the beat, up on "and". Rhythm patterns come from missing the strings, not from stopping the hand. Start each strum from the chord's root string (string 4 for D, string 5 for A and C). Strum around where the neck meets the body. |
| Fretting hand | Thumb behind the neck, roughly behind finger 2. Fingers arched, playing on the tips, nails short. Press just behind the fret wire. Keep the wrist fairly straight, slightly forward, with a gap between your palm and the neck. Use the least pressure that still gives a clean note. |
| Chord changes | Look ahead to the next shape. Move the whole shape as one unit and land the bass-note finger first. Keep anchor fingers down (Am↔C, or G↔D with the 4-finger G). Strum the open strings on the last up-stroke to buy time. |
| Barre chords | Keep the index finger straight, rolled slightly onto its bony edge, right behind the fret. Pull back with the weight of your arm instead of squeezing with the thumb. Practise at fret 5 first, then work towards fret 1. |
| Single-note picking | Keep the motions small and alternate down and up. Optionally rest the edge of your palm lightly on the guitar to help you find the strings. |
| Fingerpicking | The thumb (p) plays strings 6–4 and the fingers (i-m-a) play strings 3–1. Keep the wrist slightly arched, and pull the fingers in towards the palm rather than out. |
| Muting | Fretting-hand fingers rest lightly on strings to stop them. For palm muting, rest the edge of the picking hand on the strings near the bridge. |
| Healthy playing | Warm up and take a break every ~20 min. Sore fingertips are normal; sharp pain or wrist pain is not. |
| Your guitar's setup | High strings (high "action") make everything harder. How to check yours, and when a setup at a guitar shop helps. |

### Illustration style

- Clean vector drawings in one consistent style. Hands are simplified, not photo-realistic.
- Fingers have the same colour everywhere: 1 index = blue, 2 middle = green, 3 ring = orange, 4 pinky = purple. They're also numbered, so the diagrams work without colour.
- Two views of the fretboard: the standard chord diagram and an **"as you see it"** view, which shows the neck horizontally from your playing position. Beginners often mix up chord diagrams, tab and what they actually see.
- Animations for movement: the strumming pendulum synced to the metronome, chord shapes lifting and landing as a unit, the barre roll.
- Magnified close-ups of small details, such as the fingertip next to the fret wire or the pick angle.
- Correct (✔) and wrong (✘) versions side by side.
- **Mirror view:** the front camera with the checklist laid over the image.
- Later: attach your own photos or clips to any guide.

---

## 5. Common mistakes

The technique audit, the troubleshooter and the AI coach all use this list. Each entry gives the symptom, the fix and a drill.

| # | Mistake | Symptom | Fix | Drill |
|---|---|---|---|---|
| 1 | Pressing with the finger pad, not the tip | next string muted | arch the fingers, keep nails short | string check |
| 2 | Pressing far too hard | tired hand, notes go sharp | press only as hard as needed | minimum pressure |
| 3 | Palm or thumb touching the neck | strings muted, cramped reach | keep a gap under the palm, as if holding an egg | mirror check + fret walk |
| 4 | Finger far from the fret wire | buzzing | place it right behind the fret | fret walk |
| 5 | Sharply bent fretting wrist | strain, weak fingers | straighter wrist; adjust the guitar angle | posture check |
| 6 | Guitar tilted back to see the neck | bad wrist angle, tension | keep the top upright; look down over the edge | mirror check |
| 7 | Strumming from the elbow with a stiff wrist | heavy, uneven sound | use a loose wrist and forearm | pendulum drill |
| 8 | Strumming hand stops at chord changes | rhythm breaks | keep moving; strum open strings on the last up-stroke | open-string change |
| 9 | Placing fingers one at a time | slow changes | move the shape as a unit; use anchor fingers | air changes, one-minute changes |
| 10 | Pick held too tight, too much tip, or spinning | clunky strums, dropped pick | follow the grip and tip-length guide | pick-grip check |
| 11 | Strumming all 6 strings on every chord | muddy D, C and A chords | start from the root string | root-string strums |
| 12 | Fingers lifting high between chords | slow, inaccurate changes | hover close to the strings | lift-and-land |
| 13 | Avoiding the pinky | stuck on G, C variants and riffs | use finger 4 on purpose | spider, 4-finger G |
| 14 | Practising too fast without a metronome | mistakes become habits | play slowly, then add 4 bpm after 3 clean runs | tempo ladder |
| 15 | Holding your breath, shoulders raised | tension, fatigue | relax check every few minutes | breathing reminders in sessions |
| 16 | No structure: only noodling, or only songs | plateaus | a balanced daily session | Today |

---

## 6. What students find hardest, and how the app helps

| Difficulty | What's normal | How the app helps |
|---|---|---|
| Sore fingertips | normal for the first 2–4 weeks while calluses form | short, frequent sessions; tips on soreness; a warning for real pain |
| Fast, clean chord changes | the main bottleneck for months | one-minute changes with a graph, anchor fingers, air changes |
| Muted strings in chords | very common in C, D and G | the string check shows exactly which string and the likely cause |
| F and other barre chords | often takes weeks or months | the three-step F path, barre at fret 5 first, a technique guide |
| Keeping time while strumming | rhythm matters more than chords | metronome, strum trainer with timing feedback, muted strums |
| Coordinating both hands | each hand is easy alone, hard together | practise the hands separately, then combine slowly |
| Weak pinky and stretches | improves over weeks | spider exercise, 4-finger shapes |
| Plateaus and motivation | everyone has them | level bar, personal records, a monthly recording so you hear progress, new song goals |
| Playing and singing together | strumming has to be automatic first | strum steadily while speaking the lyrics, then sing (optional module) |
| Tabs without rhythm | tabs often don't show timing | play-along tab with audio and rhythm marks |

---

## 7. Exercise library

| Exercise | Builds | Progression |
|---|---|---|
| Spider (1-2-3-4) | finger independence, pinky, alternate picking | 60 → 100 bpm |
| Fret walk | clean notes on the fingertips | every note clean |
| String check | clean chords | every string rings |
| Minimum pressure | a relaxed fretting hand | — |
| Air changes / lift-and-land | moving shapes as a unit | — |
| **One-minute changes** | chord-change speed (the key beginner exercise) | 20 → 30 → 40 → 60 per min |
| Anchor-finger changes | efficient changes | 30 per min |
| Strumming ladder | rhythm | all downs → down-up → D-DU-UDU → 16ths |
| Muted strums (chucks) | the strumming hand's rhythm on its own | — |
| Open-string change | keeping time through changes | no gaps |
| Root-string strums | clean, non-muddy chords | — |
| Tempo ladder | speed without mistakes | +4 bpm after 3 clean runs |
| F path / barre at fret 5 | barre strength | full F with every string ringing |
| Single-note melodies from tab | coordination between the hands | notes correct |
| Pentatonic box drills (Stage 3+) | lead playing | 80 → 120 bpm |
| Monthly recording | hearing your own progress | the same piece every month |

---

## 8. Today: the daily session

The default is 20 minutes; you can also choose 10, 30 or 45.

| Block | Default | Content |
|---|---|---|
| Warm-up | 2–3 min | spider exercise or stretches |
| Technique | 3–5 min | the current skill or a habit to fix |
| Chord changes | 3–4 min | one-minute changes on your weakest pairs |
| Rhythm | 3–4 min | a strumming pattern with the metronome |
| Song | 5+ min | using it all in music |
| Review | 1–2 min | a skill that's due for review |

The session player runs in **music-stand mode**: full screen, big diagrams, timers and mic results that move you on automatically, tap anywhere to pause, and the screen stays awake. At the end you get a summary and the progress bars update.

---

## 9. Tools & library

- **Tuner** with automatic string detection, and **string check**: pluck one string at a time to see which one is muted or wrong, and the likely cause.
- **Metronome** with accents, subdivisions and a tempo ladder.
- **Chord-change timer** (the mic counts strums) and **strum trainer** (animated arrows plus timing feedback).
- **Recorder** for listening back, including a monthly snapshot of your progress.
- **Chord & scale library** with both diagram views and sound from a plucked-string synth.
- **Songs:** built-in traditional and public-domain songs with chords and play-along tab, plus your own songs as chord charts. The app can't include tabs of copyrighted songs.

---

## 10. AI coach (Claude, using your own API key)

- **Chat tutor:** knows your level, recent results and flagged habits.
- **Weekly plan:** adjusts what your daily sessions focus on.
- **"What's wrong and how do I fix it?":** the app measures things like muted strings, timing drift (for example rushing the up-strokes) and wrong notes, and sends those numbers to Claude. Claude explains the likely cause and links the right guide and drill. Claude can't hear audio itself; the app does the listening.
- **Troubleshooter:** step-by-step flows for buzzing, a muted string, sore hands, slow changes, not being able to play F, and so on. These work offline; the AI is an optional extra on top.

---

## 11. Screen layouts: iPad Pro 13" landscape

The target is 1376 × 1032 pt as a Home Screen web app. A sidebar on the left holds Today, Road, Learn, Practice, Library, Coach, Progress and Settings. In portrait or Split View the sidebar becomes a bottom tab bar and the columns stack.

### Today

```text
+----------------+---------------------------------------------------------------------------+
| GUARDIAN       |  YOUR ROAD                                               37% of the way   |
|                |  [###########.|###########.|............|............|............]       |
|  > Today       |                          ^ you are here                                   |
|    Road        |   Foundations  Beginner     Improver     Intermediate Advanced            |
|    Learn       |  Level 4 of 10: Rhythm & songs   [############..]  5 of 7 skills          |
|    Practice    |  Next checkpoint: D-DU-UDU strumming at 80 bpm (best: 76)                 |
|    Library     +---------------------------------------------+-----------------------------+
|    Coach       | TODAY'S SESSION - 20 min          [START >] | HABIT TO FIX                |
|    Progress    |  1  Warm-up: spider 1-2-3-4        3 min    | !! Thumb hooks over the neck|
|                |  2  Habit fix: thumb behind neck   3 min    |    -> today's block 2       |
|                |  3  Changes: C-G, Am-Dm            4 min    |-----------------------------|
|                |  4  Rhythm: D-DU-UDU at 76 bpm     4 min    | THIS WEEK    82 min         |
|                |  5  Song: Scarborough Fair         5 min    | Streak       6 days         |
|                |  6  Review: E-A changes            1 min    | Record C-G   34/min (+6)    |
|                |                                             | Next monthly recording Dec 1|
|  Settings      | [Tuner] [Metronome] [String check] [Coach]  |                             |
+----------------+---------------------------------------------+-----------------------------+
```

### Road

Here the sidebar shrinks to icons so the whole road fits on one screen.

```text
+----------------------------------------------------------------------------------------------+
|  THE ROAD  [###########.|###########.|............|............|............]  37%  (L4)     |
+------------------+------------------+------------------+------------------+------------------+
| 1 FOUNDATIONS    | 2 BEGINNER  (you)| 3 IMPROVER       | 4 INTERMEDIATE   | 5 ADVANCED       |
| [#########.]  93%| [#########.]  92%| [..........]   0%| [..........]   0%| [..........]   0%|
+------------------+------------------+------------------+------------------+------------------+
| L1 Set-up    6/7 | L3 Chords II 6/6 | L5 Barre     0/6 | L7 Fretboard 0/6 | L9 Mastery   0/6 |
|  ok Tuning       |  ok G C Dm       |  -- Power chords |  -- Note names   |  -- CAGED        |
|  ok Pick grip    |  ok Changes 30/m |  -- F in 3 steps |  -- Barre shapes |  -- Triads       |
|  !! Thumb (habit)|  ok 8th strums   |  -- Bm           |  -- Keys I-IV-V  |  -- Modes        |
|  + 4 more        |  + 3 more        |  + 3 more        |  + 3 more        |  + 3 more        |
|                  |                  |                  |                  |                  |
| L2 Chords I  6/6 | L4 Rhythm    5/7 | L6 Lead      0/7 | L8 Music/ear 0/6 | L10 Style    0/5 |
|  ok Em Am E A D  |  >> Strum 76/80  |  -- Pentatonic   |  -- Pentatonics  |  -- Chord tones  |
|  ok Downstrokes  |  ok 7th chords   |  -- Bends        |  -- Improvise    |  -- 16ths at 120 |
|  ok Spider @60   |  -- Melody (tab) |  -- Fingerpicking|  -- Ear training |  -- Performance  |
|  + 3 more        |  + 4 more        |  + 4 more        |  + 3 more        |  + 2 more        |
+------------------+------------------+------------------+------------------+------------------+
| Tap a skill -> side panel: how it's checked, best vs. target, guide, drill, [Checkpoint]     |
+----------------------------------------------------------------------------------------------+
```

`ok` passed · `>>` in progress (best/target) · `!!` habit to fix or review due · `--` not started

### Technique guide

```text
+---------------------------------------------------------------------------------------------+
| < Learn / Fretting hand                Level 1 - Foundations         [Mirror] [Ask coach]   |
+-----------------------------------------------------+---------------------------------------+
|                                                     | STEP 3 OF 5                           |
|               ILLUSTRATION / ANIMATION              | Press just behind the fret wire,      |
|                                                     | not in the middle of the fret.        |
|  close-up: fingertip landing next to the fret wire  |                                       |
|                                                     | WHY                                   |
|    [ v Right behind fret ]   [ x Middle of fret ]   | A clean note with less pressure.      |
|                                                     |                                       |
|                                                     | COMMON MISTAKES                       |
|                o    o    *    o    o                | x Middle of the fret -> buzz          |
|                                                     | x Flat finger -> mutes next string    |
+-----------------------------------------------------+ x Pressing too hard -> sore, sharp    |
|  < Prev         [ Replay animation ]         Next > |                                       |
|                                                     | [ 2-min drill ]  [ Take checkpoint ]  |
+-----------------------------------------------------+---------------------------------------+
```

### Practice session (music-stand mode)

Readable from about 70 cm: text at least 28 pt, each chord diagram half the screen wide, buttons at least 60 pt.

```text
+----------------------------------------------------------------------------------------------+
|  3 of 6 - CHORD CHANGES  C <-> G      2:41 left      mic ||||||..       [ Pause ]            |
+----------------------------------------------+-----------------------------------------------+
|                                              |                                               |
|                      C                       |                       G                       |
|                                              |                                               |
|              BIG CHORD DIAGRAM               |               BIG CHORD DIAGRAM               |
|               (current chord)                |                  (next chord)                 |
|                                              |                                               |
+----------------------------------------------+-----------------------------------------------+
|  Changes this minute: 27      Target: 30      Best: 34      [##############......]           |
|  Metronome 70 bpm      Beat:   (1)   (2)   ((3))   (4)                                       |
+----------------------------------------------------------------------------------------------+
|      [ < Back ]                    [ Tap anywhere to pause ]                [ Next > ]       |
+----------------------------------------------------------------------------------------------+
```

### String check

```text
+----------------------------------------------------------------------------------------------+
|  STRING CHECK - G major            [ Tuner | String check ]           Pluck strings 6 -> 1   |
+------------------------------------------+---------------------------------------------------+
|                                          |  String      Should be   Result                   |
|                 G major                  |  6  low E    G           rings clean      OK      |
|                                          |  5  A        B           rings clean      OK      |
|             [ chord diagram,             |  4  D        D (open)    rings clean      OK      |
|          string 2 marked red ]           |  3  G        G (open)    rings clean      OK      |
|                                          |  2  B        B (open)    muted            !!      |
|                                          |  1  high E   G           rings clean      OK      |
|                                          |---------------------------------------------------|
|                                          |  String 2 is muted. Most likely: the finger on    |
|                                          |  string 1 lies flat and touches it. Arch it and   |
|             [ Check again ]              |  play on the very tip.            [ Show me how ] |
+------------------------------------------+---------------------------------------------------+
```

### Coach

```text
+----------------------------------------------------------+-----------------------------------+
| COACH                                                    | WHAT THE COACH KNOWS              |
|                                                          | Level 4 - Rhythm & songs          |
|  You: My G chord sounds dull. What am I doing wrong?     | Habit: thumb over the neck        |
|                                                          | G check: string 2 muted (3 of 4)  |
|  Coach: Your last string checks show string 2 muted      | C-G changes: 34/min               |
|  in 3 of 4 tries. That usually means the finger on       | Timing: rushes up-strokes ~30 ms  |
|  string 1 lies flat. Try this 2-minute drill ...         |-----------------------------------|
|  [ Open drill ]   [ Guide: fretting hand ]               | QUICK QUESTIONS                   |
|                                                          | > Plan my week                    |
|                                                          | > Why do my fingertips hurt?      |
|  [ Ask anything...                       ]  [ Send ]     | > Explain this strum pattern      |
+----------------------------------------------------------+-----------------------------------+
```

### Progress

A large journey bar, minutes per week, your streak, personal records (changes per minute for each chord pair, best clean tempo for each pattern), skill history, the review queue and your monthly recordings.

---

## 12. Tech & hosting

- **Built entirely in the cloud.** I write and test the code in a Claude Code cloud session, and GitHub Actions builds and publishes the app on every push. You don't need a Mac or Xcode.
- A web app (React + TypeScript + Vite) that installs as a PWA and works offline. On the iPad you open it in Safari, then Share → Add to Home Screen, and it opens full screen like a normal app.
- **Audio** uses the Web Audio API: pitch detection for single notes and the string check, onset detection for timing and counting strums, and a plucked-string synth for playing chords.
- **Data** stays on the iPad (IndexedDB), with backup and restore to a file.
- **AI:** the iPad calls the Claude API directly with your key. The key is stored only on the iPad and never in the code.
- **Hosting:** the repo is private, and free GitHub Pages needs a public repo.

| Option | Cost | What you do |
|---|---|---|
| **A. Make the repo public + GitHub Pages** (recommended) | free | two settings: make the repo public, then set Pages → Source to GitHub Actions |
| B. Keep it private + GitHub Pro | ~$4/month | upgrade, then the same Pages setting |
| C. Keep it private + Netlify or Cloudflare Pages | free | connect the repo once in their dashboard |

  A public repo is safe here: there are no secrets in the code, and your API key and progress live only on your iPad.
- **Why not a claude.ai Artifact?** It would give you AI without an API key, but Artifacts on this account don't offer microphone access, which the tuner and every mic check need.
- **Native app later, if needed:** Xcode is already on your Mac Mini, so the web app can later be wrapped as a native iPad app (Capacitor) without a rewrite, for example to get Apple's Vision hand tracking for checking finger and thumb position. With a free Apple ID the installed app has to be reinstalled from Xcode every 7 days; the Apple Developer Program ($99/yr) removes that limit and adds TestFlight. Web comes first because I can build, test and publish it entirely from the cloud, while native builds have to run on your Mac.

---

## 13. Build phases

- **1a: Foundations, usable every day.** App shell (landscape layout, sidebar, PWA, offline, backup); the Road with both bars and all 10 levels defined; technique audit and placement; tuner, string check, metronome, one-minute changes and mirror view; guides and checkpoints for L1–L2; Today and the session player; open-chord library.
- **1b: Beginner stage.** Guides and checkpoints for L3–L4, strum trainer with timing feedback, songs with play-along chords, quizzes, AI chat coach.
- **2: Improver.** L5–L6, troubleshooter, recorder and monthly snapshot, AI feedback on exercise data and the weekly plan, attaching your own photos and clips.
- **3: Intermediate and advanced.** L7–L10, scale and lead exercises with note checking, backing tracks, ear training, turning riffs into tab, optional song recognition.

---

## 14. Open questions

1. **Hosting:** make the repo public with free GitHub Pages (recommended), or keep it private (option B or C)?
2. **Guitar:** acoustic, electric or both? This changes where to strum, pick advice, and how much weight bends and palm muting get.
3. **Next step:** start Phase 1a, or first make a clickable visual mockup of these screens?
