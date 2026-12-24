// The page before a skip: what the player leaves out, where they land, and the stops of the road to land somewhere else.
// Nothing is stored here. The skip is made by the one button that says where it leads.
import { useMemo, useState } from 'react';
import { road } from '../lessons/plan';
import type { Step } from '../lessons/types';
import { isLeftOut, sessionsOn, type Progress } from '../lib/progress';
import { CheckIcon, PassedIcon } from '../music/icons';
import { ChordBox } from '../music/Pictures';
import type { Lessons } from './Begin';
import { Top, type TopProps } from './Top';
import { comesBack, skipsFrom } from './move';
import { goalOf } from './road';

export interface SkipProps {
  top: TopProps;
  lessons: Lessons;
  progress: Progress;
  now: number;
  /** The step to land on when the page opens. The Road names one, Today takes the nearest. */
  to?: string;
  onSkip: (to: Step) => void;
  onBack: () => void;
  /** To the tiles. The page says where it would have landed, so that "Back" from there finds it as it was. */
  onPlace: (to: Step) => void;
}

/** With more steps than this the list of what is left out stands in two columns. */
const ONE_COLUMN = 7;

/** More songs than this do not fit in the lines a step has: the first three are named and the rest are counted. */
const SONGS_NAMED = 4;
const songsOf = (titles: string[]) => (titles.length > SONGS_NAMED ? `${titles.slice(0, SONGS_NAMED - 1).join(', ')} and ${titles.length - SONGS_NAMED + 1} more` : titles.join(', '));

/** A second shape of a chord, like "G small", is no new name. */
const chordsOf = (step: Step): string[] => [...new Set(step.chords.map((name) => name.split(' ')[0]))];
const newChords = (chords: string[]) => `New ${chords.length === 1 ? 'chord' : 'chords'}`;
/** "step 9 comes", "steps 9 and 10 come", "steps 9 to 12 come". */
const stepsCome = (numbers: number[]) =>
  (numbers.length === 1 ? `Step ${numbers[0]} comes` : numbers.length === 2 ? `Steps ${numbers[0]} and ${numbers[1]} come` : `Steps ${numbers[0]} to ${numbers.at(-1)} come`);

