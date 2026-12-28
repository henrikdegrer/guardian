// What the page of a quick question shows, what is right, and what it says after a wrong answer. Only words and numbers, so
// that a test can look at every one of them. What is right comes from the app's own notes, songs and chords.
import { shapeOf } from '../music/piece';
import { deepFinger } from '../piano/music/arrange';
import { readChord } from '../piano/music/chords';
import { isBlack, whiteKeys } from '../piano/music/keys';
import { onLevel } from '../piano/stand';
import type { Hand, PianoSong } from '../piano/types';
import { cut, helpFor, keyOf, nameOf, oneNote, rhythmOf, shapeFor, shapeOf as pianoShape, soundId, wayAtPiano, written, type OnPaper } from './piano/made';
import { pianoLibrary } from './piano/songs';
import type { Show } from './types';

/** A stretch of the keyboard. */
interface Board {
  from: number;
  to: number;
  hand: Hand;
  /** Keys that are lit from the start, with their fingers. */
  lit?: [key: number, finger?: number][];
  /** Middle C has its name. */
  middle?: true;
  /** The names of the lit keys would give the answer away, so they come with it. */
  unnamed?: true;
  /** The keys to tap. Without them the answers are buttons. */
  right?: number[];
  /** Keys that count as no answer, each with a word about it. */
  aside?: Record<number, string>;
  /** The fingers on these keys. They are shown with the answer. */
  fingers?: Record<number, number>;
}

/** Written notes. `plain`: without time and bar lines. `named`: the names of the chords stand above. Some of them can be lit. */
interface Paper extends OnPaper { plain?: boolean; named?: boolean; lit?: string[] }

export interface Page {
  /** The question. */
  title: string;
  paper?: Paper;
  /** A note in tab. */
  tab?: [string: number, fret: number];
  /** Large letters, with a few small words beside them. */
  big?: string;
  under?: string;
  keys?: Board;
  /** Three rhythms or three chord boxes to choose from. The first one is right, and the page mixes them. */
  rhythms?: string[];
  boxes?: string[];
  /** The buttons in their order, and the right one. */
  answers?: string[];
  right?: string;
  /** What stands there with the answer, where a picture can say it: the same notes with more on them, two chords of the left hand with their fingers, or the picture of a card. */
  solved?: { paper?: Paper; pair?: [string, string]; show?: Show };
  /** After a right tap the next page begins with "Yes, " and this. */
  yes: string;
  /** After a wrong one this is the title, and `help` follows. */
  told: string;
  help: string;
  /** What was asked, for the page at the end. No other question of the instrument has the same name, because two of one kind can stand there. */
  name: string;
}

// ---------- words and small sums ----------

/** "C", "C and E", "C, E and G". */
export const listed = (all: string[]): string => (all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all[0]);
const upper = (text: string) => text[0].toUpperCase() + text.slice(1);
const keysFrom = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
/** The key with this name in the octave that begins here. */
const keyNamed = (name: string, from: number) => keysFrom(from, from + 11).find((key) => nameOf(key) === name)!;
/** So many white keys below this one, the nearest first. */
const whitesBelow = (key: number, count: number) => keysFrom(key - 2 * count, key - 1).reverse().filter((one) => !isBlack(one)).slice(0, count);
/** How many white keys away the next note is: 1 is the key beside it, and below it counts down. */
const stepsTo = (from: number, to: number) => (to >= from ? whiteKeys(from, to) - 1 : 1 - whiteKeys(to, from));

/** One bar of a song of the app, as its page prints it on this level. */
function barOf(id: string, bar: number, level: number) {
  const music = onLevel(songOf(id), level);
  return { ...music.bars[bar - 1], paper: { music: cut(music, bar - 1, bar - 1), lower: false } };
}
const songOf = (id: string): PianoSong => pianoLibrary.find((song) => song.id === id)!.piano!;

const FINGERS = ['Thumb', 'Index', 'Middle', 'Ring', 'Little'];
const spoken = (finger: string) => (finger === 'Thumb' ? 'the thumb' : `the ${finger.toLowerCase()} finger`);
/** Three fingers to choose from. The one is among them that has this number on the other instrument. */
const NEAR_FINGER: Record<string, string[]> = { Index: ['Thumb', 'Index', 'Middle'], Middle: ['Index', 'Middle', 'Ring'], Ring: ['Middle', 'Ring', 'Little'], Little: ['Thumb', 'Ring', 'Little'] };
/** The number of a finger, which is not the same on both instruments. */
const fingerPage = (number: string, right: string, under: string, counted: string, show?: Show): Page => ({
  title: `Which finger is number ${number}?`, big: number, under, answers: NEAR_FINGER[right], right, solved: { show },
  yes: spoken(right), told: upper(spoken(right)), help: `${counted} So ${number} is ${spoken(right)}.`, name: `Finger ${number}`,
});

