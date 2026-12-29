// Guitar music as drawings: a row of tab, and the arrows of a strum.
// Everything is sized by `gap`, the distance between two strings in pixels, so the music can be as large as it fits.
import { memo, useMemo, type CSSProperties } from 'react';
import type { PlacedNote } from '../lib/engine';
import { countsOf, secondChordAt } from '../lib/strum';
import type { GuitarPiece } from './piece';

export const STRING_NAMES = ['e', 'B', 'G', 'D', 'A', 'E'];

/** Whether the words are shown: in proportion to the strings, or in a size of their own. */
export type Words = boolean | number;
const sizeOf = (words: Words, gap: number) => (words === true ? gap * 0.64 : Number(words));

/** Heights in gaps: chord names above the strings, the strings, the words below. */
const TOP = 2.05;
const WORDS = 1.75;
export const tabHeight = (gap: number, words: Words = true) => (TOP + 5 + (words ? WORDS : 0.8)) * gap;

/** The number of a bar stands before its chord, on the same line. */
const numberSize = (gap: number) => Math.max(20, gap * 0.6);
const afterNumber = (bar: number, gap: number) => 0.45 * gap + String(bar + 1).length * 0.62 * numberSize(gap);

/** About how wide a word is. An apostrophe is so narrow that it takes no room of its own. */
const wordWidth = (text: string, size: number) => text.replaceAll('’', '').length * size * 0.555;
/** The room every note needs up to the next one, or up to the end of the bar. Words stand in the middle under their notes, so half of each counts. */
const roomAfter = (shown: PlacedNote[], gap: number, words: Words): number[] => shown.map((n, k) => {
  const next = shown[k + 1];
  const size = sizeOf(words, gap);
  const word = words ? (wordWidth(n.text, size) + (next ? wordWidth(next.text, size) : 0.2 * gap)) / 2 + 0.45 * gap : 0;
  return Math.max(1.25 * gap, word, Math.max(...n.pos.map((p) => String(p[1]).length)) * 0.62 * gap + 0.6 * gap);
});

/** The first note stands so far from the bar line that its word does not reach into the bar before. */
const padOf = (shown: PlacedNote[], gap: number, words: Words) => Math.max(0.95 * gap, words && shown.length ? wordWidth(shown[0].text, sizeOf(words, gap)) / 2 + 0.1 * gap : 0);

/** The least room for a rest at the start of a bar. With less, the first note would seem to come on the 1. */
const REST = 0.6;

/** The width a bar needs so that its words and numbers stay apart. */
export function barNeeds(notes: PlacedNote[], gap: number, words: Words): number {
  const shown = notes.filter((n) => n.shown);
  return padOf(shown, gap, words) + (shown[0]?.at ? REST * gap : 0) + 0.15 * gap + roomAfter(shown, gap, words).reduce((sum, need) => sum + need, 0);
}

/** Where each note of a bar stands: in proportion to time, but never closer than its word needs. A rest at the start of a bar
 * has a place like a note, so that it can be seen. */
function spread(notes: PlacedNote[], beats: number, width: number, gap: number, words: Words): number[] {
  const shown = notes.filter((n) => n.shown);
  if (!shown.length) return [];
  const pad = padOf(shown, gap, words);
  const room = width - pad - 0.15 * gap;
  const rest = shown[0].at;
  const lengths = [rest, ...shown.map((n, i) => (shown[i + 1]?.at ?? beats) - n.at)];
  const own = roomAfter(shown, gap, words);
  const needs = [rest ? Math.max(0, Math.min(0.9 * gap, room - own.reduce((a, b) => a + b, 0))) : 0, ...own];
  let low = 0;
  let high = room;
  for (let i = 0; i < 24; i++) {
    const share = (low + high) / 2;
    const used = needs.reduce((sum, need, k) => sum + Math.max(need, share * lengths[k]), 0);
    if (used > room) high = share;
    else low = share;
  }
  const out: number[] = [];
  let x = pad;
  needs.forEach((need, k) => { if (k) out.push(x); x += Math.max(need, low * lengths[k]); });
  return out;
}

