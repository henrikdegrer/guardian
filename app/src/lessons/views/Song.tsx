// Songs in a session. A song goes round for about a minute and a half and stops by itself. Then the player says how it went:
// it gets a little harder, or the bars where the hand stopped get five rounds. The app never says that it heard anything.
import { useEffect, useMemo, useState } from 'react';
import { useAway } from '../../lib/awake';
import { addScore, type Progress } from '../../lib/progress';
import { rungsTo } from '../../lib/strum';
import { ChordBox } from '../../music/Pictures';
import { useSize } from '../../music/Sheet';
import { useMusic } from '../../music/useMusic';
import type { Song } from '../../types';
import { entryPiece } from '../made';
import { currentStep, mainSongs, songsDue } from '../plan';
import { hardBars, isWinter, nextTempo, rungToday, songKey, tempoToday } from '../songs';
import type { Click, StepSong } from '../types';
import { Choice, Five } from './answers';
import { BarPick, Speed, StrumPick } from './controls';
import { about, lineOf, roundsFor, stepOf, useStage, type Act } from './stage';
import { Loop, barsText } from './tools';

const NUMBERS = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];

/** What stands there after a song went through. The first times are counted, because every song is a step of its own. */
function praise(before: Progress, id: string, tempo: number): string {
  if (before.songs[id]) return `To the end without a stop, at ${tempo}.`;
  const n = Object.keys(before.songs).length + 1;
  return `To the end without a stop. That is your ${NUMBERS[n] ? `${NUMBERS[n]} song` : `song number ${n}`}.`;
}

const PICKUP = 'This tune starts before the 1. Its first note already sounds at the end of the count.';
const PICKUP_CHORDS = 'If you sing along, start before the 1 and strum on the 1.';

/** How long a song goes round before the app asks. Two or three speeds fit into the minutes of a part. */
const WHILE = 90;

export interface SongPlayProps {
  entry: StepSong;
  /** Chords of this step are new, so the strum begins with one stroke for every chord. */
  fresh?: boolean;
  click?: Click;
  /** What stands on the button when it is over. */
  then: string;
  done: () => void;
  /** In a check nothing is asked: the questions of the check come afterwards. */
  quiet?: boolean;
  /** What to do in a check, in place of the words of the song. */
  task?: string;
  /** How long the music goes round, from the first tap on Play. */
  minutes?: number;
}

type Phase = 'look' | 'chords' | 'playing' | 'ask' | 'where' | 'fixing' | 'good';

