// Songs in a session. A new song is played once through, then the bar where the hand stopped gets five rounds, and then the
// song comes again. The app never says that it heard a mistake: the player says how it went.
import { useEffect, useMemo, useState } from 'react';
import { useScreenOn } from '../../lib/awake';
import { addScore, type Progress } from '../../lib/progress';
import { rungsTo } from '../../lib/strum';
import { CountIn, Tempo } from '../../music/Bits';
import { useMusic } from '../../music/useMusic';
import type { Song } from '../../types';
import { entryPiece } from '../made';
import { currentStep, mainSongs, songsDue } from '../plan';
import { easierBars, hardBars, nextTempo, rungToday, simplified, songKey, tempoToday } from '../songs';
import type { Click, StepSong } from '../types';
import { Choice, Five } from './answers';
import { stepOf, useStage, type Act } from './stage';
import { Loop } from './tools';

const NUMBERS = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];

/** What the player hears after a song went through. The first times are counted, because every song is a step of its own. */
function praise(before: Progress, id: string): string {
  if (before.songs[id]) return 'You got to the end without a stop.';
  const n = Object.keys(before.songs).length + 1;
  return `You got to the end. That is your ${NUMBERS[n] ? `${NUMBERS[n]} song` : `song number ${n}`}.`;
}

/** What is different from the paper, in one line. */
function easierText(song: Song, entry: StepSong): string {
  const bars = easierBars(song, entry);
  if (!bars.length) return '';
  const easy = simplified(song, entry);
  const now = (bar: number) => easy.chords[bar].replace('*', '').trim();
  const kinds = [...new Set(bars.map(({ bar, written }) => `${written.replace(' ', ' and ')} is played as ${now(bar)}`))];
  return `A little easier today: ${kinds.slice(0, 3).join(', ')}.`;
}

const PICKUP = 'This tune starts before the 1. Its first note already sounds at the end of the count-in.';
const PICKUP_CHORDS = 'The tune starts before the 1. Wait for the 1 with your first strum.';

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
}

type Phase = 'look' | 'playing' | 'ask' | 'where' | 'fixing' | 'good';

export function SongPlay({ entry, fresh = false, click, then, done, quiet = false }: SongPlayProps) {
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
  const music = useMusic(piece, { view: tune ? 'notes' : 'chords', level: tune ? entry.level ?? 2 : start.rung + 1, tempo: start.tempo, rounds: Infinity, click: click ?? null });
  const [phase, setPhase] = useState<Phase>('look');
  const [word, setWord] = useState('');
  const [bar, setBar] = useState(0);
  const marks = tune ? undefined : climb[music.level - 1];
  useScreenOn(music.playing);

  // When the minutes are over the song still comes to its end.
  const timeUp = stage.left <= 0;
  useEffect(() => { if (timeUp && phase === 'playing') music.finish(); }, [timeUp, phase]);
  const over = (rounds: number) => {
    if (quiet) { done(); return; }
    setBar(music.bar);
    setPhase(rounds > 0 ? 'ask' : 'where');
  };
  useEffect(() => {
    if (!music.finished) return;
    if (phase === 'playing') over(1);
    if (phase === 'fixing') { music.setLoop(null); music.tapBar(0); setPhase('look'); setWord('Now once through again'); }
  }, [music.finished]);

  const play = () => { setWord(''); setPhase('playing'); music.play(); };
  const again = () => { setWord(''); setPhase('playing'); music.play({ start: 0 }); };
  const stop = () => { const { round } = music; music.stop(); if (phase === 'fixing') { music.setLoop(null); setPhase('look'); } else over(round); };
  const fix = (at: number) => {
    music.setLoop({ a: Math.max(0, at - 1), b: at });
    setPhase('fixing');
  };
  // The loop has to be in place before it can be played, so it starts one moment after the tap.
  const [toStart, setToStart] = useState(false);
  useEffect(() => { if (toStart && music.loop) { setToStart(false); music.play({ rounds: 5, click: 'beats' }); } }, [toStart, music.loop]);

  const through = () => {
    const key = songKey(entry, marks);
    setWord(praise(stage.progress, song.id));
    stage.change((p) => ({
      ...p,
      tempos: { ...p.tempos, [key]: addScore(p.tempos[key], music.tempo, stage.now()) },
      songs: { ...p.songs, [song.id]: { at: stage.now(), times: (p.songs[song.id]?.times ?? 0) + 1 } },
    }));
    music.tapBar(0);
    setPhase('good');
  };
  /** One thing harder: first the speed, then the next strum. */
  const harder = () => {
    const next = nextTempo(entry, music.tempo);
    if (next > music.tempo) { music.setTempo(next); setWord(`Now at ${next}`); }
    else if (!tune && music.level < climb.length) { music.setLevel(music.level + 1); music.setTempo(entry.tempos[0]); setWord('Now with a fuller strum'); }
    music.tapBar(0);
    setPhase('look');
  };
  const canGrow = nextTempo(entry, music.tempo) > music.tempo || (!tune && music.level < climb.length);

  if (phase === 'ask') {
    return (
      <stage.Screen title="Did your hand get through without a stop?" say={tune ? 'A wrong note does not count as a stop.' : 'A buzz or a late chord does not count as a stop.'}>
        <Choice answers={[{ text: 'Yes', go: through }, { text: 'Not yet', note: 'it stopped somewhere', go: () => setPhase('where') }]} />
      </stage.Screen>
    );
  }
  if (phase === 'good') {
    return (
      <stage.Screen title={song.title} say={word} main={timeUp || !canGrow ? { text: then, sign: 'next', go: done } : { text: 'Again, a little harder', sign: 'loop', go: harder }} side={timeUp || !canGrow ? [{ text: 'Play it again', go: again }] : [{ text: then, go: done }]}>
        <stage.Sheet music={music} />
      </stage.Screen>
    );
  }
  if (phase === 'where') {
    const at = music.bar;
    return (
      <stage.Screen
        title={`Bars ${Math.max(1, at)} and ${at + 1 === 1 ? 2 : at + 1}, five rounds`}
        say="Tap the bar where your hand stopped, if it was another one. Its neighbour comes with it, because the way into a bar is the hard part."
        main={{ text: 'Go round these two', sign: 'play', go: () => { fix(Math.max(1, music.bar)); setToStart(true); } }}
        side={[{ text: 'From the start', go: () => { music.tapBar(0); setPhase('look'); setWord(''); } }, { text: then, go: done }]}
        tools={<Tempo music={music} />}
      >
        <stage.Sheet music={music} />
      </stage.Screen>
    );
  }
  const { playing, now } = music;
  const hints = [entry.how, piece.lead > 0 ? (tune ? PICKUP : PICKUP_CHORDS) : '', easierText(song, entry)].filter(Boolean).join(' ');
  const first: Act = { text: `Play at ${music.tempo}`, sign: 'play', go: play };
  return (
    <stage.Screen
      title={word || song.title}
      say={playing ? undefined : word ? song.title : hints}
      running={playing}
      main={playing ? { text: 'Stop', sign: 'stop', go: stop } : first}
      side={playing ? [] : [{ text: then, go: done }]}
      tools={playing ? undefined : <><Tempo music={music} />{!tune && climb.length > 1 && <StrumPick music={music} />}</>}
    >
      <stage.Sheet music={music} />
      <div className="ls-under">{now?.counting ? <CountIn music={music} /> : phase === 'fixing' ? <Five done={music.round} /> : null}</div>
    </stage.Screen>
  );
}

