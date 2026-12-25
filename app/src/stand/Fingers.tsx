// Help for the fingers, only on pause: the row the player is in, and below it where its notes lie. A tap on another bar
// shows that bar.
import { useMemo } from 'react';
import { ChordBox, Keys, Neck, type Dot, type Lit } from '../music/Pictures';
import { useSize } from '../music/Sheet';
import { chordsOf, plainChord, shapeIn, type GuitarPiece } from '../music/piece';
import type { Music } from '../music/useMusic';
import { fitMusic, type Fit } from './fit';
import { Row } from './rows';

export function Fingers({ music, hand }: { music: Music; hand?: 'l' | 'r' }) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  return <div className="bp-fingers" ref={ref}>{width > 0 && height > 0 && <Inside music={music} hand={hand} width={width} height={height} />}</div>;
}

const GAP = 14;

function Inside({ music, hand, width, height }: { music: Music; hand?: 'l' | 'r'; width: number; height: number }) {
  const { piece, view, level, bar } = music;
  const guitar = piece.instrument === 'guitar';
  const chords = view === 'chords';
  // The keys need less height than the shapes of the guitar, so the next row of chords stays in view as well.
  const lines = chords && !guitar && piece.bars > 4 ? 2 : 1;
  const help = chords ? Math.min(336, height * 0.42) : Math.min(guitar ? 300 : 270, height * 0.4);
  const above = !chords ? height - help - 24 : guitar ? Math.min(150, height * 0.22) : Math.min(lines === 2 ? 374 : 300, height - help - 40);

  // The row of now: four bars, or two when that makes the notes clearly larger.
  const fit = useMemo((): Fit => {
    const range = { first: 0, count: piece.bars };
    if (!chords) return { ...fitMusic(music, { width, height: above }, range, 2), rows: 1 };
    const names = fitMusic(music, { width, height: 700 }, range, 16);
    const row = (above - GAP * (lines - 1)) / lines;
    return { ...names, perRow: 4, rows: 1, row, size: Math.min(names.size, lines === 1 && !guitar ? 160 : 112, row * 0.64), pair: Math.min(names.pair, 80, row * 0.5), picture: 0, beside: false };
  }, [piece, view, level, width, above, chords, lines]);

  const top = Math.max(0, Math.min(Math.floor(bar / fit.perRow), Math.ceil(piece.bars / fit.perRow) - lines));
  return (
    <>
      <div className="bp-now" style={{ height: above, gap: GAP }}>
        {Array.from({ length: lines }, (_, i) => (top + i) * fit.perRow).map((from) => <Row key={from} music={music} fit={fit} width={width} from={from} to={Math.min(piece.bars, from + fit.perRow) - 1} here={bar} onBar={music.tapBar} />)}
      </div>
      {!guitar ? <PianoKeys music={music} hand={hand} width={width} height={help} /> : chords ? <Shapes music={music} width={width} height={height - above - 24} /> : <GuitarNeck music={music} width={width} height={help} />}
    </>
  );
}

/** The notes of one bar on the neck: the first one filled, the others open. */
function GuitarNeck({ music, width, height }: { music: Music; width: number; height: number }) {
  const { bars } = (music.piece as GuitarPiece).tab(music.level);
  const notes = (bars[music.bar] ?? []).filter((n) => n.shown);
  const seen = new Set<string>();
  const dots: Dot[] = [];
  notes.forEach((n, i) => n.pos.forEach(([string, fret]) => {
    const place = `${string}-${fret}`;
    if (seen.has(place)) return;
    seen.add(place);
    dots.push({ string, fret, kind: i === 0 ? 'now' : 'next' });
  }));
  const highest = Math.max(4, ...bars.flat().flatMap((n) => n.pos.map((p) => p[1])));
  return <Neck width={width} height={height} frets={highest <= 5 ? 5 : highest <= 7 ? 7 : Math.min(12, highest)} dots={dots.reverse()} />;
}

/** Every chord of the piece, with the one of the chosen bar framed. */
function Shapes({ music, width, height }: { music: Music; width: number; height: number }) {
  const { piece, bar } = music;
  const names = chordsOf(piece);
  const across = names.length > 5 && height > 520 ? Math.ceil(names.length / 2) : names.length;
  const down = Math.ceil(names.length / across);
  const size = Math.min(300, (width - 28 * (across - 1)) / across - 40, (height / down - 48) / 1.25);
  const due = (piece.harmony[bar] ?? []).map(plainChord);
  return (
    <div className="bp-shapes" style={{ gridTemplateColumns: `repeat(${across}, max-content)` }}>
      {names.map((name) => <div key={name} className={due.includes(name) ? 'due' : ''}><ChordBox name={name} shape={shapeIn(piece, name)} size={size} /></div>)}
    </div>
  );
}

/** The keys of one bar as this level plays it: right hand blue, left hand rose, with the fingers where they are written. The
 * second chord of a bar is paler than the first. */
function PianoKeys({ music, hand, width, height }: { music: Music; hand?: 'l' | 'r'; width: number; height: number }) {
  const { piece, sounds, view, bar } = music;
  // Two octaves at least, with the keys that are played in the middle.
  const [from, to] = useMemo(() => {
    const all = sounds.filter((s) => !hand || s.hand === hand).flatMap((s) => s.pitches);
    if (!all.length) return [48, 71]; // a sheet for the left hand only has no tune
    const [lowest, highest] = [Math.min(...all), Math.max(...all)];
    const more = Math.max(0, Math.round((23 - (highest - lowest)) / 2));
    let [low, high] = [lowest - more, highest + more];
    while (![0, 5].includes(low % 12)) low--;
    while (![4, 11].includes(high % 12)) high++;
    return [low, high];
  }, [sounds, hand]);
  const lit = new Map<number, Lit>();
  const second = view === 'chords' && piece.harmony[bar].length > 1 ? bar * piece.beats + piece.beats / 2 : Infinity;
  for (const s of sounds) {
    if (s.bar !== bar || (hand && s.hand !== hand)) continue;
    s.pitches.forEach((m, i) => { if (!lit.has(m) || (!lit.get(m)!.finger && s.fingers?.[i])) lit.set(m, { hand: s.hand ?? 'r', finger: s.fingers?.[i], soft: s.at >= second }); });
  }
  return <Keys width={width} height={height} from={from} to={to} lit={lit} onKey={(m) => music.tapNotes([m])} />;
}