export function SongPlay({ entry, fresh = false, click, then, done, quiet = false, task, minutes }: SongPlayProps) {
  const stage = useStage();
  const song = stage.songs.find((s) => s.id === entry.id) ?? stage.songs[0];
  const tune = entry.view === 'tune';
  const piece = useMemo(() => entryPiece(song, entry), [song, entry]);
  const climb = useMemo(() => rungsTo(song.beats, entry.strum), [song, entry]);
  // Where to begin is decided once, not again after every answer.
  const [start] = useState(() => {
    const rung = tune ? 0 : quiet ? climb.length - 1 : rungToday(song, entry, fresh, stage.progress);
    return { rung, tempo: quiet ? entry.tempos[0] : tempoToday(song, entry, tune ? undefined : climb[rung], stage.progress) };
  });
  const music = useMusic(piece, { view: tune ? 'notes' : 'chords', level: tune ? entry.level ?? 2 : start.rung + 1, tempo: start.tempo, click: click ?? null });
  const { playing, finished } = music;
  const [phase, setPhase] = useState<Phase>('look');
  const [word, setWord] = useState('');
  const [played, setPlayed] = useState(false);
  /** The bars that are hard in this song, offered when the player did not stop at a place of their own. */
  const [hard, setHard] = useState<{ a: number; b: number } | null>(null);
  const marks = tune ? undefined : climb[music.level - 1];
  const timeUp = stage.left <= 0;
  const rounds = roundsFor(music, piece.bars, minutes ? minutes * 60 : WHILE);

  // What is set in a tap reaches the music only with the next drawing, which still belongs to the tap.
  const [due, setDue] = useState<Parameters<typeof music.play>[0] | null>(null);
  useEffect(() => { if (due) { setDue(null); music.play(due); } }, [due]);

  const play = () => { setPlayed(true); setPhase('playing'); setDue({ start: 0, rounds }); };
  const rest = () => { setPhase('look'); music.setLoop(null); };
  // Before it plays the page shows the first bar.
  useEffect(() => { if (phase === 'look' && !playing && music.bar) music.tapBar(0); }, [phase, playing, music.bar]);
  useEffect(() => {
    if (!finished) return;
    if (phase === 'playing') { if (quiet) done(); else setPhase('ask'); }
    if (phase === 'fixing') { rest(); setWord('Now play it from the start again.'); }
  }, [finished]);
  const stop = () => {
    const early = !music.now || music.now.counting;
    const { round } = music;
    music.stop();
    if (early || phase === 'fixing') rest();
    else if (quiet) done();
    else { setHard(null); setPhase(round > 0 ? 'ask' : 'where'); }
  };
  useAway(playing, () => { music.stop(); rest(); });

  const through = () => {
    const key = songKey(entry, marks);
    setWord(praise(stage.progress, song.id, music.tempo));
    stage.change((p) => ({
      ...p,
      tempos: { ...p.tempos, [key]: addScore(p.tempos[key], music.tempo, stage.now()) },
      songs: { ...p.songs, [song.id]: { at: stage.now(), times: (p.songs[song.id]?.times ?? 0) + 1 } },
    }));
    music.tapBar(0);
    setPhase('good');
  };
  const notYet = () => {
    // Whoever stopped it later than the second bar of a round stopped it where the hand did.
    if (music.bar < 2) {
      const spot = hardBars(song, entry);
      setHard(spot);
      music.tapBar(spot.b);
    }
    setPhase('where');
  };

  if (phase === 'ask') {
    return (
      <stage.Screen title="Did it get to the end?" say={`Yes means: your hand did not stop once. ${tune ? 'A wrong note is fine.' : 'A buzz or a late chord is fine.'}`}>
        <Choice answers={[{ text: 'Yes', go: through }, { text: 'Not yet', go: notYet }]} />
      </stage.Screen>
    );
  }

  const skip: Act = { text: played ? then : 'Skip', go: done };
  if (phase === 'good') {
    // One thing harder. While chords are new the speed goes first, otherwise the strum of the step.
    const faster = nextTempo(entry, music.tempo);
    const fuller = !tune && music.level < climb.length;
    const harder: Act | null = fuller && (!fresh || faster <= music.tempo)
      ? { text: 'A fuller strum', sign: 'next', go: () => { music.setLevel(music.level + 1); music.setTempo(entry.tempos[0]); setWord(`${piece.levels.chords[music.level].text}, slowly at first.`); setPhase('look'); } }
      : faster > music.tempo ? { text: `Again, at ${faster}`, sign: 'play', go: () => { music.setTempo(faster); play(); } } : null;
    const again: Act = { text: `Once more at ${music.tempo}`, go: play };
    return (
      <stage.Screen title={song.title} say={word} main={harder && !timeUp ? harder : { text: then, sign: 'next', go: done }} side={harder && !timeUp ? [again, skip] : [again]}>
        <stage.Sheet music={music} />
      </stage.Screen>
    );
  }
  if (phase === 'where') {
    const { bar } = music;
    const spot = hard && bar === hard.b ? hard : { a: Math.max(0, bar - 1), b: Math.max(bar, Math.min(1, piece.bars - 1)) };
    return (
      <stage.Screen
        title="Where did your hand stop?"
        say={hard && bar === hard.b ? `Tap the bar. Or take ${barsText(spot.a, spot.b).toLowerCase()}, the hardest ones.` : 'Tap another bar if it was there. The bar before it comes along, because the way into a bar is the hard part.'}
        main={{ text: `Five rounds, ${barsText(spot.a, spot.b).toLowerCase()}`, sign: 'play', go: () => { music.setLoop(spot); setPhase('fixing'); setDue({ start: spot.a, rounds: 5, click: 'beats' }); } }}
        side={[{ text: 'From the start', go: () => { rest(); setWord(''); } }, skip]}
        tools={<div className="bp-tools"><BarPick music={music} /></div>}
      >
        <stage.Sheet music={music} taps />
      </stage.Screen>
    );
  }
  if (phase === 'chords') {
    return (
      <stage.Screen title="The chords" say={song.title} main={{ text: 'Back to the song', sign: 'next', go: () => setPhase('look') }}>
        <Chords names={[...new Set(piece.harmony.flat())]} />
      </stage.Screen>
    );
  }
  const long = (rounds * piece.bars * piece.beats * 60) / music.tempo;
  const lasts = rounds > 1 ? `It goes round ${rounds === 2 ? 'twice' : `${rounds} times`}, about ${about(long)}, and stops by itself.` : `Once through, about ${about(long)}.`;
  const smaller = !tune && !quiet && start.rung < climb.length - 1 && music.level === start.rung + 1 ? `To begin: ${piece.levels.chords[start.rung].text.toLowerCase()}. Add more when that is easy.` : '';
  const say = word || [task ?? entry.how, piece.lead > 0 ? (tune ? PICKUP : PICKUP_CHORDS) : '', smaller].filter(Boolean).join(' ');
  return (
    <stage.Screen
      title={song.title}
      say={<>{say} {lasts}</>}
      running={playing}
      line={lineOf(music)}
      main={playing ? { text: 'Stop', sign: 'stop', go: stop } : { text: 'Play', sign: 'play', go: play }}
      side={[...(!tune && piece.bars >= 8 ? [{ text: 'Chords', go: () => setPhase('chords') }] : []), skip]}
      tools={<div className="bp-tools"><Speed music={music} />{!tune && !quiet && climb.length > 1 && <StrumPick music={music} />}</div>}
    >
      <stage.Sheet music={music} />
      {playing && phase === 'fixing' && <div className="ls-under"><Five done={music.round} /></div>}
    </stage.Screen>
  );
}

