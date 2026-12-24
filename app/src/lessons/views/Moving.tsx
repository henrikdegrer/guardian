// One drawing that moves from the wrong way to the right way, in place of the two still ones: the wrong way stands, it
// changes into the right way, that stands longer, and it begins again. After three rounds it rests on the right way.
// What moves and how is in ../moving.ts; here it is put on the page and kept running, on one clock.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { CheckIcon, CloseIcon } from '../../music/icons';
import { FROM_RIGHT, TIMES, WAYS, between, drawn, glides, mixes, momentAt, seenAt, strength, type Move, type Phase } from '../moving';

// Each movement is a file of its own, fetched when a page shows its pair. The build names them all to the service worker,
// so they are on the device with the rest of the app.
const FILES = import.meta.glob<Move>('../../art/moves/*.json', { import: 'default' });
const here = new Map<string, Move>();
const coming = new Map<string, Promise<void>>();

function fetchMove(name: string): Promise<void> {
  const file = FILES[`../../art/moves/${name}.json`];
  if (!file) return Promise.resolve();
  // One that did not come is asked for again by the next page that wants it.
  if (!coming.has(name)) coming.set(name, file().then((move) => { here.set(name, move); }, () => { coming.delete(name); }));
  return coming.get(name)!;
}

const CALM = '(prefers-reduced-motion: reduce)';

/**
 * The pairs with a movement among the pictures in `shown`. `shown` is anything a page takes its pictures from (a card, a
 * mistake, an exercise, a list of them): every picture in it that names one pair alone counts.
 */
export function movesIn(shown: unknown): string[] {
  if (!shown || typeof shown !== 'object') return [];
  if (Array.isArray(shown)) return shown.flatMap(movesIn);
  const art = [(shown as { art?: unknown }).art].flat();
  const own = art.length === 1 && typeof art[0] === 'string' && FILES[`../../art/moves/${art[0]}.json`] ? [art[0]] : [];
  return [...own, ...Object.values(shown).flatMap(movesIn)];
}

/**
 * Fetches the movements of these pairs before their page is there: the page before it asks for them, so that a pair moves
 * from its first moment and the two still drawings do not show for the blink the file takes. Nothing is fetched while the
 * device asks for less motion.
 */
export function wantMoves(names: string[]): void {
  if (window.matchMedia(CALM).matches) return;
  for (const name of names) void fetchMove(name);
}

/** The movement of a pair, as soon as it is there. Without a name, before it has come, and when it does not come: none. */
export function useMove(name: string | undefined): Move | undefined {
  const [, again] = useState(0);
  useEffect(() => {
    if (!name || here.has(name)) return;
    let wanted = true;
    void fetchMove(name).then(() => { if (wanted) again((n) => n + 1); });
    return () => { wanted = false; };
  }, [name]);
  return name ? here.get(name) : undefined;
}

/** The player asked the device for less motion. */
export function useCalm(): boolean {
  const [calm, setCalm] = useState(() => window.matchMedia(CALM).matches);
  useEffect(() => {
    const asked = window.matchMedia(CALM);
    const change = () => setCalm(asked.matches);
    asked.addEventListener('change', change);
    return () => asked.removeEventListener('change', change);
  }, []);
  return calm;
}

/**
 * Can this browser add two pictures up (see `sheets` in ../moving.ts)? Every browser of the last years can. One that cannot
 * gets the dissolve in which the right way comes in over the wrong way.
 */
const ADDS = typeof CSS !== 'undefined' && CSS.supports('mix-blend-mode', 'plus-lighter');

/**
 * Where the drawing lies in its room, in CSS pixels: on whole pixels of the screen, and so many of them wide that its
 * height is whole too. The room is as large as one of the two still drawings, and that is seldom a whole number (a third
 * of a pixel is common). The sheets of the drawing are pictures of their own for the screen, and a picture that begins or
 * ends between two pixels is cut at its rim or painted a shade softer than the still drawing. So the drawing is up to four
 * pixels of the screen smaller than its room, and stands in the middle of it.
 */
