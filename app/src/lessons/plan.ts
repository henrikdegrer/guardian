// What a session is made of. The app decides, so that no practice time goes into deciding.
import { addScore, isFinished, isLeftOut, lastOf, pairName, sessionsOn, type Progress } from '../lib/progress';
import type { Instrument } from '../music/piece';
import type { Song } from '../types';
import { chordsNeeded, goalKey, hardBars, inSeason, isWinter, sameEvening, simplified, songKey } from './songs';
import { movementOf } from './pairs';
import { cardOwed, isKnown } from './quiz';
import type { Exercise, Point, Stage, Step, StepSong } from './types';

/** The parts of a session as the player sees them, the same for guitar and piano. */
export type Part = 'ready' | 'new' | 'drill' | 'read' | 'hard' | 'song' | 'other' | 'fun' | 'end';

/** What the parts are called, on the start page, on the buttons and on the last page. */
export const PARTS: Record<Part, string> = {
  ready: 'Get ready', new: 'New today', drill: 'Exercise', read: 'A new line', hard: 'Hard bars', song: 'Song', other: 'Second song', fun: 'For fun', end: 'The end',
};

export const HABIT = 'An old habit';
/** A card that comes once more, because something about it was missed on two evenings. */
export const LOOK = 'Worth a look';
/**
 * What a part is called by what is in it. A card that comes back is nothing new, unless a new one came with it, and neither
 * is an old habit, a question about an earlier step, or a first try that stands alone, as in every second session after the
 * last step.
 */
export function partName(part: Part, blocks: Block[]): string {
  if (part !== 'new' || blocks.some((block) => block.kind === 'card' && !block.back)) return PARTS[part];
  if (blocks.some(({ kind }) => kind === 'card')) return LOOK;
  if (blocks.some(({ kind }) => kind === 'watch')) return blocks.some((block) => block.kind === 'watch' && block.old) ? HABIT : PARTS.new;
  if (blocks.every((block) => block.kind === 'check' && (block.items || block.leftOut))) return 'Quick check';
  return blocks.every(({ kind }) => kind === 'cold') ? 'First try' : PARTS.new;
}

export type Block = { part: Part; minutes: number } & (
  /** Guitar: tune, let go of the neck, shoulders down, one breath. Piano: sit, one good sound, and a rhythm to echo. */
  | { kind: 'ready' }
  /** One thing from an earlier session, once, before anything was practised today. */
  | { kind: 'cold'; step: string; form: number; pair?: [string, string] }
  /**
   * The quick check of a step. With `items` only these questions: the ones that were missing last time, or with `review`
   * the first one of a finished step, to find out whether it stayed. A review uses only the first tool of the check.
   * With `leftOut` it is the whole check of a step the player left out, to find out whether that was right.
   */
  | { kind: 'check'; step: string; items?: number[]; review?: boolean; leftOut?: true }
  /** Is the step good enough to go on? */
  | { kind: 'enough'; step: string }
  /** The new thing of today. With `back` it is an older card that is worth another look. */
  | { kind: 'card'; step: string; points: number[]; back?: true }
  /** A common mistake. With `old` it is an old habit: a mistake of a step that lies behind the player. */
  | { kind: 'watch'; step: string; mistake: number; old?: true }
  | { kind: 'drill'; step: string; form: number }
  /** Piano: a new line to read. `nth` is its place in the list of the step. */
  | { kind: 'line'; step: string; nth: number }
  /**
   * The hard bars of the song that comes after it. `nth` is the place of a song in the list of its step, and `song` is its name
   * there. A session that was planned before the names came has only the place.
   */
  | { kind: 'spot'; step: string; nth: number; song?: string }
  | { kind: 'song'; step: string; nth: number; song?: string }
  /** A tune beside the chords, or chords beside a tune. */
  | { kind: 'other'; step: string; nth: number; song?: string }
  | { kind: 'again'; step: string; form: number }
  /** Finished songs, for the first evening after a long break and for the time after the last step. */
  | { kind: 'old'; away?: true }
  | { kind: 'liked' }
  /** Where the player begins on the road, and why. */
  | { kind: 'start' }
  | { kind: 'end' }
);

/** How long a session is. At the piano it is shorter, because it asks more of someone who begins. */
export const MINUTES = { guitar: 20, piano: 15 };
const DAY = 86_400_000;

// ---------- the road ----------

/** The stages of the road, by the names the player knows them by. */
export const STAGES: { id: Stage; name: string }[] = [{ id: 'Foundations', name: 'First sounds' }, { id: 'Beginner', name: 'First songs' }, { id: 'Improver', name: 'More songs' }];

/** A winter step has its time from November to early January, every other step has it all year. */
const inTime = ({ winter }: Step, now: number): boolean => !winter || isWinter(now);

/** The steps on the road at this time of the year. Their order is their number. With the progress also the winter steps that
 * the player has picked, begun or finished, so that nothing they did goes away. A step they only left out is nothing they did. */
export const road = (steps: Step[], now: number, progress?: Progress): Step[] =>
  steps.filter((step) => inTime(step, now) || (progress && (isFinished(progress, step.id) || progress.chosen === step.id || sessionsOn(progress, step.id) > 0)));

/** The step of today: the one the player chose, one that was begun, or the next. Undefined when all are finished. */
export function currentStep(steps: Step[], progress: Progress, now: number): Step | undefined {
  const open = steps.filter((step) => !progress.done[step.id]);
  // A step that was begun is finished, even when its time of the year is over.
  return open.find((step) => step.id === progress.chosen) ?? open.find((step) => sessionsOn(progress, step.id) > 0) ?? road(open, now)[0];
}

/** The step behind the player that is furthest on the road. Its songs can be played, also when it was only left out. */
const lastDone = (steps: Step[], progress: Progress): Step | undefined => steps.filter((step) => progress.done[step.id]).at(-1);
/** The same, but only of the steps the player really had: nobody can repeat what was left out. */
const lastFinished = (steps: Step[], progress: Progress): Step | undefined => steps.filter((step) => isFinished(progress, step.id)).at(-1);

/** The step that comes after this one, for the words on the button. */
export const stepAfter = (steps: Step[], step: Step, progress: Progress, now: number): Step | undefined =>
  currentStep(steps, { ...progress, done: { ...progress.done, [step.id]: { at: now, how: 'lesson' } } }, now);

export type Verdict = 'known' | 'nearly' | 'lesson';

/** What the answers to a quick check mean: all of it works, one thing is missing, or the step should be worked through. */
export function judge(yes: boolean[]): Verdict {
  const missed = yes.filter((answer) => !answer).length;
  return missed === 0 ? 'known' : missed < yes.length / 2 ? 'nearly' : 'lesson';
}

/** For how many sessions a gap is worked on before its question comes back: about a week. */
const WEEK = 3;

/** After a quick check. A gap does not hold the player up: the next step comes, and the gap gets its exercise for a week. */
export function answered(progress: Progress, step: Step, yes: boolean[], now: number): Progress {
  const verdict = judge(yes);
  const checks = { ...progress.checks, [step.id]: { at: now, yes } };
  if (verdict === 'lesson') return { ...progress, checks, ...(progress.start === 'finding' ? { start: 'found' as const } : {}) };
  const done = { ...progress.done, [step.id]: { at: now, how: verdict === 'known' ? 'check' as const : 'nearly' as const } };
  const items = yes.flatMap((answer, i) => (answer ? [] : [i]));
  return { ...progress, checks, done, gaps: items.length ? { ...progress.gaps, [step.id]: { items, left: WEEK } } : progress.gaps };
}

/** The player wants the lesson without its check. */
export const taught = (progress: Progress, step: Step, now: number): Progress =>
  ({ ...progress, checks: { ...progress.checks, [step.id]: { at: now, yes: [] } }, ...(progress.start === 'finding' ? { start: 'found' as const } : {}) });

