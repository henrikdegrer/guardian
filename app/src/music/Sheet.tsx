// The music on the screen, as large as it fits. Two ways to show it:
//   <Page>  rows of music. While it plays, a row that is done makes room for the row after next, so the eyes never
//           wait for a page to turn: the next row is always there already.
//   <Line>  one long line that moves past a fixed mark.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { StaffRow, StaffStrip, fitStaves, type Strip } from './Staves';
import { ChartRow, ChartStrip, TabRow, TabStrip, barNeeds, chartHeight, stripX, tabHeight } from './Tab';
import type { GuitarPiece, PianoPiece } from './piece';
import type { Music } from './useMusic';

/** The size of an element, kept up to date. */
export function useSize<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setSize((s) => (s.width === el.clientWidth && s.height === el.clientHeight ? s : { width: el.clientWidth, height: el.clientHeight }));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, size] as const;
}

interface Fit { perRow: number; rows: number; size: number; row: number; /** Height for a chord shape in every box of the chart. */ shape?: number }

/** Finds the largest music that still shows at least `minBars` bars at once. */
function fitPage(music: Music, width: number, height: number, { minBars, words, space, largest, first, count, shapes }: { minBars: number; words: boolean; space: number; largest: number; first: number; count: number; shapes: boolean }): Fit {
  const { piece, view, level, sounds } = music;
  const shown = Math.min(minBars, count);
  const inside = <T,>(list: T[]) => list.slice(first, first + count);
  const choices: Fit[] = [];
  // Songs move in phrases of four bars, so a row holds four, two or one, never three.
  for (const perRow of [4, 2, 1]) {
    for (const rows of [1, 2, 3, 4, 5, 6]) {
      if (perRow * rows < shown || perRow * (rows - 1) >= count) continue;
      const tall = (height - space * (rows - 1)) / rows;
      if (tall < 90) continue;
      if (view === 'chords') {
        const longest = Math.max(...inside(piece.harmony).map((bar) => bar.join('  ').length));
        const size = Math.min(tall / chartHeight(1), (width / perRow) * (piece.instrument === 'guitar' ? 0.098 : 0.12), (width / perRow - 24) / Math.max(3.6, longest * 1.05), largest);
        // Room that is left over goes to a picture of the chord in every box.
        const over = tall - chartHeight(size, piece.instrument === 'guitar');
        const shape = shapes && piece.instrument === 'guitar' && over >= 92 ? Math.min(over, (width / perRow) * 0.62, 230) : 0;
        choices.push({ perRow, rows, size, shape, row: chartHeight(size, piece.instrument === 'guitar') + shape });
      } else if (piece.instrument === 'guitar') {
        const { bars, pick } = (piece as GuitarPiece).tab(level);
        const fits = (gap: number) => inside(bars).every((bar) => barNeeds(bar, gap, words) <= (width - gap - (piece.lead && first === 0 ? barNeeds(pick, gap, words) : 0)) / perRow);
        let size = Math.min(largest, tall / tabHeight(1, words));
        while (size > 14 && !fits(size)) size *= 0.96;
        choices.push({ perRow, rows, size, row: tabHeight(size, words) });
      } else {
        const list: [number, number][] = [];
        for (let b = first; b < first + count; b += perRow) list.push([b, Math.min(first + count, b + perRow) - 1]);
        const size = fitStaves(piece as PianoPiece, level, sounds, list, width, tall, { words, most: largest / 12 });
        choices.push({ perRow, rows, size: size * 12, row: tall });
      }
    }
  }
  // The largest music wins; of two that are about as large, the one that shows more bars.
  const withShapes = shapes ? choices.filter((c) => c.shape && c.perRow > 1) : [];
  return (withShapes.length ? withShapes : choices).sort((a, b) => (Math.abs(a.size - b.size) < 1.2 ? b.perRow * b.rows - a.perRow * a.rows : b.size - a.size))[0] ?? { perRow: 4, rows: 2, size: 20, row: 200 };
}

export interface PageProps {
  music: Music;
  /** How many bars must be in view at once. Fewer bars, larger music. */
  minBars?: number;
  words?: boolean;
  /** Space between two rows. */
  space?: number;
  /** The most the music may grow: the distance between two strings, or between two staff lines times three. */
  largest?: number;
  /** Buttons to turn the page, at the lower right when nothing plays and there is room below the music. */
  turner?: boolean;
  /** Shows only the bars of the loop, as large as they fit. */
  focus?: boolean;
  /** Guitar chords: a picture of the chord in every box when there is room. */
  shapes?: boolean;
  className?: string;
}

