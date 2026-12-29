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
  /** The size of the names in a bar with three chords or four, from a sheet of one's own. */
  crowd: number;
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
  /** Staves: so many pixels the finger numbers over the notes should have. 0 is as in print, for the pages that show as much as possible. */
  numbers: number;
  /** Guitar: whether the shapes of the chords are there because the player asked for them. Undefined when there is nothing to ask
   * for: a short song shows them anyway, and on a small page they could not be read. */
  asked?: boolean;
}

export interface Box { width: number; height: number }
export interface Range { first: number; count: number }

/** The smallest music that the player may choose, about as in a printed songbook. Tab: between two strings, staves: the height
 * of one, chords: the size of a name. */
const LEAST = { tab: 16, staves: 26, chords: 46 };

const plain = { word: 0, name: 0, pair: 0, crowd: 0, picture: 0, small: 0, beside: false, tight: false, beat: 0, head: 0, numbers: 0 };
const between = (least: number, value: number, most: number) => Math.max(least, Math.min(most, value));

/** Rows that need less than the page has move apart a little, so that the page is filled evenly. */
function spread(fit: Fit, height: number): Fit {
  const spare = height - fit.head - fit.rows * fit.row - fit.gap * (fit.rows - 1);
  return spare > 0 && fit.rows > 1 ? { ...fit, gap: fit.gap + Math.min(80, spare / (fit.rows + 1)) } : fit;
}

/** Bars in a row, rows in view, and how much larger this page has to be to win against the one before it. The first page is
 * the calmest one: a piece that is seen as a whole never has to move. With `under` it is only tried when the strings would be
 * closer than that otherwise. */
