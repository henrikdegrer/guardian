// White keys as numbers, so that a hand can be shown as five keys that lie next to each other.
const STEP = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];
const WHITE = [0, 2, 4, 5, 7, 9, 11];
const NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];

/** The number of the white key a note lies on, or just above. */
export const whiteOf = (midi: number) => Math.floor(midi / 12) * 7 + STEP[midi % 12];
export const midiOf = (white: number) => Math.floor(white / 7) * 12 + WHITE[white % 7];
export const isBlack = (midi: number) => [1, 3, 6, 8, 10].includes(midi % 12);
export const noteName = (midi: number) => NAMES[midi % 12];
