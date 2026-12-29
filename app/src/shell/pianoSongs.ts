// The song list of the piano. On the guitar the chords of a song say whether it can be played. At the piano every song
// can be played in several ways, so the list says how to begin it: with the tune alone, with one low note, with two
// notes, or with whole chords. It follows from the steps that are finished.
import type { Step } from '../lessons/types';
import type { Progress } from '../lib/progress';
import { chordsOf, type AnyPiece } from '../music/piece';
import { isChart, type PianoSong } from '../piano';
import { opening } from '../piano/stand';
import type { Group } from './songs';

/** The songs have a stage from 1 to 4. The next one is reached when all steps up to one of these are finished. */
const STAGE_ENDS = ['two-whole-songs', 'f-chord', 'songs-from-chords'];
/** The steps that teach what the left hand adds. */
const LOW_NOTE = 'two-whole-songs';
const TWO_NOTES = 'c-and-g7';
const WHOLE_CHORDS = 'whole-chords';
/** In these tunes a finger goes over the thumb, or the thumb under the hand. A step of its own teaches that. */
const CROSSING = 'thumb-under';
const CROSSED = ['dh', 'ds', 'ww', 'hb', 'st', 'cc', 'can', 'gre', 'jw', 'gr', 'wk', 'nj', 'hab', 'blu', 'ent', 'cum'];
/** The left thumb takes notes of the tune, on the G below middle C. This step shows where it lies, and the page has two staves for it. */
const LEFT_THUMB = 'read-by-step';

/** What the player's hands can do after some steps. */
interface Hands {
  finished: ReadonlySet<string>;
  stage: number;
  chords: ReadonlySet<string>;
  /** The songs that a step has already brought as a whole, with the fullest level so far. */
  known: ReadonlyMap<string, number>;
}

export interface PianoSkill extends Hands {
  instrument: 'piano';
  /** The same for later: after every step of the road that is still open, with the number of that step. */
  later: { step: number; hands: Hands }[];
}

/** How much the player has to do in a song of a step. Where the app plays one hand, it is less than the level says. */
function levelIn({ level = 1, hand, view }: Step['songs'][number]): number {
  if (hand === 'l') return view === 'chords' ? 1 : 0;
  return hand === 'r' ? 1 : level;
}

function handsAfter(finished: Step[], begun: Step[], steps: Step[]): Hands {
  const ids = new Set(finished.map((step) => step.id));
  const ends = STAGE_ENDS.map((id) => steps.findIndex((step) => step.id === id));
  const stageOf = (step: Step) => 1 + ends.filter((end) => end >= 0 && steps.indexOf(step) > end).length;
  const passed = ends.flatMap((end, i) => (end >= 0 && steps.slice(0, end + 1).every((step) => step.winter || ids.has(step.id)) ? [i + 2] : []));
  const known = new Map<string, number>();
  for (const entry of [...finished, ...begun].flatMap((step) => step.songs)) {
    if (!entry.bars && !entry.part) known.set(entry.id, Math.max(known.get(entry.id) ?? 0, levelIn(entry)));
  }
  return { finished: ids, stage: Math.max(0, ...finished.map(stageOf), ...passed), chords: new Set(finished.flatMap((step) => step.chords)), known };
}

/** `road` is the road at this time of the year, whose numbers the player sees. */
export function pianoSkill(steps: Step[], finished: Step[], road: Step[], progress: Progress): PianoSkill {
  const begun = steps.filter((step) => !finished.includes(step) && (progress.cards[step.id] ?? 0) > 0);
  const open = road.filter((step) => !finished.includes(step));
  return {
    instrument: 'piano',
    ...handsAfter(finished, begun, steps),
    later: open.map((step, i) => ({ step: road.indexOf(step) + 1, hands: handsAfter([...finished, ...open.slice(0, i + 1)], begun, steps) })),
  };
}

