// Guitar music as drawings: a row of tab, a row of chords with strum arrows, and both as one long line that can move.
// Everything is sized by `gap`, the distance between two strings in pixels, so the music can be as large as it fits.
import { memo, useMemo } from 'react';
import type { PlacedNote } from '../lib/engine';
import { countsOf, secondChordAt } from '../lib/strum';
import { ChordBox } from './Pictures';
import type { GuitarPiece } from './piece';

export const STRING_NAMES = ['e', 'B', 'G', 'D', 'A', 'E'];

/** Heights in gaps: chord names above the strings, the strings, the words below. */
const TOP = 2.05;
const WORDS = 1.75;
export const tabHeight = (gap: number, words = true) => (TOP + 5 + (words ? WORDS : 0.8)) * gap;

const wordWidth = (text: string, gap: number) => text.length * gap * 0.355;
/** The room every note needs up to the next one, or up to the end of the bar. Words stand in the middle under their notes, so half of each counts. */
const roomAfter = (shown: PlacedNote[], gap: number, words: boolean): number[] => shown.map((n, k) => {
  const next = shown[k + 1];
  const word = words ? (wordWidth(n.text, gap) + (next ? wordWidth(next.text, gap) : 0.2 * gap)) / 2 + 0.45 * gap : 0;
  return Math.max(1.25 * gap, word, Math.max(...n.pos.map((p) => String(p[1]).length)) * 0.62 * gap + 0.6 * gap);
});

/** The width a bar needs so that its words and numbers stay apart. */
export function barNeeds(notes: PlacedNote[], gap: number, words: boolean): number {
  return 1.1 * gap + roomAfter(notes.filter((n) => n.shown), gap, words).reduce((sum, need) => sum + need, 0);
}

/** Where each note of a bar stands: in proportion to time, but never closer than its word needs. */
function spread(notes: PlacedNote[], beats: number, width: number, gap: number, words: boolean): number[] {
  const shown = notes.filter((n) => n.shown);
  if (!shown.length) return [];
  const pad = 0.95 * gap;
  const room = width - pad - 0.15 * gap;
  const lengths = shown.map((n, i) => (shown[i + 1]?.at ?? beats) - n.at);
  const needs = roomAfter(shown, gap, words);
  let low = 0;
  let high = room;
  for (let i = 0; i < 24; i++) {
    const share = (low + high) / 2;
    const used = needs.reduce((sum, need, k) => sum + Math.max(need, share * lengths[k]), 0);
    if (used > room) high = share;
    else low = share;
  }
  const out: number[] = [];
  let x = pad + (shown[0].at / beats) * Math.max(0, room - needs.reduce((a, b) => a + b, 0)) * 0.5;
  shown.forEach((_, k) => { out.push(x); x += Math.max(needs[k], low * lengths[k]); });
  return out;
}

interface BarProps {
  notes: PlacedNote[];
  xs: number[];
  width: number;
  gap: number;
  bar: number;
  words: boolean;
  lit: string;
  tails?: number[];
}