/** The chord boxes of a song, as large as they fit. */
function Chords({ names }: { names: string[] }) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const across = names.length > 4 ? Math.ceil(names.length / 2) : names.length;
  const down = Math.ceil(names.length / across);
  const size = Math.min(300, width / across - 60, (height / down - 30) / 1.25);
  return <div className="ls-shapes" ref={ref} style={{ gridTemplateColumns: `repeat(${across}, max-content)` }}>{width > 0 && names.map((name) => <ChordBox key={name} name={name} size={size} />)}</div>;
}

// ---------- the parts of a session that are songs ----------

export function SongPart({ step: id, nth, then }: { step: string; nth: number; then: string }) {
  const stage = useStage();
  const step = stepOf(stage, id);
  const entry = step.songs[nth] ?? step.songs[0];
  return <SongPlay entry={entry} fresh={step.chords.length > 0 && mainSongs(step).includes(entry)} then={then} done={stage.next} />;
}

/** The hard bars before the whole song. */
export function SpotPart({ step: id, nth, then }: { step: string; nth: number; then: string }) {
  const stage = useStage();
  const step = stepOf(stage, id);
  const entry = step.songs[nth] ?? step.songs[0];
  const song = stage.songs.find((s) => s.id === entry.id) ?? stage.songs[0];
  const [start] = useState(() => {
    const climb = rungsTo(song.beats, entry.strum);
    const marks = entry.view === 'tune' ? undefined : climb[rungToday(song, entry, step.chords.length > 0, stage.progress)];
    const goal = tempoToday(song, entry, marks, stage.progress);
    return { marks, goal, tempo: Math.max(40, Math.round((goal * 0.85) / 4) * 4) };
  });
  const { a, b } = hardBars(song, entry);
  // They are done when they go as fast as the song today.
  const [exercise] = useState(() => ({ kind: 'loop' as const, song: { ...entry, strum: start.marks }, bars: b - a + 1, within: [a + 1, b + 1] as [number, number], from: start.tempo, target: start.goal }));
  const slower = start.tempo < start.goal ? ', a little slower than the song' : '';
  // Where the app plays some of the chords, the words of the song say what is left for the player.
  const words = entry.mine ? ` ${entry.how}` : stage.progress.sessions.length < 3 ? ' They come first, so that the song runs later.' : '';
  return <Loop exercise={exercise} title={song.title} last={null} tempo={start.tempo} then={then} done={stage.next} say={`${barsText(a, b)}${slower}.${words}`} />;
}

/** Songs to choose from as large cards. */
export function SongCards({ songs, note, onPick }: { songs: Song[]; note: (song: Song) => string; onPick: (song: Song) => void }) {
  return (
    <div className="ls-cards" style={{ gridTemplateColumns: `repeat(${songs.length === 4 ? 2 : Math.min(3, songs.length)}, minmax(0, 1fr))` }}>
      {songs.map((song) => <button type="button" key={song.id} onClick={() => onPick(song)}><b>{song.title}</b><span>{note(song)}</span></button>)}
    </div>
  );
}

