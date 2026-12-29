// The pictures of the lessons that the app draws itself: chord boxes that show which finger helps, bars of strumming,
// tab with counts, and small sketches. Drawings of the player and the hands are files, see `Art`.
import { countsOf } from '../lib/strum';
import type { PlacedNote } from '../lib/engine';
import type { Shape } from '../types';
import { ChordBox } from './Pictures';
import { Arrows, TabRow, barNeeds } from './Tab';
import { pieceById, shapeOf, type GuitarPiece } from './piece';

/** One bar of strumming with what the left hand does below it. */
export interface StrumBar {
  marks: string;
  beats: number;
  label?: string;
  chord?: string;
  /** The beat on which the left hand is there, from 0. */
  lands?: number;
  /** Words under a mark, by its place in the bar. */
  notes?: Record<number, string>;
}

export type Sketch = 'strings' | 'first-tab' | 'read-box' | 'frets' | 'blocks' | 'loops' | 'capo' | 'angle' | 'small' | 'land' | 'covered' | 'swap' | 'five';

/** What can stand beside a text in the lessons. */
export type Show =
  /** Drawings by name. A name with a "-good" and a "-bad" drawing gives the pair, side by side. */
  | { art: string | string[] }
  /** Chord boxes in a row. With `way`, the fingers that help from one to the next are marked. */
  | { chords: string[]; way?: boolean }
  /** One chord in two halves: first these fingers, then the others. */
  | { halves: string; first: number[] }
  | { strum: StrumBar[] }
  | { tab: string; bars: [number, number]; level?: number; under?: 'words' | 'counts' | 'strokes' }
  | { say: string }
  | { sketch: Sketch };

// ---------- chords ----------

interface Finger { finger: number; string: number; fret: number }

const fingersOf = (shape: Shape): Finger[] =>
  Object.entries(shape).flatMap(([string, v]) => (v !== 'x' && v[0] > 0 ? [{ finger: v[1], string: Number(string), fret: v[0] }] : []));

interface Way { kind: 'stay' | 'slide' | 'move' | 'apart'; fingers: number[] }

/** Which fingers help from one chord to the next: they stay, slide along their string, or move over together. */
export function wayBetween(from: Shape, to: Shape): Way | null {
  const [a, b] = [fingersOf(from), fingersOf(to)];
  // A finger that lies down over more strings, or stands up again, does not stay. What the others do comes first.
  const wide = (all: Finger[], finger: number) => all.filter((f) => f.finger === finger).length;
  return wayOf(a.filter((f) => wide(a, f.finger) === wide(b, f.finger)), b) ?? wayOf(a, b);
}

function wayOf(a: Finger[], b: Finger[]): Way | null {
  const same = (f: Finger, test: (g: Finger) => boolean) => b.some((g) => g.finger === f.finger && test(g));
  const pick = (test: (f: Finger, g: Finger) => boolean) => [...new Set(a.filter((f) => same(f, (g) => test(f, g))).map((f) => f.finger))].sort();
  const stay = pick((f, g) => g.string === f.string && g.fret === f.fret);
  if (stay.length) return { kind: 'stay', fingers: stay };
  const slide = pick((f, g) => g.string === f.string);
  if (slide.length) return { kind: 'slide', fingers: slide };
  // Together they move only when they go the same way by the same number of strings.
  const moved = a.flatMap((f) => b.filter((g) => g.finger === f.finger && g.fret === f.fret).map((g) => ({ finger: f.finger, from: f.string, by: g.string - f.string })));
  if (moved.length < 2) return null;
  const fingers = moved.map((m) => m.finger).sort();
  const [one, two] = moved;
  if (moved.every((m) => m.by === one.by)) return { kind: 'move', fingers };
  return moved.length === 2 && one.by * two.by === -1 && (one.from - two.from) * one.by > 0 ? { kind: 'apart', fingers } : null;
}

const listed = (fingers: number[]) => fingers.join(', ').replace(/, (\d)$/, ' and\u00a0$1');

const WAY = {
  stay: (n: string, many: boolean) => `Finger${many ? 's' : ''} ${n} stay${many ? '' : 's'}`,
  slide: (n: string, many: boolean) => `Finger${many ? 's' : ''} ${n} slide${many ? '' : 's'}`,
  move: (n: string) => `${n} move together`,
  apart: (n: string) => `${n} step apart`,
};

/** What stands between two chord boxes takes this much, with its gaps. */
const LINK = 172;

