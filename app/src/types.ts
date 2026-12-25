import type { PianoSong } from './piano';

/** One note of a tab: string (1 = high e, 0 = a rest), fret, the word or count under it, and its length in beats. */
export type Note = [string: number, fret: number, text: string, beats: number];

/** A chord shape: string number -> 'x' (not played) or [fret, finger]; an open string is [0]. */
export type Shape = Record<string, 'x' | number[]>;

export type Shelf = 'mine' | 'xmas' | 'famous';

export interface Song {
  id: string;
  title: string;
  /** A line for display, like "Gruber, 1818 · G major · 3/4". */
  meta: string;
  shelf: Shelf;
  /** Beats per bar. In 6/8 the beat is the eighth note, so this is 6. */
  beats: number;
  /** Beats per minute. */
  tempo: number;
  strum: string;
  /** One entry per bar. Two chords in a bar are split by a space; a trailing * marks a hard bar. */
  chords: string[];
  /** Notes before bar 1. */
  pick: Note[];
  /** One list of notes per bar. Empty when the song is a chord chart only. */
  tab: Note[][];
  /** Where the parts of the song begin, as bars from 1. */
  parts?: { bar: number; name: string }[];
  /** A record the chart fits, and the capo that makes these shapes sound with it. */
  record?: { by: string; capo: number };
  /** Chords that a step fingers in another way than usual, with the name of the shape. It stands in no file. */
  shapes?: Record<string, string>;
  /** Set on songs the user imported. */
  imported?: boolean;
  addedAt?: number;
  /** What the reader said to check, and the bars it was unsure about (1-based). */
  remarks?: string;
  unsure?: { bar: number; why: string }[];
  /** A song of the piano. The planner reads the fields above, and the page and the sound come from this one. */
  piano?: PianoSong;
}

export interface Library {
  shapes: Record<string, Shape>;
  songs: Song[];
}
