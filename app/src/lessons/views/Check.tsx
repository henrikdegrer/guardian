// The quick checks: something to do, then questions to answer with yes or not yet.
import { useMemo, useState, type ReactNode } from 'react';
import { lastOf, pairName } from '../../lib/progress';
import { counted, judge, longEnough, stepAfter, toTry } from '../plan';
import type { CheckItem, Exercise, Show, Step } from '../types';
import { Questions } from './answers';
import { Picture } from './Picture';
import { SongPlay } from './Song';
import { stepOf, useStage } from './stage';
import { Tool } from './tools';

/** What the tools of a check are called on their button. */
function toolName(tool: Exercise): string {
  switch (tool.kind) {
    case 'changes': return 'a minute of changes';
    case 'strum': return 'a minute of strumming';
    case 'click': return 'a minute with the click';
    case 'strings': return 'string by string';
    case 'loop': return 'the bars once';
    case 'song': return tool.minutes === 1 ? 'a minute of the song' : `${tool.minutes} minutes of the song`;
    default: return 'try it';
  }
}

/** Something to look at before a check: its own picture, the chords of its first exercise, or what belongs to a question. */
function pictureOf(step: Step, tools: Exercise[], asks: CheckItem[]): Show | undefined {
  const [tool] = tools;
  if (tool?.kind === 'changes') return { chords: tool.pairs[0], way: true };
  if (tool?.kind === 'strings') return { chords: tool.chords };
  if (tool?.kind === 'strum') return { strum: [{ marks: tool.marks, beats: tool.beats }] };
  return asks.map((ask) => (ask.card !== undefined ? step.points[ask.card] : ask.fix !== undefined ? step.mistakes[ask.fix] : undefined)?.show).find((show) => show && !('say' in show));
}

/** The numbers the player has just counted, so that nobody has to remember them. */
function countsOf(tools: Exercise[], stage: ReturnType<typeof useStage>, since: number): string {
  const pairs = tools.flatMap((tool) => (tool.kind === 'changes' ? tool.pairs : []));
  const counted = pairs.flatMap(([a, b]) => {
    const list = stage.progress.changes[pairName(a, b)];
    const last = list?.[list.length - 1];
    return last && last.at >= since ? [`${lastOf(list)} with ${a} and ${b}`] : [];
  });
  return counted.length ? `You counted ${counted.join(', ')}.` : '';
}

export interface CheckPartProps {
  step: string;
  /** Only these questions. */
  items?: number[];
  /** A finished step comes back, to see whether it stayed. */
  review?: boolean;
  then: string;
  onAnswers: (yes: boolean[]) => void;
  onLesson: () => void;
}

export function CheckPart({ step: id, items, review = false, then, onAnswers, onLesson }: CheckPartProps) {
  const stage = useStage();
  const step = stepOf(stage, id);
  const { check } = step;
  const asks = (items ?? check.items.map((_, i) => i)).map((i) => check.items[i]);
  const { task, read, tools } = useMemo(() => toTry(step, items), [step, items]);
  const [since] = useState(stage.now);
  /** -1 the task, then one tool after the other, then the questions, then what follows from them. */
  const [at, setAt] = useState(-1);
  const [given, setGiven] = useState<(boolean | null)[]>(asks.map(() => null));
  const [verdict, setVerdict] = useState<boolean[] | null>(null);
  const known = asks.map((ask) => counted(ask.ask, tools, stage.progress, since, review));
  const answers = given.map((answer, i) => answer ?? known[i]);

  const tool = tools[at];
  if (tool) {
    const after = () => setAt(at + 1);
    const more = at + 1 < tools.length ? `Next: ${toolName(tools[at + 1])}` : 'Go on';
    if (tool.kind === 'song') return <SongPlay key={at} entry={tool.song} click={tool.click} then={more} done={after} quiet />;
    // A chord picked string by string gets all five tries, because the question afterwards asks for them.
    return <Tool key={at} exercise={tool} title={step.title} once={tool.kind !== 'strings'} last={null} done={after} then={more} />;
  }
  if (at === -1) {
    const show = (!items && check.show) || pictureOf(step, tools, asks);
    const title = review ? 'Still there?' : items ? 'Once more, a week later' : 'Can you do this already?';
    const say = items
      ? <>This belongs to step {stage.steps.indexOf(step) + 1}, “{step.title}”. {task || `Try it once${tools.length ? '' : ' with your guitar'}.`} Then answer: {asks.map((ask) => ask.ask).join(' ')}</>
      : <>{task}{read && <q className="ls-read">{read}</q>}</>;
    return (
      <stage.Screen
        title={title} say={say}
        main={tools.length ? { text: `Start: ${toolName(tools[0])}`, sign: 'play', go: () => setAt(0) } : { text: 'I have tried it', sign: 'done', go: () => setAt(tools.length) }}
        side={items ? [{ text: 'Not today', go: stage.next }] : [{ text: 'Take the lesson instead', go: onLesson }]}
      >
        {show ? <Picture show={show} /> : <p className="ls-middle ls-quiet">{`Step ${stage.steps.indexOf(step) + 1}: ${step.title}`}</p>}
      </stage.Screen>
    );
  }
  // When the numbers say it all there is nothing left to ask.
  const result = verdict ?? (known.every((answer) => answer !== null) ? known.map((answer) => answer === true) : null);
  if (!result) {
    const open = answers.some((answer) => answer === null);
    return (
      <stage.Screen
        title="How did it go?"
        say={countsOf(tools, stage, since) || 'Only you can tell. Nobody else sees this.'}
        main={{ text: 'Done', sign: 'done', off: open, go: () => setVerdict(answers.map((answer) => answer === true)) }}
      >
        <Questions asks={asks} answers={answers} onAnswer={(i, yes) => setGiven(given.map((answer, k) => (k === i ? yes : answer)))} />
      </stage.Screen>
    );
  }
  return <Outcome step={step} yes={result} items={items} review={review} then={then} onAnswers={onAnswers} />;
}

