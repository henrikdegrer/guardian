// One session, from the first tap to the last word: what is planned, where the player is, and what an answer changes.
import { read, write } from '../lib/store';
import { toProgress, type Progress } from '../lib/progress';
import { afterAnswers, answered, closed, currentStep, enoughAnswered, gapAnswered, planSession, reviewed, shown, taught, turned, type Block, type SongFacts } from './plan';
import type { Step } from './types';

export interface Day {
  length: 'long' | 'short';
  blocks: Block[];
  index: number;
  /** Seconds of practice so far. The time in which the app was away does not count. */
  seconds: number;
  /** How things stood before, so that the end can say what has grown. */
  before: Progress;
  /** When it was last touched. */
  at: number;
}

/** What a tap in a session leads to: the session goes on and the progress changes. */
export interface Next { day: Day; progress: Progress }

/** The road and the songs on it. */
export interface Course { steps: Step[]; songs: SongFacts[] }

export const begin = ({ steps, songs }: Course, progress: Progress, now: number, length: 'long' | 'short'): Day =>
  ({ length, blocks: planSession(steps, songs, progress, now, length), index: 0, seconds: 0, before: progress, at: now });

export const blockOf = (day: Day): Block => day.blocks[Math.min(day.index, day.blocks.length - 1)];

const minutesOf = (blocks: Block[]) => blocks.reduce((sum, block) => sum + block.minutes, 0);

/** Everything up to this part is behind the player, and the rest is planned anew: after a check, and when a step is finished. */
function planRest(day: Day, { steps, songs }: Course, progress: Progress, now: number): Day {
  const past = day.blocks.slice(0, day.index + 1);
  const asked = past.filter((block) => (block.kind === 'check' && !block.items) || block.kind === 'enough').length;
  return { ...day, blocks: [...past, ...afterAnswers(steps, songs, progress, now, minutesOf(past), asked)] };
}

/** The answers to a quick check, to the question of a gap, or to a step that came back. */
export function checked(day: Day, course: Course, progress: Progress, yes: boolean[], now: number): Next {
  const block = blockOf(day);
  const step = block.kind === 'check' ? course.steps.find((s) => s.id === block.step) : undefined;
  if (block.kind !== 'check' || !step) return { day, progress };
  if (block.review) return { day, progress: reviewed(progress, step, yes.every(Boolean), now) };
  if (block.items) return { day, progress: gapAnswered(progress, step, yes, now) };
  const next = answered(progress, step, yes, now);
  return { day: planRest(day, course, next, now), progress: next };
}

/** "Take the lesson instead": the step is worked through without its check. */
export function lessonInstead(day: Day, course: Course, progress: Progress, now: number): Next {
  const block = blockOf(day);
  const step = block.kind === 'check' ? course.steps.find((s) => s.id === block.step) : undefined;
  if (!step) return { day, progress };
  const next = taught(progress, step, now);
  return { day: planRest(day, course, next, now), progress: next };
}

/** On to the next step, or longer with this one. */
export function decided(day: Day, course: Course, progress: Progress, goOn: boolean, now: number): Next {
  const block = blockOf(day);
  const step = block.kind === 'enough' ? course.steps.find((s) => s.id === block.step) : undefined;
  if (!step) return { day, progress };
  const next = enoughAnswered(progress, step, goOn, now);
  return { day: goOn ? planRest(day, course, next, now) : day, progress: next };
}

/** What a part leaves behind when the player goes on from it: a card was shown, a song had its turn. */
function leaves(block: Block, steps: Step[], progress: Progress): Progress {
  const step = 'step' in block ? steps.find((s) => s.id === block.step) : undefined;
  if (!step) return progress;
  if (block.kind === 'card') return shown(progress, step, block.points);
  return block.kind === 'song' || block.kind === 'other' ? turned(progress, step.songs[block.nth]) : progress;
}

/** On to the next part. The session is written down before the last word. */
export function onward(day: Day, { steps }: Course, progress: Progress, now: number): Next {
  const seen = leaves(blockOf(day), steps, progress);
  const index = Math.min(day.index + 1, day.blocks.length - 1);
  const next = { ...day, index, at: now };
  if (day.blocks[index].kind !== 'end' || day.index === index) return { day: next, progress: seen };
  return { day: next, progress: closed(seen, day.blocks, currentStep(steps, seen, now), now, Math.max(1, Math.round(day.seconds / 60)), day.length) };
}

export const backward = (day: Day): Day => ({ ...day, index: Math.max(0, day.index - 1) });

/** Is the last word reached? */
export const isOver = (day: Day) => blockOf(day).kind === 'end';

/** Less than this is not a session. */
const TOO_SHORT = 4 * 60;

/** The player leaves early. What was done counts, when it was more than a moment. */
export function left(day: Day, { steps }: Course, progress: Progress, now: number): Progress {
  const done = day.blocks.slice(0, day.index + 1);
  if (isOver(day) || day.seconds < TOO_SHORT || !done.some((block) => ['drill', 'song', 'other', 'old'].includes(block.kind))) return progress;
  return closed(progress, done, currentStep(steps, progress, now), now, Math.round(day.seconds / 60), day.length);
}

// ---------- a session that was interrupted ----------

const KEY = 'guitair.session';
/** After this long a session is not picked up again: a new one fits the day better. */
const FRESH = 3 * 60 * 60 * 1000;

export const keepDay = (day: Day | null) => write(KEY, day && !isOver(day) ? JSON.stringify(day) : '');

/** The session that was interrupted a short while ago, or null. */
export function keptDay(steps: Step[], now: number): Day | null {
  try {
    const kept = JSON.parse(read(KEY) || 'null') as Day | null;
    if (!kept || now - kept.at > FRESH || !Array.isArray(kept.blocks) || !kept.blocks[kept.index] || kept.index < 1) return null;
    // A new version of the app may have other steps.
    if (kept.blocks.some((block) => 'step' in block && !steps.some((step) => step.id === block.step))) return null;
    return { ...kept, before: toProgress(kept.before) };
  } catch {
    return null;
  }
}