export function Page({ music, minBars = 8, words = true, space = 18, largest = 46, turner = true, focus = false, shapes = false, className = '' }: PageProps) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const { piece, view, level, sounds } = music;
  const ready = width > 0 && height > 0;
  const first = focus && music.loop ? music.loop.a : 0;
  const count = focus && music.loop ? music.loop.b - music.loop.a + 1 : piece.bars;
  const fit = useMemo(() => (ready ? fitPage(music, width, height, { minBars, words, space, largest, first, count, shapes }) : null), [ready, piece, view, level, sounds, width, height, minBars, words, space, largest, first, count, shapes]);
  const rows = fit ? Math.ceil(count / fit.perRow) : 0;
  const current = fit ? Math.floor(Math.max(0, music.bar - first) / fit.perRow) : 0;
  const [page, setPage] = useState(0);
  const perPage = fit?.rows ?? 1;
  useEffect(() => { if (!music.playing) setPage(Math.floor(current / perPage)); }, [current, perPage, music.playing]);

  if (!fit) return <div className={`page ${className}`} ref={ref} />;
  // Each place on the screen shows the next row that belongs there.
  const slots = Array.from({ length: perPage }, (_, s): { row: number; state: string } | null => {
    if (!music.playing) return page * perPage + s < rows ? { row: page * perPage + s, state: '' } : null;
    if (!music.loop || focus) {
      // Counted on through all rounds, so that the first row comes back where the eyes expect it.
      const turn = music.round * rows + current;
      const next = turn + ((((s - turn) % perPage) + perPage) % perPage);
      if (next < music.rounds * rows) return { row: next % rows, state: next === turn ? ' current' : ' coming' };
      // When nothing comes any more, the row that is done stays, pale.
      return next >= perPage ? { row: (next - perPage) % rows, state: ' done' } : null;
    }
    // A place whose row is done already shows the row after next, or the start of the loop when that comes next.
    let row = current + ((((s - current) % perPage) + perPage) % perPage);
    if (row > Math.floor((music.loop.b - first) / fit.perRow)) {
      const back = page * perPage + s;
      if (back <= current) row = back;
    }
    return row < rows ? { row, state: row === current ? ' current' : ' coming' } : null;
  });
  const pages = Math.ceil(rows / perPage);
  // The buttons to turn the page never lie on the music: they need free room below it. The line of bars turns pages too.
  const free = (height - perPage * fit.row - space * (perPage - 1)) / 2;
  return (
    <div className={`page ${view} ${className}`} ref={ref}>
      <div className="rows" style={{ gap: space }}>
        {slots.map((slot, s) => {
          if (!slot) return <div className="row-slot" key={s} style={{ height: fit.row }} />;
          const { row, state } = slot;
          const from = first + row * fit.perRow;
          const to = Math.min(first + count, from + fit.perRow) - 1;
          const common = { from, to, perRow: fit.perRow, lit: music.now?.lit, here: music.bar, loop: music.loop, onBar: music.tapBar };
          return (
            <div className={`row-slot${state}`} key={`${s}-${row}`} style={{ minHeight: fit.row }}>
              {view === 'chords' ? (
                piece.instrument === 'guitar' ? <ChartRow piece={piece} level={level} width={width} gap={fit.size} shape={fit.shape} {...common} /> : <PianoChartRow piece={piece} width={width} gap={fit.size} {...common} />
              ) : piece.instrument === 'guitar' ? (
                <TabRow piece={piece} level={level} width={width} gap={fit.size} words={words} {...common} />
              ) : (
                <StaffRow piece={piece} level={level} sounds={sounds} from={from} to={to} width={width} scale={fit.size / 12} words={words} lit={common.lit} here={common.here} loop={common.loop} onBar={common.onBar} />
              )}
            </div>
          );
        })}
      </div>
      {turner && free >= 60 && !music.playing && pages > 1 && (
        <div className="turner">
          <button type="button" aria-label="Page back" disabled={page === 0} onClick={() => setPage(page - 1)}>‹</button>
          <span>{page + 1} / {pages}</span>
          <button type="button" aria-label="Next page" disabled={page === pages - 1} onClick={() => setPage(page + 1)}>›</button>
        </div>
      )}
    </div>
  );
}

