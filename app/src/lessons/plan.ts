// What a session is made of. The app decides, so that no practice time goes into deciding.
import { addScore, lastOf, pairName, sessionsOn, type Progress } from '../lib/progress';
import type { Song } from '../types';
import { goalKey, inSeason, isWinter } from './songs';
import type { Exercise, Step, StepSong } from './types';

/** The parts of a session as the player sees them, the same for guitar and piano. */
export type Part = 'ready' | 'new' | 'drill' | 'hard' | 'song' | 'other' | 'fun' | 'end';

export type Block = { part: Part; minutes: number } & (
  /** Tune, let go of the neck, shoulders down, one breath. */
  | { kind: 'ready' }
  /** One thing from an earlier session, once, before anything was practised today. */
  | { kind: 'cold'; step: string; form: number; pair?: [string, string] }
  /**
   * The quick check of a step. With `items` only these questions: the ones that were missing last time, or with `review`
   * the first one of a finished step, to find out whether it stayed. A review uses only the first tool of the check.
   */
  | { kind: 'check'; step: string; items?: number[]; review?: boolean }
  /** Is the step good enough to go on? */
  | { kind: 'enough'; step: string }
  /** The new thing of today. */
  | { kind: 'card'; step: string; points: number[] }
  | { kind: 'watch'; step: string; mistake: number }
  | { kind: 'drill'; step: string; form: number }
  /** The hard bars of the song that comes after it. `nth` is the place of a song in the list of its step. */
  | { kind: 'spot'; step: string; nth: number }
  | { kind: 'song'; step: string; nth: number }
  /** A tune beside the chords, or chords beside a tune. */
  | { kind: 'other'; step: string; nth: number }
  | { kind: 'again'; step: string; form: number }
  /** Finished songs, for the first evening after a long break and for the time after the last step. */
  | { kind: 'old'; away?: true }
  | { kind: 'liked' }
  /** Where the player begins on the road, and why. */
  | { kind: 'start' }
  | { kind: 'end' }
);

const MINUTES = 20;
const DAY = 86_400_000;

// ---------- the road ----------

/** The steps on the road at this time of the year. */
export const road = (steps: Step[], now: number): Step[] => steps.filter((step) => !step.winter || isWinter(now));

/** The step of today: the one the player chose, one that was begun, or the next. Undefined when all are finished. */
export function currentStep(steps: Step[], progress: Progress, now: number): Step | undefined {
  const open = steps.filter((step) => !progress.done[step.id]);
  const onRoad = road(open, now);
  return open.find((step) => step.id === progress.chosen) ?? onRoad.find((step) => sessionsOn(progress, step.id) > 0) ?? onRoad[0];
}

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

/** After the question of a gap came back. The second time it is let go: the later steps keep training it. */
export function gapAnswered(progress: Progress, step: Step, yes: boolean[], now: number): Progress {
  const gap = progress.gaps[step.id];
  if (!gap) return progress;
  const { [step.id]: _, ...gaps } = progress.gaps;
  const items = gap.items.filter((__, i) => !yes[i]);
  if (!items.length) return { ...progress, gaps, done: { ...progress.done, [step.id]: { at: now, how: 'check' } } };
  return gap.again ? { ...progress, gaps } : { ...progress, gaps: { ...gaps, [step.id]: { items, left: WEEK, again: true } } };
}

/** After the questions about going on. A no is asked again two sessions later. */
export function enoughAnswered(progress: Progress, step: Step, goOn: boolean, now: number): Progress {
  const { [step.id]: _, ...ready } = progress.ready;
  return goOn
    ? { ...progress, ready, done: { ...progress.done, [step.id]: { at: now, how: 'lesson' } } }
    : { ...progress, ready, asked: { ...progress.asked, [step.id]: sessionsOn(progress, step.id) } };
}

/** After a finished step came back. It stays finished in any case. It only comes again sooner when it was shaky. */
export function reviewed(progress: Progress, step: Step, good: boolean, now: number): Progress {
  const before = progress.done[step.id];
  return before ? { ...progress, done: { ...progress.done, [step.id]: { ...before, at: now, seen: good ? (before.seen ?? 0) + 1 : 0 } } } : progress;
}

/** After cards were shown. */
export const shown = (progress: Progress, step: Step, points: number[]): Progress =>
  ({ ...progress, cards: { ...progress.cards, [step.id]: Math.max(progress.cards[step.id] ?? 0, ...points.map((i) => i + 1)) } });

