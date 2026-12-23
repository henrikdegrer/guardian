// A song by heart: once with the chart, once without, once with. A covered bar opens when it is tapped, and the bars that
// had to be opened are what is worked on next.
import { useEffect, useMemo, useState } from 'react';
import { useScreenOn } from '../../lib/awake';
import { CountIn, Tempo } from '../../music/Bits';
import { useMusic, type Music } from '../../music/useMusic';
import type { Song } from '../../types';
import { entryPiece } from '../made';
import type { StepSong } from '../types';
import { SongCards } from './Song';
import { useStage } from './stage';

const ROUNDS = ['With the chart', 'Without it', 'With it again'];

/** All bars of a song as boxes. Covered ones show only their number. */
function CoveredChart({ music, covered, opened, onOpen }: { music: Music; covered: boolean; opened: number[]; onOpen: (bar: number) => void }) {
  const { harmony } = music.piece;
  const perRow = harmony.length > 16 ? 8 : 4;
  return (
    <div className="ls-cover" style={{ gridTemplateColumns: `repeat(${perRow}, 1fr)` }}>
      {harmony.map((chords, bar) => {
        const hidden = covered && !opened.includes(bar);
        return (
          <button type="button" key={bar} className={`${hidden ? 'hidden-bar' : ''}${music.playing && music.bar === bar ? ' here' : ''}${covered && opened.includes(bar) ? ' opened' : ''}`} aria-label={hidden ? `Bar ${bar + 1}, covered` : `Bar ${bar + 1}, ${chords.join(' ')}`} disabled={!hidden} onClick={() => onOpen(bar)}>
            <small>{bar + 1}{music.piece.parts[bar] && ` ${music.piece.parts[bar]}`}</small>{hidden ? '' : chords.join('  ')}
          </button>
        );
      })}
    </div>
  );
}

function HeartSong({ entry, song, then, done, onOther }: { entry: StepSong; song: Song; then: string; done: () => void; onOther: () => void }) {
  const stage = useStage();
  const piece = useMemo(() => entryPiece(song, { ...entry, view: 'chords' }), [song, entry]);
  const music = useMusic(piece, { view: 'chords', level: piece.levels.chords.length, tempo: Math.round((entry.tempos[entry.tempos.length - 1] * 0.9) / 2) * 2 });
  const [round, setRound] = useState(0);
  const [opened, setOpened] = useState<number[]>([]);
  useScreenOn(music.playing);
  useEffect(() => { if (music.finished) setRound((r) => r + 1); }, [music.finished]);
  const { playing, now } = music;
  const over = round > 2;
  const covered = round === 1;
  const stop = () => { music.stop(); music.tapBar(0); };
  const missed = [...opened].sort((a, b) => a - b).map((bar) => bar + 1);
  return (
    <stage.Screen
      title={over ? (missed.length ? `You looked ${missed.length === 1 ? 'once' : `${missed.length} times`}` : 'By heart, without looking') : `${song.title}: ${ROUNDS[round].toLowerCase()}`}
      say={playing ? undefined : over ? (missed.length ? `Bar ${missed.join(', ')}: play these a few times from memory now, away from the screen. Next time they come easier.` : 'Do it again on another day. Then it is yours.') : covered ? 'Tap a bar only when you are lost. It opens.' : round === 0 ? 'Look for what comes back: most songs are made of two or three lines.' : 'Now look at the places where you were not sure.'}
      running={playing}
      main={playing ? { text: 'Stop', sign: 'stop', go: stop } : over ? { text: then, sign: 'next', go: done } : { text: `Play ${ROUNDS[round].toLowerCase()}`, sign: 'play', go: () => { if (covered) setOpened([]); music.play(); } }}
      side={playing ? [] : over ? [{ text: 'Once more', go: () => setRound(1) }, { text: 'Another song', go: onOther }] : [{ text: round === 0 ? 'Another song' : 'Skip this round', go: () => (round === 0 ? onOther() : setRound(round + 1)) }, { text: then, go: done }]}
      tools={playing ? undefined : <Tempo music={music} />}
    >
      <CoveredChart music={music} covered={covered} opened={opened} onOpen={(bar) => setOpened([...opened, bar])} />
      <div className="ls-under">{now?.counting && <CountIn music={music} />}</div>
    </stage.Screen>
  );
}

export function Heart({ title, say, entries, then, done }: { title: string; say?: string; entries: StepSong[]; then: string; done: () => void }) {
  const stage = useStage();
  const [chosen, setChosen] = useState<StepSong | null>(null);
  // The songs that went through most often are the nearest to being known by heart.
  const list = useMemo(() => {
    const all = [...stage.steps.flatMap((step) => step.songs), ...entries].filter((entry) => entry.view === 'chords');
    const best = Object.entries(stage.progress.songs).sort(([, a], [, b]) => b.times - a.times).map(([id]) => id);
    return [...new Set([...best, ...entries.map((entry) => entry.id)])].flatMap((id) => {
      const entry = [...all].reverse().find((e) => e.id === id);
      const song = stage.songs.find((s) => s.id === id);
      return entry && song ? [{ entry, song }] : [];
    }).slice(0, 6);
  }, []);
  const found = chosen && stage.songs.find((song) => song.id === chosen.id);
  if (chosen && found) return <HeartSong key={chosen.id} entry={chosen} song={found} then={then} done={done} onOther={() => setChosen(null)} />;
  return (
    <stage.Screen title={title} say={say} side={[{ text: then, go: done }]}>
      <SongCards songs={list.map((x) => x.song)} note={(song) => { const times = stage.progress.songs[song.id]?.times ?? 0; return times ? `${times} ${times === 1 ? 'time' : 'times'} to the end` : 'a good one to begin with'; }} onPick={(song) => setChosen(list.find((x) => x.song === song)!.entry)} />
    </stage.Screen>
  );
}
