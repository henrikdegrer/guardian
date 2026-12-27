// How large the music can be: how many bars stand in a row, how many rows are in view, and the size that comes out.
import { fitStaves, pressed } from '../music/Staves';
import { barNeeds, tabHeight } from '../music/Tab';
import type { AnyPiece, GuitarPiece, PianoPiece } from '../music/piece';
import type { Music } from '../music/useMusic';

export interface Fit {
  kind: 'tab' | 'staves' | 'chords';
  perRow: number;
  /** Rows in view at once. */
  rows: number;
  /** Tab: the distance between two strings. Staves: how much the drawing is enlarged. Chords: the size of a name. */
  size: number;
  /** The height of a row and the space between two rows. */
  row: number;
  gap: number;
  /** Tab: the size of the words and of the chord names. They grow with the strings, but never get too small to read. */
  word: number;
  name: number;
  /** Chords: the size of the names when two share a bar, and the picture of the chord, if there is room for one. */
  pair: number;
  picture: number;
  /** The same picture where two chords share a bar. */
  small: number;
  /** The picture stands beside the name instead of below it. */
  beside: boolean;
  /** Chords in low rows: the names stand at the lower edge, so that the number of the bar has room above them. */
  tight: boolean;
  /** Chords: how the bar is played stands once above the bars. The size of its signs, and the height of that line. */
  beat: number;
  head: number;
}

export interface Box { width: number; height: number }
export interface Range { first: number; count: number }

/** The smallest music that the player may choose, about as in a printed songbook. Tab: between two strings, staves: the height
 * of one, chords: the size of a name. */
const LEAST = { tab: 16, staves: 26, chords: 46 };

const plain = { word: 0, name: 0, pair: 0, picture: 0, small: 0, beside: false, tight: false, beat: 0, head: 0 };
const between = (least: number, value: number, most: number) => Math.max(least, Math.min(most, value));

/** Rows that need less than the page has move apart a little, so that the page is filled evenly. */
function spread(fit: Fit, height: number): Fit {
  const spare = height - fit.head - fit.rows * fit.row - fit.gap * (fit.rows - 1);
  return spare > 0 && fit.rows > 1 ? { ...fit, gap: fit.gap + Math.min(80, spare / (fit.rows + 1)) } : fit;
}

/** Bars in a row, rows in view, and how much larger this page has to be to win against the one before it. The first page is
 * the calmest one: a piece that is seen as a whole never has to move. */
type Way = [perRow: number, rows: number, gain: number];
function waysFor(count: number, inView: number, { width, height }: Box): Way[] {
  const upright = height > width;
  if (inView <= 2) return [[4, 1, 1], [2, 1, 1.25]];
  if (inView <= 4) return [[4, 1, 1], [2, 2, 1.1]];
  if (count <= 2) return [[2, 1, 1]];
  if (count <= 4) return [[2, 2, 1], [4, 1, 1.12]];
  if (upright) return count > 8 ? [[4, 4, 1], [2, 4, 1.12]] : [[4, 2, 1], [2, 4, 1.04]];
  return count > 8 ? [[4, 3, 1], [2, 3, 1.2]] : [[4, 2, 1], [2, 4, 1.04], [2, 3, 1.15]];
}

// ---------- tab ----------

/** How high a row is, as a multiple of the distance between two strings. A piece without words needs no line for them. */
const hasWords = (piece: GuitarPiece) => [piece.song.pick, ...piece.song.tab].some((bar) => bar.some((note) => note[2]));
const tallOf = (piece: GuitarPiece) => tabHeight(1, hasWords(piece));
/** How large the words are over strings that are so far apart. */
type Words = (apart: number) => number;
/** What can be read from the stand: words of 24 pixels and names of 32, with strings that are at least 20 apart. Strings that
 * are closer have no room for that, so there both shrink with them. */
export const APART = 20;
const large: Words = (apart) => Math.max(apart * 0.64, Math.min(24, apart * 1.2));
/** For bars that are full of words: about as in a printed songbook, or as small as they have to be. */
const close: Words = (apart) => Math.max(apart * 0.64, Math.min(24, apart));
const tiny: Words = (apart) => apart * 0.64;
/** Even then there is some music. */
const TINY = 4;
const nameOf = (apart: number) => Math.max(apart * 0.84, Math.min(32, apart * 1.6));

