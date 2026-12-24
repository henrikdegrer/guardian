// One session, from the first tap to the last word: what is planned, where the player is, and what an answer changes.
import { keyFor } from '../lib/instrument';
import { read, write } from '../lib/store';
import { saveProgress, toProgress, type Progress } from '../lib/progress';
import type { Instrument } from '../music/piece';
import { afterAnswers, afterLeftOut, answered, closed, currentStep, enoughAnswered, gapAnswered, judge, leftOutAnswered, planSession, putOff, reviewed, shown, taught, turned, type Block, type SongFacts } from './plan';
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

/** The road of an instrument and the songs on it. */
export interface Course { instrument: Instrument; steps: Step[]; songs: SongFacts[] }

export const begin = ({ instrument, steps, songs }: Course, progress: Progress, now: number, length: 'long' | 'short'): Day =>
  ({ length, blocks: planSession(steps, songs, progress, now, length, instrument), index: 0, seconds: 0, before: progress, at: now });

export const blockOf = (day: Day): Block => day.blocks[Math.min(day.index, day.blocks.length - 1)];

const minutesOf = (blocks: Block[]) => blocks.reduce((sum, block) => sum + block.minutes, 0);

/** Everything up to this part is behind the player, and the rest is planned anew: after a check, and when a step is finished. */
function planRest(day: Day, { instrument, steps, songs }: Course, progress: Progress, now: number): Day {
  const past = day.blocks.slice(0, day.index + 1);
  const asked = past.filter((block) => (block.kind === 'check' && !block.items) || block.kind === 'enough').length;
  return { ...day, blocks: [...past, ...afterAnswers(steps, songs, progress, now, minutesOf(past), asked, instrument)] };
}

/**
 * The answers to the whole check of a step that was left out. With `back` the player puts it back on the road. A gap that
 * was just found gets its card and its exercise today, and a step that is back on the road may be the step of today, so
 * then the rest of the session is planned anew.
 */
function leftOutChecked(day: Day, { instrument, steps, songs }: Course, progress: Progress, step: Step, yes: boolean[], back: boolean, now: number): Next {
  const next = leftOutAnswered(progress, step, yes, back, now);
  const verdict = judge(yes);
  if (verdict === 'known' || (verdict === 'lesson' && !back)) return { day, progress: next };
  const past = day.blocks.slice(0, day.index + 1);
  return { day: { ...day, blocks: [...past, ...afterLeftOut(steps, songs, next, now, minutesOf(past), instrument)] }, progress: next };
}

/** "Not today" on the check of a step that was left out. */
export const notToday = (day: Day, _: Course, progress: Progress, now: number): Next => ({ day, progress: putOff(progress, now) });

/** The answers to a quick check, to the question of a gap, or to a step that came back. `back` belongs to a step that was left out. */
export function checked(day: Day, course: Course, progress: Progress, yes: boolean[], now: number, back = false): Next {
  const block = blockOf(day);
  const step = block.kind === 'check' ? course.steps.find((s) => s.id === block.step) : undefined;
  if (block.kind !== 'check' || !step) return { day, progress };
  if (block.leftOut) return leftOutChecked(day, course, progress, step, yes, back, now);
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
  return block.kind === 'song' || block.kind === 'other' ? turned(progress, step, step.songs[block.nth]) : progress;
}

/** On to the next part. The session is written down before the last word. */
export function onward(day: Day, { steps }: Course, progress: Progress, now: number): Next {
  const seen = leaves(blockOf(day), steps, progress);
  const index = Math.min(day.index + 1, day.blocks.length - 1);
  const next = { ...day, index, at: now };
  if (day.blocks[index].kind !== 'end' || day.index === index) return { day: next, progress: seen };
  return { day: next, progress: closed(seen, day.blocks, currentStep(steps, seen, now), now, Math.max(1, Math.round(day.seconds / 60)), day.length) };
}

/** Is the last word reached? */
export const isOver = (day: Day) => blockOf(day).kind === 'end';