type Way = [perRow: number, rows: number, gain: number, under?: number];
function waysFor(count: number, inView: number, { width, height }: Box, low = false): Way[] {
  const upright = height > width;
  if (inView <= 4) return [[4, 1, 1], [2, 2, 1.1]];
  if (count <= 2) return [[2, 1, 1]];
  if (count <= 4) return [[2, 2, 1], [4, 1, 1.12]];
  if (upright) return count > 8 ? [[4, 4, 1], [2, 4, 1.12], ...(low ? [[2, 3, 1.15, 24]] : []) as Way[]] : [[4, 2, 1], [2, 4, 1.04]];
  // Two rows of a size that can be read are better than three small ones.
  if (low) return [...(count > 8 ? [[4, 3, 1], [4, 2, 1.15], [2, 3, 1.2]] : [[4, 2, 1], [2, 3, 1.15]]) as Way[], [2, 2, 1, 22]];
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
  // The pickup takes its room from the bars of its own row only.
  const [begin, rest] = [inside.slice(0, perRow), inside.slice(perRow)];
  const fits = (gap: number) => {
    const wide = (some: typeof bars) => perRow * Math.max(0, ...some.map((bar) => barNeeds(bar, gap, words(gap))));
    const row = wide(begin);
    return Math.max(row + (lead ? barNeeds(pick, gap, words(gap)) : 0), row / share, wide(rest)) + gap <= width;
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

function fitTab(piece: GuitarPiece, level: number, box: Box, range: Range, inView: number, low = false, words = large, least = APART): Fit {
  const { count } = range;
  const { width, height } = box;
  const tall = tallOf(piece);
  let best: Fit | null = null;
  for (const [perRow, wanted, gain, under = Infinity] of waysFor(count, inView, box, low)) {
    if (best && best.size >= under) continue;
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
  return best ? spread(best, height) : fitTab(piece, level, box, range, inView, low, tiny, TINY);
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
/** Staves are not drawn smaller than this, as a multiple of their size in the library. This size comes out also when the rows do
 * not fit, so it says nothing about a page. */
const SMALLEST = 0.9;
const fits = (size: number) => size > SMALLEST * 1.01;
/** A finger number on a page for playing, in pixels: it can be read from the stand. */
const NUMBERS = 20;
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
  const ways: Way[] = long ? [[4, 3, 1], [4, 2, 1.15], [2, 3, 1.2], [2, 2, 1.1, 1]] : short ? [[4, 2, 1], [2, 2, 1.2]] : waysFor(count, inView, box);
  const enough = long ? height / SHARE : ENOUGH;
  const page = (perRow: number, rows: number): Fit => {
    const row = (height - gap * (rows - 1)) / rows;
    const list: [number, number][] = [];
    for (let b = first; b < first + count; b += perRow) list.push([b, Math.min(first + count, b + perRow) - 1]);
    const size = fitStaves(music.piece as PianoPiece, music.level, music.sounds, list, width, row, { most: MOST / STAFF, least: SMALLEST, numbers: NUMBERS });
    return { ...plain, kind: 'staves', perRow, rows, size, row, gap, numbers: NUMBERS };
  };
  // The page before "Play" shows four bars, and a song of five to eight bars stands whole on its page. When the notes press each
  // other with four bars in a row, two in a row are easier to read. They need not be larger, and above the keys they may be smaller,
  // as long as they are large enough and no bar goes out of view.
  let tight = false;
  for (const [perRow, wanted, gain, under = Infinity] of ways) {
    if (best && best.size >= under) continue;
    // Six bars are only for a song whose notes would be small otherwise.
    if (long && perRow === 2 && best && best.size * STAFF >= ENOUGH) break;
    const rows = Math.min(wanted, Math.ceil(count / perRow));
    const freer = tight && perRow * rows >= Math.min(count, inView);
    if (best && !freer && best.size * STAFF >= enough) continue;
    const way = page(perRow, rows);
    if (best && !(freer && way.size * STAFF >= ENOUGH) && way.size <= best.size * (!fits(best.size) ? 1.01 : freer ? 0.9 : gain)) continue;
    best = way;
    if (freer) break;
    tight = (inView <= 4 ? count > 2 : count > 4 && count <= 8 && way.size * STAFF >= enough) && pressed(music.piece as PianoPiece, music.level, music.sounds, [first, Math.min(first + count, first + perRow) - 1], width, way.size, NUMBERS);
    if (way.size * STAFF >= enough && !tight) break;
  }
  // A sheet of one's own can be too full for any of them. Its rows may not lie on each other, so there are fewer of them then.
  for (let rows = best!.rows - 1; rows > 0 && !fits(best!.size); rows--) {
    const fewer = page(best!.perRow, rows);
    if (fits(fewer.size)) best = fewer;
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

/** The room that so many bars in a row and so many rows leave for a chord, and how wide the names of these bars are. */
function roomFor(piece: AnyPiece, { width, height }: Box, { first, count }: Range, perRow: number, rows: number) {
  const bars = piece.harmony.slice(first, first + count);
  const gap = 14;
  const beat = between(46, height * 0.07, 66);
  const head = beat * 1.7 + (height > 640 ? 26 : 16);
  const tallest = (height - head - gap * (rows - 1)) / rows;
  const inner = width / perRow - 2 * PAD;
  const single = Math.max(0.7, ...bars.filter((b) => b.length < 2).map((b) => wide(b[0] ?? '')));
  const twos = bars.filter((b) => b.length > 1);
  // A bar from a sheet of one's own can have three chords or four. For the pictures the fullest bar decides, for the names only that bar gets smaller.
  const half = inner / Math.max(2, ...bars.map((bar) => bar.length)) - 22;
  const double = Math.max(0, ...bars.filter((b) => b.length === 2).flat().map(wide));
  const full = Math.min(...bars.filter((b) => b.length > 2).map((b) => (inner - 14 * (b.length - 1)) / b.reduce((sum, name) => sum + wide(name), 0)));
  const boxed = Math.min(...bars.filter((b) => b.length > 2).map((b) => (inner / b.length - 10) / Math.max(...b.map(wide))));
  const base = { ...plain, kind: 'chords' as const, perRow, rows, gap, tight: tallest < 130, beat, head };
  // Two names in one bar are smaller. The single ones must not shout beside them.
  const sizes = (size: number, pictures = false) => { const pair = double ? Math.min(size, (inner / 2 - 22) / double) : size; return { size: double ? Math.min(size, Math.max(pair * 1.8, 84)) : size, pair, crowd: Math.min(pair, pictures ? boxed : full) }; };
  // A few bars with two chords get smaller pictures. When there are many of them, they decide.
  const few = twos.length * 3 <= bars.length;
  return { tallest, inner, half, single, twos, few, every: twos.length === bars.length, base, sizes };
}

/** The names in rows without pictures. In a low row they stay clear of the number of the bar. */
const named = ({ tallest, inner, single, sizes }: ReturnType<typeof roomFor>, perRow: number) =>
  sizes(Math.min(perRow === 2 ? 170 : 132, inner / single, tallest * 0.66, Math.max(tallest * 0.45, (tallest - 31) / 0.78)));

function fitChords(piece: AnyPiece, box: Box, range: Range, inView: number, most = 16, least = 70): Fit {
  const { width, height } = box;
  const shown = Math.min(range.count, inView, most);
  const roomWith = (perRow: number) => roomFor(piece, box, range, perRow, Math.ceil(shown / perRow));
  const slim = shown <= 8 && width < 1100;
  // Two bars in a row on a high page with few bars, and on a low and narrow one when the names get larger by it.
  const names = ({ size, pair, crowd }: { size: number; pair: number; crowd: number }) => Math.min(size, pair, crowd);
  const perRow = shown <= 2 || (height > 640 && (shown <= 4 || slim)) || (slim && named(roomWith(2), 2).pair > named(roomWith(4), 4).pair) || (shown <= 4 && names(named(roomWith(4), 4)) < LEAST.chords) ? 2 : 4;
  const room = roomWith(perRow);
  const { tallest, inner, half, single, twos, few, base, sizes } = room;
  /** With pictures only when the whole page is eight bars or fewer: sixteen pictures are no help, they are a wallpaper. */
  if (shown <= 8) {
    const across = twos.length && !few ? half : inner;
    if (perRow === 2 && !twos.length && tallest > 260) {
      // Name and picture side by side. The picture gives way when the names are long.
      const guitar = piece.instrument === 'guitar';
      const picture = guitar ? Math.min(320, tallest - 44, Math.max(210, inner - 36 - single * 112)) : Math.min(inner, 640);
      if (guitar) return spread({ ...base, row: Math.min(440, tallest), size: Math.min(190, (inner - 36 - picture) / single), picture, small: picture, beside: true }, height);
    }
    const { size, pair, crowd } = sizes(Math.min(perRow === 2 ? 130 : 112, inner / single, tallest * 0.62), true);
    const left = tallest - size * 0.74 - 62;
    if (piece.instrument === 'guitar') {
      // A shape that cannot be read from the stand is left out. In a bar with three chords or four they can be too small as well.
      const picture = Math.min(236, across - 8, left);
      const crowded = twos.some((bar) => bar.length > 2) && half + 14 < SHAPES.least.few;
      if (picture >= (twos.length && !few ? 120 : 170) && !crowded) return spread({ ...base, row: Math.min(tallest, size * 0.74 + picture + 84), size, pair, crowd, picture, small: Math.min(picture, half + 14) }, height);
    } else {
      const picture = Math.min(across * 0.62, Math.max(left - 10, Math.min(left, least)), 230);
      // Those of half a bar are narrower. Above the large keys they would only say the same once more, too small to read.
      const narrow = least === SMALL_KEYS && twos.length > 0 && half * 0.62 < least;
      if (picture >= least && !narrow) return spread({ ...base, row: Math.min(tallest, size * 0.74 + picture + 84), size, pair, crowd, picture, small: picture }, height);
    }
  }
  return spread({ ...base, row: Math.min(300, tallest), ...named(room, perRow) }, height);
}

/** The shape of a chord as it can be read from the stand, and the smallest one that the player may choose: with a bar of its
 * own, when two chords share a bar, and when only a few bars are shared. The names give way to it down to the last size. */
const SHAPES = { large: { one: 170, two: 130, few: 108, name: 72 }, least: { one: 116, two: 100, few: 100, name: 60 } };
/** Bars in a row, and rows. */
const SHAPED = [[4, 4], [4, 3], [4, 2], [2, 4], [2, 3], [4, 1], [2, 2], [2, 1]];

/** Every page of so many bars on which the shapes are large enough to be read, the one with the largest shapes first. */
const shapedPages = (piece: AnyPiece, box: Box, range: Range, asked: typeof SHAPES.large): Fit[] => SHAPED.flatMap(([perRow, rows]) => {
  if (perRow * (rows - 1) >= range.count) return [];
  const { tallest, inner, half, single, twos, few, every, base, sizes } = roomFor(piece, box, range, perRow, rows);
  const { size, pair, crowd } = sizes(Math.min(inner / single, perRow === 2 ? 130 : 112, Math.max(asked.name, (tallest - 62 - SHAPES.large.one) / 0.74)), true);
  const picture = Math.min(236, inner - 8, tallest - size * 0.74 - 62);
  const small = Math.min(picture, half + 14);
  // Where every bar has two chords only the width counts, so a higher row would not make the shapes larger.
  const good = (picture >= asked.one || (every && picture >= half + 14)) && (!twos.length || small >= (few ? asked.few : asked.two));
  return good ? spread({ ...base, row: Math.min(tallest, size * 0.74 + picture + 84), size, pair, crowd, picture, small, asked: true }, box.height) : [];
}).sort((a, b) => b.picture - a.picture);

/** Guitar: the shapes of the chords below their names, which the player wants to see in a long song too. As many bars as can be
 * read well, and with every step smaller some more of them. */
export function fitShapes({ piece }: Music, box: Box, range: Range, steps = 0): { fit: Fit; step: number; last: boolean } | undefined {
  const seen = ({ perRow, rows }: Fit) => Math.min(range.count, perRow * rows);
  const all = (asked: typeof SHAPES.large) => shapedPages(piece, box, range, asked);
  const least = all(SHAPES.least);
  let fit = all(SHAPES.large).sort((a, b) => seen(b) - seen(a))[0] ?? least[0];
  if (!fit) return undefined;
  // Two bars are too few to read on. Four with smaller shapes are better, as long as these can be read.
  const four = Math.min(4, range.count);
  if (seen(fit) < four) fit = least.filter((way) => seen(way) >= four).sort((a, b) => seen(a) - seen(b))[0] ?? fit;
  const next = () => least.filter((way) => seen(way) > seen(fit)).sort((a, b) => seen(a) - seen(b))[0];
  let step = 0;
  for (let after = next(); step < steps && after; after = next()) { fit = after; step++; }
  return { fit, step, last: !next() };
}

/** Above the keys of the piano: so many bars of a chart at once, and so high are the small keys of a chord at least, or they
 * say less than the large ones. */
const charted = ({ height }: Box) => (height > 800 ? 16 : 12);
const SMALL_KEYS = 110;

/** The largest music for a box. `inView` is how many bars should be in view at once. `low`: the neck or the keys stand below it,
 * so there is less height. */
export function fitMusic(music: Music, box: Box, range: Range, inView: number, low = false): Fit {
  const { piece, view, level } = music;
  if (view === 'chords') return low ? fitChords(piece, box, range, inView, charted(box), SMALL_KEYS) : fitChords(piece, box, range, inView);
  return piece.instrument === 'guitar' ? fitTab(piece as GuitarPiece, level, box, range, inView, low) : fitNotes(music, box, range, inView);
}

// ---------- the full screen ----------

/** The smallest music on a page that stands still: about as in print when the whole piece is on it then, and larger when it
 * takes more than one page anyway. Where a page has room for two rows of staves only, they may be a little smaller, because one
 * row is too little to read on. */
const WHOLE = { tab: 16, staves: 36, chords: 52 };
const PAGES = { tab: 19, staves: 38, chords: 58 };
const TWO_ROWS = 33;
/** The smallest words of a tab in the full screen. With smaller ones a song gets a second page, like the Habanera, which is full of words. */
const LEAST_WORDS = 13;

/** So many bars of a chart stand on every page when there are so many pages. */
const each = (count: number, pages: number) => (pages === 1 ? count : Math.ceil(count / pages / 4) * 4);

/** The whole piece on one page when it can still be read well, otherwise on as few pages as possible, all equally full. `low`: the
 * keys stand below it. */
export function fitWhole(music: Music, box: Box, range: Range, low = false): Fit {
  const { piece, view, level } = music;
  const { first, count } = range;
  const { width, height } = box;
  const kind = view === 'chords' ? 'chords' : piece.instrument === 'guitar' ? 'tab' : 'staves';
  const enough = (size: number, pages: number) => size >= (pages === 1 ? WHOLE : PAGES)[kind];

  if (kind === 'chords') {
    for (let pages = 1; ; pages++) {
      const bars = each(count, pages);
      const fit = fitChords(piece, box, range, bars, bars, low ? SMALL_KEYS : undefined);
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
      const good = enough(tab ? size : size * STAFF, pages) && (tab?.(perRow, rows)?.word || Infinity) >= LEAST_WORDS;
      if (last && !good && size < last.size * 1.02 && (tab || fits(last.size))) return last;
      last = { perRow, rows, size, pages, good: good || (!tab && rows === 2 && height < width && size * STAFF >= TWO_ROWS) };
      if (last.good || rows === 1) return last;
    }
  };
  /** How large the smallest letters are: in a tab the words or the numbers of the frets. */
  const least = ({ perRow, rows, size }: Way) => (tab ? Math.min(size * 0.93, tab(perRow, rows)?.word || Infinity) : size);
  /** The larger music. But where some letters are hard to read, the one in which they are clearly larger. */
  const clearer = (a: Way, b: Way) => {
    const [x, y] = [least(a), least(b)];
    return Math.min(x, y) < 19 && Math.max(x, y) > Math.min(x, y) * 1.15 ? y - x : b.size - a.size;
  };
  // Fewer pages are a gain only when the music is large enough on them.
  const better = (a: Way, b: Way) => Number(b.good) - Number(a.good) || (a.good ? a.pages - b.pages : 0) || clearer(a, b) || a.pages - b.pages;
  const [best, other] = (count > 2 ? [4, 2] : [2]).map(wayOf).sort(better);
  // As on the page for playing: when the notes of five to eight bars press each other, two bars in a row are easier to read.
  const press = kind === 'staves' && count > 4 && count <= 8 && other.perRow < best.perRow && other.pages === 1 && other.size * STAFF >= ENOUGH
    && pressed(piece as PianoPiece, level, music.sounds, [first, first + best.perRow - 1], width, best.size, 0);
  const { perRow, rows, size } = press ? other : best;
  return spread(tab?.(perRow, rows) ?? { ...plain, kind, perRow, rows, size, row: roomOf(rows), gap }, height);
}

/** The same for the shapes of the chords in a song that is longer than one that shows them anyway. Undefined when they could not be read. */
export function wholeShapes({ piece }: Music, box: Box, range: Range): Fit | undefined {
  const { count } = range;
  const ways = shapedPages(piece, box, range, SHAPES.least);
  const holds = (bars: number) => ways.find(({ perRow, rows }) => perRow * rows >= bars && perRow * (rows - 1) < bars) ?? [];
  return Array.from({ length: Math.ceil(count / 4) }, (_, i) => holds(each(count, i + 1))).flat()[0] ?? ways[0];
}

/** Whether something on the first page is clearly larger than on the second, and nothing smaller. Only what these bars have counts. */
export function larger(a: Fit, b: Fit, { harmony }: AnyPiece, { first, count }: Range): boolean {
  const used = a.kind === 'staves' ? (['size'] as const) : a.kind === 'tab' ? (['size', 'word'] as const)
    : harmony.slice(first, first + count).flatMap(({ length }) => (length < 2 ? (['size', 'picture'] as const) : length < 3 ? (['pair', 'small'] as const) : (['crowd', 'small'] as const)));
  return used.some((what) => a[what] > b[what] * 1.08) && used.every((what) => a[what] >= b[what] * 0.94);
}

// ---------- smaller, to see more ----------

/** Staves or chords with so many bars in a row and so many rows, or null when they would be too small to read. */
function wayWith(music: Music, box: Box, range: Range, kind: 'staves' | 'chords', perRow: number, rows: number, low = false): Fit | null {
  if (kind === 'chords') {
    const fit = fitChords(music.piece, box, range, perRow * rows, perRow * rows, low ? SMALL_KEYS : undefined);
    return fit.size >= LEAST.chords && fit.perRow === perRow ? fit : null;
  }
  const gap = 6;
  const row = (box.height - gap * (rows - 1)) / rows;
  const size = sizeOf(music, box, range, perRow, row);
  return size * STAFF >= LEAST.staves ? { ...plain, kind, perRow, rows, size, row, gap } : null;
}

/** How large the staves can be in such rows, with finger numbers as in print or of a given size. */
function sizeOf({ piece, level, sounds }: Music, { width }: Box, { first, count }: Range, perRow: number, row: number, numbers?: number): number {
  const list: [number, number][] = [];
  for (let b = first; b < first + count; b += perRow) list.push([b, Math.min(first + count, b + perRow) - 1]);
  // It also comes back with the least size when the notes do not fit at that size, so it may go a little below it.
  return fitStaves(piece as PianoPiece, level, sounds, list, width, row, { most: MOST / STAFF, least: (LEAST.staves / STAFF) * 0.96, numbers });
}

/** The music so many steps smaller than its largest size. Every step shows more bars than the one before it. It says which
 * step it is, because there may be fewer than were asked for, and whether it is the last one. */
export function fitSmaller(music: Music, box: Box, range: Range, inView: number, steps: number, low = false): { fit: Fit; step: number; last: boolean } {
  const { count } = range;
  let fit = fitMusic(music, box, range, inView, low);
  const { kind } = fit;
  const tab = kind === 'tab' ? tabPages(music.piece as GuitarPiece, music.level, box, range, [large, close]) : null;
  const shown = (perRow: number, rows: number) => Math.min(count, perRow * rows);
  const next = (now: Fit): Fit | undefined => {
    const seen = shown(now.perRow, now.rows);
    if (seen >= count) return undefined;
    // A chart gets two rows more at once, because its names are large.
    if (kind === 'chords') return [8, 4].flatMap((more) => wayWith(music, box, range, kind, 4, Math.ceil(Math.min(count, seen + more) / 4), low) ?? [])[0];
    const more = [2, 4, 8].flatMap((perRow) => {
      const rows = Math.floor(seen / perRow) + 1;
      if (!tab) return wayWith(music, box, range, 'staves', perRow, rows) ?? [];
      return Array.from({ length: Math.ceil(count / perRow) - rows + 1 }, (_, i) => tab(perRow, rows + i) ?? []).flat().filter((way) => way.size >= LEAST.tab * (shown(way.perRow, way.rows) >= count ? 0.92 : 0.96));
    });
    // Of those that are almost as large as the largest, the one that shows the most.
    const largest = Math.max(...more.map((way) => way.size));
    const best = more.filter((way) => way.size > largest * 0.92).sort((a, b) => shown(b.perRow, b.rows) - shown(a.perRow, a.rows) || b.size - a.size)[0];
    return best && (tab ? spread(best, box.height) : best);
  };
  let step = 0;
  let after = next(fit);
  for (; step < steps && after; step++) { fit = after; after = next(fit); }
  if (step && kind === 'staves') {
    // The finger numbers stay large as long as the notes do not get smaller by it, and as long as they still have room.
    const size = sizeOf(music, box, range, fit.perRow, fit.row, NUMBERS);
    if (size * STAFF >= LEAST.staves && size >= fit.size * 0.94) fit = { ...fit, size, numbers: NUMBERS };
  }
  return { fit, step, last: !after };
}
