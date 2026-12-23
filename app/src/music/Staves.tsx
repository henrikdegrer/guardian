// Piano music as written notes. A row is one line of music. The drawing itself is in ../piano/staff.ts.
import { drawStaff, type Drawn } from '../piano/staff';
import '../piano/stand.css';
import type { PianoPiece, Sound } from './piece';

export { drawStaff, type Drawn };

/** The largest scale at which every row still fits: no crowded words, and no row taller than `tallest`. */
export function fitStaves(piece: PianoPiece, level: number, sounds: Sound[], rows: [number, number][], width: number, tallest: number, { words = true, most = 3.2, least = 0.9 } = {}): number {
  const probe = document.createElement('div');
  probe.style.cssText = `position:absolute;left:0;top:0;visibility:hidden;width:${width}px`;
  document.body.append(probe);
  let scale = most;
  try {
    for (const [from, to] of rows) {
      for (;;) {
        const drawn = drawStaff(probe, piece, level, sounds, from, to, { width, scale, words });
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
