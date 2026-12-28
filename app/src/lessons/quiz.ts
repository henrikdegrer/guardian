// The quick questions: which ones are due today, and what the answers so far say. Nothing here changes the progress. The
// answers are kept as they are, and everything that follows from them is worked out anew each time.
import type { Progress, Score } from '../lib/progress';
import { isBlack } from '../piano/music/keys';
import { sameEvening } from './songs';
import { THINGS, type Thing } from './things';
import type { Exercise, Step } from './types';

const DAY = 86_400_000;
/** So many days later is the same hour of another day, also when that is a little earlier. */
const LEEWAY = DAY / 2;

/** So many questions in a session, and so many while the ones that look ahead are right. */
export const MOST = 3;
export const LONGEST = 5;
/** So many days a thing rests after one, two and three right answers in a row, like a finished step. After four it is known for good. */
const RESTS = [7, 21, 56];
/** After so many misses in a row a thing rests as well, for so many days, and after as many again for longer. After the third time it is never asked again. */
export const TIRES = 3;
const TIRED = [14, 56];
/** So many misses in a row are enough for good. */
export const NEVER = TIRES * (TIRED.length + 1);
/** The rhythm of the echo takes longer than a look at a note, so one is asked only once in so many days. */
const RHYTHM = 5;
/** After a look ahead that was not known the next one waits for so many days, or for one day while most of them were right. */
const PAUSE = 7;
/** So many steps after the one of today are looked ahead to, and a card about which nothing was asked yet lies at most so many steps back. */
const REACH = 2;
const BACK = 3;
/** A card comes back once in so many days at most, like an old habit, and so does the word about "Place me again". */
const AGAIN = 28;
/** After so many clean lines in a row the next one has jumps, also before the step that teaches them. */
const CLEAN = 3;

// ---------- the answers so far ----------

/** The answers about one thing, only the first of every evening: that one was cold. A day that lies ahead comes from a clock that was wrong once. */
export const answersTo = (p: Progress, id: string, now = Infinity): Score[] =>
  (p.quiz[id] ?? []).filter(({ at }) => at <= now).filter(({ at }, i, all) => i === 0 || !sameEvening(at, all[i - 1].at));

/** How many answers at the end of the list are this one. */
function inRow(list: Score[], n: number): number {
  let row = 0;
  while (row < list.length && list[list.length - 1 - row].n === n) row += 1;
  return row;
}

/** On how many evenings in a row, up to the last one, a thing was missed. */
export const missesOf = (p: Progress, id: string, now = Infinity): number => inRow(answersTo(p, id, now), 0);

/** Was a day less than four weeks ago? */
const isRecent = (at: number, now: number): boolean => now - at < AGAIN * DAY - LEEWAY;

/** Was a quick question ever answered? The other names also come from the cards that were shown and from the lines that were read. */
export const wasAsked = (p: Progress): boolean => Object.keys(p.quiz).some((name) => !/^(card|note|line) /.test(name));

// ---------- what they say about the cards ----------

/** The place of its card in the step of a thing. */
export const cardOf = (step: Step, thing: Thing): number => step.points.findIndex(({ title }) => title === thing.card);
/** Does a card lie behind the player? It was shown or passed over, or its step is finished or left out. */
export const isBehind = (p: Progress, step: Step, card: number): boolean => !!p.done[step.id] || (p.cards[step.id] ?? 0) > card;

const thingsOf = (step: Step, card: number): Thing[] => THINGS.filter((thing) => thing.step === step.id && thing.card === step.points[card]?.title);
/** Is there a question about this card? */
export const isAsked = (step: Step, card: number): boolean => thingsOf(step, card).length > 0;

/** Under this name stand the days on which a card was shown: 1 is as a new one, and 2 is that it came back. Two steps can have a card with the same title. */
export const cardName = (step: string, title: string): string => `card ${step} ${title}`;
export const CAME_BACK = 2;
const daysOf = (p: Progress, step: Step, card: number): Score[] => p.quiz[cardName(step.id, step.points[card].title)] ?? [];

/**
 * Does the player know a card before it comes? Two things that may be asked before it were right, and nothing about it was
 * missed the last time. A card that was shown once is never left out: whoever takes its step again on the Road gets it again.
 */
