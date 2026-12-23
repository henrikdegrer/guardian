// Draft B, "Moving Line": the day, the road and the song all run from right to left past one fixed place, and the large
// buttons along the lower edge never leave.
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../kit/theme.css';
import './b.css';
import { Frame } from '../kit/Frame';
import { AddSong, Settings } from '../kit/Extras';
import type { AnyPiece, Instrument } from '../kit/piece';
import { plans } from '../kit/plan';
import { Practice } from './Practice';
import { Road } from './Road';
import { SongScreen } from './SongScreen';
import { Songs } from './Songs';
import { wake } from './sound';
import { Places, type Place } from './Strip';
import { Today, type Line } from './Today';

const other = (i: Instrument): Instrument => (i === 'guitar' ? 'piano' : 'guitar');

/** Each instrument keeps its own place: the part that is due, what was played today, and the sessions of this week. */
interface Kept { front: number; played: ReadonlySet<number>; done: number }
const fresh: Kept = { front: 0, played: new Set(), done: 0 };

function App() {
  const [top, setTop] = useState<Instrument>('guitar');
  const [kept, setKept] = useState<Record<Instrument, Kept>>({ guitar: fresh, piano: fresh });
  const keep = (i: Instrument, change: (k: Kept) => Kept) => setKept((all) => ({ ...all, [i]: change(all[i]) }));
  const [place, setPlace] = useState<Place>('home');
  const [practice, setPractice] = useState<number | null>(null);
  const [song, setSong] = useState<AnyPiece | null>(null);
  const [sheet, setSheet] = useState<'settings' | 'add' | null>(null);

  const plan = plans[top];
  const line = (i: Instrument): Line => ({ plan: plans[i], front: kept[i].front, played: kept[i].played, sessions: plans[i].week.done + kept[i].done, done: kept[i].done > 0 });
  const go = (to: Place) => { setPractice(null); setSong(null); setPlace(to); };
  const begin = (part: number) => { wake(top); setPractice(part); };
  const open = (piece: AnyPiece) => { wake(top); setSong(piece); };

  return (
    // While there is music every tap wakes the sound again: a call or another app can have switched it off.
    <div className="b" onClickCapture={practice !== null || song ? () => wake(top) : undefined}>
      {practice !== null ? (
        <Practice
          plan={plan} from={practice} before={kept[top].played} sessions={plan.week.done + kept[top].done}
          onLeave={(front, played) => { keep(top, (k) => ({ ...k, front, played })); setPractice(null); setPlace('home'); }}
          onDone={() => keep(top, (k) => ({ ...fresh, done: k.done + 1 }))}
          onSong={(piece) => { go('songs'); open(piece); }}
          go={go}
        />
      ) : (
        <>
          {song && <SongScreen key={song.id} first={song} onLeave={() => setSong(null)} />}
          {!song && place === 'home' && (
            <Today
              key={top} top={line(top)} below={line(other(top))}
              onFront={(front) => keep(top, (k) => ({ ...k, front }))}
              onStart={begin}
              onSwap={() => setTop(other(top))}
              onSettings={() => setSheet('settings')}
            />
          )}
          {!song && place === 'road' && <Road plans={plans} first={top} />}
          {place === 'songs' && <Songs key={top} instrument={top} hidden={!!song} onSong={open} onAdd={() => setSheet('add')} />}
          {!song && <Places at={place} go={go} />}
        </>
      )}
      {sheet === 'settings' && <Settings onClose={() => setSheet(null)} />}
      {sheet === 'add' && <AddSong instrument={top} onClose={() => setSheet(null)} />}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<Frame draft="b" name="Moving Line"><App /></Frame>);
