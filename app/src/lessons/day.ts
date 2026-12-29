// One session, from the first tap to the last word: what is planned, where the player is, and what an answer changes.
import { keyFor } from '../lib/instrument';
import { read, write } from '../lib/store';
import { saveProgress, told, toProgress, type Progress } from '../lib/progress';
import type { Instrument } from '../music/piece';
import { afterAnswers, afterLeftOut, answered, cardsToday, closed, currentStep, enoughAnswered, gapAnswered, judge, leftOutAnswered, planSession, putOff, reviewed, shown, taught, turned, watched, type Block, type SongFacts } from './plan';
import { CAME_BACK, NEVER, TIRES, asksTonight, cardName, cardOf, isAsked, isBehind, isFarAhead, isKnown, lineToday, missesOf, noteId, wasShown, type Answered, type Asked } from './quiz';
import { sameEvening, songAt, songKey } from './songs';
import { listed } from './thingPages';
import { THINGS } from './things';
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
  /**
   * How the player went through the parts so far, by their place in `blocks`. A part that is missing is not known, and in a
   * session that an earlier version of the app began none is.
   */
  went?: Record<number, Went>;
}

/** Was the part gone through, or passed over with "Skip"? And the songs that were played in it. */
export interface Went { done: boolean; songs?: string[] }

/** What a tap in a session leads to: the session goes on and the progress changes. */
export interface Next { day: Day; progress: Progress }

/** The road of an instrument and the songs on it. */
export interface Course { instrument: Instrument; steps: Step[]; songs: SongFacts[] }

export const begin = ({ instrument, steps, songs }: Course, progress: Progress, now: number, length: 'long' | 'short'): Day =>
  ({ length, blocks: planSession(steps, songs, progress, now, length, instrument), index: 0, seconds: 0, before: progress, at: now, went: {} });

/**
 * A song has begun in the part that is open, or something was counted or answered in it. So this part is not passed over any
 * more, however the player leaves it, and also when the app was closed in between.
 */
export function sounded(day: Day, song?: string): Day {
  const { done = false, songs = [] } = day.went?.[day.index] ?? {};
  if (!day.went || (done && (!song || songs.includes(song)))) return day;
  const all = song && !songs.includes(song) ? [...songs, song] : songs;
  return { ...day, went: { ...day.went, [day.index]: { done: true, ...(all.length ? { songs: all } : {}) } } };
}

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

/** On to the next step, or longer with this one. `all`: every question was answered with yes. */
export function decided(day: Day, course: Course, progress: Progress, goOn: boolean, now: number, all = true): Next {
  const block = blockOf(day);
  const step = block.kind === 'enough' ? course.steps.find((s) => s.id === block.step) : undefined;
  if (!step) return { day, progress };
  const next = enoughAnswered(progress, step, goOn, now, all);
  return { day: goOn ? planRest(day, course, next, now) : day, progress: next };
}

/**
 * What a part leaves behind when the player goes on from it: a card or a mistake was shown, a song had its turn, also when it
 * was passed over. Five minutes at the piano only repeat the song of last time. That is no turn, or the songs would run ahead
 * of their cards.
 */
function leaves(day: Day, { instrument, steps }: Course, progress: Progress, now: number, passed: boolean): Progress {
  const block = blockOf(day);
  const step = 'step' in block ? steps.find((s) => s.id === block.step) : undefined;
  if (!step) return progress;
  // The day of a card with questions is kept, so that it does not come back too soon. One that came back was no new card.
  if (block.kind === 'card') return block.points.filter((card) => isAsked(step, card)).reduce((p, card) => told(p, cardName(step.id, step.points[card].title), block.back ? CAME_BACK : 1, now), block.back ? progress : shown(progress, step, block.points));
  if (block.kind === 'watch') return watched(progress, step, block.mistake, now);
  if (instrument === 'piano' && day.length === 'short') return progress;
  return block.kind === 'song' || block.kind === 'other' ? turned(progress, step, songAt(step, block.nth)!, passed) : progress;
}

/** On to the next part. The session is written down before the last word. `passed`: the player passed this part over. */
export function onward(day: Day, course: Course, progress: Progress, now: number, passed = false): Next {
  const went = day.went?.[day.index] ?? { done: !passed };
  const seen = leaves(day, course, progress, now, !went.done);
  const index = Math.min(day.index + 1, day.blocks.length - 1);
  const next = { ...day, index, at: now, ...(day.went ? { went: { ...day.went, [day.index]: went } } : {}) };
  if (day.blocks[index].kind !== 'end' || day.index === index) return { day: next, progress: seen };
  return { day: next, progress: closed(seen, day.blocks, currentStep(course.steps, seen, now), now, Math.max(1, Math.round(day.seconds / 60)), day.length) };
}

// ---------- the quick questions ----------

