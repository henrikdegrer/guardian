// What a quick question can be about, one thing after the other, with the card that explains it. A card is named by its step
// and its title and never by its place: places move when a step gets a new card. What the page of a thing shows is in
// thingPages.ts, and when it comes in quiz.ts.

export interface Thing {
  /** The answers are kept under this name, so it never changes: "note 65". Its first word is the kind of question. */
  id: string;
  step: string;
  /** The title of the card that explains it. */
  card: string;
  /** The step from which on it is asked, when that is a later one than the step of its card. */
  from?: string;
  /**
   * It may be asked before its card. When two such things of a card are known, the player does not need the card. Only for
   * what is read, never for a chord or for what a hand does, and only when the question asks what the card teaches: everybody
   * sees which of two notes stands higher, but the card says what that means for the hand.
   */
  ahead?: true;
}

const of = (step: string, card: string, ids: string[], more: Pick<Thing, 'from' | 'ahead'> = {}): Thing[] => ids.map((id) => ({ id, step, card, ...more }));
const ahead = { ahead: true } as const;

/** The things of a card come in this order. */
export const PIANO: Thing[] = [
  ...of('sit-and-sound', 'Find C and D', ['key C', 'key D']),
  ...of('sit-and-sound', 'The thumb is 1', ['finger 5', 'finger 2', 'finger 3']),

  ...of('read-by-step', 'Two places to know', ['note 60', 'note 67'], ahead),
  ...of('read-by-step', 'Two places to know', ['note 64', 'note 62', 'note 65']),
  ...of('read-by-step', 'Two places to know', ['note 69', 'note 72', 'note 71', 'note 74'], { from: 'connected-notes' }),
  ...of('read-by-step', 'Two places to know', ['note 76', 'note 79', 'note 77'], { from: 'moving-hand' }),
  ...of('read-by-step', 'Up, down or the same', ['way up', 'way same', 'way down']),
  ...of('read-by-step', 'How long a note lasts', ['beats 2', 'beats 1.5'], ahead),
  ...of('read-by-step', 'How long a note lasts', ['beats 4', 'beats 1', 'beats 3', 'beats 0.5']),
  ...of('read-by-step', 'One note for the left thumb', ['low G']),
  ...of('read-by-step', 'Signs for silence', ['rest 1', 'rest 2'], ahead),

  ...of('both-hands', 'Where the left hand lives', ['left C', 'left G', 'left F']),
  ...of('both-hands', 'The lower staff', ['note 48', 'note 53'], ahead),
  ...of('both-hands', 'The lower staff', ['note 55']),
  ...of('both-hands', 'The lower staff', ['note 52', 'note 50'], { from: 'two-whole-songs' }),

  ...of('two-whole-songs', 'Two low notes in one bar', ['with oj 9']),
  ...of('connected-notes', 'A new place for the hand', ['key B', 'key A']),
  ...of('moving-hand', 'What the small numbers say', ['next F4 E4', 'next G5 A5', 'next C5 B4']),
  ...of('moving-hand', 'Six keys, five fingers', ['thumb G4', 'thumb F4']),

  ...of('c-and-g7', 'C: two notes you know', ['two C']),
  ...of('c-and-g7', 'G7: F and G', ['two G7']),
  ...of('c-and-g7', 'Letters above the notes', ['change oj 9']),
  ...of('f-chord', 'F: finger 2 and the thumb', ['two F']),
  ...of('f-chord', 'From F to G7', ['stays F G7']),
  ...of('three-beats', 'ONE, two, three', ['time 3']),
  ...of('three-beats', 'It begins on 3', ['begins bon']),
  ...of('thumb-under', 'Sharp, flat and natural', ['note 66', 'note 70']),
  ...of('read-jumps', 'From line to line', ['jump E4 G4', 'jump C5 G4'], ahead),
  ...of('read-jumps', 'From line to line', ['jump G4 A4']),

  ...of('whole-chords', 'One more note in each chord', ['three C']),
  ...of('whole-chords', 'From C to G7', ['three G7']),
  ...of('whole-chords', 'From C to F', ['three F']),
  ...of('songs-from-chords', 'C and G', ['right C', 'right G']),
  ...of('songs-from-chords', 'C, Am, F: one note moves', ['right Am', 'right F']),
  ...of('songs-from-chords', 'Five deep notes', ['deep Am', 'deep Dm', 'deep F']),
  ...of('songs-from-chords', 'Dm', ['right Dm']),
  ...of('minor-songs', 'From C to Am: one key', ['three Am']),
  ...of('minor-songs', 'E7 has a black key', ['three E7']),
  ...of('minor-songs', 'Dm: the thumb stays', ['three Dm']),
];

/** The guitar has no lines to read, so none of its things is asked before its card. */
export const GUITAR: Thing[] = [
  ...of('sit-and-tune', 'Your first tab', ['tab 1', 'tab 6']),
  ...of('two-chords-one-song', 'Em and D6/9', ['dot 2', 'dot 3', 'box Em']),
  ...of('light-clean-touch', 'E, one finger more', ['box E']),
  ...of('one-finger-stays', 'A: three side by side', ['box A', 'from A']),
  ...of('one-finger-stays', 'D: a small triangle', ['box D', 'from D']),
  ...of('down-and-up', 'D is down, U is up', ['strum D-DUD-DU']),
  ...of('wide-g', 'G uses all six strings', ['box G', 'from G']),
  ...of('c-and-am', 'Am: E, one string over', ['box Am']),
  ...of('c-and-am', 'C: only finger 3 moves', ['box C', 'from C']),
  ...of('c-and-am', 'An easy F', ['box Fmaj7']),
  ...of('chords-that-lead-home', 'D7: finger 1 stays', ['box D7']),
  ...of('chords-that-lead-home', 'A7 and E7: leave a gap', ['box E7', 'box A7']),
  ...of('strum-with-a-gap', 'Miss on beat three', ['strum D-DU-UDU']),
  ...of('one-finger-two-strings', 'Dm, the dark D', ['box Dm']),
];

export const THINGS: Thing[] = [...PIANO, ...GUITAR];
