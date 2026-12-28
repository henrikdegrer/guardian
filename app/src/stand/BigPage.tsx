// The page of music. It stands still: when the whole piece fits, nothing on it ever moves but the mark. In longer pieces a
// row that has been played gives its place to the row after next, and only when the player has settled in the next one.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { CountIn } from '../music/Bits';
import { useSize } from '../music/Sheet';
import type { Music } from '../music/useMusic';
import { differ, fitMusic, fitShapes, fitSmaller, fitWhole, type Fit } from './fit';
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
  /** The whole piece on one page when it can still be read well, instead of the size for playing. */
  whole?: boolean;
  /** Guitar: the shape of every chord below its name, also in a long song. Fewer bars have room then. */
  shapes?: boolean;
  /** Piano: the small keys of a short chart have their finger numbers. */
  fingers?: boolean;
  /** The keys or the neck stand below the page, so it is lower than usual. */
  low?: boolean;
  /** Pages like those of a book: the one with the marked bar, from its first row on. For reading, while nothing plays. */
  leaf?: boolean;
  /** Whether a tap on a bar chooses it. */
  taps?: boolean;
  /** Tells how the music was laid out, and whether the other size would look different. */
  onFit?: (fit: Fit, other: boolean) => void;
  /** So many steps smaller than the largest music, to see more bars at once. */
  smaller?: number;
  /** Tells which step it is, which can be fewer than was asked for, and whether it is the smallest one. */
  onSize?: (size: Size) => void;
}
export interface Size { step: number; last: boolean }

/** So much height the numbers of the count-in need below a single row. */
const COUNT = 130;

const LETTERS = ['700 40px "Literata"', '400 18px Inter', '700 18px Inter', '400 18px "Piano Words"'];
/** Names and words are measured, so their letters have to be there first. */
export function useLetters(): boolean {
  const [letters, setLetters] = useState(() => LETTERS.every((font) => document.fonts.check(font)));
  useEffect(() => { if (!letters) void Promise.all(LETTERS.map((font) => document.fonts.load(font))).then(() => setLetters(true)); }, [letters]);
  return letters;
}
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

export function BigPage({ music, inView = 16, quiet = false, numbers = false, hand, whole = false, shapes = false, fingers = true, low = false, leaf = false, taps = true, onFit, smaller = 0, onSize }: BigPageProps) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const letters = useLetters();
  const { piece, view, level, loop, now, playing, bar } = music;
  // While bars are repeated, the page shows only them, as large as they fit.
  const first = loop?.a ?? 0;
  const count = loop ? loop.b - loop.a + 1 : piece.bars;
  const ready = width > 0 && height > 0;
  const box = { width, height };
  const range = { first, count };
  const layIn = (place: typeof box, all: boolean) => {
    if (all) return fitWhole(music, place, range);
    const plain = fitMusic(music, place, range, inView, low);
    // A short song shows the shapes anyway.
    return (shapes && !plain.picture && fitShapes(music, place, range)?.fit) || plain;
  };
  const sizedIn = (place: typeof box) => (layIn(place, false).asked && fitShapes(music, place, range, smaller)) || fitSmaller(music, place, range, inView, smaller, low);
  // The numbers of the count-in may not cover a single row, so it leaves them their place.
  const covered = ({ rows, head, row }: Fit) => numbers && rows === 1 && head + row > height - COUNT;
  const lower = { width, height: height - COUNT };
  const lay = (all: boolean) => { const laid = layIn(box, all); return covered(laid) ? layIn(lower, all) : laid; };
  const { fit, step, last } = useMemo(() => {
    if (!ready) return { fit: null, step: 0, last: true };
    if (whole || !onSize) return { fit: lay(whole), step: 0, last: true };
    const sized = sizedIn(box);
    return covered(sized.fit) ? sizedIn(lower) : sized;
  }, [ready, piece, view, level, music.sounds, width, height, first, count, inView, whole, shapes, low, letters, smaller]);
  useLayoutEffect(() => { if (fit) onSize?.({ step, last }); }, [fit]);
  useLayoutEffect(() => {
    if (!fit || !onFit) return;
    onFit(fit, !whole);
    if (!whole) return;
    // To find out takes a moment with staves, so the page comes first.
    const timer = window.setTimeout(() => onFit(fit, differ(lay(false), fit)), 60);
    return () => window.clearTimeout(timer);
  }, [fit]);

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
  if (leaf) round.current = start.current = 0;
  const slots = !fit ? [] : leaf && rows > places
    ? Array.from({ length: places }, (_, s) => row - (row % places) + s)
    : arrange(kept.current?.slots ?? null, { rows, places, current, playing, settled });
  if (fit) kept.current = { fit, slots };

  if (!fit) return <div className="page bp-page" ref={ref} />;
  const counting = !!now?.counting;
  const here = quiet && !playing ? undefined : bar;
  const at = Math.max(0, slots.indexOf(leaf ? row : current));
  // In the last bar of a row a line at the edge shows where the next one stands.
  const next = rows > places ? current + 1 : loop ? mod(row + 1, rows) : row + 1;
  const due = playing && !counting && rows > 1 && bar === first + Math.min(count, (row + 1) * fit.perRow) - 1 ? slots.indexOf(next) : -1;
  const used = fit.head + slots.length * fit.row + fit.gap * (slots.length - 1);
  const single = numbers && slots.length === 1;
  const top = single ? Math.max(0, Math.min((height - used) / 2, height - used - COUNT)) : (height - used) / 2;
  // The numbers of the count-in take the place of one row only, the one that is due last. A single row has free space below it.
  const spot = counting && numbers && slots.length > 1 ? mod(at - 1, slots.length) : -1;
  const under = top + fit.head + (spot < 0 ? fit.row : spot * (fit.row + fit.gap));
  const room = spot < 0 ? Math.max(height - under, COUNT) : fit.row;
  const size = Math.min(218, room * 0.86, width / piece.beats);

  return (
    <div className={`page bp-page ${fit.kind}${hand ? ` only-${hand}` : ''}`} ref={ref}>
      <div style={{ height: top }} />
      {fit.head > 0 && <div style={{ height: fit.head }}><BeatLine music={music} size={fit.beat} width={width} /></div>}
      <div className="bp-slots" style={{ gap: fit.gap }}>
        {slots.map((n, s) => {
          // A place with nothing new to show keeps its old row, but pale. In a book it stays empty.
          const gone = (!loop || leaf) && n >= rows;
          const shown = gone ? (leaf ? -1 : n - places) : mod(n, rows);
          const from = first + shown * fit.perRow;
          const to = Math.min(first + count, from + fit.perRow) - 1;
          const cut = s > 0 && n !== slots[s - 1] + 1 && !gone;
          return (
            <div className={`bp-slot${gone ? ' gone' : ''}${s === due ? ' due' : ''}${s === spot ? ' lent' : ''}`} key={s} style={{ height: fit.row }}>
              {cut && <i className="bp-edge" style={{ top: -fit.gap / 2 - 1 }} />}
              {shown >= 0 && shown < rows && (
                <div className="bp-row" key={shown}>
                  <Row music={music} fit={fit} fingers={fingers} width={width} from={from} to={to} here={here} onBar={taps ? music.tapBar : undefined} />
                </div>
              )}
            </div>
          );
        })}
      </div>
      {counting && numbers && (
        <div className="bp-count" style={{ top: Math.min(under, height - room), height: room, '--count': `${size}px` } as CSSProperties}><CountIn music={music} /></div>
      )}
    </div>
  );
}