/** The strings, numbers and words of one bar. The strings leave a gap where a number stands. */
const TabBar = memo(function TabBar({ notes, xs, width, gap, bar, words, lit, tails }: BarProps) {
  const shown = notes.filter((n) => n.shown);
  const y = (s: number) => (TOP + s - 1) * gap;
  const lines = [1, 2, 3, 4, 5, 6].map((s) => {
    const holes = shown.flatMap((n, k) => n.pos.filter((p) => p[0] === s).map((p) => { const half = (String(p[1]).length * 0.3 + 0.16) * gap; return [xs[k] - half, xs[k] + half]; }));
    let from = 0;
    let d = '';
    for (const [a, b] of holes) { if (a > from) d += `M${from.toFixed(1)} ${y(s)}H${a.toFixed(1)}`; from = b; }
    if (from < width) d += `M${from.toFixed(1)} ${y(s)}H${width.toFixed(1)}`;
    return d;
  }).join('');
  return (
    <>
      <path className="string" d={lines} strokeWidth={Math.max(1, gap * 0.045)} />
      {shown.map((n, k) => {
        const on = lit === String(n.index);
        return (
          <g key={n.index} className={on ? 'note lit' : 'note'}>
            {tails && <rect className="tail" x={xs[k] - gap * 0.5} y={y(n.pos[0][0]) - gap * 0.44} width={Math.max(gap, tails[k])} height={gap * 0.88} rx={gap * 0.44} />}
            {n.pos.map((p, i) => (
              <g key={p[0]} className={i ? 'extra' : 'main'}>
                {on && !(tails && i === 0) && <rect className="disc" x={xs[k] - (String(p[1]).length * 0.22 + 0.34) * gap} y={y(p[0]) - gap * 0.47} width={(String(p[1]).length * 0.44 + 0.68) * gap} height={gap * 0.94} rx={gap * 0.3} />}
                <text className="fret" x={xs[k]} y={y(p[0]) + gap * 0.335} fontSize={gap * 0.93}>{p[1]}</text>
              </g>
            ))}
            {words && <text className={tails ? 'word start' : 'word'} x={tails ? xs[k] - gap * 0.3 : xs[k]} y={(TOP + 5 + 1.28) * gap} fontSize={gap * (tails && wordWidth(n.text, gap) > tails[k] ? 0.5 : 0.64)}>{n.text}</text>}
          </g>
        );
      })}
      <text className="barnum" x={0.18 * gap} y={(TOP - 1.42) * gap} fontSize={Math.max(11, gap * 0.4)}>{bar >= 0 ? bar + 1 : ''}</text>
    </>
  );
});

/** Which note of a bar is lit, as text, so that bars where nothing changed are not drawn again. */
const litIn = (lit: ReadonlySet<string> | undefined, prefix: string, bar: number): string => {
  if (lit) for (const id of lit) if (id.startsWith(`${prefix}${bar}-`)) return id.slice(prefix.length + String(bar).length + 1);
  return '';
};

export interface RowProps {
  piece: GuitarPiece;
  level: number;
  /** First and last bar of the row, from 0. */
  from: number;
  to: number;
  /** Bars a full row has, so that a short last row keeps the size of the others. */
  perRow: number;
  width: number;
  gap: number;
  words?: boolean;
  lit?: ReadonlySet<string>;
  /** The bar that sounds or where the music starts. */
  here?: number;
  loop?: { a: number; b: number } | null;
  onBar?: (bar: number) => void;
}

const barClass = (bar: number, here?: number, loop?: { a: number; b: number } | null) => `bar${here === bar ? ' here' : ''}${loop && bar >= loop.a && bar <= loop.b ? ' looped' : ''}`;