/** Where a beat stands: over the note that begins on it, or in proportion to time between the notes around it. */
function placeOf(at: number, notes: PlacedNote[], xs: number[], beats: number, width: number, gap: number): number {
  // A song of one's own can have one beat in a bar. A second chord there has no beat to stand over.
  if (at >= beats) return width / 2;
  const points = [[0, 0.95 * gap], ...notes.filter((n) => n.shown).map((n, k) => [n.at, xs[k]]), [beats, width]];
  const next = points.findIndex(([time]) => time > at);
  const [[from, left], [to, right]] = [points[next - 1], points[next]];
  return left + ((at - from) / (to - from)) * (right - left);
}

interface BarProps {
  notes: PlacedNote[];
  xs: number[];
  width: number;
  gap: number;
  bar: number;
  words: Words;
  lit: string;
  number: boolean;
}

/** The strings, numbers and words of one bar. The strings leave a gap where a number stands. */
const TabBar = memo(function TabBar({ notes, xs, width, gap, bar, words, lit, number }: BarProps) {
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
  // Large words over strings that are close to each other keep clear of a number on the lowest string: a count could be read as one more.
  const under = (TOP + 5) * gap + Math.max(1.28 * gap, 0.55 * gap + 0.73 * sizeOf(words, gap));
  return (
    <>
      <path className="string" d={lines} strokeWidth={Math.max(1, gap * 0.045)} />
      {shown.map((n, k) => {
        const on = lit === String(n.index);
        return (
          <g key={n.index} className={on ? 'note lit' : 'note'}>
            {n.pos.map((p, i) => (
              <g key={p[0]} className={i || n.alone ? 'extra' : 'main'}>
                {on && <rect className="disc" x={xs[k] - (String(p[1]).length * 0.22 + 0.34) * gap} y={y(p[0]) - gap * 0.47} width={(String(p[1]).length * 0.44 + 0.68) * gap} height={gap * 0.94} rx={gap * 0.3} />}
                <text className="fret" x={xs[k]} y={y(p[0]) + gap * 0.335} fontSize={gap * 0.93}>{p[1]}</text>
              </g>
            ))}
            {words && <text className="word" x={xs[k]} y={under} style={{ '--size': `${sizeOf(words, gap).toFixed(1)}px` } as CSSProperties}>{n.text}</text>}
          </g>
        );
      })}
      {number && bar >= 0 && <text className="barnum" x={0.18 * gap} y={(TOP - 0.92) * gap} fontSize={numberSize(gap)}>{bar + 1}</text>}
    </>
  );
});

/** Which note of a bar is lit, as text, so that bars where nothing changed are not drawn again. The last one is now. */
const litIn = (lit: ReadonlySet<string> | undefined, prefix: string, bar: number): string => {
  let last = '';
  if (lit) for (const id of lit) if (id.startsWith(`${prefix}${bar}-`)) last = id.slice(prefix.length + String(bar).length + 1);
  return last;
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
  words?: Words;
  /** The size of the chord names, if it is not in proportion to the strings. */
  chordSize?: number;
  /** Whether every bar has its number. */
  numbers?: boolean;
  /** The room that a number at the left edge takes, so that the first chord name stands clear of it. */
  edge?: number;
  lit?: ReadonlySet<string>;
  /** The bar that sounds or where the music starts. */
  here?: number;
  loop?: { a: number; b: number } | null;
  onBar?: (bar: number) => void;
}

const barClass = (bar: number, here?: number, loop?: { a: number; b: number } | null) => `bar${here === bar ? ' here' : ''}${loop && bar >= loop.a && bar <= loop.b ? ' looped' : ''}`;

