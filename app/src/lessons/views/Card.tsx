// The new thing of today: one card at a time, or one mistake and how to get rid of it.
import { useState } from 'react';
import { Picture, wordsOf } from './Picture';
import { stepOf, useStage, type Act } from './stage';

export function CardPart({ step: id, points }: { step: string; points: number[] }) {
  const stage = useStage();
  const step = stepOf(stage, id);
  const [at, setAt] = useState(0);
  const [, again] = useState(0);
  const point = step.points[points[at]] ?? step.points[0];
  const side: Act[] = at > 0 ? [{ text: 'Back', go: () => setAt(at - 1) }] : [];
  return (
    <stage.Screen
      title={point.title}
      say={wordsOf(point)}
      main={{ text: at < points.length - 1 ? `Next: ${step.points[points[at + 1]].title}` : 'Got it', sign: 'next', go: () => (at < points.length - 1 ? setAt(at + 1) : stage.next()) }}
      side={side}
    >
      {point.show && <Picture key={points[at]} show={point.show} onChoose={() => again((n) => n + 1)} />}
    </stage.Screen>
  );
}

export function WatchPart({ step: id, mistake }: { step: string; mistake: number }) {
  const stage = useStage();
  const step = stepOf(stage, id);
  const { mistake: name, notice, fix, show } = step.mistakes[mistake] ?? step.mistakes[0];
  return (
    <stage.Screen
      title={name}
      say={<><b>How you notice:</b> {notice} <b>What helps:</b> {fix}</>}
      main={{ text: 'Got it', sign: 'next', go: stage.next }}
    >
      {show && <Picture show={show} />}
    </stage.Screen>
  );
}