/** One row of tab with chord names above and words below. */
export function TabRow({ piece, level, from, to, perRow, width, gap, words = true, lit, here, loop, onBar }: RowProps) {
  const { bars, pick } = piece.tab(level);
  const names = gap * 0.95;
  const lead = from === 0 && pick.some((n) => n.shown) ? piece.lead : 0;
  const layout = useMemo(() => {
    const room = width - names;
    const leadWidth = lead ? Math.max(barNeeds(pick, gap, words), (room * lead) / (perRow * piece.beats + lead)) : 0;
    const each = (room - leadWidth) / perRow;
    let x = names;
    const out: { bar: number; x: number; width: number; notes: PlacedNote[]; xs: number[] }[] = [];
    if (leadWidth) { out.push({ bar: -1, x, width: leadWidth, notes: pick, xs: spread(pick, lead, leadWidth, gap, words) }); x += leadWidth; }
    for (let b = from; b <= to; b++) { out.push({ bar: b, x, width: each, notes: bars[b], xs: spread(bars[b], piece.beats, each, gap, words) }); x += each; }
    return { out, end: x };
  }, [bars, pick, from, to, perRow, width, gap, words, lead, names, piece.beats]);
  const height = tabHeight(gap, words);
  const top = TOP * gap;
  return (
    <svg className="tab" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="group" aria-label={`Tab, bars ${from + 1} to ${to + 1}`}>
      {STRING_NAMES.map((name, i) => <text key={i} className="stringname" x={gap * 0.3} y={top + i * gap + gap * 0.2} fontSize={gap * 0.54}>{name}</text>)}
      {layout.out.map((b) => (
        <g key={b.bar} transform={`translate(${b.x} 0)`} className={barClass(b.bar, here, loop)} role={onBar && b.bar >= 0 ? 'button' : undefined} aria-label={b.bar >= 0 ? `Bar ${b.bar + 1}` : undefined} onClick={onBar && b.bar >= 0 ? () => onBar(b.bar) : undefined}>
          <rect className="paper" x="0" y={gap * 0.1} width={b.width} height={height - gap * 0.2} rx={gap * 0.3} />
          <rect className="topline" x={gap * 0.3} y={gap * 0.1} width={b.width - gap * 0.6} height={Math.max(4, gap * 0.14)} rx={2} />
          <line className="barline" x1="0" x2="0" y1={top} y2={top + 5 * gap} strokeWidth={Math.max(1.5, gap * 0.07)} />
          {b.bar >= 0 && <ChordNames chords={piece.harmony[b.bar]} before={piece.harmony[b.bar - 1]?.at(-1)} beats={piece.beats} width={b.width} gap={gap} first={b.bar === from} />}
          <TabBar notes={b.notes} xs={b.xs} width={b.width} gap={gap} bar={b.bar} words={words} lit={litIn(lit, 'n', b.bar)} />
        </g>
      ))}
      <line className="barline" x1={layout.end - 1} x2={layout.end - 1} y1={top} y2={top + 5 * gap} strokeWidth={Math.max(1.5, gap * (to === piece.bars - 1 ? 0.2 : 0.07))} />
    </svg>
  );
}

function ChordNames({ chords, before, beats, width, gap, first }: { chords: string[]; before?: string; beats: number; width: number; gap: number; first: boolean }) {
  return (
    <>
      {chords.map((name, i) => {
        const same = i === 0 && !first && before === name;
        return <text key={i} className={`chordname${same ? ' same' : ''}`} x={0.85 * gap + (i ? (secondChordAt(beats) / beats) * (width - gap) : 0)} y={(TOP - 0.92) * gap} fontSize={gap * 0.84}>{name}</text>;
      })}
    </>
  );
}

// ---------- one long line ----------

/** The whole song as one line of tab in which every beat is equally wide. Beat 0 of bar 1 stands at x = lead × ppb. */
export function TabStrip({ piece, level, ppb, gap, words = true, lit, here, loop, onBar }: { piece: GuitarPiece; level: number; ppb: number; gap: number; words?: boolean; lit?: ReadonlySet<string>; here?: number; loop?: { a: number; b: number } | null; onBar?: (bar: number) => void }) {
  const { bars, pick } = piece.tab(level);
  const pad = gap * 0.55; // a note on beat 1 stands just after the bar line
  const all = useMemo(() => {
    const place = (notes: PlacedNote[], beats: number) => {
      const shown = notes.filter((n) => n.shown);
      return { xs: shown.map((n) => n.at * ppb + pad), tails: shown.map((n, i) => ((shown[i + 1]?.at ?? beats) - n.at) * ppb - gap * 0.16) };
    };
    return [...(piece.lead ? [{ bar: -1, beats: piece.lead, notes: pick }] : []), ...bars.map((notes, bar) => ({ bar, beats: piece.beats, notes }))].map((b) => ({ ...b, ...place(b.notes, b.beats) }));
  }, [bars, pick, piece, ppb, pad, gap]);
  const height = tabHeight(gap, words);
  const width = (piece.lead + piece.bars * piece.beats) * ppb + 4;
  const top = TOP * gap;
  return (
    <svg className="tab strip" width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      {all.map((b) => {
        const x = b.bar < 0 ? 0 : (piece.lead + b.bar * piece.beats) * ppb;
        const w = b.beats * ppb;
        return (
          <g key={b.bar} transform={`translate(${x} 0)`} className={barClass(b.bar, here, loop)} onClick={onBar && b.bar >= 0 ? () => onBar(b.bar) : undefined}>
            <rect className="paper" x="0" y={gap * 0.1} width={w} height={height - gap * 0.2} rx={gap * 0.3} />
            <line className="barline" x1="0" x2="0" y1={top} y2={top + 5 * gap} strokeWidth={Math.max(1.5, gap * 0.07)} />
            {b.bar >= 0 && <ChordNames chords={piece.harmony[b.bar]} before={piece.harmony[b.bar - 1]?.at(-1)} beats={piece.beats} width={w} gap={gap} first={b.bar === 0} />}
            <TabBar notes={b.notes} xs={b.xs} width={w} gap={gap} bar={b.bar} words={words} lit={litIn(lit, 'n', b.bar)} tails={b.tails} />
          </g>
        );
      })}
      <line className="barline" x1={width - 3} x2={width - 3} y1={top} y2={top + 5 * gap} strokeWidth={gap * 0.2} />
      {/* Empty strings before the first bar, for the count-in. */}
      <path className="string" d={Array.from({ length: 6 }, (_, i) => `M${-(piece.beats * ppb + 420)} ${top + i * gap}H0`).join('')} strokeWidth={Math.max(1, gap * 0.045)} />
    </svg>
  );
}
/** Where a moment stands on the strip. */
export const stripX = (piece: { lead: number }, ppb: number, gap: number) => (beat: number) => (piece.lead + beat) * ppb + gap * 0.55;

