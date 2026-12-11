// Everything the user owns stays on this device: imported songs in IndexedDB, settings in localStorage.
import type { Shelf, Song } from '../types';
import { toSong } from './sheet';

const DB_NAME = 'guitair';
const STORE = 'songs';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('The song store could not be opened.'));
  });
}

function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T> | null): Promise<T | undefined> {
  return open().then(
    (db) =>
      new Promise<T | undefined>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const request = work(tx.objectStore(STORE));
        tx.oncomplete = () => {
          db.close();
          resolve(request ? request.result : undefined);
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error ?? new Error('The song store could not be written.'));
        };
      }),
  );
}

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

function read(key: string): string {
  try {
    return window.localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

function write(key: string, value: string) {
  try {
    if (value) window.localStorage.setItem(key, value);
    else window.localStorage.removeItem(key);
  } catch {
    // private browsing: the setting lasts until the page closes
  }
}

export const loadSettings = (): Settings => ({ apiKey: read('guitair.apiKey'), model: read('guitair.model') });

export function saveSettings(settings: Settings) {
  write('guitair.apiKey', settings.apiKey);
  write('guitair.model', settings.model);
}

/** Where the player was on the Songs screen: the list and the song chosen on each list. */
export interface Place {
  shelf: Shelf;
  chosen: Partial<Record<Shelf, string>>;
}

const SHELF_IDS: Shelf[] = ['mine', 'xmas', 'famous'];

export function loadPlace(): Place {
  // In November and December the app opens on the Christmas songs.
  const fallback: Place = { shelf: new Date().getMonth() >= 10 ? 'xmas' : 'mine', chosen: {} };
  try {
    const stored = JSON.parse(read('guitair.place') || 'null') as Partial<Place> | null;
    if (!stored || !SHELF_IDS.includes(stored.shelf as Shelf)) return fallback;
    const chosen: Place['chosen'] = {};
    for (const shelf of SHELF_IDS) {
      const id = stored.chosen?.[shelf];
      if (typeof id === 'string') chosen[shelf] = id;
    }
    return { shelf: stored.shelf as Shelf, chosen };
  } catch {
    return fallback;
  }
}

export const savePlace = (place: Place) => write('guitair.place', JSON.stringify(place));
