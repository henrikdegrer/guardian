// Turns a song into what the screen shows and the sound plays: the tab at a chosen level,
// a picking pattern for songs that only have chords, the loop, and the layout of the rows.
import type { Note, Shape, Song } from '../types';
import { secondChordAt } from './strum';

/** MIDI pitch of each open string, 1 = high e. */
export const OPEN: Record<number, number> = { 1: 64, 2: 59, 3: 55, 4: 50, 5: 45, 6: 40 };

export type Position = [string: number, fret: number];

export interface PlacedNote {
  text: string;
  /** Start within the bar, in beats. */
  at: number;
  /** How long it lasts, in beats. */
  beats: number;
  /** Index in the bar's note list, used to light the note that sounds. A chord that stands alone is counted on from there. */
  index: number;
  /** The melody position first, then any bass or chord notes added by the level. */
  pos: Position[];
  shown: boolean;
  /** A chord where no note of the tune begins. All of it was added by the level. */
  alone?: boolean;
}

export interface PlayEvent {
  at: number;
  note: number;
  pitches: number[];
  /** Set on a strum: its strings in the order they are struck, the chord, and how it is struck. */
  strum?: boolean;
  strings?: number[];
  chord?: string;
  accent?: boolean;
  soft?: boolean;
  muted?: boolean;
}

export interface Arranged {
  /** Chord names per bar, without the hard-bar mark. */
  chords: string[];
  hard: boolean[];
  /** True when the song has no tab of its own and shows a picking pattern made from its chords. */
  chartOnly: boolean;
  bars: PlacedNote[][];
  pick: PlacedNote[];
  pickBeats: number;
  /** Level 4 moves the tune an octave up when all of it fits there; otherwise it only moves up the neck. */
  octaveUp: boolean;
}

export const barChords = (song: Song): string[] => song.chords.map((bar) => bar.replace('*', '').trim());
export const isChartOnly = (song: Song): boolean => song.tab.length === 0;

/** The shape for a chord name. A slash chord without a shape of its own, like "D/F#", uses the shape of its chord (D). */
export function findShape(shapes: Record<string, Shape>, name: string | null | undefined): Shape | undefined {
  if (!name) return undefined;
  return shapes[name] ?? shapes[name.split('/')[0]];
}

/** The frets of a chord shape for the strings that are played. */
export function shapeFrets(shape: Shape | undefined): Record<number, number> {
  const out: Record<number, number> = {};
  if (!shape) return out;
  for (const key of Object.keys(shape)) {
    const value = shape[key];
    if (value !== 'x') out[Number(key)] = value[0];
  }
  return out;
}

/**
 * One bar of fingerpicking for a chord chart: the thumb plays the bass note, the fingers strings 3, 2 and 1.
 * Six notes in 6/8 and 3/4 (bass 3 2 1 2 3), eight in 4/4 (bass 3 2 3 1 3 2 3). A second chord in the bar
 * starts the pattern again.
 */
export function pickingBar(bar: string, beats: number, shapes: Record<string, Shape>): Note[] {
  const sixEight = beats === 6;
  const slots = sixEight ? 6 : beats * 2;
  const length = sixEight ? 1 : 0.5;
  const secondAt = sixEight ? 3 : Math.ceil(beats / 2) * 2;
  const order = slots === 6 ? [0, 3, 2, 1, 2, 3] : [0, 3, 2, 3, 1, 3, 2, 3];
  const counts = sixEight ? ['1', '2', '3', '4', '5', '6'] : ['1', '&', '2', '&', '3', '&', '4', '&'];
  const parts = bar.split(' ').filter(Boolean);
  const out: Note[] = [];
  for (let i = 0; i < slots; i++) {
    const second = parts.length > 1 && i >= secondAt;
    const frets = shapeFrets(findShape(shapes, second ? parts[1] : parts[0]));
    const played = [6, 5, 4, 3, 2, 1].filter((s) => frets[s] !== undefined);
    const k = order[(second ? i - secondAt : i) % order.length];
    if (!played.length) {
      out.push([0, 0, '', length]);
      continue;
    }
    const string = k === 0 ? played[0] : frets[k] !== undefined ? k : played[played.length - 1];
    out.push([string, frets[string], counts[i % counts.length], length]);
  }
  return out;
}

/** Less than this, in beats, is the same moment. */
const CLOSE = 0.01;

function place(pitch: number, ranges: [number, number][]): Position | null {
  for (const [low, high] of ranges) {
    for (let string = 1; string <= 6; string++) {
      const fret = pitch - OPEN[string];
      if (fret >= low && fret <= high) return [string, fret];
    }
  }
  return null;
}