/** The lengths of a note: in beats, on a button, in words, and what it looks like. */
const LENGTHS: [beats: string, sign: string, words: string, looks: string][] = [
  ['0.5', '½', 'half a beat', 'Filled, with a flag'],
  ['1', '1', 'one beat', 'Filled, with a stem'],
  ['1.5', '1½', 'one beat and a half', 'Filled, with a dot'],
  ['2', '2', 'two beats', 'Hollow, with a stem'],
  ['3', '3', 'three beats', 'Hollow, with a stem and a dot'],
  ['4', '4', 'four beats', 'Hollow, without a stem'],
];
const lengthOf = (beats: string) => LENGTHS.find(([one]) => one === beats)!;

/** Where a key lies among the black ones. */
const WHERE: Record<string, string> = {
  C: 'C lies just left of two black keys.',
  D: 'D lies between the two black keys.',
  A: 'A lies between the last two of three black keys.',
  B: 'B lies just right of three black keys. Many Swedish books call it H.',
};
const PLACE = ['first', 'second', 'third', 'fourth'];
const TH = ['1st', '2nd', '3rd', '4th'];

const WAYS: Record<string, { r: string; right: string; help: string; name: string }> = {
  up: { r: 'E4:1 F4:1', right: 'Up', help: 'From a line to the space above it is one step up.', name: 'One step up' },
  same: { r: 'F4:1 F4:1', right: 'The same', help: 'Both notes stand in the same space.', name: 'The same note twice' },
  down: { r: 'G4:1 F4:1', right: 'Down', help: 'From a line to the space below it is one step down.', name: 'One step down' },
};

/** Two or three keys of a chord to tap. Every letter stands there once, so that no other answer is right as well. */
function chordPage(chord: string, hand: Hand, notes: 2 | 3): Page {
  const [from, to] = hand === 'l' ? [47, 57] : [59, 69];
  const shape = shapeFor(chord, hand, notes);
  const right = shape.map(([key]) => key);
  const names = listed(right.map((key) => nameOf(key)));
  // Of a larger chord the app plays the three notes that count most. The fifth belongs to it all the same.
  const { root, notes: some } = readChord(chord);
  const own = [...some, (root + 7) % 12];
  const left = keysFrom(from, to).filter((key) => own.includes(key % 12) && !right.includes(key));
  return {
    title: `Tap the ${right.length === 2 ? 'two' : 'three'} keys of ${chord}`, big: chord, under: hand === 'l' ? 'left hand' : 'right hand',
    keys: { from, to, hand, right, fingers: Object.fromEntries(shape), aside: Object.fromEntries(left.map((key) => [key, `${nameOf(key)} belongs to ${chord} too, but this hand leaves it out.`])) },
    yes: names, told: `This is ${chord}`, help: `Its keys are ${names}.`, name: hand === 'r' ? `${chord} with the right hand` : `The ${right.length === 2 ? 'two' : 'three'} keys of ${chord}`,
  };
}

/** The boxes of two other chords to choose from, and how to know the right one. */
const BOXES: Record<string, { beside: [string, string]; help: string }> = {
  Em: { beside: ['E', 'Am'], help: 'Em has only two fingers, both at fret 2.' },
  E: { beside: ['Em', 'Am'], help: 'E is Em with one finger more, on string 3 at fret 1.' },
  A: { beside: ['D', 'Am'], help: 'A has three fingers side by side at fret 2.' },
  D: { beside: ['D7', 'A'], help: 'In D the triangle points to the body of the guitar.' },
  G: { beside: ['C', 'Em'], help: 'In G the thickest string is pressed at fret 3, and the next one at fret 2.' },
  Am: { beside: ['E', 'C'], help: 'Am is the shape of E, one string over.' },
  C: { beside: ['Am', 'Fmaj7'], help: 'In C one finger reaches to string 5 at fret 3.' },
  Fmaj7: { beside: ['C', 'Am'], help: 'In Fmaj7 the fingers stand like a stair, on strings 4, 3 and 2.' },
  D7: { beside: ['D', 'A7'], help: 'In D7 the triangle points to the tuning pegs.' },
  E7: { beside: ['Em', 'E'], help: 'E7 is E without the finger on string 4.' },
  A7: { beside: ['A', 'E7'], help: 'A7 leaves a gap: string 3 rings open.' },
  Dm: { beside: ['D', 'D7'], help: 'Dm is D with the thinnest string at fret 1.' },
};

