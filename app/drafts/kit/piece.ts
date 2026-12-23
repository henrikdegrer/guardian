// One model for both instruments. A piece is a song as the screen shows it and the speaker plays it, whether it
// comes from the guitar library (tab, chords, strumming) or from the piano library (two staves, two hands).
import { arrange, barChords, findShape, melodyEvents, type Arranged } from '../../src/lib/engine';
import { library, partOf } from '../../src/lib/library';
import { ownPattern, patternFor, songStrums, type Pattern, type StrumLevel } from '../../src/lib/strum';
import type { Shape, Song } from '../../src/types';
import * as Piano from './piano/music.js';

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
  /** Guitar strums: the strings in the order they are struck. */
  strings?: number[];
  chord?: string;
  strum?: boolean;
  soft?: boolean;
  accent?: boolean;
  muted?: boolean;
}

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
  views: View[];
  levels: Record<View, Level[]>;
  sounds: (view: View, level: number) => Sound[];
}

export interface GuitarPiece extends Piece {
  instrument: 'guitar';
  song: Song;
  tab: (level: number) => Arranged;
  strum: (level: number, bar?: number) => Pattern;
}

export interface PianoPiece extends Piece {
  instrument: 'piano';
  /** The song as the piano files hold it, for drawing the staves. */
  song: PianoSong;
}

export type AnyPiece = GuitarPiece | PianoPiece;

/** What the drawing of the staves needs to know of a piano song. */
export interface PianoSong {
  id: string;
  title: string;
  by: string;
  shelf: string;
  stage: number;
  beats: number;
  unit: 4 | 8;
  tempo: number;
  key: string;
  chart?: boolean;
  reach: string;
  harmony: string[][];
  tune: { at: number; beats: number; rest?: boolean; midi?: number; finger?: number | null; word?: string; left?: boolean }[][];
  lead: { at: number; beats: number }[];
  leadBeats: number;
}

export const shapes: Record<string, Shape> = library.shapes;
export const shapeOf = (chord: string): Shape | undefined => findShape(shapes, chord);

// ---------- guitar ----------

const TAB_LEVELS: Level[] = [
  { n: 1, name: 'Main notes', text: 'The first note of each bar' },
  { n: 2, name: 'Tune', text: 'The whole tune in open position' },
  { n: 3, name: 'With bass', text: 'A bass note at the start of each bar' },
  { n: 4, name: 'Up the neck', text: 'The same tune, higher up' },
  { n: 5, name: 'Chord melody', text: 'The chord under the tune' },
];
const STRUM_LEVELS: Level[] = [
  { n: 1, name: 'Once a chord', text: 'One strum for every chord' },
  { n: 2, name: 'Every beat', text: 'Down on every beat' },
  { n: 3, name: 'The pattern', text: 'The strum of the song' },
];

function guitarPiece(song: Song): GuitarPiece {
  const arranged = new Map<number, Arranged>();
  const tab = (level: number) => {
    if (!arranged.has(level)) arranged.set(level, arrange(song, level, shapes));
    return arranged.get(level)!;
  };
  const harmony = barChords(song).map((bar) => bar.split(' ').filter(Boolean));
  const lead = song.pick.reduce((sum, note) => sum + note[3], 0);
  const chart = partOf(song) === 'chords';
  const strum = (level: number, bar = 0) => patternFor(song, level as StrumLevel, harmony[bar]?.length ?? 1);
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
    views: chart ? ['chords'] : ['notes', 'chords'],
    levels: { notes: TAB_LEVELS, chords: ownPattern(song) ? STRUM_LEVELS : STRUM_LEVELS.slice(0, 2) },
    tab,
    strum,
    sounds: (view, level) => {
      if (view === 'chords') {
        return songStrums(song, shapes, level as StrumLevel).flatMap((bar, b) =>
          bar.map((e): Sound => ({ id: `s${b}-${e.note}`, at: b * song.beats + e.at, beats: 1, bar: b, pitches: e.pitches, strings: e.strings, chord: e.chord, strum: true, soft: e.soft, accent: e.accent, muted: e.muted })));
      }
      const { bars, pick } = tab(level);
      const lengths = (notes: Song['pick']) => notes.map((n) => n[3]);
      const row = (placed: typeof pick, notes: Song['pick'], b: number, from: number): Sound[] => {
        const long = lengths(notes);
        return melodyEvents(placed.filter((n) => n.shown)).map((e) => ({ id: `n${b}-${e.note}`, at: from + e.at, beats: long[e.note] ?? 1, bar: b, pitches: e.pitches }));
      };
      return [...row(pick, song.pick, -1, -lead), ...bars.flatMap((bar, b) => row(bar, song.tab[b] ?? [], b, b * song.beats))];
    },
  };
}

export const guitarPieces: GuitarPiece[] = library.songs.map(guitarPiece);

// ---------- piano ----------

interface PianoEvent { at: number; beats: number; midi: number; hand: 'l' | 'r'; finger: number | null; bar: number }
const events = Piano.events as unknown as (song: PianoSong, level: number) => PianoEvent[];

function pianoPiece(song: PianoSong): PianoPiece {
  const levels = (song.chart ? Piano.CHART_LEVELS : Piano.LEVELS).map((l: { n: number; name: string; left: string }): Level => ({ n: l.n, name: l.name, text: l.left }));
  const only: View = song.chart ? 'chords' : 'notes';
  return {
    id: song.id,
    instrument: 'piano',
    song,
    title: song.title,
    by: song.by,
    shelf: song.shelf as Piece['shelf'],
    beats: song.beats,
    unit: song.unit,
    tempo: song.tempo,
    bars: song.harmony.length,
    lead: song.leadBeats,
    harmony: song.harmony,
    hard: song.harmony.map(() => false),
    views: [only],
    levels: { notes: levels, chords: levels },
    sounds: (_view, level) => {
      const out = new Map<string, Sound>();
      // Notes that start together in one hand are one sign on the page.
      for (const e of events(song, level)) {
        const at = e.at - song.leadBeats;
        const id = `${e.hand}${Math.round(at * 48)}`;
        const same = out.get(id);
        if (same) { same.pitches.push(e.midi); same.fingers!.push(e.finger); }
        else out.set(id, { id, at, beats: e.beats, bar: e.bar, pitches: [e.midi], hand: e.hand, finger: e.finger, fingers: [e.finger] });
      }
      return [...out.values()].sort((a, b) => a.at - b.at);
    },
  };
}

export const pianoPieces: PianoPiece[] = (Piano.songs as unknown as PianoSong[]).map(pianoPiece);

export const piecesOf = (instrument: Instrument): AnyPiece[] => (instrument === 'guitar' ? guitarPieces : pianoPieces);
export const pieceById = (instrument: Instrument, id: string): AnyPiece => piecesOf(instrument).find((p) => p.id === id) ?? piecesOf(instrument)[0];
export const toAbc = Piano.toAbc as unknown as (song: PianoSong, level: number, options?: { first?: number; last?: number; perLine?: number; fingers?: 'some' | 'none'; words?: boolean; chords?: boolean }) => string;

/** The notes of a chord on the keyboard, for the piano's chord charts. */
export const chordKeys = (piece: PianoPiece, bar: number, index: number): { left: number[]; right: number[]; deep: number } =>
  (piece.song as unknown as { shapes: { left: number[]; right: number[]; deep: number }[][] }).shapes[bar][index];