/** A row of the piano's chord chart: only the names, since the keyboard below shows the notes. */
function PianoChartRow({ piece, from, to, perRow, width, gap, here, loop, onBar }: { piece: PianoPiece; from: number; to: number; perRow: number; width: number; gap: number; here?: number; loop?: { a: number; b: number } | null; onBar?: (bar: number) => void }) {
  const each = width / perRow;
  const height = chartHeight(gap, false);
  return (
    <svg className="chart" width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      {Array.from({ length: to - from + 1 }, (_, i) => from + i).map((bar) => {
        const chords = piece.harmony[bar];
        const inner = each - gap * 0.5;
        return (
          <g key={bar} transform={`translate(${(bar - from) * each + gap * 0.25} 0)`} className={`bar${here === bar ? ' here' : ''}${loop && bar >= loop.a && bar <= loop.b ? ' looped' : ''}`} onClick={() => onBar?.(bar)}>
            <rect className="paper box" x="0" y={gap * 0.12} width={inner} height={height - gap * 0.4} rx={gap * 0.42} />
            <text className="barnum" x={gap * 0.35} y={gap * 0.7} fontSize={Math.max(11, gap * 0.4)}>{bar + 1}</text>
            {chords.map((name, k) => <text key={k} className="chordbig" x={(inner * (k + 0.5)) / chords.length} y={gap * 2.25} fontSize={gap * (chords.length > 1 ? 1.3 : 1.75)}>{name}</text>)}
          </g>
        );
      })}
    </svg>
  );
}

export interface LineProps {
  music: Music;
  words?: boolean;
  /** Where the mark stands, as a share of the width. */
  mark?: number;
  /** The most the music may grow; see Page. */
  largest?: number;
  /** How many bars can be seen before they reach the mark, at least. */
  ahead?: number;
  className?: string;
}

