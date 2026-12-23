// Draft A, "Big Page": the iPad is a music stand. One card and one button to start, then a still page of large music.
import '../kit/theme.css';
import './a.css';
import { useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { AddSong, Settings } from '../kit/Extras';
import { Frame } from '../kit/Frame';
import { pieceById, type AnyPiece, type Instrument } from '../kit/piece';
import { plans } from '../kit/plan';
import type { Start } from '../kit/useMusic';
import { Practice } from './Practice';
import { Road } from './Road';
import { SongStand, startOf } from './SongStand';
import { Songs } from './Songs';
import { Today } from './Today';
import type { Place } from './Top';
import { warmUp } from './player';

/** What each side of the app keeps for itself: how far the week is, where today's practice was left, what was played. */
interface Side { done: number; stopped: number; last: string }
type Screen = null | { name: 'practice'; from: number; short: boolean } | { name: 'song'; piece: AnyPiece; atOnce: boolean; start: Start };

function App() {
  const [instrument, setInstrument] = useState<Instrument>('guitar');
  const [place, setPlace] = useState<Place>('home');
  const [screen, setScreen] = useState<Screen>(null);
  const [sheet, setSheet] = useState<null | 'settings' | 'add'>(null);
  const [sides, setSides] = useState<Record<Instrument, Side>>({
    guitar: { done: plans.guitar.week.done, stopped: 0, last: 'sn' },
    piano: { done: plans.piano.week.done, stopped: 0, last: 'ode' },
  });
  // The level and the tempo of every song stay as they were left.
  const kept = useMemo(() => new Map<string, Start>(), []);
  const plan = plans[instrument];
  const side = sides[instrument];
  const change = (part: Partial<Side>) => setSides((all) => ({ ...all, [instrument]: { ...all[instrument], ...part } }));

  const open = (piece: AnyPiece, atOnce: boolean, start?: Start) => {
    const next: Screen = { name: 'song', piece, atOnce, start: start ?? kept.get(`${instrument}-${piece.id}`) ?? startOf(piece) };
    // A song that starts at once has to start within the tap, or the iPad gives no sound.
    if (atOnce) flushSync(() => setScreen(next)); else setScreen(next);
  };

  if (screen?.name === 'practice') {
    return (
      <Practice plan={plan} from={screen.from} short={screen.short} done={side.done}
        onLeave={(stopped) => { change({ stopped }); setScreen(null); }}
        onOver={() => change({ done: side.done + 1, stopped: 0 })} />
    );
  }
  if (screen?.name === 'song') {
    const { piece } = screen;
    return (
      <SongStand key={`${instrument}-${piece.id}`} piece={piece} atOnce={screen.atOnce} start={screen.start}
        onLeave={() => setScreen(null)}
        onNext={(next) => open(next, false)}
        onPlayed={() => change({ last: piece.id })}
        onKeep={(start) => void kept.set(`${instrument}-${piece.id}`, start)} />
    );
  }

  const top = {
    instrument, place,
    onInstrument: (next: Instrument) => { setInstrument(next); if (next === 'piano') warmUp(); },
    onPlace: setPlace,
    onSettings: () => setSheet('settings'),
  };
  return (
    <>
      {place === 'home' && (
        <Today top={top} plan={plan} done={side.done} stopped={side.stopped} last={pieceById(instrument, side.last)}
          onStart={(from, short) => setScreen({ name: 'practice', from, short })} onSong={(piece) => open(piece, true)} />
      )}
      {place === 'songs' && <Songs key={instrument} top={top} onOpen={(piece) => open(piece, false)} onAdd={() => setSheet('add')} />}
      {place === 'road' && <Road key={instrument} top={top} plan={plan} onSong={(piece, start) => open(piece, false, start)} onStart={() => setScreen({ name: 'practice', from: 0, short: false })} />}
      {sheet === 'settings' && <Settings onClose={() => setSheet(null)} />}
      {sheet === 'add' && <AddSong instrument={instrument} onClose={() => setSheet(null)} />}
    </>
  );
}

createRoot(document.getElementById('root')!).render(<Frame draft="a" name="Big Page"><App /></Frame>);
