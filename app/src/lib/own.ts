// The player's own songs, from sheets that were read for the guitar or for the piano. Both are kept in one list.
import type { PianoSong } from '../piano';
import { toPianoSong } from '../piano/sheet';
import type { Song } from '../types';
import { toSong } from './sheet';

export type OwnSong = Song | PianoSong;

export const isForPiano = (song: OwnSong): song is PianoSong => 'tune' in song;

/** A song from storage or from a backup file. Anything that is not a song gives null. */
export const toOwnSong = (value: unknown): OwnSong | null => toSong(value) ?? toPianoSong(value);
