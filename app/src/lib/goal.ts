// How many sessions make a good week. The player chooses it for each instrument, because the two are not played equally often.
import type { Instrument } from '../music/piece';
import { keyFor } from './instrument';
import { read, write } from './store';

const KEY = 'guitair.goal';
export const GOALS = [2, 3, 4, 5];
/** What counts while the player has chosen nothing. */
const USUAL: Record<Instrument, number> = { guitar: 3, piano: 4 };

const toGoal = (value: unknown): number | undefined => GOALS.find((goal) => goal === value);
/** The number the player chose, or undefined. A damaged one is none. */
const chosenGoal = (instrument: Instrument): number | undefined => GOALS.find((goal) => String(goal) === read(keyFor(KEY, instrument)));

export const goalFor = (instrument: Instrument): number => chosenGoal(instrument) ?? USUAL[instrument];
export const saveGoal = (goal: number, instrument: Instrument) => write(keyFor(KEY, instrument), String(goal));

/** The number of a backup. What was chosen on this device stays, and the usual number is no choice. */
export function restoreGoal(value: unknown, instrument: Instrument) {
  const goal = toGoal(value);
  if (goal && goal !== USUAL[instrument] && !chosenGoal(instrument)) saveGoal(goal, instrument);
}
