// How a session begins and how it ends.
import { useState } from 'react';
import { bestOf, isFinished, isLeftOut, lastOf, playedWhole, sessionsOn, sessionsThisWeek, type Progress } from '../../lib/progress';
import { CheckIcon, PassedIcon } from '../../music/icons';
import { Week, word } from '../../shell/Week';
import { currentStep, cueToday, drillKey, road, stepAfter, stillFinding } from '../plan';
import type { Step } from '../types';
import { Picture } from './Picture';
import { Strings } from './Strings';
import { isNew, useStage } from './stage';
import { Tool } from './tools';

/** How many sessions make a good week. */
export const GOAL = 3;

/** The goal of a step for someone who is only about to learn it. */
export const afterwards = (goal: string): string => goal.replace(/^You can/, 'After this step you can');

/** The few words to keep in mind today. */
function Cue({ step }: { step: Step }) {
  const stage = useStage();
  return <p className="bp-hint">Think of one thing only:<b>{cueToday(stage.steps, step, stage.progress)}</b></p>;
}

export function ReadyPart({ then, short }: { then: string; /** For the session of five minutes. */ short: boolean }) {
  const stage = useStage();
  const step = currentStep(stage.steps, stage.progress, stage.now());
  if (stage.instrument === 'piano') return <PianoReady step={step} then={then} short={short} />;
  return (
    <stage.Screen
      title="Tune the six strings"
      say="Tap a string and turn its peg until yours sounds the same, or use your tuner. Then let your shoulders drop and breathe out once."
      main={{ text: then, sign: 'next', go: stage.next }}
      tools={step && <Cue step={step} />}
    >
      <Strings />
    </stage.Screen>
  );
}

/** The echo has the slow walk of a song. */
const ECHO = 72;