/** The largest distance between two strings at which no two words of these bars touch, or 0 if it would be less than `least`. */
function tabByWords(piece: GuitarPiece, level: number, width: number, perRow: number, { first, count }: Range, words: Words, least: number): number {
  const { bars, pick } = piece.tab(level);
  const inside = bars.slice(first, first + count);
  const lead = piece.lead && first === 0 ? piece.lead : 0;
  const share = (perRow * piece.beats) / (perRow * piece.beats + lead);
  const fits = (gap: number) => {
    const row = perRow * Math.max(...inside.map((bar) => barNeeds(bar, gap, words(gap))));
    return Math.max(row + (lead ? barNeeds(pick, gap, words(gap)) : 0), row / share) + gap <= width;
  };
  let [low, high] = [least, 56];
  if (!fits(low)) return words === tiny ? low : 0;
  for (let i = 0; i < 9; i++) { const middle = (low + high) / 2; if (fits(middle)) low = middle; else high = middle; }
  return low;
}

const TAB_GAP = 6;
/** A page of tab with strings so far apart. */
const tabPage = (piece: GuitarPiece, perRow: number, rows: number, size: number, words: Words): Fit =>
  ({ ...plain, kind: 'tab', perRow, rows, size, row: size * tallOf(piece), gap: TAB_GAP, word: hasWords(piece) ? words(size) : 0, name: nameOf(size) });

function fitTab(piece: GuitarPiece, level: number, box: Box, range: Range, inView: number, words = large, least = APART): Fit {
  const { count } = range;
  const { width, height } = box;
  const tall = tallOf(piece);
  let best: Fit | null = null;
  for (const [perRow, wanted, gain] of waysFor(count, inView, box)) {
    const all = Math.ceil(count / perRow);
    const rows = Math.min(wanted, all);
    const size = Math.min(56, (height - TAB_GAP * (rows - 1)) / rows / tall, tabByWords(piece, level, width, perRow, range, words, least));
    // Fret numbers below 26 pixels are hard to read, so there every bit of size counts.
    if (!size || (best && size <= best.size * (best.size < 28 ? 1 : gain))) continue;
    // Where the words keep the music small, one more row may find room.
    const room = Math.floor((height + TAB_GAP) / (size * tall + TAB_GAP));
    best = tabPage(piece, perRow, between(rows, room, inView <= 4 ? rows : all), size, words);
  }
  // Very full bars from a sheet of one's own: then the words may be smaller.
  return best ? spread(best, height) : fitTab(piece, level, box, range, inView, tiny, TINY);
}

/** Pages of tab with a given number of bars in a row and of rows, as large as they fit. The words are as large as they can be
 * without making the music much smaller. There is no page when it would be too small to read. */
function tabPages(piece: GuitarPiece, level: number, { width, height }: Box, range: Range, kinds: Words[]) {
  const known = new Map<string, number>();
  const byWords = (perRow: number, i: number) => {
    const key = `${perRow} ${i}`;
    if (!known.has(key)) known.set(key, tabByWords(piece, level, width, perRow, range, kinds[i], kinds[i] === tiny ? TINY : LEAST.tab));
    return known.get(key)!;
  };
  return (perRow: number, rows: number): Fit | null => {
    const most = Math.min(56, (height - TAB_GAP * (rows - 1)) / rows / tallOf(piece));
    let best: Fit | null = null;
    kinds.forEach((words, i) => {
      const size = Math.min(most, byWords(perRow, i));
      if (size > (best?.size ?? 0) * 1.08) best = tabPage(piece, perRow, rows, size, words);
    });
    return best;
  };
}

// ---------- staves ----------

/** The height of a staff before it is enlarged, the most it may grow to, and the size at which nothing larger is looked for. */
const STAFF = 31;
const MOST = 92;
const ENOUGH = 52;
/** Staves are not drawn smaller than this, as a multiple of their size in the library. */
const SMALLEST = 0.9;
/** For a song that is longer than the page that size is a share of the height. With one size for all, a higher screen would be
 * content sooner than a lower one and show the smaller notes. */
const SHARE = 15.7;

