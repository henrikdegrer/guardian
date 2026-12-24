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

export interface Progress {
  /**
   * The steps that are behind the player: finished, or left out. `at` is when the step was last looked at and `seen` how
   * often it came back since then. A step that was left out has no `seen` until its whole check has come back once.
   * Until then `at` is the day it was left out. When it stays left out and is looked at again, `at` moves on, and `out`
   * keeps that day.
   */
  done: Record<string, { at: number; how: How; seen?: number; out?: number }>;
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
  /** Where the player began: from nothing, or somewhere on the road, which the quick checks find out. */
  start?: 'nothing' | 'finding' | 'found';
  /** A step the player picked on the road. It comes before the others until it is finished. */
  chosen?: string;
  /** When a step that was left out last came back with its whole check, or was put off. Only one in two sessions brings one. */
  back?: number;
}

const KEY = 'guitair.lessons';
const KEEP = 60; // of each list of numbers, the newest

export const noProgress = (): Progress => ({ done: {}, gaps: {}, checks: {}, ready: {}, cards: {}, asked: {}, changes: {}, tempos: {}, sessions: [], songs: {}, turns: {} });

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

const scores = (value: unknown): Score[] | null => {
  if (!Array.isArray(value)) return null;
  const good = value.filter((s): s is Score => isObject(s) && isNumber(s.at) && isNumber(s.n)).map(({ at, n }) => ({ at, n }));
  return good.length ? good.slice(-KEEP) : null;
};

/** Makes progress out of anything, from this device or from a backup. What is damaged is left out. */
export function toProgress(value: unknown): Progress {
  if (!isObject(value)) return noProgress();
  return {
    done: entries(value.done, (e) => (isObject(e) && isNumber(e.at)
      ? { at: e.at, how: e.how === 'check' || e.how === 'nearly' || e.how === 'skipped' ? e.how : 'lesson', ...(isNumber(e.seen) ? { seen: e.seen } : {}), ...(e.how === 'skipped' && isNumber(e.out) ? { out: e.out } : {}) }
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
      ? value.sessions.flatMap((s) => (isObject(s) && isNumber(s.at) && isNumber(s.minutes) && typeof s.step === 'string' ? [{ at: s.at, step: s.step, minutes: s.minutes, long: s.long === true }] : [])).slice(-500)
      : [],
    songs: entries(value.songs, (e) => (isObject(e) && isNumber(e.at) && isNumber(e.times) ? { at: e.at, times: e.times } : null)),
    turns: entries(value.turns, number),
    ...(value.start === 'nothing' || value.start === 'finding' || value.start === 'found' ? { start: value.start } : {}),
    ...(typeof value.chosen === 'string' ? { chosen: value.chosen } : {}),
    ...(isNumber(value.back) ? { back: value.back } : {}),
  };
}

export function loadProgress(instrument: Instrument): Progress {
  try {
    return toProgress(JSON.parse(read(keyFor(KEY, instrument)) || 'null'));
  } catch {
    return noProgress();
  }
}

export const saveProgress = (progress: Progress, instrument: Instrument) => write(keyFor(KEY, instrument), JSON.stringify(progress));

const joined = (a: Score[] = [], b: Score[] = []): Score[] =>
  [...a, ...b.filter((s) => !a.some((t) => t.at === s.at))].sort((x, y) => x.at - y.at).slice(-KEEP);

/** Two lots of progress as one, for restoring a backup: nothing that is only in one of them gets lost. */
export function mergeProgress(a: Progress, b: Progress): Progress {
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
  const songs = newer(a.songs, b.songs);
  return {
    done,
    gaps,
    checks: newer(a.checks, b.checks),
    ready: { ...b.ready, ...a.ready },
    cards: higher(a.cards, b.cards),
    asked: higher(a.asked, b.asked),
    changes: lists(a.changes, b.changes),
    tempos: lists(a.tempos, b.tempos),
    sessions: [...a.sessions, ...b.sessions.filter((s) => !a.sessions.some((t) => t.at === s.at))].sort((x, y) => x.at - y.at),
    songs: Object.fromEntries(Object.entries(songs).map(([id, song]) => [id, { ...song, times: Math.max(a.songs[id]?.times ?? 0, b.songs[id]?.times ?? 0) }])),
    turns: higher(a.turns, b.turns),
    // A place that was found stays found.
    ...(a.start || b.start ? { start: [a.start, b.start].includes('found') ? 'found' as const : a.start ?? b.start } : {}),
    ...(a.chosen ?? b.chosen ? { chosen: a.chosen ?? b.chosen } : {}),
    ...(a.back || b.back ? { back: Math.max(a.back ?? 0, b.back ?? 0) } : {}),
  };
}

/**
 * The name of a chord pair, the same in both directions. At the piano two notes of a chord are not the same work as three, and
 * neither are the two hands, so each of them is counted by itself.
 */
export const pairName = (a: string, b: string, { hand, notes }: { hand?: 'l' | 'r'; notes?: number } = {}) => [a, b].sort((x, y) => x.localeCompare(y, 'en')).join('–') + (hand && notes ? ` ${hand}${notes}` : '');

export const addScore = (list: Score[] | undefined, n: number, at: number): Score[] => [...(list ?? []), { at, n }].slice(-KEEP);
export const lastOf = (list: Score[] | undefined): number | null => (list?.length ? list[list.length - 1].n : null);
export const bestOf = (list: Score[] | undefined): number | null => (list?.length ? Math.max(...list.map((s) => s.n)) : null);

/** The songs that went through as a whole, not only some of their bars or only the low notes. The names of the speeds say which it was. */
export const playedWhole = (progress: Progress): Set<string> =>
  new Set(Object.keys(progress.tempos).flatMap((key) => (key.startsWith('song ') && !/ bars | hand l/.test(key) ? [key.split(' ')[1]] : [])));

/** The Monday on which the week of a moment began. */
function weekStart(at: number): number {
  const day = new Date(at);
  day.setHours(0, 0, 0, 0);
  day.setDate(day.getDate() - ((day.getDay() + 6) % 7));
  return day.getTime();
}

/** How many of the long sessions were about a step. */
export const sessionsOn = (progress: Progress, step: string): number => progress.sessions.filter((s) => s.step === step && s.long).length;

export const sessionsThisWeek = (progress: Progress, now: number): number => progress.sessions.filter((s) => s.at >= weekStart(now)).length;
