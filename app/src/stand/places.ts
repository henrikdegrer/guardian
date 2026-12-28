// Where the hands are at a moment of the music. At the piano a hand lies in one place as long as every finger stays on its own
// key. When a finger is needed on another key, the hand moves, and the next place begins. On the guitar it is a bar of the tab.
import type { Position } from '../lib/engine';
import type { Dot, Lit } from '../music/Pictures';
import { roomForPickup, type GuitarPiece, type Sound } from '../music/piece';
import type { Music } from '../music/useMusic';

export type Hand = 'l' | 'r';
/** What begins at one moment: the sounds, and from when to when they last, in beats. */
interface Act { ids: string[]; at: number; until: number; bar: number }
/** Keys that go down together, the sound of each of them, and the place in which the hand does it: the key under every finger that is used there. */
export interface Press extends Act { keys: [key: number, finger: number | null][]; of: Map<number, string>; place: Map<number, number> }
/** A note of the tab, or a chord of it. */
export interface Plucked extends Act { spots: Position[] }

const known = (keys: Press['keys']) => keys.filter((one): one is [number, number] => one[1] !== null);

/** Everything that one hand plays at the piano, in its order. */
export function pressesOf(sounds: Sound[], hand: Hand): Press[] {
  // From left to right the fingers of the right hand count up, and those of the left hand count down.
  const way = hand === 'r' ? 1 : -1;
  const moments = new Map<number, Sound[]>();
  for (const sound of sounds) if (sound.hand === hand && sound.pitches.length) moments.set(sound.at, [...(moments.get(sound.at) ?? []), sound]);
  const places: Press[][] = [];
  for (const [at, parts] of [...moments].sort(([a], [b]) => a - b)) {
    const keys = parts.flatMap((sound) => sound.pitches.map((key, i): [number, number | null] => [key, sound.fingers?.[i] ?? null]));
    // A chord is one place, also when its keys come one after the other: from the first one on the hand lies on all of them.
    const lies = known([...keys, ...parts.flatMap((sound) => sound.lies ?? [])]);
    let place = places.at(-1)?.[0].place;
    const stays = ([key, finger]: [number, number]) => [...place!].every(([other, its]) => (key === other ? finger === its : finger !== its && Math.sign(key - other) === way * Math.sign(finger - its)));
    // A key without a finger says only that the hand is there. It is still in its place when the key lies between those it has.
    const inside = (key: number) => { const has = [...place!.keys()]; return !has.length || (key >= Math.min(...has) && key <= Math.max(...has)); };
    // Where no finger is known, nobody knows where the hand lies, and the next keys are a place of their own.
    if (!place?.size || !lies.every(stays) || tooWide([...place, ...lies]) || !keys.every(([key, finger]) => finger !== null || inside(key))) { place = new Map(); places.push([]); }
    for (const [key, finger] of lies) place.set(key, finger);
    places.at(-1)!.push({ ids: parts.map(({ id }) => id), at, until: at + Math.max(...parts.map(({ beats }) => beats)), bar: parts[0].bar, keys, of: new Map(parts.flatMap(({ id, pitches }) => pitches.map((key) => [key, id]))), place });
  }
  return places.flatMap((presses) => apart(presses, way));
}

/** Where a key lies from left to right, counted in white keys. A black one lies between two of them. */
const along = (key: number) => 7 * Math.floor(key / 12) + [0, 0.5, 1, 1.5, 2, 3, 3.5, 4, 4.5, 5, 5.5, 6][key % 12];

/**
 * Between two neighbouring fingers from the second to the fifth lies at most a third. When one is needed further away, the hand
 * moves. Only the second and the fifth can lie one key further from each other, on a chord: C, E and the C above with 1, 2 and 5.
 */
const tooWide = (keys: [number, number][]) => [...new Map(keys)].filter(([, finger]) => finger > 1).sort(([, a], [, b]) => a - b)
  .some(([key, finger], i, all) => {
    if (!i) return false;
    const between = finger - all[i - 1][1];
    const over = Math.abs(along(key) - along(all[i - 1][0])) - between;
    return over > 1.5 && !(between === 3 && over <= 2.5 && ofOneChord(keys.map(([own]) => own)));
  });