function fitNotes(music: Music, box: Box, range: Range, inView: number): Fit {
  const gap = 10;
  const { first, count } = range;
  const { width, height } = box;
  let best: Fit | null = null;
  // Eight bars in two rows come before six in three: the notes get the height, and a row still holds a whole line of the song.
  const long = count > 8 && inView > 8 && height < width;
  // Beside the pages of a sheet eight bars are enough. A third row would have too little height for two staves with names and words.
  const short = count > 8 && inView > 4 && !long && height < width;
  const ways: Way[] = long ? [[4, 3, 1], [4, 2, 1.15], [2, 3, 1.2]] : short ? [[4, 2, 1], [2, 2, 1.2]] : waysFor(count, inView, box);
  const enough = long ? height / SHARE : ENOUGH;
  // The page before "Play" shows four bars. When they press each other in one row, two rows are easier to read, and need not be larger.
  let tight = false;
  for (const [perRow, wanted, gain] of ways) {
    // Six bars are only for a song whose notes would be small otherwise.
    if (long && perRow === 2 && best && best.size * STAFF >= ENOUGH) break;
    const rows = Math.min(wanted, Math.ceil(count / perRow));
    const tall = (height - gap * (rows - 1)) / rows;
    const list: [number, number][] = [];
    for (let b = first; b < first + count; b += perRow) list.push([b, Math.min(first + count, b + perRow) - 1]);
    const size = fitStaves(music.piece as PianoPiece, music.level, music.sounds, list, width, tall, { most: MOST / STAFF, least: SMALLEST });
    if (best && size <= best.size * (tight ? 0.9 : gain)) continue;
    best = { ...plain, kind: 'staves', perRow, rows, size, row: tall, gap };
    tight = inView > 2 && inView <= 4 && count > 2 && pressed(music.piece as PianoPiece, music.level, music.sounds, list[0], width, size);
    if (size * STAFF >= enough && !tight) break;
  }
  return best!;
}

// ---------- chords ----------

