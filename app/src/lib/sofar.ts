// The player's own numbers over the weeks, for the page "So far". Only what was counted or tapped: nothing is guessed, a
// number that went down is given as it is, and nothing is said about weeks without a session.
import type { Course } from '../lessons/day';
import { pairText } from '../lessons/last';
import { STAGES, currentStep, drillKey, road } from '../lessons/plan';
import type { Step } from '../lessons/types';
import { MANY, endedWhole, isLeftOut, isWhole, weekStart, type Progress, type Score } from './progress';

const DAY = 86_400_000;
/** From this session on there is something to look back on. */
export const FEW = 3;
/** How many weeks are shown. */
const WEEKS = 12;
/** So far apart are the first and the newest number of the sentence on top. */
const APART = 14 * DAY;
/** A number that is older than this is not called the one of now. */
const STILL_NOW = 42 * DAY;

// ---------- days in words ----------

const isSame = (a: number, b: number, what: 'day' | 'month' | 'year'): boolean => {
  const [x, y] = [new Date(a), new Date(b)];
  return x.getFullYear() === y.getFullYear() && (what === 'year' || (x.getMonth() === y.getMonth() && (what === 'month' || x.getDate() === y.getDate())));
};
const say = (at: number, now: number, how: Intl.DateTimeFormatOptions): string =>
  new Date(at).toLocaleDateString('en-GB', { ...how, ...(new Date(at).getFullYear() === new Date(now).getFullYear() ? {} : { year: 'numeric' }) });
/** "14 September", and with the year when it is another one. In the lists the year needs the room of the month: "10 Dec 2026". */
export const dayWords = (at: number, now: number, short = false): string => say(at, now, { day: 'numeric', month: short && !isSame(at, now, 'year') ? 'short' : 'long' });
const monthWords = (at: number, now: number, short = false): string => say(at, now, { month: short && !isSame(at, now, 'year') ? 'short' : 'long' });

/** Then and now: "in September" and "now". Two numbers of one month have their days, and a newest number that is old has its month. */
export function thenAndNow(first: Score, last: Score, now: number, short = false): [string, string] {
  const close = isSame(first.at, last.at, 'month');
  const isNow = now - last.at <= STILL_NOW;
  const word = (at: number, from: number) => (close ? `on ${dayWords(at, from, short)}` : `in ${monthWords(at, from, short)}`);
  // Two days of the same year say it once, at the end.
  return [isSame(first.at, last.at, 'day') ? 'at first' : word(first.at, isNow ? now : last.at), isNow ? 'now' : word(last.at, now)];
}

// ---------- the weeks ----------

export interface Weeks {
  /** The last weeks, the oldest first, and never one from before the first session. `month` stands under the first week of a month. */
  columns: { at: number; sessions: number; month?: string }[];
  /** In how many of all weeks the player reached the number. */
  full: number;
  /** In how many there was a session at all. */
  any: number;
}

/** Weeks begin on Monday, in the time of the iPad, so a week can be an hour longer or shorter than another one. */
export function weeksOf(progress: Progress, goal: number, now: number): Weeks {
  const here = weekStart(now);
  const counted = new Map<number, number>();
  // A session from a clock that was wrong and ran ahead belongs to this week, as on the start page.
  for (const { at } of progress.sessions) { const week = Math.min(here, weekStart(at)); counted.set(week, (counted.get(week) ?? 0) + 1); }
  const first = Math.min(here, ...counted.keys());
  const columns: Weeks['columns'] = [];
  for (const day = new Date(here); columns.length < WEEKS && day.getTime() >= first; day.setDate(day.getDate() - 7)) columns.unshift({ at: day.getTime(), sessions: counted.get(day.getTime()) ?? 0 });
  // A name needs the room of three weeks. The last two weeks have words of their own, "this week".
  let last = -3;
  columns.forEach((week, i) => {
    const next = columns.findIndex((other, k) => k > i && !isSame(other.at, week.at, 'month'));
    if ((i > 0 && isSame(columns[i - 1].at, week.at, 'month')) || i - last < 3 || i > columns.length - 6 || (i === 0 && next > 0 && next < 3)) return;
    week.month = new Date(week.at).toLocaleDateString('en-GB', { month: 'long' });
    last = i;
  });
  return { columns, full: [...counted.values()].filter((n) => n >= goal).length, any: counted.size };
}

// ---------- numbers that were counted ----------

export interface Row {
  key: string;
  name: string;
  /** What was counted, where the title does not say it. */
  how?: string;
  first: Score;
  last: Score;
  /** All counts for the line, or none when there is only one. */
  line: number[];
  /** Of how many, where a result has a limit: 7 of 10 keys. */
  of?: number;
  /** The lowest and the highest number of all rows of this kind, so that one line can be compared with the next. */
  from: number;
  to: number;
}

