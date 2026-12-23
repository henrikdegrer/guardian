// The keys of the piano. What is played now is filled with the strong colour of the hand, what comes next is only an
// outline, as on the neck of the guitar. No lit key is empty: it says the finger, or the name of the note.
import type { Hand } from './Hands';

export interface Press { hand: Hand; text: string }

const BLACK = new Set([1, 3, 6, 8, 10]);
/** The line of the next keys lies inside the edge of the key. */
const LINE = 4;

interface BoardProps {
  from: number;
  to: number;
  width: number;
  height: number;
  now: ReadonlyMap<number, Press>;
  next?: ReadonlyMap<number, Press>;
  onKey: (midi: number) => void;
}

export function Board({ from, to, width, height, now, next, onKey }: BoardProps) {
  const all = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const whites = all.filter((m) => !BLACK.has(m % 12));
  const w = width / whites.length;
  const left = new Map(whites.map((m, i) => [m, i * w]));
  const key = (m: number, black: boolean) => {
    const x = black ? left.get(m + 1)! - w * 0.29 : left.get(m)! + 0.8;
    const wide = black ? w * 0.58 : w - 1.6;
    const high = black ? height * 0.62 : height - 1;
    const round = Math.min(black ? 6 : 8, w * 0.14);
    const press = now.get(m) ?? next?.get(m);
    const state = now.has(m) ? 'now' : press ? 'next' : '';
    // The same size on every key, a little smaller only where two letters have to fit on a black one.
    const size = black ? w * (press && press.text.length > 1 ? 0.36 : 0.46) : w * 0.52;
    return (
      <g key={m} className={`key ${black ? 'black' : 'white'} ${state} ${press?.hand ?? ''}`} onPointerDown={() => onKey(m)}>
        <rect x={x} y={-round} width={wide} height={high + round} rx={round} />
        {state === 'next' && <rect className="ring" x={x + LINE / 2} y={-round} width={wide - LINE} height={high + round - LINE / 2} rx={round - 1} strokeWidth={LINE} />}
        {press ? <text x={x + wide / 2} y={high - (black ? w * 0.2 : w * 0.28)} fontSize={size}>{press.text}</text>
          : !black && m % 12 === 0 && <text className="letter" x={x + wide / 2} y={high - w * 0.24} fontSize={Math.min(20, w * 0.38)}>C</text>}
      </g>
    );
  };
  return (
    <svg className="board" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Piano keys">
      {whites.map((m) => key(m, false))}
      {all.filter((m) => BLACK.has(m % 12) && left.has(m + 1)).map((m) => key(m, true))}
    </svg>
  );
}

/** Whole octaves from a C or an F, so that the picture looks like the piano and does not move. */
export function keysFor(pitches: number[], octaves: number): [number, number] {
  let low = Math.min(...pitches);
  while (![0, 5].includes(low % 12)) low--;
  let high = Math.max(...pitches, low + octaves * 12 - 1);
  while (![4, 11].includes(high % 12)) high++;
  return [low, high];
}