/** Keys of one major, minor or seventh chord. The hand lies on all of them, also when it plays them one after the other. */
const ofOneChord = (keys: number[]) => Array.from({ length: 12 }, (_, root) => root).some((root) => [[0, 4, 7, 10], [0, 3, 7]].some((notes) => keys.every((key) => notes.includes((key + 12 - root) % 12))));

/**
 * Five fingers lie over five white keys. A place that is wider can be a stretch, but also two places in which no finger is needed
 * on another key: the thumb on C, and then 4 on G and 5 on A. The hand has moved when from one note on all of it lies further
 * along, and does not come back.
 */
function apart(presses: Press[], way: 1 | -1): Press[] {
  const keys = [...presses[0].place.keys()].map(along);
  if (Math.max(...keys) - Math.min(...keys) <= 4 || ofOneChord([...presses[0].place.keys()])) return presses;
  // Where the thumb would be if the fingers lay side by side.
  const lies = presses.flatMap((press, n) => known(press.keys).map(([key, finger]) => ({ n, key, thumb: along(key) - way * finger })));
  const [first, last] = [lies[0].thumb, lies.at(-1)!.thumb];
  const cut = lies.find(({ thumb }) => thumb !== first)?.n ?? 0;
  const after = new Set(lies.filter(({ n }) => n >= cut).map(({ key }) => key));
  if (after.size < 2 || !lies.every(({ n, thumb }) => thumb === (n < cut ? first : last))) return presses;
  return [presses.slice(0, cut), presses.slice(cut)].flatMap((part) => {
    const place = new Map(part.flatMap((press) => known(press.keys)));
    return part.map((press) => ({ ...press, place }));
  });
}

/** The notes that the tab of a level shows, in their order. */
export function picksOf(piece: GuitarPiece, level: number, sounds: Sound[]): Plucked[] {
  const { bars, pick } = piece.tab(level);
  return sounds.flatMap(({ id, at, beats, bar, hidden }) => {
    const note = hidden ? undefined : (bar < 0 ? pick : bars[bar])?.find(({ index }) => id === `n${bar}-${index}`);
    return note ? [{ ids: [id], at, until: at + beats, bar, spots: note.pos }] : [];
  }).sort((a, b) => a.at - b.at);
}

/** So many frets the neck needs for these notes: five, or seven and more when one of them lies higher. */
export function fretsOf(picks: Plucked[]): number {
  const highest = Math.max(0, ...picks.flatMap(({ spots }) => spots.map(([, fret]) => fret)));
  return highest <= 5 ? 5 : Math.max(7, highest);
}

export type Moment = { [K in 'piece' | 'now' | 'bar' | 'loop' | 'round' | 'rounds' | 'mute' | 'sounds' | 'position']: Music[K] };
/** Less than this, in beats, is the same moment. */
const CLOSE = 0.03;

/** Which of these is the one of the moment, and what comes after it. Before the music starts it is the first one. */
export function around<T extends Act>(list: T[], { piece, now, bar, loop, round, rounds, sounds, position }: Moment): { at?: T; next?: T; begun: boolean; beat: number } {
  const [from, to] = [loop?.a ?? 0, loop?.b ?? piece.bars - 1];
  const inside = list.filter((one) => one.bar <= to && (one.bar >= from || (one.bar < 0 && from === 0)));
  // It begins at the marked bar, or with the pickup before the first one.
  const start = bar === 0 ? -piece.lead : bar * piece.beats;
  const beat = now ? position() : start;
  if (!now || (!now.lit.size && beat < start - CLOSE)) {
    const first = inside.findIndex((one) => one.at >= start - CLOSE);
    return { at: inside[first], next: first < 0 ? undefined : inside[first + 1], begun: false, beat };
  }
  const sounding = (one: T) => one.ids.some((id) => now.lit.has(id));
  // After the last bar of a round comes the first one again, or the pickup before it. That one lies in the last bar then, so its beats
  // are counted as in the first round: up to 0.
  const again = roomForPickup(sounds, to, piece.beats, piece.lead) ? inside[0] : inside.find((one) => one.bar >= 0);
  const length = (to - from + 1) * piece.beats;
  const here = again && again.bar < 0 && round + 1 < rounds && beat >= length + again.at - CLOSE / 10 ? beat - length : beat;
  // A light may come a hair too early. Then it is the light that says where the music is.
  const i = inside.reduce((last, one, n) => (one.at <= here + CLOSE / 10 || (one.bar >= 0 && here === beat && sounding(one)) ? n : last), -1);
  return { at: inside[i], next: inside[i + 1] ?? (round + 1 < rounds ? again : undefined), begun: true, beat: here };
}

