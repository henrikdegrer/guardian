# Three layout drafts for MusicAI

Clickable drafts to choose a layout from. **A was chosen**, with a full screen of the notes added to it (`a/Full.tsx`). It
becomes the app; B and C stay as they are, to compare.

They share the music, the sound and the sample day in `kit/`; only the layout
differs. Built with `npx vite build -c drafts/vite.config.ts` (from `app/`) into `docs/drafts/`.

## What is in the kit

| File | What it gives |
| --- | --- |
| `kit/theme.css` | Colours for dark and light (`--bg --side --panel --raised --line --line2 --ink --soft --muted --faint --accent --on-accent --accent-soft --accent-text --right --left --good`), letters (`--display` for headings), `.btn` (`.main`, `.plain`), `.round` (`.main`), `.seg`, `.chip`, `.muted` |
| `kit/Frame.tsx` | `<Frame draft="a" name="…">`: the grey strip on top (not part of the app) and below it `.draft-app`, the area of the app. `<Wordmark />` |
| `kit/plan.ts` | The sample day. `plans.guitar`, `plans.piano`: `title`, `goal`, `cue`, `pictures` (good and wrong), `parts` (six, each with `name`, `minutes`, `say`, `play?: {piece, view, level, tempo, loop?}`), `song`, `week {done, goal}`, `minutes`, `step`. `roadOf(plan)`: stages with steps (`title`, `n`, `state: done/now/later`, `song?`). `stepCount(plan)` |
| `kit/useSession.ts` | `useSession(plan)`: `part`, `index`, `left` (seconds), `minutesLeft`, `next()`, `back()`, `jump(i)`, `over`. It never moves on by itself. `clock(seconds)` |
| `kit/songs.ts` | `groupsOf(instrument)`: "You can play these now", "One new chord away", "Later" with their songs. `about(piece)`: one short line. `newChords(piece)`, `chordsOf(piece)`, `search(instrument, text)` |
| `kit/piece.ts` | `piecesOf(instrument)` (61 songs each), `pieceById`, types `AnyPiece`, `Instrument`, `View` (`'notes'` is tab or staves, `'chords'` the chart) |
| `kit/useMusic.ts` | `const music = useMusic(piece, {view, level, tempo, loop})`. Gives `toggle()`, `stop()`, `playing`, `finished`, `bar`, `now {counting, count, left}` (`left`: beats until the first note), `tempo/setTempo`, `level/setLevel/levels`, `view/setView`, `loop/setLoop({a, b} or null)`, `mute/setMute({l, r})`, `tapBar(bar)`. A new piece needs a new `key` on the component that calls the hook. `partsOf(piece)`: named parts of four bars. `hardPart(piece)`: the bars to practise first |
| `kit/Sheet.tsx` | The music, as large as its box allows. `<Page music minBars={8} words focus largest={46} turner />`: rows that stand still, a marked bar, and a row that is done makes room for the row after next. `focus` shows only the loop, larger. `shapes` puts a picture of the chord into every box of the guitar chart when there is room (with `minBars={8}` or fewer bars). `<Line music mark={0.24} ahead={2} largest={56} />`: one line that moves past a fixed mark. Every beat is equally wide, so it moves evenly; it stands still until the last bar of the count-in; clef, key and time stay at the left edge (set `--line-ground` when the ground is not `--bg`); `ahead` is how many bars must be in view to the right of the mark, and fewer bars give larger music; while nothing plays the line can be pushed with a finger. `<BarLine onBar={music.tapBar}>` is the way to other pages when nothing plays. Both fill the size of their parent, which needs a real height |
| `kit/Helper.tsx` | `<Helper music width height />`: the neck, two chord boxes or the keys, with now and next. Or one by one: `<Shapes music size />` (all chords of the song, the due one lit), `<NowNext />`, `<NeckNow />`, `<KeysNow />` |
| `kit/Bits.tsx` | `<CountIn music />` (large numbers while counting in; `--count: 140px` on the parent sets their size; the last bar before the music is amber), `<BarLine music onBar? />` (thin line of bars; `onBar={music.tapBar}` is the way to other pages while nothing plays), `<Tempo music />`, `<Levels music />`, `<Dots of level />`, `<Art svg label guitar />` |
| `kit/Extras.tsx` | `<Strings height />` (six buttons that sound, to tune by), `<Sheet title onClose>`, `<AddSong instrument onClose />`, `<Settings onClose />` |
| `kit/icons.tsx` | `PlayIcon StopIcon LoopIcon BackIcon NextIcon CloseIcon CheckIcon SongIcon CameraIcon PathIcon TodayIcon SettingsIcon GuitarIcon PianoIcon MoreIcon ClockIcon` (`size`) |
| `kit/demo.tsx` | A test page, `kit.html?i=piano&s=silent&v=notes&l=3&show=line&helper=1` |

## Rules for every draft

- Works by touch on an iPad Pro 13" in landscape: 1376 × 1032 from the Home Screen, about 1376 × 940 in Safari. The strip
  on top takes 40 of that. Nothing scrolls except lists. Nothing is cut off. It may be plainer, but must not break, when
  the iPad is upright (1032 × 1376).
- Buttons at least 48 high, the ones used while playing larger. What is touched while playing sits in the lowest quarter.
- Amber means "start" and "now", nothing else. On the piano blue is the right hand and violet the left. Blue also marks the
  bars that repeat. Chord names, finger numbers and everything else are ink. Colour is never the only sign.
- Text for a person who holds an instrument: 17 or larger, 15 for the small print, short words, no jargon.
- While music plays, everything that is not needed steps back and the music grows. A tap anywhere on the music pauses.
  Nothing opens over the music.
- The sound starts from a tap. Stop when a screen closes.

## Names for the check

`node app/drafts/check.cjs a` walks through a draft like a player: it switches the instrument, goes through today's
practice part by part, plays, taps the music to pause, opens songs and the road, listens whether there is sound, and
reports what sticks out, is covered, cut off, too small or on top of something else. `--pictures <folder>` keeps
pictures, `--size 1376x940` is Safari, `--look light` the light look, `--only piano` one instrument.

It finds things by `data-do` (more than one name may stand in it, with spaces between):

| Name | What it is |
| --- | --- |
| `guitar`, `piano` | The two sides of the instrument switch, on the start screen |
| `home`, `songs`, `road` | The way to the three places. Where the road is the start screen, one button carries `home road` |
| `start` | Starts today's practice with its first part, on the start screen |
| `next`, `back`, `leave` | In the practice: next part, part before, close it. `leave` also closes a song |
| `play` | Plays and pauses, one button |
| `again` | Shown when a piece came to its end by itself |
| `full`, `size` | Only in A: opens the full screen of the notes on pause; in it, the other size. `play` and `leave` work there too |
| `data-song="<id>"` | One row in the song list; a tap opens the song |
| `data-now="<kind>"` | On the practice screen: the kind of the part that is on (`ready new drill hard song fun`), and `over` at the end. Nothing outside the practice may carry it |
| `data-playing="true"` or `"false"` | On the screen that shows music, from `music.playing` |
