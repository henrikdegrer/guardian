// The songs that come with the app. The file is built from tools/melodies by tools/melodies/build.py.
import data from '../data/library.json';
import type { Library, Shelf, Song } from '../types';

export const library = data as unknown as Library;

export const SHELVES: { id: Shelf; label: string }[] = [
  { id: 'mine', label: 'My songs' },
  { id: 'xmas', label: 'Christmas' },
  { id: 'famous', label: 'Famous' },
];

/** The songs on a shelf. Imported songs come first on My songs. */
export function shelfSongs(shelf: Shelf, imported: Song[]): Song[] {
  const builtIn = library.songs.filter((song) => song.shelf === shelf);
  return shelf === 'mine' ? [...imported, ...builtIn] : builtIn;
}

/** What kind of part the song has, for the list and the buttons. */
export function partOf(song: Song): 'melody' | 'riff' | 'picking' | 'chords' {
  if (song.tab.length === 0) return 'chords';
  if (/picking pattern/.test(song.meta)) return 'picking';
  if (/riff/i.test(song.meta)) return 'riff';
  return 'melody';
}
