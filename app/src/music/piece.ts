// One model for both instruments. A piece is a song as the screen shows it and the speaker plays it, whether it
// comes from the guitar library (tab, chords, strumming) or from the piano library (two staves, two hands).
import { arrange, barChords, findShape, melodyEvents, type Arranged } from '../lib/engine';
import { fingering, shapesNow } from '../lib/fingers';
import { library, partOf } from '../lib/library';
import { downOn, secondChordAt, strumBar, strumsOf, type Pattern } from '../lib/strum';
import type { Shape, Song } from '../types';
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
  /** The app leaves this one to the player. The screen still shows it. */
  silent?: boolean;
  /** Only heard, softly: a note that this level leaves out of the page. */
  hidden?: boolean;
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

/** A chord over another bass note, such as D/F#, is played as D. D6/9 is a name of its own. */
export const plainChord = (name: string) => name.replace(/\/[A-G][#b]?$/, '');
/** The chords a piece needs, each once. */
export const chordsOf = (piece: AnyPiece): string[] => [...new Set(piece.harmony.flat().filter(Boolean).map(plainChord))];

/** The shape of a chord the way the player fingers it. */
export const shapeOf = (chord: string): Shape | undefined => findShape(library.shapes, fingering(chord));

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
  // With one strum for every chord, a bar with two chords has two strums.
  const strum = (level: number, bar = 0) => (level <= 1 && (harmony[bar]?.length ?? 1) > 1
    ? downOn(song.beats, [0, secondChordAt(song.beats)])
    : strums[Math.min(level, strums.length) - 1].pattern);
  const strummed = (level: number): Sound[] => {
    const shapes = shapesNow();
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
    levels: { notes: bare ? TAB_LEVELS.filter(({ n }) => n !== 3 && n !== 5) : TAB_LEVELS, chords: strums.map(({ name, text }, i) => ({ n: i + 1, name, text })) },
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
    parts: {},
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
