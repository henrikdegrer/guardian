// What the three drafts show: the same day, the same session and the same road for each instrument, so that only the
// layout differs between them.
import strumBad from './art/strum-bad.svg?raw';
import strumGood from './art/strum-good.svg?raw';
import * as Draw from './piano/draw.js';
import { pieceById, type AnyPiece, type Instrument, type View } from './piece';

export type PartKind = 'ready' | 'new' | 'drill' | 'hard' | 'song' | 'fun';

export interface Part {
  kind: PartKind;
  /** The same six names for both instruments. */
  name: string;
  minutes: number;
  /** One line that says what to do. */
  say: string;
  /** The music of this part, if it has any. */
  play?: { piece: AnyPiece; view: View; level: number; tempo: number; loop?: { a: number; b: number } };
}

export interface Picture { svg: string; label: string; good: boolean }

export interface Plan {
  instrument: Instrument;
  name: string;
  /** Minutes of a whole session. */
  minutes: number;
  step: number;
  /** What today is about, in a few words. */
  title: string;
  goal: string;
  /** The only thing to think of while playing. */
  cue: string;
  pictures: Picture[];
  parts: Part[];
  song: AnyPiece;
  week: { done: number; goal: number };
  stages: { name: string; steps: { title: string; song?: boolean }[] }[];
}

const g = (id: string) => pieceById('guitar', id);
const p = (id: string) => pieceById('piano', id);

const guitar: Plan = {
  instrument: 'guitar',
  name: 'Guitar',
  minutes: 20,
  step: 5,
  title: 'Strum without stopping',
  goal: 'Your hand keeps moving, down and up, even when a chord comes late.',
  cue: 'the hand never stops',
  pictures: [
    { svg: strumGood, label: 'The forearm rests on the edge. The hand swings from the wrist.', good: true },
    { svg: strumBad, label: 'The whole arm goes up and down, and the wrist is stiff.', good: false },
  ],
  song: g('jb'),
  parts: [
    { kind: 'ready', name: 'Get ready', minutes: 2, say: 'Tune the six strings.' },
    { kind: 'new', name: 'New today', minutes: 3, say: 'Let the hand swing, also when it misses the strings.' },
    { kind: 'drill', name: 'Exercise', minutes: 4, say: 'One chord, the whole pattern, over and over.', play: { piece: g('jb'), view: 'chords', level: 3, tempo: 72, loop: { a: 0, b: 3 } } },
    { kind: 'hard', name: 'Hard bars', minutes: 4, say: 'From A7 to D7, slowly, until it runs.', play: { piece: g('jb'), view: 'chords', level: 3, tempo: 72, loop: { a: 5, b: 8 } } },
    { kind: 'song', name: 'Whole song', minutes: 5, say: 'Jingle Bells from start to end. A late chord is fine, a stopped hand is not.', play: { piece: g('jb'), view: 'chords', level: 3, tempo: 88 } },
    { kind: 'fun', name: 'For fun', minutes: 2, say: 'A melody you like.', play: { piece: g('sn'), view: 'notes', level: 2, tempo: 84 } },
  ],
  week: { done: 1, goal: 3 },
  stages: [
    { name: 'First sounds', steps: [{ title: 'The guitar sits still' }, { title: 'Two easy chords' }, { title: 'A strum on every beat' }] },
    { name: 'First songs', steps: [{ title: 'G, C and D in time' }, { title: 'Strum without stopping' }, { title: 'A melody from tab' }, { title: 'Light touch, clean strings' }] },
    { name: 'More songs', steps: [{ title: 'A, D and E' }, { title: 'Chord changes on the beat' }, { title: 'Three beats in a bar' }, { title: 'Chords with a bass note' }] },
    { name: 'Intermediate', steps: [{ title: 'The first barre chord' }, { title: 'Picking patterns' }, { title: 'Melody and chords together' }] },
  ],
};

const piano: Plan = {
  instrument: 'piano',
  name: 'Piano',
  minutes: 15,
  step: 9,
  title: 'Both hands together',
  goal: 'The left hand joins the tune with one soft note in every bar.',
  cue: 'left hand soft, tune loud',
  pictures: [
    { svg: Draw.sideHand('good', { hand: 'l' }), label: 'The wrist is level, the arm hangs free, the fingertip stands firm.', good: true },
    { svg: Draw.sideHand('sunk', { hand: 'l' }), label: 'The wrist sinks below the keys.', good: false },
  ],
  song: p('jingle'),
  parts: [
    { kind: 'ready', name: 'Get ready', minutes: 1, say: 'Sit, let the arms hang, let one note ring.' },
    { kind: 'new', name: 'New today', minutes: 2, say: 'Press the left hand softly, with a free wrist.' },
    { kind: 'drill', name: 'Exercise', minutes: 3, say: 'The left hand alone, one note in every bar.', play: { piece: p('jingle'), view: 'notes', level: 2, tempo: 72, loop: { a: 0, b: 3 } } },
    { kind: 'hard', name: 'Hard bars', minutes: 3, say: 'Bars 5 to 8, where the left hand moves.', play: { piece: p('jingle'), view: 'notes', level: 2, tempo: 66, loop: { a: 4, b: 7 } } },
    { kind: 'song', name: 'Whole song', minutes: 4, say: 'Jingle Bells from start to end. If you slip, go on.', play: { piece: p('jingle'), view: 'notes', level: 2, tempo: 76 } },
    { kind: 'fun', name: 'For fun', minutes: 2, say: 'Something you know already.', play: { piece: p('ode'), view: 'notes', level: 1, tempo: 80 } },
  ],
  week: { done: 3, goal: 5 },
  stages: [
    { name: 'First sounds', steps: [{ title: 'A free arm' }, { title: 'One finger, one note' }, { title: 'Echo a rhythm' }, { title: 'Five fingers, five keys' }] },
    { name: 'First songs', steps: [{ title: 'Jingle Bells, the tune', song: true }, { title: 'Ode to Joy, the tune', song: true }, { title: 'Connected notes' }, { title: 'A soft left hand' }, { title: 'Both hands together' }, { title: 'Twinkle, both hands', song: true }] },
    { name: 'More songs', steps: [{ title: 'Three beats in a bar' }, { title: 'Moving the hand' }, { title: 'The thumb passes under' }, { title: 'Silent Night', song: true }] },
    { name: 'Intermediate', steps: [{ title: 'Whole chords, softly' }, { title: 'The pedal' }, { title: 'Ten songs by heart', song: true }] },
  ],
};

export const plans: Record<Instrument, Plan> = { guitar, piano };

export type StepState = 'done' | 'now' | 'later';
/** The road as one list, with where the player is. */
export const roadOf = (plan: Plan) => {
  let n = 0;
  return plan.stages.map((stage) => ({ name: stage.name, steps: stage.steps.map((s) => { n += 1; return { ...s, n, state: (n < plan.step ? 'done' : n === plan.step ? 'now' : 'later') as StepState }; }) }));
};
export const stepCount = (plan: Plan) => plan.stages.reduce((sum, s) => sum + s.steps.length, 0);
export const minutesText = (n: number) => `${n} min`;
