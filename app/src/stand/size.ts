// How large the music is on the stand, the same for all pieces of one instrument: so many steps smaller than the largest size.
import { read, write } from '../lib/store';
import type { Instrument } from '../music/piece';

const key = (instrument: Instrument) => `guitair.size.${instrument}`;

export const loadSize = (instrument: Instrument) => Math.max(0, Math.floor(Number(read(key(instrument))) || 0));
export const saveSize = (instrument: Instrument, steps: number) => write(key(instrument), String(steps));
