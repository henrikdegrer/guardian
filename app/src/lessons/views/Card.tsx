// The new thing of today: one card at a time, or one mistake and how to get rid of it.
import { useState } from 'react';
import { Picture, wordsOf } from './Picture';
import { stepOf, useStage, type Act } from './stage';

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
      say={point.show && wordsOf(point)}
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
  return (
    <stage.Screen
      title={name.replace(/[.]$/, '')}
      say={<>This happens to many players. {notice}</>}
      main={{ text: then, sign: 'next', go: stage.next }}
    >
      <div className="ls-watch">
        {show && <Picture show={show} />}
        <p><b>What helps:</b> {fix}</p>
      </div>
    </stage.Screen>
  );
}
