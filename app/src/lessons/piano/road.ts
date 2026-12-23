// The road for the piano, from the first note to a set of songs with both hands. The order, the words and the exercises
// are our own. The ideas behind them come from teachers who are named in every step.
import type { Step } from '../types';
import { part1 } from './part1';
import { part2 } from './part2';
import { part3 } from './part3';
import { part4 } from './part4';

export const steps: Step[] = [...part1, ...part2, ...part3, ...part4];