/** A strum by its marks, one for every half beat, and how the cards write it. */
const STRUMS: Record<string, { said: string; help: string }> = {
  'D-DUD-DU': { said: 'D‑DU‑D‑DU', help: 'Each group is one beat: D, then DU, then D, then DU.' },
  'D-DU-UDU': { said: 'D‑DU‑UDU', help: 'The last group, UDU, takes two beats. Beat 3 is the gap at its start.' },
};

// ---------- the pages, by the kind of question ----------

const PAGES: Record<string, (...words: string[]) => Page> = {
  key: (name) => {
    const right = keyNamed(name, 53);
    return {
      title: `Tap ${name === 'A' ? 'an' : 'a'} ${name}`, big: name,
      keys: { from: 53, to: 64, hand: 'r', right: [right], ...(name === 'B' && { aside: { [right - 1]: 'Older Swedish books call this key B. Here B is the white key to the right of it.' } }) },
      yes: name, told: `This is ${name}`, help: WHERE[name], name: `${name} on the keys`,
    };
  },
  low: (name) => ({
    title: `Tap the ${name} below middle C`, big: name, under: 'below middle C', keys: { from: 48, to: 71, hand: 'l', right: [keyNamed(name, 48)], middle: true },
    yes: `the low ${name}`, told: `This is the low ${name}`, help: `The low ${name} lies left of middle C, between the first two of three black keys.`, name: `The ${name} below middle C`,
  }),
  finger: (number) => fingerPage(number, FINGERS[Number(number) - 1], 'at the piano', 'At the piano the thumb is 1, in both hands.', { hands: true }),
  left: (name) => {
    const key = keyNamed(name, 48);
    // The hand lies as in the songs with one low note. There the deep hand has the same fingers, an octave further down.
    const finger = deepFinger(key - 12)!;
    return {
      title: `Left hand: which finger plays ${name}?`, keys: { from: 48, to: 59, hand: 'l', lit: [[key]], fingers: { [key]: finger } }, answers: ['1', '2', '3', '4', '5'], right: String(finger),
      yes: `finger ${finger}`, told: `Finger ${finger}`, name: `The left finger for ${name}`,
      help: finger === 2 ? `The left thumb is on G. ${name} is beside it, so it gets finger 2.` : `The left ${finger === 1 ? 'thumb' : 'little finger'} is on ${name}, and it is number ${finger}.`,
    };
  },
  thumb: (place) => {
    const key = keyOf(place);
    const below = whitesBelow(key, 3);
    const [three, two, one] = below.map((white) => nameOf(white));
    return {
      title: 'Tap the key under your thumb', big: '4', under: `right hand, on ${nameOf(key)}`, keys: { from: 60, to: 72, hand: 'r', lit: [[key, 4]], right: [below[2]], fingers: { [below[2]]: 1 } },
      yes: one, told: `The thumb is on ${one}`, help: `Count down from 4 on ${nameOf(key)}: 3 on ${three}, 2 on ${two}, thumb on ${one}.`, name: `The thumb when 4 is on ${nameOf(key)}`,
    };
  },

  // --- written notes ---
  note: (number) => {
    const key = Number(number);
    const lower = key < 60;
    const [letter, sign] = nameOf(key);
    const called = key === 60 ? 'middle C' : nameOf(key);
    return {
      title: 'Which key is this note?', paper: { ...oneNote(key), plain: true },
      keys: { from: lower ? 48 : 60, to: lower ? 64 : isBlack(key) ? 72 : 81, hand: lower ? 'l' : 'r', right: [key], middle: true },
      yes: called, told: `This is ${called}`,
      help: sign ? `${sign} means the next key to the ${sign === '♯' ? 'right' : 'left'}, here the black one.` : helpFor(key, lower),
      name: sign ? `The sign ${sign}` : `${key === 60 ? 'Middle C' : lower ? `The low ${letter}` : key < 72 ? letter : `The high ${letter}`} on the page`,
    };
  },
  way: (which) => {
    const { r, right, help, name } = WAYS[which];
    return { title: 'Up, down or the same?', paper: { ...written({ r }), plain: true }, answers: ['Up', 'The same', 'Down'], right, yes: right.toLowerCase(), told: right, help, name };
  },
  beats: (long) => {
    const [, right, words, looks] = lengthOf(long);
    return {
      title: 'How many beats does it last?', paper: { ...written({ r: `E4:${long}` }), plain: true }, answers: LENGTHS.map(([, sign]) => sign), right,
      yes: words, told: upper(words), help: `${looks}: ${words}.`, name: `The note of ${words}`,
    };
  },
  rest: (long) => {
    const [, right, words] = lengthOf(long);
    return {
      title: 'How many beats of silence?', paper: { ...written({ r: `-:${long} ${long === '1' ? 'C4:1 ' : ''}E4:1 F4:1` }), plain: true }, answers: ['1', '2', '3', '4'], right,
      yes: words, told: upper(words), help: long === '1' ? `The wavy sign is ${words} of silence.` : `A block on a line is ${words} of silence. One that hangs from a line is the whole bar.`, name: `The rest of ${words}`,
    };
  },
  jump: (first, then) => {
    const out = Math.abs(stepsTo(keyOf(first), keyOf(then))) - 1;
    const [right, words, help] = out < 1 ? ['Step', 'a step', 'From a line to the space beside it is one step.']
      : out < 2 ? ['Small', 'a small jump', 'From a line to the next line one white key is left out: a small jump.']
        : ['Wide', 'a wide jump', `${out === 2 ? 'Two' : 'Three'} white keys are left out, so it is a wide jump.`];
    return { title: 'Step, small jump or wide jump?', paper: { ...written({ r: `${first}:1 ${then}:1` }), plain: true }, answers: ['Step', 'Small', 'Wide'], right, yes: words, told: upper(words), help, name: upper(words) };
  },
  next: (first, then) => {
    const steps = stepsTo(keyOf(first), keyOf(then));
    const right = 4 + steps;
    const way = steps > 0 ? 'up' : 'down';
    const notes = `${first}:1,4 ${then}:1`;
    return {
      title: 'Which finger plays the next note?', paper: { ...written({ r: notes }), plain: true }, solved: { paper: { ...written({ r: `${notes},${right}` }), plain: true } }, answers: ['1', '2', '3', '4', '5'], right: String(right),
      yes: `finger ${right}`, told: `Finger ${right}`, help: `In the right hand one key ${way} is one finger ${way}: from 4 to ${right}.`, name: `The finger after ${nameOf(keyOf(first))}`,
    };
  },

  // --- a bar of a song ---
  with: (song, bar) => {
    const { paper, right, left } = barOf(song, Number(bar), 2);
    const low = left.filter((step) => step.keys.length).at(-1)!;
    const notes = right.filter((step) => step.keys.length);
    const nth = notes.findIndex((step) => step.at === low.at);
    const name = nameOf(low.keys[0]);
    const lit = [soundId('l', low.at)];
    return {
      title: `Which note comes with low ${name}?`, paper: { ...paper, lit }, solved: { paper: { ...paper, lit: [...lit, soundId('r', low.at)] } }, answers: notes.map((_, i) => TH[i]), right: TH[nth],
      yes: `the ${PLACE[nth]} note`, told: `The ${PLACE[nth]} note`, help: `Look straight up from the low ${name}. Above it stands ${nameOf(notes[nth].keys[0])}.`, name: 'Two notes together',
    };
  },
  change: (song, bar) => {
    const { paper, chords: [first, then] } = barOf(song, Number(bar), 3);
    const on = then.at + 1;
    return {
      title: `On which beat is chord ${then.name}?`, paper: { ...paper, named: true }, answers: ['1', '2', '3', '4'], right: String(on),
      yes: `on ${on}`, told: `On beat ${on}`, help: `A name stands above the beat where its chord begins: ${first.name} above ${first.at + 1}, ${then.name} above ${on}.`, name: 'Two chords in one bar',
    };
  },
  time: (beats) => {
    const [, , words] = lengthOf(beats);
    // Not bar 1: with the note before it there would be two bars, and one of them has a single beat.
    return {
      title: 'How many beats in each bar?', paper: barOf('bon', 2, 1).paper, answers: ['2', '3', '4', '6'], right: String(songOf('bon').beats),
      yes: words.replace(' beats', ''), told: upper(words), help: 'The upper number at the start says how many beats a bar has.', name: `${upper(words)} in a bar`,
    };
  },
  begins: (id) => {
    const song = songOf(id);
    const on = song.beats - song.pickup.reduce((sum, note) => sum + note.beats, 0) + 1;
    return {
      title: 'On which beat does it begin?', paper: barOf(id, 1, 1).paper, answers: ['1', '2', '3'], right: String(on),
      yes: `on ${on}`, told: `On beat ${on}`, help: `The 1 comes after the first bar line. The note before it is beat ${on}.`, name: 'The note before bar 1',
    };
  },

  // --- chords at the piano ---
  two: (chord) => chordPage(chord, 'l', 2),
  three: (chord) => chordPage(chord, 'l', 3),
  right: (chord) => chordPage(chord, 'r', 3),
  deep: (chord) => {
    const { deep } = pianoShape(chord);
    const name = nameOf(deep);
    return {
      title: `Tap the deep note for ${chord}`, big: chord, under: 'left hand, one deep note', keys: { from: 36, to: 47, hand: 'l', right: [deep], fingers: { [deep]: deepFinger(deep)! } },
      yes: name, told: `${chord} has the deep note ${name}`, help: `The big letter is the note.${chord.endsWith('m') ? ' The small m does not change it.' : ''}`, name: `The deep note for ${chord}`,
    };
  },
  // Only for two chords in which a finger stays: elsewhere the question would be a trap.
  stays: (first, then) => {
    const { stay: [finger] } = wayAtPiano(shapeFor(first, 'l', 2), shapeFor(then, 'l', 2));
    return {
      title: `${first} to ${then}: which finger stays?`, big: `${first} → ${then}`, under: 'left hand, two notes', answers: ['Thumb', 'Finger 2', 'None'], right: `Finger ${finger}`, solved: { pair: [first, then] },
      yes: `finger ${finger} stays`, told: `Finger ${finger} stays`, help: 'Finger 2 stays on F. Only the thumb moves, from A back to G.', name: `From ${first} to ${then}`,
    };
  },

  // Only for the ticks of "Place me again". Whoever learned a chord somewhere else holds it in another way, but knows its name.
  chord: (how, name) => {
    const hand = how[0] as Hand;
    const lit = shapeFor(name, hand, Number(how[1]) as 2 | 3);
    return {
      title: 'Which chord is this?', keys: { from: hand === 'l' ? 41 : 53, to: hand === 'l' ? 64 : 76, hand, lit, unnamed: true }, answers: name === 'Dm' ? ['Am', 'Dm', 'F', 'G'] : ['Am', 'C', 'F', 'G7'], right: name,
      yes: name, told: `This is ${name}`, help: `The keys of ${name} are ${listed(lit.map(([key]) => nameOf(key)))}.`, name: `The keys of ${name}`,
    };
  },

  // --- by ear ---
  rhythm: (...words) => {
    const rhythm = words.join(' ');
    return { title: 'Which rhythm do you hear?', rhythms: [rhythm, ...nearly(rhythm)], yes: 'that was it', told: 'It was this one', help: 'Hear it once more, and follow the blocks.', name: 'A rhythm by ear' };
  },

  // --- the guitar ---
  tab: (string) => {
    const right = string === '1' ? 'The thinnest' : 'The thickest';
    return {
      title: 'Which string is this note on?', tab: [Number(string), 0], answers: ['The thinnest', 'In the middle', 'The thickest'], right,
      yes: right.toLowerCase(), told: `${right} string`, help: 'In tab the thinnest string is the top line, and the thickest one the bottom line.', name: `The ${string === '1' ? 'top' : 'bottom'} line in tab`,
    };
  },
  dot: (number) => fingerPage(number, FINGERS[Number(number)], 'on the guitar', 'On the guitar the thumb has no number, and the index finger is 1.'),
  box: (chord) => ({ title: `Which box is ${chord}?`, boxes: [chord, ...BOXES[chord].beside], yes: chord, told: `This is ${chord}`, help: BOXES[chord].help, name: `The box of ${chord}` }),
  from: (chord) => {
    // The strings from the thickest on, as the player fingers the chord. A cross is a string that stays silent.
    const box = shapeOf(chord)!;
    const first = ['6', '5', '4'].find((string) => box[string] !== 'x')!;
    const crosses = first === '6' ? 'no cross, so all six strings sound.' : first === '5' ? 'a cross over string 6: that one stays silent.' : 'crosses over strings 6 and 5: those stay silent.';
    return {
      title: `${chord}: where does the strum begin?`, big: chord, under: chord === 'G' ? 'the wide one' : undefined, answers: ['String 6', 'String 5', 'String 4'], right: `String ${first}`, solved: { show: { chords: [chord] } },
      yes: `string ${first}`, told: `String ${first}`, help: `The box of ${chord} has ${crosses}`, name: `Where the strum of ${chord} begins`,
    };
  },
  strum: (marks) => {
    const [, right, words] = lengthOf(String(marks.length / 2));
    const { said, help } = STRUMS[marks];
    return {
      title: 'How many beats is this strum?', big: said, answers: ['3', '4', '6', '8'], right, solved: { show: { strum: [{ marks, beats: Number(right) }] } },
      yes: words.replace(' beats', ''), told: upper(words), help, name: said,
    };
  },
};

