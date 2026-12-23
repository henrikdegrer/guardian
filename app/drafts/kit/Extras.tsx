// Things every draft needs but that say nothing about the layout: the strings to tune by, and the sheets for adding a
// song and for the settings, which only show what will be there.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Band } from './band';
import { CameraIcon, CloseIcon, SongIcon } from './icons';
import { guitarPieces, type Instrument } from './piece';

const STRINGS = [
  { name: 'E', midi: 40, n: 6, word: 'thickest' },
  { name: 'A', midi: 45, n: 5, word: '' },
  { name: 'D', midi: 50, n: 4, word: '' },
  { name: 'G', midi: 55, n: 3, word: '' },
  { name: 'B', midi: 59, n: 2, word: '' },
  { name: 'e', midi: 64, n: 1, word: 'thinnest' },
];

/** Six large buttons, one for each string. A tap lets the string sound, to tune the guitar by ear. */
export function Strings({ height = 220 }: { height?: number }) {
  const band = useRef<Band | null>(null);
  const [on, setOn] = useState<number | null>(null);
  useEffect(() => () => band.current?.stop(), []);
  const ring = (midi: number, n: number) => {
    band.current ??= new Band();
    void band.current.tap('guitar', [midi]);
    setOn(n);
  };
  return (
    <div className="strings" style={{ height }} role="group" aria-label="The six strings">
      {STRINGS.map((s) => (
        <button type="button" key={s.n} aria-label={`String ${s.n}, ${s.name}`} className={on === s.n ? 'on' : ''} onClick={() => ring(s.midi, s.n)}>
          <b>{s.name}</b>
          <i style={{ width: 1.5 + s.n * 0.9 }} />
          <small>{s.n}</small>
        </button>
      ))}
    </div>
  );
}

/** A sheet over the screen, closed with one large button or a tap beside it. Never use it while music plays. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [onClose]);
  return (
    <div className="sheet-back" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <header><h2>{title}</h2><button type="button" className="round" aria-label="Close" onClick={onClose}><CloseIcon size={24} /></button></header>
        {children}
      </section>
    </div>
  );
}

export function AddSong({ instrument, onClose }: { instrument: Instrument; onClose: () => void }) {
  return (
    <Sheet title="Add a song" onClose={onClose}>
      <div className="sheet-choices">
        <div><CameraIcon size={40} /><b>Take photos</b><span>Lay the page flat in good light, one photo for each page.</span></div>
        <div><SongIcon size={40} /><b>Choose a PDF or picture</b><span>{instrument === 'guitar' ? 'Tabs, chord sheets or notes.' : 'Piano notes, lead sheets or chords.'}</span></div>
      </div>
      <p className="muted">In this draft the two do nothing. In the app Claude reads the pages, as it already does in GuitAIr.</p>
    </Sheet>
  );
}

export function Settings({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title="Settings" onClose={onClose}>
      <ul className="sheet-list">
        <li><b>Claude key</b><span className="muted">One key for guitar and piano, kept on this iPad</span></li>
        <li><b>Practice days</b><span className="muted">Guitar 3 a week, piano 5 a week</span></li>
        <li><b>Look</b><span className="muted">Dark, light, or as the iPad is set</span></li>
        <li><b>Copy of your songs</b><span className="muted">Save to a file, or read one back</span></li>
      </ul>
      <p className="muted">This only shows what will be here. {guitarPieces.length} songs for each instrument are built in.</p>
    </Sheet>
  );
}
