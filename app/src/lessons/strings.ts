// Which finger to look at when a string does not ring.
import type { Shape } from '../types';

export const stringNames: Record<number, string> = { 6: 'E', 5: 'A', 4: 'D', 3: 'G', 2: 'B', 1: 'E' };

/** The finger on a string, or null when the string is open or silent. */
const fingerOn = (shape: Shape, string: number): number | null => {
  const v = shape[string];
  return v && v !== 'x' && v[0] > 0 ? v[1] : null;
};

/**
 * A thud means that something touches the string, a buzz that it is held too far from the wire or too lightly. A fingertip
 * leans towards the thin strings, so an open string is mostly touched by the finger on the thicker string beside it.
 */
export function guilty(shape: Shape, string: number): { fingers: number[]; thud: string; buzz: string } {
  const own = fingerOn(shape, string);
  const thicker = string < 6 ? fingerOn(shape, string + 1) : null;
  const thinner = string > 1 ? fingerOn(shape, string - 1) : null;
  if (own !== null) {
    const near = thicker !== null && thicker !== own ? thicker : null;
    return {
      fingers: [own],
      thud: `Look at finger ${own}. It may lie on top of the wire, or not press down far enough. Set it down again just behind the wire.${near ? ` Finger ${near} beside it may also lean against this string.` : ''}`,
      buzz: `Look at finger ${own}. Slide it towards the wire until it almost touches it. Only if it still buzzes, press a little more.`,
    };
  }
  const beside = thicker ?? thinner;
  if (beside === null) {
    return {
      fingers: [],
      thud: string === 1
        ? 'No finger is next to this string, so it is the palm or the root of your index finger that touches it. Bring your wrist a little forward and leave room under the neck.'
        : 'No finger is next to this string, so something else touches it, mostly the thumb or the palm. Leave a little room there.',
      buzz: 'An open string that buzzes is struck too hard, or something touches it lightly. Pick it softly once and see whether it stays.',
    };
  }
  return {
    fingers: [beside],
    thud: `Look at finger ${beside}. It leans against this open string. Curve it more, so that it comes down on its tip like a little hammer.`,
    buzz: `Look at finger ${beside}. It touches this open string a little. Curve it more, or turn the guitar upright so that you see its front less.`,
  };
}

/** A string that should be silent rings. Mostly the finger on the next string can touch it with its tip. */
export function silentHelp(shape: Shape, string: number): string {
  const next = string > 1 ? fingerOn(shape, string - 1) : null;
  if (next !== null) return `String ${string} should be silent. Let the tip of finger ${next} touch it lightly, without pressing it down.`;
  return string === 6
    ? 'String 6 should be silent. Begin your strum one string lower. Later your thumb can come over the edge of the neck and touch it.'
    : `String ${string} should be silent. Begin your strum one string lower.`;
}