/** The note that names a chord, or the one after the stroke in a chord like "D/F#". */
const lowOf = (chord: string): string => (/\/([A-G][#b]?)$/.exec(chord) ?? /^([A-G][#b]?)/.exec(chord))?.[1] ?? chord;

/** So many notes of a tune are for the left thumb. One alone, as in Ode to Joy, does not keep a tune waiting. */
const forThumb = (song: PianoSong): number => [...song.pickup, ...song.tune.flat()].filter((note) => note.left).length;

/** The level on which the player can begin a song of the app, or 0 when it is too early for it. */
function reached(song: PianoSong, chords: string[], { finished, stage, chords: taught, known }: Hands): number {
  const met = known.get(song.id) ?? 0;
  const all = chords.every((name) => taught.has(name));
  const low = song.chords.flatMap((bar) => bar.split(' ').filter(Boolean)).map(lowOf);
  if (isChart(song)) {
    // The low notes of a chart are single white keys with a name the player knows.
    return Math.max(met, finished.has(WHOLE_CHORDS) && all ? 3 : finished.has(LOW_NOTE) && low.every((name) => name.length === 1) ? 1 : 0);
  }
  if (stage < song.stage || (CROSSED.includes(song.id) && !finished.has(CROSSING)) || (forThumb(song) > 1 && !finished.has(LEFT_THUMB))) return met;
  if (finished.has(WHOLE_CHORDS) && all) return Math.max(met, 4);
  if (finished.has(TWO_NOTES) && all) return Math.max(met, 3);
  // Under a tune the first low notes are C, F and G. Others come with their chords.
  const near = new Set(['C', 'F', 'G', ...[...taught].map(lowOf)]);
  return Math.max(met, finished.has(LOW_NOTE) && low.every((name) => near.has(name)) ? 2 : 1);
}

const songOf = (piece: AnyPiece): PianoSong | null => (piece.instrument === 'piano' ? piece.song : null);

/** The level to begin with. Nobody knows how hard a sheet of the player's own is, so it opens as it is printed. */
export function levelNow(piece: AnyPiece, skill: PianoSkill): number {
  const song = songOf(piece);
  return !song ? 0 : song.addedAt ? opening(song).level : reached(song, chordsOf(piece), skill);
}

/** The number of the step after which a song can be played, or 0. */
export function comesWith(piece: AnyPiece, skill: PianoSkill): number {
  const song = songOf(piece);
  const chords = chordsOf(piece);
  return (song && skill.later.find(({ hands }) => reached(song, chords, hands) > 0)?.step) ?? 0;
}

const IN_A_TUNE = ['', 'tune', 'one low note', 'two notes', 'whole chords', 'broken chords'];
/** A chart has no tune, so its first level is something else than a tune with a low note under it. */
const IN_A_CHART = ['', 'only low notes', 'chords', 'whole chords', 'chord on each beat', 'broken chords'];
const wayOf = (song: PianoSong, level: number) => (song.left && level === 5 ? 'as printed' : (isChart(song) ? IN_A_CHART : IN_A_TUNE)[level]);

/** Of a chart the player has only the low notes, and the chords are still to come. It is less than a song. */
export function onlyLow(piece: AnyPiece, skill: PianoSkill): boolean {
  const song = songOf(piece);
  return !!song && !song.addedAt && isChart(song) && levelNow(piece, skill) === 1;
}

/** What stands beside a song in the list: how to begin it, or the step that brings it. */
export function besidePiano(piece: AnyPiece, skill: PianoSkill, group?: Group['id']): { text: string; step: number } {
  const song = songOf(piece);
  const level = levelNow(piece, skill);
  // The group of the low notes says it in its name.
  return song && level ? { text: group === 'low' ? '' : wayOf(song, level), step: 0 } : { text: '', step: comesWith(piece, skill) };
}

/** The same in a few words on the start page. */
export function saidPiano(piece: AnyPiece, skill: PianoSkill): string {
  const { text, step } = besidePiano(piece, skill);
  if (onlyLow(piece, skill)) return 'You can play the low notes';
  if (text) return text === 'tune' ? 'You can play the tune' : `You can play it with ${text}`;
  return step && isSoon(step, skill) ? `Comes with step ${step}` : 'To listen to';
}

/** So many steps ahead is soon. */
const SOON = 3;
const isSoon = (step: number, { later }: PianoSkill) => later.slice(0, SOON).some((one) => one.step === step);

export function pianoGroups(pieces: AnyPiece[], skill: PianoSkill): Group[] {
  const all = pieces
    .map((piece) => ({ piece, own: !!songOf(piece)?.addedAt, low: onlyLow(piece, skill), now: levelNow(piece, skill) > 0, step: comesWith(piece, skill) }))
    .sort((a, b) => a.piece.title.localeCompare(b.piece.title, 'en'));
  const songs = (list: typeof all) => list.map(({ piece }) => piece);
  const waiting = all.filter(({ own, now }) => !own && !now).sort((a, b) => (a.step || 99) - (b.step || 99));
  const groups: Group[] = [
    { id: 'own', name: 'Your own songs', why: 'From the sheets you have added.', songs: songs(all.filter(({ own }) => own)) },
    { id: 'now', name: 'You can play these now', why: 'The words beside a song say how to begin it.', songs: songs(all.filter(({ own, low, now }) => !own && !low && now)) },
    { id: 'low', name: 'You can play the low notes', why: 'One for each chord, with the left hand. The chords come later.', songs: songs(all.filter(({ low }) => low)) },
    { id: 'near', name: 'Soon', why: 'The next steps bring what is still missing.', songs: songs(waiting.filter(({ step }) => isSoon(step, skill))) },
    { id: 'later', name: 'Later', why: 'They need more steps of the road.', songs: songs(waiting.filter(({ step }) => !isSoon(step, skill))) },
  ];
  return groups.filter((group) => group.songs.length);
}