/** After the question of a gap came back. The second time it is let go: the later steps keep training it, and it comes back with its step. */
export function gapAnswered(progress: Progress, step: Step, yes: boolean[], now: number): Progress {
  const gap = progress.gaps[step.id];
  if (!gap) return progress;
  const { [step.id]: _, ...gaps } = progress.gaps;
  const items = gap.items.filter((__, i) => !yes[i]);
  if (!items.length) return { ...progress, gaps, done: { ...progress.done, [step.id]: { at: now, how: 'check' } } };
  return gap.again ? { ...progress, gaps, done: { ...progress.done, [step.id]: { at: now, how: 'nearly' } } } : { ...progress, gaps: { ...gaps, [step.id]: { items, left: WEEK, again: true } } };
}

/** After the questions about going on. A no is asked again two sessions later. */
export function enoughAnswered(progress: Progress, step: Step, goOn: boolean, now: number, all = true): Progress {
  const { [step.id]: _, ...ready } = progress.ready;
  return goOn
    ? { ...progress, ready, done: { ...progress.done, [step.id]: { at: now, how: 'lesson', ...(all ? {} : { open: true as const }) } } }
    : { ...progress, ready, asked: { ...progress.asked, [step.id]: sessionsOn(progress, step.id) } };
}

/** The day a step was left out stays with it when it is looked at again and `at` moves on. */
const outSince = (before: Progress['done'][string]) => (before.how === 'skipped' ? { out: before.out ?? before.at } : {});

/**
 * After a step came back. A finished step stays finished in any case, and a step that was left out stays left out. It only
 * comes again sooner when it was shaky.
 */
export function reviewed(progress: Progress, step: Step, good: boolean, now: number): Progress {
  const before = progress.done[step.id];
  return before ? { ...progress, done: { ...progress.done, [step.id]: { ...before, at: now, seen: good ? (before.seen ?? 0) + 1 : 0, ...outSince(before) } } } : progress;
}

/**
 * After the whole check of a step that was left out. All of it works: the step is finished, known from its check. One thing
 * is missing: finished, with a gap, exactly as after a first check. Half or more is missing: the player decides, and `back`
 * says what. Back on the road the step is open again, and its check is not asked a second time. Left out it stays left
 * out, with the day it was left out, and from now on it comes back with one thing to try, as every finished step does.
 */
export function leftOutAnswered(progress: Progress, step: Step, yes: boolean[], back: boolean, now: number): Progress {
  if (!isLeftOut(progress, step.id)) return progress;
  const verdict = judge(yes);
  const next = { ...progress, back: now, checks: { ...progress.checks, [step.id]: { at: now, yes } } };
  // A step that was left out was never finished before, so today is its first day, also when it was begun long ago.
  if (verdict !== 'lesson') return { ...answered(next, step, yes, now), firsts: { ...next.firsts, steps: { [step.id]: now, ...next.firsts.steps } } };
  const { [step.id]: _, ...open } = progress.done;
  return { ...next, done: back ? open : { ...progress.done, [step.id]: { at: now, how: 'skipped', seen: 0, ...outSince(progress.done[step.id]) } } };
}

/** "Not today" on the check of a step that was left out: it comes again the next time something is due to come back. */
export const putOff = (progress: Progress, now: number): Progress => ({ ...progress, back: now });

/**
 * The steps the road brings before this one, as things stand: none when it is the step of today. Null when the road does
 * not lead to it at all, which is a winter step outside the winter.
 */
export function stepsBefore(steps: Step[], progress: Progress, step: Step, now: number): Step[] | null {
  const before: Step[] = [];
  let after = progress;
  for (let here = currentStep(steps, after, now); here; here = currentStep(steps, after, now)) {
    if (here === step) return before;
    before.push(here);
    after = { ...after, done: { ...after.done, [here.id]: { at: now, how: 'lesson' } } };
  }
  return null;
}

/** After cards were shown. */
export const shown = (progress: Progress, step: Step, points: number[]): Progress =>
  ({ ...progress, cards: { ...progress.cards, [step.id]: Math.max(progress.cards[step.id] ?? 0, ...points.map((i) => i + 1)) } });

/**
 * When a session is over. It counts for a step only when it taught something of it or practised it, and not when it was the
 * first evening after a long break. A gap has had a session of its week when its exercise was in it, if only for a minute.
 */
export function closed(progress: Progress, blocks: Block[], step: Step | undefined, now: number, minutes: number, length: 'long' | 'short'): Progress {
  const back = blocks.some((b) => b.kind === 'old' && b.away);
  const taught = back ? [] : blocks.flatMap((b) => (b.kind === 'card' || b.kind === 'watch' || b.kind === 'drill' ? [b.step] : []));
  const id = blocks.flatMap((b) => ((b.kind === 'drill' || b.kind === 'again') && (progress.gaps[b.step]?.left ?? 0) > 0 ? [b.step] : []))[0];
  const gaps = id ? { ...progress.gaps, [id]: { ...progress.gaps[id], left: progress.gaps[id].left - 1 } } : progress.gaps;
  return { ...progress, gaps, sessions: [...progress.sessions, { at: now, step: step && taught.includes(step.id) ? step.id : '', minutes, long: length === 'long' }] };
}

// ---------- the songs ----------

/**
 * The songs a step is about: the ones of the same kind as its first. The others go into the part beside it, a tune beside
 * the chords or chords beside a tune. When all are of one kind, the first one is the song and the others come beside it.
 */
export const otherSongs = (step: Step): StepSong[] => {
  const others = step.songs.filter((s) => s.view !== step.songs[0].view);
  return others.length ? others : step.songs.slice(1);
};
export const mainSongs = (step: Step): StepSong[] => step.songs.filter((s) => !otherSongs(step).includes(s));
/** The songs that take turns as the song of the day. A session at the piano has room for only one, so there it is all of them. */
const songsFor = (step: Step, instrument: Instrument): StepSong[] => (instrument === 'piano' ? step.songs : mainSongs(step));

/** The songs as the planner needs them: their shelf, their bars and their chords. */
export type SongFacts = Song;

/** Every song of a step has turns of its own. An easy version and the whole song are two. */
const turnKey = (step: Step, entry: StepSong) => `${step.id} ${songKey(entry)}`;
const turnsOf = (progress: Progress, step: Step, entry: StepSong) => progress.turns[turnKey(step, entry)] ?? 0;

/**
 * After a song was the song of the day. Its name moves to the end: the order of the names says which song was played last. A song
 * that the player passed over has had its turn as well, but it was not played. So its name stays where it is, or stands first,
 * and it is written down as the one that was passed over last time.
 */
export function turned(progress: Progress, step: Step, entry: StepSong, passed = false): Progress {
  const name = turnKey(step, entry);
  const { passed: _, ...rest } = progress;
  const { [name]: times = 0, ...others } = progress.turns;
  const turn = { [name]: times + 1 };
  return { ...rest, ...(passed ? { passed: name } : {}), turns: !passed ? { ...others, ...turn } : times ? { ...progress.turns, ...turn } : { ...turn, ...others } };
}
/** The songs of these steps that had a turn, the one of last time at the end. A speed would not tell: a song that broke off has none. */
const hadTurn = (steps: Step[], progress: Progress): { step: Step; entry: StepSong }[] =>
  Object.keys(progress.turns).flatMap((name) => steps.flatMap((step) => step.songs.filter((entry) => turnKey(step, entry) === name).map((entry) => ({ step, entry }))));

/** So many sessions after a "Not yet" the questions about going on are asked again. */
const AGAIN = 2;

/** For how many sessions a song stays before the next one comes, at most. It returns after the others had their turn. */
const STAYS = 3;
/** So many that every song of the list has its turn within the sessions of the step. */
const staysIn = (step: Step, list: StepSong[]) => Math.max(1, Math.min(STAYS, Math.floor((step.sessions - 1) / Math.max(1, list.length - 1))));

