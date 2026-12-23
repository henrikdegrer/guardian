// A test page for the pictures of the lessons: figures.html?from=0&look=light
import { createRoot } from 'react-dom/client';
import './theme.css';
import { Figure, type Show } from './Figures';

const all: Exclude<Show, { art: string | string[] }>[] = [
  { sketch: 'strings' }, { sketch: 'first-tab' }, { sketch: 'read-box' }, { chords: ['Em'] },
  { strum: [{ marks: 'D---', beats: 4, chord: 'Em', notes: { 2: 'fingers move' } }, { marks: 'D---', beats: 4, chord: 'D6/9' }] },
  { chords: ['A', 'D', 'E'], way: true }, { sketch: 'land' }, { sketch: 'frets' },
  { tab: 'jb', bars: [1, 2], under: 'counts' }, { sketch: 'small' }, { sketch: 'blocks' }, { chords: ['D', 'G'], way: true },
  { chords: ['C', 'G'], way: true }, { strum: [{ marks: 'DUDUDUDU', beats: 4 }] }, { sketch: 'angle' }, { strum: [{ marks: 'D-DUD-DU', beats: 4 }] },
  { strum: [{ marks: 'D-DUDU', beats: 3 }] }, { strum: [{ marks: 'DUDUDUDU', beats: 4, chord: 'C', lands: 1, label: 'Late fingers, steady hand' }] },
  { strum: [{ marks: 'DUDUDUDU', beats: 4, chord: 'G', notes: { 7: 'open strings' } }, { marks: 'DUDUDUDU', beats: 4, chord: 'C' }] }, { sketch: 'loops' },
  { chords: ['A7', 'D7'], way: true }, { strum: [{ marks: 'D-DU-UDU', beats: 4 }] }, { say: 'down, down-up,\nmiss, up-down-up' },
  { strum: [{ marks: 'D-D-D-D-', beats: 4, label: 'The bar with the change' }, { marks: 'D-DU-UDU', beats: 4, label: 'The next bar' }] },
  { tab: 'ds', bars: [1, 2], under: 'strokes' }, { halves: 'B7', first: [1, 2] }, { chords: ['Em', 'B7'], way: true }, { sketch: 'covered' },
  { strum: [{ marks: 'd-du-udu', beats: 4, label: 'Verse: soft' }, { marks: 'D-DU-UDU', beats: 4, label: 'Chorus: full' }] }, { sketch: 'capo' }, { chords: ['F', 'Fmaj7'] },
];

const q = new URLSearchParams(location.search);
if (q.get('look') === 'light') document.documentElement.dataset.look = 'light';
document.body.style.overflow = 'auto';
document.body.style.height = 'auto';
const from = Number(q.get('from') ?? 0);
createRoot(document.getElementById('root')!).render(
  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 28, padding: 24 }}>
    {all.slice(from, from + 8).map((show, i) => <div key={i} style={{ background: 'var(--panel)', borderRadius: 18, padding: 20, display: 'grid', placeItems: 'center' }}><Figure show={show} width={600} /></div>)}
  </div>,
);