export function pageOf(id: string): Page {
  const [kind, ...words] = id.split(' ');
  if (!PAGES[kind]) throw new Error(`There is no question "${id}"`);
  return PAGES[kind](...words);
}

/** The first words after a wrong answer: what was tapped instead. A right letter in the wrong place says where, or the page would call the same key right and wrong. */
export function instead({ keys }: Page, tapped: string | number[]): string {
  // The words of a button stand in quotes. A number and the name of a chord speak for themselves.
  if (typeof tapped === 'string') return `You tapped ${/^[\d½]+$|^[A-G](m|maj)?\d?$/.test(tapped) ? tapped : `“${tapped}”`}. `;
  const [key, ...more] = tapped;
  if (more.length) return `Not ${listed(tapped.map((one) => nameOf(one)))}. `;
  const [right] = keys!.right!;
  return `Not ${isBlack(key) && !isBlack(right) ? 'a black key' : key === 60 ? 'middle C' : `${(key - right) % 12 ? '' : `the ${key > right ? 'high' : 'low'} `}${nameOf(key)}`}. `;
}

// ---------- rhythms that are nearly the same ----------

/** The moments at which something is struck. Two rhythms with the same moments sound alike. */
export function strokesOf(rhythm: string): string {
  let at = 0;
  return rhythmOf(rhythm).flat().map((long) => { const now = at; at += long; return now; }).join(' ');
}