/** At the piano there is nothing to tune. One good sound first, then a rhythm to play back, another one in every session. */
function PianoReady({ step, then, short }: { step?: Step; then: string; short: boolean }) {
  const stage = useStage();
  const [echo, setEcho] = useState(false);
  const rhythms = (step ?? stage.steps.at(-1))?.rhythms ?? [];
  const evening = stage.progress.sessions.length;
  const today = [0, 1].map((i) => rhythms[(evening + i) % rhythms.length]);
  if (echo) return <Tool exercise={{ kind: 'echo', rhythms: today, tempo: ECHO }} title="Echo the rhythm" once last={null} done={stage.next} then={then} />;
  return (
    <stage.Screen
      title="Sit well, and play one good sound"
      say={`Front half of the bench, feet flat, elbows as high as the keys. Let your shoulders drop and breathe out once. Then let finger 3${isNew(stage) ? ', the middle finger,' : ''} fall on a D, five times.`}
      main={rhythms.length && !short ? { text: 'Next: a rhythm to echo', sign: 'next', go: () => setEcho(true) } : { text: then, sign: 'next', go: stage.next }}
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

/** One line of the last page: what it is about, what happened, and the number of the time before. */
interface Grown { what: string; now: string; before?: string }

/** The name of a pair of chords for the player: "C and G7", and at the piano how many notes and which hand. */
function pairText(name: string): string {
  const [pair, how] = name.split(' ');
  return pair.replace('–', ' and ') + (how ? `, ${how[1] === '2' ? 'two' : 'three'} notes, ${how[0] === 'l' ? 'left' : 'right'} hand` : '');
}

/** What has grown since the start of the session, the best news first. Only what the player counted or said. */
function grown(before: Progress, after: Progress, piano: boolean, steps: Step[], titles: { step: (id: string) => string; song: (id: string) => string }): Grown[] {
  const news: Grown[] = [];
  // A step that was left out is no news, but one that was left out and has now passed its check is.
  for (const id of Object.keys(after.done)) if (isFinished(after, id) && !isFinished(before, id)) news.push({ what: titles.step(id), now: after.done[id].how === 'check' ? 'You know this step already' : 'This step is finished' });
  // The speed of a song says more than how often it was played. It grows with the same strum only.
  const songs: Grown[] = [];
  for (const [id, song] of Object.entries(after.songs)) {
    const old = before.songs[id];
    if (old && song.at === old.at) continue;
    const speeds = Object.entries(after.tempos).filter(([key, list]) => key.startsWith(`song ${id} `) && list.at(-1)?.at !== before.tempos[key]?.at(-1)?.at);
    const [key, list] = speeds.sort(([, a], [, b]) => b[b.length - 1].at - a[a.length - 1].at)[0] ?? [];
    const last = key ? lastOf(before.tempos[key]) : null;
    const tempo = lastOf(list);
    // At the piano a step may have asked for a few bars only, and then the whole song still has its first time.
    const bars = piano && / bars (\d+)-(\d+)/.exec(key ?? '');
    const again = piano ? playedWhole(before).has(id) : old;
    const line = { what: titles.song(id), now: `${bars ? `Bars ${bars[1]} to ${bars[2]} without a stop` : piano && / hand l/.test(key ?? '') ? 'The left hand to the end' : again ? 'To the end' : 'To the end for the first time'}${tempo ? `, at ${tempo}` : ''}`, before: last === null ? undefined : `${last} last time` };
    if (old) songs.push(line); else news.push(line);
  }
  for (const [pair, list] of Object.entries(after.changes)) {
    const old = before.changes[pair] ?? [];
    const fresh = list.filter((s) => !old.some((o) => o.at === s.at));
    if (!fresh.length) continue;
    const today = Math.max(...fresh.map((s) => s.n));
    const last = lastOf(old);
    news.push({ what: pairText(pair), now: `${today} changes in a minute`, before: last === null ? 'your first number' : today > (bestOf(old) ?? 0) ? 'your best so far' : `${last} last time` });
  }
  // At the piano some evenings have no song that went through. What worked in the exercise is good news then.
  const exercises = !piano ? [] : steps.flatMap((step) => step.drills.flatMap((drill, form): Grown[] => {
    const list = after.tempos[drillKey(step, form)];
    const old = before.tempos[drillKey(step, form)];
    const n = lastOf(list);
    if (n === null || n === 0 || list!.at(-1)!.at === old?.at(-1)?.at) return [];
    const last = lastOf(old);
    const now = drill.kind === 'copy' ? `${n} of ${drill.bits.length} bits by ear` : drill.kind === 'loop' ? `Five clean rounds at ${n}` : drill.kind === 'find' ? `${n} of 10 keys found`
      : drill.kind === 'echo' ? `${n} of ${drill.rhythms.length} rhythms sounded the same` : drill.kind === 'click' ? 'Together with the click' : drill.kind !== 'tries' ? '' : n === 5 ? 'All five tries worked' : n === 4 ? '3 or 4 of five tries worked' : '';
    return now ? [{ what: drill.name, now, before: last === null || drill.kind === 'tries' || drill.kind === 'click' ? undefined : `${last} last time` }] : [];
  }));
  return [...news, ...exercises, ...songs].slice(0, 5);
}

export function EndPart({ before, minutes, onDone }: { before: Progress; minutes: number; onDone: () => void }) {
  const stage = useStage();
  const { progress } = stage;
  const step = currentStep(stage.steps, progress, stage.now());
  const week = sessionsThisWeek(progress, stage.now());
  const news = grown(before, progress, stage.instrument === 'piano', stage.steps, {
    step: (id) => stage.steps.find((s) => s.id === id)?.title ?? id,
    song: (id) => stage.songs.find((s) => s.id === id)?.title ?? id,
  });
  const ready = step ? progress.ready[step.id] !== undefined : false;
  const later = step && stepAfter(stage.steps, step, progress, stage.now());
  const last = before.sessions[before.sessions.length - 1];
  const longAgo = last && stage.now() - last.at > 10 * DAY;
  return (
    <stage.Screen
      title="That was today"
      say={<>{minutes} {minutes === 1 ? 'minute' : 'minutes'}{week > 0 && <>, and session {word(week)}{week <= GOAL ? ` of ${word(GOAL)}` : ''} this week <Week done={week} goal={GOAL} /></>}{longAgo && ' Good that you are back.'}</>}
      main={{ text: 'Done', go: onDone }}
      // The questions after it come only when the step was practised once in a long session.
      side={step && sessionsOn(progress, step.id) > 0 ? [{
        text: ready ? 'Next time begins with a few questions' : later ? 'I feel ready for the next step' : 'I feel ready to finish the road',
        go: () => stage.change((p) => { const { [step.id]: _, ...rest } = p.ready; return { ...p, ready: ready ? rest : { ...p.ready, [step.id]: stage.now() } }; }),
      }] : undefined}
      tools={<p className="bp-hint">Next time:<b>{!step ? 'songs you can play' : stillFinding(step, progress) ? 'more quick checks' : step.title}</b></p>}
    >
      {news.length > 0 && <ul className="ls-grown">{news.map(({ what, now, before: old }) => <li key={what}><b>{what}</b><span>{now}</span><em>{old}</em></li>)}</ul>}
    </stage.Screen>
  );
}
