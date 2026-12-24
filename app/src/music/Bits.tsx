// The count-in, which the stand and the lessons share.
import type { Music } from './useMusic';

/** Counting in: large numbers, out of the way of the first bar. The last bar before the music is brass. `--count` sets their size. */
export const CountIn = ({ music: { now, piece } }: { music: Music }) => (now?.counting ? <Count count={now.count} left={now.left} beats={piece.beats} /> : null);

/** The numbers of a count-in: `count` of `beats`, and how many beats are left until the first note. */
export function Count({ count, left, beats }: { count: number; left: number; beats: number }) {
  return (
    <div className={`count-in${left <= beats ? ' last' : ''}`} role="status" aria-label={`Counting in, ${count}`}>
      {Array.from({ length: beats }, (_, i) => <b key={i} className={count === i + 1 ? 'on' : ''}>{i + 1}</b>)}
    </div>
  );
}
