// In this draft the music starts by itself after a rest. An iPad, however, only lets a tap switch the sound on, and the
// piano's recordings take a moment to load. So the taps that lead to music do both, long before the first note is due.
import { Band } from '../kit/band';
import type { Instrument } from '../kit/piece';

const band = new Band();
/** Call it from a tap. It plays nothing. */
export const wake = (instrument: Instrument) => void band.tap(instrument, []);