/** Fewer strums or more of them. */
export function StrumPick({ music }: { music: ReturnType<typeof useMusic> }) {
  const at = music.levels.find((level) => level.n === music.level);
  return (
    <div className="ls-pick" role="group" aria-label="Strum">
      <button type="button" aria-label="Fewer strums" disabled={music.level <= 1} onClick={() => music.setLevel(music.level - 1)}>−</button>
      <span><b>{at?.name}</b><small>strum</small></span>
      <button type="button" aria-label="More strums" disabled={music.level >= music.levels.length} onClick={() => music.setLevel(music.level + 1)}>+</button>
    </div>
  );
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
    return { marks, tempo: Math.max(40, Math.round((tempoToday(song, entry, marks, stage.progress) * 0.85) / 2) * 2) };
  });
  const { a, b } = hardBars(song, entry);
  const [exercise] = useState(() => ({ kind: 'loop' as const, song: { ...entry, strum: start.marks }, bars: b - a + 1, within: [a + 1, b + 1] as [number, number], from: start.tempo, target: entry.tempos[entry.tempos.length - 1] }));
  return (
    <Loop
      exercise={exercise} title={`First the hard bars of ${song.title}`} last={null} tempo={start.tempo} then={then} done={stage.next}
      say={`${a === b ? `Bar ${a + 1}` : `Bars ${a + 1} to ${b + 1}`}, slower than the song.${stage.progress.sessions.length < 3 ? ' Two minutes here save ten later.' : ''}`}
    />
  );
}

/** Songs to choose from as large cards. */
export function SongCards({ songs, note, onPick }: { songs: Song[]; note: (song: Song) => string; onPick: (song: Song) => void }) {
  return (
    <div className="ls-cards">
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
      say={away ? 'Nothing is counted today. Play a few songs you know, and your hands will remember.' : 'Play the ones that waited longest, so that they stay yours.'}
      main={{ text: then, sign: 'next', go: stage.next }}
    >
      <SongCards songs={choice} note={(s) => (stage.progress.songs[s.id] ? `played ${daysAgo(stage.progress.songs[s.id].at, stage.now())}` : 'an easy one')} onPick={setSong} />
    </stage.Screen>
  );
}

/** The last minutes: anything the player likes. */
export function LikedPart({ then, step, first }: { then: string; step?: string; first?: boolean }) {
  const stage = useStage();
  const [song, setSong] = useState<Song | null>(null);
  const liked = Object.entries(stage.progress.songs).sort(([, a], [, b]) => b.times - a.times || b.at - a.at).map(([id]) => id);
  const own = stage.songs.filter((s) => s.imported).map((s) => s.id);
  const near = step ? stepOf(stage, step).songs.map((entry) => entry.id) : ['oj', 'sn', 'am'];
  const list = [...new Set([...own.slice(0, 1), ...liked.slice(0, 2), ...near])].flatMap((id) => stage.songs.find((s) => s.id === id) ?? []).slice(0, 3);
  if (song) return <SongPlay key={song.id} entry={plainEntry(stage, song)} then={then} done={stage.next} />;
  const fun = step ? stepOf(stage, step).fun : undefined;
  return (
    <stage.Screen
      title="Play something you like"
      say={first ? 'Anything you know already, with or without the app. It warms up your hands and nothing is judged.' : fun ?? 'Anything you like, with or without the app. Nobody is counting.'}
      main={{ text: then, sign: 'next', go: stage.next }}
    >
      <SongCards songs={list} note={(s) => (s.imported ? 'your own' : stage.progress.songs[s.id] ? 'you can play this one' : s.meta.split(' · ')[0])} onPick={setSong} />
    </stage.Screen>
  );
}
