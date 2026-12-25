// The road as it lies before the player now, and a step they picked on it.
import type { Course } from '../lessons/day';
import { currentStep, road } from '../lessons/plan';
import type { Step } from '../lessons/types';
import { keyFor } from '../lib/instrument';
import { sessionsOn, type Progress } from '../lib/progress';
import { read, write } from '../lib/store';
import type { Instrument } from '../music/piece';

/** A goal is written as what the player can do afterwards. Before that it is said as a goal, because they can not do it yet. */
export const goalOf = (step: Step, done: boolean): string => (done ? step.goal : step.goal.replace(/^You can /, 'Goal: '));

/** The chords that are new in a step. Another shape of a chord from an earlier step keeps its whole name, like "G 1-2-3-4". */
export function chordsOf(steps: Step[], step: Step): string[] {
  const before = new Set(steps.slice(0, steps.indexOf(step)).flatMap(({ chords }) => chords));
  return [...new Set(step.chords.map((name) => { const [chord] = name.split(' '); return before.has(chord) ? name : chord; }))];
}

const KEY = 'guitair.picked';
/** The picked step and how things were before, so that it can be taken back. */
export interface Picked { step: string; from?: string; done?: Progress['done'][string]; cards?: number; asked?: number }

/** Does this note count for this progress? It does as long as its step is the chosen one and is not behind the player. */
export const isPicked = (progress: Progress, picked: Picked | null | undefined): picked is Picked => !!picked && picked.step === progress.chosen && !progress.done[picked.step];

/** The step the player picked, as long as it is not finished. */
export function pickedStep(progress: Progress, instrument: Instrument): Picked | null {
  try {
    const picked = JSON.parse(read(keyFor(KEY, instrument)) || 'null') as Picked | null;
    return isPicked(progress, picked) ? picked : null;
  } catch {
    return null;
  }
}

/** Keeps the note of a picked step beside the progress, or forgets it. */
export const keepPicked = (picked: Picked | null, instrument: Instrument) => write(keyFor(KEY, instrument), picked ? JSON.stringify(picked) : '');

/** Entries without a value are left out, like the progress itself does it. */
const put = <T,>(all: Record<string, T>, key: string, value: T | undefined): Record<string, T> => {
  const { [key]: _, ...rest } = all;
  return value === undefined ? rest : { ...rest, [key]: value };
};

/** The progress as it is when a pick is taken back. A step that was finished is finished again, and one that was left out is left out again. */
export function unpicked(progress: Progress, picked: Picked | null): Progress {
  if (!picked) return progress;
  const { step, from, done, cards, asked } = picked;
  const { chosen: _, ...rest } = progress;
  const back = { ...rest, ...(from ? { chosen: from } : {}) };
  if (!done) return back;
  // What was shown of a step that was only left out stays shown: the pick did not begin it anew.
  return done.how === 'skipped' ? { ...back, done: put(back.done, step, done) } : { ...back, done: put(back.done, step, done), cards: put(back.cards, step, cards), asked: put(back.asked, step, asked) };
}

/** Back to the step from before. */
export function unpick(progress: Progress, instrument: Instrument): Progress {
  const picked = pickedStep(progress, instrument);
  forgetPicked(instrument);
  return unpicked(progress, picked);
}

/**
 * The step "Back to step N" on the Road leads to: the step of today once the pick is taken back. It is worked out and not
 * read from the note, so the button never names a step that Today then does not show. There is no way back when the step
 * of before is not on the road any more, which is the winter step after Christmas: the button must not bring it back.
 */
export function stepBefore({ steps }: Pick<Course, 'steps'>, progress: Progress, picked: Picked | null, now: number): { step: Step; number: number } | null {
  if (!isPicked(progress, picked) || !road(steps, now, progress).some(({ id }) => id === picked.from)) return null;
  const back = unpicked(progress, picked);
  const step = currentStep(steps, back, now);
  return step && step.id !== picked.step ? { step, number: road(steps, now, back).indexOf(step) + 1 } : null;
}

/**
 * The player wants to work on this step now. A finished one begins with its first card again, and is asked about after some
 * sessions. One that was left out goes on where it was: its cards and its sessions were never taken away. With the progress
 * comes the note that says how things were before, so that the pick can be taken back. `picked` is the note of before.
 */
export function picking({ steps }: Pick<Course, 'steps'>, before: Progress, picked: Picked | null, step: Step, now: number): { progress: Progress; picked: Picked | null } {
  const progress = unpicked(before, isPicked(before, picked) ? picked : null);
  const here = currentStep(steps, progress, now);
  if (step === here) return { progress, picked: null };
  const { id } = step;
  const done = progress.done[id];
  const note: Picked = { step: id, from: here?.id, done, cards: progress.cards[id], asked: progress.asked[id] };
  const next: Progress = { ...progress, start: progress.start ?? 'found', chosen: id };
  if (!done) return { progress: next, picked: note };
  const open = { ...next, done: put(next.done, id, undefined) };
  return { progress: done.how === 'skipped' ? open : { ...open, cards: put(open.cards, id, undefined), asked: { ...open.asked, [id]: sessionsOn(progress, id) } }, picked: note };
}

/** The same, with the note kept beside the progress on the device. */
export function pick(course: Pick<Course, 'instrument' | 'steps'>, before: Progress, step: Step, now: number): Progress {
  const { progress, picked } = picking(course, before, pickedStep(before, course.instrument), step, now);
  keepPicked(picked, course.instrument);
  return progress;
}

/** The lessons start over: nothing is picked. */
export const forgetPicked = (instrument: Instrument) => write(keyFor(KEY, instrument), '');