/** A chord name in two parts: the letter with its "m" in full size, and what is added to it small and raised, as in A7. */
export function partsOfName(name: string): { main: string; more: string } {
  const [, root = name, minor = '', more = ''] = /^([A-G][#b]?)(m(?!aj))?(.*)$/.exec(name) ?? [];
  return { main: root + minor, more };
}
const MORE = 0.6;

let pen: CanvasRenderingContext2D | null = null;
/** The size the pen measures at. A canvas chooses the cut of the display face by the size of its letters, and at 12 pixels
 * it chooses the sturdy cut the chord names are drawn in (--cut-music in theme.css). At 100 pixels it would take the thin
 * cut for large type, which is 1.6 % narrower, and a long name would be given too little room. */
const PEN = 12;
/** How wide a chord name is, as a multiple of its size. */
function wide(name: string): number {
  pen ??= document.createElement('canvas').getContext('2d')!;
  pen.font = `700 ${PEN}px "Literata"`;
  const { main, more } = partsOfName(name);
  return (pen.measureText(main).width + pen.measureText(more).width * MORE) / PEN + (more ? 0.05 : 0);
}

/** The space around what stands in a bar. */
export const PAD = 24;

function fitChords(piece: AnyPiece, { width, height }: Box, { first, count }: Range, inView: number, most = 16): Fit {
  const bars = piece.harmony.slice(first, first + count);
  const shown = Math.min(count, inView, most);
  const page = height > 640;
  const perRow = shown <= 2 || (shown <= 4 && page) || (shown <= 8 && width < 1100) ? 2 : 4;
  const rows = Math.ceil(shown / perRow);
  const gap = 14;
  const beat = between(46, height * 0.07, 66);
  const head = beat * 1.7 + (page ? 26 : 16);
  const tallest = (height - head - gap * (rows - 1)) / rows;
  const inner = width / perRow - 2 * PAD;
  const single = Math.max(0.7, ...bars.filter((b) => b.length < 2).map((b) => wide(b[0] ?? '')));
  const twos = bars.filter((b) => b.length > 1);
  const half = inner / 2 - 22;
  const double = Math.max(0, ...twos.flat().map(wide));
  const base = { ...plain, kind: 'chords' as const, perRow, rows, gap, tight: tallest < 130, beat, head };
  // Two names in one bar are smaller. The single ones must not shout beside them.
  const sizes = (size: number) => { const pair = double ? Math.min(size, half / double) : size; return { size: double ? Math.min(size, Math.max(pair * 1.8, 84)) : size, pair }; };
  /** With pictures only when the whole page is eight bars or fewer: sixteen pictures are no help, they are a wallpaper. */
  if (shown <= 8) {
    // A few bars with two chords get smaller pictures. When there are many of them, they decide.
    const few = twos.length * 3 <= bars.length;
    const room = twos.length && !few ? half : inner;
    if (perRow === 2 && !twos.length && tallest > 260) {
      // Name and picture side by side. The picture gives way when the names are long.
      const guitar = piece.instrument === 'guitar';
      const picture = guitar ? Math.min(320, tallest - 44, Math.max(210, inner - 36 - single * 112)) : Math.min(inner, 640);
      if (guitar) return spread({ ...base, row: Math.min(440, tallest), size: Math.min(190, (inner - 36 - picture) / single), picture, small: picture, beside: true }, height);
    }
    const { size, pair } = sizes(Math.min(perRow === 2 ? 130 : 112, inner / single, tallest * 0.62));
    const left = tallest - size * 0.74 - 62;
    if (piece.instrument === 'guitar') {
      // A shape that cannot be read from the stand is left out.
      const picture = Math.min(236, room - 8, left);
      if (picture >= (twos.length && !few ? 120 : 170)) return spread({ ...base, row: Math.min(tallest, size * 0.74 + picture + 84), size, pair, picture, small: Math.min(picture, half + 14) }, height);
    } else {
      const picture = Math.min(room * 0.62, left, 230);
      if (picture >= 70) return spread({ ...base, row: Math.min(tallest, size * 0.74 + picture + 84), size, pair, picture, small: picture }, height);
    }
  }
  return spread({ ...base, row: Math.min(300, tallest), ...sizes(Math.min(perRow === 2 ? 170 : 132, inner / single, tallest * 0.66)) }, height);
}

/** The shapes of the chords below their names: eight bars at a time, or four when two chords share a bar. */
export const fitShapes = (music: Music, box: Box, range: Range): Fit | undefined => [8, 4].map((bars) => fitChords(music.piece, box, range, bars)).find((fit) => fit.picture > 0);

/** The largest music for a box. `inView` is how many bars should be in view at once. */
export function fitMusic(music: Music, box: Box, range: Range, inView: number): Fit {
  const { piece, view, level } = music;
  if (view === 'chords') return fitChords(piece, box, range, inView);
  return piece.instrument === 'guitar' ? fitTab(piece as GuitarPiece, level, box, range, inView) : fitNotes(music, box, range, inView);
}

/** How high a staff comes out, in pixels. */
export const staffOf = (fit: Fit) => fit.size * STAFF;

// ---------- the full screen ----------

/** The smallest music on a page that stands still: about as in print when the whole piece is on it then, and larger when it
 * takes more than one page anyway. */
const WHOLE = { tab: 16, staves: 36, chords: 52 };
const PAGES = { tab: 19, staves: 38, chords: 58 };

/** The whole piece on one page when it can still be read well, otherwise on as few pages as possible, all equally full. */
export function fitWhole(music: Music, box: Box, range: Range): Fit {
  const { piece, view, level } = music;
  const { first, count } = range;
  const { width, height } = box;
  const kind = view === 'chords' ? 'chords' : piece.instrument === 'guitar' ? 'tab' : 'staves';
  const enough = (size: number, pages: number) => size >= (pages === 1 ? WHOLE : PAGES)[kind];

  if (kind === 'chords') {
    for (let pages = 1; ; pages++) {
      const bars = pages === 1 ? count : Math.ceil(count / pages / 4) * 4;
      const fit = fitChords(piece, box, range, bars, bars);
      if (enough(fit.size, pages) || bars <= 8) return fit;
    }
  }

  const gap = 10;
  const roomOf = (rows: number) => (height - gap * (rows - 1)) / rows;
  const tab = kind === 'tab' ? tabPages(piece as GuitarPiece, level, box, range, [large, close, tiny]) : null;
  const sizeOf = (perRow: number, rows: number): number => {
    if (tab) return tab(perRow, rows)?.size ?? 0;
    const list: [number, number][] = [];
    for (let b = first; b < first + count; b += perRow) list.push([b, Math.min(first + count, b + perRow) - 1]);
    return fitStaves(piece as PianoPiece, level, music.sounds, list, width, roomOf(rows), { most: MOST / STAFF, least: SMALLEST });
  };
  interface Way { perRow: number; rows: number; size: number; pages: number; good: boolean }
  /** The fewest pages with so many bars in a row that are large enough. Where the width keeps the music small, more pages are no help. */
  const wayOf = (perRow: number): Way => {
    const all = Math.ceil(count / perRow);
    let last = undefined as Way | undefined;
    for (let pages = 1; ; pages++) {
      const rows = Math.ceil(all / pages);
      if (rows === last?.rows) continue;
      const size = sizeOf(perRow, rows);
      const good = enough(kind === 'staves' ? size * STAFF : size, pages);
      // Staves are never drawn smaller than a certain size, whether they fit or not. So that size says nothing about the page.
      if (last && !good && size < last.size * 1.02 && last.size > SMALLEST * 1.01) return last;
      last = { perRow, rows, size, pages, good };
      if (good || rows === 1) return last;
    }
  };
  const better = (a: Way, b: Way) => Number(b.good) - Number(a.good) || a.pages - b.pages || b.size - a.size;
  const { perRow, rows, size } = (count > 2 ? [4, 2] : [2]).map(wayOf).sort(better)[0];
  return spread(tab?.(perRow, rows) ?? { ...plain, kind, perRow, rows, size, row: roomOf(rows), gap }, height);
}

/** Whether two ways to lay out the same music look different. */
export const differ = (a: Fit, b: Fit) => a.perRow !== b.perRow || a.rows !== b.rows || Math.abs(a.size / b.size - 1) > 0.08;

// ---------- smaller, to see more ----------

/** Staves or chords with so many bars in a row and so many rows, or null when they would be too small to read. */
function wayWith(music: Music, box: Box, range: Range, kind: 'staves' | 'chords', perRow: number, rows: number): Fit | null {
  const { piece, level } = music;
  const { first, count } = range;
  if (kind === 'chords') {
    const fit = fitChords(piece, box, range, perRow * rows, perRow * rows);
    return fit.size >= LEAST.chords && fit.perRow === perRow ? fit : null;
  }
  const gap = 6;
  const row = (box.height - gap * (rows - 1)) / rows;
  const list: [number, number][] = [];
  for (let b = first; b < first + count; b += perRow) list.push([b, Math.min(first + count, b + perRow) - 1]);
  // It also comes back with the least size when the notes do not fit at that size, so it may go a little below it.
  const size = fitStaves(piece as PianoPiece, level, music.sounds, list, box.width, row, { most: MOST / STAFF, least: (LEAST.staves / STAFF) * 0.96 });
  return size * STAFF >= LEAST.staves ? { ...plain, kind, perRow, rows, size, row, gap } : null;
}

/** The music so many steps smaller than its largest size. Every step shows more bars than the one before it. It says which
 * step it is, because there may be fewer than were asked for, and whether it is the last one. */
export function fitSmaller(music: Music, box: Box, range: Range, inView: number, steps: number): { fit: Fit; step: number; last: boolean } {
  const { count } = range;
  let fit = fitMusic(music, box, range, inView);
  const { kind } = fit;
  const tab = kind === 'tab' ? tabPages(music.piece as GuitarPiece, music.level, box, range, [large, close]) : null;
  const shown = (perRow: number, rows: number) => Math.min(count, perRow * rows);
  const next = (now: Fit): Fit | undefined => {
    const seen = shown(now.perRow, now.rows);
    if (seen >= count) return undefined;
    // A chart gets two rows more at once, because its names are large.
    if (kind === 'chords') return [8, 4].flatMap((more) => wayWith(music, box, range, kind, 4, Math.ceil(Math.min(count, seen + more) / 4)) ?? [])[0];
    const more = [2, 4, 8].flatMap((perRow) => {
      const rows = Math.floor(seen / perRow) + 1;
      if (!tab) return wayWith(music, box, range, 'staves', perRow, rows) ?? [];
      return Array.from({ length: Math.ceil(count / perRow) - rows + 1 }, (_, i) => tab(perRow, rows + i) ?? []).flat();
    });
    // Of those that are almost as large as the largest, the one that shows the most.
    const largest = Math.max(...more.map((way) => way.size));
    const best = more.filter((way) => way.size > largest * 0.92).sort((a, b) => shown(b.perRow, b.rows) - shown(a.perRow, a.rows) || b.size - a.size)[0];
    return best && (tab ? spread(best, box.height) : best);
  };
  let step = 0;
  let after = next(fit);
  for (; step < steps && after; step++) { fit = after; after = next(fit); }
  return { fit, step, last: !after };
}
