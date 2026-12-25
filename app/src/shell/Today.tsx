// The start screen: one card that says what today is about, one brass button, and below it three songs that start at once.
import { useMemo } from 'react';
import { currentStep, partName, road, stillFinding, type Block } from '../lessons/plan';
import type { Step } from '../lessons/types';
import { goalFor } from '../lib/goal';
import { isLeftOut, sessionsOn, type Progress } from '../lib/progress';
import type { AnyPiece } from '../music/piece';
import { BeginButton, thisWeek, waiting, type Lessons } from './Begin';
import { NextIcon } from '../music/icons';
import { Three } from './Three';
import { Top, type TopProps } from './Top';
import { Week, weekWords } from './Week';
import { skipsFrom } from './move';
import { goalOf } from './road';
import type { Offer } from './songs';

export interface TodayProps {
  top: TopProps;
  lessons: Lessons;
  progress: Progress;
  offers: Offer[];
  now: number;
  onStart: (length: 'long' | 'short', goOn: boolean) => void;
  onSong: (piece: AnyPiece) => void;
  /** Opens the page before a skip. */
  onSkip: () => void;
  /** Opens the tiles of "Place me again". */
  onPlace: () => void;
  /** Opens the player's own numbers over the weeks. */
  onSoFar: () => void;
  /** The last skip or placement can still be taken back: the words for it. */
  back?: string;
  onBack: () => void;
}

/** The parts of a session with their minutes. Blocks of the same part count as one. */
function partsOf(blocks: Block[]): { part: Block['part']; blocks: Block[]; minutes: number; last: number }[] {
  const out: ReturnType<typeof partsOf> = [];
  blocks.forEach((block, i) => {
    if (block.kind === 'end') return;
    const before = out[out.length - 1];
    if (before?.part === block.part) { before.blocks.push(block); before.minutes += block.minutes; before.last = i; }
    else out.push({ part: block.part, blocks: [block], minutes: block.minutes, last: i });
  });
  return out;
}

const WEEK = 7 * 86_400_000;

const FINDING = 'Find your place';

/** What this session is about: the step of today, and three evenings that are about something else. `out` steps of the road were left out. */
function about(step: Step | undefined, blocks: Block[], progress: Progress, now: number, out: number): { title: string; say: string } {
  const last = progress.sessions.at(-1);
  if (last && blocks.some((block) => block.kind === 'old' && block.away)) {
    // The same evening of the week is a whole week, also when it begins a little earlier than the last one ended.
    const weeks = Math.floor((now - last.at) / WEEK + 1 / 14);
    return { title: 'Songs you know first', say: `Your last session was ${weeks < 2 ? 'more than a week' : weeks < 9 ? `${weeks} weeks` : 'some months'} ago. Today begins with songs you have played before.` };
  }
  // A step that was left out was not played, so the road is not called finished because of it.
  if (!step && out) return { title: 'Songs you can play', say: `You are at the end of the road. ${out === 1 ? '1 step is left out. The Road shows it.' : `${out} steps are left out. The Road shows them.`}` };
  if (!step) return { title: 'Songs you can play', say: 'You have finished the road. Every session brings back songs that you have not played for a while.' };
  // Not when the checks of this session are over, or when the player has chosen the step.
  if (stillFinding(step, progress) && progress.chosen !== step.id && blocks.some((block) => block.kind === 'check' && !block.items && !block.leftOut)) return { title: FINDING, say: 'A few quick checks show where on the road you begin. What you know already gets its tick, and the road goes on.' };
  return { title: step.title, say: goalOf(step, false) };
}

export function Today({ top, lessons, progress, offers, now, onStart, onSong, onSkip, onPlace, onSoFar, back, onBack }: TodayProps) {
  const { steps } = lessons;
  const session = useMemo(() => waiting(lessons, progress, now), [lessons, progress, now]);
  const step = currentStep(steps, progress, now);
  const parts = partsOf(session.blocks);
  const done = thisWeek(lessons, progress, now);
  const goal = goalFor(lessons.instrument);
  const onRoad = road(steps, now, progress);
  const out = onRoad.filter((s) => isLeftOut(progress, s.id)).length;
  const { title, say } = about(step, session.blocks.slice(session.index), progress, now, out);
  // While the quick checks look for the place, one step at a time is the wrong tool: the tiles place the player in one go.
  const finding = title === FINDING;
  const canSkip = useMemo(() => !!step && skipsFrom(lessons, progress, now).length > 0, [lessons, progress, now]);
  // Five minutes only repeat, so there has to be something to repeat.
  const short = progress.sessions.length > 0 && (!step || (progress.cards[step.id] ?? 0) > 0 || sessionsOn(progress, step.id) > 0);
  return (
    <main className="bp-place bp-today">
      <Top {...top} />
      <section className="bp-card" aria-label="Today">
        <p className="bp-small">
          <span>{step ? `Step ${onRoad.indexOf(step) + 1} of ${onRoad.length}` : out ? `${onRoad.length - out} of ${onRoad.length} steps are done` : `All ${onRoad.length} steps are done`}</span>
          {finding ? <button type="button" className="bp-pill" data-do="place" onClick={onPlace}>Place me again</button> : canSkip && <button type="button" className="bp-pill" data-do="skip" onClick={onSkip}>Skip ahead</button>}
          {back && <button type="button" className="bp-pill" data-do="unmove" onClick={onBack}>{back}</button>}
          {/* The week is the door to "So far". Its words give way when two pills and long words meet on a small iPad. The dots stay and say the same. */}
          <button type="button" className="to-sofar" data-do="sofar" aria-label={`${weekWords(done, goal)}. So far`} onClick={onSoFar}><span className="week"><span>{weekWords(done, goal)}</span><Week done={done} goal={goal} /></span><NextIcon size={24} /></button>
        </p>
        <h1>{title}</h1>
        <p className="bp-say">{say}</p>
        <ol className="bp-plan" aria-label="The parts of today">
          {parts.map((p, i) => <li key={i} style={{ flexGrow: p.minutes }} className={p.last < session.index ? 'past' : ''}><i />{partName(p.part, p.blocks)}</li>)}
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
