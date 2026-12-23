// The road as it lies before the player now, and a step they picked on it.
import { currentStep, road } from '../lessons/plan';
import type { Step } from '../lessons/types';
import { sessionsOn, type Progress } from '../lib/progress';
import { read, write } from '../lib/store';

/** The steps of this time of the year. A winter step that the player is in the middle of stays. Their order is their number. */
export function stepsNow(steps: Step[], progress: Progress, now: number): Step[] {
  const here = currentStep(steps, progress, now);
  const season = road(steps, now);
  return steps.filter((step) => season.includes(step) || step === here);
}

/** A goal is written as what the player can do afterwards. Before that it is said as a goal, because they can not do it yet. */
export const goalOf = (step: Step, done: boolean): string => (done ? step.goal : step.goal.replace(/^You can /, 'Goal: '));

const KEY = 'guitair.picked';
/** The picked step and how things were before, so that it can be taken back. */
interface Picked { step: string; from?: string; done?: Progress['done'][string]; cards?: number; asked?: number }

/** The step the player picked, as long as it is not finished. */
export function pickedStep(progress: Progress): Picked | null {
  try {
    const picked = JSON.parse(read(KEY) || 'null') as Picked | null;
    return picked && picked.step === progress.chosen && !progress.done[picked.step] ? picked : null;
  } catch {
    return null;
  }
}

/** Entries without a value are left out, like the progress itself does it. */
const put = <T,>(all: Record<string, T>, key: string, value: T | undefined): Record<string, T> => {
  const { [key]: _, ...rest } = all;
  return value === undefined ? rest : { ...rest, [key]: value };
};

/** Back to the step from before. A step that was finished is finished again. */
export function unpick(progress: Progress): Progress {
  const picked = pickedStep(progress);
  write(KEY, '');
  if (!picked) return progress;
  const { step, from, done, cards, asked } = picked;
  const { chosen: _, ...rest } = progress;
  const back = { ...rest, ...(from ? { chosen: from } : {}) };
  return done ? { ...back, done: put(back.done, step, done), cards: put(back.cards, step, cards), asked: put(back.asked, step, asked) } : back;
}

/** The player wants to work on this step now. A finished one begins with its first card again, and is asked about after some sessions. */
export function pick(steps: Step[], before: Progress, step: Step, now: number): Progress {
  const progress = unpick(before);
  const here = currentStep(steps, progress, now);
  if (step === here) return progress;
  const { id } = step;
  const done = progress.done[id];
  write(KEY, JSON.stringify({ step: id, from: here?.id, done, cards: progress.cards[id], asked: progress.asked[id] } satisfies Picked));
  const next: Progress = { ...progress, start: progress.start ?? 'found', chosen: id };
  return done ? { ...next, done: put(next.done, id, undefined), cards: put(next.cards, id, undefined), asked: { ...next.asked, [id]: sessionsOn(progress, id) } } : next;
}

/** The lessons start over: nothing is picked. */
export const forgetPicked = () => write(KEY, '');