// ---------- chords with strum arrows ----------

const ARROW: Record<string, string> = { down: 'M0 -11V11M-6 5L0 11L6 5', up: 'M0 11V-11M-6 -5L0 -11L6 -5', x: 'M-6 -6L6 6M6 -6L-6 6' };

/** The arrows of one bar of strumming. A faint arrow is the hand moving on without touching the strings. */
export function Arrows({ marks, beats, width, y, size, lit = '', counts = true }: { marks: string; beats: number; width: number; y: number; size: number; lit?: string; counts?: boolean }) {
  const each = width / marks.length;
  const names = countsOf({ marks, beats });
  const k = size / 24;
  return (
    <>
      {[...marks].map((mark, i) => {
        const miss = mark === '-';
        const up = mark === 'U' || mark === 'u' || (miss && marks.length > beats && i % 2 === 1);
        const x = each * (i + 0.5);
        return (
          <g key={i} className={`arrow${miss ? ' miss' : ''}${mark === 'd' || mark === 'u' ? ' soft' : ''}${lit === String(i) ? ' lit' : ''}`} transform={`translate(${x} ${y})`}>
            {mark === 'B' ? <circle r={5 * k} className="bass" /> : <path d={ARROW[mark === 'X' ? 'x' : up ? 'up' : 'down']} transform={`scale(${k})`} strokeWidth={3.4} />}
            {counts && <text className="count" y={size * 0.5 + size * 0.62} fontSize={size * 0.5}>{names[i]}</text>}
          </g>
        );
      })}
    </>
  );
}

/** Whether the app plays the chords of a bar for the player. Their names are pale then. */
const forApp = (piece: GuitarPiece, chords: string[]) => !!piece.mine && !chords.some((name) => piece.mine!.includes(name));
/** In such a bar the hand only swings on. Without any chord of their own the player strums quiet strings all the time. */
const handIn = (piece: GuitarPiece, chords: string[], marks: string) => (piece.mine?.length && forApp(piece, chords) ? marks.replace(/[^-]/g, '-') : marks);

export const chartHeight = (gap: number, arrows = true) => (arrows ? 6.1 : 3.4) * gap;