const byAt = (a: Score, b: Score) => a.at - b.at;

/** A list with the very first number, which the list itself may have dropped. */
function whole(first: Score | undefined, list: Score[] | undefined): Score[] {
  const sorted = [...(list ?? [])].sort(byAt);
  return first && (!sorted.length || first.at < sorted[0].at) ? [first, ...sorted] : sorted;
}

type Raw = Omit<Row, 'from' | 'to'>;
const rowOf = (key: string, list: Score[], name: string, how?: string): Raw => ({ key, name, how, first: list[0], last: list[list.length - 1], line: list.length > 1 ? list.map(({ n }) => n) : [] });
/** One scale for all rows of a kind. */
const scaled = (rows: Raw[], ends?: [number, number]): Row[] => {
  const all = rows.flatMap(({ line }) => line);
  const [from, to] = ends ?? [Math.min(...all), Math.max(...all)];
  return rows.map((row) => ({ ...row, from, to }));
};
const newestFirst = <T extends { last?: Score; at?: number }>(rows: T[]): T[] => rows.sort((a, b) => (b.last?.at ?? b.at ?? 0) - (a.last?.at ?? a.at ?? 0));

const pairsOf = ({ changes, firsts }: Progress): Raw[] => Object.keys({ ...firsts.changes, ...changes }).flatMap((key) => {
  const list = whole(firsts.changes[key], changes[key]);
  const [name, ...how] = pairText(key).split(', ');
  return list.length ? [rowOf(key, list, name, how.length ? `changes, ${how.join(', ')}` : undefined)] : [];
});

/** The pairs of chords, the newest first. At the piano also the exercises that end with a number. */
export function countsOf({ instrument, steps }: Pick<Course, 'instrument' | 'steps'>, progress: Progress): Row[] {
  const pairs = scaled(pairsOf(progress));
  if (instrument === 'guitar') return newestFirst(pairs);
  const speeds: Raw[] = [];
  const others: Row[] = [];
  for (const step of steps) step.drills.forEach((drill, form) => {
    const key = drillKey(step, form);
    const list = whole(progress.firsts.tempos[key], progress.tempos[key]);
    if (!list.length) return;
    if (drill.kind === 'loop') speeds.push(rowOf(key, list, drill.name, 'beats a minute'));
    const [of, what] = drill.kind === 'copy' ? [drill.bits.length, 'bits by ear'] : drill.kind === 'find' ? [10, 'keys found'] : drill.kind === 'echo' ? [drill.rhythms.length, 'rhythms'] : [0, ''];
    if (of) others.push(...scaled([{ ...rowOf(key, list, drill.name, what), of }], [0, of]));
  });
  return newestFirst([...pairs, ...scaled(speeds), ...others]);
}

// ---------- songs ----------

export interface SongRow {
  id: string;
  /** Undefined when the player has deleted the song. It was played all the same. */
  title?: string;
  at: number;
  /** The first and the newest speed, both with the strum or on the level that was played last: only those can be compared. */
  first?: Score;
  last?: Score;
}

/** The speeds of a song as a whole, by the way it was played. */
const speedsOf = ({ tempos, firsts }: Progress, id: string): Score[][] =>
  [...new Set([...Object.keys(firsts.tempos), ...Object.keys(tempos)])].filter((key) => key.startsWith(`song ${id} `) && isWhole(key)).map((key) => whole(firsts.tempos[key], tempos[key])).filter((list) => list.length);

/** The songs that went through as a whole, the newest first. One part of a song, some of its bars, or its low notes alone, are not the song. */
export function songsOf({ instrument, songs: all }: Pick<Course, 'instrument' | 'songs'>, progress: Progress): SongRow[] {
  return newestFirst([...endedWhole(progress, instrument)].map((id): SongRow => {
    const [list = []] = speedsOf(progress, id).sort((a, b) => b[b.length - 1].at - a[a.length - 1].at);
    return { id, title: all.find((song) => song.id === id)?.title, at: list.at(-1)?.at ?? progress.songs[id].at, first: list[0], last: list.at(-1) };
  }));
}

// ---------- the sentence on top ----------

/** The largest gain between a first and a newest number that lie two weeks apart. */
const largest = <T extends { first: Score; last: Score }>(all: T[]): T | undefined =>
  all.filter(({ first, last }) => last.at - first.at >= APART && last.n > first.n).sort((a, b) => b.last.n - b.first.n - (a.last.n - a.first.n) || b.last.at - a.last.at)[0];

