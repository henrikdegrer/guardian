// The start screen: one card that says what today is about, one amber button, and below it three songs that start at once.
import { useMemo } from 'react';
import { currentStep, road, stillFinding, type Block } from '../lessons/plan';
import type { Step } from '../lessons/types';
import { GOAL } from '../lessons/views/Ends';
import { PARTS } from '../lessons/views/Session';
import { sessionsOn, type Progress } from '../lib/progress';
import type { AnyPiece } from '../music/piece';
import type { Song } from '../types';
import { BeginButton, thisWeek, waiting } from './Begin';
import { Three } from './Three';
import { Top, type TopProps } from './Top';
import { Week, weekWords } from './Week';
import { goalOf } from './road';
import type { Offer } from './songs';

export interface TodayProps {
  top: TopProps;
  steps: Step[];
  songs: Song[];
  progress: Progress;
  offers: Offer[];
  now: number;
  onStart: (length: 'long' | 'short', goOn: boolean) => void;
  onSong: (piece: AnyPiece) => void;
}

/** The parts of a session with their minutes. Blocks of the same part count as one. */
function partsOf(blocks: Block[]): { part: Block['part']; minutes: number; last: number }[] {
  const out: { part: Block['part']; minutes: number; last: number }[] = [];
  blocks.forEach((block, i) => {
    if (block.kind === 'end') return;
    const before = out[out.length - 1];
    if (before?.part === block.part) { before.minutes += block.minutes; before.last = i; }
    else out.push({ part: block.part, minutes: block.minutes, last: i });
  });
  return out;
}

const WEEK = 7 * 86_400_000;

/** What this session is about: the step of today, and three evenings that are about something else. */
function about(step: Step | undefined, blocks: Block[], progress: Progress, now: number): { title: string; say: string } {
  const last = progress.sessions.at(-1);
  if (last && blocks.some((block) => block.kind === 'old' && block.away)) {
    const weeks = Math.floor((now - last.at) / WEEK);
    return { title: 'Songs you know first', say: `Your last session was ${weeks < 2 ? 'more than a week' : weeks < 9 ? `${weeks} weeks` : 'some months'} ago. Today begins with songs you have played before.` };
  }
  if (!step) return { title: 'Songs you can play', say: 'You have finished the road. Every session brings back songs that you have not played for a while.' };
  // Not when the checks of this session are over, or when the player has chosen the step.
  if (stillFinding(step, progress) && progress.chosen !== step.id && blocks.some((block) => block.kind === 'check' && !block.items)) return { title: 'Find your place', say: 'A few quick checks show where on the road you begin. What you know already is skipped.' };
  return { title: step.title, say: goalOf(step, false) };
}

export function Today({ top, steps, songs, progress, offers, now, onStart, onSong }: TodayProps) {
  const session = useMemo(() => waiting(steps, songs, progress, now), [steps, songs, progress, now]);
  const step = currentStep(steps, progress, now);
  const parts = partsOf(session.blocks);
  const done = thisWeek(steps, progress, now);
  const onRoad = road(steps, now, progress);
  const { title, say } = about(step, session.blocks.slice(session.index), progress, now);
  // Five minutes only repeat, so there has to be something to repeat.
  const short = progress.sessions.length > 0 && (!step || (progress.cards[step.id] ?? 0) > 0 || sessionsOn(progress, step.id) > 0);
  return (
    <main className="bp-place bp-today">
      <Top {...top} />
      <section className="bp-card" aria-label="Today">
        <p className="bp-small"><span>{step ? `Step ${onRoad.indexOf(step) + 1} of ${onRoad.length}` : `All ${onRoad.length} steps are done`}</span><span className="week">{weekWords(done, GOAL)}<Week done={done} goal={GOAL} /></span></p>
        <h1>{title}</h1>
        <p className="bp-say">{say}</p>
        <ol className="bp-plan" aria-label="The parts of today">
          {parts.map((p, i) => <li key={i} style={{ flexGrow: p.minutes }} className={p.last < session.index ? 'past' : ''}><i />{PARTS[p.part]}</li>)}
        </ol>
        <div className="bp-begin">
          {session.kept
            ? <button type="button" className="bp-quiet outline" data-do="anew" onClick={() => onStart('long', false)}>From the beginning</button>
            : short && <button type="button" className="bp-quiet outline two" data-do="short" onClick={() => onStart('short', false)}>Only 5 minutes<small>one exercise and a song</small></button>}
          <BeginButton session={session} onClick={() => onStart('long', session.kept)} />
        </div>
      </section>
      <Three offers={offers} onSong={onSong} />
    </main>
  );
}
