// The very first screen: two doors, one for each kind of player. Whoever has songs of their own already finds them here too.
import { NextIcon } from '../music/icons';
import type { AnyPiece } from '../music/piece';
import { Three } from './Three';
import { Top, type TopProps } from './Top';
import type { Offer } from './songs';

export interface FirstProps {
  top: TopProps;
  /** How many songs of their own the player has. */
  own: number;
  offers: Offer[];
  onStart: (start: 'nothing' | 'finding') => void;
  onSong: (piece: AnyPiece) => void;
}

export function First({ top, own, offers, onStart, onSong }: FirstProps) {
  return (
    <main className="bp-place bp-first">
      <Top {...top} />
      <section className="bp-card" aria-label="Where you begin">
        <h1>Where do you begin?</h1>
        <p className="bp-say">{own > 0 && <>There are lessons now. {own === 1 ? 'Your own song is' : `Your ${own} own songs are`} still here, under Songs.<br /></>}You need a chair without arms, a pick and a tuner: a small clip, or a free app on your phone.</p>
        <div className="bp-doors">
          <button type="button" data-do="new" onClick={() => onStart('nothing')}><b>I am new</b><span>You learn to sit, tune and play. The first evening ends with a tune.</span><NextIcon size={34} /></button>
          <button type="button" data-do="plays" onClick={() => onStart('finding')}><b>I already play a little</b><span>A few quick checks find your place on the road. What you know is skipped.</span><NextIcon size={34} /></button>
        </div>
      </section>
      {own > 0 && <Three offers={offers} onSong={onSong} />}
    </main>
  );
}