export function isKnown(p: Progress, step: Step, card: number): boolean {
  if (daysOf(p, step, card).length) return false;
  const last = thingsOf(step, card).flatMap(({ id, ahead }) => answersTo(p, id).slice(-1).map(({ n }) => ({ n, ahead })));
  return last.every(({ n }) => n === 1) && last.filter(({ ahead }) => ahead).length >= 2;
}

/**
 * Was this card shown, as far as anybody can know? One without a day was shown by an earlier version of the app, or it was
 * passed over because two answers about it were right, the first ones or later ones. In a step that ended with a quick check or
 * was left out nobody can know it: one card about an open question or a rare chord makes all the cards before it count.
 */
export const wasShown = (p: Progress, step: Step, card: number): boolean => daysOf(p, step, card).length > 0
  || ((p.cards[step.id] ?? 0) > card && (p.done[step.id]?.how ?? 'lesson') === 'lesson' && thingsOf(step, card).filter(({ id, ahead }) => ahead && answersTo(p, id).some(({ n }) => n === 1)).length < 2);

/**
 * The card that is worth another look: since the day on which it was last shown something about it was missed on two
 * evenings in a row, up to now. One miss makes it a missed evening. What is asked only from a later step on does not stand on
 * the card, so it does not count. Of several cards it is the one that was missed last. It can also be from a step that was
 * left out, and then the player never saw it.
 */
export function cardOwed(steps: Step[], p: Progress, now: number): { step: string; card: number } | undefined {
  const owed = steps.flatMap((step) => [...step.points.keys()].flatMap((card) => {
    if (!isAsked(step, card) || !isBehind(p, step, card)) return [];
    const days = daysOf(p, step, card).filter(({ at }) => at <= now);
    if (days.some(({ n, at }) => n === CAME_BACK && isRecent(at, now))) return [];
    const shown = days.at(-1)?.at ?? -Infinity;
    const answers = thingsOf(step, card).filter(({ from }) => !from).flatMap(({ id }) => answersTo(p, id, now)).filter(({ at }) => at > shown && !sameEvening(at, shown)).sort((a, b) => a.at - b.at);
    const evenings: Score[] = [];
    for (const { at, n } of answers) {
      const last = evenings.at(-1);
      if (last && sameEvening(last.at, at)) last.n = Math.min(last.n, n); else evenings.push({ at, n });
    }
    return inRow(evenings, 0) >= 2 ? [{ step: step.id, card, at: evenings[evenings.length - 1].at }] : [];
  }));
  return owed.sort((a, b) => b.at - a.at)[0];
}

// ---------- the new line to read ----------

type Read = Extract<Exercise, { kind: 'read' }>;
/** Under this name stand all answers about a note, from the quick questions and from the lines that begin on it. */
export const noteId = (key: number): string => `note ${key}`;
/** Under this name stands how the lines of a hand went: 1 when the first note was known and the line was the right one. */
export const lineId = ({ hand }: Pick<Read, 'hand'>): string => `line ${hand === 'l' ? 'l' : 'r'}`;

/** On so many keys a line can begin, from the lowest one to the highest: left hand and right hand. */
const FIRST_KEYS = { l: [41, 59], r: [60, 77] };

/** How the new line of today begins: on a note that was `missed`, or on one of its own. */
export interface LineToday { first: number; missed: boolean; jumps: boolean }

/**
 * It begins on the note that was missed last, when its last answer was a miss, or else on the one of its own notes that
 * waited longest. A note that was missed three times in a row rests. Jumps come when the step has them or when the last
 * lines of this hand were clean, but these do not come together with a note that was missed: one small new thing is enough.
 */
export function lineToday(read: Read, p: Progress, now: number): LineToday {
  const [low, high] = FIRST_KEYS[read.hand ?? 'r'];
  const lastAt = (key: number) => answersTo(p, noteId(key), now).at(-1)?.at ?? 0;
  const isMissed = (key: number) => { const n = missesOf(p, noteId(key), now); return n > 0 && n < TIRES; };
  const [missed] = Array.from({ length: high - low + 1 }, (_, i) => low + i).filter((key) => !isBlack(key) && isMissed(key)).sort((a, b) => lastAt(b) - lastAt(a));
  const lines = answersTo(p, lineId(read), now).slice(-CLEAN);
  return {
    first: missed ?? [...read.starts].sort((a, b) => lastAt(a) - lastAt(b))[0],
    missed: missed !== undefined,
    jumps: !!read.skips || (missed === undefined && lines.length === CLEAN && lines.every(({ n }) => n === 1)),
  };
}