/** Less than this is not a session. */
const TOO_SHORT = 4 * 60;

/** Would the session count if it ended now? It does when it was more than a moment and something was played. */
export const counts = (day: Day): boolean =>
  !isOver(day) && day.seconds >= TOO_SHORT && day.blocks.slice(0, day.index + 1).some((block) => ['drill', 'song', 'other', 'old'].includes(block.kind));

/** The player ends the session early. What was done counts, and a song in which they stopped had its turn. */
function left(day: Day, { steps }: Course, progress: Progress, now: number): Progress {
  if (!counts(day)) return progress;
  const block = blockOf(day);
  const seen = block.kind === 'song' || block.kind === 'other' ? leaves(block, steps, progress) : progress;
  return closed(seen, day.blocks.slice(0, day.index + 1), currentStep(steps, seen, now), now, Math.round(day.seconds / 60), day.length);
}

// ---------- a session that was interrupted ----------

const KEY = 'guitair.session';
/** After this long a session is not picked up again: a new one fits the day better. */
const FRESH = 3 * 60 * 60 * 1000;

export const keepDay = (day: Day | null, instrument: Instrument) => write(keyFor(KEY, instrument), day && !isOver(day) ? JSON.stringify(day) : '');

/** The parts of a session that belong to no step. */
const LOOSE: Block['kind'][] = ['ready', 'old', 'liked', 'start', 'end'];

/** Another version of the app may have other steps, cards, exercises or songs, and a later one other kinds of parts. */
function exists(block: Block, steps: Step[]): boolean {
  if (!('step' in block)) return LOOSE.includes(block.kind);
  const step = steps.find((s) => s.id === block.step);
  if (!step) return false;
  switch (block.kind) {
    case 'card': return block.points.every((i) => step.points[i]);
    case 'watch': return !!step.mistakes[block.mistake];
    case 'line': return !!step.reads?.[block.nth];
    case 'check': return (block.items ?? []).every((i) => step.check.items[i]);
    case 'spot': case 'song': case 'other': return !!step.songs[block.nth];
    case 'cold': case 'drill': case 'again': return !!step.drills[block.form];
    case 'enough': return true;
    default: return false;
  }
}

/** The session that was not brought to its end, whenever that was, or null. */
function stored({ instrument, steps }: Course): Day | null {
  try {
    const kept = JSON.parse(read(keyFor(KEY, instrument)) || 'null') as Day | null;
    if (!kept || !Number.isFinite(kept.at) || !Number.isFinite(kept.seconds) || !Array.isArray(kept.blocks) || !kept.blocks[kept.index] || kept.index < 1) return null;
    return kept.blocks.every((block) => exists(block, steps)) ? { ...kept, before: toProgress(kept.before) } : null;
  } catch {
    return null;
  }
}

/** The session that was left a short while ago and can go on where it was, or null. */
export function keptDay(course: Course, now: number): Day | null {
  const kept = stored(course);
  return kept && Math.abs(now - kept.at) <= FRESH ? kept : null;
}

/** Is there a session that was left too long ago to go on? */
export const isStale = (course: Course, now: number): boolean => !!stored(course) && !keptDay(course, now);

/**
 * Closes the session that was left and is not picked up any more: what was done in it counts. For the start of the app and,
 * with `all`, before a new session begins, also when the old one could still go on.
 */
export function settle(course: Course, progress: Progress, now: number, all = false): Progress {
  const kept = stored(course);
  if (!kept || (!all && keptDay(course, now))) return progress;
  keepDay(null, course.instrument);
  const after = left(kept, course, progress, kept.at);
  if (after !== progress) saveProgress(after, course.instrument);
  return after;
}

/** For the start of the app and for a backup: a new version may no longer have the question of an open gap. */
export function cleaned(steps: Step[], progress: Progress): Progress {
  const gaps = Object.fromEntries(Object.entries(progress.gaps).filter(([id, gap]) => gap.items.every((i) => steps.find((step) => step.id === id)?.check.items[i])));
  return { ...progress, gaps };
}