/** The strongest then-and-now, and under it the sessions since the first day, unless the sentence says them already. */
export function headline(course: Pick<Course, 'instrument' | 'songs'>, progress: Progress, now: number): { large: string; small?: string } {
  const { sessions } = progress;
  const since = sessions.length ? `${sessions.length} ${sessions.length === 1 ? 'session' : 'sessions'} since ${dayWords(Math.min(...sessions.map(({ at }) => at)), now)}.` : undefined;
  if (!since) return { large: 'Your numbers appear here after a few sessions.' };
  if (sessions.length < FEW) return { large: since };
  const pair = largest(pairsOf(progress));
  if (pair) {
    const [then, today] = thenAndNow(pair.first, pair.last, now);
    return { large: `${pairText(pair.key)}: ${pair.first.n}\u00a0${pair.first.n === 1 ? 'change' : 'changes'} in a minute ${then}, ${pair.last.n} ${today}.`, small: since };
  }
  // The same two numbers as in the list of the songs below it.
  const song = largest(songsOf(course, progress).flatMap(({ title, first, last }) => (title && first && last ? [{ title, first, last }] : [])));
  if (song) {
    const [then, today] = thenAndNow(song.first, song.last, now);
    return { large: `${song.title}: ${song.first.n}\u00a0beats a minute ${then}, ${song.last.n} ${today}.`, small: since };
  }
  return { large: since };
}

// ---------- the Road ----------

/** "10 of 19 steps: 5 known from the quick check, 3 worked through, 2 left out". */
export function roadWords(steps: Step[], progress: Progress, now: number): string {
  const onRoad = road(steps, now, progress);
  const behind = onRoad.filter(({ id }) => progress.done[id]);
  if (!behind.length) {
    const here = currentStep(steps, progress, now) ?? onRoad[0];
    return `You are on step ${onRoad.indexOf(here) + 1} of ${onRoad.length}, “${here.title}”.`;
  }
  const out = behind.filter(({ id }) => isLeftOut(progress, id)).length;
  const taught = behind.filter(({ id }) => progress.done[id].how === 'lesson').length;
  const parts = [[behind.length - out - taught, 'known from the quick check'], [taught, 'worked through'], [out, 'left out']].filter(([n]) => n).map(([n, what]) => `${n} ${what}`);
  const all = `${behind.length} of ${onRoad.length} steps`;
  return parts.length > 1 ? `${all}: ${parts.join(', ')}` : `${all} ${parts[0].replace(/^\d+ /, '')}`;
}

export interface First {
  what: string;
  /** Which song, which pair, or how many steps. */
  which: string;
  at: number;
}

const byDay = (a: { at: number }, b: { at: number }) => a.at - b.at;

/** The first day with so many changes in a minute. It stays open when nobody knows the day of a pair, because that may have been before. */
function firstMany({ firsts }: Progress): First | undefined {
  const [first] = Object.entries(firsts.many).map(([name, at]) => ({ name, at })).sort(byDay);
  return first?.at ? { what: `${MANY} changes in a minute`, which: pairText(first.name), at: first.at } : undefined;
}

/** What happened for the first time, the newest first. A day that nobody knows is not guessed: then the line is not there. */
export function firstsOf(course: Pick<Course, 'instrument' | 'steps' | 'songs'>, progress: Progress): First[] {
  const played = songsOf(course, progress).map(({ id, title }) => ({ title, at: progress.firsts.songs[id] }));
  // With one day missing nobody can tell which song was the fifth.
  const days = played.every(({ at }) => at !== undefined) ? played.sort(byDay) : [];
  const songs = [[1, 'First song to the end'], [5, 'Fifth song to the end'], [10, 'Tenth song to the end']].flatMap(([n, what]) => {
    const song = days[Number(n) - 1];
    return song ? [{ what: String(what), which: song.title ?? 'a song you have deleted', at: song.at }] : [];
  });
  const stages = STAGES.flatMap(({ id, name }): First[] => {
    // The winter step comes and goes with the season. A stage that was finished stays finished, also while one of its steps is
    // worked on again.
    const own = course.steps.filter((step) => step.stage === id && !step.winter);
    const at = own.map((step) => progress.firsts.steps[step.id]);
    return own.length && own.every((step) => !isLeftOut(progress, step.id)) && at.every((day) => day !== undefined) ? [{ what: `“${name}” finished`, which: `${own.length} steps`, at: Math.max(...at) }] : [];
  });
  const many = firstMany(progress);
  return [...songs, ...stages, ...(many ? [many] : [])].sort((a, b) => b.at - a.at);
}
