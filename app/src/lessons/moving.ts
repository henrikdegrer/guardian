// A pair of drawings as ONE drawing that moves from the wrong way to the right way. What is in a movement was found by
// tools/lessons/moves.mjs and lies in src/art/moves: what stands still, what belongs to each way, what glides, and for a
// body that a program draws the pictures in between. Here is how it runs in time and what is on the page at each moment.
// Nothing in this file touches the page: Moving.tsx does.

/** What a movement file holds. Markup is the inside of an <svg> in a field of 400 x 300, with classes for its colours. */
export interface Move {
  name: string;
  /** What the wrong and the right drawing show, in words. */
  says: [bad: string, good: string];
  /** What stands on the <svg> of both drawings, such as the font of their words. */
  root: Record<string, string>;
  /** How many pictures a body has from the wrong way to the right way, both ends counted. 0: there is none. */
  frames: number;
  /** Clip paths. */
  defs?: string;
  /** In the order in which they are painted. */
  parts: Part[];
}
export type Part =
  | { still: string }
  // What only one way has: of its body, and its marks (words, arrows, rings).
  | { bad: string }
  | { good: string }
  | { badMark: string }
  | { goodMark: string }
  | { glide: Glide }
  | { frames: string[] }
  | { g: Record<string, string>; parts: Part[] };
/** One element whose numbers run from the wrong way (`attrs`) to the right way (`to`). */
export interface Glide { tag: string; attrs: Record<string, string>; to: Record<string, string>; inner?: string }

// ---- Time ----

/** Milliseconds: the wrong way is held, it changes into the right way, that is held, and it goes back quickly. */
export const TIMES = { wrong: 1800, change: 700, right: 2400, back: 300 };
export const ROUND = TIMES.wrong + TIMES.change + TIMES.right + TIMES.back;
/** After so many rounds the drawing comes to rest on the right way. */
export const ROUNDS = 3;
/** It rests from here on. The last round has no way back. */
export const END = (ROUNDS - 1) * ROUND + TIMES.wrong + TIMES.change;
/** Running on from the right way: the way back comes first. */
export const FROM_RIGHT = -TIMES.back;

export type Phase = 'wrong' | 'change' | 'right';
export interface Moment {
  /** Which caption is true now. During a change none is. */
  phase: Phase;
  /** How far the change is: 0 is the wrong way, 1 the right way. */
  at: number;
  /** It has come to rest. */
  done: boolean;
}

/** Where the drawing is after it ran for so many milliseconds. */
export function momentAt(ran: number): Moment {
  if (ran >= END) return { phase: 'right', at: 1, done: true };
  const t = ((ran % ROUND) + ROUND) % ROUND;
  if (t < TIMES.wrong) return { phase: 'wrong', at: 0, done: false };
  if (t < TIMES.wrong + TIMES.change) return { phase: 'change', at: (t - TIMES.wrong) / TIMES.change, done: false };
  if (t < ROUND - TIMES.back) return { phase: 'right', at: 1, done: false };
  return { phase: 'change', at: (ROUND - t) / TIMES.back, done: false };
}

// ---- What is seen ----

const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
/** The ways that come and go, as they are named in a movement and on the page (data-m). */
export const WAYS = ['bad', 'good', 'badMark', 'goodMark'] as const;
export type Way = (typeof WAYS)[number];
/**
 * A change has three beats, given here as parts of it. First the words and arrows of the wrong way leave. Then what the
 * two ways draw differently dissolves, short and soft. Last the words and arrows of the right way come. So marks never lie
 * on each other, and while a hand dissolves nothing else asks for the eye. What glides and a body that moves through
 * its pictures take the whole change.
 */
export const BEATS = { marksGone: 0.3, dissolved: 0.7 };
const STEPS = 255;

/** How strongly each way is there, 0 to 1; how far the things that glide have come, 0 to 1; which picture of the body is shown. */
export type Seen = Record<Way, number> & { glide: number; frame: number };

