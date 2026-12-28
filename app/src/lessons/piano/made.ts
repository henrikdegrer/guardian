// The exercises of the piano as music: a few notes from a card, a bit of a song by ear, a new line to read, a rhythm.
// Everything here only thinks, so that it can be tested without a browser.
import type { Sound } from '../../music/piece';
import { shapesOf, type Shape } from '../../piano/music/arrange';
import { leftFingers, rightFingers } from '../../piano/music/chords';
import { isBlack, spell, whiteKeys } from '../../piano/music/keys';
import { onLevel, standPiece } from '../../piano/stand';
import type { Arrangement, Bar, Hand, Note, PianoSong } from '../../piano/types';
import type { Exercise, StepSong, Written } from '../types';
import { excerpt } from './songs';

type Of<K extends Exercise['kind']> = Extract<Exercise, { kind: K }>;

/** Something short to play. `lead` are the beats before its first bar. */
export interface Tune {
  sounds: Sound[];
  beats: number;
  bars: number;
  lead: number;
}

/** What a key is called in a piece: the black key in E7 is G sharp and not A flat. */
export function nameOf(key: number, musicKey = 'C'): string {
  const { letter, sign } = spell(key, musicKey);
  return `${letter}${sign > 0 ? '♯' : sign < 0 ? '♭' : ''}`;
}

const sumOf = (list: number[]) => list.reduce((sum, n) => sum + n, 0);

// ---------- a few notes from a text ----------

