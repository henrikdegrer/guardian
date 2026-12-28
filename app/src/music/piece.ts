// One model for both instruments. A piece is a song as the screen shows it and the speaker plays it, whether it
// comes from the guitar library (tab, chords, strumming) or from the piano library (two staves, two hands).
import { arrange, barChords, findShape, melodyEvents, type Arranged } from '../lib/engine';
import { fingering, shapesNow } from '../lib/fingers';
import { library, partOf } from '../lib/library';
import { downOn, secondChordAt, strumBar, strumsOf, type Pattern } from '../lib/strum';
import { pianoSongs, type PianoSong } from '../piano';
import { standPiece } from '../piano/stand';
import type { Shape, Song } from '../types';

export type Instrument = 'guitar' | 'piano';
/** 'notes' is the melody: tab on the guitar, staves on the piano. 'chords' is the chart. */
export type View = 'notes' | 'chords';

/** Something that sounds. `at` counts in beats from the start of bar 1, so a pickup is negative. */
export interface Sound {
  /** Tells the screen which sign on the page this is. */
  id: string;
  at: number;
  beats: number;
  /** From 0; -1 is the pickup. */
  bar: number;
  pitches: number[];
  hand?: 'l' | 'r';
  finger?: number | null;
  /** Piano: the finger for each of the pitches, where it is known. */
  fingers?: (number | null)[];
  /** Piano: a note of a broken chord has all keys of this chord with it, each with its finger. The hand lies on them all. */
  lies?: [key: number, finger: number | null][];
  /** Guitar strums: the strings in the order they are struck. */
  strings?: number[];
  chord?: string;
  strum?: boolean;
  soft?: boolean;
  accent?: boolean;
  muted?: boolean;
  /** The app leaves this one to the player. The screen still shows it. */
  silent?: boolean;
  /** Only heard, softly: a note that this level leaves out of the page. */
  hidden?: boolean;
}

/** When the music goes round, its pickup comes again in the last beats of the last bar, if nothing sounds there. */
export const roomForPickup = (sounds: Pick<Sound, 'at' | 'beats' | 'bar'>[], to: number, beats: number, lead: number): boolean =>
  !sounds.some((s) => s.bar === to && s.at + s.beats > (to + 1) * beats - lead + 0.01);

export interface Level {
  n: number;
  name: string;
  text: string;
}

export interface Piece {
  id: string;
  instrument: Instrument;
  title: string;
  /** Composer or artist, and the year. */
  by: string;
  shelf: 'christmas' | 'famous' | 'folk' | 'mine';
  /** Beats in a bar; in 6/8 the beat is the eighth note. */
  beats: number;
  unit: 4 | 8;
  tempo: number;
  bars: number;
  /** Beats of the pickup before bar 1. */
  lead: number;
  /** The chords of every bar. */
  harmony: string[][];
  /** Bars that are hard to play. */
  hard: boolean[];
  /** The names of the parts, by the bar they begin with, from 0. */
  parts: Record<number, string>;
  views: View[];
  levels: Record<View, Level[]>;
  sounds: (view: View, level: number) => Sound[];
}

export interface GuitarPiece extends Piece {
  instrument: 'guitar';
  song: Song;
  tab: (level: number) => Arranged;
  strum: (level: number, bar?: number) => Pattern;
  /** The chords the player strums, when the app plays the others. */
  mine?: string[];
}

export interface PianoPiece extends Piece {
  instrument: 'piano';
  /** The song as the piano files hold it, for drawing the staves. */
  song: PianoSong;
}

export type AnyPiece = GuitarPiece | PianoPiece;

