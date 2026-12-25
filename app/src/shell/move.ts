// Moving on the road without playing it: skipping ahead, and being placed again by what the player says they can play.
// Both leave steps out, and nothing else. Both can be taken back until the first session at the new place is over.
import type { Course } from '../lessons/day';
import { currentStep, road } from '../lessons/plan';
import { TILES, type Tile } from '../lessons/tiles';
import type { Step } from '../lessons/types';
import { keyFor } from '../lib/instrument';
import { isFinished, isLeftOut, type Progress } from '../lib/progress';
import { read, write } from '../lib/store';
import type { Instrument } from '../music/piece';
import { isPicked, keepPicked, pickedStep, picking, unpicked, type Picked } from './road';

type Roadmap = Pick<Course, 'instrument' | 'steps'>;
type Entry = Progress['done'][string];

/**
 * When steps that are left out come back, for the pages that leave them out. The checks come in the order of the road and
 * not in every session, so after many steps the last one waits for weeks. The pages say so before the player decides.
 */
export const comesBack = (steps: number): string => (steps === 1
  ? 'It comes back once as a short check, after a week.'
  : 'Each comes back once as a short check: the first after a week, then at most one in two sessions, the earliest step first.');

/**
 * How things stand: the progress, and the note the Road keeps of a step the player picked, where it counts. A move changes
 * both together, or "Back to step N" on the Road would lead to a place that is no longer there.
 */
export interface Stand { progress: Progress; picked: Picked | null }

/**
 * These steps are left out. A step that is behind the player already stays as it is, and so does one that was finished
 * before the player picked it to work on it again: it is finished as before, because what was earned never becomes "left
 * out". A picked step that is behind the player now is no longer picked.
 */
function leaveOut(before: Progress, picked: Picked | null, out: Step[], now: number): Progress {
  const progress = isPicked(before, picked) && picked.done && out.some(({ id }) => id === picked.step) ? unpicked(before, picked) : before;
  const done = { ...progress.done };
  for (const { id } of out) if (!done[id]) done[id] = { at: now, how: 'skipped' };
  const { chosen, ...rest } = progress;
  return { ...rest, done, ...(chosen && !done[chosen] ? { chosen } : {}) };
}

// ---------- skip ahead ----------

/**
 * A skip that can be made: where Today is afterwards, the steps it leaves out, and the progress. `given` are steps it does
 * not leave out although they lie before the landing place: the player was working on them again, and they are finished
 * as they were before. After a skip no step is picked: the picked step is the step of today, and it is behind the player then.
 */
export interface Skip { to: Step; out: Step[]; given: Step[]; after: Progress }

/**
 * The skips that can be made now, the shortest first. A skip leaves out the open steps of the road from its beginning up
 * to a point. Where the player lands is what the road brings next by its own rule, so that no page promises a step that
 * Today then does not show: a step that was begun earlier comes before the others, as always. Every landing place is
 * offered once, with as few steps left out as it takes.
 */
export function skipsFrom(course: Roadmap, progress: Progress, now: number): Skip[] {
  const { steps, instrument } = course;
  const here = currentStep(steps, progress, now);
  const picked = pickedStep(progress, instrument);
  const open = road(steps, now, progress).filter(({ id }) => !progress.done[id]);
  const found: Skip[] = [];
  for (let n = 1; n < open.length; n += 1) {
    const passed = open.slice(0, n);
    const left = leaveOut(progress, picked, passed, now);
    // Like a step that is picked on the road: who moves by hand has a place, also before the first session.
    const after: Progress = { ...left, start: left.start ?? 'found' };
    const to = currentStep(steps, after, now);
    if (!to || to === here || found.some((skip) => skip.to === to)) continue;
    // What the page names as left out is what is left out afterwards, and nothing else.
    found.push({ to, out: passed.filter(({ id }) => isLeftOut(after, id)), given: passed.filter(({ id }) => isFinished(after, id)), after });
  }
  return found;
}

// ---------- place me again ----------

/** A tile is done when the app knows all of its steps, ticked when all of them are behind the player, and open otherwise. */
export const tileState = (tile: Tile, progress: Progress): 'done' | 'ticked' | 'open' =>
  (tile.steps.every((id) => isFinished(progress, id)) ? 'done' : tile.steps.every((id) => progress.done[id]) ? 'ticked' : 'open');

/** The tiles as they stand before the player has said anything. */
export const ticksOf = (instrument: Instrument, progress: Progress): boolean[] => TILES[instrument].map((tile) => tileState(tile, progress) !== 'open');

