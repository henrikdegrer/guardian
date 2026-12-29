// Songs in a session. A song goes round for about a minute and a half and stops by itself. Then the player says how it went:
// it gets a little harder, or the bars where the hand stopped get five rounds. The app never says that it heard anything.
import { useEffect, useMemo, useState } from 'react';
import { useAway } from '../../lib/awake';
import { addScore, endedWhole, isFinished, playedWhole, sessionsOn, type Progress } from '../../lib/progress';
import { rungsTo } from '../../lib/strum';
import { ChordBox } from '../../music/Pictures';
import { useSize } from '../../music/Sheet';
import { shapeIn, type AnyPiece } from '../../music/piece';
import { SILENT, useMusic } from '../../music/useMusic';
import { isChart } from '../../piano';
import { PianoChords } from '../piano/Pictures';
import { opening } from '../../piano/stand';
import type { Song } from '../../types';
import { entryPiece } from '../made';
import { currentStep, mainSongs, songsDue } from '../plan';
import { chordsNeeded, firstSongs, hardBars, inAnyTime, isWinter, nextTempo, playedFirst, rungToday, sameEvening, songAt, songKey, tempoToday } from '../songs';
import type { Click, Step, StepSong } from '../types';
import { Choice, Five } from './answers';
import { BarPick, Speed, StrumPick } from './controls';
import { about, lineOf, roundsFor, stepOf, useStage, useTimeUp, type Act } from './stage';
import { Loop, barsText } from './tools';

const NUMBERS = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];

/** What stands there after a song went through. The first times are counted, because every song is a step of its own. One part, or a few bars, are not the song yet. */
function praise(before: Progress, { id, part, bars }: StepSong, tempo: number): string {
  if (bars) return `These bars without a stop, at ${tempo}.`;
  if (part) return `The ${part.toLowerCase()} to the end without a stop, at ${tempo}.`;
  const whole = endedWhole(before, 'guitar');
  if (whole.has(id)) return `To the end without a stop, at ${tempo}.`;
  const n = whole.size + 1;
  return `To the end without a stop. That is your ${NUMBERS[n] ? `${NUMBERS[n]} song` : `song number ${n}`}.`;
}

/** At the piano a step often begins with a few bars of a song. They are not called a song. */
function pianoPraise(before: Progress, entry: StepSong, tempo: number): string {
  if (entry.bars) return `These bars without a stop, at ${tempo}.`;
  if (entry.hand === 'l') return `The left hand to the end without a stop, at ${tempo}.`;
  const whole = playedWhole(before);
  // Who played already has whole songs that the app does not know of.
  if (whole.has(entry.id) || before.start !== 'nothing') return `To the end without a stop, at ${tempo}.`;
  const n = whole.size + 1;
  return `To the end without a stop. That is your ${NUMBERS[n] ? `${NUMBERS[n]} whole song` : `whole song number ${n}`}.`;
}

// The count is named by its order, not by its look: which count is the lighter one differs between the two looks.
const PICKUP = 'This tune starts before the 1. Its first note already sounds at the end of the last count.';
/** The left hand alone has no pickup of its own. */
const PICKUP_LEFT = 'The tune starts before the 1. Your left hand comes in on the 1.';
const PICKUP_CHORDS = 'If you sing along, start before the\u00a01 and strum on the\u00a01.';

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
  /** Played for fun: when the time is up, nobody asks where the hand stopped. */
  free?: boolean;
}

type Phase = 'look' | 'chords' | 'playing' | 'ask' | 'where' | 'fixing' | 'good';

