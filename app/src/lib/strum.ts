// What the right hand does in one bar.
import type { Shape, Song } from '../types';
import { OPEN, barChords, findShape, shapeFrets, type PlayEvent } from './engine';

/** One bar of strumming. */
export interface Pattern {
  beats: number;
  /**
   * One mark for every eighth note (in 6/8, 9/8 and 12/8, one for every beat):
   *   D  a down-strum       d  a soft one
   *   U  an up-strum        u  a soft one
   *   B  the bass string    X  a muted strum
   *   -  the hand moves on without touching the strings
   */
  marks: string;
  /** A shuffle: every second mark comes late, long-short, long-short. */
  swing?: boolean;
}

/** How the drafts strum a song: 1 once for every chord, 2 on every beat, 3 with its own pattern. */
export type StrumLevel = 1 | 2 | 3;

/** The songs name their pattern the way players say it. These are the names the app can play. */
const NAMED: Record<string, Pattern> = {
  '2 D-DU': { beats: 2, marks: 'D-DU' },
  '3 D--': { beats: 3, marks: 'D-----' },
  '3 D-DU-DU': { beats: 3, marks: 'D-DUDU' },
  '4 D-D-D-D': { beats: 4, marks: 'D-D-D-D-' },
  '4 D-DU-UDU': { beats: 4, marks: 'D-DU-UDU' },
  '4 D-U-D-U': { beats: 4, marks: 'DUDUDUDU' },
  '4 D-U shuffle': { beats: 4, marks: 'DUDUDUDU', swing: true },
  '4 bass-strum': { beats: 4, marks: 'B-D-B-D-' },
  '4 habanera': { beats: 4, marks: 'B--UD-D-' },
  '4 all downstrokes, like a march': { beats: 4, marks: 'D-D-D-D-' },
  '4 reggae offbeat': { beats: 4, marks: '-D-D-D-D' },
  '4 with a muted chuck': { beats: 4, marks: 'D-XU-UXU' },
  '6 down on 1 and 4, light strokes between': { beats: 6, marks: 'DddDdd' },
};

/** The song's own pattern, or null when the app only knows its description. */
export const ownPattern = (song: Song): Pattern | null => NAMED[`${song.beats} ${song.strum}`] ?? null;

/** 6/8, 9/8 and 12/8, where the beat is the eighth note and three of them make a group. */
const inThrees = (beats: number) => beats > 3 && beats % 3 === 0;

/** Down-strums on the given beats of a bar, and nothing in between. */
export function downOn(beats: number, strokes: number[]): Pattern {
  const perBeat = inThrees(beats) ? 1 : 2;
  return { beats, marks: Array.from({ length: beats * perBeat }, (_, i) => (strokes.some((beat) => beat * perBeat === i) ? 'D' : '-')).join('') };
}

/** Where the second of two chords in a bar begins, in beats. In threes it begins with a group of three. */
export const secondChordAt = (beats: number) => (inThrees(beats) ? Math.ceil(beats / 6) * 3 : Math.ceil(beats / 2));

/** One bar of a song at one of the three levels. `chords` is how many chords the bar has. */
export function patternFor(song: Song, level: StrumLevel, chords = 1): Pattern {
  const { beats } = song;
  if (level === 1) return downOn(beats, chords > 1 ? [0, secondChordAt(beats)] : [0]);
  // In 6/8 the hand comes down twice in a bar, on 1 and 4.
  const everyBeat = downOn(beats, beats === 6 ? [0, 3] : Array.from({ length: beats }, (_, i) => i));
  return (level === 3 && ownPattern(song)) || everyBeat;
}

/** The strums a player climbs, from one in a bar to the full one, by the beats of a bar. */
const RUNGS: Record<number, string[]> = {
  2: ['D---', 'D-D-', 'D-DU'],
  3: ['D-----', 'D-D---', 'D-D-D-', 'D-DUDU'],
  4: ['D-------', 'D-D-D---', 'D-D-D-D-', 'DUDUDUDU', 'D-DU-UDU'],
  6: ['D-----', 'D--D--', 'DddDdd'],
};
/** A time without strums of its own has two: one in a bar, and one on every beat or on the first of every three. */
const rungsOf = (beats: number): string[] => RUNGS[beats]
  ?? [[0], Array.from({ length: beats }, (_, i) => i).filter((i) => !inThrees(beats) || i % 3 === 0)].map((on) => downOn(beats, on).marks);
const strokes = (marks: string) => marks.replaceAll('-', '').length;

/** All the strums up to a goal of a step, the easiest first. Without a goal there is only one strum in a bar. */
export const rungsTo = (beats: number, goal?: string): string[] =>
  // A step about bass and strum begins with the bass notes alone.
  (!goal ? rungsOf(beats).slice(0, 1) : goal.startsWith('B') ? [goal.replaceAll('D', '-'), goal] : climbTo(beats, goal));

/** The same from one strum in a bar on, for a song outside the steps. */
function climbTo(beats: number, goal: string): string[] {
  const all = rungsOf(beats);
  const at = all.indexOf(goal);
  return at >= 0 ? all.slice(0, at + 1) : [...all.filter((marks) => strokes(marks) < strokes(goal)), goal];
}