/**
 * Today's song out of a list: one that has not reached its goal, a few sessions each. When only one of them is left, it takes
 * turns with the finished ones, so that nobody plays the same song every evening. Of the finished ones a song in which the app
 * plays one hand comes last: it asks less than the others. `all` are these songs and the ones that still wait for a card: at
 * the piano they need their turns as well, so the others do not stay longer because of them.
 */
export function songToday(step: Step, list: StepSong[], songs: SongFacts[], progress: Progress, now: number, all = list): StepSong | undefined {
  // Carols first, but a step with new chords begins with the song that was chosen for them. At the piano every song of a step
  // prepares the next one. There the order stays as it is written, all year.
  const carols = isWinter(now) && (step.winter || !step.chords.length || sessionsOn(progress, step.id) >= STAYS);
  const piano = songs.some((song) => song.piano);
  const ordered = piano ? list : inSeason(list, songs, now, carols);
  const top = (entry: StepSong) => lastOf(progress.tempos[goalKey(songs.find((song) => song.id === entry.id) ?? { beats: 4 }, entry)]) ?? 0;
  const isOpen = (entry: StepSong) => top(entry) < entry.tempos[entry.tempos.length - 1];
  // At the piano a step often begins with some bars of a song. They are over once the whole of it went through.
  const behind = (entry: StepSong) => !!entry.bars && list.some((other) => other.id === entry.id && !other.bars && !other.hand && (other.level ?? 0) >= (entry.level ?? 0) && !isOpen(other));
  const left = piano && ordered.some((entry) => !behind(entry)) ? ordered.filter((entry) => !behind(entry)) : ordered;
  const [open, finished] = [left.filter(isOpen), left.filter((entry) => !isOpen(entry))];
  const turns = (entry: StepSong) => turnsOf(progress, step, entry);
  const helped = (entry: StepSong) => Number(!!entry.hand && !isOpen(entry));
  const fewest = (some: StepSong[]) => [...some].sort((a, b) => helped(a) - helped(b) || turns(a) - turns(b))[0];
  // After a "Not yet" the first song of the list comes again, because in nearly every step the questions are about that one.
  // Next time it is another song, and of these the one with the fewest turns, whether the first one went through or not. Once
  // that one is at its last speed, no song has this place, and none comes twice in a row, also when the player passed it over.
  // A finished one comes between when only one is left.
  const since = sessionsOn(progress, step.id) - (progress.asked[step.id] ?? -AGAIN);
  if (piano && since < AGAIN) {
    if (!since && open.length && open[0] === left[0]) return open[0];
    const before = (step.songs.find((entry) => turnKey(step, entry) === progress.passed) ?? hadTurn([step], progress).at(-1)?.entry)?.id;
    const others = [open, finished].map((some) => some.filter(({ id }) => id !== before)).find((some) => some.length);
    if (others) return fewest(others);
    if (open.length) return open[0];
  }
  const rounds = (entry: StepSong) => Math.floor(turns(entry) / staysIn(step, piano ? all : list));
  const last = open.length === 1 && finished.length > 0 && turns(open[0]) > 0;
  const played = list.reduce((sum, entry) => sum + turns(entry), 0);
  return open.length && !(last && played % 2)
    ? [...open].sort((a, b) => rounds(a) - rounds(b))[0]
    : fewest(finished);
}

/** The chords a card shows. The shape "G 1-2-3-4" is a way to play G. */
function chordsOn({ show }: Point): string[] {
  const names = !show ? [] : [
    ...('chords' in show ? show.chords : []), ...('either' in show ? show.either : []), ...('halves' in show ? [show.halves] : []),
    ...('strum' in show ? show.strum.flatMap(({ chord }) => chord ?? []) : []),
  ];
  return names.map((name) => name.split(' ')[0]);
}

/** How many cards of its step come before a song: up to the last one with a chord that it needs, or as many as the step says. */
function cardsBefore(step: Step, entry: StepSong, songs: SongFacts[]): number {
  const song = songs.find(({ id }) => id === entry.id);
  // At the piano the order of the songs and of the cards is written for each other.
  const needed = !song || song.piano ? [] : chordsNeeded(song, entry).filter((chord) => step.chords.includes(chord));
  return Math.max(entry.after ?? 0, ...needed.map((chord) => step.points.findIndex((point) => chordsOn(point).includes(chord)) + 1));
}

/**
 * The place in the step's list of the song for today. A song waits for the card that explains it, or that shows a chord it
 * needs: `cards` are the ones that come today.
 */
function nthToday(step: Step, list: StepSong[], songs: SongFacts[], progress: Progress, now: number, cards = cardsToday(step, progress)): number {
  const seen = cardsBehind(step, shown(progress, step, cards));
  const open = progress.done[step.id] ? list : list.filter((entry) => cardsBefore(step, entry, songs) <= seen);
  return Math.max(0, step.songs.indexOf(songToday(step, open.length ? open : list, songs, progress, now, list) ?? step.songs[0]));
}

/** Which line to read comes today: they take turns. While one waits for its card the first one comes in its place. */
function lineNth(step: Step, progress: Progress, cards = cardsToday(step, progress)): number {
  const nth = sessionsOn(progress, step.id) % step.reads!.length;
  return (step.reads![nth].after ?? 0) > cardsBehind(step, shown(progress, step, cards)) ? 0 : nth;
}

/** Days after which something finished comes back: the first time, the second time, and every time after that. */
const RETURNS = [7, 21, 56];
const isDue = (at: number, times: number, now: number) => now - at >= RETURNS[Math.min(times, RETURNS.length - 1)] * DAY;

/** Finished songs that should be played again, the one that waited longest first. */
export const songsDue = (progress: Progress, now: number): string[] =>
  Object.entries(progress.songs)
    .filter(([, song]) => isDue(song.at, song.times - 1, now))
    .sort(([, a], [, b]) => a.at - b.at)
    .map(([id]) => id);

// ---------- the exercises ----------

/** Under this name the results of an exercise are kept that is not about changes. */
export const drillKey = (step: Step, form: number) => `drill ${step.id} ${form}`;

/** Keeps the speed at which an exercise went well, or how many of five tries did. */
export const drilled = (progress: Progress, step: Step, form: number, n: number, now: number): Progress =>
  ({ ...progress, tempos: { ...progress.tempos, [drillKey(step, form)]: addScore(progress.tempos[drillKey(step, form)], n, now) } });

/** Under this name it is kept by how many bars an exercise has grown that begins with a few of them, or how many of its bits by ear have worked in a row. */
export const grownKey = (step: Step, form: number) => `${drillKey(step, form)} bars`;
export const grownBy = (progress: Progress, step: Step, form: number, n: number, now: number): Progress =>
  ({ ...progress, tempos: { ...progress.tempos, [grownKey(step, form)]: addScore(progress.tempos[grownKey(step, form)], n, now) } });

/** Has the first exercise of a step reached its goal? */
export function reached(step: Step, progress: Progress): boolean {
  const drill = step.drills[0];
  if (drill.kind === 'changes') return drill.pairs.every((pair) => (lastOf(progress.changes[pairName(...pair, drill)]) ?? 0) >= drill.target);
  const last = lastOf(progress.tempos[drillKey(step, 0)]) ?? 0;
  if (drill.kind === 'strum' || drill.kind === 'loop') return last >= drill.target;
  if (drill.kind === 'copy') return last >= drill.bits.length;
  return drill.kind === 'strings' && last >= 4;
}

/**
 * The form of an exercise in a session of its step, counted from 0. It changes every three sessions, or as often as the step
 * says, and in the order the step gives them.
 */
