// What the player has done in the lessons. It is kept on this device and goes into the backup.
import type { Instrument } from '../music/piece';
import { keyFor } from './instrument';
import { read, write } from './store';

/** A number the player counted, and when. */
export interface Score {
  at: number;
  n: number;
}

/**
 * How a step came to be behind the player: known from the quick check, nearly known, worked through, or left out.
 * A step that was left out was never asked about and never taught, so nothing may call it done.
 */
export type How = 'check' | 'nearly' | 'lesson' | 'skipped';

/**
 * What was there first, kept for good: the lists below keep only their newest numbers, and the day of a song or of a step
 * moves on. An entry that is missing is not known, and nothing is guessed in its place.
 */
export interface Firsts {
  /** The first count of each pair of chords. */
  changes: Record<string, Score>;
  /** The first speed, or the first result, under each name in `tempos`. */
  tempos: Record<string, Score>;
  /** The day each song first went through as a whole, from its start to its end. */
  songs: Record<string, number>;
  /** The day each step was first finished. A step that was left out has none. */
  steps: Record<string, number>;
  /** The day each pair of chords first had 30 changes in a minute, or 0 when nobody can know it any more. */
  many: Record<string, number>;
}

export interface Progress {
  /**
   * The steps that are behind the player: finished, or left out. `at` is when the step was last looked at and `seen` how
   * often it came back since then. A step that was left out has no `seen` until its whole check has come back once.
   * Until then `at` is the day it was left out. When it stays left out and is looked at again, `at` moves on, and `out`
   * keeps that day. `open`: the player went on although a question of “Good enough to go on?” got a “Not yet”.
   */
  done: Record<string, { at: number; how: How; seen?: number; out?: number; open?: true }>;
  /** What a quick check found missing: the questions by their place in the check, and for how many sessions they are still worked on. */
  gaps: Record<string, { items: number[]; left: number; again?: boolean }>;
  /** The last answers to a step's quick check, in the order of its questions. */
  checks: Record<string, { at: number; yes: boolean[] }>;
  /** Steps the player feels ready to finish, so the next session starts by asking whether it is good enough. */
  ready: Record<string, number>;
  /** How many of a step's cards were shown. */
  cards: Record<string, number>;
  /** After how many sessions on a step the player was last asked whether it is good enough. */
  asked: Record<string, number>;
  /** Chord changes in a minute, by pair, such as "A–D". */
  changes: Record<string, Score[]>;
  /** The speeds at which an exercise or a song went well, by step or by song. */
  tempos: Record<string, Score[]>;
  /** A long session is the whole one, which also teaches; a short one only repeats. */
  sessions: { at: number; step: string; minutes: number; long: boolean }[];
  /** Songs played to the end without a stop. */
  songs: Record<string, { at: number; times: number }>;
  /** In how many sessions a song was the song of the day, by step and song. */
  turns: Record<string, number>;
  /**
   * The song of last time, named as in `turns`, when the player passed it over. Another one was the last to be played, but the
   * next session does not bring the same song again.
   */
  passed?: string;
  /** Where the player began: from nothing, or somewhere on the road, which the quick checks find out. */
  start?: 'nothing' | 'finding' | 'found';
  /** A step the player picked on the road. It comes before the others until it is finished. */
  chosen?: string;
  /** When a step that was left out last came back with its whole check, or was put off. Only one in two sessions brings one. */
  back?: number;
  /** When the page of a common mistake was last shown in a session, by the step and the place of the mistake in its list. */
  watched: Record<string, number>;
  /**
   * The answers to the quick questions, by what was asked, such as "note 65" or "beats 2" (lessons/things.ts). 1 is right at the
   * first tap, and 0 is not. -1 is a question that came before its card and was not known: that is no wonder, and it never
   * counts against the player. Under names of their own stand how the new lines to read went, on which days a card with
   * questions was shown, and when a page pointed to "Place me again" (lessons/quiz.ts).
   */
  quiz: Record<string, Score[]>;
  firsts: Firsts;
}

const KEY = 'guitair.lessons';
export const KEEP = 60; // of each list of numbers, the newest

export const noProgress = (): Progress => ({ done: {}, gaps: {}, checks: {}, ready: {}, cards: {}, asked: {}, changes: {}, tempos: {}, sessions: [], songs: {}, turns: {}, watched: {}, quiz: {}, firsts: { changes: {}, tempos: {}, songs: {}, steps: {}, many: {} } });

