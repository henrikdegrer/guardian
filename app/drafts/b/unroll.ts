// Bars that repeat, written out one after the other. A line that moves cannot jump back without losing the eye, so a
// repeat is more line: the bar that comes next always stands to the right of the mark, also when it is the first one again.
import type { AnyPiece, PianoSong, Sound, View } from '../kit/piece';
import type { Arranged } from '../../src/lib/engine';

export interface Bars { a: number; b: number }

/** The bars of a list, in that order, as a piece of its own. The pickup stays where the list begins with the first bar. */
function unroll(piece: AnyPiece, list: number[]): AnyPiece {
  if (list.length === piece.bars && list.every((source, bar) => source === bar)) return piece;
  const guitar = piece.instrument === 'guitar';
  const opens = list[0] === 0 && piece.lead > 0;
  const every = <T,>(from: T[]): T[] => list.map((source) => from[source]);

  const sounds = (view: View, level: number): Sound[] => {
    const once = piece.sounds(view, level);
    const lead = opens ? once.filter((s) => s.bar < 0) : [];
    return [...lead, ...list.flatMap((source, bar) => once.filter((s) => s.bar === source).map((s): Sound => {
      const at = s.at + (bar - source) * piece.beats;
      // The names of the signs on the page: bar and note on the guitar, hand and moment on the piano.
      const id = guitar ? `${s.id[0]}${bar}${s.id.slice(s.id.lastIndexOf('-'))}` : `${s.id[0]}${Math.round(at * 48)}`;
      return { ...s, id, bar, at };
    }))];
  };
  const own = { id: `${piece.id}:${list.join('.')}`, bars: list.length, lead: opens ? piece.lead : 0, harmony: every(piece.harmony), hard: every(piece.hard), sounds };

  if (piece.instrument === 'guitar') {
    const tabs = new Map<number, Arranged>();
    const tab = (level: number): Arranged => {
      const known = tabs.get(level);
      if (known) return known;
      const whole = piece.tab(level);
      const made = { ...whole, pick: opens ? whole.pick : [], bars: every(whole.bars) };
      tabs.set(level, made);
      return made;
    };
    return { ...piece, ...own, tab, strum: (level, bar = 0) => piece.strum(level, list[bar]) };
  }
  const song = piece.song as PianoSong & { shapes: unknown[] };
  const start = opens ? { lead: song.lead, leadBeats: song.leadBeats } : { lead: [], leadBeats: 0 };
  return { ...piece, ...own, song: { ...song, ...start, id: own.id, harmony: own.harmony, tune: every(song.tune), shapes: every(song.shapes) } as PianoSong };
}

/** What the line shows, and how its bars belong to the bars of the piece. */
export interface Track {
  piece: AnyPiece;
  /** The bar of the piece that a bar of the line shows. */
  source: (bar: number) => number;
  /** Where the same bars begin once more. */
  seams: number[];
  /** The part that goes round without end, and where on the line it stands. */
  round: { part: Bars; first: number; last: number; /** From the start of bar `from` the music goes on at bar `to`; the picture is the same at both. */ from: number; to: number } | null;
  /** Between this line and the one without the repeat. */
  home: (bar: number) => number;
  away: (home: number) => number;
}

const same = (bar: number) => bar;
const track = (piece: AnyPiece, list: number[], seams: number[]): Track => ({ piece: unroll(piece, list), source: (bar) => list[bar] ?? list[0], seams, round: null, home: same, away: same });

/** A few bars, a few times in a row. It comes to an end by itself. */
export function partTrack(piece: AnyPiece, { a, b }: Bars, rounds: number): Track {
  const size = b - a + 1;
  return track(piece, Array.from({ length: size * rounds }, (_, bar) => a + (bar % size)), Array.from({ length: rounds - 1 }, (_, i) => (i + 1) * size));
}
/** The piece from start to end. Songs that are only a few chords go round until they last about sixteen bars. */
export function wholeTrack(piece: AnyPiece): Track {
  const short = piece.views.length === 1 && piece.views[0] === 'chords' && piece.bars <= 8;
  return { ...partTrack(piece, { a: 0, b: piece.bars - 1 }, short ? Math.max(1, Math.round(16 / piece.bars)) : 1), seams: [] };
}
/** A line in which the part that begins at bar `first` goes round without end. Everything before and after it stays on
    the line, so that nothing gets larger or smaller when the repeat is switched on while the music runs. */
export function roundTrack(piece: AnyPiece, base: Track, part: Bars, first: number): Track {
  const size = part.b - part.a + 1;
  // Two bars before the mark and four after it look the same before and after the jump.
  const before = Math.ceil(2 / size);
  const more = before + Math.ceil(4 / size);
  const plain = Array.from({ length: base.piece.bars }, (_, bar) => base.source(bar));
  const end = first + size;
  const list = [...plain.slice(0, end), ...Array.from({ length: more * size }, (_, i) => part.a + (i % size)), ...plain.slice(end)];
  return {
    ...track(piece, list, Array.from({ length: more + 1 }, (_, i) => first + i * size)),
    round: { part, first, last: end + more * size, from: first + (before + 1) * size, to: first + before * size },
    home: (bar) => (bar < end ? bar : bar < end + more * size ? first + ((bar - first) % size) : bar - more * size),
    away: (home) => (home < end ? home : home + more * size),
  };
}
