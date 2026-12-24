// The session that waits for the player: a new one, or the one they left a short while ago. The start page and the road offer
// the same one, with the same words on the amber button.
import { useEffect } from 'react';
import { counts, keptDay, type Course } from '../lessons/day';
import { planSession, type Block } from '../lessons/plan';
import type { Step } from '../lessons/types';
import { wantMoves } from '../lessons/views/Moving';
import { nameOf } from '../lessons/views/Session';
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
  /** The steps of the part it goes on with and of the one after it: what they show is fetched while the button waits. */
  first: Step[];
}

export function waiting(lessons: Lessons, progress: Progress, now: number): Waiting {
  const { instrument, steps, songs } = lessons;
  const kept = keptDay(lessons, now);
  const blocks = kept?.blocks ?? planSession(steps, songs, progress, now, 'long', instrument);
  const index = kept?.index ?? 0;
  const left = blocks.slice(index).reduce((sum, block) => sum + block.minutes, 0);
  const first = blocks.slice(index, index + 2).flatMap((block) => ('step' in block ? steps.filter((step) => step.id === block.step) : []));
  return { blocks, index, kept: !!kept, text: kept ? `Go on: ${nameOf(blocks[index], steps, songs)}` : 'Start', minutes: Math.max(1, Math.round(left)), first };
}

/** The sessions of this week. One that was left counts already when it would count if it ended now. */
export function thisWeek(lessons: Lessons, progress: Progress, now: number): number {
  const kept = keptDay(lessons, now);
  const sessions = kept && counts(kept) ? [...progress.sessions, { at: kept.at, step: '', minutes: 0, long: true }] : progress.sessions;
  return sessionsThisWeek({ ...progress, sessions }, now);
}

export function BeginButton({ session: { text, minutes, kept, first }, onClick }: { session: Waiting; onClick: () => void }) {
  // A session that was left may go on at a page with a drawing that moves. Its movement is fetched while the button
  // waits, so that the drawing moves from its first moment and the two still ones do not show for a blink.
  useEffect(() => wantMoves(first), [first.map((step) => step.id).join()]);
  return (
    <button type="button" className={`bp-main${kept ? ' kept' : ''}${text.length > 24 ? ' long' : ''}`} data-do="start" onClick={onClick}>
      <PlayIcon size={42} /><span>{text}</span><small>{minutes} {minutes === 1 ? 'minute' : 'minutes'}</small>
    </button>
  );
}
