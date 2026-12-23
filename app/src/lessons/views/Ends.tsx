// How a session begins and how it ends.
import { bestOf, lastOf, sessionsThisWeek, type Progress } from '../../lib/progress';
import { CheckIcon } from '../../music/icons';
import { currentStep, cueToday, road } from '../plan';
import { Strings } from './Strings';
import { useStage } from './stage';

/** How many sessions make a good week. */
export const GOAL = 3;

export function ReadyPart({ then }: { then: string }) {
  const stage = useStage();
  const step = currentStep(stage.steps, stage.progress, stage.now());
  return (
    <stage.Screen
      title="Tune and sit down"
      say={<>Tap a string to hear it, or use your tuner. Then take your left hand off the neck, let your shoulders drop and breathe out once.{step && <> Today you think of one thing: <b className="ls-cue">{cueToday(stage.steps, step, stage.progress)}</b></>}</>}
      main={{ text: then, sign: 'next', go: stage.next }}
    >
      <Strings />
    </stage.Screen>
  );
}

/** Where the player begins, after the quick checks of the first evening. */
export function StartPart({ then }: { then: string }) {
  const stage = useStage();
  const steps = road(stage.steps, stage.now());
  const step = currentStep(stage.steps, stage.progress, stage.now());
  const at = step ? stage.steps.indexOf(step) : stage.steps.length;
  const known = Object.keys(stage.progress.done).length;
  return (
    <stage.Screen
      title={step ? `You begin at step ${at + 1}` : 'You know all of it'}
      say={step ? <>{step.goal} {known > 0 && (known === 1 ? 'The step before it you know already.' : `The ${known} steps before it you know already.`)}</> : 'The road has nothing new for you. The sessions go on with songs.'}
      main={{ text: then, sign: 'next', go: stage.next }}
    >
      <ol className="ls-road">
        {steps.map((s) => <li key={s.id} className={stage.progress.done[s.id] ? 'done' : s === step ? 'here' : ''}><i>{stage.progress.done[s.id] ? <CheckIcon size={20} strokeWidth={3} /> : stage.steps.indexOf(s) + 1}</i><span>{s.title}</span></li>)}
      </ol>
    </stage.Screen>
  );
}

const DAY = 86_400_000;

/** What has grown since the start of the session, the best news first. Only what the player counted or said. */
export function grown(before: Progress, after: Progress, titles: { step: (id: string) => string; song: (id: string) => string }): string[] {
  const news: string[] = [];
  for (const id of Object.keys(after.done)) if (!before.done[id]) news.push(`Finished: ${titles.step(id)}`);
  for (const id of Object.keys(after.songs)) if (!before.songs[id]) news.push(`${titles.song(id)}, to the end without a stop`);
  for (const [pair, list] of Object.entries(after.changes)) {
    const old = before.changes[pair] ?? [];
    if (list.length === old.length) continue;
    const today = Math.max(...list.slice(old.length - list.length).map((s) => s.n));
    const last = lastOf(old);
    // Compared with a number from another day, not from a minute ago.
    news.push(last === null ? `${pair}: ${today} changes in a minute, your first number` : today > (bestOf(old) ?? 0) ? `${pair}: ${today} changes in a minute, your best so far` : `${pair}: ${today} changes in a minute, ${last} last time`);
  }
  for (const id of Object.keys(after.songs)) if (before.songs[id] && after.songs[id].times > before.songs[id].times) news.push(`${titles.song(id)}, once more to the end`);
  return news.slice(0, 5);
}

export function EndPart({ before, minutes, onDone }: { before: Progress; minutes: number; onDone: () => void }) {
  const stage = useStage();
  const { progress } = stage;
  const step = currentStep(stage.steps, progress, stage.now());
  const week = sessionsThisWeek(progress, stage.now());
  const news = grown(before, progress, {
    step: (id) => stage.steps.find((s) => s.id === id)?.title ?? id,
    song: (id) => stage.songs.find((s) => s.id === id)?.title ?? id,
  });
  const ready = step ? progress.ready[step.id] !== undefined : false;
  const songs = Object.keys(progress.songs).length;
  const longAgo = before.sessions.length > 0 && stage.now() - before.sessions[before.sessions.length - 1].at > 10 * DAY;
  return (
    <stage.Screen
      title="That was today"
      say={`${minutes} ${minutes === 1 ? 'minute' : 'minutes'}, and session ${week}${week <= GOAL ? ` of ${GOAL}` : ''} this week.${longAgo ? ' Good that you are back.' : ''}`}
      main={{ text: 'Done', sign: 'done', go: onDone }}
      side={step && progress.sessions.some((s) => s.step === step.id) ? [{
        text: ready ? 'Good. Next time starts with a few questions' : 'I feel ready for the next step',
        go: () => stage.change((p) => { const { [step.id]: _, ...rest } = p.ready; return { ...p, ready: ready ? rest : { ...p.ready, [step.id]: stage.now() } }; }),
      }] : undefined}
    >
      <div className="ls-end">
        <div className="ls-week" role="img" aria-label={`${week} of ${GOAL} sessions this week`}>{Array.from({ length: Math.max(GOAL, week) }, (_, i) => <i key={i} className={i < week ? 'on' : ''}>{i < week && <CheckIcon size={34} strokeWidth={3} />}</i>)}</div>
        {news.length > 0 && <ul className="ls-news">{news.map((line) => <li key={line}>{line}</li>)}</ul>}
        <p className="muted">{songs > 0 ? `Songs you can play: ${songs}. ` : ''}{step ? `Next time: ${step.title}.` : 'Next time: songs.'}</p>
      </div>
    </stage.Screen>
  );
}