/** One row of the chord chart: a large chord name for every bar, with the strum under it. */
export function ChartRow({ piece, level, from, to, perRow, width, gap, lit, here, loop, onBar, arrows = true, shape = 0 }: RowProps & { arrows?: boolean; shape?: number }) {
  const each = width / perRow;
  const height = chartHeight(gap, arrows) + shape;
  const inner = each - gap * 0.5;
  return (
    <svg className="chart" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="group" aria-label={`Chords, bars ${from + 1} to ${to + 1}`}>
      {Array.from({ length: to - from + 1 }, (_, i) => from + i).map((bar) => {
        const chords = piece.harmony[bar];
        const pattern = piece.strum(level, bar);
        return (
          <g key={bar} transform={`translate(${(bar - from) * each + gap * 0.25} 0)`} className={`${barClass(bar, here, loop)}${piece.hard[bar] ? ' hard' : ''}${forApp(piece, chords) ? ' forapp' : ''}`} role={onBar ? 'button' : undefined} aria-label={`Bar ${bar + 1}, ${chords.join(' and ')}`} onClick={onBar ? () => onBar(bar) : undefined}>
            <rect className="paper box" x="0" y={gap * 0.12} width={inner} height={height - gap * 0.4} rx={gap * 0.42} />
            <text className="barnum" x={gap * 0.4} y={gap * 0.78} fontSize={Math.max(11, gap * 0.42)}>{bar + 1}{piece.parts[bar] && <tspan className="part" dx={gap * 0.3}>{piece.parts[bar]}</tspan>}</text>
            {chords.map((name, k) => <text key={k} className="chordbig" x={(inner * (k + 0.5)) / chords.length} y={gap * 2.62} fontSize={gap * (name.length > 5 || (chords.length > 1 && name.length > 2) ? 1.3 : 1.85)}>{name}</text>)}
            {shape > 0 && chords.map((name, k) => {
              const size = Math.min(shape - gap * 0.2, inner / chords.length - gap * 0.5);
              return <g key={`b${k}`} transform={`translate(${(inner * (k + 0.5)) / chords.length - size / 2} ${gap * 3.05 + (shape - gap * 0.2 - size) / 2})`}><ChordBox name={name} size={size} title={false} /></g>;
            })}
            {arrows && <Arrows marks={handIn(piece, chords, pattern.marks)} beats={pattern.beats} width={inner} y={gap * 4.02 + shape} size={gap * 1.15} lit={litIn(lit, 's', bar)} />}
          </g>
        );
      })}
    </svg>
  );
}

/** The chords as one long line in which every beat is equally wide. */
export function ChartStrip({ piece, level, ppb, gap, lit, here, loop, onBar }: { piece: GuitarPiece; level: number; ppb: number; gap: number; lit?: ReadonlySet<string>; here?: number; loop?: { a: number; b: number } | null; onBar?: (bar: number) => void }) {
  const each = ppb * piece.beats;
  const height = chartHeight(gap);
  const width = each * piece.bars + piece.lead * ppb + 4;
  return (
    <svg className="chart strip" width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      {piece.harmony.map((chords, bar) => {
        const pattern = piece.strum(level, bar);
        const slot = each / pattern.marks.length;
        return (
          <g key={bar} transform={`translate(${(piece.lead + bar * piece.beats) * ppb} 0)`} className={`${barClass(bar, here, loop)}${forApp(piece, chords) ? ' forapp' : ''}`} onClick={onBar ? () => onBar(bar) : undefined}>
            <rect className="paper box" x={2} y={gap * 0.12} width={each - 4} height={height - gap * 0.4} rx={gap * 0.42} />
            <text className="barnum" x={gap * 0.4} y={gap * 0.78} fontSize={Math.max(11, gap * 0.42)}>{bar + 1}{piece.parts[bar] && <tspan className="part" dx={gap * 0.3}>{piece.parts[bar]}</tspan>}</text>
            {chords.map((name, k) => <text key={k} className="chordbig left" x={gap * 0.4 + (k ? (secondChordAt(piece.beats) / piece.beats) * each : 0)} y={gap * 2.62} fontSize={gap * 1.85}>{name}</text>)}
            {/* The first arrow stands where the beat is, not in the middle of its slot. */}
            <g transform={`translate(${gap * 0.55 - slot / 2} 0)`}><Arrows marks={handIn(piece, chords, pattern.marks)} beats={pattern.beats} width={each} y={gap * 4.02} size={gap * 1.15} lit={litIn(lit, 's', bar)} /></g>
          </g>
        );
      })}
    </svg>
  );
}
