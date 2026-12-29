// A song the way one step of the road plays it: with an easier chord here and there, a strum that grows and a few speeds
// to climb. The song in the library is never changed.
import { barChords, isChartOnly, loopFor } from '../lib/engine';
import { bestOf, lastOf, pairName, type Progress } from '../lib/progress';
import { freeBeats, rungsTo, secondChordAt } from '../lib/strum';
import type { Song } from '../types';
import type { Step, StepSong } from './types';

const namesIn = (bar: string) => bar.replace('*', '').split(' ').filter(Boolean);

/** The ways in which a step can change a song. */
type Changed = Pick<StepSong, 'part' | 'bars' | 'swap' | 'changed' | 'shapes' | 'first' | 'wide'>;

/** The bars of a part, from 0; `end` is the first bar after it. Without a name it is the whole song. */
function barsOf(song: Song, part?: string): { from: number; end: number } {
  const parts = song.parts ?? [];
  const at = parts.findIndex(({ name }) => name === part);
  return at < 0 ? { from: 0, end: song.chords.length } : { from: parts[at].bar - 1, end: (parts[at + 1]?.bar ?? song.chords.length + 1) - 1 };
}

/** The song the way a step plays it: one part of it, with easier chords, or with more time for each of them. */
export function simplified(song: Song, { part, bars, swap = {}, changed, shapes, first = false, wide = false }: Changed): Song {
  if (!part && !bars && !first && !wide && !changed && !shapes && !Object.keys(swap).length) return song;
  const all = barsOf(song, part);
  const [from, end] = bars ? [all.from + bars[0] - 1, all.from + bars[1]] : [all.from, all.end];
  const chords = song.chords.slice(from, end).flatMap((bar, i) => {
    const written = namesIn(changed?.[from + i + 1] ?? bar);
    const names = swap[written.join(' ')]?.split(' ') ?? written.map((name) => swap[name] ?? name);
    const kept = first ? names.slice(0, 1) : names.filter((name, i) => i === 0 || name !== names[i - 1]);
    const star = bar.trim().endsWith('*') ? '*' : '';
    return wide ? [kept[0] + star, (kept[1] ?? kept[0]) + star] : [kept.join(' ') + star];
  });
  const parts = song.parts?.filter(({ bar }) => bar > from && bar <= end).map(({ bar, name }) => ({ name, bar: (bar - 1 - from) * (wide ? 2 : 1) + 1 }));
  return { ...song, chords, parts, tab: song.tab.slice(from, end), pick: from ? [] : song.pick, ...(shapes && { shapes }) };
}