/** Was this step left out? Then the road walks past it, but the player never had it. */
export const isLeftOut = (p: Progress, id: string): boolean => p.done[id]?.how === 'skipped';
/** Was this step really finished: by its check or by its lessons? */
export const isFinished = (p: Progress, id: string): boolean => !!p.done[id] && p.done[id].how !== 'skipped';
/** The day a step was left out, whenever it was looked at since. */
export const leftOutAt = (p: Progress, id: string): number | undefined => (isLeftOut(p, id) ? p.done[id].out ?? p.done[id].at : undefined);

/** A day in words, as the pages say it: 24 December. */
export const dayOf = (at: number): string => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });

/** Has the player done anything in the lessons? */
export const hasPractised = (p: Progress): boolean => !!p.start || p.sessions.length > 0 || Object.keys(p.checks).length > 0 || Object.keys(p.done).length > 0;

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/** Reads an object of entries and leaves out what does not fit. */
function entries<T>(value: unknown, one: (entry: unknown) => T | null): Record<string, T> {
  const out: Record<string, T> = {};
  if (!isObject(value)) return out;
  for (const [key, entry] of Object.entries(value)) {
    const good = one(entry);
    if (good !== null) out[key] = good;
  }
  return out;
}

const number = (value: unknown): number | null => (isNumber(value) ? value : null);

const score = (value: unknown): Score | null => (isObject(value) && isNumber(value.at) && isNumber(value.n) ? { at: value.at, n: value.n } : null);

const scores = (value: unknown): Score[] | null => {
  if (!Array.isArray(value)) return null;
  const good = value.map(score).filter((s) => s !== null);
  return good.length ? good.slice(-KEEP) : null;
};

/** Makes progress out of anything, from this device or from a backup. What is damaged is left out. */
export function toProgress(value: unknown): Progress {
  if (!isObject(value)) return noProgress();
  const firsts = isObject(value.firsts) ? value.firsts : {};
  return {
    done: entries(value.done, (e) => (isObject(e) && isNumber(e.at)
      ? { at: e.at, how: e.how === 'check' || e.how === 'nearly' || e.how === 'skipped' ? e.how : 'lesson', ...(isNumber(e.seen) ? { seen: e.seen } : {}), ...(e.open === true ? { open: true as const } : {}), ...(e.how === 'skipped' && isNumber(e.out) ? { out: e.out } : {}) }
      : null)),
    gaps: entries(value.gaps, (e) => (isObject(e) && Array.isArray(e.items) && e.items.some(isNumber) && isNumber(e.left)
      ? { items: e.items.filter(isNumber), left: e.left, ...(e.again === true ? { again: true } : {}) }
      : null)),
    checks: entries(value.checks, (e) => (isObject(e) && isNumber(e.at) && Array.isArray(e.yes) ? { at: e.at, yes: e.yes.map((y) => y === true) } : null)),
    ready: entries(value.ready, number),
    cards: entries(value.cards, number),
    asked: entries(value.asked, number),
    changes: entries(value.changes, scores),
    tempos: entries(value.tempos, scores),
    sessions: Array.isArray(value.sessions)
      ? value.sessions.flatMap((s) => (isObject(s) && isNumber(s.at) && isNumber(s.minutes) && typeof s.step === 'string' ? [{ at: s.at, step: s.step, minutes: s.minutes, long: s.long === true }] : [])).slice(-3000)
      : [],
    songs: entries(value.songs, (e) => (isObject(e) && isNumber(e.at) && isNumber(e.times) ? { at: e.at, times: e.times } : null)),
    turns: entries(value.turns, number),
    ...(typeof value.passed === 'string' ? { passed: value.passed } : {}),
    ...(value.start === 'nothing' || value.start === 'finding' || value.start === 'found' ? { start: value.start } : {}),
    ...(typeof value.chosen === 'string' ? { chosen: value.chosen } : {}),
    ...(isNumber(value.back) ? { back: value.back } : {}),
    watched: entries(value.watched, number),
    quiz: entries(value.quiz, scores),
    firsts: { changes: entries(firsts.changes, score), tempos: entries(firsts.tempos, score), songs: entries(firsts.songs, number), steps: entries(firsts.steps, number), many: entries(firsts.many, number) },
  };
}

// ---------- what was there first ----------

/** The first number of a list, as long as the list still has all of its numbers. A full one may have lost its first. */
const firstOf = (list: Score[]): Score | undefined => (list.length < KEEP ? list[0] : undefined);

/** The part of the song in the name of a speed: the Chorus in "song cr chords DUDUDUDU Chorus". The chords behind "mine" are no parts. */
export const partOf = (key: string): string | undefined => key.split(' mine ')[0].split(' ').slice(3).find((word) => /^[A-Z][a-z]{2,}$/.test(word));