/** At the piano: the rhythm to echo in this session, another one every time. */
export function echoToday(steps: Step[], progress: Progress, now: number): string | undefined {
  const rhythms = (currentStep(steps, progress, now) ?? steps.at(-1))?.rhythms ?? [];
  return rhythms[progress.sessions.length % rhythms.length];
}

/**
 * The quick questions of a session, at its very start. None in the first session of all, in five minutes or after a long
 * break. None on an evening that has its questions already: a quick check, one that comes back, "Good enough to go on?" or
 * the end of "Find your place". And none when some were answered, or a card was shown, a short while ago.
 */
export function questionsOf(day: Day, { steps }: Course, progress: Progress, now: number): Asked[] {
  const usual = day.length === 'long' && day.index === 0 && day.blocks[0].kind === 'ready' && progress.sessions.length > 0
    && !day.blocks.some((block) => block.kind === 'check' || block.kind === 'enough' || block.kind === 'start' || (block.kind === 'old' && block.away));
  if (!usual || Object.values(progress.quiz).some((list) => list.some(({ at }) => sameEvening(at, now)))) return [];
  return asksTonight(steps, currentStep(steps, progress, now), progress, now, echoToday(steps, progress, now));
}

/**
 * With the answers everything after "Get ready" is planned anew. When they leave out the last card of a step, "Good enough
 * to go on?" waits until next time, because this evening has had its questions.
 */
export function answeredAll(day: Day, { instrument, steps, songs }: Course, progress: Progress, now: number): Next {
  return { day: { ...day, blocks: [day.blocks[0], ...planSession(steps, songs, progress, now, day.length, instrument, false).slice(1)] }, progress };
}

/** The titles of the cards that would still come, and that nobody needs, because the player knows what they say. */
const needless = (steps: Step[], progress: Progress): string[] =>
  steps.flatMap((step) => step.points.flatMap(({ title }, card) => (!isBehind(progress, step, card) && isKnown(progress, step, card) ? [title] : [])));

/** What follows from the answers: a sentence or two, and a few words beside every question that was not right. */
export interface Follows {
  say: string;
  notes: Record<string, string>;
  /** The last sentence points to "Place me again". Its day is kept once it was shown. */
  far: boolean;
}

/**
 * `day` is planned with the answers already, and `was` is the same evening before them. What is said here is read from these
 * two plans, so that nothing is promised that does not come.
 */
export function followsFrom(was: Day, day: Day, { steps }: Course, progress: Progress, given: Answered[], now: number): Follows {
  const before = needless(steps, day.before);
  const out = needless(steps, progress).filter((title) => !before.includes(title)).map((title) => `“${title}”`);
  const cardsIn = ({ blocks }: Day) => blocks.flatMap((block) => (block.kind === 'card' ? block.points.map((card) => ({ step: steps.find(({ id }) => id === block.step)!, card, block })) : []));
  const cards = cardsIn(day);
  const back = cards.find(({ block }) => block.back);
  // Today has promised it under "Worth a look", and a right answer has made it needless.
  const gone = back ? undefined : cardsIn(was).find(({ block }) => block.back);
  const here = currentStep(steps, progress, now);
  // It was left out already, and now one of its questions was missed.
  const needed = before.filter((title) => !needless(steps, progress).includes(title) && cards.some(({ step, card }) => step.points[card].title === title)).map((title) => `“${title}”`);
  // For how long it waits nobody can say: next time another card can come back.
  const waits = back?.block.part === 'new' && here && cardsToday(here, progress).length > 0;
  const says = [
    needed.length > 0 && `${listed(needed)} ${needed.length > 1 ? 'are' : 'is'} needed after all.`,
    out.length > 0 && `You know ${listed(out)} already, so ${out.length > 1 ? 'these cards are' : 'that card is'} left out.`,
    back && `“${back.step.points[back.card].title}” comes ${wasShown(progress, back.step, back.card) ? 'once more ' : ''}today.${waits ? ' The new card waits.' : ''}`,
    gone && `“${gone.step.points[gone.card].title}” is not needed today.`,
  ].filter(Boolean);

  const read = day.blocks.flatMap((block) => (block.kind === 'line' ? [steps.find(({ id }) => id === block.step)!.reads![block.nth]] : []))[0];
  const line = read && lineToday(read, progress, now);

  const noteOf = ({ id, why }: Answered): string => {
    if (why === 'echo') return 'the echo goes slower';
    if (line?.missed && id === noteId(line.first)) return 'today’s line begins on it';
    const thing = THINGS.find((one) => one.id === id)!;
    const step = steps.find((one) => one.id === thing.step)!;
    const card = cardOf(step, thing);
    // What is asked only from a later step on does not stand on its card.
    if (!thing.from && cards.some((one) => one.step === step && one.card === card)) return 'its card comes today';
    if (!isBehind(progress, step, card)) return 'comes later';
    // After the third miss in a row it rests for some weeks. After the ninth it is not asked again, and nothing is promised.
    const misses = missesOf(progress, id, now);
    return misses % TIRES ? 'comes back soon' : misses < NEVER ? 'comes back in some weeks' : '';
  };
  // Knowing is not playing, so this is only a hint. It would be a strange one beside a card that comes back.
  const far = !back && isFarAhead(progress, given, now);
  return {
    say: `${says.join(' ') || `${given.every(({ right }) => right) ? 'You knew all of it. ' : ''}Today goes on as planned.`}${far ? ' If the playing feels easy too, “Place me again” on the Road looks for a later step.' : ''}`,
    far,
    notes: Object.fromEntries(given.flatMap((one) => (one.right ? [] : [[one.id, noteOf(one)]]))),
  };
}

