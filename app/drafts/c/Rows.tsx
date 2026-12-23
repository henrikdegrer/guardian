// The music of this draft: two rows of two bars that stand still. A row that is done makes room for the row after next,
// so the next bars are always in view. Rows that are low, like the right hand alone, leave room for a third or fourth.
// The rows of tab come from the kit, chords and staves from the files beside this one. Here it is decided how large they
// are and which bars are in view.
import { useMemo } from 'react';
import { TabRow, barNeeds, tabHeight } from '../kit/Tab';
import type { AnyPiece, GuitarPiece } from '../kit/piece';
import type { Music } from '../kit/useMusic';
import { Boxes } from './Boxes';
import { Staff, fitNotes, type NotesFit } from './Notes';

const PER_ROW = 2;
const SPACE = 16;

/** The bars in view: all of them, or the ones that repeat, but never fewer than four when the piece has four. */
function windowOf(piece: AnyPiece, loop: Music['loop']): { first: number; count: number } {
  if (!loop) return { first: 0, count: piece.bars };
  const count = Math.min(piece.bars, Math.max(4, loop.b - loop.a + 1));
  return { first: Math.min(loop.a, piece.bars - count), count };
}

/** The largest tab in which the words and numbers of every bar still have room. */
function fitTab(piece: GuitarPiece, level: number, width: number, tall: number): number {
  const { bars, pick } = piece.tab(level);
  const fits = (gap: number) => bars.every((bar, b) => {
    const room = width - gap * 0.95;
    const lead = b < PER_ROW && piece.lead ? Math.max(barNeeds(pick, gap, true), (room * piece.lead) / (PER_ROW * piece.beats + piece.lead)) : 0;
    return barNeeds(bar, gap, true) <= (room - lead) / PER_ROW;
  });
  let gap = Math.min(64, tall / tabHeight(1));
  while (gap > 14 && !fits(gap)) gap *= 0.98;
  return gap;
}

/** All rows of a piece, from the first bar to the last. */
const rowsOf = (bars: number) => Array.from({ length: Math.ceil(bars / PER_ROW) }, (_, r): [number, number] => [r * PER_ROW, Math.min(bars, (r + 1) * PER_ROW) - 1]);

export function Rows({ music, width, height }: { music: Music; width: number; height: number }) {
  const { piece, view, level, sounds, loop, bar, playing } = music;
  const least = height > width * 1.15 ? 4 : 2;
  const slot = (n: number) => Math.floor((height - SPACE * (n - 1)) / n);
  const fit = useMemo((): NotesFit => {
    const most = slot(least);
    if (view === 'chords') return { size: 0, word: 0, height: most };
    if (piece.instrument === 'piano') return fitNotes(piece, level, sounds, rowsOf(piece.bars), width, most);
    const gap = fitTab(piece, level, width, most);
    return { size: gap, word: 0, height: tabHeight(gap) };
  }, [piece, view, level, sounds, width, height, least]);
  const { size } = fit;
  // Low rows fill the page: then all bars stay in view, and the ones that repeat are only marked.
  const perPage = Math.max(least, Math.min(2 * least, Math.ceil(piece.bars / PER_ROW), Math.floor((height + SPACE) / (fit.height + SPACE))));
  const tall = slot(perPage);
  const { first, count } = perPage > least ? { first: 0, count: piece.bars } : windowOf(piece, loop);

  const rows = Math.ceil(count / PER_ROW);
  const current = Math.max(0, Math.floor((bar - first) / PER_ROW));
  const page = Math.floor(current / perPage);
  const slots = Array.from({ length: perPage }, (_, s) => {
    if (!playing) return page * perPage + s;
    // A place whose row is done already shows the row after next, or the start of the loop when that comes next.
    const row = current + ((((s - current) % perPage) + perPage) % perPage);
    const back = page * perPage + s;
    return loop && row > Math.floor((loop.b - first) / PER_ROW) && back <= current ? back : row;
  });

  return (
    <div className={`page ${view} rows-c`} style={{ gap: SPACE }}>
      {slots.map((row, s) => {
        if (row >= rows) return <div key={s} style={{ height: tall }} />;
        const from = first + row * PER_ROW;
        const to = Math.min(first + count, from + PER_ROW) - 1;
        const common = { from, to, width, here: bar, loop, lit: music.now?.lit, onBar: music.tapBar };
        return (
          <div className="row-slot" key={`${s}-${row}`} style={{ height: tall }}>
            {view === 'chords' ? <Boxes piece={piece} level={level} sounds={sounds} height={tall} perRow={PER_ROW} count={music.now && !music.now.counting ? music.now.count : 0} {...common} />
              : piece.instrument === 'guitar' ? <TabRow piece={piece} level={level} perRow={PER_ROW} gap={size} {...common} />
              : <Staff piece={piece} level={level} sounds={sounds} scale={size} word={fit.word} {...common} />}
          </div>
        );
      })}
    </div>
  );
}
