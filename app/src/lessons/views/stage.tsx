// What the parts of a lesson and the screen around them know of each other. A part says what it is called, what to show and
// what the player can do next. Where the words, the picture and the buttons stand is up to the layout.
import { createContext, useContext, type ComponentType, type ReactNode } from 'react';
import type { Progress } from '../../lib/progress';
import type { Music } from '../../music/useMusic';
import type { Song } from '../../types';
import type { Step } from '../types';

export interface Act {
  text: string;
  go: () => void;
  sign?: 'play' | 'stop' | 'next' | 'done' | 'loop';
  off?: boolean;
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
}

export interface Stage {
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
  /** The frame of the layout. */
  Screen: ComponentType<ScreenProps>;
  /** The music, as large as the layout has room for. */
  Sheet: ComponentType<{ music: Music }>;
}

const StageContext = createContext<Stage | null>(null);
export const StageProvider = StageContext.Provider;

export function useStage(): Stage {
  const stage = useContext(StageContext);
  if (!stage) throw new Error('A part of a lesson needs a stage around it.');
  return stage;
}

export const stepOf = (stage: Stage, id: string): Step => stage.steps.find((step) => step.id === id) ?? stage.steps[0];