/** A chord over another bass note, such as D/F#, is played as D. D6/9 is a name of its own. */
const plain = (name: string) => name.replace(/\/[A-G][#b]?$/, '');

/** The chords the player needs for an entry. A tune needs none. */
export function chordsNeeded(song: Song, entry: StepSong): string[] {
  if (entry.view === 'tune') return [];
  if (entry.mine) return entry.mine;
  return [...new Set(simplified(song, entry).chords.flatMap(namesIn).map(plain))];
}

/** The pairs of chords that follow each other, as pair names. The song goes round, so the last one leads to the first. */
export function pairsOf(song: Song): string[] {
  // A chord in another shape was counted under the name of that shape.
  const names = barChords(song).flatMap(namesIn).map(plain).map((name) => song.shapes?.[name] ?? name);
  return [...new Set(names.flatMap((name, i) => {
    const before = names[(i || names.length) - 1];
    return before !== name ? [pairName(before, name)] : [];
  }))];
}

/** Do many bars have two chords? A few of them do not slow the whole song down: there a late chord is fine. */
const twoInABar = (song: Song) => {
  const bars = barChords(song);
  return bars.filter((bar) => namesIn(bar).length > 1).length >= bars.length / 4;
};

/** Do most chords last two bars or more? Then a song is no harder than the exercise. */
function longChords(song: Song): boolean {
  const lasts: number[] = [];
  const names = barChords(song);
  names.forEach((bar, i) => { if (i && bar === names[i - 1]) lasts[lasts.length - 1]++; else lasts.push(1); });
  return lasts.filter((bars) => bars > 1).length > lasts.length / 2;
}

/** Do two moments belong to the same session? */
export const sameEvening = (a: number, b: number) => Math.abs(a - b) < 3 * 3_600_000;

/**
 * Under this name the speed is kept at which an entry went through without a stop. A few bars, or only one of the chords,
 * is less than the whole song and has a name of its own.
 */
export function songKey(entry: Pick<StepSong, 'id' | 'view' | 'level' | 'part' | 'bars' | 'mine' | 'wide' | 'electric' | 'hand'>, marks?: string): string {
  // At the piano the chords have levels too, and no strum.
  const how = entry.view === 'tune' ? `tune ${entry.level ?? 2}` : entry.level ? `chords level ${entry.level}` : `chords ${marks ?? ''}`.trim();
  const less = `${entry.bars ? ` bars ${entry.bars.join('-')}` : ''}${entry.mine ? ` mine ${entry.mine.join(' ') || 'none'}` : ''}${entry.hand ? ` hand ${entry.hand}` : ''}`;
  return `song ${entry.id} ${how}${entry.part ? ` ${entry.part}` : ''}${less}${entry.wide ? ' wide' : ''}${entry.electric ? ' electric' : ''}`;
}

/** The name for the speed with the fullest strum of the entry: when that speed reaches the last one of the list, the song is done. */
export const goalKey = (song: Pick<Song, 'beats'>, entry: StepSong): string =>
  songKey(entry, entry.view === 'tune' ? undefined : rungsTo(song.beats, entry.strum).at(-1));

/** The slowest number of changes a minute the player has counted for the pairs of a song, or null. The last minute of an evening is a tired one, so the best one counts. */
function slowestCount(song: Song, progress: Progress): number | null {
  const counts = pairsOf(song).flatMap((pair) => { const list = progress.changes[pair]; return bestOf(list?.filter(({ at }) => sameEvening(at, list[list.length - 1].at))) ?? []; });
  return counts.length ? Math.min(...counts) : null;
}

/**
 * How fast the changes of a song can go with a strum. 20 changes in a minute leave 3 seconds for each one. With one strum
 * in a bar the whole bar is free, with four only the last two beats, so the same hand allows 60 beats a minute or 30.
 * A quarter is taken off where the chords come quickly, because then a song is harder than an exercise.
 */
function limitOf(song: Song, marks: string, progress: Progress): number | null {
  const count = slowestCount(song, progress);
  if (count === null) return null;
  const half = secondChordAt(song.beats);
  const free = twoInABar(song) ? Math.min(half, song.beats - half) : freeBeats(marks, song.beats);
  return count * free * (longChords(song) ? 1 : 0.75);
}

/** Slower than three quarters of the first speed a song no longer sounds like one, and one strum less is better. */
const slowest = (entry: StepSong) => Math.max(44, entry.tempos[0] * 0.75);

/** Which of the strums to begin with today, as a place in `rungsTo`. */
export function rungToday(song: Song, entry: StepSong, newChords: boolean, progress: Progress): number {
  const climb = rungsTo(song.beats, entry.strum);
  // The app plays the changes, or they are easy: the strum need not wait for the left hand.
  if (entry.mine || entry.full) return climb.length - 1;
  const reached = climb.map((marks) => lastOf(progress.tempos[songKey(entry, marks)]));
  const top = reached.reduce<number>((found, tempo, i) => (tempo === null ? found : i), -1);
  if (top >= 0) return (reached[top] ?? 0) >= entry.tempos[0] ? Math.min(top + 1, climb.length - 1) : top;
  const easy = simplified(song, entry);
  if (slowestCount(easy, progress) === null) return newChords ? 0 : climb.length - 1;
  return climb.reduce((found, marks, i) => ((limitOf(easy, marks, progress) ?? 0) >= slowest(entry) ? i : found), 0);
}

/** The next speed above the one that went through already, or the first. A long way up gets a step in between. */
export function nextTempo(entry: Pick<StepSong, 'tempos'>, reached: number | null): number {
  if (reached === null) return entry.tempos[0];
  const next = entry.tempos.find((tempo) => tempo > reached) ?? entry.tempos[entry.tempos.length - 1];
  return next > reached * 1.3 ? Math.round((reached * 1.2) / 4) * 4 : next;
}

/** The speed to begin with today. What was played once counts more than the number of changes. */
export function tempoToday(song: Song, entry: StepSong, marks: string | undefined, progress: Progress): number {
  const reached = lastOf(progress.tempos[songKey(entry, entry.view === 'tune' ? undefined : marks)]);
  const wanted = nextTempo(entry, reached);
  if (reached !== null || entry.view === 'tune' || entry.mine || entry.full || !marks) return wanted;
  const limit = limitOf(simplified(song, entry), marks, progress);
  if (limit === null) return wanted;
  // A fuller strum comes when the song is known, so it need not begin slower than two thirds of the first speed.
  const least = marks === rungsTo(song.beats, entry.strum)[0] ? 0 : Math.round(entry.tempos[0] / 6) * 4;
  return Math.max(song.beats === 6 ? 80 : 40, least, Math.min(wanted, Math.round(limit / 4) * 4));
}

/** How many bars the hard place of a song has when nobody has named one. */
const PLACE = 4;

/** The bars to work on before the whole song, from 0: the ones the step names, the ones marked as hard, or the ones where most happens. Where the app plays some of the chords, they are the first ones of the player and the way into them. */
export function hardBars(song: Song, entry: StepSong): { a: number; b: number } {
  if (entry.loop) return { a: entry.loop[0] - 1, b: entry.loop[1] - 1 };
  const played = simplified(song, entry);
  if (entry.mine?.length) {
    const own = played.chords.map((bar) => namesIn(bar).some((name) => entry.mine!.includes(plain(name))));
    const first = Math.max(0, own.indexOf(true));
    const next = own.indexOf(false, first);
    return { a: Math.max(0, first - 1), b: Math.max((next < 0 ? own.length : next) - 1, Math.min(PLACE, own.length) - 1) };
  }
  const hard = played.chords.map((bar) => bar.trim().endsWith('*'));
  if (hard.includes(true)) return loopFor(hard, 0);
  const bars = barChords(played).map(namesIn);
  // In a chart these are the changes, in a tune the notes.
  const work = bars.map((names, i) => (entry.view === 'tune' ? played.tab[i]?.length ?? 0 : names.length - 1 + (i > 0 && bars[i - 1].at(-1) !== names[0] ? 1 : 0)));
  const long = Math.min(PLACE, bars.length);
  const inPlace = (a: number) => work.slice(a, a + long).reduce((sum, n) => sum + n, 0);
  const a = Array.from({ length: bars.length - long + 1 }, (_, i) => i).reduce((best, i) => (inPlace(i) > inPlace(best) ? i : best), 0);
  return { a, b: a + long - 1 };
}

/** Can this song be played the way the entry wants it? */
export const fits = (song: Song, entry: StepSong) => entry.view === 'chords' || !isChartOnly(song);

/** The time of the carols: from November to early January. */
export const isWinter = (now: number): boolean => {
  const day = new Date(now);
  return day.getMonth() >= 10 || (day.getMonth() === 0 && day.getDate() <= 6);
};

/**
 * The steps in winter, or in the rest of the year. A carol and the song that has its place in the other months teach the same.
 * The one that waits for its season stays with the step, because a song that was learned is still played the way the step had it.
 */
export function inItsTime(steps: Step[], winter: boolean): Step[] {
  const one = ({ carol, ...song }: StepSong, cold: boolean): StepSong => (cold && carol) || song;
  return steps.map((step) => {
    const pairs = step.songs.filter(({ carol }) => carol);
    return pairs.length ? { ...step, songs: step.songs.map((entry) => one(entry, winter)), resting: pairs.map((entry) => one(entry, !winter)) } : step;
  });
}
/** Every song of a step, also the ones that wait for their season. The ones of today stand last. */
export const inAnyTime = ({ songs, resting = [] }: Pick<Step, 'songs' | 'resting'>): StepSong[] => [...resting, ...songs];
/** The song at a place of a step. Behind the songs of this season stand the ones that wait, so that a session keeps a song that it was begun with. */
export const songAt = ({ songs, resting = [] }: Pick<Step, 'songs' | 'resting'>, nth: number): StepSong | undefined => songs[nth] ?? resting[nth - songs.length];

/** The first evening of someone who plays already: two songs with common chords and a whole tune, none of them the way a beginner plays it. */
const FIRST: StepSong[] = [
  { id: 'tb', view: 'chords', strum: 'D-D-D-D-', full: true, tempos: [74], how: 'A, D and E, one strum down on every beat.' },
  { id: 'sh', view: 'chords', wide: true, strum: 'D-D-D-D-', full: true, tempos: [72, 84, 98], how: 'D, C and G, one strum down on every beat.' },
  { id: 'jb', view: 'tune', level: 2, tempos: [72, 84, 96], how: 'The whole tune, every note.' },
  { id: 'oj', view: 'tune', level: 2, tempos: [72, 80], how: 'The whole tune, every note.' },
];
export const firstSongs = (now: number): StepSong[] => FIRST.filter(({ id }) => id !== (isWinter(now) ? 'oj' : 'jb'));
/** The form of the first evening, when the song went through in it. */
export const playedFirst = (song: Song, progress: Progress): StepSong | undefined => FIRST.find((entry) => entry.id === song.id && progress.tempos[goalKey(song, entry)]?.length);

/** The songs of a step with the carols in front, or behind the others. One that has to wait, or has no changes in it, stays where it is. */
export function inSeason<T extends { id: string; last?: boolean; mine?: string[] }>(list: T[], songs: Pick<Song, 'id' | 'shelf'>[], now: number, first = isWinter(now)): T[] {
  const carol = (entry: T) => !entry.last && !entry.mine && songs.find((song) => song.id === entry.id)?.shelf === 'xmas';
  const [carols, others] = [list.filter(carol), list.filter((entry) => !carol(entry))];
  return first ? [...carols, ...others] : [...others, ...carols];
}