/**
 * What is on the page when the change has come so far.
 *
 * The dissolve is a true one: the wrong way goes exactly as much as the right way comes, and the page adds the two up
 * (see `sheets`). So every point of the drawing goes straight from its colour in the wrong drawing to its colour in the
 * right one. The two ways are never both there in full, which would be two hands at once, and the ground never shows
 * through where both have something.
 *
 * `adds: false` is for a browser that cannot add two pictures up: there the right way comes in over the wrong way, and only
 * then the wrong way is taken away. That keeps the ground covered too, at the price of both being there for a moment.
 */
export function seenAt(move: Pick<Move, 'frames'>, at: number, adds = true): Seen {
  const part = (value: number) => Math.round(value * 1000) / 1000;
  const far = (at - BEATS.marksGone) / (BEATS.dissolved - BEATS.marksGone);
  // In steps of 255, as a browser keeps a strength: then the two that are added up are together exactly one.
  const step = Math.round(ease(far) * STEPS);
  const good = adds ? step / STEPS : part(ease(far * 2));
  const bad = adds ? (STEPS - step) / STEPS : part(1 - ease(far * 2 - 1));
  return {
    bad, good,
    badMark: part(1 - ease(at / BEATS.marksGone)),
    goodMark: part(ease((at - BEATS.dissolved) / (1 - BEATS.dissolved))),
    glide: ease(at),
    frame: Math.round(Math.min(1, Math.max(0, at)) * Math.max(0, move.frames - 1)),
  };
}

