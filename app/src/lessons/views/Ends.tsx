// How a session begins and how it ends.
import { useState } from 'react';
import { goalFor } from '../../lib/goal';
import { isFinished, isLeftOut, sessionsOn, sessionsThisWeek } from '../../lib/progress';
import { CheckIcon, PassedIcon } from '../../music/icons';
import { Week, weekWords, word } from '../../shell/Week';
import { echoToday, type Day } from '../day';
import { lastPage, type Line } from '../last';
import { currentStep, cueToday, road, stepAfter, stillFinding } from '../plan';
import { sameEvening } from '../songs';
import type { Step } from '../types';
import { Picture } from './Picture';
import { Quiz, type QuizProps } from './Quiz';
import { Strings } from './Strings';
import { isNew, useStage, type Act, type Stage } from './stage';
import { Tool } from './tools';

/** The goal of a step for someone who is only about to learn it. */
export const afterwards = (goal: string): string => goal.replace(/^You can/, 'After this step you can');

/** The few words to keep in mind today. */
function Cue({ step }: { step: Step }) {
  const stage = useStage();
  return <p className="bp-hint">Think of one thing only:<b>{cueToday(stage.steps, step, stage.progress)}</b></p>;
}

/** The quick questions of today, or none, and what to do with their answers. */
interface ReadyProps extends Pick<QuizProps, 'asks' | 'onAnswered' | 'then'> {
  /** For the session of five minutes. */
  short: boolean;
}

/** The button from the first page to what comes next in this part. */
const onTo = (text: string, stage: Stage, go: () => void): Act => ({ text, sign: 'next', go: () => { stage.played(); go(); } });
const QUESTIONS = 'Next: a few quick questions';

export function ReadyPart(props: ReadyProps) {
  const { then, asks, onAnswered } = props;
  const stage = useStage();
  const [asking, setAsking] = useState(false);
  const step = currentStep(stage.steps, stage.progress, stage.now());
  if (stage.instrument === 'piano') return <PianoReady step={step} {...props} />;
  if (asking) return <Quiz asks={asks} onAnswered={onAnswered} then={then} onDone={stage.next} />;
  return (
    <stage.Screen
      title="Tune the six strings"
      say="Tap a string and turn its peg until yours sounds the same, or use your tuner. Then let your shoulders drop and breathe out once."
      main={asks.length ? onTo(QUESTIONS, stage, () => setAsking(true)) : { text: then, sign: 'next', go: stage.next }}
      tools={step && <Cue step={step} />}
    >
      <Strings />
    </stage.Screen>
  );
}

/** The echo has the slow walk of a song. When its rhythm was not known in the questions it goes slower, like a second try. */
const ECHO = 72;
const SLOWER = 61;
const TO_ECHO = 'Next: a rhythm to echo';

/**
 * At the piano there is nothing to tune. One good sound first, then the quick questions when there are some, and then a
 * rhythm to play back, another one in every session.
 */
function PianoReady({ step, then, short, asks, onAnswered }: { step?: Step } & ReadyProps) {
  const stage = useStage();
  const [page, setPage] = useState<'sit' | 'quiz' | 'echo'>('sit');
  const rhythm = echoToday(stage.steps, stage.progress, stage.now());
  const last = stage.progress.quiz[`rhythm ${rhythm}`]?.at(-1);
  const slower = last?.n === 0 && sameEvening(last.at, stage.now());
  /** In the first weeks the page says which finger this is, but not right before the question about it. */
  const named = isNew(stage) && !asks.some(({ id }) => id === 'finger 3');
  if (page === 'quiz') return <Quiz asks={asks} onAnswered={onAnswered} then={rhythm ? TO_ECHO : then} onDone={() => (rhythm ? setPage('echo') : stage.next())} />;
  if (page === 'echo' && rhythm) return <Tool exercise={{ kind: 'echo', rhythms: [rhythm], tempo: slower ? SLOWER : ECHO }} title="Echo the rhythm" once last={null} done={stage.next} then={then} />;
  return (
    <stage.Screen
      title="Sit well, and play one good sound"
      say={`Front half of the bench, feet flat, elbows as high as the keys. Let your shoulders drop and breathe out once. Then let finger 3${named ? ', the middle finger,' : ''} fall on a D, five times.`}
      main={asks.length ? onTo(QUESTIONS, stage, () => setPage('quiz')) : rhythm && !short ? onTo(TO_ECHO, stage, () => setPage('echo')) : { text: then, sign: 'next', go: stage.next }}
      tools={step && <Cue step={step} />}
    >
      <Picture show={{ art: 'piano-seat-good' }} />
    </stage.Screen>
  );
}