function usePlace(room: RefObject<HTMLElement | null>): { left: number; top: number; width: number; height: number } | null {
  const [place, setPlace] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const measure = () => {
    if (!room.current) return;
    const dots = window.devicePixelRatio || 1;
    const box = room.current.getBoundingClientRect();
    const [left, top] = [box.left * dots, box.top * dots];
    // The first and the last whole pixel inside the room.
    const [x, y] = [Math.ceil(left - 0.01), Math.ceil(top - 0.01)];
    const [wide, high] = [Math.floor(left + box.width * dots + 0.01) - x, Math.floor(top + box.height * dots + 0.01) - y];
    const width = Math.floor(Math.min(wide, (high * 4) / 3) / 4) * 4;
    if (width < 4) return;
    const height = (width * 3) / 4;
    const next = { left: (x + Math.floor((wide - width) / 2) - left) / dots, top: (y + Math.floor((high - height) / 2) - top) / dots, width: width / dots, height: height / dots };
    setPlace((was) => (was && (Object.keys(next) as (keyof typeof next)[]).every((key) => Math.abs(was[key] - next[key]) < 0.001) ? was : next));
  };
  // After every drawing of the figure: the page may have given it another place. And when the window changes.
  useLayoutEffect(measure);
  useEffect(() => {
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);
  return place;
}

type Side = 'bad' | 'good';
interface Told { phase: Phase; resting: boolean }

/**
 * Keeps a drawing on the page moving. Time is counted only in frames of the page, so it stands still while the page is not
 * shown, and nothing is left running when it is held, at rest or gone.
 */
function run(art: Element, move: Move, tell: (told: Told) => void) {
  const ways = WAYS.map((way) => ({ way, groups: [...art.querySelectorAll(`[data-m=${way}]`)] }));
  const gliding = glides(move.parts).map((glide, i) => ({ glide, el: art.querySelectorAll('[data-m=glide]')[i] }));
  const bodies = [...art.querySelectorAll('[data-m=frames]')].map((group) => [...group.children]);
  const crosses = [...art.querySelectorAll('[data-m=cross]')];
  const put = (el: Element, name: string, value: string | null) => (value === null ? el.removeAttribute(name) : el.setAttribute(name, value));
  let seen = seenAt(move, 0, ADDS);
  /** Puts the page where the change has come so far. Only what differs from the last time is touched. */
  const show = (at: number, all = false) => {
    const now = seenAt(move, at, ADDS);
    for (const { way, groups } of ways) {
      if (!all && now[way] === seen[way]) continue;
      const { display, opacity } = strength(now[way]);
      for (const el of groups) { put(el, 'display', display); put(el, 'opacity', opacity); }
    }
    if (all || mixes(now, ADDS) !== mixes(seen, ADDS)) for (const el of crosses) put(el, 'data-mix', mixes(now, ADDS) ? '' : null);
    if (all || now.glide !== seen.glide) for (const { glide, el } of gliding) for (const [name, to] of Object.entries(glide.to)) el.setAttribute(name, between(glide.attrs[name], to, now.glide));
    if (all || now.frame !== seen.frame) for (const pictures of bodies) pictures.forEach((picture, i) => put(picture, 'display', i === now.frame ? null : 'none'));
    seen = now;
  };

  let ran = 0;
  let last = 0;
  let frame = 0;
  let running = false;
  const step = () => {
    const now = performance.now();
    ran += now - last;
    last = now;
    const moment = momentAt(ran);
    show(moment.at);
    tell({ phase: moment.phase, resting: moment.done });
    running = !moment.done;
    frame = running ? requestAnimationFrame(step) : 0;
  };
  const wait = () => { if (frame) cancelAnimationFrame(frame); frame = 0; };
  const go = () => { wait(); if (running && !document.hidden) { last = performance.now(); frame = requestAnimationFrame(step); } };
  document.addEventListener('visibilitychange', go);
  show(0, true);

  return {
    /** Runs on from a point of its time. */
    from: (ms: number) => { ran = ms; running = true; const moment = momentAt(ms); show(moment.at); tell({ phase: moment.phase, resting: false }); go(); },
    /** Stands still on one way. */
    hold: (way: Side) => { running = false; wait(); show(way === 'bad' ? 0 : 1); tell({ phase: way === 'bad' ? 'wrong' : 'right', resting: false }); },
    end: () => { running = false; wait(); document.removeEventListener('visibilitychange', go); },
  };
}

export function Moving({ move, width }: { move: Move; width: number }) {
  const art = useRef<HTMLDivElement>(null);
  const runner = useRef<ReturnType<typeof run> | null>(null);
  const [{ phase, resting }, setTold] = useState<Told>({ phase: 'wrong', resting: false });
  const [held, setHeld] = useState<Side | null>(null);
  // The drawing is written once, as sheets that lie on each other. After that only the sheets with something that changes
  // are touched, so what stands still is never painted anew.
  const html = useMemo(() => drawn(move, 0, ADDS), [move]);
  const room = useRef<HTMLDivElement>(null);
  const place = usePlace(room);

  useEffect(() => {
    if (!art.current) return;
    const told = (next: Told) => setTold((was) => (was.phase === next.phase && was.resting === next.resting ? was : next));
    const it = run(art.current, move, told);
    runner.current = it;
    setHeld(null);
    it.from(0);
    return () => { it.end(); runner.current = null; };
  }, [move, html]);

  /** A caption holds its way still. The same caption again lets it run on. */
  const tap = (way: Side) => {
    if (held === way) return onwards();
    setHeld(way);
    runner.current?.hold(way);
  };
  /** On from where it stands: from the wrong way a whole round, from the right way the rest of one. Three rounds from there. */
  const onwards = () => {
    if (!held && !resting) return;
    const from = held === 'bad' ? 0 : held === 'good' ? TIMES.wrong + TIMES.change : FROM_RIGHT;
    setHeld(null);
    runner.current?.from(from);
  };

  const [bad, good] = move.says;
  const now = held ?? (phase === 'wrong' ? 'bad' : phase === 'right' ? 'good' : null);
  return (
    <figure className="moving" style={{ width }} data-phase={phase} data-resting={resting || undefined}>
      <div className="room" ref={room} style={{ height: (width * 3) / 4 }}>
        <div className="art guitar-art" ref={art} style={place ?? undefined} role="img" aria-label={held ? (held === 'bad' ? bad : good) : `Not like this: ${bad} Like this: ${good}`} onClick={onwards} dangerouslySetInnerHTML={{ __html: html }} />
      </div>
      <figcaption>
        <button type="button" className={`bad${now === 'bad' ? ' now' : ''}`} aria-pressed={held === 'bad'} onClick={() => tap('bad')}><span><CloseIcon size={26} strokeWidth={2.8} />Not like this</span></button>
        <button type="button" className={`good${now === 'good' ? ' now' : ''}`} aria-pressed={held === 'good'} onClick={() => tap('good')}><span><CheckIcon size={26} strokeWidth={2.8} />Like this</span></button>
      </figcaption>
    </figure>
  );
}