function formAt(step: Step, session: number): number {
  const turn = Math.floor(session / (step.turn ?? 3)) % step.drills.length;
  return step.order?.[turn] ?? turn;
}
/** The form of the exercise for today. */
export const formToday = (step: Step, progress: Progress): number => formAt(step, sessionsOn(progress, step.id));
/** The chords of an exercise, called as the cards call them. */
const chordsIn = (drill: Exercise): string[] => (drill.kind === 'changes' ? drill.pairs.flat() : drill.kind === 'strum' || drill.kind === 'strings' ? drill.chords ?? [] : []).map((name) => name.split(' ')[0]);
/**
 * The same, but never ahead of the cards; `cards` are the ones that come today. The exercise goes by the sessions, and a
 * question of another step or a card that came back can have put a card off. Then it is the last one before it that does not
 * wait for a card and whose chords were all shown. `session` is another one than that of today, counted from 0.
 */
function formShown(step: Step, progress: Progress, cards: number[] = [], session = sessionsOn(progress, step.id)): number {
  const seen = cardsBehind(step, shown(progress, step, cards));
  const late = (form: number) => (step.drills[form].after ?? 0) > seen || chordsIn(step.drills[form]).some((chord) => step.points.findIndex((point) => chordsOn(point).includes(chord)) >= seen);
  let form = formAt(step, session);
  while (form > 0 && !progress.done[step.id] && late(form)) form -= 1;
  return form;
}

const pairsIn = (step: Step) => step.drills.flatMap((drill) => (drill.kind === 'changes' ? drill.pairs.map((pair) => ({ pair, name: pairName(...pair, drill), hand: drill.hand })) : []));
const changesOf = (step: Step) => step.drills.findIndex((drill) => drill.kind === 'changes');

/** Below this number of changes in a minute a pair of chords comes back in later steps. At the piano the whole hand moves, so the goals are lower. */
const WEAK = { guitar: 40, piano: 26 };

/** The slowest pair of chords the player has counted, if it is still below a goal. A rare chord only counts until its step is finished. */
export function slowestPair(steps: Step[], progress: Progress, below = WEAK.guitar): { step: Step; pair: [string, string] } | null {
  const counted = steps.flatMap((step) => pairsIn(step).flatMap(({ pair, name, hand }) => {
    const n = lastOf(progress.changes[name]);
    const over = progress.done[step.id] && step.points.some(({ rare }) => rare && pair.includes(rare));
    return over || n === null ? [] : [{ step, pair, n, name, chords: `${pairName(...pair)} ${hand}` }];
  }));
  // At the piano a chord grows. When it has been counted with three notes, the two notes are behind the player.
  const now = counted.filter(({ name, chords }, i) => !counted.some((other, k) => k > i && other.chords === chords && other.name !== name));
  return now.filter(({ n }) => n < below).sort((a, b) => a.n - b.n)[0] ?? null;
}

/** Exercises that end with a number can be tried once, cold. */
const counts = (drill: Exercise) => drill.kind !== 'heart' && drill.kind !== 'tries';

/** Has the player ever ended this exercise with a number? */
const wasTried = (step: Step, form: number, progress: Progress): boolean => {
  const drill = step.drills[form];
  return !!progress.tempos[drillKey(step, form)] || !!progress.tempos[grownKey(step, form)] || (drill.kind === 'changes' && drill.pairs.some((pair) => progress.changes[pairName(...pair, drill)]));
};

/** Only one thing: what is due again, or what was new last time, or the change that is the slowest. Without `asks` no step comes back. */
function coldBlock(steps: Step[], step: Step | undefined, progress: Progress, now: number, instrument: Instrument, asks: boolean): Block | null {
  const one = { part: 'new', kind: 'cold', minutes: 1 } as const;
  const gap = steps.find((s) => progress.gaps[s.id]?.left === 0);
  if (gap) return { part: 'new', kind: 'check', step: gap.id, items: progress.gaps[gap.id].items, minutes: 2 };
  // One review in two sessions is enough, of the step that waited longest. The other one belongs to the step of today.
  const before = progress.sessions[progress.sessions.length - 2]?.at ?? 0;
  const justNow = Object.values(progress.done).some((done) => done.seen !== undefined && done.at > before) || (progress.back ?? 0) > before;
  const piano = instrument === 'piano';
  const onRoad = road(steps, now, progress);
  // A step that was left out comes back with its whole check the first time, whatever the step is. A carol waits for winter.
  const unseen = (s: Step) => isLeftOut(progress, s.id) && progress.done[s.id].seen === undefined;
  const due = justNow || !asks ? [] : steps.filter((s) => {
    const done = progress.done[s.id];
    // At the piano the winter step has only carols, so it comes back only in winter, also when it was begun and then left out.
    if (!done || progress.gaps[s.id] || !isDue(done.at, done.seen ?? 0, now) || (piano && !inTime(s, now)) || (done.how === 'skipped' && !onRoad.includes(s))) return false;
    // At the piano every session begins with the first step: how to sit, and five notes.
    return unseen(s) || (!(piano && s === steps[0]) && s.check.tools.length > 0);
  }).sort((a, b) => progress.done[a.id].at - progress.done[b.id].at);
  const [review] = due;
  // What was left out was never there, and the player was told that it comes after a week: it goes before the reviews. The
  // earliest on the road is looked at first: the ones about sitting and touch.
  const [out] = due.filter(unseen).sort((a, b) => steps.indexOf(a) - steps.indexOf(b));
  if (out) return { part: 'new', kind: 'check', step: out.id, leftOut: true, minutes: 2 };
  if (review) return { part: 'new', kind: 'check', step: review.id, items: [0], review: true, minutes: 2 };
  if (step && sessionsOn(progress, step.id) > 0) {
    const own = slowestPair([step], progress, 60);
    if (own) return { ...one, step: step.id, form: changesOf(step), pair: own.pair };
    // What stayed since last time is the exercise of last time. At the piano the new one comes after its card, and one that
    // waited for its card last time had another in its place. An exercise that never had its minute has nothing that could have stayed.
    const last = sessionsOn(progress, step.id) - 1;
    const today = formToday(step, progress);
    const form = piano ? formShown(step, progress, [], last) : wasTried(step, today, progress) ? today : formAt(step, last);
    if (counts(step.drills[form]) && wasTried(step, form, progress)) return { ...one, step: step.id, form };
  }
  const weak = slowestPair(steps, progress, WEAK[instrument]);
  return weak && { ...one, step: weak.step.id, form: changesOf(weak.step), pair: weak.pair };
}

// ---------- the new thing ----------

/** The name of a mistake in `progress.watched`. */
export const mistakeKey = (step: string, mistake: number): string => `${step}:${mistake}`;
/** When the page of a mistake was last shown. One that was never shown comes before all others. */
const watchedAt = (progress: Progress, step: string, mistake: number, now: number): number => past(progress.watched[mistakeKey(step, mistake)], now);
/** A day that lies ahead comes from a clock that was wrong once. It counts as never. */
const past = (at: number | undefined, now: number): number => (at !== undefined && at <= now ? at : -Infinity);
/** After the page of a mistake was shown. */
export const watched = (progress: Progress, step: Step, mistake: number, now: number): Progress =>
  ({ ...progress, watched: { ...progress.watched, [mistakeKey(step.id, mistake)]: now } });

/** Which mistake a session is about. */
export interface Watch { step: string; mistake: number; old?: true }

/** An old habit does not come again before this. */
const REST = 28 * DAY;

/**
 * An old habit: a mistake of the body from a step that lies behind the player on the road, however it came to lie there.
 * Who left steps out never saw the pages of their mistakes, and habits return. Only a mistake with a pair of drawings
 * counts, because it is seen and not heard. First those that were never shown, in the order of the road, then the one shown
 * longest ago.
 */
