// The very first screen: two doors, one for each kind of player.
import { NextIcon } from '../music/icons';
import { Top, type TopProps } from './Top';

export function First({ top, onStart }: { top: TopProps; onStart: (start: 'nothing' | 'finding') => void }) {
  return (
    <main className="bp-place bp-first">
      <Top {...top} />
      <section className="bp-card" aria-label="Where you begin">
        <h1>Where do you begin?</h1>
        <p className="bp-say">You need a chair without arms, a pick and a tuner: a small clip, or a free app on your phone.</p>
        <div className="bp-doors">
          <button type="button" data-do="new" onClick={() => onStart('nothing')}><b>I am new</b><span>The first evening ends with a tune.</span><NextIcon size={34} /></button>
          <button type="button" data-do="plays" onClick={() => onStart('finding')}><b>I already play a little</b><span>A few quick checks find your place on the road. What you know is skipped.</span><NextIcon size={34} /></button>
        </div>
      </section>
    </main>
  );
}
