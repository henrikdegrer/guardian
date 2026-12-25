// The session that waits for the player: a new one, or the one they left a short while ago. The start page and the road offer
// the same one, with the same words on the brass button.
import { useEffect } from 'react';
import { counts, keptDay, type Course } from '../lessons/day';
import { planSession, type Block } from '../lessons/plan';
import { movesIn, wantMoves } from '../lessons/views/Moving';
import { nameOf, shownBy } from '../lessons/views/Session';
import { sessionsThisWeek, type Progress } from '../lib/progress';
import { PlayIcon } from '../music/icons';
import type { Song } from '../types';

/** The road of the instrument that is chosen, with all songs the player has for it. */
export interface Lessons extends Course { songs: Song[] }

export interface Waiting {
  blocks: Block[];
  /** The part it goes on with. */
  index: number;
  /** It was left, and it can go on where it was. */
  kept: boolean;
  text: string;
  minutes: number;
  /** The drawings that move in the part it goes on with and in the one after it: fetched while the button waits. */
  first: string[];
}

export function waiting(lessons: Lessons, progress: Progress, now: number): Waiting {
  const { instrument, steps, songs } = lessons;
  const kept = keptDay(lessons, now);
  const blocks = kept?.blocks ?? planSession(steps, songs, progress, now, 'long', instrument);
  const index = kept?.index ?? 0;
  const left = blocks.slice(index).reduce((sum, block) => sum + block.minutes, 0);
  const first = movesIn(blocks.slice(index, index + 2).map((block) => shownBy(block, steps)));
  return { blocks, index, kept: !!kept, text: kept ? `Go on: ${nameOf(blocks[index], steps, songs)}` : 'Start', minutes: Math.max(1, Math.round(left)), first };
}

/** The progress with the session that was left, when that one would count if it ended now. */
export function withKept(lessons: Lessons, progress: Progress, now: number): Progress {
  const kept = keptDay(lessons, now);
  return kept && counts(kept) ? { ...progress, sessions: [...progress.sessions, { at: kept.at, step: '', minutes: 0, long: true }] } : progress;
}

/** The sessions of this week. One that was left counts already. */
export const thisWeek = (lessons: Lessons, progress: Progress, now: number): number => sessionsThisWeek(withKept(lessons, progress, now), now);

export function BeginButton({ session: { text, minutes, kept, first }, onClick }: { session: Waiting; onClick: () => void }) {
  // A session that was left may go on at a page with a drawing that moves. Its movement is fetched while the button
  // waits, so that the drawing moves from its first moment and the two still ones do not show for a blink.
  useEffect(() => wantMoves(first), [first.join()]);
  return (
    <button type="button" className={`bp-main${kept ? ' kept' : ''}${text.length > 24 ? ' long' : ''}`} data-do="start" onClick={onClick}>
      <PlayIcon size={42} /><span>{text}</span><small>{minutes} {minutes === 1 ? 'minute' : 'minutes'}</small>
    </button>
  );
}