export function SongPlay({ entry, fresh = false, click, then, done, quiet = false, task, minutes, free = false }: SongPlayProps) {
  const stage = useStage();
  const song = stage.songs.find((s) => s.id === entry.id) ?? stage.songs[0];
  // A song of the piano has the same levels with and without a tune.
  const tune = entry.view === 'tune' || !!song.piano;
  const piece = useMemo(() => entryPiece(song, entry), [song, entry]);
  const climb = useMemo(() => rungsTo(song.beats, entry.strum), [song, entry]);
  // Where to begin is decided once, not again after every answer.
  const [start] = useState(() => {
    const rung = tune ? 0 : quiet ? climb.length - 1 : rungToday(song, entry, fresh, stage.progress);
    return { rung, tempo: quiet ? entry.tempos[0] : tempoToday(song, entry, tune ? undefined : climb[rung], stage.progress) };
  });
  const music = useMusic(piece, { view: tune ? 'notes' : 'chords', level: tune ? entry.level ?? 2 : start.rung + 1, tempo: start.tempo, click: click ?? null, mute: entry.hand && { [entry.hand]: true } });
  const { playing, finished } = music;
  const [phase, setPhase] = useState<Phase>('look');
  const [word, setWord] = useState('');
  const [played, setPlayed] = useState(false);
  /** Its hard bars were played, though not yet the song. */
  const [tried, setTried] = useState(false);
  /** The bars that are hard in this song, offered when the player did not stop at a place of their own. */
  const [hard, setHard] = useState<{ a: number; b: number } | null>(null);
  const marks = tune ? undefined : climb[music.level - 1];
  const timeUp = useTimeUp(`${phase} ${playing} ${word}`);
  const rounds = roundsFor(music, piece.bars, minutes ? minutes * 60 : WHILE);

  // What is set in a tap reaches the music only with the next drawing, which still belongs to the tap.
  const [due, setDue] = useState<Parameters<typeof music.play>[0] | null>(null);
  useEffect(() => { if (due) { setDue(null); music.play(due); } }, [due]);

  const play = () => { stage.played(song.id); music.setLoop(null); setPlayed(true); setPhase('playing'); setDue({ start: 0, rounds }); };
  const rest = () => { setPhase('look'); music.setLoop(null); };
  /** Some bars five times, with the click. After that the song begins again. */
  const five = ({ a, b }: { a: number; b: number }) => { stage.played(song.id); setTried(true); music.setLoop({ a, b }); setPhase('fixing'); setDue({ start: a, rounds: 5, click: 'beats' }); };
  const late = stage.left <= 0;
  const again = late ? 'Play it once more from the start, or go on.' : played ? 'Now play it from the start again.' : 'Now play it from the start.';
  const where = () => { if (free && late) { rest(); setWord(again); } else setPhase('where'); };
  // Before it plays the page shows the first bar.
  useEffect(() => { if (phase === 'look' && !playing && music.bar) music.tapBar(0); }, [phase, playing, music.bar]);
  useEffect(() => {
    if (!finished) return;
    if (phase === 'playing') { if (quiet) done(); else setPhase('ask'); }
    if (phase === 'fixing') { rest(); setWord(again); }
  }, [finished]);
  const stop = () => {
    const early = !music.now || music.now.counting;
    const { round, bar } = music;
    music.stop();
    if (early || phase === 'fixing') rest();
    else if (quiet) done();
    else {
      setHard(null);
      // Whoever stops in the last bar has played to the end.
      if (round > 0 || (rounds === 1 && bar === piece.bars - 1)) setPhase('ask'); else where();
    }
  };
  useAway(playing, () => { music.stop(); rest(); });

  const through = () => {
    const key = songKey(entry, marks);
    setWord(song.piano ? pianoPraise(stage.progress, entry, music.tempo) : praise(stage.progress, entry, music.tempo));
    stage.change((p) => {
      const { at, times } = p.songs[song.id] ?? { at: 0, times: 0 };
      return {
        ...p,
        tempos: { ...p.tempos, [key]: addScore(p.tempos[key], music.tempo, stage.now()) },
        // One evening counts once, however often the song went well in it.
        songs: { ...p.songs, [song.id]: { at: stage.now(), times: sameEvening(at, stage.now()) ? times : times + 1 } },
      };
    });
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
    where();
  };

  if (phase === 'ask') {
    return (
      <stage.Screen title="Did you keep going to the end?" say={song.piano ? 'Yes means: you did not stop once. A wrong note is fine.' : `Yes means: your hand did not stop once. ${tune ? 'A wrong note is fine.' : 'A buzz or a late chord is fine.'}`}>
        <Choice answers={[{ text: 'Yes', go: through }, { text: 'Not yet', go: notYet }]} />
      </stage.Screen>
    );
  }

  const skip: Act = played || tried ? { text: then, go: done } : { text: 'Skip', skip: true, go: done };
  if (phase === 'good') {
    // One thing harder. While chords are new the speed goes first, otherwise the strum of the step.
    const faster = nextTempo(entry, music.tempo);
    const fuller = !tune && music.level < climb.length;
    const harder: Act | null = fuller && (!fresh || faster <= music.tempo)
      ? { text: 'A fuller strum', sign: 'next', go: () => { music.setLevel(music.level + 1); music.setTempo(entry.tempos[0]); setWord(`${piece.levels.chords[music.level].text}, slowly at first.`); setPhase('look'); } }
      : faster > music.tempo ? { text: `Again, at ${faster}`, sign: 'play', go: () => { music.setTempo(faster); play(); } } : null;
    const same: Act = { text: `Once more at ${music.tempo}`, go: play };
    return (
      <stage.Screen title={song.title} say={word} main={harder && !timeUp ? harder : { text: then, sign: 'next', go: done }} side={harder && !timeUp ? [same, skip] : [same]}>
        <stage.Sheet music={music} />
      </stage.Screen>
    );
  }
  if (phase === 'where') {
    const { bar } = music;
    const spot = hard && bar === hard.b ? hard : { a: Math.max(0, bar - 1), b: Math.max(bar, Math.min(1, piece.bars - 1)) };
    const fiveOf = (bars: { a: number; b: number }): Act => ({ text: `Five rounds, ${barsText(bars.a, bars.b).toLowerCase()}`, sign: 'play', go: () => five(bars) });
    // In a short song the hard place is all of it. Then it helps to play it slower.
    const slower = Math.max(40, Math.round((music.tempo * 0.9) / 4) * 4);
    const all = spot === hard && spot.a === 0 && bar === piece.bars - 1;
    const acts: Act[] = all
      ? [{ text: slower < music.tempo ? `Again, a little slower, at ${slower}` : `Again, at ${music.tempo}`, sign: 'play', go: () => { music.setTempo(slower); play(); } }, fiveOf({ a: Math.max(0, bar - 1), b: bar })]
      : [fiveOf(spot), { text: 'From the start', go: () => { rest(); setWord(''); } }];
    return (
      <stage.Screen
        title={song.piano ? 'Where did you stop?' : 'Where did your hand stop?'}
        say={all ? 'Tap the bar. Or play the whole song again.' : spot === hard ? `Tap the bar${song.piano ? ', or go to it with minus and plus' : ''}. Or take ${barsText(spot.a, spot.b).toLowerCase()}, ${entry.mine?.length ? 'where your chord comes' : song.piano && !entry.loop ? 'where the most happens' : 'the hardest ones'}.` : 'Tap another bar if it was there. The bar before it comes along, because the way into a bar is the hard part.'}
        main={timeUp ? { text: then, sign: 'next', go: done } : acts[0]}
        side={timeUp ? acts : [acts[1], skip]}
        tools={<div className="bp-tools"><BarPick music={music} /></div>}
      >
        <stage.Sheet music={music} taps />
      </stage.Screen>
    );
  }
  if (phase === 'chords') {
    const deep = entry.hand === 'l' || entry.level === 1;
    return (
      <stage.Screen title="The chords" say={!song.piano ? song.title : `${song.title}. ${deep ? 'These are the deep notes for your left hand.' : (entry.level ?? 2) < 3 ? 'All of them are for the right hand.' : 'Blue is the right hand. The deep note of the left hand stands in rose.'}`} main={{ text: 'Back to the song', sign: 'next', go: () => setPhase('look') }}>
        {song.piano ? <PianoChords names={[...new Set(piece.harmony.flat())]} hands={deep ? 'l' : (entry.level ?? 2) < 3 ? 'r' : 'both'} /> : <Chords names={[...new Set(piece.harmony.flat())]} piece={piece} />}
      </stage.Screen>
    );
  }
  const long = (rounds * piece.bars * piece.beats * 60) / music.tempo;
  const lasts = rounds > 1 ? `It goes round ${rounds === 2 ? 'twice' : `${rounds} times`}, about ${about(long)}, and stops by itself.` : `Once through, about ${about(long)}.`;
  const smaller = !tune && !quiet && start.rung < climb.length - 1 && music.level === start.rung + 1 ? `To begin: ${piece.levels.chords[start.rung].name.toLowerCase()}. Add more when that is easy.` : '';
  const say = word || [task ?? entry.how, piece.lead > 0 ? (entry.hand === 'l' ? PICKUP_LEFT : tune ? PICKUP : PICKUP_CHORDS) : '', smaller].filter(Boolean).join(' ');
  const begin: Act = { text: 'Play', sign: 'play', go: play };
  // When the time is up, the large button leads on.
  const over = timeUp && played && !quiet;
  // At the piano there is no part for the hard bars before the song. Who wants to begin with them can.
  const spot = song.piano && entry.loop && !quiet && !free && !played && !word && !task ? hardBars(song, entry) : null;
  // A long song from chord names has no room for the keys. They are one tap away.
  const names = tune ? piece.instrument === 'piano' && isChart(piece.song) && piece.bars > 8 : piece.bars >= 8;
  return (
    <stage.Screen
      title={song.title}
      say={music.silent ? SILENT : <>{say} {lasts}</>}
      running={playing}
      line={lineOf(music)}
      main={playing ? { text: 'Stop', sign: 'stop', go: stop } : over ? { text: then, sign: 'next', go: done } : begin}
      side={over ? [begin] : [...(spot ? [{ text: `${barsText(spot.a, spot.b)} first`, go: () => five(spot) }] : []), ...(names ? [{ text: 'Chords', go: () => { music.stop(); setPhase('chords'); } }] : []), played ? { text: 'Go on', go: done } : skip]}
      tools={<div className="bp-tools"><Speed music={music} />{!tune && !quiet && climb.length > 1 && <StrumPick music={music} />}<stage.Fingers music={music} /></div>}
    >
      <stage.Sheet music={music} />
      {playing && phase === 'fixing' && <div className="ls-under"><Five done={music.round} /></div>}
    </stage.Screen>
  );
}