/**
 * The keys under the fingers. Full is what is played now, and pale where a finger lies. The next place comes up one beat before it
 * is needed. As long as the hand still holds its keys it is only marked with rings: there it goes next. When the hand is free it
 * lies there. A hand that is left to the player is never full while the music plays.
 */
export function keysAt(hands: Partial<Record<Hand, Press[]>>, music: Moment): Map<number, Lit> {
  const { now, piece, loop } = music;
  const length = ((loop?.b ?? piece.bars - 1) - (loop?.a ?? 0) + 1) * piece.beats;
  const lit = new Map<number, Lit>();
  const full: [number, Lit][] = [];
  const both = (['r', 'l'] as const).flatMap((hand) => (hands[hand]?.length ? [{ hand, presses: hands[hand]!, ...around(hands[hand]!, music) }] : []));
  /** Before the music starts only what comes first is full, not what the other hand adds later. */
  const first = Math.min(...both.map(({ at }) => at?.at ?? Infinity));
  for (const { hand, presses, at, next, begun, beat } of both) {
    const put = (key: number, finger: number | null, next = false) => { if (!lit.has(key)) lit.set(key, next ? { hand, finger, next } : { hand, finger, soft: true }); };
    const holds = begun && at && at.until > beat + CLOSE;
    const soon = begun && at && next && (!holds || next.at + (next.at <= at.at ? length : 0) <= beat + 1 + CLOSE);
    // No light says what the player has to hold, so these keys stay until they may be let go.
    if (holds && music.mute[hand]) for (const [key, finger] of at.keys) put(key, finger);
    if (!soon) for (const [key, finger] of [...((at ?? next)?.place ?? []), ...(at ? [] : next?.keys ?? [])]) put(key, finger);
    else {
      // A key without a finger is in no place, so it comes with the others. While the hand still holds its keys, a chord has rings on
      // its own keys only: with those of the chord after it, it would look like another chord.
      const chord = holds && next.keys.length > 1;
      for (const [key, finger] of [...next.place, ...next.keys]) {
        const there = at.place.get(key) === finger;
        if (there || !chord || next.keys.some(([own]) => own === key)) put(key, finger, holds && !there);
      }
    }
    const playing = begun ? presses.filter(({ ids }) => ids.some((id) => now!.lit.has(id))) : at && at.at <= first + CLOSE ? [at] : [];
    // One key of a chord can be let go before the others.
    for (const { keys, of } of playing) for (const [key, finger] of keys) if (!begun || now!.lit.has(of.get(key)!)) full.push([key, { hand, finger }]);
  }
  for (const [key, one] of full) lit.set(key, one);
  return lit;
}

/**
 * The places on the neck. Filled is the one that sounds, a ring goes round the one that comes next, and the others of the bar are
 * fainter. With the last note of a bar the next bar is there.
 */
export function dotsAt(picks: Plucked[], music: Moment): Dot[] {
  const { at, next, begun } = around(picks, music);
  const shown = begun && at && next && next.bar !== at.bar ? next : at ?? next;
  const dots = new Map<string, Dot>();
  const put = ({ spots }: Plucked, kind: Dot['kind']) => {
    for (const [string, fret] of spots) { const place = `${string}-${fret}`; dots.delete(place); dots.set(place, { string, fret, kind }); }
  };
  for (const one of picks) if (one.bar === shown?.bar) put(one, 'later');
  if (next) put(next, 'next');
  for (const one of begun ? picks.filter(({ ids }) => ids.some((id) => music.now!.lit.has(id))) : at ? [at] : []) put(one, 'now');
  return [...dots.values()];
}