/** What the answers mean, and what comes next because of them. */
function Outcome({ step, yes, items, review, then, onAnswers }: { step: Step; yes: boolean[]; items?: number[]; review: boolean; then: string; onAnswers: (yes: boolean[]) => void }) {
  const stage = useStage();
  const all = yes.every(Boolean);
  const missing = yes.flatMap((answer, i) => (answer ? [] : [step.check.items[items ? items[i] : i]]));
  const later = stepAfter(stage.steps, step, stage.progress, stage.now());
  let title: string;
  let say: ReactNode;
  if (review) [title, say] = all ? ['It is still there', 'Then it comes back only in some weeks.'] : ['It has faded a little', 'That happens. It comes back in a week, and you lose nothing.'];
  else if (items) [title, say] = all ? ['Now you have it', 'The step is complete.'] : ['Not quite yet', 'One more week with a minute of it in every session. After that the later steps keep training it anyway.'];
  else {
    const verdict = judge(yes);
    if (verdict === 'known') [title, say] = ['You know this already', later ? `So the next step is “${later.title}”.` : 'That was the last step of the road.'];
    else if (verdict === 'nearly') [title, say] = ['Nearly all of it', `The next step can begin. Beside it you work for a week on what was missing: ${missing.map((item) => fixOf(step, item)).join(' ')}`];
    else [title, say] = ['This step is for you', `${step.goal} It takes about ${step.sessions} sessions.`];
  }
  return (
    <stage.Screen title={title} say={say} main={{ text: then, sign: 'next', go: () => onAnswers(yes) }}>
      <ul className="ls-verdict">{yes.map((answer, i) => <li key={i} className={answer ? 'yes' : 'no'}><i aria-hidden="true" />{step.check.items[items ? items[i] : i].ask}<span className="hidden">{answer ? ' Yes' : ' Not yet'}</span></li>)}</ul>
    </stage.Screen>
  );
}

/** The name of the card or of the mistake that belongs to a question. */
const fixOf = (step: Step, item: { card?: number; fix?: number }): string =>
  item.card !== undefined ? `${step.points[item.card].title.replace(/[.]$/, '')}.` : item.fix !== undefined ? step.mistakes[item.fix].mistake : '';

/** Is it good enough to go on? These questions ask for less than the check, and the player decides. */
export function EnoughPart({ step: id, onDecide }: { step: string; onDecide: (goOn: boolean) => void }) {
  const stage = useStage();
  const step = stepOf(stage, id);
  const [answers, setAnswers] = useState<(boolean | null)[]>(step.enough.map(() => null));
  const open = answers.some((answer) => answer === null);
  const all = answers.every((answer) => answer === true);
  const long = longEnough(step, stage.progress);
  const later = stepAfter(stage.steps, step, stage.progress, stage.now());
  const goOn = { text: later ? `Go on to “${later.title}”` : 'The step is finished', sign: 'next' as const, off: open, go: () => onDecide(true) };
  const stay = { text: open ? 'Stay with this step' : all ? 'Stay a little longer' : 'Stay with this step', go: () => onDecide(false) };
  const suggest = open || all || long;
  return (
    <stage.Screen
      title="Good enough to go on?"
      say={!open && !all && long ? 'You have worked on this for a good while. Go on: the next songs keep training it, and it grows on its own.' : 'It need not be perfect. What is there now keeps growing in the next steps.'}
      main={suggest ? goOn : { ...stay, sign: 'next' }}
      side={suggest ? [stay] : [{ ...goOn, sign: undefined, text: 'Go on anyway' }]}
    >
      <Questions asks={step.enough.map((ask) => ({ ask }))} answers={answers} onAnswer={(i, yes) => setAnswers(answers.map((answer, k) => (k === i ? yes : answer)))} />
    </stage.Screen>
  );
}
