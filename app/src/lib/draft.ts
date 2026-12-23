// The sheet that is being added: its pages, and Claude's answer until the song is saved. Both are kept on this device,
// because the browser may restart the app in the background: a photo taken here is not in Photos, and a read costs money.
import type { Instrument } from '../music/piece';
import { PianoSheet, toPianoSong } from '../piano/sheet';
import type { ReadResult } from './claude';
import { table } from './db';
import type { OwnSong } from './own';
import { Sheet, toSong } from './sheet';

/** A page as it is stored: what is sent to Claude, and its name. */
export interface StoredPage {
  name: string;
  kind: 'pdf' | 'image';
  mediaType: 'application/pdf' | 'image/jpeg' | 'image/png';
  data: string;
}

const run = table('guitair-draft', 'parts');

// The draft is a safety net. If the device will not store it, the work goes on without one.
const put = (part: string, value: unknown) => run('readwrite', (store) => store.put(value, part)).then(() => undefined, () => undefined);
const get = (part: string) => run<unknown>('readonly', (store) => store.get(part)).catch(() => undefined);

const isPage = (value: unknown): value is StoredPage => {
  const page = value as Partial<StoredPage> | null;
  return !!page && typeof page.name === 'string' && typeof page.data === 'string' && !!page.data && (page.kind === 'pdf' || page.kind === 'image') && typeof page.mediaType === 'string';
};

export const keepPages = (pages: StoredPage[]) => put('pages', pages.map(({ name, kind, mediaType, data }) => ({ name, kind, mediaType, data })));

export async function loadPages(): Promise<StoredPage[]> {
  const stored = await get('pages');
  return Array.isArray(stored) ? stored.filter(isPage) : [];
}

/** Keeps the note for Claude that belongs to these pages. */
export const keepHint = (hint: string) => put('hint', hint);

export async function loadHint(): Promise<string> {
  const stored = await get('hint');
  return typeof stored === 'string' ? stored : '';
}

/** Keeps the instrument these pages are for; null when the player has not chosen one. */
export const keepInstrument = (instrument: Instrument | null) => put('instrument', instrument);

export async function loadInstrument(): Promise<Instrument | null> {
  const stored = await get('instrument');
  return stored === 'guitar' || stored === 'piano' ? stored : null;
}

/** An answer that waits to be checked, with the song made from it as the player has corrected it so far. */
export type Waiting = ReadResult & { song?: OwnSong };

/** Keeps an answer that waits to be checked; null when it was saved or thrown away. */
export const keepAnswer = (answer: Waiting | null) => put('answer', answer);

export async function loadAnswer(): Promise<Waiting | null> {
  const stored = (await get('answer')) as Partial<Waiting> | null | undefined;
  if (!stored || typeof stored.model !== 'string' || typeof stored.usage?.input !== 'number' || typeof stored.usage.output !== 'number') return null;
  const { model, usage } = stored;
  if (stored.instrument === 'piano') {
    const sheet = PianoSheet.safeParse(stored.sheet);
    return sheet.success ? { instrument: 'piano', sheet: sheet.data, model, usage, song: toPianoSong(stored.song) ?? undefined } : null;
  }
  // An answer without an instrument is from the time when there was only the guitar.
  const sheet = Sheet.safeParse(stored.sheet);
  return sheet.success ? { instrument: 'guitar', sheet: sheet.data, model, usage, song: toSong(stored.song) ?? undefined } : null;
}