/** Does a speed under this name belong to the whole song, and not to one part, to some of its bars or only to the low notes? */
export const isWhole = (key: string): boolean => !/ bars | hand l/.test(key) && !partOf(key);

/** So many changes in a minute are where a pair of chords is ready for most songs. */
export const MANY = 30;

const EVENING = 3 * 3_600_000;
/** On how many evenings these moments were. */
const evenings = (days: number[]): number => [...days].sort((a, b) => a - b).filter((at, i, all) => i === 0 || at - all[i - 1] >= EVENING).length;

/**
 * The day a song first went through as a whole. Every time it did left a speed behind, so the oldest speed tells the day.
 * It stays open where a list is full, and where the song went through on evenings that left nothing older behind.
 */
function firstEnd({ songs, tempos }: Progress, id: string): number | undefined {
  const { at, times } = songs[id];
  const all = Object.entries(tempos).filter(([key]) => key.startsWith(`song ${id} `));
  if (!all.length) return times === 1 ? at : undefined;
  const whole = all.flatMap(([key, list]) => (isWhole(key) ? list.map((s) => s.at) : []));
  if (!whole.length || all.some(([, list]) => list.length >= KEEP)) return undefined;
  const first = Math.min(...whole);
  return first < at || evenings(all.flatMap(([, list]) => list.map((s) => s.at))) >= times ? first : undefined;
}

/**
 * The day a step was first finished. A quick check that went well keeps its day for good. Otherwise it is the day the step
 * was finished, as long as the step was not looked at again since, and was not taken up a second time on the Road: then the
 * sessions of other steps lie between its own. Such a day stays open.
 */
function firstFinish({ done, checks, asked, sessions }: Progress, id: string): number | undefined {
  const { how, at, seen } = done[id];
  if (how === 'skipped') return undefined;
  const check = checks[id];
  if (check?.yes.length && check.yes.filter((yes) => !yes).length < check.yes.length / 2) return sessions.some((s) => s.step === id && s.at < check.at) ? undefined : check.at;
  const own = sessions.flatMap((s, i) => (s.step === id ? [i] : []));
  const twice = asked[id] !== undefined && sessions.slice(own[0], own.at(-1)).some((s) => s.step && s.step !== id);
  return seen !== undefined || twice ? undefined : at;
}

/** Keeps what is there for the first time. What is kept already never changes. The one place where first numbers are made. */
export function withFirsts(p: Progress): Progress {
  const add = <T, V>(kept: Record<string, T>, from: Record<string, V>, first: (value: V, name: string) => T | undefined): Record<string, T> => {
    const found = Object.entries(from).flatMap(([name, value]): [string, T][] => {
      const one = kept[name] === undefined ? first(value, name) : undefined;
      return one === undefined ? [] : [[name, one]];
    });
    return found.length ? { ...kept, ...Object.fromEntries(found) } : kept;
  };
  const { changes, tempos, songs, steps, many } = p.firsts;
  const firsts: Firsts = {
    changes: add(changes, p.changes, firstOf),
    tempos: add(tempos, p.tempos, firstOf),
    songs: add(songs, p.songs, (_, id) => firstEnd(p, id)),
    steps: add(steps, p.done, (_, id) => firstFinish(p, id)),
    many: add(many, p.changes, (list, name) => { const at = list.find(({ n }) => n >= MANY)?.at; return at === undefined || list.length < KEEP || changes[name] ? at : 0; }),
  };
  return firsts.changes === changes && firsts.tempos === tempos && firsts.songs === songs && firsts.steps === steps && firsts.many === many ? p : { ...p, firsts };
}

// ---------- on this device ----------

/** The progress of this device. What an older version of the app has stored gets its first numbers here. */
export function loadProgress(instrument: Instrument): Progress {
  try {
    return withFirsts(toProgress(JSON.parse(read(keyFor(KEY, instrument)) || 'null')));
  } catch {
    return noProgress();
  }
}

/** Stores the progress and gives it back as it is stored: every change comes through here, and what is new gets its place among the first numbers. */
export function saveProgress(progress: Progress, instrument: Instrument): Progress {
  const kept = withFirsts(progress);
  write(keyFor(KEY, instrument), JSON.stringify(kept));
  return kept;
}

const joined = (a: Score[] = [], b: Score[] = []): Score[] =>
  [...a, ...b.filter((s) => !a.some((t) => t.at === s.at))].sort((x, y) => x.at - y.at).slice(-KEEP);

