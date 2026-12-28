// The new thing of today: one card at a time, or one mistake and how to get rid of it.
import { useState } from 'react';
import { useCalm } from './Moving';
import { Picture, isOneDrawing, wordsOf } from './Picture';
import { currentStep, road } from '../plan';
import { stepOf, useStage, type Act, type Stage } from './stage';

/** The number the step has on the Road, or 0 when it is not there. */
const numberOf = ({ steps, progress, now }: Stage, id: string): number => road(steps, now(), progress).findIndex((step) => step.id === id) + 1;

/** What comes back says first which step it is from, when that is not the one of today. */
function fromStep(stage: Stage, id: string): string {
  const n = numberOf(stage, id);
  return n && currentStep(stage.steps, stage.progress, stage.now())?.id !== id ? `From step ${n}. ` : '';
}

/** At the piano: what is explained belongs to a question of an earlier step that was still open. */
function openQuestion(stage: Stage, id: string): string {
  const { instrument, steps, progress } = stage;
  const step = currentStep(steps, progress, stage.now());
  return instrument === 'piano' && progress.gaps[id] && step?.id !== id ? `This belongs to the question that is still open from step ${numberOf(stage, id)}. ` : '';
}

/** One card after the other. With `back` it is one that is worth another look. */
export function CardPart({ step: id, points, back, then }: { step: string; points: number[]; back?: boolean; then: string }) {
  const stage = useStage();
  const step = stepOf(stage, id);
  const from = back ? fromStep(stage, id) : openQuestion(stage, id);
  const [at, setAt] = useState(0);
  const [, again] = useState(0);
  const point = step.points[points[at]] ?? step.points[0];
  const side: Act[] = at > 0 ? [{ text: 'Back', go: () => setAt(at - 1) }] : [];
  return (
    <stage.Screen
      title={point.title}
      say={point.show ? `${from}${wordsOf(point)}` : from}
      main={at < points.length - 1 ? { text: `Next: ${step.points[points[at + 1]].title}`, sign: 'next', go: () => setAt(at + 1) } : { text: then, sign: 'next', go: stage.next }}
      side={side}
    >
      {point.show ? <Picture key={points[at]} show={point.show} onChoose={() => again((n) => n + 1)} /> : <p className="ls-words">{wordsOf(point)}</p>}
    </stage.Screen>
  );
}

/** One mistake. An old habit says first which step it is from. */
export function WatchPart({ step: id, mistake, old, then }: { step: string; mistake: number; old?: boolean; then: string }) {
  const stage = useStage();
  const from = old ? fromStep(stage, id) : openQuestion(stage, id);
  const step = stepOf(stage, id);
  const { mistake: name, notice, fix, show } = step.mistakes[mistake] ?? step.mistakes[0];
  // Hands and two staves need height. On a low page they stand beside the words, and one drawing alone does so on every page
  // that is wider than high.
  const tall = show && ('art' in show || ('staff' in show && show.staff.r && show.staff.l));
  const beside = isOneDrawing(show, useCalm());
  return (
    <stage.Screen
      title={name.replace(/[.]$/, '')}
      say={<>{from}This happens to many players. {notice}</>}
      main={{ text: then, sign: 'next', go: stage.next }}
    >
      <div className={`ls-watch${tall ? ' tall' : ''}${beside ? ' beside' : ''}`}>
        {show && <Picture show={show} />}
        <p><b>What helps:</b> {fix}</p>
      </div>
    </stage.Screen>
  );
}