function oldHabit(steps: Step[], step: Step | undefined, progress: Progress, now: number): Watch | undefined {
  const way = road(steps, now, progress);
  const behind = (step ? way.slice(0, Math.max(0, way.indexOf(step))) : way).filter(({ id }) => progress.done[id]);
  const [habit] = behind.flatMap(({ id, mistakes }) => mistakes.flatMap(({ show }, mistake) => (show && 'art' in show && [show.art].flat().some(movementOf) ? [{ step: id, mistake, at: watchedAt(progress, id, mistake, now) }] : [])))
    .sort((a, b) => (a.at === b.at ? 0 : a.at - b.at));
  return habit && now - habit.at >= REST ? { step: habit.step, mistake: habit.mistake, old: true } : undefined;
}

/** Was the last page of this kind an old habit? Then its mistake was of another step than the session it was in. */
function hadHabit(step: Step, { watched: pages, sessions }: Progress, now: number): boolean {
  const [name, at] = Object.entries(pages).filter(([, day]) => day <= now).reduce((a, b) => (b[1] > a[1] ? b : a), ['', -Infinity]);
  // A session is written down at its end. One that is missing was too short to count, and was about the step of today.
  const about = sessions.find((one) => one.long && one.at >= at)?.step ?? step.id;
  return name.slice(0, name.lastIndexOf(':')) !== about;
}

/**
 * Which mistake to look at: first the ones that belong to a no in the check, then the others of the step, each once. From
 * then on an old habit and a mistake of the step take turns, and of those the one comes that was shown longest ago.
 */
export function mistakeToWatch(steps: Step[], step: Step, progress: Progress, now: number): Watch {
  const at = (mistake: number) => watchedAt(progress, step.id, mistake, now);
  const check = progress.checks[step.id];
  const missed = step.check.items.flatMap(({ fix }, i) => (check?.yes[i] === false && fix !== undefined && at(fix) < check.at ? [fix] : []));
  const turn = [...step.mistakes.keys()].reduce((a, b) => (at(b) < at(a) ? b : a), 0);
  const own = missed[0] ?? turn;
  const all = !missed.length && at(turn) > -Infinity;
  return (all && !hadHabit(step, progress, now) ? oldHabit(steps, step, progress, now) : undefined) ?? { step: step.id, mistake: own };
}

/** How many cards of a step lie behind the player: they were shown, or the quick questions say that they are known already. */
export function cardsBehind(step: Step, progress: Progress): number {
  let behind = progress.cards[step.id] ?? 0;
  while (behind < step.points.length && isKnown(progress, step, behind)) behind += 1;
  return behind;
}

/**
 * The cards of today: one, but in the first session as many as its exercise and its song need. A step with more cards than
 * sessions begins with the ones that would be left over. A card that is known already is left out, and today has the next one,
 * or none when that one speaks of the song of a later evening.
 */
export function cardsToday(step: Step, progress: Progress): number[] {
  const behind = cardsBehind(step, progress);
  if (sessionsOn(progress, step.id) + 1 < (step.points[behind]?.evening ?? 1)) return [];
  const first = step.begin ?? (step.sessions <= 2 ? step.points.length : 1 + Math.max(0, step.points.length - step.sessions));
  return [...step.points.keys()].slice(behind, Math.max(behind + 1, progress.cards[step.id] ? 0 : first)).filter((i) => !isKnown(progress, step, i));
}

/**
 * Can the card of today wait until next time? It can when there is none, or when the step has an evening to spare. Not in its
 * first session, and not when the step has new chords or an exercise that changes between chords: those need the cards. Nor in a
 * step in which songs or exercises wait for its cards, and never at the piano: there the card, the exercise and the song of an
 * evening are written for each other. Only the steps of the piano have rhythms.
 */
function canWait(step: Step, progress: Progress): boolean {
  if (!cardsToday(step, progress).length) return true;
  const left = step.sessions - sessionsOn(progress, step.id);
  const cards = step.points.length - cardsBehind(step, progress);
  return !step.rhythms && left < step.sessions && cards < left && !step.chords.length && changesOf(step) < 0 && ![...step.songs, ...step.drills].some(({ after }) => after);
}

/** The card that is worth another look, for one minute beside the exercise. */
function lookAgain(steps: Step[], progress: Progress, now: number): Block | undefined {
  const owed = cardOwed(steps, progress, now);
  return owed && { part: 'drill', kind: 'card', step: owed.step, points: [owed.card], back: true, minutes: 1 };
}

/** The gap that is worked on now. The others wait for their turn. */
export const gapToday = (steps: Step[], progress: Progress): Step | undefined => steps.find((step) => (progress.gaps[step.id]?.left ?? 0) > 0);

/**
 * The gap that was just found. This one session is about it: its card or its mistake, and its exercise. In the rest of its
 * week it gets the last minute, and the step of today goes on.
 */
const gapFound = (steps: Step[], progress: Progress): Step | undefined => {
  const gap = gapToday(steps, progress);
  return gap && progress.gaps[gap.id].left === WEEK ? gap : undefined;
};

/** The few words to keep in mind today. */
export const cueToday = (steps: Step[], step: Step, progress: Progress): string => (gapFound(steps, progress) ?? step).cue;

/** The new thing of today. A gap that was just found is explained first, after that the step goes on with its own cards. */
function newThing(steps: Step[], step: Step, progress: Progress, now: number, minutes: number): Block {
  const gap = gapFound(steps, progress);
  if (gap) {
    const item = gap.check.items[progress.gaps[gap.id].items[0]];
    return item?.card !== undefined
      ? { part: 'new', kind: 'card', step: gap.id, points: [item.card], minutes }
      : { part: 'new', kind: 'watch', step: gap.id, mistake: item?.fix ?? 0, minutes };
  }
  const points = cardsToday(step, progress);
  return points.length
    ? { part: 'new', kind: 'card', step: step.id, points, minutes }
    : { part: 'new', kind: 'watch', ...mistakeToWatch(steps, step, progress, now), minutes };
}

/** The exercise of a gap: the one its question names, or the one with the chords of its question, or else the first of its step. */
export function gapForm(gap: Step, item: number): number {
  const { ask = '', drill: own } = gap.check.items[item] ?? {};
  return own ?? Math.max(0, gap.drills.findIndex((drill) => pairsNamed(ask, [drill]).length > 0));
}

/** The exercise of today: the one for a gap that was just found, or else the one of the step. `cards` are the ones of the step that come today. */
function drillToday(steps: Step[], step: Step, progress: Progress, minutes: number, cards = cardsToday(step, progress)): Block & { kind: 'drill' } {
  const gap = gapFound(steps, progress);
  return gap
    ? { part: 'drill', kind: 'drill', step: gap.id, form: gapForm(gap, progress.gaps[gap.id].items[0]), minutes }
    : { part: 'drill', kind: 'drill', step: step.id, form: formShown(step, progress, cards), minutes };
}

/** The step whose songs are played today. While a gap is explained and nothing of the next step was shown yet, its chords are still unknown. */
const songsFrom = (steps: Step[], step: Step, progress: Progress): Step => (progress.cards[step.id] ? undefined : gapFound(steps, progress)) ?? step;

// ---------- the session ----------

const END: Block = { part: 'end', kind: 'end', minutes: 0 };
const READY: Block = { part: 'ready', kind: 'ready', minutes: 2 };
const liked = (minutes: number): Block => ({ part: 'fun', kind: 'liked', minutes });
/** A song out of the list of a step. Its name goes with its place, because after an update of the app it can have another place. */
const songOf = (step: Step, nth: number, minutes: number): Block & { kind: 'song' } => ({ part: 'song', kind: 'song', step: step.id, nth, song: songKey(step.songs[nth]), minutes });
/** After a break that is longer than this the first evening asks for nothing. */
const AWAY = 10 * DAY;
/** Was the player away? Someone who always plays every two weeks was not: the break has to be long against the one before it. */
function wasAway({ sessions }: Progress, now: number): boolean {
  const [before, last] = [sessions[sessions.length - 2], sessions[sessions.length - 1]];
  return !!last && now - last.at >= Math.max(AWAY, before ? 2 * (last.at - before.at) : 0);
}
/** How many quick checks one session may bring. */
const CHECKS = { guitar: 3, piano: 2 };

