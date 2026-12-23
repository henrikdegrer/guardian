// The new thing of today: one card at a time, or one mistake and how to get rid of it.
import { useState } from 'react';
import { Picture, wordsOf } from './Picture';
import { currentStep, road } from '../plan';
import { stepOf, useStage, type Act, type Stage } from './stage';

/** At the piano: what is explained belongs to a question of an earlier step that was still open. */
function openQuestion(stage: Stage, id: string): string {
  const { instrument, steps, progress } = stage;
  const step = currentStep(steps, progress, stage.now());
  return instrument === 'piano' && progress.gaps[id] && step?.id !== id ? `This belongs to the question that is still open from step ${road(steps, stage.now(), progress).findIndex((s) => s.id === id) + 1}. ` : '';
}

export function CardPart({ step: id, points, then }: { step: string; points: number[]; then: string }) {
  const stage = useStage();
  const step = stepOf(stage, id);
  const [at, setAt] = useState(0);
  const [, again] = useState(0);
  const point = step.points[points[at]] ?? step.points[0];
  const side: Act[] = at > 0 ? [{ text: 'Back', go: () => setAt(at - 1) }] : [];
  return (
    <stage.Screen
      title={point.title}
      say={point.show ? `${openQuestion(stage, id)}${wordsOf(point)}` : openQuestion(stage, id)}
      main={at < points.length - 1 ? { text: `Next: ${step.points[points[at + 1]].title}`, sign: 'next', go: () => setAt(at + 1) } : { text: then, sign: 'next', go: stage.next }}
      side={side}
    >
      {point.show ? <Picture key={points[at]} show={point.show} onChoose={() => again((n) => n + 1)} /> : <p className="ls-words">{wordsOf(point)}</p>}
    </stage.Screen>
  );
}

export function WatchPart({ step: id, mistake, then }: { step: string; mistake: number; then: string }) {
  const stage = useStage();
  const step = stepOf(stage, id);
  const { mistake: name, notice, fix, show } = step.mistakes[mistake] ?? step.mistakes[0];
  // Hands and two staves need height. On a low page they stand beside the words.
  const tall = stage.instrument === 'piano' && show && ('art' in show || ('staff' in show && show.staff.r && show.staff.l));
  return (
    <stage.Screen
      title={name.replace(/[.]$/, '')}
      say={<>{openQuestion(stage, id)}This happens to many players. {notice}</>}
      main={{ text: then, sign: 'next', go: stage.next }}
    >
      <div className={`ls-watch${tall ? ' tall' : ''}`}>
        {show && <Picture show={show} />}
        <p><b>What helps:</b> {fix}</p>
      </div>
    </stage.Screen>
  );
}
