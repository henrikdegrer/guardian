// Piano music as written notes. A row is one line of music. The drawing itself is in ../piano/staff.ts.
import { drawStaff, type Drawn } from '../piano/staff';
import '../piano/stand.css';
import type { PianoPiece, Sound } from './piece';

export { drawStaff, type Drawn };

/** A place to draw a row that nobody sees. */
function hidden(width: number): HTMLElement {
  const probe = document.createElement('div');
  probe.style.cssText = `position:absolute;left:0;top:0;visibility:hidden;width:${width}px`;
  document.body.append(probe);
  return probe;
}

/** Notes that follow each other almost touch: they are less than one and a half heads apart. A head is 1.25 spaces wide, and four spaces are 31 pixels high at scale 1. */
export function pressed(piece: PianoPiece, level: number, sounds: Sound[], [from, to]: [number, number], width: number, scale: number, numbers: number): boolean {
  const probe = hidden(width);
  const { places } = drawStaff(probe, piece, level, sounds, from, to, { width, scale, numbers });
  probe.remove();
  return places.some(({ at, x }, i) => i > 0 && at > places[i - 1].at && x - places[i - 1].x < 1.5 * 1.25 * (31 / 4) * scale);
}

/** The largest scale at which every row still fits: no crowded words, and no row taller than `tallest`. */
export function fitStaves(piece: PianoPiece, level: number, sounds: Sound[], rows: [number, number][], width: number, tallest: number, { words = true, most = 3.2, least = 0.9, numbers = 0 } = {}): number {
  const probe = hidden(width);
  let scale = most;
  try {
    for (const [from, to] of rows) {
      for (;;) {
        const drawn = drawStaff(probe, piece, level, sounds, from, to, { width, scale, words, numbers });
        if (scale <= least) break;
        const over = drawn.height / tallest;
        if (over > 1.001) scale = Math.max(least, scale / Math.max(1.02, over));
        else if (drawn.crowded) scale = Math.max(least, scale * 0.94);
        else break;
      }
    }
  } finally {
    probe.remove();
  }
  return scale;
}
