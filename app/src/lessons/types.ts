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
  | { tune: true };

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
  /** Level of the tune, 1 to 5. */
  level?: number;
  /** The fullest strum of this step, a mark for every half beat, or in 6/8 for every beat. Without it: one strum for every chord. */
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
}

export type Exercise =
  /**
   * Changes between two chords for a minute. The player counts. In a check `target` lets the step be skipped, and `enough` is
   * the lower number with which a finished step counts as still there.
   */
  | { kind: 'changes'; pairs: [string, string][]; target: number; enough?: number }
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
  | { kind: 'heart' };

/** `drop`: silent for two bars out of four, to find out whether the player keeps the time. `double`: a click for every half beat. */
export type Click = 'drop' | 'double';

export type Drill = {
  name: string;
  how: string;
  /** What to reach, in words. */
  goal: string;
} & Exercise;

export interface CheckItem {
  /** Something the player can count, see or feel, to answer with yes or no. */
  ask: string;
  /** What to open after a no: the place in the step's list of cards, or in its list of mistakes. */
  card?: number;
  fix?: number;
  /**
   * When this question comes back alone: what to do for it, and with which exercises. An empty list: the player only tries it
   * with the guitar. `read` is a text to read out loud meanwhile. Without all this it is the exercise of the check that has the
   * chords of the question.
   */
  alone?: { task: string; tools: Exercise[]; read?: string };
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
  mistakes: Mistake[];
  /** One exercise in several forms. Every third session brings the next one, so that a long step does not get dull. */
  drills: Drill[];
  songs: StepSong[];
  /** Questions that say whether it is good enough to go on. They ask for less than the check. */
  enough: string[];
  note?: string;
  /** For the last minutes of a session. */
  fun?: string;
  /** Roughly how many sessions it takes from nothing. */
  sessions: number;
  /** Whose ideas are in this step, with a page to read more. */
  from: [name: string, page: string][];
}