// ---------- the questions of today ----------

/** Why a thing is asked: it was right before and has rested, it was missed the last time, its card has come, the echo of today has it, or its card is still to come. */
export type Why = 'again' | 'missed' | 'new' | 'echo' | 'ahead';
export interface Asked { id: string; why: Why }
/** With its first answer. */
export interface Answered extends Asked { right: boolean }

/** On the page the easy one comes first, and the rhythm stands right before the echo. */
const ORDER: Why[] = ['again', 'missed', 'new', 'ahead', 'echo'];

/** The things of this road that can be asked now: their card was shown, or their step is finished or left out, and the step from which on they are asked is reached. */
const openThings = (steps: Step[], p: Progress, here: number): Thing[] => THINGS.filter((thing) => {
  const step = steps.find(({ id }) => id === thing.step);
  return !!step && isBehind(p, step, cardOf(step, thing)) && steps.findIndex(({ id }) => id === thing.from) <= here;
});

/**
 * The next thing to look ahead to, without those that are `asked` already: of the first card on the road that still has one,
 * from this step on. A card with something that was not known is passed over until it comes.
 */
export function nextAhead(steps: Step[], step: Step | undefined, p: Progress, now: number, asked: string[] = []): string | undefined {
  const last = (id: string) => answersTo(p, id, now).at(-1);
  // A look ahead is a first answer from before the day on which the card was shown.
  const looks = THINGS.flatMap(({ id, step: of, card, ahead }) => (ahead ? answersTo(p, id, now).slice(0, 1).filter(({ at }) => at < (p.quiz[cardName(of, card)]?.[0]?.at ?? Infinity)) : []));
  const [right, not] = [looks.filter(({ n }) => n === 1), looks.filter(({ n }) => n < 0)];
  const pause = (right.length > not.length ? 1 : PAUSE) * DAY - LEEWAY;
  if (!step || not.some(({ at }) => now - at < pause)) return undefined;
  const here = steps.indexOf(step);
  const cards = steps.slice(here, here + REACH + 1).filter(({ id }) => !p.done[id])
    .flatMap((one) => one.points.slice(p.cards[one.id] ?? 0).map(({ title }) => THINGS.filter(({ step: of, card, ahead }) => ahead && of === one.id && card === title)));
  return cards.filter((things) => things.every(({ id }) => (last(id)?.n ?? 1) === 1)).flat().find(({ id }) => !last(id) && !asked.includes(id))?.id;
}

/**
 * The questions of today, three at most, or none when fewer than two are due. First what was missed the last time, two things
 * at most. Then the `rhythm` of the echo, when its day has come. Then the newest card about which nothing was asked yet, then
 * one look ahead, then what was right before and has rested. Two of one kind come only when there is nothing else.
 */