function LinkedBoxes({ chords, size }: { chords: string[]; size: number }) {
  const shapes = chords.map(shapeOf);
  const ways = chords.slice(1).map((_, i) => { const a = shapes[i]; const b = shapes[i + 1]; return a && b ? wayBetween(a, b) : null; });
  return (
    <div className="linked">
      {chords.map((name, i) => {
        const way = ways[i];
        const hot = [...(ways[i - 1]?.fingers ?? []), ...(way?.fingers ?? [])];
        const names = way ? listed(way.fingers) : '';
        return (
          <div className="linked-part" key={`${name}${i}`}>
            <ChordBox name={name} size={size} hot={hot} />
            {i < chords.length - 1 && (
              <div className="link">
                <svg width="52" height="30" viewBox="0 0 52 30" aria-hidden="true"><path d="M3 15H47M35 4L47 15L35 26" /></svg>
                <span>{way ? WAY[way.kind](names, way.fingers.length > 1) : 'Lift all, land together'}</span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function Halves({ name, first, size }: { name: string; first: number[]; size: number }) {
  const rest = [1, 2, 3, 4].filter((f) => !first.includes(f));
  return (
    <div className="linked">
      <div className="linked-part">
        <ChordBox name={name} size={size} only={first} />
        <div className="link"><svg width="52" height="30" viewBox="0 0 52 30" aria-hidden="true"><path d="M3 15H47M35 4L47 15L35 26" /></svg><span>Then {listed(rest)}</span></div>
      </div>
      <div className="linked-part"><ChordBox name={name} size={size} hot={rest} /></div>
    </div>
  );
}

// ---------- strumming ----------

/** Bars of strumming side by side. The lane below shows from which beat on the chord is there. With `most` the arrows may grow. */
export function StrumBars({ bars, width, most = 48 }: { bars: StrumBar[]; width: number; most?: number }) {
  const gap = most > 48 ? 44 : 18;
  const each = (width - gap * (bars.length - 1)) / bars.length;
  const lane = bars.some((b) => b.chord);
  const labels = bars.some((b) => b.label);
  const notes = bars.some((b) => b.notes);
  const top = labels ? 34 : 0;
  const size = Math.min(most, (each / Math.max(...bars.map((b) => b.marks.length))) * 0.86);
  const arrowsAt = top + 14 + size * 0.5;
  const notesAt = arrowsAt + size * 1.12 + 22;
  const laneAt = notes ? notesAt + 8 : arrowsAt + size * 1.3;
  const height = laneAt + (lane ? 56 : 0);
  return (
    <svg className="chart strumbars" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={bars.map((b) => `${b.label ?? ''} ${countsOf(b).map((c, i) => `${c}${b.marks[i] === '-' ? '' : b.marks[i] === 'X' ? ' muted' : b.marks[i] === 'B' ? ' bass string' : b.marks[i].toUpperCase() === 'U' ? ' up' : ' down'}`).join(', ')}`).join('. ')}>
      {bars.map((b, i) => {
        const slot = each / b.marks.length;
        const from = ((b.lands ?? 0) / b.beats) * each;
        return (
          <g key={i} transform={`translate(${i * (each + gap)} 0)`}>
            {i > 0 && <path className="barline" d={`M${-gap / 2} ${top + 10}V${arrowsAt + size * 1.1}`} strokeWidth="2" />}
            {b.label && <text className="figlabel" x={each / 2} y="20">{b.label}</text>}
            <Arrows marks={b.marks} beats={b.beats} width={each} y={arrowsAt} size={size} />
            {Object.entries(b.notes ?? {}).map(([place, text]) => {
              // A word that is wider than its place would be cut off at the edge: under the first stroke it begins there, under the last one it ends there.
              const wide = text.length * 11 > slot;
              const first = wide && i === 0 && Number(place) === 0;
              const last = wide && Number(place) === b.marks.length - 1;
              return <text key={place} className="fignote" x={first ? 1 : slot * (Number(place) + (last ? 0.9 : 0.5))} y={notesAt} style={first || last ? { textAnchor: first ? 'start' : 'end' } : undefined}>{text}</text>;
            })}
            {b.chord && (
              <>
                {from > 0 && <rect className="lane wait" x="1" y={laneAt + 6} width={from - 6} height="44" rx="12" />}
                {from > 0 && <text className="fignote" x={from / 2 - 2} y={laneAt + 33}>moving</text>}
                <rect className="lane" x={from + 1} y={laneAt + 6} width={each - from - 2} height="44" rx="12" />
                <text className="lanename" x={from + 18} y={laneAt + 36}>{b.chord}</text>
              </>
            )}
          </g>
        );
      })}
    </svg>
  );
}

// ---------- tab ----------

/** A few bars of a tune. Under the notes stand its words, the counts, or the counts with the strokes of the pick. */
export function TabPicture({ song, from, to, level = 2, under = 'words', width, most = 34 }: { song: string; from: number; to: number; level?: number; under?: 'words' | 'counts' | 'strokes'; width: number; most?: number }) {
  const piece = pieceById('guitar', song) as GuitarPiece;
  const count = (n: PlacedNote): PlacedNote => {
    const half = Math.abs(n.at % 1) > 0.01;
    return { ...n, text: `${half ? '&' : Math.floor(n.at) + 1}${under === 'strokes' ? (half ? ' ↑' : ' ↓') : ''}` };
  };
  const shown: GuitarPiece = under === 'words' ? piece : { ...piece, tab: (l) => ({ ...piece.tab(l), bars: piece.tab(l).bars.map((bar) => bar.map(count)) }) };
  const bars = to - from + 1;
  // As large as it can be without the numbers or the words of a bar touching.
  const fits = (gap: number) => shown.tab(level).bars.slice(from - 1, to).every((bar) => barNeeds(bar, gap, true) <= (width - gap) / bars);
  let gap = most;
  while (gap > 14 && !fits(gap)) gap -= 0.5;
  return <TabRow piece={shown} level={level} from={from - 1} to={to - 1} perRow={bars} width={width} gap={gap} />;
}

// ---------- sketches ----------

const NAMES = [['6', 'E'], ['5', 'A'], ['4', 'D'], ['3', 'G'], ['2', 'B'], ['1', 'E']];

/** The mark for right and wrong in front of a label. */
const Sign = ({ good, x, y }: { good: boolean; x: number; y: number }) => <path className={good ? 'sign good' : 'sign bad'} transform={`translate(${x} ${y})`} d={good ? 'M0 1L6 8L17 -7' : 'M1 -7L15 7M15 -7L1 7'} />;

const SKETCHES: Record<Sketch, { box: [number, number]; label: string; draw: () => React.ReactNode }> = {
  strings: {
    box: [560, 250],
    label: 'The six strings, from string 6, the thickest, to string 1, the thinnest: E, A, D, G, B, E',
    draw: () => NAMES.map(([n, note], i) => (
      <g key={n} transform={`translate(${55 + i * 90} 0)`}>
        <text className="big" y="44">{note}</text>
        <path className="wire" d="M0 62V204" strokeWidth={8 - i * 1.25} />
        <text className="figlabel" y="236">{i === 0 ? '6 thick' : i === 5 ? '1 thin' : n}</text>
      </g>
    )),
  },
  'first-tab': {
    box: [760, 330],
    label: 'Two bars of tab. The top line is string 1, the thinnest. A 0 is an open string. The numbers 1, 2 and 3 below are the counts. The upright line ends the bar.',
    draw: () => {
      const y = (s: number) => 74 + (s - 1) * 30;
      return (
        <>
          {[1, 3, 4, 5, 6].map((s) => <path key={s} className="tabline" d={`M60 ${y(s)}H700`} />)}
          <path className="tabline" d={[60, 380].map((x) => `M${x} ${y(2)}h38m26 0h48m26 0h48m26 0h108`).join('')} />
          {[60, 380, 700].map((x) => <path key={x} className="tabline strong" d={`M${x} ${y(1)}V${y(6)}`} />)}
          {[0, 1, 2].flatMap((n) => [60, 380].map((x) => <text key={`${x}${n}`} className="fretbig" x={x + 51 + n * 74} y={y(2) + 10}>0</text>))}
          {['1', '2', '3'].flatMap((w, n) => [60, 380].map((x) => <text key={`${x}${w}`} className="fignote" x={x + 51 + n * 74} y={y(6) + 30}>{w}</text>))}
          <text className="figlabel start" x="60" y="22">Top line: string 1, the thinnest</text>
          <path className="pointer" d={`M50 28V${y(1)}H58`} />
          <text className="figlabel start" x="410" y="22">0: open string, no finger</text>
          <path className="pointer" d={`M431 32V${y(2) - 18}M425 ${y(2) - 26}L431 ${y(2) - 17}L437 ${y(2) - 26}`} />
          <text className="figlabel" x="380" y="318">This line ends the bar</text>
          <text className="figlabel start" x="540" y="318">1 2 3: count along</text>
          <path className="pointer" d={`M579 298V${y(6) + 40}M573 ${y(6) + 48}L579 ${y(6) + 39}L585 ${y(6) + 48}`} />
          <path className="pointer" d={`M380 298V${y(6) + 8}M374 ${y(6) + 16}L380 ${y(6) + 7}L386 ${y(6) + 16}`} />
        </>
      );
    },
  },
  'read-box': {
    box: [760, 360],
    label: 'How to read a chord box: string 6 on the left, frets from top to bottom, dots are fingertips with finger numbers, a circle is an open string, a cross means do not play this string',
    draw: () => {
      const box = (x: number, name: string, marks: string[], dots: [number, number, number][]) => (
        <g transform={`translate(${x} 0)`}>
          <text className="big" x="75" y="40">{name}</text>
          {marks.map((m, i) => (m === 'x' ? <path key={i} className="cross" transform={`translate(${i * 30} 72)`} d="M-7 -7L7 7M7 -7L-7 7" /> : m === 'o' ? <circle key={i} className="ring" cx={i * 30} cy="72" r="7.5" /> : null))}
          {[0, 1, 2, 3, 4, 5].map((i) => <path key={i} className="tabline" d={`M${i * 30} 92V260`} />)}
          {[1, 2, 3, 4].map((f) => <path key={f} className="tabline" d={`M0 ${92 + f * 42}H150`} />)}
          <path className="nutline" d="M-2 92H152" />
          {dots.map(([i, f, n]) => <g key={i}><circle className="fingertip" cx={i * 30} cy={92 + (f - 0.5) * 42} r="14" /><text className="fingernum" x={i * 30} y={92 + (f - 0.5) * 42 + 6.5}>{n}</text></g>)}
        </g>
      );
      return (
        <>
          {box(170, 'Em', ['o', '', '', 'o', 'o', 'o'], [[1, 2, 2], [2, 2, 3]])}
          {box(560, 'D6/9', ['', 'o', 'o', '', 'o', 'o'], [[0, 2, 2], [3, 2, 3]])}
          <text className="figlabel end" x="140" y="78">Open string</text>
          <text className="figlabel end" x="140" y="118">Fret 1</text><text className="figlabel end" x="140" y="160">Fret 2</text>
          <text className="figlabel" x="170" y="290">String 6</text><text className="figlabel" x="320" y="290">String 1</text>
          <text className="figlabel start" x="352" y="160">Finger 3</text><path className="pointer" d="M346 155H248" />
          <text className="figlabel end" x="752" y="290">An x would mean: do not play</text>
          <text className="figlabel" x="380" y="340">Your fingers: 1 index, 2 middle, 3 ring, 4 little</text>
        </>
      );
    },
  },
  frets: {
    box: [720, 250],
    label: 'One finger for each fret: finger 1 plays fret 1, finger 2 fret 2, finger 3 fret 3, finger 4 fret 4',
    draw: () => (
      <>
        <rect className="board" x="60" y="20" width="640" height="170" rx="6" />
        <rect className="nutfill" x="52" y="18" width="10" height="174" rx="3" />
        {[1, 2, 3, 4].map((f) => <path key={f} className="fretwire" d={`M${60 + f * 158} 22V188`} />)}
        {[0, 1, 2, 3, 4, 5].map((i) => <path key={i} className="wire" d={`M54 ${36 + i * 28}H700`} strokeWidth={1.4 + i * 0.55} />)}
        {[1, 2, 3, 4].map((f) => <g key={f}><circle className="hotdot" cx={60 + (f - 0.3) * 158} cy="92" r="26" /><text className="hotnum" x={60 + (f - 0.3) * 158} y="103">{f}</text><text className="figlabel" x={60 + (f - 0.5) * 158} y="224">Fret {f}</text></g>)}
      </>
    ),
  },
  blocks: {
    box: [680, 230],
    label: 'Right: each note lasts until the next one starts. Wrong: there are gaps between the notes.',
    draw: () => [true, false].map((good, row) => (
      <g key={row} transform={`translate(0 ${row * 116})`}>
        <Sign good={good} x={14} y={26} /><text className="figlabel start" x="44" y="32">{good ? 'Each note lasts until the next' : 'The finger lifts too early'}</text>
        {[0, 1, 2, 3].map((i) => <rect key={i} className={good ? 'block good' : 'block bad'} x={10 + i * 165} y="48" width={good ? 161 : 96} height="46" rx="10" />)}
      </g>
    )),
  },
  loops: {
    box: [720, 250],
    label: 'First play only the two hard bars round and round, then four bars, then all eight',
    draw: () => [['First', 4, 5], ['Then', 3, 6], ['At the end', 0, 7]].map(([name, a, b], row) => (
      <g key={row} transform={`translate(0 ${row * 82})`}>
        <text className="figlabel start" x="0" y="44">{name}</text>
        {Array.from({ length: 8 }, (_, i) => <rect key={i} className={i >= (a as number) && i <= (b as number) ? (i === 4 || i === 5 ? 'block hot' : 'block now') : 'block off'} x={130 + i * 74} y="12" width="66" height="52" rx="10" />)}
      </g>
    )),
  },
  capo: {
    box: [720, 250],
    label: 'A capo right behind the wire of fret 2. The G shape then stands two frets higher than usual.',
    draw: () => (
      <>
        <rect className="board" x="60" y="30" width="640" height="170" rx="6" />
        <rect className="nutfill" x="52" y="28" width="10" height="174" rx="3" />
        {[1, 2, 3, 4, 5].map((f) => <path key={f} className="fretwire" d={`M${60 + f * 126} 32V198`} />)}
        {[0, 1, 2, 3, 4, 5].map((i) => <path key={i} className="wire" d={`M54 ${46 + i * 28}H700`} strokeWidth={1.4 + i * 0.55} />)}
        <rect className="capo" x={60 + 1.68 * 126} y="16" width="26" height="198" rx="12" />
        {[[5, 5, 3], [4, 4, 2], [0, 5, 4]].map(([i, f, n]) => <g key={i}><circle className="hotdot" cx={60 + (f - 0.34) * 126} cy={46 + i * 28} r="15" /><text className="fingernum hot" x={60 + (f - 0.34) * 126} y={46 + i * 28 + 6}>{n}</text></g>)}
        <text className="figlabel" x={60 + 1.78 * 126} y="240">Capo, close to the wire</text>
        <text className="figlabel" x={60 + 4.2 * 126} y="240">Your G shape</text>
      </>
    ),
  },
  angle: {
    box: [680, 250],
    label: 'Going down, the pick leans a little up. Going up, it leans a little down. So it slides over the string.',
    draw: () => [false, true].map((up, side) => (
      <g key={side} transform={`translate(${side * 350} 0)`}>
        <text className="figlabel" x="165" y="24">{up ? 'Going up' : 'Going down'}</text>
        {[70, 125, 180].map((y, i) => <circle key={y} className="dotstring" cx="120" cy={y} r={up ? 8 - i * 2 : 8 - i * 2} />)}
        <path className="pick" transform={`translate(${up ? 126 : 126} ${up ? 146 : 104}) rotate(${up ? -16 : 16})`} d="M0 0C12 -7 60 -11 78 -9C84 -8 84 8 78 9C60 11 12 7 0 0Z" />
        <path className="pointer strong" d={up ? 'M262 200V84M250 100L262 82L274 100' : 'M262 60V176M250 160L262 178L274 160'} />
        <text className="fignote" x="165" y="232">{up ? 'the tip points down a little' : 'the tip points up a little'}</text>
      </g>
    )),
  },
  small: {
    box: [680, 230],
    label: 'Right: small strokes that stay close to the string. Wrong: large strokes that swing far away from it.',
    draw: () => [true, false].map((good, side) => (
      <g key={side} transform={`translate(${side * 350} 0)`}>
        <Sign good={good} x={14} y={22} /><text className="figlabel start" x="44" y="28">{good ? 'Close to the string' : 'Far away from it'}</text>
        <path className="wire" d="M10 130H320" strokeWidth="4" />
        {[90, 230].map((x, i) => {
          const h = good ? 17 : 68;
          return <path key={x} className={good ? 'pointer strong good' : 'pointer strong bad'} d={i === 0 ? `M${x} ${130 - h}V${130 + h}M${x - 9} ${130 + h - 10}L${x} ${130 + h + 1}L${x + 9} ${130 + h - 10}` : `M${x} ${130 + h}V${130 - h}M${x - 9} ${130 - h + 10}L${x} ${130 - h - 1}L${x + 9} ${130 - h + 10}`} />;
        })}
      </g>
    )),
  },
  land: {
    box: [720, 276],
    label: 'Hold the shape in the air above the strings, then put all fingers down at the same moment',
    draw: () => [false, true].map((down, side) => (
      <g key={side} transform={`translate(${side * 370} 0)`}>
        <text className="figlabel" x="165" y="24">{down ? '2 All down at once' : '1 The shape in the air'}</text>
        <path className="wire" d="M10 242H330" strokeWidth="4" />
        {[70, 160, 250].map((x, i) => (
          <g key={x} transform={`translate(${x} ${down ? 46 : 0})`}>
            <path className="fingershape" d="M-21 50V168C-21 184 -12 194 0 194C12 194 21 184 21 168V50Z" />
            <text className="fingernum dark" x="0" y="150">{i + 1}</text>
          </g>
        ))}
        {!down && <path className="pointer strong" d="M305 194V226M297 217L305 228L313 217" />}
      </g>
    )),
  },
  covered: {
    box: [620, 280],
    label: 'A chord chart with four lines. The first line is covered, the others can still be seen.',
    draw: () => [['G', 'G', 'D', 'D'], ['D', 'D', 'G', 'G'], ['G', 'G', 'C', 'C'], ['G', 'D', 'G', 'G']].map((line, row) => (
      <g key={row} transform={`translate(0 ${row * 70})`}>
        {line.map((chord, i) => <g key={i}><rect className="block off" x={4 + i * 154} y="6" width="146" height="58" rx="10" />{row > 0 && <text className="lanename mid" x={77 + i * 154} y="45">{chord}</text>}</g>)}
        {row === 0 && <><rect className="cover" x="0" y="2" width="620" height="66" rx="12" /><text className="figlabel dark" x="310" y="42">Covered: play this line by heart</text></>}
      </g>
    )),
  },
  swap: {
    box: [700, 230],
    label: 'First the app plays the chords and you play the tune. Then the app plays the tune and you play the chords.',
    draw: () => [['First', 'the chords', 'the tune'], ['Then', 'the tune', 'the chords']].map(([when, app, you], row) => (
      <g key={when} transform={`translate(0 ${row * 116})`}>
        <text className="figlabel start" x="0" y="64">{when}</text>
        {[`App: ${app}`, `You: ${you}`].map((who, i) => <g key={who}><rect className={i ? 'block now' : 'block off'} x={90 + i * 306} y="16" width="296" height="80" rx="12" /><text className="figlabel" x={238 + i * 306} y="63">{who}</text></g>)}
      </g>
    )),
  },
  five: {
    box: [760, 150],
    label: 'Your five songs: three with chords and two tunes',
    draw: () => [1, 2, 3, 4, 5].map((n) => (
      <g key={n} transform={`translate(${(n - 1) * 153} 0)`}>
        <rect className={n > 3 ? 'block now' : 'block off'} width="146" height="140" x="1" y="4" rx="12" />
        <text className="big" x="74" y="68">{n}</text><text className="figlabel" x="74" y="112">{n > 3 ? 'Tune' : 'Chords'}</text>
      </g>
    )),
  },
};

export function SketchPicture({ name, width, height }: { name: Sketch; width: number; height: number }) {
  const { box: [w, h], label, draw } = SKETCHES[name];
  const wide = Math.min(width, (height * w) / h);
  return <svg className="sketch" width={wide} height={(wide * h) / w} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label}>{draw()}</svg>;
}

/** Any picture of a lesson except the drawn hands, as large as its place allows. */
export function Figure({ show, width, height = 262 }: { show: Exclude<Show, { art: string | string[] }>; width: number; height?: number }) {
  // A chord box is a quarter taller than it is wide.
  const largest = Math.min(380, height / 1.25);
  if ('chords' in show) {
    const size = Math.min(largest, (width - (show.chords.length - 1) * (show.way ? LINK : 24)) / show.chords.length);
    return show.way ? <LinkedBoxes chords={show.chords} size={size} /> : <div className="linked">{show.chords.map((name) => <ChordBox key={name} name={name} size={size} />)}</div>;
  }
  if ('halves' in show) return <Halves name={show.halves} first={show.first} size={Math.min(largest, (width - LINK) / 2)} />;
  if ('strum' in show) return <StrumBars bars={show.strum} width={width} most={Math.max(48, Math.min(104, (height - 130) / 3))} />;
  if ('tab' in show) return <TabPicture song={show.tab} from={show.bars[0]} to={show.bars[1]} level={show.level} under={show.under} width={width} most={Math.max(22, Math.min(48, height / 9))} />;
  if ('say' in show) return <p className="say" style={{ maxWidth: width }}>{show.say.split('\n').map((line) => <span key={line}>{line}</span>)}</p>;
  return <SketchPicture name={show.sketch} width={width} height={height} />;
}
