// What can be read of a step: its cards and its common mistakes, as one row of pages. Only the words, so that they can be checked.
import type { Step } from '../lessons/types';

export type Kind = 'card' | 'mistake';

export interface ReadPage {
  kind: Kind;
  /** Which card or which mistake of the step. */
  nth: number;
  title: string;
  /** The small line above the title, after the number of the step. */
  small: string;
}

/** First the cards, then the mistakes. */
export function pagesOf({ points, mistakes }: Pick<Step, 'points' | 'mistakes'>): ReadPage[] {
  return [
    ...points.map(({ title }, nth): ReadPage => ({ kind: 'card', nth, title, small: points.length > 1 ? `card ${nth + 1} of ${points.length}` : 'the card' })),
    // A mistake is written as a sentence. As a title it has no full stop, as in a session.
    ...mistakes.map(({ mistake }, nth): ReadPage => ({ kind: 'mistake', nth, title: mistake.replace(/[.]$/, ''), small: `a common mistake${mistakes.length > 1 ? `, ${nth + 1} of ${mistakes.length}` : ''}` })),
  ];
}

/** The chips in the box of a step on the Road. Each opens the first page of its kind. */
export function readChips({ points, mistakes }: Pick<Step, 'points' | 'mistakes'>): { kind: Kind; text: string }[] {
  return [
    ...(points.length ? [{ kind: 'card' as const, text: points.length > 1 ? `The ${points.length} cards` : 'The card' }] : []),
    ...(mistakes.length ? [{ kind: 'mistake' as const, text: `${mistakes.length} common ${mistakes.length > 1 ? 'mistakes' : 'mistake'}` }] : []),
  ];
}
