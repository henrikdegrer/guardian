// What a player may be able to play already, in ten tiles for each instrument. "Place me again" asks with them, and so
// does the first screen for someone who plays a little. A sentence is taken from the quick check of its steps, and where
// that check counts changes the tile carries the same number with the same chords. One is not: the guitar's strum with
// a gap takes the question that asks whether the step is good enough to go on, a minute while you look away and talk.
// The last steps of a road have no tile: their own check comes when the player gets there.
import type { Instrument } from '../music/piece';

export interface Tile {
  name: string;
  /** What works nearly every time, as something the player can count, see or feel. */
  say: string;
  /** The steps this tile stands for, in the order of the road. */
  steps: string[];
  /** The page of thingPages.ts that whoever can do this answers at once. A tile about how a hand moves has none: no tap can show that. */
  ask?: string;
}

export const TILES: Record<Instrument, Tile[]> = {
  guitar: [
    { name: 'Sitting and tuning', say: 'You tune all six strings alone in about two minutes, and the guitar stays still when your left hand lets go.', steps: ['sit-and-tune'] },
    { name: 'A light touch', say: 'You pick the six strings of E one by one and all of them ring, four times out of five, and your hand stays fresh.', steps: ['light-clean-touch'], ask: 'box E' },
    { name: 'Two chords in time', say: 'You change between two chords in every bar, and your strumming hand never stops.', steps: ['two-chords-one-song', 'steady-hand'], ask: 'box Em' },
    { name: 'A, D and E', say: 'You count 30 or more changes in a minute with A and D, and with D and E, without looking at a chord box.', steps: ['one-finger-stays'], ask: 'box D' },
    { name: 'A tune from tab', say: 'You play a whole tune from tab in time, without starting over.', steps: ['tune-from-tab'], ask: 'tab 1' },
    { name: 'Down and up', say: 'You strum down and up, eight even strums in a bar, and your hand keeps swinging when the chord changes.', steps: ['down-and-up'] },
    { name: 'G, C and Am', say: 'You count 30 or more changes in a minute with D and G, with C and G, and with Am and C.', steps: ['wide-g', 'c-and-am'], ask: 'box Am' },
    { name: 'A whole song', say: 'You play a song with the app for three minutes, down and up, and your strumming hand keeps going the whole time.', steps: ['never-a-late-beat'] },
    { name: 'D7, A7 and E7', say: 'You find all three without looking them up, and count 30 or more changes in a minute with G and D7.', steps: ['chords-that-lead-home'], ask: 'box D7' },
    { name: 'The strum with a gap', say: 'You keep D‑DU‑UDU going for a minute while you look away and talk.', steps: ['strum-with-a-gap'] },
  ],
  piano: [
    { name: 'Sitting and finding C', say: 'You find middle C at once without counting keys, and your elbows are as high as the keys.', steps: ['sit-and-sound'], ask: 'key C' },
    { name: 'A tune with one hand', say: 'You play a short tune like Jingle Bells with your right hand, in time, and look at your hand only once or twice.', steps: ['tune-by-ear'] },
    { name: 'Reading step by step', say: 'You play a line you have never seen, with notes that stay or move to the next key, with one wrong key at most.', steps: ['read-by-step'], ask: 'note 65' },
    { name: 'Both hands', say: 'You play a whole song with both hands to the end: the tune on the right, one low note in each bar on the left.', steps: ['both-hands', 'two-whole-songs'], ask: 'note 48' },
    { name: 'Smooth, and the hand moves', say: 'You play a tune without gaps between the notes, and your hand moves to a new place in time.', steps: ['connected-notes', 'moving-hand'], ask: 'note 69' },
    { name: 'Chords with two notes', say: 'Left hand, two notes for each chord: you count 30 or more changes in a minute with C and G7, and 28 or more with C and F and with F and G7.', steps: ['c-and-g7', 'f-chord'], ask: 'chord l2 F' },
    { name: 'Three beats, long and short', say: 'You play a song in three beats with both hands, and a long note followed by a short one comes out in time.', steps: ['three-beats', 'dotted-notes'], ask: 'beats 1.5' },
    { name: 'Reading jumps', say: 'You play a new line in which notes also jump over a key, with one wrong key at most.', steps: ['read-jumps'], ask: 'note 77' },
    { name: 'Chords with three notes', say: 'Left hand, three notes for each chord: you count 30 or more changes in a minute with C and G7, and with C and F, and the tune stays louder.', steps: ['whole-chords'], ask: 'chord l3 F' },
    { name: 'Songs from chord names', say: 'Right hand, three notes for each chord: you count 30 or more changes in a minute with C and G, and with Am and F, and find Dm at once.', steps: ['songs-from-chords'], ask: 'chord r3 Dm' },
  ],
};

// ---------- quick questions about the ticks ----------

/** The answer about a tile, by its place in the list. */
export type TickAnswer = [tile: number, right: boolean];
/** So many right answers in a row are enough. */
const ENOUGH = 2;

/** The tile to ask about now, or -1: from the last one of the new ticks (`open`) down, each once, until two answers in a row were right. */
export function tickToAsk(tiles: Tile[], open: boolean[], given: TickAnswer[]): number {
  if (given.length >= ENOUGH && given.slice(-ENOUGH).every(([, right]) => right)) return -1;
  return tiles.map(({ ask }, i) => open[i] && !!ask && !given.some(([tile]) => tile === i)).lastIndexOf(true);
}

/**
 * The ticks that stay after the questions. Of the new ones (`open`) all up to the last right answer that has no wrong one
 * below it, also those without a question, or only those before the first question when nothing was right. The others get
 * the short check of their steps. That is strict on purpose: a tick too few costs one check, and one too many costs weeks.
 */
export function ticksKept(tiles: Tile[], ticked: boolean[], open: boolean[], given: TickAnswer[]): boolean[] {
  if (!given.length) return ticked;
  const wrong = Math.min(tiles.length, ...given.flatMap(([tile, right]) => (right ? [] : [tile])));
  const last = Math.max(tiles.findIndex(({ ask }) => ask) - 1, ...given.flatMap(([tile, right]) => (right && tile < wrong ? [tile] : [])));
  return ticked.map((on, i) => on && (!open[i] || i <= last));
}