/** Two lots of progress as one, for restoring a backup: nothing that is only in one of them gets lost. */
export function mergeProgress(one: Progress, two: Progress): Progress {
  // Each side gets its first numbers before the two are mixed, because afterwards nobody could tell them any more.
  const [a, b] = [withFirsts(one), withFirsts(two)];
  const older = <T,>(x: Record<string, T>, y: Record<string, T>, at: (value: T) => number) => {
    const out = { ...x };
    for (const [key, value] of Object.entries(y)) if (out[key] === undefined || at(value) < at(out[key])) out[key] = value;
    return out;
  };
  const newer = <T extends { at: number }>(x: Record<string, T>, y: Record<string, T>) => {
    const out = { ...x };
    for (const [key, entry] of Object.entries(y)) if (!out[key] || entry.at > out[key].at) out[key] = entry;
    return out;
  };
  const higher = (x: Record<string, number>, y: Record<string, number>) =>
    Object.fromEntries([...new Set([...Object.keys(x), ...Object.keys(y)])].map((key) => [key, Math.max(x[key] ?? 0, y[key] ?? 0)]));
  const lists = (x: Record<string, Score[]>, y: Record<string, Score[]>) =>
    Object.fromEntries([...new Set([...Object.keys(x), ...Object.keys(y)])].map((key) => [key, joined(x[key], y[key])]));
  const done = newer(a.done, b.done);
  // What was earned with the instrument is worth more than a step that was left out, whichever came later.
  for (const id of Object.keys(done)) {
    const earned = [a.done[id], b.done[id]].filter((entry) => entry && entry.how !== 'skipped');
    if (done[id].how === 'skipped' && earned.length) done[id] = earned[0];
  }
  // A gap belongs to the last word about its step: where the step was looked at later, the gap may be closed already.
  const knows = (id: string) => (done[id] && done[id] !== a.done[id] ? b : a);
  const gaps = Object.fromEntries(Object.keys({ ...b.gaps, ...a.gaps }).flatMap((id) => { const gap = knows(id).gaps[id]; return gap ? [[id, gap]] : []; }));
  // The names of the turns stand in the order in which the songs were played, so the side that was used last has the last word.
  // In the middle of a session it is not in the list yet. Then the side with more turns is the later one.
  const lastDay = (side: Progress) => side.sessions.at(-1)?.at ?? 0;
  const allTurns = (side: Progress) => Object.values(side.turns).reduce((sum, n) => sum + n, 0);
  const [first, later] = (lastDay(b) - lastDay(a) || allTurns(b) - allTurns(a)) > 0 ? [a, b] : [b, a];
  const order = [...Object.keys(first.turns).filter((name) => !(name in later.turns)), ...Object.keys(later.turns)];
  const songs = newer(a.songs, b.songs);
  const changes = lists(a.changes, b.changes);
  const tempos = lists(a.tempos, b.tempos);
  // Where one side only knows that there was something before, the later first number of the other side is not the first one.
  const only = <T,>(firsts: Record<string, T>, at: (value: T) => number, known: (name: string) => (number | undefined)[]) =>
    Object.fromEntries(Object.entries(firsts).filter(([name, value]) => known(name).every((day) => day === undefined || day >= at(value))));
  const open = (side: Progress, id: string) => (isFinished(side, id) && side.firsts.steps[id] === undefined ? side.done[id].at : undefined);
  // Such a step has come back before, and with that noted its day stays open for good.
  for (const id of Object.keys(done)) if (done[id].how !== 'skipped' && (open(a, id) ?? open(b, id)) !== undefined) done[id] = { seen: 0, ...done[id] };
  return {
    done,
    gaps,
    checks: newer(a.checks, b.checks),
    ready: { ...b.ready, ...a.ready },
    cards: higher(a.cards, b.cards),
    asked: higher(a.asked, b.asked),
    changes,
    tempos,
    sessions: [...a.sessions, ...b.sessions.filter((s) => !a.sessions.some((t) => t.at === s.at))].sort((x, y) => x.at - y.at),
    songs: Object.fromEntries(Object.entries(songs).map(([id, song]) => [id, { ...song, times: Math.max(a.songs[id]?.times ?? 0, b.songs[id]?.times ?? 0) }])),
    turns: Object.fromEntries(order.map((name) => [name, Math.max(a.turns[name] ?? 0, b.turns[name] ?? 0)])),
    ...(later.passed ? { passed: later.passed } : {}),
    // A place that was found stays found.
    ...(a.start || b.start ? { start: [a.start, b.start].includes('found') ? 'found' as const : a.start ?? b.start } : {}),
    ...(a.chosen ?? b.chosen ? { chosen: a.chosen ?? b.chosen } : {}),
    ...(a.back || b.back ? { back: Math.max(a.back ?? 0, b.back ?? 0) } : {}),
    watched: higher(a.watched, b.watched),
    quiz: lists(a.quiz, b.quiz),
    firsts: {
      changes: only(older(a.firsts.changes, b.firsts.changes, (s) => s.at), (s) => s.at, (name) => [changes[name]?.[0]?.at]),
      tempos: only(older(a.firsts.tempos, b.firsts.tempos, (s) => s.at), (s) => s.at, (name) => [tempos[name]?.[0]?.at]),
      songs: only(older(a.firsts.songs, b.firsts.songs, (at) => at), (at) => at, (id) => [a, b].map((side) => (side.firsts.songs[id] === undefined ? side.songs[id]?.at : undefined))),
      steps: only(older(a.firsts.steps, b.firsts.steps, (at) => at), (at) => at, (id) => [open(a, id), open(b, id)]),
      // A day that one side does not know is a 0, and that is older than every other day.
      many: older(a.firsts.many, b.firsts.many, (at) => at),
    },
  };
}