/** Are there bars to work on before the song? Not when they would be all of it, when the app plays its changes, or when the exercise of today is about them. At the piano the page of the song itself leads to them. */
function hasSpot(entry: StepSong, songs: SongFacts[], drill: Exercise): boolean {
  const song = songs.find(({ id }) => id === entry.id);
  if (!song || entry.mine || song.piano) return false;
  const { a, b } = hardBars(song, entry);
  if (drill.kind === 'loop' && songKey({ ...drill.song, bars: undefined }) === songKey({ ...entry, bars: undefined }) && drill.within[0] <= b + 1 && drill.within[1] >= a + 1) return false;
  return b - a + 1 < simplified(song, entry).chords.length;
}

/**
 * The card of a rare chord, for a player who skipped the step it belongs to: once, before the first thing that needs it.
 */
function rareCard(steps: Step[], needed: string[], progress: Progress): Block[] {
  return steps.flatMap((step): Block[] => {
    const card = step.points.findIndex(({ rare }) => rare && needed.includes(rare));
    return card < 0 || !progress.done[step.id] || (progress.cards[step.id] ?? 0) > card ? [] : [{ part: 'new', kind: 'card', step: step.id, points: [card], minutes: 1 }];
  });
}

/** The same before the first song that needs the chord. */
const rareChord = (steps: Step[], entries: StepSong[], songs: SongFacts[], progress: Progress): Block[] =>
  rareCard(steps, entries.flatMap((entry) => { const song = songs.find(({ id }) => id === entry.id); return song ? chordsNeeded(song, entry) : []; }), progress);

/**
 * Everything after the start of a session: the new thing, its exercise, songs, and an easy end. When a check has taken
 * minutes, the second song goes first and then the hard bars, never the song itself.
 */
function restOf(steps: Step[], songs: SongFacts[], step: Step, progress: Progress, now: number, left: number, instrument: Instrument): Block[] {
  const from = songsFrom(steps, step, progress);
  const piano = instrument === 'piano';
  // Whoever has only a question of an earlier step left does not go back to the first bars of its song.
  const whole = piano && from !== step ? from.songs.filter(({ bars }) => !bars) : [];
  // A card that is worth another look takes the place of today's card when that one can wait, or else the minute of the mistake.
  const look = gapFound(steps, progress) ? undefined : lookAgain(steps, progress, now);
  const waits = !!look && canWait(step, progress);
  // A question that was only just found takes the place of today's card as well. Then what waits for a card waits on.
  const shown = waits || gapFound(steps, progress) ? [] : undefined;
  const nth = nthToday(from, whole.length ? whole : songsFor(from, instrument), songs, progress, now, shown);
  // At the piano a session is short. When a check has taken minutes, the exercise gives one of them.
  const tight = piano && left < 12;
  const gap = gapToday(steps, progress);
  const cards = cardsToday(step, progress).length;
  // While there are cards, a mistake gets a minute beside them, or nobody would see it before the step is over.
  const watch = cards > 0 && !gap && !tight && sessionsOn(progress, step.id) > 0;
  // A new line to read has its small place in every session, once the first card of its step has come: not on an evening that
  // begins with an open question of the step before. Then the hard bars have to wait for the song itself.
  const line = step.reads?.length && left >= 11 && (progress.cards[step.id] || !gapFound(steps, progress)) ? (cards > 1 ? 1 : 2) : 0;
  const other = left - line >= (cards > 1 ? 18 : 16) && otherSongs(from).length > 0;
  const second = nthToday(from, otherSongs(from), songs, progress, now, shown);
  const long = tight || (piano && watch) ? 2 : 3;
  const drill = drillToday(steps, step, progress, long, shown);
  const tool = steps.find(({ id }) => id === drill.step)!.drills[drill.form];
  // The exercise of a gap may be about a rare chord. Then its card comes before the exercise, and not only before the song.
  // When the question itself is about that chord, the new thing of today is this very card, and it comes once.
  const first: Block = look && waits ? { ...look, part: 'new' } : newThing(steps, step, progress, now, 0);
  const beside: Block[] = !watch ? [] : look && !waits ? [look] : [{ part: 'drill', kind: 'watch', ...mistakeToWatch(steps, step, progress, now), minutes: 1 }];
  const fresh = (block: Block) => !(block.kind === 'card' && first.kind === 'card' && first.step === block.step && first.points.includes(block.points[0]));
  const early = drill.step !== step.id && tool.kind === 'changes' ? rareCard(steps, tool.pairs.flat(), progress).filter(fresh) : [];
  const rare = early.length ? [] : rareChord(steps, [from.songs[nth], ...(other ? [from.songs[second]] : [])], songs, progress).filter(fresh);
  const spot = left - 2 * line >= 12 && hasSpot(from.songs[nth], songs, tool);
  const fixed = long + line + early.length + rare.length + (watch ? 1 : 0) + (spot ? 2 : 0) + (other ? 3 : 0) + 1 + 2;
  // With the guitar at least seven minutes are music. At the piano every card gets its minute, and the song three.
  const card = piano ? Math.max(1, Math.min(cards, left - fixed - 3)) : Math.max(1, Math.min(cards > 1 ? 2 * cards : 2, left - fixed - (spot || other ? 4 : 5)));
  return [
    { ...first, minutes: card },
    ...early,
    drill,
    ...beside,
    ...(line ? [{ part: 'read', kind: 'line', step: step.id, nth: lineNth(step, progress, shown), minutes: line } as const] : []),
    ...rare,
    ...(spot ? [{ ...songOf(from, nth, 2), part: 'hard', kind: 'spot' } as const] : []),
    songOf(from, nth, Math.max(2, left - fixed - card)),
    ...(other ? [{ ...songOf(from, second, 3), part: 'other', kind: 'other' } as const] : []),
    gap ? { part: 'fun', kind: 'again', step: gap.id, form: gapForm(gap, progress.gaps[gap.id].items[0]), minutes: 1 } : { part: 'fun', kind: 'again', step: drill.step, form: drill.form, minutes: 1 },
    liked(2),
    END,
  ];
}

/** The very first evening of someone who starts from nothing: how to sit and tune, the first music on paper, and two tunes. At the piano there is nothing to tune, and paper comes later. */
function firstNotes(step: Step, instrument: Instrument): Block[] {
  const cards = step.points.map((_, i) => i);
  const card = (points: number[], minutes: number): Block => ({ part: 'new', kind: 'card', step: step.id, points, minutes });
  const drill: Block = { part: 'drill', kind: 'drill', step: step.id, form: 0, minutes: 2 };
  return instrument === 'piano'
    ? [card(cards, 5), drill, songOf(step, 0, 3), songOf(step, 1, 3), liked(2), END]
    : [card(cards.slice(0, -1), 5), drill, card(cards.slice(-1), 3), songOf(step, 0, 4), songOf(step, 1, 4), liked(2), END];
}

/** The songs that the quick checks of this evening have asked for. */
const askedToday = (steps: Step[], progress: Progress, now: number): string[] =>
  steps.flatMap(({ id, check }) => (progress.checks[id] && sameEvening(progress.checks[id].at, now) ? check.tools.flatMap((tool) => ('song' in tool ? [tool.song.id] : [])) : []));