/**
 * How things stand after "Use this place". A ticked tile leaves out its steps that are still open. A tile from which the
 * player took the tick away opens its steps again that were left out earlier. A tile the player left without a tick, as it
 * stood, changes nothing: of two steps one may have been left out by a skip, and nobody asked to open it. Steps that were
 * finished by a check or by lessons are never touched, and neither are the steps without a tile. From now on every open
 * step begins with its quick check.
 *
 * A step the player picked on the Road stays the step of today, unless its tile was ticked. "Back to step N" then leads to
 * where the road is without it, as the tiles have left it. When that is the picked step itself, nothing is picked any more.
 */
export function placing(course: Roadmap, before: Progress, picked: Picked | null, ticked: boolean[], now: number): Stand {
  const tiles = TILES[course.instrument];
  const stood = ticksOf(course.instrument, before);
  const ticks = new Set(tiles.flatMap((tile, i) => (ticked[i] ? tile.steps : [])));
  const taken = new Set(tiles.flatMap((tile, i) => (stood[i] && !ticked[i] ? tile.steps : [])));
  const left = leaveOut(before, picked, course.steps.filter(({ id }) => ticks.has(id)), now);
  const done = Object.fromEntries(Object.entries(left.done).filter(([id, entry]) => !(entry.how === 'skipped' && taken.has(id))));
  const progress: Progress = { ...left, done, start: 'finding' };
  if (!isPicked(progress, picked)) return { progress, picked: null };
  const base = currentStep(course.steps, unpicked(progress, { ...picked, from: undefined }), now);
  if (base?.id !== picked.step) return { progress, picked: { ...picked, from: base?.id } };
  const { chosen: _, ...rest } = progress;
  return { progress: rest, picked: null };
}

/** The progress after "Use this place", for the page that shows the place before it is used. */
export const placed = (course: Roadmap, progress: Progress, ticked: boolean[], now: number): Progress =>
  placing(course, progress, pickedStep(progress, course.instrument), ticked, now).progress;

// ---------- the way back ----------

const KEY = 'guitair.moved';

/** One thing a move changed: how it was, and how the move left it. A side that is missing means that there was nothing. */
interface Change<T> { was?: T; now?: T }

/**
 * The last skip or placement: when it was, the step of today before it, and exactly what it changed. The chosen step is
 * written down also when the move left it alone, because a step that is tried on the Road and given back changes it.
 * `picked` is the note of a step picked on the Road, as it counted before the move and after it.
 */
export interface Move {
  at: number;
  from?: string;
  done: Record<string, Change<Entry>>;
  cards?: Record<string, Change<number>>;
  asked?: Record<string, Change<number>>;
  start?: Change<Progress['start']>;
  chosen?: Change<string>;
  picked?: Change<Picked>;
}

const sameEntry = (a?: Entry, b?: Entry) => a?.at === b?.at && a?.how === b?.how && a?.seen === b?.seen && a?.out === b?.out && a?.open === b?.open;
const sameValue = <T,>(a?: T, b?: T) => a === b;
const sameNote = (a?: Picked | null, b?: Picked | null) =>
  a?.step === b?.step && a?.from === b?.from && sameEntry(a?.done, b?.done) && a?.cards === b?.cards && a?.asked === b?.asked;

/** What differs between two lots of entries. */
function changesIn<T>(before: Record<string, T>, after: Record<string, T>, same: (a?: T, b?: T) => boolean): Record<string, Change<T>> {
  const ids = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((id) => !same(before[id], after[id]));
  return Object.fromEntries(ids.map((id) => [id, { was: before[id], now: after[id] }]));
}

/** Do two lots of progress differ in what a move can change? */
const moved = (a: Progress, b: Progress) => (['done', 'cards', 'asked', 'start', 'chosen'] as const).some((key) => JSON.stringify(a[key]) !== JSON.stringify(b[key]));

/**
 * Writes down what a skip or a placement changed, beside the progress, and keeps the note of a picked step in step with
 * it: `picked` is the note that counts after the move, and after a skip there is none. A move that changed nothing leaves
 * no trace.
 */
export function keepMove({ instrument, steps }: Roadmap, before: Progress, after: Progress, now: number, picked: Picked | null = null) {
  const was = pickedStep(before, instrument);
  const move: Move = {
    at: now,
    from: currentStep(steps, before, now)?.id,
    done: changesIn(before.done, after.done, sameEntry),
    cards: changesIn(before.cards, after.cards, sameValue),
    asked: changesIn(before.asked, after.asked, sameValue),
    ...(before.start !== after.start ? { start: { was: before.start, now: after.start } } : {}),
    ...(before.chosen || after.chosen ? { chosen: { was: before.chosen, now: after.chosen } } : {}),
    ...(was || picked ? { picked: { ...(was ? { was } : {}), ...(picked ? { now: picked } : {}) } } : {}),
  };
  if (moved(before, after)) write(keyFor(KEY, instrument), JSON.stringify(move));
  keepPicked(picked, instrument);
}