const STEP: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** The number of a key: "F4" is 65, and "F#4" the black key above it. */
export function keyOf(name: string): number {
  const [, letter, sign, octave] = /^([A-G])([#b]?)(\d)$/.exec(name) ?? [];
  if (!letter) throw new Error(`There is no key "${name}"`);
  return 12 * (Number(octave) + 1) + STEP[letter] + (sign === '#' ? 1 : sign === 'b' ? -1 : 0);
}

/** "E4:1,3 G4:2 | -:4" as bars of notes. A black key keeps the name that stands here: Eb4 is written as E flat, and not as D sharp. */
const barsOf = (text: string): Note[][] => text.split('|').map((bar) => bar.trim().split(/\s+/).map((note): Note => {
  const [keys, rest] = note.split(':');
  const [beats, fingers] = rest.split(',');
  const names = keys === '-' ? [] : keys.split('+');
  const signs = names.map((name) => (name[1] === '#' ? 1 : name[1] === 'b' ? -1 : 0));
  return { keys: names.map(keyOf), beats: Number(beats), ...(fingers && { fingers: fingers.split('-').map(Number) }), ...(signs.some(Boolean) && { signs }) };
}));

const bare = (id: string, beats: number, tune: Note[][], more: Partial<PianoSong> = {}): PianoSong => ({
  id, title: '', by: '', shelf: 'mine', stage: 1, beats, unit: beats === 6 ? 8 : 4, tempo: 72, learn: 72, key: 'C', chords: tune.map(() => ''), pickup: [], tune, ...more,
});

/** Notes that stand on one staff or on two. `lower`: there is only the lower one. */
export interface OnPaper {
  music: Arrangement;
  lower: boolean;
}

/** The notes of a card. A left hand that is alone is written as the only voice, and its staff gets the other clef. */
export function written({ r, l, beats = 4, key = 'C', words = [], rests, chords }: Written): OnPaper {
  const upper = barsOf((r ?? l)!);
  let next = 0;
  for (const note of upper.flat()) if (note.keys.length || rests) note.word = words[next++];
  const song = bare('card', beats, upper, { key, ...(chords && { chords }), ...(r && l && { left: barsOf(l), pickupLeft: [] }) });
  return { music: onLevel(song, song.left ? 5 : 1), lower: !r };
}

/** Bars first..last alone, counted from 0 again. */
export function cut({ pickup, bars, ...rest }: Arrangement, first: number, last: number): Arrangement {
  const moved = (bar: Bar, i: number): Bar => ({ ...bar, right: bar.right.map((step) => ({ ...step, bar: i })), left: bar.left.map((step) => ({ ...step, bar: i })) });
  return { ...rest, pickup: first ? null : pickup, bars: bars.slice(first, last + 1).map(moved) };
}

/** The name of a sound, by which the note on the page is found. It is the same as in ../../piano/stand.ts. */
export const soundId = (hand: Hand, at: number) => `${hand}${Math.round(at * 48)}`;

// ---------- a bit of a song by ear ----------

/** Where the bars of an entry begin in its song, from 0. A part of a song has the very same bars, so they are looked up. */
const firstBar = (song: PianoSong, entry: StepSong) => Math.max(0, song.tune.indexOf(excerpt(song, entry).tune[0]));

export interface Bit extends Tune {
  song: PianoSong;
  /** Its bars in the whole song, from 0. */
  first: number;
  last: number;
  /** The notes that are struck, one after the other. */
  notes: Sound[];
}

/**
 * Some bars of an entry, only the tune. They are taken from the whole song, because a finger may be printed some bars
 * earlier and still count.
 */
export function bitOf(song: PianoSong, entry: StepSong, [a, b]: [number, number]): Bit {
  const start = firstBar(song, entry);
  const first = start + a - 1;
  const last = Math.min(song.chords.length, start + b) - 1;
  const lead = first ? 0 : sumOf(song.pickup.map((note) => note.beats));
  const sounds = standPiece(song).sounds('notes', 1)
    .filter(({ bar }) => (bar >= first && bar <= last) || (bar < 0 && first === 0))
    .map((sound): Sound => ({ ...sound, at: sound.at - first * song.beats, bar: sound.bar - first }));
  return { sounds, beats: song.beats, bars: last - first + 1, lead, first, last, notes: struck(sounds), song };
}

const struck = (sounds: Sound[]) => sounds.filter((sound) => !sound.silent && !sound.hidden).sort((x, y) => x.at - y.at);

/** Only the first notes of a bit. */
export function begun(bit: Bit, count: number): Tune {
  const sounds = bit.notes.slice(0, count);
  return { ...bit, sounds, bars: Math.max(1, sounds[sounds.length - 1].bar + 1) };
}

/** The same again and again, with a silent bar in between, in which it still sounds in the head. */
export function repeated({ sounds, beats, bars, lead }: Tune, times: number): Tune {
  const again = bars + 1;
  return {
    beats, lead, bars: times * again - 1,
    sounds: Array.from({ length: times }, (_, i) => sounds.map((sound) => ({ ...sound, id: `${sound.id}#${i}`, at: sound.at + i * again * beats, bar: sound.bar + i * again }))).flat(),
  };
}

/** The name of a sound without the number of its round. */
export const plainId = (id: string) => id.split('#')[0];

// ---------- the keys of a chord ----------

export type Fingered = [key: number, finger: number][];

/** One chord as the songs play it: the shapes of both hands, and the deep note. */
export const shapeOf = (chord: string): Shape => shapesOf({ chords: [chord], beats: 4, unit: 4, tune: [], pickup: [] } as unknown as PianoSong)[0][0];

/** The keys of a chord and the fingers on them, exactly as the songs play it. */
export function shapeFor(chord: string, hand: Hand, notes: 2 | 3): Fingered {
  const { left, right, two } = shapeOf(chord);
  const keys = hand === 'l' ? left : right;
  const fingers = hand === 'l' ? leftFingers(left) : rightFingers(right);
  const all = keys.map((key, i): [number, number] => [key, fingers[i]]);
  return hand === 'l' && notes === 2 ? two.map((i) => all[i]) : all;
}

/** From one white key to the next, or to the black one beside it. */
const isNext = (a: number, b: number) => a !== b && (Math.abs(a - b) === 1 || (!isBlack(a) && !isBlack(b) && whiteKeys(Math.min(a, b), Math.max(a, b)) === 2));

/** Which fingers stay on their key between two chords, and which ones only go to the key beside it. */
export function wayAtPiano(a: Fingered, b: Fingered): { stay: number[]; near: number[] } {
  const pairs = a.flatMap(([key, finger]) => b.filter((other) => other[1] === finger).map(([other]) => ({ finger, key, other })));
  return { stay: pairs.filter((p) => p.key === p.other).map((p) => p.finger).sort(), near: pairs.filter((p) => isNext(p.key, p.other)).map((p) => p.finger).sort() };
}

// ---------- a rhythm ----------

export const rhythmOf = (text: string): number[][] => text.split('|').map((bar) => bar.trim().split(/\s+/).map(Number));

/** A rhythm on one key, and after it as many silent bars for the player. */
export function echoTune(text: string, key = 67): Tune {
  const rhythm = rhythmOf(text);
  const beats = sumOf(rhythm[0]);
  const sounds = rhythm.flatMap((bar, b) => bar.map((long, i): Sound => ({ id: `${b}-${i}`, at: b * beats + sumOf(bar.slice(0, i)), beats: long, bar: b, hand: 'r', pitches: [key] })));
  return { sounds, beats, bars: rhythm.length * 2, lead: 0 };
}

// ---------- a new line to read ----------

/** Numbers that look like chance, but the same seed always gives the same ones. */
export function chance(seed: number): (n: number) => number {
  let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  const next = () => { s = (s * 48271) % 2147483647; return s; };
  next(); next(); // seeds that lie close together begin alike
  return (n) => next() % n;
}

const WHITE = Array.from({ length: 88 }, (_, i) => i + 21).filter((key) => !isBlack(key));
const place = (key: number) => WHITE.indexOf(key);

/** Every row of five white keys in which a line may lie: near the keys on which lines begin, and where the hand plays its songs. */
function handsFor(start: number, starts: number[], left: boolean): number[] {
  const [low, high] = [Math.min(...starts), Math.max(...starts)].map(place);
  const wide = high - low >= 4;
  const least = wide ? low : Math.min(low, place(left ? 48 : 60));
  const most = wide ? high : Math.max(high, place(left ? 60 : 79));
  const all = [0, 1, 2, 3, 4].map((finger) => place(start) - finger).filter((first) => first >= least && first + 4 <= most);
  // When the lines begin close together, the hand can lie over all of their first keys.
  const near = wide ? all : all.filter((first) => first <= low && first + 4 >= high);
  return near.length ? near : all.length ? all : [place(start)];
}

/** The rhythm twice. A line comes to rest on a longer note, so two short ones at its end become one. */
function lengthsOf(rhythm: string): number[][] {
  const bars = rhythmOf(rhythm);
  const all = [...bars, ...bars].map((bar) => [...bar]);
  const last = all[all.length - 1];
  const longest = Math.max(...bars.flat());
  if (last.length > 1 && last[last.length - 1] < longest) {
    const joined = last[last.length - 1] + last[last.length - 2];
    if ([1, 2, 3, 4].includes(joined)) last.splice(-2, 2, joined);
  }
  return all;
}

const HOME = [0, 4, 7]; // C, E and G

/** The steps from note to note, or null when this try breaks a rule. */
function tryLine(count: number, from: number, skips: boolean, rnd: (n: number) => number): number[] | null {
  const moves: number[] = [];
  let at = from;
  for (let i = 1; i < count; i++) {
    const kind = rnd(10);
    const size = skips && kind < 4 ? 2 : kind < (skips ? 6 : 3) ? 0 : 1;
    const move = size && (rnd(2) ? size : -size);
    if (at + move < 0 || at + move > 4) return null;
    at += move;
    moves.push(move);
  }
  const way = moves.map(Math.sign);
  const row = (n: number, same: (sign: number) => boolean) => way.some((sign, i) => same(sign) && way.slice(i, i + n).length === n && way.slice(i, i + n).every((one) => one === sign));
  if (row(5, () => true) || row(3, (sign) => sign === 0)) return null;
  // A line goes somewhere: it has a way up and a way down, and jumps where it should have some, but not only jumps.
  const jumps = moves.filter((move) => Math.abs(move) === 2).length;
  if (count > 4 && !(way.includes(1) && way.includes(-1))) return null;
  if (skips && (jumps < 1 || jumps > Math.ceil(moves.length / 2))) return null;
  return moves;
}

export interface Line extends OnPaper {
  tune: Tune;
  /** How each note goes on from the one before: "up", "same", "jump down". The first one has its name. */
  words: string[];
  keys: number[];
  finger: number;
}

const wordFor = (move: number) => (move === 0 ? 'same' : `${Math.abs(move) > 1 ? 'jump ' : ''}${move > 0 ? 'up' : 'down'}`);

/** A line of four bars that nobody has seen before. It begins on the key `begins`, or on one of its own by chance. */
export function newLine({ starts, rhythm, skips = false, hand }: Of<'read'>, seed: number, begins?: number): Line {
  const rnd = chance(seed);
  const left = hand === 'l';
  const start = begins ?? starts[rnd(starts.length)];
  const hands = handsFor(start, [...starts, start], left);
  const first = hands[rnd(hands.length)];
  const from = place(start) - first;
  const lengths = lengthsOf(rhythm);
  const count = lengths.flat().length;
  let moves: number[] = [];
  for (let i = 0; i < 400; i++) {
    const found = tryLine(count, from, skips, rnd);
    if (!found) continue;
    moves = found;
    if (HOME.includes(WHITE[first + from + sumOf(found)] % 12)) break;
  }
  const keys = [start];
  for (const move of moves) keys.push(WHITE[place(keys[keys.length - 1]) + move]);
  const finger = left ? 5 - from : from + 1;
  let next = 0;
  const beats = sumOf(lengths[0]);
  const song = bare('line', beats, lengths.map((bar) => bar.map((long): Note => { const i = next++; return { keys: [keys[i]], beats: long, ...(i === 0 && { fingers: [finger] }) }; })));
  const sounds = standPiece(song).sounds('notes', 1).map((sound): Sound => ({ ...sound, ...(left && { hand: 'l' as const }) }));
  return { music: onLevel(song, 1), lower: left, tune: { sounds, beats, bars: lengths.length, lead: 0 }, words: [nameOf(start), ...moves.map(wordFor)], keys, finger };
}

/** The names to choose from for the first note, three or four of them, from C on. */
export function namesFor(line: Line, starts: number[]): string[] {
  const right = nameOf(line.keys[0]);
  const names = [...new Set([right, ...starts.map((key) => nameOf(key)), 'C', 'G', 'E'])].slice(0, 4);
  return names.sort((a, b) => STEP[a] - STEP[b]);
}

/**
 * Notes that are easy to know again, for each staff. The card that explains the word "staff" is left out for whoever knows its
 * notes, so these sentences do without the word. The low notes can be asked before their card, so they first say that this is
 * another clef.
 */
const KNOWN: { lower: boolean; key: number; looks: string; from: string }[] = [
  { lower: false, key: 60, looks: 'This note has its own short line below the five lines. That is middle C.', from: 'Middle C has its own short line below the five lines.' },
  { lower: false, key: 67, looks: 'The big sign at the start curls around the second line from below. That line is G.', from: 'The clef curls around the line of G.' },
  { lower: false, key: 72, looks: 'This note is in the third space from below. That is the high C.', from: 'The high C is in the third space from below.' },
  { lower: true, key: 48, looks: 'This is the clef of the left hand. Here the second space from below is the low C.', from: 'The low C is in the second space from below.' },
  { lower: true, key: 53, looks: 'This is the clef of the left hand. The line between its two dots is F.', from: 'The line between the two dots of the clef is F.' },
  { lower: true, key: 60, looks: 'This note has its own short line above the five lines. That is middle C.', from: 'Middle C has its own short line above the five lines.' },
];
const COUNT = ['', 'one step', 'two steps', 'three steps', 'four steps', 'five steps', 'six steps'];

/** One sentence or two that help to find the name of a note, from the nearest one that is easy to know. */
export function helpFor(key: number, lower: boolean): string {
  const far = (known: { key: number }) => Math.abs(place(known.key) - place(key));
  const known = KNOWN.filter((one) => one.lower === lower).sort((a, b) => far(a) - far(b))[0];
  return far(known) ? `${known.from} This note is ${COUNT[far(known)] ?? 'some steps'} ${key > known.key ? 'above' : 'below'} it.` : known.looks;
}

// ---------- one note to find ----------

/** One note, without a time or a bar line. */
export const oneNote = (key: number): OnPaper => ({ music: onLevel(bare('note', 4, [[{ keys: [key], beats: 4 }]]), 1), lower: key < 60 });

export interface Asked { key: number; found: boolean }

/** The next note to find: one that was missed comes back after one other note, and then the one that was not there for longest. */
export function nextToFind(keys: number[], asked: Asked[], rnd: (n: number) => number): number {
  const lastTime = (key: number) => asked.map((one) => one.key).lastIndexOf(key);
  const open = keys.filter((key) => lastTime(key) !== asked.length - 1 || !asked.length);
  const missed = open.filter((key) => lastTime(key) >= 0 && !asked[lastTime(key)].found);
  if (missed.length) return missed.sort((a, b) => lastTime(a) - lastTime(b))[0];
  // Of the ones that waited longest one is taken by chance, so that nobody can learn the order by heart.
  const waited = [...open].sort((a, b) => lastTime(a) - lastTime(b));
  const fresh = waited.filter((key) => lastTime(key) < 0);
  const from = fresh.length ? fresh : waited.slice(0, Math.max(1, Math.ceil(waited.length / 2)));
  return from[rnd(from.length)] ?? keys[0];
}

// ---------- the keyboard ----------

const LEFT_EDGE = [0, 5]; // C and F: there the black keys begin a new group, so nobody has to look twice
const RIGHT_EDGE = [4, 11];

/** The stretch of the keyboard around some keys, with whole groups of black keys and these keys near the middle. */
export function stretchFor(keys: number[], least = 14): { from: number; to: number } {
  const [low, high] = keys.length ? [Math.min(...keys), Math.max(...keys)] : [60, 60];
  let best = { from: 48, to: 71, cost: Infinity };
  for (let a = 0; a < WHITE.length; a++) {
    if (!LEFT_EDGE.includes(WHITE[a] % 12) || WHITE[a] > low) continue;
    for (let b = a + least - 1; b < WHITE.length; b++) {
      if (!RIGHT_EDGE.includes(WHITE[b] % 12) || WHITE[b] < high) continue;
      const cost = 10 * (b - a) + Math.abs(low - WHITE[a] - (WHITE[b] - high));
      if (cost < best.cost) best = { from: WHITE[a], to: WHITE[b], cost };
    }
  }
  return { from: best.from, to: best.to };
}
