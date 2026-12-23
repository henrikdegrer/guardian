// The words of this draft that the kit does not have: what stands large on the stage for every part of the day, and
// what a step of the road is about, with a song that shows it.
import type { Instrument, View } from '../kit/piece';
import type { AnyPiece } from '../kit/piece';
import type { PartKind } from '../kit/plan';
import { about, chordsOf, newChords } from '../kit/songs';

export interface Words { title: string; line: string }

/** The large line on the stage says what to do, the smaller one how. */
export const partWords: Record<Instrument, Record<PartKind, Words>> = {
  guitar: {
    ready: { title: 'Tune the six strings', line: 'Tap a string. Turn the peg until yours sounds the same.' },
    new: { title: 'The hand never stops', line: 'Let it swing, also when it misses the strings.' },
    drill: { title: 'One chord, the whole pattern', line: 'Over and over. Think only of this: the hand never stops.' },
    hard: { title: 'From A7 to D7', line: 'Slowly, until it runs.' },
    song: { title: 'Jingle Bells', line: 'From start to end. A late chord is fine, a stopped hand is not.' },
    fun: { title: 'Silent Night', line: 'A melody you like.' },
  },
  piano: {
    ready: { title: 'Sit and let the arms hang', line: 'The forearms are level with the keys. Let one note ring until it is quiet.' },
    new: { title: 'Left hand soft, tune loud', line: 'Press the left hand softly, with a free wrist.' },
    drill: { title: 'The left hand alone', line: 'One soft note in every bar. The app plays the tune.' },
    hard: { title: 'Bars 5 to 8', line: 'Here the left hand moves. Go slowly.' },
    song: { title: 'Jingle Bells', line: 'From start to end. If you slip, go on.' },
    fun: { title: 'Ode to Joy', line: 'Something you know already.' },
  },
};

export interface StepShow {
  /** What the step is about, in a line. */
  line: string;
  /** A song that shows it, and how it is shown. */
  song: string;
  view: View;
  level: number;
}

export const stepShows: Record<Instrument, StepShow[]> = {
  guitar: [
    { line: 'Thigh, chest and forearm hold it, so both hands are free.', song: 'hn', view: 'chords', level: 1 },
    { line: 'Two fingers each, and already a whole song.', song: 'hn', view: 'chords', level: 1 },
    { line: 'Down on every beat, as even as walking.', song: 'hn', view: 'chords', level: 2 },
    { line: 'Three chords for hundreds of songs. The new one comes on the 1.', song: 'jp', view: 'chords', level: 2 },
    { line: 'The hand keeps moving, also when a chord comes late.', song: 'jb', view: 'chords', level: 3 },
    { line: 'A line is a string, a number is a fret.', song: 'oj', view: 'notes', level: 2 },
    { line: 'Press just enough for a clear sound, close to the fret.', song: 'al', view: 'notes', level: 2 },
    { line: 'Three shapes that lie close together.', song: 'wt', view: 'chords', level: 2 },
    { line: 'The fingers leave a little early, so the chord is in time.', song: 'cr', view: 'chords', level: 3 },
    { line: 'One strong beat, two light ones.', song: 'ag', view: 'chords', level: 2 },
    { line: 'First the low string, then the others.', song: 'os', view: 'chords', level: 3 },
    { line: 'One finger across the strings. A little every day.', song: 'lb', view: 'chords', level: 2 },
    { line: 'One string after the other, always in the same order.', song: 'hr', view: 'notes', level: 2 },
    { line: 'The tune on top, the chord below it.', song: 'sn', view: 'notes', level: 5 },
  ],
  piano: [
    { line: 'The arm hangs from the shoulder and carries the hand.', song: 'jingle', view: 'notes', level: 1 },
    { line: 'Let a finger sink into the key and listen until it is quiet.', song: 'jingle', view: 'notes', level: 1 },
    { line: 'Hear a short rhythm, play it back on one key.', song: 'jingle', view: 'notes', level: 1 },
    { line: 'Every finger has its own key, from C to G.', song: 'ode', view: 'notes', level: 1 },
    { line: 'The right hand plays, the left one rests.', song: 'jingle', view: 'notes', level: 1 },
    { line: 'Steps up and steps down, without a jump.', song: 'ode', view: 'notes', level: 1 },
    { line: 'One key comes up just as the next one goes down.', song: 'al', view: 'notes', level: 1 },
    { line: 'One low note in every bar, softer than the tune.', song: 'ode', view: 'notes', level: 2 },
    { line: 'The left hand joins the tune with one soft note in every bar.', song: 'jingle', view: 'notes', level: 2 },
    { line: 'The hand moves once, then the thumb leads it back.', song: 'twinkle', view: 'notes', level: 2 },
    { line: 'One strong beat, two light ones.', song: 'hb', view: 'notes', level: 2 },
    { line: 'The hand travels and lands softly.', song: 'susanna', view: 'notes', level: 2 },
    { line: 'A whole scale in one line. The thumb slips under the hand.', song: 'joy', view: 'notes', level: 2 },
    { line: 'Slow and singing, with two notes in the left hand.', song: 'silent', view: 'notes', level: 3 },
    { line: 'Three notes at once, held and quiet.', song: 'silent', view: 'notes', level: 4 },
    { line: 'The foot holds the sound while the hand moves.', song: 'ag', view: 'notes', level: 5 },
    { line: 'Songs that are with you everywhere, without the iPad.', song: 'ww', view: 'notes', level: 3 },
  ],
};

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
export const inWords = (n: number) => NUMBERS[n] ?? String(n);
export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** One line about a song on the stage: who wrote it, and what is new in it. */
export function songWords(piece: AnyPiece): string {
  if (piece.instrument === 'piano') return `${piece.by}. ${about(piece)}.`;
  const all = chordsOf(piece).length;
  const fresh = newChords(piece);
  const chords = `${capital(inWords(all))} ${all === 1 ? 'chord' : 'chords'}`;
  const known = all === 1 ? 'and you know it' : all === 2 ? 'and you know both' : 'and you know them all';
  return `${piece.by}. ${chords}${fresh.length ? `. New: ${fresh.join(', ')}.` : `, ${known}.`}`;
}

/** The second line of a song in the list, short enough for the column. */
export function rowWords(piece: AnyPiece): string {
  if (piece.instrument === 'piano') return about(piece).replace('Chords only: ', '');
  const fresh = newChords(piece);
  return fresh.length ? `New: ${fresh.join(' ')}` : chordsOf(piece).join(' ');
}
