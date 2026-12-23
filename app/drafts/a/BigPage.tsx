// The page of music. It stands still: when the whole piece fits, nothing on it ever moves but the mark. In longer pieces a
// row that has been played gives its place to the row after next, and only when the player has settled in the next one.
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { CountIn } from '../kit/Bits';
import { useSize } from '../kit/Sheet';
import type { Music } from '../kit/useMusic';
import { fitMusic } from './fit';
import { BeatLine, Row } from './rows';

export interface BigPageProps {
  music: Music;
  /** How many bars should be in view at once. */
  inView?: number;
  /** Marks no bar while nothing plays, for the page that is only looked at. */
  quiet?: boolean;
  /** The numbers of the count-in, on the rows that are not due yet. */
  numbers?: boolean;
  /** Piano: only this hand is to be played. The notes of the other one are pale. */
  hand?: 'l' | 'r';
}

const LETTERS = ['700 40px "Space Grotesk"', '400 18px Inter', '700 18px Inter'];
const mod = (a: number, n: number) => ((a % n) + n) % n;

/** Which row stands in each place. Rows of later rounds of a loop count on, so every row has a number of its own. */
function arrange(before: number[] | null, at: { rows: number; places: number; current: number; playing: boolean; settled: boolean }): number[] {
  const { rows, places, current, playing, settled } = at;
  if (rows <= places) return Array.from({ length: rows }, (_, i) => i);
  const page = current - mod(current, places);
  const base = before?.length === places && before.includes(current) ? before : Array.from({ length: places }, (_, s) => page + s);
  if (!playing) return base;
  return base.map((row, s) => (row >= current || (row === current - 1 && !settled) ? row : current + mod(s - current, places)));
}

export function BigPage({ music, inView = 16, quiet = false, numbers = false, hand }: BigPageProps) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  // Names and words are measured, so their letters have to be there first.
  const [letters, setLetters] = useState(() => LETTERS.every((font) => document.fonts.check(font)));
  useEffect(() => { if (!letters) void Promise.all(LETTERS.map((font) => document.fonts.load(font))).then(() => setLetters(true)); }, [letters]);
  const { piece, view, level, loop, now, playing, bar } = music;
  // While bars are repeated, the page shows only them, as large as they fit.
  const first = loop?.a ?? 0;
  const count = loop ? loop.b - loop.a + 1 : piece.bars;
  const ready = width > 0 && height > 0;
  const fit = useMemo(() => (ready ? fitMusic(music, { width, height }, { first, count }, inView) : null), [ready, piece, view, level, music.sounds, width, height, first, count, inView, letters]);

  const rows = fit ? Math.ceil(count / fit.perRow) : 0;
  const places = fit?.rows ?? 1;
  const row = fit ? Math.floor(Math.max(0, bar - first) / fit.perRow) : 0;
  // In a loop the rows of the next round follow the last row of this one.
  const round = useRef(0);
  const start = useRef(0);
  const kept = useRef<{ fit: unknown; slots: number[] } | null>(null);
  if (kept.current?.fit !== fit) { kept.current = null; round.current = 0; start.current = 0; }
  const wasPlaying = useRef(false);
  if (playing && !wasPlaying.current) start.current = round.current; // it goes on where the page was left
  if (playing && now) round.current = start.current + now.round;
  wasPlaying.current = playing;
  const current = rows > places ? round.current * rows + row : row;
  const beatsIn = fit && now && !now.counting ? ((bar - first) % fit.perRow) * piece.beats + now.count - 1 : 0;
  const settled = !fit || beatsIn >= (fit.perRow * piece.beats) / 4;
  const slots = fit ? arrange(kept.current?.slots ?? null, { rows, places, current, playing, settled }) : [];
  if (fit) kept.current = { fit, slots };

  if (!fit) return <div className="page bp-page" ref={ref} />;
  const counting = !!now?.counting;
  const here = quiet && !playing ? undefined : bar;
  const at = Math.max(0, slots.indexOf(current));
  const used = fit.head + slots.length * fit.row + fit.gap * (slots.length - 1);
  const top = (height - used) / 2;
  // The numbers stand where the music is not due yet: below the row that comes first, or above it on the last row.
  const below = { from: top + fit.head + (at + 1) * (fit.row + fit.gap) - fit.gap, to: height };
  const above = { from: top + fit.head, to: top + fit.head + at * (fit.row + fit.gap) };
  const free = below.to - below.from >= 150 ? below : above;
  const size = Math.min(230, (free.to - free.from) * 0.8, (width * 1.15) / piece.beats);

  return (
    <div className={`page bp-page ${fit.kind}${counting && numbers ? ' counting' : ''}${hand ? ` only-${hand}` : ''}`} ref={ref}>
      <div style={{ height: top }} />
      {fit.head > 0 && <div style={{ height: fit.head }}><BeatLine music={music} size={fit.beat} width={width} /></div>}
      <div className="bp-slots" style={{ gap: fit.gap }}>
        {slots.map((n, s) => {
          // A place with nothing left to show keeps its old row for the moment in which it fades.
          const gone = !loop && n >= rows;
          const shown = gone ? n - places : mod(n, rows);
          const from = first + shown * fit.perRow;
          const to = Math.min(first + count, from + fit.perRow) - 1;
          const cut = s > 0 && n !== slots[s - 1] + 1 && !gone;
          return (
            <div className={`bp-slot${s === at ? ' current' : ''}${gone ? ' gone' : ''}`} key={s} style={{ height: fit.row }}>
              {cut && <i className="bp-edge" style={{ top: -fit.gap / 2 - 1 }} />}
              {shown >= 0 && shown < rows && (
                <div className="bp-row" key={shown}>
                  <Row music={music} fit={fit} width={width} from={from} to={to} here={here} onBar={music.tapBar} />
                </div>
              )}
            </div>
          );
        })}
      </div>
      {counting && numbers && (
        <div className="bp-count" style={{ top: free.from, height: free.to - free.from, '--count': `${size}px` } as CSSProperties}><CountIn music={music} /></div>
      )}
    </div>
  );
}
