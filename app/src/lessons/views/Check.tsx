// The quick checks: something to do, then questions to answer with yes or not yet.
import { useMemo, useState } from 'react';
import { lastOf, pairName } from '../../lib/progress';
import { CheckIcon } from '../../music/icons';
import { counted, judge, longEnough, road, stepAfter, toTry } from '../plan';
import type { CheckItem, Exercise, Show, Step } from '../types';
import { Choice, Questions } from './answers';
import { afterwards } from './Ends';
import { Picture } from './Picture';
import { SongPlay } from './Song';
import { Heart } from './Heart';
import { stepOf, useStage, type Stage } from './stage';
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
    case 'heart': return 'a song by heart';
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

/** The numbers of the pairs that were counted in this check, with the ones from before it. */
function countsOf(tools: Exercise[], stage: Stage, since: number): { pair: string; n: number; before?: number }[] {
  const pairs = tools.flatMap((tool) => (tool.kind === 'changes' ? tool.pairs : []));
  return pairs.flatMap(([a, b]) => {
    const list = stage.progress.changes[pairName(a, b)] ?? [];
    const last = list[list.length - 1];
    return last && last.at >= since ? [{ pair: `${a} and ${b}`, n: last.n, before: list.filter((score) => score.at < since).pop()?.n }] : [];
  });
}

/** What was counted last for the two chords a question names. */
function lastFor(ask: string, stage: Stage): number | null {
  const names = /([A-G]\S*) and ([A-G][^\s?,.]*)/.exec(ask);
  return names && lastOf(stage.progress.changes[pairName(names[1], names[2])]);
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
  // A question that comes back without a task of its own says itself what to watch for.
  const doing = task || asks.map(({ ask }) => ask).join(' ');
  const [since] = useState(stage.now);
  /** -1 the task, then one tool after the other, then the questions, then what follows from them. */
  const [at, setAt] = useState(-1);
  const [given, setGiven] = useState<(boolean | null)[]>(asks.map(() => null));
  const [verdict, setVerdict] = useState<boolean[] | null>(null);
  /** How many of five tries rang, string by string. */
  const [rang, setRang] = useState<number | null>(null);
  const known = asks.map(({ ask }) => (rang !== null && /in at least four of the five tries/.test(ask) ? rang >= 4 : counted(ask, tools, stage.progress, since, review)));
  const answers = given.map((answer, i) => answer ?? known[i]);
  // In a review less is enough than in the check, and then the question says so.
  const said = review ? asks.map((item) => ({ ...item, ask: tools.reduce((ask, tool) => (tool.kind === 'changes' && tool.enough ? ask.replaceAll(`${tool.target} or more`, `${tool.enough} or more`) : ask), item.ask) })) : asks;

  const tool = tools[at];
  if (tool) {
    const after = () => setAt(at + 1);
    const more = at + 1 < tools.length ? `Next: ${toolName(tools[at + 1])}` : 'Go on';
    if (tool.kind === 'song') return <SongPlay key={at} entry={tool.song} click={tool.click} then={more} done={after} quiet task={doing} minutes={tool.minutes} />;
    if (tool.kind === 'heart') return <Heart key={at} title={step.title} say="Choose a song. The chart is covered while it plays." entries={step.songs} once then={more} done={after} />;
    // A chord picked string by string gets all five tries, because the question afterwards asks for them.
    const strings = tool.kind === 'strings';
    return <Tool key={at} exercise={review && tool.kind === 'changes' ? { ...tool, target: tool.enough ?? tool.target } : tool} title={step.title} say={doing} once={!strings} read={at === 0 ? read : undefined} last={null} keep={strings ? setRang : undefined} done={after} then={more} />;
  }
  if (at === -1) {
    const show = (!items && check.show) || pictureOf(step, tools, asks);
    const title = review ? 'Still there?' : items ? 'Once more, a week later' : step.title;
    const number = road(stage.steps, stage.now(), stage.progress).indexOf(step) + 1;
    const say = items
      ? <>This belongs to step {number}, “{step.title}”. {task || `Try it once${tools.length ? '' : ' with your guitar'}.`}</>
      : <>{task}{read && !show && <q className="ls-read">{read}</q>}</>;
    return (
      <stage.Screen
        title={title} say={say}
        main={tools.length ? { text: `Start: ${toolName(tools[0])}`, sign: 'play', go: () => setAt(0) } : { text: 'I have tried it', sign: 'done', go: () => setAt(tools.length) }}
        side={[items ? { text: 'Not today', go: stage.next } : { text: 'Take the lesson instead', go: onLesson }]}
      >
        {show ? <Picture show={show} /> : items && <p className="ls-ask-alone">{asks.map((ask) => ask.ask).join(' ')}</p>}
      </stage.Screen>
    );
  }
  const counts = countsOf(tools, stage, since);
  // When the numbers say it all there is nothing left to ask.
  const result = verdict ?? (known.every((answer) => answer !== null) ? known.map((answer) => answer === true) : null);
  if (!result) {
    const open = answers.some((answer) => answer === null);
    if (asks.length === 1) {
      return (
        <stage.Screen title={said[0].ask}>
          <Choice answers={[{ text: 'Yes', go: () => setVerdict([true]) }, { text: 'Not yet', go: () => setVerdict([false]) }]} />
        </stage.Screen>
      );
    }
    return (
      <stage.Screen
        title="How did it go?"
        say={[!items && check.first, counts.length ? `You counted ${counts.map(({ pair, n }) => `${n} with ${pair}`).join(', ')}.` : 'Only you can tell. Nobody else sees this.'].filter(Boolean).join(' ')}
        main={{ text: 'Done', sign: 'done', off: open, go: () => setVerdict(answers.map((answer) => answer === true)) }}
      >
        <Questions asks={said} answers={answers} onAnswer={(i, yes) => setGiven(given.map((answer, k) => (k === i ? yes : answer)))} />
      </stage.Screen>
    );
  }
  return <Outcome step={step} yes={result} asks={!review || verdict ? said : []} items={items} review={review} counts={counts} then={then} onAnswers={onAnswers} />;
}

