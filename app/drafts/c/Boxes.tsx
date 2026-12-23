// Chords as large boxes, two in a row: the name as large as it fits, and below it what the hands do. On the guitar these
// are the strokes of the right hand. On the piano every hand has a lane with the keys it presses, over the beats of the bar.
import { Arrows } from '../kit/Tab';
import type { AnyPiece, PianoPiece, Sound } from '../kit/piece';
import type { Music } from '../kit/useMusic';
import { secondChordAt } from '../../src/lib/strum';
import { noteName } from './keys';

/** The width of the letters of the heading font, in parts of its size. */
const LETTERS: Record<string, number> = { A: 0.63, B: 0.66, C: 0.64, D: 0.67, E: 0.55, F: 0.53, G: 0.66, m: 0.85, a: 0.58, j: 0.27, s: 0.52, u: 0.62, i: 0.27, '/': 0.39, '7': 0.55 };
const widthOf = (name: string) => [...name].reduce((sum, letter) => sum + (LETTERS[letter] ?? 0.64), 0);

interface BoxesProps {
  piece: AnyPiece; level: number; sounds: Sound[]; from: number; to: number; perRow: number; width: number; height: number;
  here: number; count: number; loop: Music['loop']; lit?: ReadonlySet<string>; onBar: (bar: number) => void;
}

export function Boxes({ piece, from, to, perRow, width, height, here, loop, onBar, ...rest }: BoxesProps) {
  const gap = 16;
  const each = (width - gap * (perRow - 1)) / perRow;
  const line = Math.min(64, height * 0.15);
  // What stands below the names: strokes with their counts, or the lanes of the hands.
  const below = piece.instrument === 'guitar' ? line * 2.05 : line * 0.78 * 2 + 62;
  return (
    <svg className="chart" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="group" aria-label={`Chords, bars ${from + 1} to ${to + 1}`}>
      {Array.from({ length: to - from + 1 }, (_, i) => from + i).map((bar) => {
        const chords = piece.harmony[bar];
        const second = secondChordAt(piece.beats) / piece.beats;
        const spans = chords.length === 2 ? [[0, second], [second, 1]] : chords.map((_, k) => [k / chords.length, (k + 1) / chords.length]);
        const size = Math.min(190, (height - below) * 0.62, ...chords.map((name, k) => ((spans[k][1] - spans[k][0]) * each - 44) / widthOf(name)));
        const middle = (height - below) / 2 + 12;
        return (
          <g key={bar} transform={`translate(${(bar - from) * (each + gap)} 0)`} role="button" aria-label={`Bar ${bar + 1}, ${chords.join(' and ')}`} onClick={() => onBar(bar)}
            className={`bar${here === bar ? ' here' : ''}${loop && bar >= loop.a && bar <= loop.b ? ' looped' : ''}`}>
            <rect className="paper box" x="2" y="2" width={each - 4} height={height - 4} rx="20" />
            <text className="barnum" x="20" y="36" fontSize="22">{bar + 1}</text>
            {chords.map((name, k) => <text key={k} className="chordbig" x={((spans[k][0] + spans[k][1]) / 2) * each} y={middle + size * 0.35} fontSize={size}>{name}</text>)}
            {piece.instrument === 'guitar'
              ? <Strokes piece={piece} bar={bar} width={each} y={height - line * 1.42} size={line} {...rest} />
              : <Lanes piece={piece} bar={bar} width={each} bottom={height - 20} tall={line * 0.78} here={here === bar} {...rest} />}
          </g>
        );
      })}
    </svg>
  );
}

function Strokes({ piece, level, bar, width, y, size, lit }: { piece: AnyPiece; level: number; bar: number; width: number; y: number; size: number; lit?: ReadonlySet<string> }) {
  if (piece.instrument !== 'guitar') return null;
  const { marks, beats } = piece.strum(level, bar);
  const on = [...(lit ?? [])].find((id) => id.startsWith(`s${bar}-`))?.split('-')[1];
  return <g transform="translate(14 0)"><Arrows marks={marks} beats={beats} width={width - 28} y={y} size={size} lit={on} /></g>;
}

/** One lane for each hand. A piece of the lane is as long as the keys are held, and names them. */
function Lanes({ piece, sounds, bar, width, bottom, tall, here, count, lit }: { piece: PianoPiece; sounds: Sound[]; bar: number; width: number; bottom: number; tall: number; here: boolean; count: number; lit?: ReadonlySet<string> }) {
  const left = 52;
  const beat = (width - left - 20) / piece.beats;
  const hands = (['r', 'l'] as const).filter((hand) => sounds.some((s) => s.hand === hand));
  const top = bottom - 34 - hands.length * (tall + 8);
  return (
    <>
      {hands.map((hand, i) => {
        const y = top + i * (tall + 8);
        return (
          <g key={hand} className={`lane-c ${hand}`}>
            <text className="hand" x="22" y={y + tall * 0.68}>{hand.toUpperCase()}</text>
            {sounds.filter((s) => s.bar === bar && s.hand === hand).map((s) => (
              <g key={s.id} className={lit?.has(s.id) ? 'held on' : 'held'}>
                <rect x={left + (s.at - bar * piece.beats) * beat} y={y} width={Math.max(30, s.beats * beat - 6)} height={tall} rx="12" />
                <text x={left + (s.at - bar * piece.beats) * beat + 14} y={y + tall * 0.68} fontSize={tall * 0.54}>{s.pitches.map(noteName).join(' ')}</text>
              </g>
            ))}
          </g>
        );
      })}
      {Array.from({ length: piece.beats }, (_, i) => <text key={i} className={`beat${here && count === i + 1 ? ' on' : ''}`} x={left + i * beat + 14} y={bottom - 2}>{i + 1}</text>)}
    </>
  );
}