/** A chord over another bass note, such as D/F#, is played as D. D6/9 is a name of its own. */
export const plainChord = (name: string) => name.replace(/\/[A-G][#b]?$/, '');
/** The chords a piece needs, each once. */
export const chordsOf = (piece: AnyPiece): string[] => [...new Set(piece.harmony.flat().filter(Boolean).map(plainChord))];

/** The shape of a chord the way the player fingers it. */
export const shapeOf = (chord: string): Shape | undefined => findShape(library.shapes, fingering(chord));
/** The same in a song: there a step may ask for another shape. */
export const shapeIn = (piece: AnyPiece, chord: string): Shape | undefined => shapeOf((piece.instrument === 'guitar' && piece.song.shapes?.[plainChord(chord)]) || chord);

// ---------- guitar ----------

const TAB_LEVELS: Level[] = [
  { n: 1, name: 'Main notes', text: 'The first note of each bar' },
  { n: 2, name: 'Tune', text: 'The whole tune in open position' },
  { n: 3, name: 'With bass', text: 'A bass note at the start of each bar' },
  { n: 4, name: 'Up the neck', text: 'The same tune, higher up' },
  { n: 5, name: 'Chord melody', text: 'The chord under the tune' },
];

export interface PieceOptions {
  /** The fullest strum to choose from, instead of the song's own. */
  strum?: string;
  /** The chords the player strums. The app plays the others and leaves these out. */
  mine?: string[];
  /** Both parts are heard: soft strums under the tune, or the tune over the chords. */
  both?: boolean;
}

/** A song from the library or from the player, ready to be shown and played. */
export function guitarPiece(song: Song, { strum: goal, mine, both = false }: PieceOptions = {}): GuitarPiece {
  const arranged = new Map<number, Arranged>();
  const tab = (level: number) => {
    if (!arranged.has(level)) arranged.set(level, arrange(song, level, shapesNow()));
    return arranged.get(level)!;
  };
  const harmony = barChords(song).map((bar) => bar.split(' ').filter(Boolean));
  const lead = song.pick.reduce((sum, note) => sum + note[3], 0);
  const chart = partOf(song) === 'chords';
  const bare = !chart && !harmony.some((chords) => chords.length);
  const strums = strumsOf(song, goal);
  // A bar with two chords has a strum for each: at the first level these two, and at the others one more where the second chord would have none, as on 3 in a bar of three beats.
  const strum = (level: number, bar = 0): Pattern => {
    const from = secondChordAt(song.beats);
    const two = (harmony[bar]?.length ?? 1) > 1;
    if (level <= 1 && two) return downOn(song.beats, [0, from]);
    const { pattern } = strums[Math.min(level, strums.length) - 1];
    const at = (from * pattern.marks.length) / song.beats;
    return two && !/[^-]/.test(pattern.marks.slice(at)) ? { ...pattern, marks: `${pattern.marks.slice(0, at)}D${pattern.marks.slice(at + 1)}` } : pattern;
  };
  const strummed = (level: number): Sound[] => {
    const shapes = { ...shapesNow(), ...Object.fromEntries(Object.entries(song.shapes ?? {}).map(([chord, shape]) => [chord, library.shapes[shape]])) };
    return harmony.flatMap((chords, b) => (chords.length ? strumBar(strum(level, b), chords, shapes) : [])
      // A strum rings on, but its arrow is lit only until the next one, so that there is always one now.
      .map((e, i, bar): Sound => ({ id: `s${b}-${e.note}`, at: b * song.beats + e.at, beats: Math.min(1, (bar[i + 1]?.at ?? song.beats) - e.at), bar: b, pitches: e.pitches, strings: e.strings, chord: e.chord, strum: true, soft: e.soft, accent: e.accent, muted: e.muted, silent: mine?.includes(e.chord ?? '') })));
  };
  const tune = (level: number): Sound[] => {
    const { bars, pick } = tab(level);
    const lengths = (notes: Song['pick']) => notes.map((n) => n[3]);
    const row = (placed: typeof pick, notes: Song['pick'], b: number, from: number): Sound[] => {
      const long = lengths(notes);
      const shown = new Set(placed.filter((n) => n.shown).map((n) => n.index));
      // Where only the first notes are for the player, the app plays the rest of the tune softly.
      return melodyEvents(placed).map((e) => ({ id: `n${b}-${e.note}`, at: from + e.at, beats: long[e.note] ?? 1, bar: b, pitches: e.pitches, hidden: !shown.has(e.note) }));
    };
    return [...row(pick, song.pick, -1, -lead), ...bars.flatMap((bar, b) => row(bar, song.tab[b] ?? [], b, b * song.beats))];
  };
  const soft = (sounds: Sound[]) => sounds.map((sound) => ({ ...sound, soft: true }));
  return {
    id: song.id,
    instrument: 'guitar',
    song,
    title: song.title,
    by: song.meta.split(' · ')[0],
    shelf: song.shelf === 'xmas' ? 'christmas' : song.shelf,
    beats: song.beats,
    unit: song.beats === 6 ? 8 : 4,
    tempo: song.tempo,
    bars: harmony.length,
    lead,
    harmony,
    hard: song.chords.map((bar) => bar.trim().endsWith('*')),
    parts: Object.fromEntries((song.parts ?? []).map(({ bar, name }) => [bar - 1, name])),
    // A sheet with notes only has no chords to show or to add under the tune.
    views: chart ? ['chords'] : bare ? ['notes'] : ['notes', 'chords'],
    levels: { notes: bare ? TAB_LEVELS.filter(({ n }) => n !== 3 && n !== 5) : TAB_LEVELS, chords: strums.map(({ name, text, pattern }, i) => ({ n: i + 1, name, text: i && harmony.some((_, bar) => strum(i + 1, bar) !== pattern) ? `${text}. When a bar has two chords, the second gets a strum too` : text })) },
    tab,
    strum,
    mine,
    sounds: (view, level) => {
      if (view === 'chords') return both ? [...soft(strummed(level)), ...tune(2)] : strummed(level);
      return both ? [...tune(level), ...soft(strummed(1))] : tune(level);
    },
  };
}

export const guitarPieces: GuitarPiece[] = library.songs.map((song) => guitarPiece(song));

// ---------- piano ----------

/** A song of the piano, ready to be shown and played. The songs, their levels and fingers are in ../piano. */
export const pianoPiece = (song: PianoSong): PianoPiece => standPiece(song);
export const pianoPieces: PianoPiece[] = pianoSongs.map(pianoPiece);

export const piecesOf = (instrument: Instrument): AnyPiece[] => (instrument === 'guitar' ? guitarPieces : pianoPieces);
export const pieceById = (instrument: Instrument, id: string): AnyPiece => piecesOf(instrument).find((p) => p.id === id) ?? piecesOf(instrument)[0];

/** The notes of a chord on the keyboard, for the piano's chord charts. */
export { chordKeys } from '../piano/stand';
export { deepFinger } from '../piano/music/arrange';
