// What stands below the page while the music plays: one thin line that says how far it is, and the pause sign.
import type { Music } from '../music/useMusic';

/** Blue marks the bars that repeat, but only a part of the piece: when all of it goes round, there is nothing to tell apart. */
const looped = ({ piece, loop }: Music, bar: number) => !!loop && !(loop.a === 0 && loop.b === piece.bars - 1) && bar >= loop.a && bar <= loop.b;
export const look = (music: Music, bar: number) => `${bar < music.bar ? 'past' : bar === music.bar ? 'here' : ''}${looped(music, bar) ? ' looped' : ''}`;

/** For reading only: the bars of the piece. */
export function Thread({ music }: { music: Music }) {
  return (
    <div className="bp-thread" role="img" aria-label={`Bar ${music.bar + 1} of ${music.piece.bars}`}>
      {music.piece.harmony.map((_, i) => <i key={i} className={look(music, i)} />)}
    </div>
  );
}

export const PauseSign = ({ onPause }: { onPause: () => void }) => <button type="button" className="bp-pause" data-do="play" aria-label="Pause" onClick={onPause}><i /><i /></button>;