/** The chord boxes of a song, as large as they fit. */
function Chords({ names, piece }: { names: string[]; piece: AnyPiece }) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const across = names.length > 4 ? Math.ceil(names.length / 2) : names.length;
  const down = Math.ceil(names.length / across);
  const size = Math.min(300, width / across - 60, (height / down - 30) / 1.25);
  return <div className="ls-shapes" ref={ref} style={{ gridTemplateColumns: `repeat(${across}, max-content)` }}>{width > 0 && names.map((name) => <ChordBox key={name} name={name} shape={shapeIn(piece, name)} size={size} />)}</div>;
}

// ---------- the parts of a session that are songs ----------

export function SongPart({ step: id, nth, then }: { step: string; nth: number; then: string }) {
  const stage = useStage();
  const step = stepOf(stage, id);
  const entry = songAt(step, nth) ?? step.songs[0];
  // Also a song that has waited for its season since midnight, while this session was left.
  const main = mainSongs(step).includes(entry) || (!step.songs.includes(entry) && entry.view === step.songs[0].view);
  return <SongPlay entry={entry} fresh={step.chords.length > 0 && main} then={then} done={stage.next} />;
}

/** The hard bars before the whole song. */
export function SpotPart({ step: id, nth, then }: { step: string; nth: number; then: string }) {
  const stage = useStage();
  const step = stepOf(stage, id);
  const entry = songAt(step, nth) ?? step.songs[0];
  const song = stage.songs.find((s) => s.id === entry.id) ?? stage.songs[0];
  const [start] = useState(() => {
    const climb = rungsTo(song.beats, entry.strum);
    const marks = entry.view === 'tune' || song.piano ? undefined : climb[rungToday(song, entry, step.chords.length > 0, stage.progress)];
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
const plainEntry = (stage: ReturnType<typeof useStage>, song: Song, asOpened = false): StepSong => {
  const { steps, progress } = stage;
  const step = currentStep(steps, progress, stage.now());
  const reached = steps.filter((s) => s === step || progress.done[s.id]);
  // In the step of today a song that waits for its season counts only when it had a turn there: until then no evening brings that form.
  const met = (s: Step) => inAnyTime(s).filter((entry) => progress.done[s.id] || s.songs.includes(entry) || progress.turns[`${s.id} ${songKey(entry)}`]);
  const known = reached.flatMap(met).filter(({ id }) => id === song.id);
  if (song.piano) {
    // Someone who knows a whole tune does not get only the bars that are new.
    const whole = known.filter(({ bars, part, hand }) => !bars && !part && !hand);
    // And nobody meets a new version of a song here: it is the last one that went through already, or that a check was about.
    const checked = new Set(reached.filter((s) => ['check', 'nearly'].includes(progress.done[s.id]?.how)).flatMap((s) => s.songs));
    const went = (list: StepSong[]) => list.filter((entry) => checked.has(entry) || progress.tempos[songKey(entry)]?.length).at(-1);
    if (known.length && !asOpened) return went(whole) ?? went(known) ?? whole[0] ?? known[0];
    // On the level it opens with on the stand: the tune or the low notes alone, and a song from a sheet as it is printed.
    const { level, tempo } = opening(song.piano);
    return { id: song.id, how: '', view: isChart(song.piano) ? 'chords' : 'tune', level, tempos: tempo < song.tempo ? [tempo, song.tempo] : [song.tempo] };
  }
  const entry = known.pop();
  // The steps before the one with whole tunes have easier forms than the first evening.
  const easier = steps.slice(0, steps.findIndex(({ id }) => id === 'tune-from-tab'));
  const early = playedFirst(song, progress);
  if (early && !reached.some((s) => !easier.includes(s) && met(s).some(({ id }) => id === song.id))) return early;
  const tempos = [Math.max(40, Math.round((song.tempo * 0.7) / 2) * 2), song.tempo];
  if (!entry) return { id: song.id, how: '', view: song.chords.some((bar) => bar.trim()) ? 'chords' : 'tune', tempos };
  if (entry.mine) {
    const taught = reached.filter((s) => progress.done[s.id] || sessionsOn(progress, s.id) > 0).flatMap((s) => s.chords);
    const whole = { ...entry, mine: undefined };
    if (chordsNeeded(song, whole).every((name) => taught.includes(name))) {
      // The chords of a step that was left out were never shown here: the song comes whole, but the page does not say "know".
      const shown = reached.filter((s) => isFinished(progress, s.id) || sessionsOn(progress, s.id) > 0).flatMap((s) => s.chords);
      const all = chordsNeeded(song, whole).every((name) => shown.includes(name));
      return { ...whole, how: all ? 'Now you know all the chords of this song.' : 'Every chord of this song is behind you, some in steps you left out.' };
    }
  }
  return entry;
};

/** The same for a song that is played for fun. At the piano the words of a step explain what was new in it, and that is over once it went through. */
const funEntry = (stage: ReturnType<typeof useStage>, song: Song, asOpened = false): StepSong => {
  const entry = plainEntry(stage, song, asOpened);
  return song.piano && !entry.hand && stage.progress.songs[song.id] ? { ...entry, how: '' } : entry;
};

const daysAgo = (at: number, now: number) => {
  const days = Math.floor((now - at) / 86_400_000);
  return days < 1 ? 'today' : days === 1 ? 'yesterday' : days < 14 ? `${days} days ago` : days < 60 ? `${Math.round(days / 7)} weeks ago` : `${Math.round(days / 30)} months ago`;
};

/** Carols wait for winter. Until then the player gets the other songs of these. */
export const inTime = (stage: ReturnType<typeof useStage>, ids: string[]) => {
  const carol = (id: string) => !isWinter(stage.now()) && stage.songs.find((s) => s.id === id)?.shelf === 'xmas';
  return { others: ids.filter((id) => !carol(id)), carols: ids.filter(carol) };
};

/** Finished songs come back, the ones that waited longest first. Outside winter the carols stand behind the others. */
export function OldPart({ then, away }: { then: string; away: boolean }) {
  const stage = useStage();
  const [entry, setEntry] = useState<StepSong | null>(null);
  const due = songsDue(stage.progress, stage.now());
  const played = Object.entries(stage.progress.songs).sort(([, a], [, b]) => a.at - b.at).map(([id]) => id);
  const { others, carols } = inTime(stage, [...new Set([...due, ...played])]);
  const list = [...others, ...carols].flatMap((id) => stage.songs.find((s) => s.id === id) ?? []).slice(0, 6);
  const choice = list.length ? list : stage.steps[0].songs.flatMap((entry) => stage.songs.find((s) => s.id === entry.id) ?? []).slice(0, 3);
  if (entry) return <SongPlay key={entry.id} entry={entry} then="Another song" done={() => setEntry(null)} />;
  return (
    <stage.Screen
      title={away ? 'Good to have you back' : 'Songs you can play'}
      say={away ? 'Tap a song you know. There is no goal today. Your hands will remember.' : 'Tap a song. The ones that waited longest come first, so that they stay yours.'}
      main={{ text: then, sign: 'next', go: stage.next }}
    >
      <SongCards songs={choice} note={(s) => (stage.progress.songs[s.id] ? `Played ${daysAgo(stage.progress.songs[s.id].at, stage.now())}` : 'An easy one')} onPick={(s) => setEntry(funEntry(stage, s))} />
    </stage.Screen>
  );
}

/** For someone who has played nothing in the app yet: songs that many people know. At the piano they are the same all year, so none of them is a carol. */
const WELL_KNOWN = { guitar: ['oj', 'sn', 'am'], piano: ['gn', 'oj', 'sa'] };
/** On the guitar these come before a carol outside winter. */
const NO_CAROLS = ['sa', 'ag'];

/** The last minutes: anything the player likes. */
export function LikedPart({ then, step, first }: { then: string; step?: string; first?: boolean }) {
  const stage = useStage();
  const [entry, setEntry] = useState<StepSong | null>(null);
  const evening = stage.progress.sessions.length;
  // One old song that has waited long, another one every evening.
  const waiting = inTime(stage, songsDue(stage.progress, stage.now())).others;
  const due = waiting.length ? [waiting[evening % waiting.length]] : [];
  const top = inTime(stage, Object.entries(stage.progress.songs).sort(([, a], [, b]) => b.times - a.times || b.at - a.at).map(([id]) => id)).others.slice(0, 6);
  const turn = (evening * 2) % Math.max(1, top.length);
  const liked = [...top.slice(turn), ...top.slice(0, turn)];
  const own = stage.songs.filter((s) => s.imported).map((s) => s.id);
  const piano = stage.instrument === 'piano';
  // Who plays the piano already gets whole tunes on the first evening, not the few bars of the first step.
  const whole = !!first && piano;
  // Some steps have few songs that are no carols. Then another song that the player likes comes before the carols.
  const near = inTime(stage, step && !whole ? stepOf(stage, step).songs.map((entry) => entry.id) : WELL_KNOWN[stage.instrument]);
  const early = first && !piano ? firstSongs(stage.now()) : [];
  const list = (early.length ? early.map(({ id }) => id) : [...new Set([...own.slice(0, 1), ...due, ...liked.slice(0, 2), ...near.others, ...liked, ...(near.carols.length && !piano ? NO_CAROLS : []), ...near.carols])]).flatMap((id) => stage.songs.find((s) => s.id === id) ?? []).slice(0, 3);
  if (entry) return <SongPlay key={entry.id} entry={entry} then={then} done={stage.next} free />;
  const fun = step ? stepOf(stage, step).fun : undefined;
  return (
    <stage.Screen
      title={first ? 'Play something you know' : 'Play for yourself'}
      say={first ? 'With or without the app. It warms up your hands, and nothing is judged.' : `${fun ?? 'Play anything you like, with or without the app.'} Or tap a song.`}
      main={{ text: then, sign: 'next', go: stage.next }}
    >
      <SongCards songs={list} note={(s) => (s.imported ? 'Your own' : due.includes(s.id) ? `Played ${daysAgo(stage.progress.songs[s.id].at, stage.now())}` : stage.progress.songs[s.id] ? 'You can play this one' : s.meta.split(' · ')[0])} onPick={(s) => setEntry(early.find(({ id }) => id === s.id) ?? funEntry(stage, s, whole))} />
    </stage.Screen>
  );
}