export function asksTonight(steps: Step[], step: Step | undefined, p: Progress, now: number, rhythm?: string): Asked[] {
  const here = step ? steps.indexOf(step) : steps.length;
  const lastAt = (id: string) => answersTo(p, id, now).at(-1)?.at ?? -Infinity;
  const rested = (id: string, days: number) => now - lastAt(id) >= days * DAY - LEEWAY;
  const rightsOf = (id: string) => inRow(answersTo(p, id, now), 1);
  /** Is it due again, after so many right answers in a row? */
  const isDue = (id: string) => rightsOf(id) > 0 && rested(id, RESTS[rightsOf(id) - 1] ?? Infinity);
  /** Where a thing stands on the road: its card, or the beginning of the step from which on it is asked. */
  const placeOf = (thing: Thing) => (thing.from ? steps.findIndex(({ id }) => id === thing.from) * 100 : steps.findIndex(({ id }) => id === thing.step) * 100 + cardOf(steps.find(({ id }) => id === thing.step)!, thing));

  const open = openThings(steps, p, here);
  const missed = open.filter(({ id }) => {
    const n = missesOf(p, id, now);
    const rests = Math.floor(n / TIRES);
    // It rests from the third miss on. The new line can begin on it all the same, and one more miss there does not end the rest.
    const since = answersTo(p, id, now).at(-1 - (n % TIRES))?.at ?? -Infinity;
    return n > 0 && n < NEVER && rested(id, 1) && (!rests || now - since >= TIRED[rests - 1] * DAY - LEEWAY);
  }).sort((a, b) => lastAt(b.id) - lastAt(a.id));
  const fresh = open.filter((thing) => (answersTo(p, thing.id, now).at(-1)?.n ?? -1) < 0 && placeOf(thing) >= (here - BACK) * 100).sort((a, b) => placeOf(b) - placeOf(a));
  // What was right before its card came is asked again as well, also while the card is still to come.
  const again = THINGS.filter((thing) => steps.some(({ id }) => id === thing.step) && isDue(thing.id)).sort((a, b) => lastAt(a.id) - lastAt(b.id));

  // The first rhythm comes some days after the first session. The same one rests like every other thing.
  const heard = Math.max(p.sessions[0]?.at ?? now, ...Object.keys(p.quiz).filter((id) => id.startsWith('rhythm ')).map(lastAt));
  const beat = `rhythm ${rhythm}`;
  const echo = rhythm && now - heard >= RHYTHM * DAY - LEEWAY && (!rightsOf(beat) || isDue(beat)) ? [{ id: beat }] : [];

  const out: Asked[] = [];
  const kindOf = (id: string) => id.split(' ')[0];
  /** Takes so many from a list. A kind that is not there yet goes first. */
  const take = (why: Why, list: { id: string }[], most = MOST) => {
    for (let n = 0; n < most && out.length < MOST; n += 1) {
      const left = list.filter(({ id }) => !out.some((one) => one.id === id));
      const one = left.find(({ id }) => !out.some((other) => kindOf(other.id) === kindOf(id))) ?? left[0];
      if (one) out.push({ id: one.id, why });
    }
  };
  /** The rhythm takes its time, so no look ahead comes beside it. */
  const lookAhead = () => { const id = echo.length ? undefined : nextAhead(steps, step, p, now, out.map((one) => one.id)); take('ahead', id ? [{ id }] : [], 1); };
  take('missed', missed, 2);
  take('echo', echo, 1);
  take('new', fresh, 1);
  lookAhead();
  take('again', again, 1);
  take('new', fresh);
  take('missed', missed);
  take('again', again);
  if (out.length < 2) lookAhead();
  return out.length < 2 ? [] : out.sort((a, b) => ORDER.indexOf(a.why) - ORDER.indexOf(b.why));
}

/**
 * The questions of this evening once the one at this place is answered. Whoever knew the last one, and it looked ahead, gets one
 * more of these. After one that was not known no other look ahead comes: its card is not left out any more, and the next one has
 * its pause.
 */
export function asksAfter(steps: Step[], step: Step | undefined, p: Progress, now: number, asks: Asked[], at: number, right: boolean): Asked[] {
  if (asks[at].why !== 'ahead') return asks;
  if (!right) return asks.filter(({ why }, i) => i <= at || why !== 'ahead');
  const further = at + 1 === asks.length && asks.length < LONGEST ? nextAhead(steps, step, p, now, asks.map(({ id }) => id)) : undefined;
  return further ? [...asks, { id: further, why: 'ahead' }] : asks;
}

// ---------- whoever is far ahead ----------

/** Under this name stand the days on which the last page pointed to "Place me again". */
export const FAR = 'far ahead';

/**
 * May a later step fit better? Everything was right this evening, and at least two questions were about cards that are still
 * to come. Not in the first two sessions, and once in four weeks at most.
 */
export const isFarAhead = (p: Progress, given: Answered[], now: number): boolean => p.sessions.length >= 2
  && given.every(({ right }) => right) && given.filter(({ why }) => why === 'ahead').length >= 2 && !answersTo(p, FAR, now).some(({ at }) => isRecent(at, now));
