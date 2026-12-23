// The instrument itself: a chord box, the neck of the guitar and the keys of the piano.
import type { Shape } from '../../src/types';
import { shapeOf } from './piece';

interface BoxProps {
  name: string;
  size?: number;
  title?: boolean;
  shape?: Shape;
  /** Fingers to point out, by number. */
  hot?: number[];
  /** Only these fingers, for a chord that is learned in two halves. */
  only?: number[];
}

/** A chord box. It scales with the `size` given, which is its width in pixels. */
export function ChordBox({ name, size = 120, title = true, shape = shapeOf(name), hot = [], only }: BoxProps) {
  const G = 20;
  const F = 27;
  const top = title ? 52 : 22;
  return (
    <svg className="chordbox" width={size} height={(size * (top + F * 4 + 4)) / (G * 5 + 32)} viewBox={`-16 0 ${G * 5 + 32} ${top + F * 4 + 4}`} role="img" aria-label={`Chord shape ${name}`}>
      {title && <text className="name" x={G * 2.5} y="22">{name}</text>}
      {shape ? (
        <>
          <path className="grid" d={`${[0, 1, 2, 3, 4, 5].map((i) => `M${i * G} ${top}V${top + F * 4}`).join('')}${[1, 2, 3, 4].map((i) => `M0 ${top + i * F}H${G * 5}`).join('')}`} />
          <path className="nut" d={`M-1 ${top}H${G * 5 + 1}`} />
          {[6, 5, 4, 3, 2, 1].map((s, i) => {
            const v = shape[String(s)];
            if (v === 'x' || v === undefined) return <text key={s} className="mark off" x={i * G} y={top - 7}>×</text>;
            if (v[0] === 0) return <circle key={s} className="open" cx={i * G} cy={top - 12} r="4.6" />;
            if (only && !only.includes(v[1])) return null;
            return <g key={s} className={`f${v[1]}${hot.includes(v[1]) ? ' hot' : ''}`}><circle cx={i * G} cy={top + (v[0] - 0.5) * F} r="10" /><text className="finger" x={i * G} y={top + (v[0] - 0.5) * F + 4.8}>{v[1]}</text></g>;
          })}
        </>
      ) : <text className="mark off" x={G * 2.5} y={top + F * 2}>no picture yet</text>}
    </svg>
  );
}

export interface Dot { string: number; fret: number; finger?: number; kind: 'now' | 'next' }

/** The neck as the player sees it when looking down at the tab: the thin e string on top, the nut on the left. */
export function Neck({ dots, frets = 5, width, height }: { dots: Dot[]; frets?: number; width: number; height: number }) {
  const left = 46;
  const each = (width - left - 8) / frets;
  const gap = (height - 34) / 5;
  const y = (s: number) => 12 + (s - 1) * gap;
  return (
    <svg className="neck" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Where the fingers go on the neck">
      <rect className="wood" x={left} y={2} width={each * frets} height={height - 24} rx="6" />
      {Array.from({ length: frets }, (_, i) => <line key={i} className="wire" x1={left + (i + 1) * each} x2={left + (i + 1) * each} y1={4} y2={height - 24} />)}
      <rect className="nutbar" x={left - 6} y={2} width="7" height={height - 24} rx="2" />
      {[3, 5, 7, 9].filter((f) => f <= frets).map((f) => <circle key={f} className="inlay" cx={left + (f - 0.5) * each} cy={(height - 22) / 2} r={Math.min(9, gap * 0.4)} />)}
      {[1, 2, 3, 4, 5, 6].map((s) => <line key={s} className="wirestring" x1={left - 4} x2={width - 8} y1={y(s)} y2={y(s)} strokeWidth={0.9 + s * 0.42} />)}
      {Array.from({ length: frets }, (_, i) => <text key={i} className="fretnum" x={left + (i + 0.5) * each} y={height - 4}>{i + 1}</text>)}
      {dots.map((d, i) => {
        const x = d.fret === 0 ? left - 24 : left + (d.fret - 0.32) * each;
        const r = Math.min(gap * 0.62, 19);
        return (
          <g key={i} className={`dot ${d.kind}`}>
            <circle cx={x} cy={y(d.string)} r={r} />
            <text x={x} y={y(d.string) + r * 0.36} fontSize={r * 1.05}>{d.fret}</text>
          </g>
        );
      })}
    </svg>
  );
}

const BLACK = new Set([1, 3, 6, 8, 10]);
const LETTERS = ['C', '', 'D', '', 'E', 'F', '', 'G', '', 'A', '', 'B'];

export interface Lit { hand: 'l' | 'r'; finger?: number | null; soft?: boolean }

/** Keys from one white key to another. `lit` colours keys by hand: blue is right, amber is left. */
export function Keys({ from = 48, to = 79, lit, width, height, names = 'c', onKey }: { from?: number; to?: number; lit?: ReadonlyMap<number, Lit>; width: number; height: number; names?: 'c' | 'all' | 'none'; onKey?: (midi: number) => void }) {
  const whites = Array.from({ length: to - from + 1 }, (_, i) => from + i).filter((m) => !BLACK.has(m % 12));
  const w = width / whites.length;
  const x = new Map(whites.map((m, i) => [m, i * w]));
  const blacks = Array.from({ length: to - from + 1 }, (_, i) => from + i).filter((m) => BLACK.has(m % 12) && x.has(m + 1));
  const cls = (m: number) => { const l = lit?.get(m); return l ? ` on ${l.hand}${l.soft ? ' soft' : ''}` : ''; };
  const finger = (m: number) => lit?.get(m)?.finger;
  return (
    <svg className="keys" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Piano keys">
      {whites.map((m) => (
        <g key={m} className={`white${cls(m)}`} onPointerDown={onKey ? () => onKey(m) : undefined}>
          <rect x={x.get(m)! + 0.8} y="0" width={w - 1.6} height={height - 1} rx={Math.min(7, w * 0.14)} />
          {finger(m) ? <text className="finger" x={x.get(m)! + w / 2} y={height - w * 0.3} fontSize={w * 0.52}>{finger(m)}</text>
            : names !== 'none' && (names === 'all' || m % 12 === 0) && <text className="letter" x={x.get(m)! + w / 2} y={height - w * 0.24} fontSize={Math.min(20, w * 0.38)}>{LETTERS[m % 12]}</text>}
        </g>
      ))}
      {blacks.map((m) => (
        <g key={m} className={`black${cls(m)}`} onPointerDown={onKey ? () => onKey(m) : undefined}>
          <rect x={x.get(m + 1)! - w * 0.29} y="0" width={w * 0.58} height={height * 0.62} rx={Math.min(5, w * 0.1)} />
          {finger(m) && <text className="finger" x={x.get(m + 1)!} y={height * 0.62 - w * 0.22} fontSize={w * 0.42}>{finger(m)}</text>}
        </g>
      ))}
    </svg>
  );
}