/** Is the last word reached? */
export const isOver = (day: Day) => blockOf(day).kind === 'end';

/** Less than this is not a session. */
const TOO_SHORT = 4 * 60;

/** Would the session count if it ended now? It does when it was more than a moment and something was played. */
export const counts = (day: Day): boolean =>
  !isOver(day) && day.seconds >= TOO_SHORT && day.blocks.slice(0, day.index + 1).some((block) => ['drill', 'song', 'other', 'old'].includes(block.kind));

/** The player ends the session early. What was done counts, and a song in which they stopped had its turn, also when it never began. */
function left(day: Day, course: Course, progress: Progress, now: number): Progress {
  if (!counts(day)) return progress;
  const block = blockOf(day);
  const seen = block.kind === 'song' || block.kind === 'other' ? leaves(day, course, progress, now, !!day.went && !day.went[day.index]?.done) : progress;
  return closed(seen, day.blocks.slice(0, day.index + 1), currentStep(course.steps, seen, now), now, Math.round(day.seconds / 60), day.length);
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
    case 'spot': case 'song': case 'other': return !!songAt(step, block.nth);
    case 'cold': case 'drill': case 'again': return !!step.drills[block.form];
    case 'enough': return true;
    default: return false;
  }
}

/**
 * A part as it was stored, with its song where the list of the step has it now: another version of the app can have the songs in
 * another order. The place alone counts only where no name was stored, and where no other song than the one in this place was `begun`
 * in the part. When the step does not have the song any more, this part shows the songs that the player knows, and no song gets a
 * turn for it. Hard bars that still lie `ahead` go with their song.
 */
function songFound(block: Block, ahead: boolean, steps: Step[], begun: string[] = []): Block[] {
  if (block.kind !== 'spot' && block.kind !== 'song' && block.kind !== 'other') return [block];
  const step = steps.find(({ id }) => id === block.step);
  if (!step || (!block.song && (!begun.length || begun.includes(step.songs[block.nth]?.id)))) return [block];
  const nth = [...step.songs, ...(step.resting ?? [])].findIndex((entry) => songKey(entry) === block.song);
  if (nth >= 0) return [{ ...block, nth }];
  return ahead && block.kind === 'spot' ? [] : [{ part: block.part, kind: 'old', minutes: block.minutes }];
}

/** How the parts went, as it was stored. */
function toWent(value: unknown): Day['went'] {
  if (typeof value !== 'object' || value === null) return undefined;
  return Object.fromEntries(Object.entries(value as Record<string, Partial<Went> | null>).flatMap(([i, one]) => (typeof one?.done === 'boolean'
    ? [[i, { done: one.done, ...(Array.isArray(one.songs) ? { songs: one.songs.filter((id) => typeof id === 'string') } : {}) }]] : [])));
}

/** The session that was not brought to its end, whenever that was, or null. */
function stored({ instrument, steps }: Course): Day | null {
  try {
    const kept = JSON.parse(read(keyFor(KEY, instrument)) || 'null') as Day | null;
    if (!kept || !Number.isFinite(kept.at) || !Number.isFinite(kept.seconds) || !Array.isArray(kept.blocks) || !kept.blocks[kept.index] || kept.index < 1) return null;
    const went = toWent(kept.went);
    const blocks = kept.blocks.flatMap((block, i) => songFound(block, i > kept.index, steps, went?.[i]?.songs));
    return blocks.every((block) => exists(block, steps)) ? { ...kept, blocks, before: toProgress(kept.before), went } : null;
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
  return after === progress ? progress : saveProgress(after, course.instrument);
}

/** For the start of the app and for a backup: a new version may no longer have the question of an open gap. */
export function cleaned(steps: Step[], progress: Progress): Progress {
  const gaps = Object.fromEntries(Object.entries(progress.gaps).filter(([id, gap]) => gap.items.every((i) => steps.find((step) => step.id === id)?.check.items[i])));
  return { ...progress, gaps };
}