/**
 * The song at one of five levels:
 * 1 the first note of each bar, 2 the whole tune in open position, 3 plus a bass note for each chord of a bar,
 * 4 higher up the neck, 5 chord melody (each chord of a bar under the tune). A chord comes on its beat, also where the tune
 * rests or holds a note.
 */
export function arrange(song: Song, level: number, shapes: Record<string, Shape>): Arranged {
  const chords = barChords(song);
  const chartOnly = isChartOnly(song);
  const tab = chartOnly ? chords.map((bar) => pickingBar(bar, song.beats, shapes)) : song.tab;
  const sounding = [...song.pick, ...tab.flat()].filter((n) => n[0] > 0);
  const octaveUp = sounding.every((n) => place(OPEN[n[0]] + n[1] + 12, [[7, 10], [5, 12]]) !== null);
  const neck = (string: number, fret: number): Position =>
    place(OPEN[string] + fret + (octaveUp ? 12 : 0), octaveUp ? [[7, 10], [5, 12]] : [[5, 8], [4, 9]]) ?? [string, fret];

  /** The notes of the tune in a bar, and where the bar ends. */
  const tuneIn = (bar: Note[]): { notes: PlacedNote[]; end: number } => {
    const notes: PlacedNote[] = [];
    let at = 0;
    bar.forEach(([string, fret, text, beats], index) => {
      if (string > 0) notes.push({ text, at, beats, index, pos: [level === 4 ? neck(string, fret) : [string, fret]], shown: level !== 1 || !notes.length });
      at += beats;
    });
    return { notes, end: at };
  };
  /** The string of a short note that is tied over the bar line: it ends the bar before, and this one begins with a rest. */
  const tiedInto = (i: number): number => {
    const before = (i ? tab[i - 1] : song.pick).at(-1);
    return before && before[3] < 1 && tab[i][0]?.[0] === 0 ? before[0] : 0;
  };
  /** The same with the chords of the bar under them: on the strings below the note that sounds, or at level 3 only on the lowest. */
  const withChords = (bar: Note[], names: string[], tied: number): PlacedNote[] => {
    const { notes, end } = tuneIn(bar);
    names.slice(0, 2).forEach((name, i) => {
      const at = i ? secondChordAt(song.beats) : 0;
      if (at > end - CLOSE) return;
      const over = notes.find((n) => !n.alone && n.at < at + CLOSE && n.at + n.beats > at + CLOSE);
      const frets = shapeFrets(findShape(shapes, name));
      const string = over ? over.pos[0][0] : notes.some((n) => !n.alone && n.at < at) ? 0 : tied;
      const all = Object.keys(frets).map(Number).sort((a, b) => a - b);
      const under = all.filter((s) => s > string);
      const below = under.length || over ? under : all;
      const own = (level === 3 ? below.slice(-1) : below).map((s): Position => [s, frets[s]]);
      if (!own.length) return;
      if (over && over.at > at - CLOSE) { over.pos.push(...own); return; }
      // Where the tune rests longer than half a bar, the first chord ends here.
      const first = notes.find((n) => n.alone);
      if (first) first.beats = Math.min(first.beats, at - first.at);
      const next = notes.findIndex((n) => n.at > at);
      const until = next < 0 ? end : notes[next].at;
      notes.splice(next < 0 ? notes.length : next, 0, { text: '', at, beats: until - at, index: bar.length + i, pos: own, shown: true, alone: true });
    });
    return notes;
  };
  // When the tune has ended no chord comes any more.
  const last = tab.reduce((found, bar, i) => (bar.some(([string]) => string > 0) ? i : found), -1);

  return {
    chords,
    hard: song.chords.map((bar) => bar.trim().endsWith('*')),
    chartOnly,
    bars: tab.map((bar, i) => ((level === 3 || level === 5) && i <= last ? withChords(bar, (chords[i] ?? '').split(' ').filter(Boolean), tiedInto(i)) : tuneIn(bar).notes)),
    pick: tuneIn(song.pick).notes.map((n) => ({ ...n, shown: level !== 1 })),
    pickBeats: song.pick.reduce((sum, n) => sum + n[3], 0),
    octaveUp,
  };
}

export const melodyEvents = (bar: PlacedNote[]): PlayEvent[] =>
  bar.map((n) => ({ at: n.at, note: n.index, pitches: n.pos.map((p) => OPEN[p[0]] + p[1]) }));

/** The bars to loop: the song's hard part, or four bars from the cursor. */
export function loopFor(hard: boolean[], cursor: number): { a: number; b: number } {
  const first = hard.indexOf(true);
  if (first < 0) return { a: cursor, b: Math.min(hard.length - 1, cursor + 3) };
  let last = first;
  while (last + 1 < hard.length && hard[last + 1]) last++;
  // One hard bar is practised with the bar before it, because the change into it is the hard part.
  return { a: first === last && first > 0 ? first - 1 : first, b: last };
}
