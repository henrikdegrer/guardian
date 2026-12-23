// Everything the user owns stays on this device: imported songs in IndexedDB, settings in localStorage.
import type { Song } from '../types';
import { table } from './db';
import { toSong } from './sheet';

const run = table('guitair', 'songs', { keyPath: 'id' });

/** The stored songs, newest first. Anything in the store that is not a song is left out. */
export async function loadSongs(): Promise<Song[]> {
  const stored = (await run<unknown[]>('readonly', (store) => store.getAll())) ?? [];
  const songs = stored.map(toSong).filter((song): song is Song => song !== null);
  return songs.sort((a, b) => (b.addedAt ?? 0) - (a.addedAt ?? 0));
}

/** Saves songs; one that is already stored under the same id is replaced. */
export const saveSongs = (songs: Song[]) =>
  run('readwrite', (store) => {
    songs.forEach((song) => store.put(song));
    return null;
  }).then(() => undefined);

export const saveSong = (song: Song) => saveSongs([song]);
export const deleteSong = (id: string) => run('readwrite', (store) => store.delete(id)).then(() => undefined);
export const clearSongs = () => run('readwrite', (store) => store.clear()).then(() => undefined);

/** Asks the browser not to clear the songs when it tidies up. Returns whether it agreed. */
export async function keepStorage(): Promise<boolean> {
  try {
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

export async function storageIsKept(): Promise<boolean> {
  try {
    return await navigator.storage.persisted();
  } catch {
    return false;
  }
}

export interface Settings {
  apiKey: string;
  model: string;
}

export function read(key: string): string {
  try {
    return window.localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

export function write(key: string, value: string) {
  try {
    if (value) window.localStorage.setItem(key, value);
    else window.localStorage.removeItem(key);
  } catch {
    // private browsing: the setting lasts until the page closes
  }
}

/** Whether what is written stays. A browser in private mode or a full device may say no. */
export function canWrite(): boolean {
  try {
    window.localStorage.setItem('guitair.test', '1');
    window.localStorage.removeItem('guitair.test');
    return true;
  } catch {
    return false;
  }
}

export const loadSettings = (): Settings => ({ apiKey: read('guitair.apiKey'), model: read('guitair.model') });

export function saveSettings(settings: Settings) {
  write('guitair.apiKey', settings.apiKey);
  write('guitair.model', settings.model);
}
