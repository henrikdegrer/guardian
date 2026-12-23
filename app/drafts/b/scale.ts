// Where everything stands on the line. The strips of the kit can be drawn in any size; which size is right, and where a
// moment of the music then stands, is worked out here once for all that lies on the line.
import { chartHeight, tabHeight } from '../kit/Tab';
import type { GuitarPiece } from '../kit/piece';
import type { Music } from '../kit/useMusic';

/** All in pixels, from the left edge of the strip. */
export interface Scale {
  /** The distance between two strings, or between two lines of a staff. Everything is sized by it. */
  gap: number;
  /** One beat, and where the note on the first beat stands. */
  beat: number;
  zero: number;
  width: number;
  height: number;
  /** The left edge of every bar, and the end. */
  edges: number[];
}

export interface Room { width: number; height: number; /** Where the mark stands. */ mark: number; /** Bars in view to the right of it. */ ahead: number; largest: number }

/** The most a beat may take so that enough bars are in view. */
export const widest = (music: Music, { width, mark, ahead }: Room) => (width - mark) / (ahead * music.piece.beats);

/** Tab and chords. The staves are measured when they are drawn. */
export function plainScale(music: Music, room: Room): Scale {
  const { piece, view, level } = music;
  const chords = view === 'chords';
  const gap = Math.min(room.largest, room.height / (chords ? chartHeight(1) : tabHeight(1)));
  const eighths = piece.unit === 8;
  let beat = Math.max(gap * (chords ? (eighths ? 1.35 : 2.3) : eighths ? 1.5 : 2.4), chords ? 60 : 0);
  if (!chords) {
    // Wide enough that no two words touch.
    for (const bar of (piece as GuitarPiece).tab(level).bars) {
      const shown = bar.filter((n) => n.shown);
      shown.forEach((n, i) => {
        const next = shown[i + 1];
        beat = Math.max(beat, ((n.text.length + (next?.text.length ?? 0)) * 0.5 * gap * 0.37 + gap * 0.3) / ((next?.at ?? piece.beats) - n.at));
      });
    }
  }
  beat = Math.min(beat, widest(music, room));
  // The strings of a pickup belong to the first bar.
  const edge = (bar: number) => (bar === 0 && !chords ? 0 : (piece.lead + bar * piece.beats) * beat);
  return {
    gap, beat, zero: piece.lead * beat + gap * 0.55, width: (piece.lead + piece.bars * piece.beats) * beat, height: chords ? chartHeight(gap) : tabHeight(gap),
    edges: Array.from({ length: piece.bars + 1 }, (_, bar) => edge(bar)),
  };
}
