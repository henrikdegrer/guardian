// The road for the piano, from the first note to a set of songs with both hands. The order, the words and the exercises
// are our own. The ideas behind them come from teachers who are named in every step.
import type { Step } from '../types';
import { part1 } from './part1';
import { part2 } from './part2';
import { part3 } from './part3';
import { part4 } from './part4';

/**
 * A row of finger numbers, like "3 5 1 2", is one bar for the eye, and what stands in quotes with a hyphen, like “mo-bi-le” or
 * “two-and”, is said in one go. The page must not break them at the end of a line.
 */
const inOnePiece = (text: string) => text
  .replace(/\b[1-5](?: [1-5])+\b/g, (row) => row.replaceAll(' ', '\u00a0'))
  .replace(/“[^”]*”/g, (said) => said.replace(/(\p{L})-(?=\p{L})/gu, '$1\u2011'));

/** A step in which the words of its check, its cards and mistakes, and those beside its exercises and songs are kept in one piece like this. */
const printed = (step: Step): Step => ({
  ...step,
  check: { ...step.check, task: inOnePiece(step.check.task), ...(step.check.first && { first: inOnePiece(step.check.first) }) },
  points: step.points.map((point) => ({ ...point, text: inOnePiece(point.text) })),
  mistakes: step.mistakes.map((one) => ({ ...one, notice: inOnePiece(one.notice), fix: inOnePiece(one.fix) })),
  drills: step.drills.map((drill) => ({ ...drill, how: inOnePiece(drill.how) })),
  songs: step.songs.map((entry) => ({ ...entry, how: inOnePiece(entry.how) })),
});

export const steps: Step[] = [...part1, ...part2, ...part3, ...part4].map(printed);