/** The end of the first evening of someone who plays already: a song, and where they begin. */
function foundPlace(steps: Step[], songs: SongFacts[], step: Step, progress: Progress, now: number, left: number, instrument: Instrument): Block[] {
  const card = left >= 8 ? 2 : 0;
  const drill = left >= 11 ? left - 9 : 0;
  // Several checks leave no time for a card. Then the song is one of the last step the player knows.
  const piano = instrument === 'piano';
  const last = (!card && (step.chords.length || piano) ? lastDone(steps, progress) : undefined) ?? songsFrom(steps, step, progress);
  // What was played this evening does not come a second time. At the piano a check often plays the only song of a step: then
  // it is one of the steps before it, or else the song as a whole, and not its first bars.
  const heard = piano ? askedToday(steps, progress, now) : [];
  const unplayed = (list: StepSong[]) => list.filter(({ id }) => !progress.songs[id] && !heard.includes(id));
  const near = piano ? [last, ...steps.slice(0, steps.indexOf(last)).filter(({ id }) => progress.done[id]).reverse()] : [last];
  const from = near.find(({ songs: own }) => unplayed(own).length) ?? last;
  const whole = piano ? from.songs.filter(({ bars, hand }) => !bars && !hand) : [];
  const list = [unplayed(songsFor(from, instrument)), unplayed(from.songs), whole, songsFor(from, instrument)].find((some) => some.length)!;
  const nth = nthToday(from, list, songs, progress, now);
  const rare = rareChord(steps, [from.songs[nth]], songs, progress);
  return [
    ...(card ? [newThing(steps, step, progress, now, card)] : []),
    ...(drill ? [drillToday(steps, step, progress, drill)] : []),
    ...rare,
    songOf(from, nth, left - 2 - card - drill - rare.length),
    { part: 'fun', kind: 'start', minutes: 2 },
    END,
  ];
}

/** A player who did not begin from nothing gets the quick check of every step before the step itself. */
const checkFirst = (step: Step, progress: Progress) => progress.start !== 'nothing' && !progress.checks[step.id];

/** Do the quick checks that look for the player's place go on in the next session? */
export const stillFinding = (step: Step, progress: Progress): boolean => progress.start === 'finding' && checkFirst(step, progress);

/**
 * After the last step no session has a page about a mistake of its own, so an old habit comes in every second one. The page
 * was shown at some moment, and a session is written down at its end: one session since then is the one that had the page.
 */
function habitDue({ watched: pages, sessions }: Progress, now: number): boolean {
  const last = Math.max(-Infinity, ...Object.values(pages).filter((day) => day <= now));
  return sessions.filter(({ long, at }) => long && at >= last).length > 1;
}

/**
 * A session when no step is left: songs the player can play. The open question of a check still gets its week of work first,
 * when there is time for it today. In the other sessions an old habit takes one of the last minutes now and then, or a card
 * that is worth another look does.
 */
function noStep(steps: Step[], progress: Progress, now: number, left: number): Block[] {
  const gap = left >= 11 ? gapToday(steps, progress) : undefined;
  const work: Block[] = gap ? [
    ...(gapFound(steps, progress) ? [newThing(steps, gap, progress, now, 2)] : []),
    { part: 'drill', kind: 'drill', step: gap.id, form: gapForm(gap, progress.gaps[gap.id].items[0]), minutes: 3 },
  ] : [];
  const due = !gap && left >= 11 && habitDue(progress, now);
  const look = due ? lookAgain(steps, progress, now) : undefined;
  const habit = due ? oldHabit(steps, undefined, progress, now) : undefined;
  const page: Block[] = look ? [{ ...look, part: 'new' }] : habit ? [{ part: 'new', kind: 'watch', ...habit, minutes: 1 }] : [];
  return [...work, ...page, { part: 'song', kind: 'old', minutes: left - 3 - work.reduce((sum, block) => sum + block.minutes, 0) }, liked(3 - page.length), END];
}

/** The rest of a session after the whole check of a step that was left out, when its answers have changed what today is about. */
export function afterLeftOut(steps: Step[], songs: SongFacts[], progress: Progress, now: number, used: number, instrument: Instrument): Block[] {
  const step = currentStep(steps, progress, now);
  const left = MINUTES[instrument] - used;
  return step ? restOf(steps, songs, step, progress, now, left, instrument) : noStep(steps, progress, now, left);
}

/** What comes after the answers to a check: the next check while it goes well, or else the rest of the session. */
export function afterAnswers(steps: Step[], songs: SongFacts[], progress: Progress, now: number, used: number, asked: number, instrument: Instrument): Block[] {
  const step = currentStep(steps, progress, now);
  const left = MINUTES[instrument] - used;
  if (!step) return noStep(steps, progress, now, left);
  if (asked < CHECKS[instrument] && checkFirst(step, progress)) {
    return [{ part: 'new', kind: 'check', step: step.id, minutes: 2 }, ...afterAnswers(steps, songs, { ...progress, checks: { ...progress.checks, [step.id]: { at: now, yes: [] } } }, now, used + 2, CHECKS[instrument], instrument)];
  }
  return (progress.sessions.length ? restOf : foundPlace)(steps, songs, step, progress, now, left, instrument);
}

/**
 * Did every song of this step have its turn? In the first steps of the piano that has to be so before the step is over: the
 * evenings there are written song by song, and the next step goes on with these tunes. Everywhere else the exercise decides
 * alone. Only the steps of the piano have rhythms to echo.
 */
const allPlayed = (step: Step, progress: Progress): boolean =>
  !step.rhythms || step.stage !== 'Foundations' || step.songs.every((entry) => turnsOf(progress, step, entry) > 0);

/**
 * Is it time to ask whether the step is good enough? When the player says so, when its cards and songs came and the exercise is
 * there, or when it has taken as long as usual.
 */
export function enoughDue(step: Step, progress: Progress): boolean {
  const n = sessionsOn(progress, step.id);
  if (n === 0) return false;
  if (progress.ready[step.id] !== undefined) return true;
  const allShown = cardsBehind(step, progress) >= step.points.length;
  return n >= (progress.asked[step.id] ?? 0) + AGAIN && ((allShown && allPlayed(step, progress) && reached(step, progress)) || n >= step.sessions);
}

/**
 * 20 minutes, at the piano 15, or 5 on a day in between. Without `asks` the evening has had its questions already. Then there is
 * no "Good enough to go on?", no step comes back, and it is no first evening after a break, also when the hour for one of these
 * has struck since the evening began.
 */
