// The pages of the sheet that is being added, in reading order.
import { useEffect, useRef, useState } from 'react';
import { keepPages, loadPages } from './draft';
import { MAX_PAGES, fitsInOneRequest, openPage, toPage, turnPage, type SheetPage } from './files';

/** A photo from the camera is always called image.jpg, which would tell the player nothing. */
const called = (file: File) => (file.name === 'image.jpg' ? 'The photo' : file.name);

/**
 * Keeps the pages, also when the app is closed and opened again. Pictures are prepared one at a time, in the order
 * they were asked for: that keeps the pages in order when two photos follow each other quickly, and only one big
 * photo in memory.
 */
export function useSheetPages() {
  const [pages, setPages] = useState<SheetPage[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [waiting, setWaiting] = useState(0);
  const [troubles, setTroubles] = useState<string[]>([]);
  // The work in the queue needs the pages as they are when its turn comes, not as they were when it was asked for.
  const latest = useRef<SheetPage[]>([]);
  const queue = useRef<Promise<void> | null>(null);

  const change = (next: SheetPage[]) => {
    latest.current = next;
    setPages(next);
    void keepPages(next);
  };
  const report = (text: string) => setTroubles((list) => (list.includes(text) ? list : [...list, text]));

  /** Puts a job at the end of the queue. The first job of all brings back the pages from last time. */
  const later = (job?: () => Promise<void>) => {
    queue.current ??= loadPages().then((stored) => {
      latest.current = stored.map(toPage); // they are stored already, so they are not written again
      setPages(latest.current);
      setLoaded(true);
    });
    if (!job) return;
    setWaiting((n) => n + 1);
    queue.current = queue.current.then(job).finally(() => setWaiting((n) => n - 1));
  };
  useEffect(() => later(), []);

  const addOne = async (file: File) => {
    if (latest.current.length >= MAX_PAGES) {
      report(`Only ${MAX_PAGES} pages fit in one go. Add a longer song in two parts.`);
      return;
    }
    try {
      const page = await openPage(file);
      const next = [...latest.current, page];
      if (fitsInOneRequest(next)) change(next);
      else report(`${called(file)} is too big to send${next.length > 1 ? ' with the other pages' : ''}. Use a photo or a screenshot of the one page.`);
    } catch (error) {
      report(`${called(file)}: ${error instanceof Error ? error.message : 'This file could not be opened.'}`);
    }
  };

  const turnOne = async (id: number) => {
    const page = latest.current.find((p) => p.id === id);
    if (!page) return;
    try {
      const turned = await turnPage(page);
      change(latest.current.map((p) => (p.id === id ? turned : p)));
    } catch (error) {
      report(error instanceof Error ? error.message : 'This picture could not be turned.');
    }
  };

  return {
    pages,
    /** The pages from last time are back, if there were any. */
    loaded,
    /** True while a picture is being prepared. */
    busy: waiting > 0,
    /** What went wrong with the pages that were added last, ready to show. */
    troubles,
    add: (files: File[]) => {
      setTroubles([]);
      for (const file of files) later(() => addOne(file));
    },
    /** Turns a page a quarter clockwise. */
    turn: (id: number) => later(() => turnOne(id)),
    /** Moves a page one place towards the front. */
    moveUp: (id: number) => {
      const at = latest.current.findIndex((p) => p.id === id);
      if (at < 1) return;
      const next = [...latest.current];
      [next[at - 1], next[at]] = [next[at], next[at - 1]];
      change(next);
    },
    remove: (id: number) => {
      setTroubles([]);
      change(latest.current.filter((p) => p.id !== id));
    },
    clear: () => {
      setTroubles([]);
      later(async () => change([])); // in turn: the pages from last time may still be on their way
    },
  };
}
