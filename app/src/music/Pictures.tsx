// The instrument itself: a chord box, the neck of the guitar and the keys of the piano.
import type { Shape } from '../types';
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
            return <g key={s} className={`f${v[1]}${hot.includes(v[1]) ? ' hot' : ''}`}><circle cx={i * G} cy={top + (v[0] - 0.5) * F} r="9.8" /><text className="finger" x={i * G} y={top + (v[0] - 0.5) * F + 5.6}>{v[1]}</text></g>;
          })}
        </>
      ) : <text className="mark off" x={G * 2.5} y={top + F * 2}>no picture yet</text>}
    </svg>
  );
}

/** `now` sounds, `next` comes after it, and `later` is another note of the bar. */
export interface Dot { string: number; fret: number; kind: 'now' | 'next' | 'later' }

/** The neck as the player sees it when looking down at the tab: the thin e string on top, the nut on the left. */
export function Neck({ dots, frets = 5, capo = 0, width, height }: { dots: Dot[]; frets?: number; capo?: number; width: number; height: number }) {
  const left = 46;
  const each = (width - left - 8) / frets;
  // The board ends above the numbers of the frets, and the lowest string lies on it with the dots clear of the numbers.
  const gap = (height - 58) / 5;
  const y = (s: number) => 12 + (s - 1) * gap;
  // With a capo fret 1 of the picture is further up on the guitar, and so the marks of the guitar come earlier.
  const inlays = [3, 5, 7, 9, 12, 15].map((f) => ({ f, at: f - capo })).filter(({ at }) => at > 0 && at <= frets);
  return (
    <svg className="neck" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Where the fingers go on the neck">
      <rect className="wood" x={left} y={2} width={each * frets} height={height - 32} rx="6" />
      {Array.from({ length: frets }, (_, i) => <line key={i} className="wire" x1={left + (i + 1) * each} x2={left + (i + 1) * each} y1={4} y2={height - 32} />)}
      <rect className="nutbar" x={left - 6} y={2} width="7" height={height - 32} rx="2" />
      {inlays.flatMap(({ f, at }) => (f === 12 ? [0.27, 0.73] : [0.5]).map((down) => <circle key={`${f} ${down}`} className="inlay" cx={left + (at - 0.5) * each} cy={2 + (height - 32) * down} r={Math.min(9, gap * 0.4)} />))}
      {[1, 2, 3, 4, 5, 6].map((s) => <line key={s} className="wirestring" x1={left - 4} x2={width - 8} y1={y(s)} y2={y(s)} strokeWidth={0.9 + s * 0.42} />)}
      {Array.from({ length: frets }, (_, i) => <text key={i} className="fretnum" x={left + (i + 0.5) * each} y={height - 5}>{i + 1}</text>)}
      {dots.map((d, i) => {
        const x = d.fret === 0 ? left - 24 : left + (d.fret - 0.32) * each;
        // Between two dots on neighbouring strings some wood can be seen.
        const r = Math.min(gap * 0.46, 25);
        return (
          <g key={i} className={`dot ${d.kind}`}>
            <circle cx={x} cy={y(d.string)} r={r} />
            {d.kind !== 'now' && <circle className="ring" cx={x} cy={y(d.string)} r={r - 3.5} />}
            <text x={x} y={y(d.string)} dy="0.35em" style={{ fontSize: d.fret > 9 && d.kind !== 'now' ? r * 0.95 : `max(${(r * (d.fret > 9 ? 0.95 : 1.1)).toFixed(1)}px, var(--least, 20px))` }}>{d.fret}</text>
          </g>
        );
      })}
    </svg>
  );
}

const BLACK = new Set([1, 3, 6, 8, 10]);
const LETTERS = ['C', '', 'D', '', 'E', 'F', '', 'G', '', 'A', '', 'B'];

/** `soft`: the finger lies there and does not play the key at this moment. `next`: it goes there next, and is not there yet. */
export interface Lit { hand: 'l' | 'r'; finger?: number | null; soft?: boolean; next?: boolean }

/** Keys from one white key to another. `lit` colours keys by hand: blue is right, rose is left. */
export function Keys({ from = 48, to = 79, lit, width, height, names = 'c', onKey }: { from?: number; to?: number; lit?: ReadonlyMap<number, Lit>; width: number; height: number; names?: 'c' | 'all' | 'none'; onKey?: (midi: number) => void }) {
  const whites = Array.from({ length: to - from + 1 }, (_, i) => from + i).filter((m) => !BLACK.has(m % 12));
  const w = width / whites.length;
  const x = new Map(whites.map((m, i) => [m, i * w]));
  const blacks = Array.from({ length: to - from + 1 }, (_, i) => from + i).filter((m) => BLACK.has(m % 12) && x.has(m + 1));
  const cls = (m: number) => { const l = lit?.get(m); return !l ? '' : l.next ? ` next ${l.hand}` : ` on ${l.hand}${l.soft ? ' soft' : ''}`; };
  const finger = (m: number) => lit?.get(m)?.finger;
  /** A black key is narrow. Among many keys its number takes all the room there is. */
  const small = Math.max(w * 0.42, Math.min(24, w * 0.52));
  const ring = (m: number, x: number, y: number, r: number) => lit?.get(m)?.next && <circle className="ring" cx={x} cy={y} r={r} strokeWidth={Math.max(2.5, r * 0.14)} />;
  return (
    <svg className="keys" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Piano keys">
      {whites.map((m) => (
        <g key={m} className={`white${cls(m)}`} onPointerDown={onKey ? () => onKey(m) : undefined}>
          <rect x={x.get(m)! + 0.8} y="0" width={w - 1.6} height={height - 1} rx={Math.min(7, w * 0.14)} />
          {ring(m, x.get(m)! + w / 2, height - w * 0.485, w * 0.36)}
          {finger(m) ? <text className="finger" x={x.get(m)! + w / 2} y={height - w * 0.3} fontSize={lit?.get(m)?.next ? w * 0.52 : Math.max(Math.min(20, w * 0.8), w * 0.52)}>{finger(m)}</text>
            : names !== 'none' && (names === 'all' || m % 12 === 0) && <text className="letter" x={x.get(m)! + w / 2} y={height - w * 0.24} fontSize={Math.min(20, w * 0.38)}>{LETTERS[m % 12]}</text>}
        </g>
      ))}
      {blacks.map((m) => (
        <g key={m} className={`black${cls(m)}`} onPointerDown={onKey ? () => onKey(m) : undefined}>
          <rect x={x.get(m + 1)! - w * 0.29} y="0" width={w * 0.58} height={height * 0.62} rx={Math.min(5, w * 0.1)} />
          {ring(m, x.get(m + 1)!, height * 0.62 - w * 0.22 - small * 0.36, w * 0.25)}
          {finger(m) && <text className="finger" x={x.get(m + 1)!} y={height * 0.62 - w * 0.22} fontSize={small}>{finger(m)}</text>}
        </g>
      ))}
    </svg>
  );
}