/**
 * The name of a chord pair, the same in both directions. At the piano two notes of a chord are not the same work as three, and
 * neither are the two hands, so each of them is counted by itself.
 */
export const pairName = (a: string, b: string, { hand, notes }: { hand?: 'l' | 'r'; notes?: number } = {}) => [a, b].sort((x, y) => x.localeCompare(y, 'en')).join('–') + (hand && notes ? ` ${hand}${notes}` : '');

export const addScore = (list: Score[] | undefined, n: number, at: number): Score[] => [...(list ?? []), { at, n }].slice(-KEEP);
/** Keeps the answer to a quick question. */
export const told = (p: Progress, name: string, n: number, at: number): Progress => ({ ...p, quiz: { ...p.quiz, [name]: addScore(p.quiz[name], n, at) } });
/**
 * Keeps a count of a pair of chords. With `instead` it takes the place of the last one, which was tapped by mistake: such a
 * number is not the first one either.
 */
export function addCount(p: Progress, name: string, n: number, at: number, instead = false): Progress {
  const list = p.changes[name] ?? [];
  const wrong = instead ? list.at(-1) : undefined;
  const next = { ...p, changes: { ...p.changes, [name]: addScore(wrong ? list.slice(0, -1) : list, n, at) } };
  if (!wrong) return next;
  const without = <T,>(kept: Record<string, T>, at: (value: T) => number): Record<string, T> => Object.fromEntries(Object.entries(kept).filter(([key, value]) => key !== name || at(value) !== wrong.at));
  return { ...next, firsts: { ...p.firsts, changes: without(p.firsts.changes, (s) => s.at), many: without(p.firsts.many, (at) => at) } };
}
export const lastOf = (list: Score[] | undefined): number | null => (list?.length ? list[list.length - 1].n : null);
export const bestOf = (list: Score[] | undefined): number | null => (list?.length ? Math.max(...list.map((s) => s.n)) : null);

/** The songs that went through as a whole, not only some of their bars or only the low notes. The names of the speeds say which it was. */
export const playedWhole = (progress: Progress): Set<string> =>
  new Set(Object.keys(progress.tempos).flatMap((key) => (key.startsWith('song ') && isWhole(key) ? [key.split(' ')[1]] : [])));

/** The same with the songs of an older app, which kept no speeds: nothing says that they were only a part. At the piano they were. */
export const endedWhole = (progress: Progress, instrument: Instrument): Set<string> => {
  const parts = new Set(Object.keys(progress.tempos).map((key) => key.split(' ')[1]));
  return new Set([...playedWhole(progress), ...Object.keys(progress.firsts.songs), ...(instrument === 'guitar' ? Object.keys(progress.songs).filter((id) => !parts.has(id)) : [])].filter((id) => progress.songs[id]));
};

/** The Monday on which the week of a moment began. */
export function weekStart(at: number): number {
  const day = new Date(at);
  day.setHours(0, 0, 0, 0);
  day.setDate(day.getDate() - ((day.getDay() + 6) % 7));
  return day.getTime();
}

/** How many of the long sessions were about a step. */
export const sessionsOn = (progress: Progress, step: string): number => progress.sessions.filter((s) => s.step === step && s.long).length;

export const sessionsThisWeek = (progress: Progress, now: number): number => progress.sessions.filter((s) => s.at >= weekStart(now)).length;
