// How a session begins and how it ends.
import { bestOf, lastOf, sessionsOn, sessionsThisWeek, type Progress } from '../../lib/progress';
import { CheckIcon } from '../../music/icons';
import { Week, word } from '../../shell/Week';
import { currentStep, cueToday, road, stillFinding } from '../plan';
import { Strings } from './Strings';
import { useStage } from './stage';

/** How many sessions make a good week. */
export const GOAL = 3;

/** The goal of a step for someone who is only about to learn it. */
export const afterwards = (goal: string): string => goal.replace(/^You can/, 'After this step you can');

export function ReadyPart({ then }: { then: string }) {
  const stage = useStage();
  const step = currentStep(stage.steps, stage.progress, stage.now());
  return (
    <stage.Screen
      title="Tune the six strings"
      say="Tap a string and turn its peg until yours sounds the same, or use your tuner. Then let your shoulders drop and breathe out once."
      main={{ text: then, sign: 'next', go: stage.next }}
      tools={step && <p className="bp-hint">Think of one thing only:<b>{cueToday(stage.steps, step, stage.progress)}</b></p>}
    >
      <Strings />
    </stage.Screen>
  );
}

/** Where the player begins, after the quick checks of the first evening. */
export function StartPart({ then }: { then: string }) {
  const stage = useStage();
  const steps = road(stage.steps, stage.now(), stage.progress);
  const step = currentStep(stage.steps, stage.progress, stage.now());
  const known = Object.keys(stage.progress.done).length;
  const before = step ? steps.indexOf(step) : 0;
  // All went well, and there was no time for more: this is not the last word.
  const more = step && before > 0 && stillFinding(step, stage.progress);
  return (
    <stage.Screen
      title={more ? `You know the first ${before === 1 ? 'step' : `${before} steps`}` : step ? `You begin at step ${before + 1}` : 'You know all of it'}
      say={more ? `Next time the quick checks go on from step ${before + 1}.` : step ? `${afterwards(step.goal)}${known === 1 ? ' The step before it you know already.' : known > 1 ? ` The ${known} steps before it you know already.` : ''}` : 'The road has nothing new for you. The sessions go on with songs.'}
      main={{ text: then, sign: 'next', go: stage.next }}
    >
      <ol className="ls-road">
        {steps.map((s, i) => <li key={s.id} className={stage.progress.done[s.id] ? 'done' : s === step ? 'here' : ''}><i>{stage.progress.done[s.id] ? <CheckIcon size={24} strokeWidth={3} /> : i + 1}</i><span>{s.title}</span></li>)}
      </ol>
    </stage.Screen>
  );
}

const DAY = 86_400_000;

/** One line of the last page: what it is about, what happened, and the number of the time before. */
interface Grown { what: string; now: string; before?: string }

/** What has grown since the start of the session, the best news first. Only what the player counted or said. */
function grown(before: Progress, after: Progress, titles: { step: (id: string) => string; song: (id: string) => string }): Grown[] {
  const news: Grown[] = [];
  for (const id of Object.keys(after.done)) if (!before.done[id]) news.push({ what: titles.step(id), now: after.done[id].how === 'check' ? 'You know this step already' : 'This step is finished' });
  // The speed of a song says more than how often it was played. It grows with the same strum only.
  const songs: Grown[] = [];
  for (const [id, song] of Object.entries(after.songs)) {
    const old = before.songs[id];
    if (old && song.times === old.times) continue;
    const speeds = Object.entries(after.tempos).filter(([key, list]) => key.startsWith(`song ${id} `) && list.at(-1)?.at !== before.tempos[key]?.at(-1)?.at);
    const [key, list] = speeds.sort(([, a], [, b]) => b[b.length - 1].at - a[a.length - 1].at)[0] ?? [];
    const last = key ? lastOf(before.tempos[key]) : null;
    const tempo = lastOf(list);
    const line = { what: titles.song(id), now: `${old ? 'To the end' : 'To the end for the first time'}${tempo ? `, at ${tempo}` : ''}`, before: last === null ? undefined : `${last} last time` };
    if (old) songs.push(line); else news.push(line);
  }
  for (const [pair, list] of Object.entries(after.changes)) {
    const old = before.changes[pair] ?? [];
    const fresh = list.filter((s) => !old.some((o) => o.at === s.at));
    if (!fresh.length) continue;
    const today = Math.max(...fresh.map((s) => s.n));
    const last = lastOf(old);
    news.push({ what: pair.replace('–', ' and '), now: `${today} changes in a minute`, before: last === null ? 'your first number' : today > (bestOf(old) ?? 0) ? 'your best so far' : `${last} last time` });
  }
  return [...news, ...songs].slice(0, 5);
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
  const last = before.sessions[before.sessions.length - 1];
  const longAgo = last && stage.now() - last.at > 10 * DAY;
  return (
    <stage.Screen
      title="That was today"
      say={<>{minutes} {minutes === 1 ? 'minute' : 'minutes'}{week > 0 && <>, and session {word(week)}{week <= GOAL ? ` of ${word(GOAL)}` : ''} this week <Week done={week} goal={GOAL} /></>}{longAgo && ' Good that you are back.'}</>}
      main={{ text: 'Done', go: onDone }}
      // The questions after it come only when the step was practised once in a long session.
      side={step && sessionsOn(progress, step.id) > 0 ? [{
        text: ready ? 'Next time begins with a few questions' : 'I feel ready for the next step',
        go: () => stage.change((p) => { const { [step.id]: _, ...rest } = p.ready; return { ...p, ready: ready ? rest : { ...p.ready, [step.id]: stage.now() } }; }),
      }] : undefined}
      tools={<p className="bp-hint">Next time:<b>{!step ? 'songs you can play' : stillFinding(step, progress) ? 'more quick checks' : step.title}</b></p>}
    >
      {news.length > 0 && <ul className="ls-grown">{news.map(({ what, now, before: old }) => <li key={what}><b>{what}</b><span>{now}</span><em>{old}</em></li>)}</ul>}
    </stage.Screen>
  );
}