const NUMBER = /[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi;
/** The numbers of the first text on their way to those of the second: a path, a place or a turn that glides. */
export function between(a: string, b: string, t: number): string {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const to = b.match(NUMBER) ?? [];
  let i = 0;
  // Two numbers that touch ("0-41.2", ".5.5") need room between them once they have other digits.
  return a.replace(NUMBER, (n, at: number) => `${at > 0 && /[\d.]/.test(a[at - 1]) ? ' ' : ''}${Math.round((Number(n) + (Number(to[i++] ?? n) - Number(n)) * t) * 100) / 100}`);
}

/** What a way has on its group: nothing when it is all there, so that it is painted like the drawing itself. */
export const strength = (value: number): { display: string | null; opacity: string | null } =>
  ({ display: value <= 0 ? 'none' : null, opacity: value > 0 && value < 1 ? String(value) : null });

/**
 * Are the two ways being added up at this moment? Only while both are there. Before and after, a way is painted like the
 * drawing itself, with nothing between it and the page: so the two ends are the two drawings to the pixel.
 */
export const mixes = (seen: Seen, adds = true): boolean => adds && seen.good > 0 && seen.good < 1;

const attrs = (list: Record<string, string | null>) => Object.entries(list).map(([name, value]) => (value === null ? '' : ` ${name}="${value}"`)).join('');
const wayOf = (part: Part): Way | undefined => WAYS.find((way) => way in part);

type Leaf = Exclude<Part, { g: unknown }>;

/**
 * The drawing when the change has come so far, as sheets that lie on each other: each is the inside of an <svg>, and what
 * stands still and what changes take turns, in the order in which they are painted. The page starts with this, and
 * Moving.tsx keeps the changing sheets up to date. They are apart because a browser that paints a changed place anew paints
 * the thin lines around it a shade differently, and what stands still must not flicker: so nothing still shares a sheet
 * with anything that changes. A group that holds both is written again on every sheet it reaches into.
 *
 * What the two ways draw differently, one thing after the other with nothing still or gliding between, is one group
 * (data-m="cross") with all of the wrong way and then all of the right way in it, each a group of its own with its marks
 * inside. While both are there the group carries data-mix, and the page adds the right way to the wrong way (lessons.css:
 * the group stands alone, and the right way is laid on with "plus-lighter"). With the strengths of `seenAt` that is a true
 * dissolve: of that group every point goes straight from one drawing to the other.
 */
export function sheets(move: Move, at: number, adds = true): string[] {
  const seen = seenAt(move, at, adds);
  // The drawing as one row, each thing with the groups it stands in.
  const row: { part: Leaf; around: string[] }[] = [];
  const flat = (parts: Part[], around: string[]) => { for (const part of parts) if ('g' in part) flat(part.parts, [...around, attrs(part.g)]); else row.push({ part, around }); };
  flat(move.parts, []);

  /** Writes things one after the other, and keeps the groups around them open for as long as they stay the same. */
  const writer = () => {
    let text = '';
    let open: string[] = [];
    return {
      put(around: string[], what: string) {
        let same = 0;
        while (same < open.length && same < around.length && open[same] === around[same]) same++;
        text += '</g>'.repeat(open.length - same) + around.slice(same).map((g) => `<g${g}>`).join('') + what;
        open = around;
      },
      end: () => text + '</g>'.repeat(open.length),
    };
  };
  /** One way of a place that dissolves: its body as it is, its marks in groups of their own. */
  const side = (way: 'bad' | 'good', things: typeof row) => {
    const inside = writer();
    for (const { part, around } of things) {
      const kind = wayOf(part);
      if (kind === way) inside.put(around, (part as Record<Way, string>)[kind]);
      else if (kind === `${way}Mark`) inside.put(around, `<g data-m="${kind}"${attrs(strength(seen[kind]))}>${(part as Record<Way, string>)[kind]}</g>`);
    }
    const text = inside.end();
    return text ? `<g data-m="${way}"${attrs(strength(seen[way]))}>${text}</g>` : '';
  };

  const out: string[] = [];
  let sheet: { still: boolean; text: ReturnType<typeof writer> } | null = null;
  const put = (still: boolean, around: string[], text: string) => {
    if (sheet && sheet.still !== still) { out.push(sheet.text.end()); sheet = null; }
    sheet ??= { still, text: writer() };
    sheet.text.put(around, text);
  };
  for (let i = 0; i < row.length; i++) {
    const { part, around } = row[i];
    if ('still' in part) put(true, around, part.still);
    else if ('frames' in part) put(false, around, `<g data-m="frames">${part.frames.map((frame, n) => `<g${n === seen.frame ? '' : ' display="none"'}>${frame}</g>`).join('')}</g>`);
    else if ('glide' in part) {
      const { tag, to, inner } = part.glide;
      const now = Object.fromEntries(Object.entries(part.glide.attrs).map(([name, value]) => [name, name in to ? between(value, to[name], seen.glide) : value]));
      put(false, around, `<${tag} data-m="glide"${attrs(now)}>${inner ?? ''}</${tag}>`);
    } else {
      // A place that dissolves: everything of the two ways up to the next thing that stands still, glides or moves.
      let j = i;
      while (j < row.length && wayOf(row[j].part)) j++;
      const things = row.slice(i, j);
      put(false, [], `<g data-m="cross"${mixes(seen, adds) ? ' data-mix=""' : ''}>${side('bad', things)}${side('good', things)}</g>`);
      i = j - 1;
    }
  }
  if (sheet) out.push((sheet as { text: ReturnType<typeof writer> }).text.end());
  if (move.defs) out[0] = `<defs>${move.defs}</defs>${out[0] ?? ''}`;
  return out;
}

/** The sheets as they are written into the page: each an <svg> that carries what stands on the <svg> of the two drawings. */
export function drawn(move: Move, at: number, adds = true): string {
  const open = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"${attrs(move.root)}>`;
  return sheets(move, at, adds).map((sheet) => `${open}${sheet}</svg>`).join('');
}

/** The things that glide, in the order in which `sheets` writes them. */
export function glides(parts: Part[]): Glide[] {
  return parts.flatMap((part) => ('glide' in part ? [part.glide] : 'g' in part ? glides(part.parts) : []));
}