/** What the answers mean, and what comes next because of them. */
function Outcome({ step, yes, asks, items, review, counts, then, onAnswers }: { step: Step; yes: boolean[]; asks: CheckItem[]; items?: number[]; review: boolean; counts: ReturnType<typeof countsOf>; then: string; onAnswers: (yes: boolean[]) => void }) {
  const stage = useStage();
  const all = yes.every(Boolean);
  const later = stepAfter(stage.steps, step, stage.progress, stage.now());
  let title: string;
  let say: string;
  if (review) {
    const numbers = counts.map(({ pair, n, before }) => `${n} changes with ${pair}${before === undefined ? '' : `, ${before} before`}. `).join('');
    [title, say] = all ? ['It is still there', `${numbers}It comes back only in some weeks.`] : ['Not all of it today', `${numbers}That is normal. The step stays finished, and the later songs keep training it.`];
  } else if (items) {
    [title, say] = all ? ['Now you have it', 'The step is complete.']
      : ['Not quite yet', stage.progress.gaps[step.id]?.again ? 'That is fine. From now on the songs of the later steps train it.' : 'One more week with a little of it in every session. After that the later steps keep training it.'];
  } else {
    const verdict = judge(yes);
    if (verdict === 'known') [title, say] = ['You know this already', later ? `So the next step is “${later.title}”.` : 'That was the last step of the road.'];
    else if (verdict === 'nearly') [title, say] = ['Nearly all of it', 'The next step can begin. For a week you also work a little on the question that is still open below.'];
    else [title, say] = ['This step is for you', `${afterwards(step.goal)} It takes about ${step.sessions} sessions.`];
  }
  return (
    <stage.Screen title={title} say={say} main={{ text: then, sign: 'next', go: () => onAnswers(yes) }}>
      {/* When the numbers of a review have answered its questions, they say it all. */}
      {asks.length > 0 && <ul className="ls-verdict">{asks.map(({ ask }, i) => <li key={i} className={yes[i] ? 'yes' : ''}><i aria-hidden="true">{yes[i] && <CheckIcon size={26} strokeWidth={3} />}</i>{ask}<span className="hidden">{yes[i] ? ' Yes' : ' Not yet'}</span></li>)}</ul>}
    </stage.Screen>
  );
}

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
      say={!open && !all && long ? 'You have worked on this for a good while. Go on: the next songs keep training it.' : `It need not be perfect. The next steps keep training it. ${step.note ?? ''}`}
      main={suggest ? goOn : { ...stay, sign: 'next' }}
      side={suggest ? [stay] : [{ ...goOn, sign: undefined, text: 'Go on anyway' }]}
    >
      <Questions asks={step.enough.map((ask) => { const last = lastFor(ask, stage); return { ask, note: last === null ? undefined : `You counted ${last} last time.` }; })} answers={answers} onAnswer={(i, yes) => setAnswers(answers.map((answer, k) => (k === i ? yes : answer)))} />
    </stage.Screen>
  );
}
