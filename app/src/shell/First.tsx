// The very first screen: two doors, one for each kind of player. Whoever has songs of their own already finds them here too.
import { NextIcon } from '../music/icons';
import type { AnyPiece, Instrument } from '../music/piece';
import { Three } from './Three';
import { Top, type TopProps } from './Top';
import type { Offer } from './songs';

export interface FirstProps {
  instrument: Instrument;
  top: TopProps;
  /** How many songs of their own the player has. */
  own: number;
  offers: Offer[];
  /** The door for someone who is new: the first session begins. */
  onStart: () => void;
  /** The door for someone who plays already: the tiles come first, and then the first session. */
  onPlace: () => void;
  onSong: (piece: AnyPiece) => void;
}

/** What the player needs, and what the first evening brings. */
const WORDS = {
  guitar: { need: 'You need a chair without arms, a pick and a tuner: a small clip, or a free app on your phone.', fresh: 'You learn to sit, tune and play. The first evening ends with a tune.' },
  piano: { need: 'You need a bench or a firm chair. Your elbows should be as high as the keys.', fresh: 'You learn to sit, find the keys and play. The first evening ends with a tune.' },
};

export function First({ instrument, top, own, offers, onStart, onPlace, onSong }: FirstProps) {
  return (
    <main className="bp-place bp-first">
      <Top {...top} />
      <section className="bp-card" aria-label="Where you begin">
        <h1>Where do you begin?</h1>
        <p className="bp-say">{own > 0 && <>{instrument === 'guitar' && 'There are lessons now. '}{own === 1 ? 'Your own song is' : `Your ${own} own songs are`}{instrument === 'guitar' && ' still here,'} under Songs.<br /></>}{WORDS[instrument].need}</p>
        <div className="bp-doors">
          <button type="button" data-do="new" onClick={onStart}><b>I am new</b><span>{WORDS[instrument].fresh}</span><NextIcon size={34} /></button>
          <button type="button" data-do="plays" onClick={onPlace}><b>I already play a little</b><span>You say what you can play already. A few quick questions and checks find your place on the road.</span><NextIcon size={34} /></button>
        </div>
      </section>
      {own > 0 && <Three offers={offers} onSong={onSong} />}
    </main>
  );
}
