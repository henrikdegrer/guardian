// What a step on the road is made of. Guitar and piano use the same form.
import type { Show as Figure } from '../music/Figures';

/** Something to look at beside a text. */
export type Show =
  | Figure
  /** Several ways to finger the same chord. The player taps the one they use, and the app shows that one from then on. */
  | { either: string[] }
  /** One note in tab, to be read at sight: string and fret. */
  | { note: [string: number, fret: number] }
  /** The six open strings, which sound when they are tapped. */
  | { tune: true }
  /** Piano: a stretch of the keyboard, with the keys for each hand and the finger on them. 60 is middle C. The keys sound when they are tapped. */
  | { keys: { r?: Placed[]; l?: Placed[] }; from?: number; to?: number }
  /** Piano: a few written notes. Each hand is a text like "E4:1,3 G4:2 -:1": the keys, the length in beats and, where it helps, the finger. "C3+G3:4" are two keys at once, "-" is a rest and "|" a bar line. */
  | { staff: Written }
  /** Piano: both hands from above, with the numbers of the fingers. */
  | { hands: true }
  /** Piano: when the foot goes down and comes up again, for these chords. They belong to the left hand, or with `both` to the two hands together. */
  | { pedal: string[]; both?: true };

/** A key with its finger, or a key alone. */
export type Placed = number | [key: number, finger: number];

export interface Written {
  r?: string;
  l?: string;
  /** Beats in a bar; 4 if it is left out. */
  beats?: number;
  /** The key signature, like "G"; C if it is left out. */
  key?: string;
  /** A word under each note of the upper hand, like "step", "same", "jump". */
  words?: string[];
  /** The rests have a word as well, so that the count goes on through the silence. */
  rests?: true;
  /** The names of the chords above each bar, like "G7 C". */
  chords?: string[];
}

export type Stage = 'Foundations' | 'Beginner' | 'Improver';

/** One small new thing: a picture and a few sentences. A session shows one of them. */
export interface Point {
  title: string;
  text: string;
  show?: Show;
  /** Other words for a player who fingers a chord differently, by the name of that shape. */
  other?: Record<string, string>;
  /** The chord of this card is rare: who skips the step sees the card once, before the first song with the chord. */
  rare?: string;
  /** It speaks of the song of this evening of its step, counted from 1, and does not come before it when a card in front of it is left out. */
  evening?: number;
}

export interface Mistake {
  mistake: string;
  /** How the player can tell. */
  notice: string;
  fix: string;
  show?: Show;
}

/** A song the way one step plays it. */
export interface StepSong {
  id: string;
  /** What to do and what to listen for. */
  how: string;
  view: 'chords' | 'tune';
  /** Level of the tune, 1 to 5. At the piano it says how much there is to play, also for a song that has only chords. */
  level?: number;
  /** Piano: only this hand is the player's, and the app plays the other one. */
  hand?: 'l' | 'r';
  /** The fullest strum of this step, a mark for every half beat, or in 6/8 for every beat. Without it: one strum in a bar. */
  strum?: string;
  /** Its changes are easy or rare, so it begins with the whole strum, slowly, and not with one stroke. */
  full?: boolean;
  /** Both parts are heard: the app strums softly under the tune, or plays the tune over the chords. */
  both?: boolean;
  /** Speeds in beats a minute, from the first try to the goal of this step. */
  tempos: number[];
  /** Only this part of the song. Its bars are counted from 1. */
  part?: string;
  /** Only these bars, round and round, from 1. */
  bars?: [number, number];
  /** Easier chords instead of the ones in the chart, like D for Bm, or for a whole bar, like D7 for "C D7". */
  swap?: Record<string, string>;
  /** Bars that get another chord than in the chart, by their number from 1. The app shows and plays it, so that nothing rubs. */
  changed?: Record<number, string>;
  /** Another shape of a chord than the usual one, as the step teaches it, like "G 1-2-3-4" for G. */
  shapes?: Record<string, string>;
  /** In bars with two chords only the first one is played. */
  first?: boolean;
  /** Every chord gets a whole bar, and a bar with one chord becomes two. So the changes come half as fast. */
  wide?: boolean;
  /** The chords the player strums; the app plays the others. An empty list: the player only strums quiet strings. */
  mine?: string[];
  /** The bars that need work first, from 1. */
  loop?: [number, number];
  /** Best on the electric guitar. */
  electric?: boolean;
  /** Stays at the end of the list, also in winter. */
  last?: boolean;
  /** It waits until so many cards of its step were shown. */
  after?: number;
  /** In winter this carol comes in its place. It teaches the same, and has its own words and speeds. */
  carol?: StepSong;
}