/**
 * When a session is over. It counts for a step only when it taught something of it or practised it, and a gap has had a
 * session of its week only when its exercise was in it.
 */
export function closed(progress: Progress, blocks: Block[], step: Step | undefined, now: number, minutes: number, length: 'long' | 'short'): Progress {
  const taught = blocks.flatMap((b) => (b.kind === 'card' || b.kind === 'watch' || b.kind === 'drill' ? [b.step] : []));
  const gap = blocks.find((b) => b.kind === 'drill' && (progress.gaps[b.step]?.left ?? 0) > 0);
  const id = gap?.kind === 'drill' ? gap.step : '';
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

/** What the planner has to know of the songs. */
export type SongFacts = Pick<Song, 'id' | 'shelf' | 'beats'>;

const turnKey = (entry: StepSong) => `${entry.id} ${entry.view}`;

/** After a song was the song of the day. */
export const turned = (progress: Progress, entry: StepSong): Progress =>
  ({ ...progress, turns: { ...progress.turns, [turnKey(entry)]: (progress.turns[turnKey(entry)] ?? 0) + 1 } });

/** For how many sessions a song stays before the next one comes. It returns after the others had their turn. */
const STAYS = 3;

/**
 * Today's song out of a list: one that has not reached its goal, a few sessions each, or else the one that was not played
 * for the longest time.
 */
export function songToday(list: StepSong[], songs: SongFacts[], progress: Progress, now: number): StepSong | undefined {
  const scores = (entry: StepSong) => progress.tempos[goalKey(songs.find((song) => song.id === entry.id) ?? { beats: 4 }, entry)];
  const ordered = inSeason(list, songs, now);
  const open = ordered.filter((entry) => (lastOf(scores(entry)) ?? 0) < entry.tempos[entry.tempos.length - 1]);
  const rounds = (entry: StepSong) => Math.floor((progress.turns[turnKey(entry)] ?? 0) / STAYS);
  return open.length
    ? [...open].sort((a, b) => rounds(a) - rounds(b))[0]
    : [...ordered].sort((a, b) => (scores(a)?.at(-1)?.at ?? 0) - (scores(b)?.at(-1)?.at ?? 0))[0];
}

/** The place in the step's list of the song for today. */
const nthToday = (step: Step, list: StepSong[], songs: SongFacts[], progress: Progress, now: number): number =>
  Math.max(0, step.songs.indexOf(songToday(list, songs, progress, now) ?? step.songs[0]));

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

/** Has the first exercise of a step reached its goal? */
export function reached(step: Step, progress: Progress): boolean {
  const drill = step.drills[0];
  if (drill.kind === 'changes') return drill.pairs.every((pair) => (lastOf(progress.changes[pairName(...pair)]) ?? 0) >= drill.target);
  const last = lastOf(progress.tempos[drillKey(step, 0)]) ?? 0;
  if (drill.kind === 'strum' || drill.kind === 'loop') return last >= drill.target;
  return drill.kind === 'strings' && last >= 4;
}

/** The form of the exercise for today. It changes every three sessions. */
export const formToday = (step: Step, progress: Progress): number => Math.floor(sessionsOn(progress, step.id) / 3) % step.drills.length;

const pairsIn = (step: Step) => step.drills.flatMap((drill) => (drill.kind === 'changes' ? drill.pairs : []));
const changesOf = (step: Step) => step.drills.findIndex((drill) => drill.kind === 'changes');

/** The slowest pair of chords the player has counted, if it is still below a goal. */
export function slowestPair(steps: Step[], progress: Progress, below = 40): { step: Step; pair: [string, string] } | null {
  const counted = steps.flatMap((step) => pairsIn(step).flatMap((pair) => {
    const n = lastOf(progress.changes[pairName(...pair)]);
    return n !== null && n < below ? [{ step, pair, n }] : [];
  }));
  return counted.sort((a, b) => a.n - b.n)[0] ?? null;
}

/** Exercises that end with a number can be tried once, cold. */
const counts = (drill: Exercise) => drill.kind !== 'heart' && drill.kind !== 'tries';

/** Only one thing: what is due again, or what was new last time, or the change that is the slowest. */
function coldBlock(steps: Step[], step: Step | undefined, progress: Progress, now: number): Block | null {
  const one = { part: 'new', kind: 'cold', minutes: 1 } as const;
  const gap = steps.find((s) => progress.gaps[s.id]?.left === 0);
  if (gap) return { part: 'new', kind: 'check', step: gap.id, items: progress.gaps[gap.id].items, minutes: 2 };
  // One review in two sessions is enough. The other one belongs to the step of today.
  const before = progress.sessions[progress.sessions.length - 2]?.at ?? 0;
  const justNow = Object.values(progress.done).some((done) => done.seen !== undefined && done.at > before);
  const review = justNow ? undefined : steps.find((s) => {
    const done = progress.done[s.id];
    return done && !progress.gaps[s.id] && s.check.tools.length > 0 && isDue(done.at, done.seen ?? 0, now);
  });
  if (review) return { part: 'new', kind: 'check', step: review.id, items: [0], review: true, minutes: 2 };
  if (step && sessionsOn(progress, step.id) > 0) {
    const own = slowestPair([step], progress, 60);
    if (own) return { ...one, step: step.id, form: changesOf(step), pair: own.pair };
    const form = formToday(step, progress);
    if (counts(step.drills[form])) return { ...one, step: step.id, form };
  }
  const weak = slowestPair(steps, progress);
  return weak && { ...one, step: weak.step.id, form: changesOf(weak.step), pair: weak.pair };
}

// ---------- the new thing ----------

/** Which mistake to look at: one the player answered no to, or else a new one every session. */
export function mistakeToWatch(step: Step, progress: Progress): number {
  const answers = progress.checks[step.id]?.yes ?? [];
  const missed = step.check.items.flatMap((item, i) => (answers[i] === false && item.fix !== undefined ? [item.fix] : []));
  return missed[0] ?? sessionsOn(progress, step.id) % step.mistakes.length;
}

/** The cards of today. When a step has more cards than sessions, its first session shows the ones that would be left over. */
export function cardsToday(step: Step, progress: Progress): number[] {
  const seen = progress.cards[step.id] ?? 0;
  const many = seen ? 1 : step.sessions <= 2 ? step.points.length : 1 + Math.max(0, step.points.length - step.sessions);
  return step.points.map((_, i) => i).slice(seen, seen + many);
}

/** The gap that is worked on now. The others wait for their turn. */
export const gapToday = (steps: Step[], progress: Progress): Step | undefined => steps.find((step) => (progress.gaps[step.id]?.left ?? 0) > 0);

/** The few words to keep in mind today. */
export const cueToday = (steps: Step[], step: Step, progress: Progress): string => (gapToday(steps, progress) ?? step).cue;

/** The new thing of today. A gap that was just found is explained first, after that the step goes on with its own cards. */
function newThing(steps: Step[], step: Step, progress: Progress, minutes: number): Block {
  const gap = gapToday(steps, progress);
  if (gap && progress.gaps[gap.id].left === WEEK) {
    const item = gap.check.items[progress.gaps[gap.id].items[0]];
    return item?.card !== undefined
      ? { part: 'new', kind: 'card', step: gap.id, points: [item.card], minutes }
      : { part: 'new', kind: 'watch', step: gap.id, mistake: item?.fix ?? 0, minutes };
  }
  const points = cardsToday(step, progress);
  return points.length
    ? { part: 'new', kind: 'card', step: step.id, points, minutes }
    : { part: 'new', kind: 'watch', step: step.id, mistake: mistakeToWatch(step, progress), minutes };
}

/** The exercise of today: the one for the gap for a week, or else the one of the step. */
function drillToday(steps: Step[], step: Step, progress: Progress, minutes: number): Block & { kind: 'drill' } {
  const gap = gapToday(steps, progress);
  return gap
    ? { part: 'drill', kind: 'drill', step: gap.id, form: 0, minutes }
    : { part: 'drill', kind: 'drill', step: step.id, form: formToday(step, progress), minutes };
}

// ---------- the session ----------

const END: Block = { part: 'end', kind: 'end', minutes: 0 };
const READY: Block = { part: 'ready', kind: 'ready', minutes: 2 };
const liked = (minutes: number): Block => ({ part: 'fun', kind: 'liked', minutes });
/** After a break that is longer than this the first evening asks for nothing. */
const AWAY = 10 * DAY;
/** How many questions about steps one session may bring. */
const CHECKS = 3;

/**
 * Everything after the start of a session: the new thing, its exercise, songs, and an easy end. When a check has taken
 * minutes, the second song goes first and then the hard bars, never the song itself.
 */
function restOf(steps: Step[], songs: SongFacts[], step: Step, progress: Progress, now: number, left: number): Block[] {
  const other = left >= 16 && otherSongs(step).length > 0;
  const spot = left >= 12;
  const fixed = 3 + (spot ? 2 : 0) + (other ? 3 : 0) + 1 + 2;
  const many = cardsToday(step, progress).length;
  const card = Math.max(1, Math.min(many > 1 ? 2 * many : 2, left - fixed - 4));
  const drill = drillToday(steps, step, progress, 3);
  const nth = nthToday(step, mainSongs(step), songs, progress, now);
  return [
    newThing(steps, step, progress, card),
    drill,
    ...(spot ? [{ part: 'hard', kind: 'spot', step: step.id, nth, minutes: 2 } as const] : []),
    { part: 'song', kind: 'song', step: step.id, nth, minutes: Math.max(2, left - fixed - card) },
    ...(other ? [{ part: 'other', kind: 'other', step: step.id, nth: nthToday(step, otherSongs(step), songs, progress, now), minutes: 3 } as const] : []),
    { part: 'fun', kind: 'again', step: drill.step, form: drill.form, minutes: 1 },
    liked(2),
    END,
  ];
}

/** The very first evening of someone who starts from nothing: how to sit and tune, the first music on paper, and two tunes. */
function firstNotes(step: Step): Block[] {
  const cards = step.points.map((_, i) => i);
  const card = (points: number[], minutes: number): Block => ({ part: 'new', kind: 'card', step: step.id, points, minutes });
  const song = (nth: number): Block => ({ part: 'song', kind: 'song', step: step.id, nth, minutes: 4 });
  return [card(cards.slice(0, -1), 5), { part: 'drill', kind: 'drill', step: step.id, form: 0, minutes: 2 }, card(cards.slice(-1), 3), song(0), song(1), liked(2), END];
}

/** The end of the first evening of someone who plays already: a song, and where they begin. */
function foundPlace(steps: Step[], songs: SongFacts[], step: Step, progress: Progress, now: number, left: number): Block[] {
  const more = left - 7;
  return [
    ...(more >= 2 ? [newThing(steps, step, progress, 2)] : []),
    ...(more >= 4 ? [drillToday(steps, step, progress, more - 2)] : []),
    { part: 'song', kind: 'song', step: step.id, nth: nthToday(step, mainSongs(step), songs, progress, now), minutes: 5 },
    { part: 'fun', kind: 'start', minutes: 2 },
    END,
  ];
}

/** A player who did not begin from nothing gets the quick check of every step before the step itself. */
const checkFirst = (step: Step, progress: Progress) => progress.start !== 'nothing' && sessionsOn(progress, step.id) === 0 && !progress.checks[step.id];

/** What comes after the answers to a check: the next check while it goes well, or else the rest of the session. */
export function afterAnswers(steps: Step[], songs: SongFacts[], progress: Progress, now: number, used: number, asked: number): Block[] {
  const step = currentStep(steps, progress, now);
  const left = MINUTES - used;
  if (!step) return [{ part: 'song', kind: 'old', minutes: left - 3 }, liked(3), END];
  if (asked < CHECKS && checkFirst(step, progress)) {
    return [{ part: 'new', kind: 'check', step: step.id, minutes: 2 }, ...afterAnswers(steps, songs, { ...progress, checks: { ...progress.checks, [step.id]: { at: now, yes: [] } } }, now, used + 2, CHECKS)];
  }
  return progress.sessions.length ? restOf(steps, songs, step, progress, now, left) : foundPlace(steps, songs, step, progress, now, left);
}

/** Is it time to ask whether the step is good enough? When the player says so, when the exercise is there, or when it has taken as long as usual. */
export function enoughDue(step: Step, progress: Progress): boolean {
  const n = sessionsOn(progress, step.id);
  if (n === 0) return false;
  if (progress.ready[step.id] !== undefined) return true;
  const allShown = (progress.cards[step.id] ?? 0) >= step.points.length;
  return n >= (progress.asked[step.id] ?? 0) + 2 && ((allShown && reached(step, progress)) || n >= step.sessions);
}

/** 20 minutes, or 5 on a day in between. */
export function planSession(steps: Step[], songs: SongFacts[], progress: Progress, now: number, length: 'long' | 'short'): Block[] {
  const step = currentStep(steps, progress, now);
  const last = progress.sessions[progress.sessions.length - 1];
  if (length === 'short') {
    const weak = slowestPair(steps, progress);
    const one = steps[steps.length - 1];
    return [
      { part: 'ready', kind: 'ready', minutes: 1 },
      weak
        ? { part: 'drill', kind: 'cold', step: weak.step.id, form: changesOf(weak.step), pair: weak.pair, minutes: 1 }
        : { part: 'drill', kind: 'drill', step: (step ?? one).id, form: formToday(step ?? one, progress), minutes: 1 },
      step ? { part: 'song', kind: 'song', step: step.id, nth: nthToday(step, mainSongs(step), songs, progress, now), minutes: 3 } : { part: 'song', kind: 'old', minutes: 3 },
      END,
    ];
  }
  if (last && now - last.at >= AWAY) {
    const old: Block = { part: 'song', kind: 'old', minutes: 10, away: true };
    const seen = step && progress.cards[step.id];
    return step && seen
      ? [READY, old, { part: 'new', kind: 'card', step: step.id, points: [seen - 1], minutes: 5 }, liked(3), END]
      : [READY, old, liked(8), END];
  }
  if (!last && progress.start === 'nothing' && step === steps[0]) return firstNotes(steps[0]);
  // Someone who plays already begins the first evening with a song they know, and nothing is judged.
  if (!last && progress.start !== 'nothing') return [READY, liked(5), ...afterAnswers(steps, songs, progress, now, 7, 0)];
  if (step && checkFirst(step, progress)) return [READY, ...afterAnswers(steps, songs, progress, now, 2, 0)];
  if (step && enoughDue(step, progress)) return [READY, { part: 'new', kind: 'enough', step: step.id, minutes: 2 }, ...restOf(steps, songs, step, progress, now, 16)];
  const cold = coldBlock(steps, step, progress, now);
  const start = cold ? [READY, cold] : [READY];
  const used = start.reduce((sum, block) => sum + block.minutes, 0);
  return [...start, ...(step ? restOf(steps, songs, step, progress, now, MINUTES - used) : afterAnswers(steps, songs, progress, now, used, CHECKS))];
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

/** The two chords a question is about. */
const pairIn = (ask: string, tools: Exercise[]): [string, string] | undefined =>
  tools.flatMap((tool) => (tool.kind === 'changes' ? tool.pairs : [])).find(([a, b]) => ask.includes(`${a} and ${b}`));

/** The exercise that belongs to one question alone: only its own two chords, and a song for no more than a minute. */
function toolFor(ask: string, tools: Exercise[]): Exercise[] {
  const pair = pairIn(ask, tools);
  const tool = tools.find((t) => t.kind === 'changes' && pair) ?? tools[0];
  if (!tool) return [];
  if (tool.kind === 'changes' && pair) return [{ ...tool, pairs: [pair] }];
  return [tool.kind === 'song' ? { ...tool, minutes: 1 } : tool];
}

/** What to do in a check: the task and its exercises, for all of it or for the questions that come back alone. */
export function toTry(step: Step, items?: number[]): { task: string; read?: string; tools: Exercise[] } {
  const { check } = step;
  const asks = items?.flatMap((i) => check.items[i] ?? []);
  if (!asks?.length) return { task: check.task, read: check.read, tools: check.tools };
  return asks[0].alone ?? { task: '', tools: toolFor(asks[0].ask, check.tools) };
}

/**
 * A question about a number of changes answers itself, once the player has counted. All others only the player can answer.
 * With `review` the number is the one that was enough to finish the step, not the one that lets it be skipped.
 */
export function counted(ask: string, tools: Exercise[], progress: Progress, since: number, review = false): boolean | null {
  const goal = /(\d+) or more changes/.exec(ask);
  const pair = pairIn(ask, tools);
  const last = goal && pair ? progress.changes[pairName(...pair)]?.at(-1) : undefined;
  return goal && last && last.at >= since ? last.n >= (review ? 20 : Number(goal[1])) : null;
}

/** What counts as clean in an exercise. It stands under every counter, because "clean" means something else each time. */
export function cleanMeans(drill: Exercise): string {
  switch (drill.kind) {
    case 'strings':
      return 'A string rings when you hear a clear note for two seconds. A rattle is a buzz, a dull knock is a thud. Neither counts.';
    case 'strum':
      return drill.string ? 'Clean means: every note sounded, and all of them were even.' : 'Clean means: the hand never stopped and never got stuck.';
    case 'click':
      return 'Clean means: the hand never stopped and never got stuck.';
    case 'loop':
    case 'song':
      return drill.song.view === 'tune'
        ? 'Clean means: right string, right fret, in time.'
        : 'Clean means: every chord came in time and your hand did not stop. A buzz does not count against you here.';
    case 'changes':
      return 'A change counts when the new chord is down and strummed. Slightly untidy is fine here.';
    default:
      return '';
  }
}