/** One row of tab with chord names above and words below. */
export function TabRow({ piece, level, from, to, perRow, width, gap, words = true, chordSize = gap * 0.84, numbers = true, edge = 0, lit, here, loop, onBar }: RowProps) {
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
  // With only the first note of each bar the hand holds no chord, and a large G over a note on the B string would only confuse.
  const chords = level > 1;
  // The line over the marked bar stays above the chord names, which are large where the strings are close.
  const line = Math.max(4, gap * 0.14);
  const over = Math.min(gap * 0.1, chords ? (TOP - 0.92) * gap - chordSize * 0.72 - line - 1 : gap);
  return (
    <svg className="tab" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="group" aria-label={`Tab, bars ${from + 1} to ${to + 1}`}>
      {STRING_NAMES.map((name, i) => <text key={i} className="stringname" x={Math.max(8, gap * 0.3)} y={top + i * gap + Math.max(7, gap * 0.2)} style={{ '--size': `${Math.max(20, gap * 0.54)}px`, '--most': `${gap * 0.86}px` } as CSSProperties}>{name}</text>)}
      {layout.out.map((b) => (
        <g key={b.bar} transform={`translate(${b.x} 0)`} className={barClass(b.bar, here, loop)} role={onBar && b.bar >= 0 ? 'button' : undefined} aria-label={b.bar >= 0 ? `Bar ${b.bar + 1}` : undefined} onClick={onBar && b.bar >= 0 ? () => onBar(b.bar) : undefined}>
          <rect className="paper" x="0" y={over} width={b.width} height={height - gap * 0.1 - over} rx={gap * 0.3} />
          <rect className="topline" x={gap * 0.3} y={over} width={b.width - gap * 0.6} height={line} rx={2} />
          <line className="barline" x1="0" x2="0" y1={top} y2={top + 5 * gap} strokeWidth={Math.max(1.5, gap * 0.07)} />
          {chords && b.bar >= 0 && <ChordNames chords={piece.harmony[b.bar]} before={piece.harmony[b.bar - 1]?.at(-1)} beat={placeOf(secondChordAt(piece.beats), b.notes, b.xs, piece.beats, b.width, gap)} width={b.width} gap={gap} size={chordSize} first={b.bar === from} left={numbers ? afterNumber(b.bar, gap) : Math.max(0.85 * gap, b.bar === from ? edge - b.x : 0)} />}
          <TabBar notes={b.notes} xs={b.xs} width={b.width} gap={gap} bar={b.bar} words={words} lit={litIn(lit, 'n', b.bar)} number={numbers} />
        </g>
      ))}
      <line className="barline" x1={layout.end - 1} x2={layout.end - 1} y1={top} y2={top + 5 * gap} strokeWidth={Math.max(1.5, gap * (to === piece.bars - 1 ? 0.2 : 0.07))} />
    </svg>
  );
}

/** The names over a bar. `beat` is where the beat stands on which the second chord begins. */
function ChordNames({ chords, before, beat, width, gap, size, first, left }: { chords: string[]; before?: string; beat: number; width: number; gap: number; size: number; first: boolean; left: number }) {
  // Two names in one bar keep a gap between them. The second one stands over its beat, or a little to the right of it when the
  // first one needs the room. Where that is not enough, or where the second one would reach into the next bar, both are smaller.
  const long = 0.85 * (chords[0]?.length ?? 0) + 0.3;
  const both = chords.length > 1 ? Math.min(size, (width - 0.85 * gap) / (long + 0.85 * chords[1].length)) : size;
  const second = Math.max(beat - 0.1 * gap, Math.min(beat + 0.5 * gap, 0.85 * gap + long * both));
  // A song of one's own can have more than two in a bar. They share the room from the second one on.
  const each = (width - second) / (chords.length - 1);
  const crowd = chords.length > 2 ? each / (0.85 * Math.max(...chords.slice(1).map((name) => name.length)) + 0.3) : size;
  const most = chords.length > 1 ? Math.min(both, crowd, (second - 0.85 * gap) / long) : size;
  return (
    <>
      {chords.map((name, i) => {
        const same = i === 0 && !first && before === name;
        return <text key={i} className={`chordname${same ? ' same' : ''}`} x={i ? second + (i - 1) * each : left} y={(TOP - 0.92) * gap} fontSize={most}>{name}</text>;
      })}
    </>
  );
}

// ---------- strum arrows ----------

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
        // Between two strokes the hand goes back: up on every "and", and up on the beat when the stroke down comes after it.
        const up = mark === 'U' || mark === 'u' || (miss && marks.length > beats && (i % 2 === 1 || 'DdXB'.includes(marks[i + 1] ?? '.')));
        const x = each * (i + 0.5);
        return (
          <g key={i} className={`arrow${miss ? ' miss' : ''}${mark === 'd' || mark === 'u' ? ' soft' : ''}${lit === String(i) ? ' lit' : ''}`} transform={`translate(${x} ${y})`}>
            {mark === 'B' ? <circle r={5 * k} className="bass" /> : <path d={ARROW[mark === 'X' ? 'x' : up ? 'up' : 'down']} transform={`scale(${k})`} strokeWidth={3.4} />}
            {counts && <text className="count" y={size * 0.5 + size * 0.62} style={{ '--size': `${Math.max(22, size * 0.5).toFixed(1)}px` } as CSSProperties}>{names[i]}</text>}
          </g>
        );
      })}
    </>
  );
}
