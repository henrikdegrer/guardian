// Some chords can be fingered in more than one way. The player says once which way is theirs, and every chord box, text and
// sound uses it from then on. The shapes are named after the chord, like "A 1-2-3".
import type { Shape } from '../types';
import { library } from './library';
import { read, write } from './store';

const KEY = 'guitair.fingers';

function load(): Record<string, string> {
  try {
    const kept: unknown = JSON.parse(read(KEY) || '{}');
    if (typeof kept !== 'object' || kept === null) return {};
    return Object.fromEntries(Object.entries(kept).filter((entry): entry is [string, string] => typeof entry[1] === 'string' && entry[1] in library.shapes));
  } catch {
    return {};
  }
}

let chosen = load();

/** The chord a shape belongs to: "A 1-2-3" is an A. */
export const chordOf = (shape: string) => shape.split(' ')[0];

/** Chords that are another chord with one finger more or less. They are fingered as the player fingers that one, so nobody chooses them. */
const FOLLOWS: Record<string, Record<string, string>> = { 'A 1-2-3': { Asus4: 'Asus4 1-2-4', Asus2: 'Asus2 1-2' } };
const following = (): Record<string, string> => Object.assign({}, ...Object.values(chosen).map((shape) => FOLLOWS[shape] ?? {}));

/** The name of the shape the player uses for a chord. */
export const fingering = (chord: string): string => chosen[chord] ?? following()[chord] ?? chord;

/** The shapes the player has chosen in place of the usual ones, for the backup. */
export const chosenShapes = (): string[] => Object.values(chosen).filter((shape) => shape !== chordOf(shape));

export function chooseFingering(shape: string) {
  chosen = { ...chosen, [chordOf(shape)]: shape };
  write(KEY, JSON.stringify(chosen));
}

/** All the shapes, with the player's own fingerings in the place of the usual ones. */
export const shapesNow = (): Record<string, Shape> =>
  ({ ...library.shapes, ...Object.fromEntries(Object.entries({ ...following(), ...chosen }).map(([chord, shape]) => [chord, library.shapes[shape]])) });