/** A song outside the plan: it is played the way the player knows it by now, not the way a later step will teach it. */
const plainEntry = (stage: ReturnType<typeof useStage>, song: Song): StepSong => {
  const step = currentStep(stage.steps, stage.progress, stage.now());
  const reached = stage.steps.filter((s) => s === step || stage.progress.done[s.id]);
  const known = reached.flatMap((s) => s.songs).filter((entry) => entry.id === song.id);
  return known[known.length - 1] ?? { id: song.id, how: '', view: 'chords', tempos: [Math.max(40, Math.round((song.tempo * 0.7) / 2) * 2), song.tempo] };
};

const daysAgo = (at: number, now: number) => {
  const days = Math.floor((now - at) / 86_400_000);
  return days < 1 ? 'today' : days === 1 ? 'yesterday' : days < 14 ? `${days} days ago` : days < 60 ? `${Math.round(days / 7)} weeks ago` : `${Math.round(days / 30)} months ago`;
};

/** Finished songs come back, the ones that waited longest first. */
export function OldPart({ then, away }: { then: string; away: boolean }) {
  const stage = useStage();
  const [song, setSong] = useState<Song | null>(null);
  const due = songsDue(stage.progress, stage.now());
  const played = Object.entries(stage.progress.songs).sort(([, a], [, b]) => a.at - b.at).map(([id]) => id);
  const list = [...new Set([...due, ...played])].flatMap((id) => stage.songs.find((s) => s.id === id) ?? []).slice(0, 6);
  const choice = list.length ? list : stage.steps[0].songs.flatMap((entry) => stage.songs.find((s) => s.id === entry.id) ?? []).slice(0, 3);
  if (song) return <SongPlay key={song.id} entry={plainEntry(stage, song)} then="Another song" done={() => setSong(null)} />;
  return (
    <stage.Screen
      title={away ? 'Good to have you back' : 'Songs you can play'}
      say={away ? 'Tap a song you know. Nothing is counted today. Your hands will remember.' : 'Tap a song. The ones that waited longest come first, so that they stay yours.'}
      main={{ text: then, sign: 'next', go: stage.next }}
    >
      <SongCards songs={choice} note={(s) => (stage.progress.songs[s.id] ? `Played ${daysAgo(stage.progress.songs[s.id].at, stage.now())}` : 'An easy one')} onPick={setSong} />
    </stage.Screen>
  );
}

/** The last minutes: anything the player likes. */
export function LikedPart({ then, step, first }: { then: string; step?: string; first?: boolean }) {
  const stage = useStage();
  const [song, setSong] = useState<Song | null>(null);
  const evening = stage.progress.sessions.length;
  // One old song that has waited long, another one every evening. Carols wait for winter.
  const waiting = songsDue(stage.progress, stage.now()).filter((id) => isWinter(stage.now()) || stage.songs.find((s) => s.id === id)?.shelf !== 'xmas');
  const due = waiting.length ? [waiting[evening % waiting.length]] : [];
  const top = Object.entries(stage.progress.songs).sort(([, a], [, b]) => b.times - a.times || b.at - a.at).map(([id]) => id).slice(0, 6);
  const turn = (evening * 2) % Math.max(1, top.length);
  const liked = [...top.slice(turn), ...top.slice(0, turn)];
  const own = stage.songs.filter((s) => s.imported).map((s) => s.id);
  const near = step ? stepOf(stage, step).songs.map((entry) => entry.id) : ['oj', 'sn', 'am'];
  const list = [...new Set([...own.slice(0, 1), ...due, ...liked.slice(0, 2), ...near])].flatMap((id) => stage.songs.find((s) => s.id === id) ?? []).slice(0, 3);
  if (song) return <SongPlay key={song.id} entry={plainEntry(stage, song)} then={then} done={stage.next} />;
  const fun = step ? stepOf(stage, step).fun : undefined;
  return (
    <stage.Screen
      title={first ? 'Play something you know' : 'Play for yourself'}
      say={first ? 'With or without the app. It warms up your hands, and nothing is judged.' : `${fun ?? 'Play anything you like, with or without the app.'} Or tap a song.`}
      main={{ text: then, sign: 'next', go: stage.next }}
    >
      <SongCards songs={list} note={(s) => (s.imported ? 'Your own' : due.includes(s.id) ? `Played ${daysAgo(stage.progress.songs[s.id].at, stage.now())}` : stage.progress.songs[s.id] ? 'You can play this one' : s.meta.split(' · ')[0])} onPick={setSong} />
    </stage.Screen>
  );
}