const NAMES: Record<string, [name: string, text: string]> = {
  'D-D---': ['On 1 and 2', 'Strum on 1 and 2, move on 3'],
  'D-D-D---': ['On 1, 2 and 3', 'Strum on 1, 2 and 3, move on 4'],
  'D--D--': ['On 1 and 4', 'Down on 1 and 4'],
  'D--D--D--': ['On 1, 4 and 7', 'Down on 1, 4 and 7'],
  'D--D--D--D--': ['On 1, 4, 7 and 10', 'Down on 1, 4, 7 and 10'],
  DUDUDUDU: ['Down and up', 'Down on the beats, up in between'],
  DddDdd: ['With light strokes', 'Full on 1 and 4, light in between'],
  'D-DU-UDU': ['With a gap', 'D-DU-UDU'],
  '-D-D-D-D': ['Between the beats', 'Down on every “and”, between the beats'],
  'D-XU-UXU': ['With a muted stroke', 'D-XU-UXU, X is a muted stroke'],
  'B---B---': ['Only the bass notes', 'The bass string on 1 and 3'],
  'B-D-B-D-': ['Bass and strum', 'The bass string on 1 and 3, a strum on 2 and 4'],
  'B--UD-D-': ['The habanera beat', 'The bass string on 1, up just before 3, down on 3 and 4'],
  'B-----': ['Only the bass notes', 'The bass string on 1'],
  'B-D-D-': ['Bass and strum', 'The bass string on 1, a strum on 2 and 3'],
};
const nameOf = (marks: string): [name: string, text: string] | undefined => {
  if (/^D-+$/.test(marks)) return ['Once a bar', 'One strum on each 1. When a bar has two chords, each gets one strum'];
  return /^(D-)+$/.test(marks) ? ['Every beat', 'Down on every beat'] : NAMES[marks];
};

/** A way to strum a song, from one strum in a bar to the full pattern. */
export interface Strum {
  name: string;
  text: string;
  pattern: Pattern;
}

/** The strums to choose from for a song, the easiest first and its own pattern last. `goal` ends the list at another one. */
export function strumsOf(song: Song, goal?: string): Strum[] {
  const own = goal ? null : ownPattern(song);
  const climb = goal ? rungsTo(song.beats, goal) : own ? climbTo(song.beats, own.marks) : rungsOf(song.beats).slice(0, song.beats === 6 ? 2 : 3);
  return climb.map((marks, i) => {
    const mine = own && i === climb.length - 1 ? own : null;
    const [name, text] = nameOf(marks) ?? ['Full strum', readable(marks)];
    return { name: mine && climb.length > 1 ? 'Full strum' : name, text, pattern: mine ?? { beats: song.beats, marks } };
  });
}

/** A strum as players write it: one group for every beat, D-DU-DU. */
export function readable(marks: string): string {
  const pairs = marks.toUpperCase().match(/../g) ?? [];
  return marks.length % 2 ? marks : pairs.map((pair) => pair.replaceAll('-', '')).filter(Boolean).join('-');
}

/** How many beats the left hand has for a change. With a strum on every beat it may leave one beat early. */
export function freeBeats(marks: string, beats: number): number {
  const last = [...marks].reduce((found, mark, i) => (mark === '-' ? found : i), 0);
  return Math.max(Math.min(2, beats), ((marks.length - last) * beats) / marks.length);
}

/** What is counted under each mark: 1 & 2 & and so on. */
export const countsOf = ({ marks, beats }: Pattern): string[] => [...marks].map((_, i) => (marks.length === beats ? `${i + 1}` : i % 2 ? '&' : `${i / 2 + 1}`));

/** When a mark is struck, in beats from the start of the bar. */
export function timeOf({ marks, beats, swing }: Pattern, index: number): number {
  const at = (index * beats) / marks.length;
  return swing && index % 2 ? Math.floor(at) + 2 / 3 : at;
}

/** One strum of a chord as a sound: from the thick strings to the thin ones, or on the way up the thinnest four, thin to thick. */
export function strumEvent(mark: string, at: number, index: number, chord: string, shapes: Record<string, Shape>): PlayEvent {
  const frets = shapeFrets(findShape(shapes, chord));
  const played = Object.keys(frets).map(Number).sort((a, b) => b - a);
  const up = mark === 'U' || mark === 'u';
  const strings = mark === 'B' ? played.slice(0, 1) : up ? played.slice(-4).reverse() : played;
  return { at, note: index, strings, pitches: strings.map((s) => OPEN[s] + frets[s]), strum: true, chord, accent: at === 0, soft: up || mark === 'd', muted: mark === 'X' };
}

/** One bar of strumming as sound. A second chord takes over in the middle of the bar. */
export function strumBar(pattern: Pattern, chords: string[], shapes: Record<string, Shape>): PlayEvent[] {
  return [...pattern.marks].flatMap((mark, i) => {
    if (mark === '-') return [];
    const at = timeOf(pattern, i);
    return [strumEvent(mark, at, i, chords.length > 1 && at >= secondChordAt(pattern.beats) ? chords[1] : chords[0], shapes)];
  });
}

/** Every bar of a song, strummed at one of the three levels. */
export const songStrums = (song: Song, shapes: Record<string, Shape>, level: StrumLevel): PlayEvent[][] =>
  barChords(song).map((bar) => {
    const chords = bar.split(' ').filter(Boolean);
    return chords.length ? strumBar(patternFor(song, level, chords.length), chords, shapes) : [];
  });
