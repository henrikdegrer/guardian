// The sheet that is being added: its pages, and Claude's answer until the song is saved. Both are kept on this device,
// because the browser may restart the app in the background: a photo taken here is not in Photos, and a read costs money.
import type { ReadResult } from './claude';
import { table } from './db';
import { Sheet } from './sheet';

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

/** Keeps an answer that waits to be checked; null when it was saved or thrown away. */
export const keepAnswer = (answer: ReadResult | null) => put('answer', answer);

export async function loadAnswer(): Promise<ReadResult | null> {
  const stored = (await get('answer')) as Partial<ReadResult> | null | undefined;
  const sheet = Sheet.safeParse(stored?.sheet);
  if (!stored || !sheet.success || typeof stored.model !== 'string' || typeof stored.usage?.input !== 'number' || typeof stored.usage.output !== 'number') return null;
  return { sheet: sheet.data, model: stored.model, usage: stored.usage };
}
