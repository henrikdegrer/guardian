// Words and small parts that more than one screen uses.
import { GuitarIcon, PianoIcon } from '../kit/icons';
import type { AnyPiece, Instrument } from '../kit/piece';
import { groupsOf } from '../kit/songs';

const WORDS = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];
/** With a capital at the start. */
export const large = (text: string) => text.replace(/^./, (c) => c.toUpperCase());
/** "One of three this week" */
export const ofWeek = (done: number, goal: number) => large(done >= goal ? `all ${WORDS[goal] ?? goal} this week` : `${WORDS[done] ?? done} of ${WORDS[goal] ?? goal} this week`);

/** One dot for every session of the week. */
export const Week = ({ done, goal }: { done: number; goal: number }) => <span className="week" aria-hidden="true">{Array.from({ length: Math.max(goal, done) }, (_, i) => <i key={i} className={i < done ? 'on' : ''} />)}</span>;

export const InstrumentSign = ({ instrument, size = 40 }: { instrument: Instrument; size?: number }) => (instrument === 'guitar' ? <GuitarIcon size={size} /> : <PianoIcon size={size} />);

/** The song after this one in its group. */
export function nextSong(piece: AnyPiece): AnyPiece {
  const group = groupsOf(piece.instrument).find((g) => g.songs.some((s) => s.id === piece.id)) ?? groupsOf(piece.instrument)[0];
  const at = group.songs.findIndex((s) => s.id === piece.id);
  return group.songs[(at + 1) % group.songs.length];
}

/** Goes closer to the hand in the pictures of the lessons, where they are shown small or in a low band. */
export const closer = (svg: string) => svg.replace('viewBox="0 0 480 320"', 'viewBox="0 112 480 208"').replace('viewBox="0 0 400 300"', 'viewBox="40 106 320 190"');