export type Exercise =
  /**
   * Changes between two chords for a minute. The player counts. In a check `target` lets the step be skipped, and `enough` is
   * the lower number with which a finished step counts as still there.
   */
  | { kind: 'changes'; pairs: [string, string][]; target: number; enough?: number; /** Piano: the hand that plays the chords, and with how many notes. */ hand?: 'l' | 'r'; notes?: 2 | 3 }
  /**
   * One bar of strumming with the click, faster when the hand does not stop. `chords` go round, one for each bar;
   * without them the left hand mutes the strings. `string` picks one open string instead.
   */
  | { kind: 'strum'; marks: string; beats: number; chords?: string[]; string?: number; from: number; target: number; click?: Click }
  /** Every string of a chord picked on its own, five times. The player taps the ones that do not ring. */
  | { kind: 'strings'; chords: string[] }
  /** Something to do in sets of five tries. */
  | { kind: 'tries'; show?: Show }
  /** A few bars of a song, round and round, five rounds to a set. While it is new it begins at the bar `start`, or at the first one of `within`. */
  | { kind: 'loop'; song: StepSong; bars: number; within: [number, number]; start?: number; from: number; target: number }
  /** A song for some minutes. It goes round until the time is up. */
  | { kind: 'song'; song: StepSong; minutes: number; click?: Click }
  /** Only the click, for a minute. */
  | { kind: 'click'; beats: number; tempo: number; click?: Click }
  /** A song with the chart, without it, and with it again. */
  | { kind: 'heart' }
  /**
   * Piano. A few bars by ear, one bit after the other: the app plays a bit three times, the player copies it, and only then
   * its notes are shown. `bits` are bars of the song, from 1. The last bit joins the ones before it.
   */
  | { kind: 'copy'; song: StepSong; bits: [number, number][] }
  /**
   * Piano. A line of four bars to read, a new one every time. It begins on one of `starts` and moves to the next key or stays;
   * with `skips` it also jumps over one key. `rhythm` has the lengths of two bars, like "1 1 2 | 1 1 2", and says how many
   * beats a bar has. With `after` it waits until so many cards of its step were shown, as a song does.
   */
  | { kind: 'read'; starts: number[]; rhythm: string; skips?: boolean; hand?: 'l'; after?: number }
  /** Piano. One written note after the other, and the player finds its key. Ten are a set. */
  | { kind: 'find'; keys: number[] }
  /** Piano. The app plays a rhythm on one key, and the player plays it back in the bars after it. Each one is written like "1 1 2 | 1 1 2". */
  | { kind: 'echo'; rhythms: string[]; tempo: number };

/** `drop`: silent for two bars out of four, to find out whether the player keeps the time. `double`: a click for every half beat. */
export type Click = 'drop' | 'double';

export type Drill = {
  name: string;
  how: string;
  /** What to reach, in words. */
  goal: string;
  /** It waits until so many cards of its step were shown, as a song does. Until then the exercise before it comes again. */
  after?: number;
} & Exercise;

export interface CheckItem {
  /** Something the player can count, see or feel, to answer with yes or no. */
  ask: string;
  /** What to open after a no: the place in the step's list of cards, or in its list of mistakes. */
  card?: number;
  fix?: number;
  /** The exercise that trains it after a no, by its place in the step. Without it: the one with the chords of the question, or else the first. */
  drill?: number;
  /** No later step trains it, so the app does not say that one does. */
  apart?: true;
  /**
   * When this question comes back alone: what to do for it, and with which exercises. An empty list: the player only tries it
   * with the guitar. `read` is a text to read out loud meanwhile. Without all this it is the exercise of the check that has the
   * chords of the question.
   */
  alone?: { task: string; tools: Exercise[]; read?: string; show?: Show | null };
}

export interface Step {
  id: string;
  stage: Stage;
  title: string;
  /** What the player can do afterwards. */
  goal: string;
  /** The few words to keep in mind while playing. */
  cue: string;
  /** Chords that are new in this step. */
  chords: string[];
  /** Offered only from November to early January. For the rest of the year the road goes past it. */
  winter?: boolean;
  /** Passing all of it means the step can be skipped. The same questions come back later, to see whether it stayed. */
  check: {
    task: string;
    /** A text to read out loud while the first exercise goes on. */
    read?: string;
    show?: Show;
    tools: Exercise[];
    /** Something to try with the questions in view, before the first answer. */
    first?: string;
    items: CheckItem[];
  };
  points: Point[];
  /** So many cards come in the first session, because its exercise and its song need more than one. */
  begin?: number;
  /** After so many sessions the exercise takes its next form; three when it is left out. */
  turn?: number;
  mistakes: Mistake[];
  /** One exercise in several forms. Every third session brings the next one, so that a long step does not get dull. */
  drills: Drill[];
  /**
   * The exercises in the order in which they come, by their place in the list, when that is another one than in the list.
   * Their results are kept by place, so a new first one cannot simply stand first.
   */
  order?: number[];
  songs: StepSong[];
  /** The songs that wait for their season: the carols, or in winter the songs whose places they take. No session brings them. */
  resting?: StepSong[];
  /** Questions that say whether it is good enough to go on. They ask for less than the check. */
  enough: string[];
  note?: string;
  /** For the last minutes of a session. */
  fun?: string;
  /** Piano: rhythms to echo at the start of a session, another one each time. */
  rhythms?: string[];
  /** Piano: a new line to read in every session, made like this. With several the sessions take turns. */
  reads?: Extract<Exercise, { kind: 'read' }>[];
  /** Roughly how many sessions it takes from nothing. */
  sessions: number;
  /** Whose ideas are in this step, with a page to read more. */
  from: [name: string, page: string][];
}