/** One line of music that moves to the left past a fixed mark. */
export function Line({ music, words = true, mark = 0.24, largest = 56, ahead = 2, className = '' }: LineProps) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const strip = useRef<HTMLDivElement | null>(null);
  const [drawn, setDrawn] = useState<Strip | null>(null);
  const { piece, view, level, sounds } = music;
  const guitar = piece.instrument === 'guitar';
  const eighths = piece.unit === 8;

  /** The widest a beat may be so that `ahead` bars are in view. */
  const widest = (width * (1 - mark)) / (ahead * piece.beats);
  const gap = height ? Math.min(largest, height / (view === 'chords' ? chartHeight(1) : tabHeight(1, words))) : 0;
  const ppb = useMemo(() => {
    if (!height || !guitar) return 100;
    if (view === 'chords') return Math.min(widest, Math.max(gap * (eighths ? 1.35 : 2.3), 60));
    // Wide enough that no two words touch.
    let need = gap * (eighths ? 1.5 : 2.4);
    for (const bar of (piece as GuitarPiece).tab(level).bars) {
      const shown = bar.filter((n) => n.shown);
      shown.forEach((n, i) => {
        const next = shown[i + 1];
        const room = (next?.at ?? piece.beats) - n.at;
        if (words) need = Math.max(need, ((n.text.length + (next?.text.length ?? 0)) * 0.5 * gap * 0.37 + gap * 0.3) / room);
      });
    }
    return Math.min(need, widest);
  }, [height, gap, guitar, view, piece, level, words, eighths, widest]);

  /** Pixels from the start of the strip to a moment in the music. */
  const xOf = useMemo(() => {
    if (guitar || view === 'chords') return stripX(piece, ppb, gap);
    return (beat: number) => (drawn ? drawn.zero + beat * drawn.ppb : 0);
  }, [guitar, view, piece, ppb, gap, drawn]);

  // The strip follows the clock of the sound, not a clock of its own.
  const { playing } = music;
  const position = useRef(music.position);
  position.current = music.position;
  useLayoutEffect(() => {
    const el = strip.current;
    if (!el || !width) return;
    const place = () => { el.style.transform = `translate3d(${(width * mark - xOf(position.current())).toFixed(2)}px,0,0)`; };
    if (!playing) { place(); return; }
    el.style.transition = 'none';
    let frame = 0;
    const step = () => { place(); frame = requestAnimationFrame(step); };
    step();
    return () => { cancelAnimationFrame(frame); el.style.transition = 'transform .35s ease-out'; };
  }, [playing, width, mark, xOf, music.bar, music.loop]);

  // When nothing plays, the line can be pushed with a finger; it stops at the start of a bar.
  const push = useRef<{ x: number; at: number; moved: boolean } | null>(null);
  const beatAtMark = (x: number) => (width * mark - x - xOf(0)) / (xOf(1) - xOf(0));
  const hold = (e: React.PointerEvent) => { if (!playing) push.current = { x: e.clientX, at: width * mark - xOf(position.current()), moved: false }; };
  const drag = (e: React.PointerEvent) => {
    const p = push.current;
    if (!p || !strip.current || (!p.moved && Math.abs(e.clientX - p.x) < 10)) return;
    p.moved = true;
    strip.current.style.transition = 'none';
    const x = Math.min(width * mark - xOf(0), Math.max(width * mark - xOf(piece.bars * piece.beats), p.at + e.clientX - p.x));
    strip.current.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
  };
  const release = (e: React.PointerEvent) => {
    const p = push.current;
    push.current = null;
    if (!p?.moved || !strip.current) return;
    strip.current.style.transition = 'transform .35s ease-out';
    const bar = Math.max(0, Math.min(piece.bars - 1, Math.round(beatAtMark(p.at + e.clientX - p.x) / piece.beats)));
    if (bar === music.bar) strip.current.style.transform = `translate3d(${(width * mark - xOf(position.current())).toFixed(2)}px,0,0)`;
    else music.tapBar(bar);
    // The tap that ends the push is not a tap on a bar.
    window.addEventListener('click', (click) => click.stopPropagation(), { capture: true, once: true });
    window.setTimeout(() => window.dispatchEvent(new Event('click')), 0);
  };

  const common = { lit: music.now?.lit, here: music.playing ? undefined : music.bar, loop: music.loop, onBar: music.tapBar };
  const stripHeight = view === 'chords' ? chartHeight(gap, guitar) : guitar ? tabHeight(gap, words) : (drawn?.height ?? 0);
  return (
    <div className={`line ${view} ${className}`} ref={ref} onPointerDown={hold} onPointerMove={drag} onPointerUp={release} onPointerCancel={release}>
      {width > 0 && gap > 0 && (
        <>
          <div className="moving" ref={strip} style={{ height: stripHeight }}>
            {view === 'chords' ? (guitar ? <ChartStrip piece={piece as GuitarPiece} level={level} ppb={ppb} gap={gap} {...common} /> : <PianoChartStrip piece={piece as PianoPiece} ppb={ppb} gap={gap} {...common} />)
              : guitar ? <TabStrip piece={piece as GuitarPiece} level={level} ppb={ppb} gap={gap} words={words} {...common} />
              : <StaffStrip piece={piece as PianoPiece} level={level} sounds={sounds} height={height} most={largest / 14} widest={widest} before={width * mark} words={words} {...common} onDrawn={setDrawn} />}
          </div>
          <div className="mark" style={{ left: width * mark, height: stripHeight }} aria-hidden="true" />
          {!guitar && view === 'notes' && drawn && <Front of={drawn} />}
        </>
      )}
    </div>
  );
}

/** Clef, key and time at the left edge, in front of the moving notes. */
function Front({ of: strip }: { of: Strip }) {
  const host = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => { host.current!.replaceChildren(strip.front.svg); }, [strip]);
  return <div className="front" ref={host} style={{ width: strip.front.width, height: strip.height }} />;
}

function PianoChartStrip({ piece, ppb, gap, here, loop, onBar }: { piece: PianoPiece; ppb: number; gap: number; here?: number; loop?: { a: number; b: number } | null; onBar?: (bar: number) => void }) {
  const each = ppb * piece.beats;
  const height = chartHeight(gap, false);
  return (
    <svg className="chart strip" width={each * piece.bars + 4} height={height}>
      {piece.harmony.map((chords, bar) => (
        <g key={bar} transform={`translate(${bar * each} 0)`} className={`bar${here === bar ? ' here' : ''}${loop && bar >= loop.a && bar <= loop.b ? ' looped' : ''}`} onClick={() => onBar?.(bar)}>
          <rect className="paper box" x={2} y={gap * 0.12} width={each - 4} height={height - gap * 0.4} rx={gap * 0.42} />
          <text className="barnum" x={gap * 0.35} y={gap * 0.7} fontSize={Math.max(11, gap * 0.4)}>{bar + 1}</text>
          {chords.map((name, k) => <text key={k} className="chordbig left" x={gap * 0.4 + (each * k) / chords.length} y={gap * 2.25} fontSize={gap * 1.75}>{name}</text>)}
        </g>
      ))}
    </svg>
  );
}