/** Where the player begins, after the quick checks of the first evening. */
export function StartPart({ then }: { then: string }) {
  const stage = useStage();
  const steps = road(stage.steps, stage.now(), stage.progress);
  const step = currentStep(stage.steps, stage.progress, stage.now());
  // What was left out is not known to the app, so it is counted by itself and gets no tick.
  const known = steps.filter((s) => isFinished(stage.progress, s.id)).length;
  const out = steps.filter((s) => isLeftOut(stage.progress, s.id)).length;
  const left = out === 1 ? ' One step is left out.' : out > 1 ? ` ${out} steps are left out.` : '';
  const before = step ? steps.indexOf(step) : 0;
  // All went well, and there was no time for more: this is not the last word.
  const more = step && before > 0 && stillFinding(step, stage.progress);
  return (
    <stage.Screen
      title={more ? (out ? `Now you are at step ${before + 1}` : `You know the first ${before === 1 ? 'step' : `${before} steps`}`) : step ? `You begin at step ${before + 1}` : out ? 'You are at the end of the road' : 'You know all of it'}
      say={more ? `Next time the quick checks go on from step ${before + 1}.${left}` : step ? `${afterwards(step.goal)}${known === 1 ? (out ? ' One step you know already.' : ' The step before it you know already.') : known > 1 ? (out ? ` ${known} steps you know already.` : ` The ${known} steps before it you know already.`) : ''}${left}` : `The road has nothing new for you. The sessions go on with songs.${left}`}
      main={{ text: then, sign: 'next', go: stage.next }}
    >
      <ol className={`ls-road${steps.length > 16 ? ' three' : ''}`}>
        {steps.map((s, i) => {
          const state = isLeftOut(stage.progress, s.id) ? 'out' : stage.progress.done[s.id] ? 'done' : s === step ? 'here' : '';
          return <li key={s.id} className={state}><i>{state === 'done' ? <CheckIcon size={24} strokeWidth={3} /> : state === 'out' ? <PassedIcon size={22} strokeWidth={2.6} /> : i + 1}</i><span>{s.title}{state === 'out' && <span className="hidden">, left out</span>}</span></li>;
        })}
      </ol>
    </stage.Screen>
  );
}

const DAY = 86_400_000;

/** A line of the last page: news with its numbers, a part of today with a tick or a word, or one sentence that takes the whole line. */
function Row({ what, now, before, first, went }: Line) {
  if (!now) return <li className="whole"><b>{what}</b></li>;
  return (
    <li data-went={went}>
      <b>{what}</b>
      <span>{now}</span>
      <em>{went === 'done' ? <><CheckIcon size={34} strokeWidth={2.6} /><i className="hidden">gone through</i></> : went ? went === 'skipped' && 'skipped' : <>{before}{first && <small>{first}</small>}</>}</em>
    </li>
  );
}

export function EndPart({ day, onDone }: { day: Day; onDone: () => void }) {
  const stage = useStage();
  const { progress, instrument, steps, songs } = stage;
  const step = currentStep(steps, progress, stage.now());
  const minutes = Math.max(1, Math.round(day.seconds / 60));
  const week = sessionsThisWeek(progress, stage.now());
  const goal = goalFor(instrument);
  const { title, lines } = lastPage(day, progress, { instrument, steps, songs }, stage.now());
  const ready = step ? progress.ready[step.id] !== undefined : false;
  const later = step && stepAfter(steps, step, progress, stage.now());
  const last = day.before.sessions.at(-1);
  const longAgo = last && stage.now() - last.at > 10 * DAY;
  return (
    <stage.Screen
      title={title}
      say={<>{minutes} {minutes === 1 ? 'minute' : 'minutes'}{week >= goal ? `. ${weekWords(week, goal)}` : week > 0 && `, and session ${word(week)} of ${word(goal)} this week`} {week > 0 && <Week done={week} goal={goal} />}{longAgo && ' Good that you are back.'}</>}
      main={{ text: 'Done', go: onDone }}
      // The questions after it come only when the step was practised once in a long session.
      side={step && sessionsOn(progress, step.id) > 0 ? [{
        text: ready ? 'Next time begins with a few questions' : later ? 'I feel ready for the next step' : 'I feel ready to finish the road',
        go: () => stage.change((p) => { const { [step.id]: _, ...rest } = p.ready; return { ...p, ready: ready ? rest : { ...p.ready, [step.id]: stage.now() } }; }),
      }] : undefined}
      tools={<p className="bp-hint">Next time:<b>{!step ? 'songs you can play' : stillFinding(step, progress) ? 'more quick checks' : step.title}</b></p>}
    >
      <ul className="ls-grown">{lines.map((line) => <Row key={`${line.what} ${line.now}`} {...line} />)}</ul>
    </stage.Screen>
  );
}
