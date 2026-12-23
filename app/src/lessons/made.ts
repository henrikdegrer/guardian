// Exercises as pieces of music, so that they are shown and played by the same parts as the songs.
import { guitarPiece, type AnyPiece, type GuitarPiece } from '../music/piece';
import { rungsTo } from '../lib/strum';
import type { Note, Song } from '../types';
import { pianoEntry } from './piano/songs';
import { simplified } from './songs';
import type { Exercise, StepSong } from './types';

const bare = (beats: number, tempo: number, chords: string[], tab: Note[][] = []): Song =>
  ({ id: 'exercise', title: '', meta: '', shelf: 'mine', beats, tempo, strum: '', chords, pick: [], tab });

/** One bar of strumming, or one bar for each chord. Without chords the strings are muted, and with `string` it is that open string alone. */
export function strumPiece({ marks, beats, chords, string, from }: Extract<Exercise, { kind: 'strum' }>): GuitarPiece {
  if (string) {
    const long = beats / marks.length;
    return guitarPiece(bare(beats, from, [''], [[...marks].map((mark): Note => (mark === '-' ? [0, 0, '', long] : [string, 0, '', long]))]));
  }
  return guitarPiece(bare(beats, from, chords ?? ['E']), { strum: chords ? marks : marks.replace(/[DUdu]/g, 'X') });
}

/** Only the beats. */
export const clickPiece = ({ beats, tempo }: { beats: number; tempo: number }): GuitarPiece => guitarPiece(bare(beats, tempo, ['E']));

/** A song the way a step plays it. Without a strum of its own there is one stroke in a bar, and a second one where the chord changes in the middle. */
export const entryPiece = (song: Song, entry: StepSong): AnyPiece => (song.piano ? pianoEntry(song.piano, entry) : guitarPiece(simplified(song, entry), { strum: entry.strum ?? rungsTo(song.beats)[0], mine: entry.mine, both: entry.both }));