/** The last move, as long as it can be taken back: until a session after it is over. */
export function lastMove(progress: Progress, instrument: Instrument): Move | null {
  try {
    const move = JSON.parse(read(keyFor(KEY, instrument)) || 'null') as Move | null;
    if (!move || !Number.isFinite(move.at) || typeof move.done !== 'object' || !move.done) return null;
    return progress.sessions.some((session) => session.at > move.at) ? null : move;
  } catch {
    return null;
  }
}

/** The lessons start over, a backup comes in, or a session is over: there is nothing to take back any more. */
export const forgetMove = (instrument: Instrument) => write(keyFor(KEY, instrument), '');

/** Is a move written down that can no longer be taken back? Then it only lies around. */
export const isStaleMove = (progress: Progress, instrument: Instrument): boolean => !!read(keyFor(KEY, instrument)) && !lastMove(progress, instrument);

/**
 * How things stand when the move is taken back. What the move changed is put back, but only where things are still as the
 * move left them: what was earned since stays. `picked` is the note of the Road that counts now.
 *
 * The chosen step goes back to what it was in any case. Since the move it can only have changed on the Road, and a step
 * that was tried there and given back leaves the place of the move behind as the chosen step, which is no choice of the
 * player. A step that is still picked since the move stays picked: it is taken back first and picked again at the end, so
 * that what the Road keeps of it fits the road as it is then, and "Back to step N" leads to a step that is there. A step
 * that was picked before the move is picked as before, with its note as it was.
 */
function back(course: Roadmap, progress: Progress, move: Move, picked: Picked | null, now: number): Stand {
  const since = picked && !sameNote(picked, move.picked?.now) ? picked : null;
  const base = since ? unpicked(progress, since) : progress;
  const put = <T,>(all: Record<string, T>, changes: Record<string, Change<T>> = {}, same: (a?: T, b?: T) => boolean): Record<string, T> => {
    const out = { ...all };
    for (const [id, { was, now: left }] of Object.entries(changes)) {
      if (!same(out[id], left)) continue;
      if (was === undefined) delete out[id]; else out[id] = was;
    }
    return out;
  };
  const { start, chosen: _, ...rest } = base;
  const startNow = move.start && start === move.start.now ? move.start.was : start;
  const chosen = move.chosen?.was;
  const before: Progress = {
    ...rest,
    done: put(base.done, move.done, sameEntry),
    cards: put(base.cards, move.cards, sameValue),
    asked: put(base.asked, move.asked, sameValue),
    ...(startNow ? { start: startNow } : {}),
    ...(chosen ? { chosen } : {}),
  };
  const stand: Stand = { progress: before, picked: isPicked(before, move.picked?.was) ? move.picked.was : null };
  const step = since && course.steps.find(({ id }) => id === since.step);
  if (!step) return stand;
  const again = picking(course, stand.progress, stand.picked, step, now);
  // A finished step the player works on again goes on where it is now: picking it again must not begin it anew.
  const kept = again.picked?.done && again.picked.done.how !== 'skipped' && since.done && since.done.how !== 'skipped';
  if (!kept) return again;
  const { [step.id]: __, ...cards } = again.progress.cards;
  const { [step.id]: ___, ...asked } = again.progress.asked;
  const [shown, last] = [progress.cards[step.id], progress.asked[step.id]];
  return { ...again, progress: { ...again.progress, cards: shown === undefined ? cards : { ...cards, [step.id]: shown }, asked: last === undefined ? asked : { ...asked, [step.id]: last } } };
}

/** The way back that Today offers: how things would stand, and the step of today then. Null when it would change nothing. */
export function wayBack(course: Roadmap, progress: Progress, now: number): (Stand & { step?: Step; number: number; same: boolean }) | null {
  const { instrument, steps } = course;
  const move = lastMove(progress, instrument);
  if (!move) return null;
  const stand = back(course, progress, move, pickedStep(progress, instrument), now);
  if (!moved(stand.progress, progress)) return null;
  const step = currentStep(steps, stand.progress, now);
  return { ...stand, step, number: step ? road(steps, now, stand.progress).indexOf(step) + 1 : 0, same: step === currentStep(steps, progress, now) };
}

/** Takes the move back: the progress as it is then. The note of the Road goes with it, and the record of the move is dropped. */
export function takenBack(course: Roadmap, progress: Progress, move: Move, now: number): Progress {
  const stand = back(course, progress, move, pickedStep(progress, course.instrument), now);
  keepPicked(stand.picked, course.instrument);
  forgetMove(course.instrument);
  return stand.progress;
}