/**
 * Two rhythms that a beginner could take for this one, and as long. What is easy to miss comes first: long and short made
 * equal, a short note that got lost, long and short in the other order, two notes joined, and a long note cut in two.
 */
export function nearly(rhythm: string): string[] {
  const bars = rhythmOf(rhythm);
  const all = bars.flatMap((bar, b) => bar.map((long, i) => ({ b, i, long, next: bar[i + 1] })));
  const pairs = all.filter(({ next }) => next !== undefined);
  /** The rhythm with other notes in the place of so many of a bar. */
  const having = ({ b, i }: { b: number; i: number }, count: number, other: number[]) =>
    bars.map((bar, n) => (n === b ? [...bar.slice(0, i), ...other, ...bar.slice(i + count)] : bar).join(' ')).join(' | ');
  const found = [
    ...pairs.filter(({ long, next }) => long > next && [1, 2].includes(long + next)).map((one) => having(one, 2, [(one.long + one.next) / 2, (one.long + one.next) / 2])),
    ...pairs.filter(({ long, next }) => next < 1 && Number.isInteger(long + next)).map((one) => having(one, 2, [one.long + one.next])),
    ...pairs.filter(({ long, next }) => long !== next).map((one) => having(one, 2, [one.next, one.long])),
    ...pairs.filter(({ long, next }) => long === 1 && next === 1).map((one) => having(one, 2, [2])),
    ...all.filter(({ long }) => [2, 3, 4].includes(long)).map((one) => having(one, 1, one.long === 2 ? [1, 1] : [2, one.long - 2])),
  ];
  const heard = new Set([strokesOf(rhythm)]);
  return found.filter((one) => { const strokes = strokesOf(one); return !heard.has(strokes) && heard.add(strokes); }).slice(0, 2);
}