export function planSession(steps: Step[], songs: SongFacts[], progress: Progress, now: number, length: 'long' | 'short', instrument: Instrument, asks = true): Block[] {
  const step = currentStep(steps, progress, now);
  const last = progress.sessions[progress.sessions.length - 1];
  if (length === 'short') {
    const weak = slowestPair(steps, progress, WEAK[instrument]);
    // Five minutes only repeat: until the first card of a step was shown, they belong to the one before it. A step that was
    // left out has nothing to repeat, so it is the last one the player really had, or else the step of today. At the piano the
    // carols of a winter step that is over wait for the next winter.
    const season = instrument === 'piano' ? steps.filter((s) => s === step || inTime(s, now)) : steps;
    const one = step && progress.cards[step.id] ? step : lastFinished(season, progress) ?? step ?? steps[0];
    // At the piano a new song comes with a card and an exercise about it, on an evening of its own. So five minutes repeat the one
    // of last time. When short sessions follow each other, each goes back by one more, to another song. The songs that were played
    // come before the ones that the player only passed over.
    const back = progress.sessions.length - 1 - progress.sessions.map(({ long }) => long).lastIndexOf(true);
    const evenings = Math.max(1, sessionsOn(progress, one.id));
    const had = instrument === 'piano'
      ? hadTurn(season.filter(({ id }) => !isLeftOut(progress, id)), progress).filter(({ entry }, i, all) => !all.slice(i + 1).some((later) => later.entry.id === entry.id))
      : [];
    const again = had[had.length - 1 - (back % had.length)];
    const from = again?.step ?? one;
    // No card comes in five minutes, so a song that waits for one waits on.
    const nth = again ? from.songs.indexOf(again.entry) : nthToday(one, songsFor(one, instrument), songs, progress, now, []);
    const rare = step ? rareChord(steps, [from.songs[nth]], songs, progress) : [];
    return [
      { part: 'ready', kind: 'ready', minutes: 1 },
      weak
        ? { part: 'drill', kind: 'cold', step: weak.step.id, form: changesOf(weak.step), pair: weak.pair, minutes: 1 }
        // At the piano the exercise changes more often, and the next one would come before its card. Here it is the one of last time.
        : { part: 'drill', kind: 'drill', step: one.id, form: instrument === 'piano' ? formShown(one, progress, [], step ? evenings - 1 - (back % evenings) : progress.sessions.length) : formShown(one, progress), minutes: 1 },
      ...rare,
      step ? songOf(from, nth, 3 - rare.length) : { part: 'song', kind: 'old', minutes: 3 },
      END,
    ];
  }
  if (asks && wasAway(progress, now)) {
    const seen = step && progress.cards[step.id];
    const card = instrument === 'piano' ? 3 : 5;
    const old: Block = { part: 'song', kind: 'old', minutes: MINUTES[instrument] - 5 - card, away: true };
    return step && seen
      ? [READY, old, { part: 'new', kind: 'card', step: step.id, points: [seen - 1], minutes: card }, liked(3), END]
      : [READY, old, liked(3 + card), END];
  }
  if (!last && progress.start === 'nothing' && step === steps[0]) return firstNotes(steps[0], instrument);
  // Someone who plays already begins the first evening with a song they know, and nothing is judged.
  if (!last && progress.start !== 'nothing') {
    const known = liked(instrument === 'piano' ? 3 : 5);
    return [READY, known, ...afterAnswers(steps, songs, progress, now, READY.minutes + known.minutes, 0, instrument)];
  }
  if (step && checkFirst(step, progress)) return [READY, ...afterAnswers(steps, songs, progress, now, 2, 0, instrument)];
  // The rest is what follows a "Not yet". After a yes it is planned anew.
  if (step && asks && enoughDue(step, progress)) return [READY, { part: 'new', kind: 'enough', step: step.id, minutes: 2 }, ...restOf(steps, songs, step, enoughAnswered(progress, step, false, now), now, MINUTES[instrument] - 4, instrument)];
  const cold = coldBlock(steps, step, progress, now, instrument, asks);
  const start = cold ? [READY, cold] : [READY];
  const used = start.reduce((sum, block) => sum + block.minutes, 0);
  return [...start, ...(step ? restOf(steps, songs, step, progress, now, MINUTES[instrument] - used, instrument) : afterAnswers(steps, songs, progress, now, used, CHECKS[instrument], instrument))];
}

/** A step that takes much longer than usual should not hold the player up: the later ones keep training it. */
export const longEnough = (step: Step, progress: Progress): boolean => sessionsOn(progress, step.id) >= Math.ceil(step.sessions * 1.5);

/**
 * After a set of five rounds. All five clean: a loop first grows by a bar on each side, then it gets faster. Two or fewer
 * clean: slower. In between the player stays where they are.
 */
export function afterFive(at: { tempo: number; a: number; b: number }, clean: 'all' | 'most' | 'few', within: [number, number], grow: boolean): { tempo: number; a: number; b: number } {
  if (clean === 'most') return at;
  if (clean === 'few') return { ...at, tempo: Math.max(40, at.tempo - 4) };
  const wider = { a: Math.max(within[0], at.a - 1), b: Math.min(within[1], at.b + 1) };
  return grow && (wider.a !== at.a || wider.b !== at.b) ? { ...at, ...wider } : { ...at, tempo: at.tempo + 4 };
}

/** The pairs of chords a question names. */
const pairsNamed = (ask: string, tools: Exercise[]): { pair: [string, string]; name: string }[] =>
  tools.flatMap((tool) => (tool.kind === 'changes' ? tool.pairs.map((pair) => ({ pair, name: pairName(...pair, tool) })) : [])).filter(({ pair: [a, b] }) => ask.includes(`${a} and ${b}`));

/** The exercise that belongs to one question alone: only its own chords, and a song for no more than a minute. */
function toolFor(ask: string, tools: Exercise[]): Exercise[] {
  const pairs = pairsNamed(ask, tools);
  const tool = tools.find((t) => t.kind === 'changes' && pairs.length) ?? tools[0];
  if (!tool) return [];
  if (tool.kind === 'changes' && pairs.length) return [{ ...tool, pairs: pairs.map(({ pair }) => pair) }];
  return [tool.kind === 'song' ? { ...tool, minutes: 1 } : tool];
}

/** What to do in a check: the task and its exercises, for all of it or for the questions that come back alone. */
export function toTry(step: Step, items?: number[]): { task: string; read?: string; tools: Exercise[] } {
  const { check } = step;
  const asks = items?.flatMap((i) => check.items[i] ?? []);
  if (!asks?.length) return { task: check.task, read: check.read, tools: check.tools };
  const tools = toolFor(asks[0].ask, check.tools);
  const pairs = tools.flatMap((tool) => (tool.kind === 'changes' ? tool.pairs : [])).map((pair) => pair.join(' and '));
  return asks[0].alone ?? { task: pairs.length ? `Change between ${pairs.join(' for one minute, then between ')} for one minute, and count the changes.` : '', tools };
}

/**
 * A question about a number of changes answers itself, once the player has counted all of its pairs. All others only the
 * player can answer. With `review` the number is the one that was enough to finish the step, not the one that lets it be skipped.
 */
export function counted(ask: string, tools: Exercise[], progress: Progress, since: number, review = false): boolean | null {
  const goal = Number(/(\d+) or more changes/.exec(ask)?.[1]);
  const pairs = pairsNamed(ask, tools);
  if (!goal || !pairs.length) return null;
  const least = (review && tools.flatMap((tool) => (tool.kind === 'changes' ? tool.enough ?? [] : []))[0]) || goal;
  const today = pairs.map(({ name }) => progress.changes[name]?.at(-1)).map((last) => (last && last.at >= since ? last.n : null));
  if (today.some((n) => n !== null && n < least)) return false;
  return today.includes(null) ? null : true;
}

/** Whether every stroke of a strum falls between the beats. */
export const offBeat = (marks: string): boolean => /^(-D)+$/.test(marks);

/** What counts as clean in an exercise. It stands under every counter, because "clean" means something else each time. */
export function cleanMeans(drill: Exercise, piano = false): string {
  switch (drill.kind) {
    case 'strings':
      return 'A string rings when you hear a clear note for two seconds. A rattle is a buzz, a dull knock is a thud. Neither counts.';
    case 'strum':
      return drill.string ? 'Clean means: every note sounded, and all of them were even.'
        : drill.marks.includes('X') ? 'Clean means: the hand never stopped, and the muted strokes had no notes in them.'
        : drill.marks.includes('B') ? 'Clean means: the hand never stopped, and the bass string was right in four bars out of five.'
        : offBeat(drill.marks) ? 'Clean means: the hand never stopped, and your foot stayed on the beat.' : 'Clean means: the hand never stopped and never got stuck.';
    case 'click':
      return 'Clean means: the hand never stopped and never got stuck.';
    case 'loop':
    case 'song':
      return drill.song.view === 'tune'
        ? piano ? 'Clean means: the right keys, in time.' : 'Clean means: right string, right fret, in time.'
        : 'Clean means: every chord came in time and your hand did not stop. A buzz does not count against you here.';
    case 'changes':
      return piano ? 'A change counts when all keys of the new chord went down together.' : 'A change counts when the new chord is down and strummed. Slightly untidy is fine here.';
    default:
      return '';
  }
}
