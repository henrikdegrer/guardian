// What stands below the page while the music plays: one thin line that says how far it is, and the pause sign.
import type { Music } from '../music/useMusic';

/** The minutes of an exercise, in seconds. */
export interface Minutes { all: number; left: number }

/** Blue marks the bars that repeat, but only a part of the piece: when all of it goes round, there is nothing to tell apart. */
const looped = ({ piece, loop }: Music, bar: number) => !!loop && !(loop.a === 0 && loop.b === piece.bars - 1) && bar >= loop.a && bar <= loop.b;
export const look = (music: Music, bar: number) => `${bar < music.bar ? 'past' : bar === music.bar ? 'here' : ''}${looped(music, bar) ? ' looped' : ''}`;

/** For reading only: the bars of the piece, or the minutes of an exercise, which goes round until they are over. */
export function Thread({ music, minutes }: { music: Music; minutes?: Minutes }) {
  if (minutes) return <div className="bp-thread"><span className="bp-time"><i style={{ width: `${100 * (1 - minutes.left / minutes.all)}%` }} /></span></div>;
  return (
    <div className="bp-thread" role="img" aria-label={`Bar ${music.bar + 1} of ${music.piece.bars}`}>
      {music.piece.harmony.map((_, i) => <i key={i} className={look(music, i)} />)}
    </div>
  );
}

export const PauseSign = ({ onPause }: { onPause: () => void }) => <button type="button" className="bp-pause" data-do="play" aria-label="Pause" onClick={onPause}><i /><i /></button>;
