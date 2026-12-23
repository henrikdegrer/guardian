// What stands on a lit key: the finger, or the name of the note where nobody can say the finger. The songs print a
// finger only where it helps, as printed music does. The others follow from the last printed one for as long as the
// hand stays over its five keys.
import type { AnyPiece, PianoPiece, Sound } from '../kit/piece';

/** The names of the notes, one for each pitch. */
export interface Named extends Sound { names?: string[] }

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const NATURAL = [0, 2, 4, 5, 7, 9, 11];
const FLAT_KEYS = new Set(['F', 'Bb', 'Dm', 'Gm']);
/** The leading note of a minor key is a raised note, also in keys with flats. */
const RAISED: Record<string, number> = { Dm: 1, Gm: 6, Am: 8, Em: 3 };
const SHARP = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];
const FLAT = [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6];

const nameOf = (letter: number, pitch: number) => {
  const off = ((pitch - NATURAL[letter] + 18) % 12) - 6;
  return LETTERS[letter] + (off > 0 ? '#' : off < 0 ? 'b' : '');
};
/** The letter a note is written with in a key. */
const letterIn = (key: string, pitch: number) => (FLAT_KEYS.has(key) && RAISED[key] !== pitch % 12 ? FLAT : SHARP)[pitch % 12];
/** The letter a note is written with in a chord: two letters up for a third, four for a fifth. */
const letterOf = (chord: string, pitch: number) => {
  const root = LETTERS.indexOf(chord[0]);
  const low = NATURAL[root] + (chord[1] === '#' ? 1 : chord[1] === 'b' ? -1 : 0);
  return (root + [0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 6, 6][(pitch - low + 24) % 12]) % 7;
};

/** The same piece, with a finger or a name for every note of the piano. */
export function fingered(piece: AnyPiece): AnyPiece {
  if (piece.instrument === 'guitar') return piece;
  return { ...piece, sounds: (view, level) => (piece.song.chart ? byChord(piece, piece.sounds(view, level)) : byHand(piece, piece.sounds(view, level))) };
}

function byChord(piece: PianoPiece, sounds: Sound[]): Named[] {
  return sounds.map((s) => {
    const chords = piece.harmony[s.bar];
    const chord = chords[Math.min(chords.length - 1, Math.floor(((s.at - s.bar * piece.beats) * chords.length) / piece.beats + 0.01))];
    return { ...s, names: s.pitches.map((p) => nameOf(letterOf(chord, p), p)) };
  });
}

function byHand(piece: PianoPiece, sounds: Sound[]): Named[] {
  const { key } = piece.song;
  const place = (pitch: number) => Math.floor(pitch / 12) * 7 + letterIn(key, pitch);
  const right = sounds.filter((s) => s.hand === 'r' && s.pitches.length === 1);
  const places = right.map((s) => place(s.pitches[0]));
  // Where the thumb lies. A tune of five keys without any printed finger begins with the hand over all of them.
  let thumb = !right.some((s) => s.finger) && Math.max(...places) - Math.min(...places) < 5 ? Math.min(...places) : null;
  const known = new Map<string, number>();
  right.forEach((s, i) => {
    if (s.finger) thumb = places[i] - s.finger + 1;
    const finger = thumb === null ? 0 : places[i] - thumb + 1;
    if (finger >= 1 && finger <= 5) known.set(s.id, finger);
    else thumb = null;
  });
  return sounds.map((s) => {
    const finger = known.get(s.id);
    return { ...s, ...(finger && { finger, fingers: [finger] }), names: s.pitches.map((p) => nameOf(letterIn(key, p), p)) };
  });
}

