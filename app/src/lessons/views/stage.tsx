// What the parts of a lesson and the screen around them know of each other. A part says what it is called, what to show and
// what the player can do next. Where the words, the picture and the buttons stand is up to the layout.
import { createContext, useContext, useRef, type ComponentType, type ReactNode } from 'react';
import type { Progress } from '../../lib/progress';
import type { Instrument } from '../../music/piece';
import type { Music } from '../../music/useMusic';
import type { Song } from '../../types';
import type { Step } from '../types';

export interface Act {
  text: string;
  go: () => void;
  sign?: 'play' | 'stop' | 'next' | 'done' | 'loop';
  off?: boolean;
  /** Leaves the part, or a piece of it, without having done it. The last page then says "skipped". */
  skip?: boolean;
}

export interface ScreenProps {
  title: string;
  say?: ReactNode;
  children?: ReactNode;
  /** The one large button. */
  main?: Act;
  /** Everything else that can be done now, quieter. */
  side?: Act[];
  /** Small controls that belong to the music, such as the speed. */
  tools?: ReactNode;
  /** Music or a clock is running. The words step back, and the large button is only there to stop. */
  running?: boolean;
  /** How far it is while something runs: `at` of `of` rounds, or a part of one. */
  line?: { at: number; of: number };
}

export interface Stage {
  instrument: Instrument;
  steps: Step[];
  /** The songs of the library and the player's own. */
  songs: Song[];
  progress: Progress;
  change: (how: (progress: Progress) => Progress) => void;
  now: () => number;
  /** Seconds left for this part. At 0 nothing happens by itself, the next part is only offered more clearly. */
  left: number;
  /** On to the next part. */
  next: () => void;
  /** A song has begun in this part, or something was counted or answered in it. */
  played: (song?: string) => void;
  /** The frame of the layout. */
  Screen: ComponentType<ScreenProps>;
  /** The music, as large as the layout has room for. With `taps` a tap on a bar chooses it while nothing plays. */
  Sheet: ComponentType<{ music: Music; taps?: boolean }>;
  /** The switch for the fingers that the sheet shows with the music. Where they are there anyway it is nothing. */
  Fingers: ComponentType<{ music: Music }>;
}

const StageContext = createContext<Stage | null>(null);
export const StageProvider = StageContext.Provider;

export function useStage(): Stage {
  const stage = useContext(StageContext);
  if (!stage) throw new Error('A part of a lesson needs a stage around it.');
  return stage;
}

/** In the first weeks at the piano a key and a finger are said in full. */
export const isNew = ({ progress }: Pick<Stage, 'progress'>): boolean => progress.sessions.length < 8;

/**
 * Is the time of this part over? At the piano it is asked once for every page and stays like that while the page stands: a
 * large button that changed its meaning by itself would do something else than the hand on its way to it expects.
 */
export function useTimeUp(page: string): boolean {
  const { left, instrument } = useStage();
  const asked = useRef<{ page: string; up: boolean } | null>(null);
  if (asked.current?.page !== page) asked.current = { page, up: left <= 0 };
  return instrument === 'piano' ? asked.current!.up : left <= 0;
}

/** How far the music is, for the thin line below it. */
export function lineOf(music: Music): { at: number; of: number } {
  const { now, loop, piece, rounds } = music;
  const [first, last] = loop ? [loop.a, loop.b] : [0, piece.bars - 1];
  const at = !now || now.counting ? 0 : now.round + (now.bar - first + (now.count - 1) / piece.beats) / (last - first + 1);
  return { at: Math.max(0, at), of: rounds };
}

/** How often some bars go round in about so many seconds. */
export const roundsFor = (music: Music, bars: number, seconds: number) => Math.max(1, Math.round((seconds * music.tempo) / 60 / music.piece.beats / bars));

/** A time as the player would say it. */
export function about(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  return seconds < 100 ? `${Math.round(seconds / 10) * 10} seconds` : `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
}

export const stepOf = (stage: Stage, id: string): Step => stage.steps.find((step) => step.id === id) ?? stage.steps[0];
