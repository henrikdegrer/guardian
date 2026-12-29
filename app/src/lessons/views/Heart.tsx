// A song by heart: once with the chart, once without, once with. A covered bar opens when it is tapped, and the bars that
// had to be opened are what is worked on next.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAway } from '../../lib/awake';
import { lastOf } from '../../lib/progress';
import { rungsTo } from '../../lib/strum';
import { CountIn } from '../../music/Bits';
import { useMusic, type Music } from '../../music/useMusic';
import { DOUBLE_TAP } from '../../piano/hooks';
import type { Song } from '../../types';
import { entryPiece } from '../made';
import { inAnyTime, songKey, tempoToday } from '../songs';
import type { StepSong } from '../types';
import { Speed } from './controls';
import { SongCards, inTime } from './Song';
import { lineOf, useStage, type Stage } from './stage';

const ROUNDS = ['With the chart', 'Without the chart', 'With the chart again'];

/** The fullest strum of a song that went through already, with its speed: from there it goes on without the chart. */
function reachedWith(stage: Stage, song: Song, entry: StepSong): { rung: number; tempo: number } | null {
  const speeds = rungsTo(song.beats, entry.strum).map((marks) => lastOf(stage.progress.tempos[songKey(entry, marks)]));
  const rung = speeds.reduce<number>((found, tempo, i) => (tempo === null ? found : i), -1);
  return rung < 0 ? null : { rung, tempo: speeds[rung]! };
}

/** All bars of a song as boxes. Covered ones show only their number. */
function CoveredChart({ music, covered, opened, onOpen }: { music: Music; covered: boolean; opened: number[]; onOpen: (bar: number) => void }) {
  const { harmony } = music.piece;
  const perRow = harmony.length > 16 ? 8 : 4;
  return (
    <div className={`ls-cover${perRow > 4 ? ' many' : ''}`} style={{ gridTemplateColumns: `repeat(${perRow}, 1fr)` }}>
      {harmony.map((chords, bar) => {
        const hidden = covered && !opened.includes(bar);
        return (
          <button type="button" key={bar} className={`${hidden ? 'hidden-bar' : ''}${music.playing && music.bar === bar ? ' here' : ''}${covered && opened.includes(bar) ? ' opened' : ''}`} aria-label={hidden ? `Bar ${bar + 1}, covered` : `Bar ${bar + 1}, ${chords.join(' ')}`} disabled={!hidden} onPointerUp={(e) => { if (hidden) e.stopPropagation(); }} onClick={() => onOpen(bar)}>
            <small>{bar + 1}{music.piece.parts[bar] && ` ${music.piece.parts[bar]}`}</small>{hidden ? '' : chords.join('  ')}
          </button>
        );
      })}
    </div>
  );
}

function HeartSong({ entry, song, once, then, done, onOther }: { entry: StepSong; song: Song; once: boolean; then: string; done: () => void; onOther: () => void }) {
  const stage = useStage();
  const piece = useMemo(() => entryPiece(song, { ...entry, view: 'chords' }), [song, entry]);
  const [start] = useState(() => reachedWith(stage, song, entry) ?? { rung: 0, tempo: tempoToday(song, entry, rungsTo(song.beats, entry.strum)[0], stage.progress) });
  const music = useMusic(piece, { view: 'chords', level: start.rung + 1, tempo: start.tempo });
  const [round, setRound] = useState(once ? 1 : 0);
  const [played, setPlayed] = useState(false);
  const [opened, setOpened] = useState<number[]>([]);
  useEffect(() => { if (music.finished) setRound((r) => (once ? 3 : r + 1)); }, [music.finished]);
  const { playing, now } = music;
  useAway(playing, music.stop);
  const over = round > 2;
  const skipped = useRef(-DOUBLE_TAP);
  const skip = () => {
    // One tap too many must not skip two rounds.
    if (performance.now() - skipped.current < DOUBLE_TAP) return;
    skipped.current = performance.now();
    setRound(round + 1);
  };
  const covered = round === 1;
  const missed = [...opened].sort((a, b) => a - b).map((bar) => bar + 1);
  const strum = piece.levels.chords[start.rung];
  return (
    <stage.Screen
      title={over ? (missed.length ? `You opened ${missed.length === 1 ? 'one bar' : `${missed.length} bars`}` : 'By heart, without looking') : song.title}
      say={over ? (missed.length ? `Bar ${missed.join(', ')}. Play the changes there a few times from memory now, away from the screen.` : 'Do it again on another day. Then it is yours.')
        : `${ROUNDS[round]}. ${covered ? 'Tap a bar only when you are lost. It opens.' : round === 0 ? `${strum.text}. Look for what comes back: most songs are made of two or three lines.` : 'Now look at the places where you were not sure.'}`}
      running={playing}
      line={lineOf(music)}
      main={playing ? { text: 'Stop', sign: 'stop', go: music.stop } : over ? { text: then, sign: 'next', go: done } : { text: 'Play', sign: 'play', go: () => { if (covered) setOpened([]); setPlayed(true); stage.played(); music.play({ start: 0, rounds: 1 }); } }}
      side={over ? [{ text: 'Once more', go: () => setRound(1) }, { text: 'Another song', go: onOther }] : [{ text: round === 0 || once ? 'Another song' : 'Skip this round', go: () => (round === 0 || once ? onOther() : skip()) }, { text: then, skip: !played, go: done }]}
      tools={over ? undefined : <div className="bp-tools"><Speed music={music} /></div>}
    >
      <CoveredChart music={music} covered={covered} opened={opened} onOpen={(bar) => setOpened([...opened, bar])} />
      {playing && <div className="ls-under">{now?.counting && <CountIn music={music} />}</div>}
    </stage.Screen>
  );
}

export function Heart({ title, say, entries, once = false, then, done }: { title: string; say?: string; entries: StepSong[]; once?: boolean; then: string; done: () => void }) {
  const stage = useStage();
  const [chosen, setChosen] = useState<StepSong | null>(null);
  // Only the way a finished step or this one plays a song. The ones that went through with chords come first. Carols wait for winter.
  const list = useMemo(() => {
    const all = [...stage.steps.filter((step) => stage.progress.done[step.id]).flatMap(inAnyTime), ...entries].filter((entry) => entry.view === 'chords' && !entry.mine);
    return inTime(stage, [...new Set(all.map((entry) => entry.id))]).others.flatMap((id) => {
      const entry = [...all].reverse().find((e) => e.id === id);
      const song = stage.songs.find((s) => s.id === id);
      return entry && song ? [{ entry, song, last: reachedWith(stage, song, entry)?.tempo ?? 0, times: stage.progress.songs[id]?.times ?? 0 }] : [];
    }).sort((a, b) => Number(b.last > 0) - Number(a.last > 0) || b.times - a.times).slice(0, 6);
  }, []);
  const found = chosen && stage.songs.find((song) => song.id === chosen.id);
  if (chosen && found) return <HeartSong key={chosen.id} entry={chosen} song={found} once={once} then={then} done={done} onOther={() => setChosen(null)} />;
  return (
    <stage.Screen title={title} say={say} side={[{ text: then, skip: true, go: done }]}>
      <SongCards songs={list.map((x) => x.song)} note={(song) => { const { last } = list.find((x) => x.song === song)!; return last ? `Last at ${last}` : 'A good one to begin with'; }} onPick={(song) => setChosen(list.find((x) => x.song === song)!.entry)} />
    </stage.Screen>
  );
}
