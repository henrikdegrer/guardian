// Which finger to look at when a string does not ring.
import type { Shape } from '../types';

export const stringNames: Record<number, string> = { 6: 'E', 5: 'A', 4: 'D', 3: 'G', 2: 'B', 1: 'E' };

/** The finger on a string, or null when the string is open or silent. */
const fingerOn = (shape: Shape, string: number): number | null => {
  const v = shape[string];
  return v && v !== 'x' && v[0] > 0 ? v[1] : null;
};
const fretOn = (shape: Shape, string: number): number => { const v = shape[string]; return v && v !== 'x' ? v[0] : 0; };

/**
 * A thud means that something touches the string, a buzz that it is held too far from the wire or too lightly. A finger
 * leans towards the thin strings, and its tip reaches too far towards the thick ones. A string that is held down can only
 * be deadened on the side that sounds, by a finger at a higher fret.
 */
export function guilty(shape: Shape, string: number): { fingers: number[]; thud: string; buzz: string } {
  const own = fingerOn(shape, string);
  const thicker = string < 6 ? fingerOn(shape, string + 1) : null;
  const thinner = string > 1 ? fingerOn(shape, string - 1) : null;
  if (own !== null) {
    const leans = thicker !== null && thicker !== own && fretOn(shape, string + 1) > fretOn(shape, string) ? thicker : null;
    if (own === thicker || own === thinner) {
      return {
        fingers: leans ? [own, leans] : [own],
        thud: `Look at finger ${own}. It holds two strings, and this one may lie in the fold of a joint. Pull the finger back a few millimetres and roll it a little onto the side next to your thumb.${leans ? ` Still a thud? Then finger ${leans} leans against this string. Stand it on its tip.` : ''}`,
        buzz: `Look at finger ${own}. Bring it close to the wire and roll it a little onto the side next to your thumb. Let the weight of your arm pull. Do not squeeze with the thumb.`,
      };
    }
    const again = `Set it down again just behind the wire, on its tip.`;
    return {
      fingers: leans ? [leans, own] : [own],
      thud: leans
        ? `Look at finger ${leans}. It probably leans against this string. Curve it more, so that it stands on its tip. Still a thud? Then lift finger ${own} and set it down again just behind the wire.`
        : `Look at finger ${own}. It may lie on top of the wire, or not press down far enough. ${again}`,
      buzz: `Look at finger ${own}. Slide it towards the wire until it almost touches it. Only if it still buzzes, press a little more.`,
    };
  }
  const beside = thicker ?? thinner;
  if (beside === null) {
    return {
      fingers: [],
      thud: string === 1
        ? 'No finger is next to this string, so it is the palm or the base of finger 1 that touches it. Bring your wrist a little forward and leave room under the neck.'
        : 'No finger is next to this string, so something else touches it, mostly the thumb or the palm. Leave a little room there.',
      buzz: 'An open string that buzzes is struck too hard, or something touches it lightly. Pick it softly once and see whether it stays.',
    };
  }
  if (thicker !== null) {
    return {
      fingers: [thicker],
      thud: `Look at finger ${thicker}. It leans against this open string. Curve it more, so that it comes down on its tip like a little hammer.`,
      buzz: `Look at finger ${thicker}. It touches this open string a little. Curve it more, or turn the guitar upright so that you see its front less.`,
    };
  }
  const back = `Move it a few millimetres towards the thin strings, onto the middle of string ${string - 1}.`;
  const thumb = string === 6 ? ' Not the finger? Then your thumb reaches over the edge of the neck. Let it sink a little.' : '';
  return {
    fingers: [thinner!],
    thud: `Look at finger ${thinner}. Its tip reaches too far and touches this open string. ${back}${thumb}`,
    buzz: `Look at finger ${thinner}. Its tip touches this open string a little. ${back}${thumb}`,
  };
}

/** A string that should be silent rings. Mostly the finger on the next string can touch it with its tip. */
export function silentHelp(shape: Shape, string: number): string {
  const next = string > 1 ? fingerOn(shape, string - 1) : null;
  if (next !== null) return `String ${string} should be silent. Let the tip of finger ${next} touch it lightly, without pressing it down.`;
  const first = [5, 4, 3, 2, 1].find((s) => s < string && shape[s] && shape[s] !== 'x') ?? string - 1;
  return `String ${string} should be silent. Begin your strum at string ${first}.${string === 6 && first === 5 ? ' Later the tip of your thumb can come over the edge of the neck and touch it.' : ''}`;
}