export function SkipAhead({ top, lessons, progress, now, to, onSkip, onBack, onPlace }: SkipProps) {
  const { instrument, steps, songs } = lessons;
  const skips = useMemo(() => skipsFrom(lessons, progress, now), [lessons, progress, now]);
  const [wanted, setWanted] = useState(to);
  const skip = skips.find((one) => one.to.id === wanted) ?? skips[0];
  const onRoad = road(steps, now, progress);
  if (!skip) {
    // The road has no later step to land on: there is nothing to skip.
    return (
      <main className="bp-place bp-move">
        <Top {...top} />
        <section className="bp-card" aria-label="Skip ahead">
          <h1>Nothing to skip</h1>
          <p className="bp-say">There is no later step on the road to land on.</p>
          <div className="bp-begin"><button type="button" className="bp-quiet outline" data-do="back" onClick={onBack}>Back</button></div>
        </section>
      </main>
    );
  }
  // The number of a step is the one it has on the road after the skip, so that Today shows the number this page names.
  const after = road(steps, now, skip.after);
  const numberOf = (s: Step) => (after.includes(s) ? after : onRoad).indexOf(s) + 1;
  const { out, given } = skip;
  const landing = skip.to;
  const titlesOf = (s: Step) => [...new Set(s.songs.map(({ id }) => id))].flatMap((id) => songs.find((song) => song.id === id)?.title ?? []);
  // A step that was begun earlier comes before the open steps that lie before it on the road. The page says so.
  const behind = onRoad.slice(0, onRoad.indexOf(landing)).filter((s) => !skip.after.done[s.id]);
  // A stop: where the skip lands, what it leaves out, what is left out or finished afterwards, a place to land on, or none.
  // A finished step the player is working on again is finished as before, so it has its tick.
  const stateOf = (s: Step) => (s === landing ? 'to' : out.includes(s) ? 'leave' : isLeftOut(skip.after, s.id) ? 'out' : skip.after.done[s.id] ? 'done' : 'open');
  const SAID = { to: ', you land here', leave: ', you leave it out', out: ', left out', done: ', done', open: '' };
  // A stop the skip passes keeps its number and can still be tapped, to land nearer.
  const canLand = (s: Step) => skips.some((other) => other.to === s);
  const one = out.length === 1 ? out[0] : undefined;
  const sessions = one ? sessionsOn(progress, one.id) : 0;
  return (
    <main className="bp-place bp-move">
      <Top {...top} />
      <section className="bp-card" aria-label="Skip ahead">
        <h1>Skip to step {numberOf(landing)}?</h1>
        <div className="halves" aria-live="polite">
          <div className={out.length > ONE_COLUMN ? 'wide' : ''}>
            <h2 className="bp-small">You leave out</h2>
            {one ? (
              <>
                <p className="name">Step {numberOf(one)} · {one.title}</p>
                {chordsOf(one).length > 0 && (
                  <div className="chords">
                    <p>{newChords(chordsOf(one))}: <b>{chordsOf(one).join(', ')}</b></p>
                    {instrument === 'guitar' && chordsOf(one).map((name) => <ChordBox key={name} name={name} size={84} title={chordsOf(one).length > 1} />)}
                  </div>
                )}
                {titlesOf(one).length > 0 && <p>Songs: {songsOf(titlesOf(one))}</p>}
                <p>{sessions > 0 ? `You did ${sessions} of about ${one.sessions} sessions` : `About ${one.sessions} sessions`}</p>
              </>
            ) : out.length > 0 ? (
              <ul className={out.length > ONE_COLUMN ? 'two' : ''}>
                {out.map((s) => <li key={s.id}><b>{numberOf(s)}</b> · {s.title}{chordsOf(s).length > 0 && <> · <span>{chordsOf(s).join(', ')}</span></>}</li>)}
              </ul>
            ) : <p className="name">No step</p>}
            {/* What was earned is never left out: the page must not name it so. */}
            {given.map((s) => <p key={s.id} className="given">You were working on step {numberOf(s)}, “{s.title}”, again. It is finished, as it was before.</p>)}
          </div>
          <div>
            <h2 className="bp-small">You land on</h2>
            <p className="name">Step {numberOf(landing)} · {landing.title}</p>
            <p>{goalOf(landing, false)}</p>
            {chordsOf(landing).length > 0 && <p>{newChords(chordsOf(landing))}: <b>{chordsOf(landing).join(', ')}</b></p>}
            {behind.length > 0 && <p>You have begun this step, so it comes first. {stepsCome(behind.map(numberOf))} after it.</p>}
          </div>
        </div>
        {skips.length > 1 && <p className="bp-small hint">Tap a later stop to land there.</p>}
        <ol className="stops" aria-label="Where to land">
          {onRoad.map((s) => {
            const state = stateOf(s);
            return (
              <li key={s.id} className={`${state}${canLand(s) ? ' can' : ''}`}>
                <button type="button" data-stop={s.id} disabled={!canLand(s)} aria-pressed={state === 'to'} aria-label={`Step ${numberOf(s)}, ${s.title}${SAID[state]}`} onClick={() => setWanted(s.id)}>
                  <i>{state === 'done' ? <CheckIcon size={20} strokeWidth={2.8} /> : state === 'out' ? <PassedIcon size={20} strokeWidth={2.4} /> : numberOf(s)}</i>
                </button>
              </li>
            );
          })}
        </ol>
        {out.length > 0 && <p className="bp-say">{out.length === 1 ? 'A step you leave out is not lost.' : 'Steps you leave out are not lost.'} {comesBack(out.length)} On the Road you can take {out.length === 1 ? 'it' : 'them'} after all.</p>}
        <div className="bp-begin">
          <button type="button" className="bp-quiet" data-do="place" onClick={() => onPlace(landing)}>Not sure where? Place me again</button>
          <button type="button" className="bp-quiet outline" data-do="back" onClick={onBack}>Back</button>
          <button type="button" className="bp-firm" data-do="skip" onClick={() => onSkip(landing)}>Skip to step {numberOf(landing)}</button>
        </div>
      </section>
    </main>
  );
}
