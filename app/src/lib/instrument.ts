// Guitar or piano: one of them at a time. The app remembers the choice, and everything that is stored about playing is
// kept for each instrument by itself.
import type { Instrument } from '../music/piece';
import { read, write } from './store';

const KEY = 'guitair.instrument';

export const INSTRUMENTS: Instrument[] = ['guitar', 'piano'];
export const otherThan = (instrument: Instrument): Instrument => (instrument === 'guitar' ? 'piano' : 'guitar');

export const loadChoice = (): Instrument => (read(KEY) === 'piano' ? 'piano' : 'guitar');
export const saveChoice = (instrument: Instrument) => write(KEY, instrument);

/** The guitar came first, so its names in the storage have no ending. They must not change, or players lose their place. */
export const keyFor = (name: string, instrument: Instrument): string => (instrument === 'piano' ? `${name}.piano` : name);
