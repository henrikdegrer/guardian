// The drawings that come as a pair: a wrong way and a right way of the same thing. Every pair has its movement in a file of
// its own and nothing else has one, so these files are the list of the pairs: a new one is known here by itself.
import type { Move } from './moving';

// The files are fetched when a page shows their pair. The build names them all to the service worker, so they are on the
// device with the rest of the app.
const FILES = import.meta.glob<Move>('../art/moves/*.json', { import: 'default' });

/** What fetches the movement of a pair. Undefined when there is no pair of this name. */
export const movementOf = (name: string): (() => Promise<Move>) | undefined => FILES[`../art/moves/${name}.json`];
