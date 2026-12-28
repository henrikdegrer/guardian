// The song list in an order that helps: first what the player can play now, then what is one small thing away.
import { judge, road } from '../lessons/plan';
import { inSeason, isWinter } from '../lessons/songs';
import type { Course } from '../lessons/day';
import type { Step } from '../lessons/types';
import { partOf } from '../lib/library';
import type { Played } from '../lib/played';
import { isLeftOut, type Progress } from '../lib/progress';
import { chordsOf, guitarPiece, guitarPieces, pianoPiece, pianoPieces, type AnyPiece } from '../music/piece';
import type { Song } from '../types';
import { besidePiano, comesWith, levelNow, pianoGroups, pianoSkill, saidPiano, type PianoSkill } from './pianoSongs';
import { pickedStep } from './road';

const made = new WeakMap<Song, AnyPiece>();
/** The song as the stand shows it. It is made once. */
export function pieceOf(song: Song): AnyPiece {
  let piece = made.get(song);
  if (!piece) made.set(song, piece = song.piano ? pianoPiece(song.piano) : guitarPiece(song));
  return piece;
}

export const isOwn = (piece: AnyPiece): boolean => (piece.instrument === 'guitar' ? !!piece.song.imported : !!piece.song.addedAt);

/** The melody of the song is there to play, as tab or as notes. A riff, a picking pattern and an exercise have a tab too, but no melody. */
export const hasMelody = (piece: AnyPiece): boolean => piece.views.includes('notes') && (piece.instrument === 'piano' || partOf(piece.song) === 'melody');

/** What the player can do already, and where on the road the rest comes. */
export type Skill = GuitarSkill | PianoSkill;

/** On the guitar it is the chords that decide. At the piano it is what the hands can do, see pianoSongs.ts. */
interface GuitarSkill {
  instrument: 'guitar';
  chords: ReadonlySet<string>;
  /**
   * Chords that only count because their step was left out. Their songs can be played, but nobody has shown these chords
   * and nobody has asked about them, so no page may say that the player knows them.
   */
  out: ReadonlySet<string>;
  /** Can read a tune from tab. */
  tab: boolean;
  /** The step about tab was only left out: nobody has shown how tab is read. */
  tabOut: boolean;
  /** The number of the step that brings a chord, or the reading of tab. */
  opens: ReadonlyMap<string, number>;
  /** Exercises of our own that make no sense before their step has begun. They stand in the list, but Today does not offer them. */
  waiting: ReadonlySet<string>;
}

/** What a tune asks for, beside the names of chords. */
const TAB = 'tab';
const TAB_STEP = 'tune-from-tab';
/** An exercise of our own among the songs, and the step it belongs to. */
const OF_A_STEP: Record<string, string> = { bw: 'bass-note-then-strum' };

/** The chords of a step that were on its cards so far. One that is on no card counts from the first card on. */
function metIn(step: Step, cards: number): string[] {
  if (!cards) return [];
  const names = (show: Step['points'][number]['show']): string[] =>
    (!show ? [] : 'chords' in show ? show.chords : 'halves' in show ? [show.halves] : 'either' in show ? show.either : []);
  // A shape is called after its chord, like "G 1-2-3".
  const cardOf = (chord: string) => step.points.findIndex(({ show }) => names(show).some((name) => name === chord || name.startsWith(`${chord} `)));
  return step.chords.filter((chord) => cardOf(chord) < cards);
}

export function skillOf({ instrument, steps }: Pick<Course, 'instrument' | 'steps'>, progress: Progress, now: number): Skill {
  const picked = pickedStep(progress, instrument);
  // A step that is worked on again was finished once, and one that passed its check is known too.
  const finished = (step: Step) => {
    const yes = progress.checks[step.id]?.yes ?? [];
    return !!progress.done[step.id] || (picked?.step === step.id && !!picked.done) || (yes.length > 0 && judge(yes) !== 'lesson');
  };
  if (instrument === 'piano') return pianoSkill(steps, steps.filter(finished), road(steps, now, progress), progress);
  const opens = new Map<string, number>();
  road(steps, now, progress).forEach((step, i) => {
    for (const thing of step.id === TAB_STEP ? [...step.chords, TAB] : step.chords) if (!opens.has(thing)) opens.set(thing, i + 1);
  });
  // A step that is left out is behind the player, but only what was finished or shown on a card is known.
  const earned = (step: Step) => finished(step) && !(isLeftOut(progress, step.id) || (picked?.step === step.id && picked.done?.how === 'skipped' && !progress.done[step.id]));
  const known = new Set(steps.flatMap((step) => (earned(step) ? step.chords : metIn(step, progress.cards[step.id] ?? 0))));
  return {
    instrument,
    out: new Set(steps.flatMap((step) => (finished(step) ? step.chords : [])).filter((name) => !known.has(name))),
    chords: new Set(steps.flatMap((step) => (finished(step) ? step.chords : metIn(step, progress.cards[step.id] ?? 0)))),
    tab: steps.some((step) => step.id === TAB_STEP && finished(step)),
    tabOut: steps.some((step) => step.id === TAB_STEP && finished(step) && !earned(step) && !(progress.cards[step.id] ?? 0)),
    opens,
    waiting: new Set(Object.keys(OF_A_STEP).filter((id) => !steps.some((step) => step.id === OF_A_STEP[id] && (finished(step) || progress.cards[step.id])))),
  };
}

/** What the player does not know yet of a song: its new chords, or, when it has no chords, the reading of tab. */
const missing = (piece: AnyPiece, skill: GuitarSkill): string[] => {
  const chords = chordsOf(piece);
  return chords.length ? chords.filter((name) => !skill.chords.has(name)) : skill.tab ? [] : [TAB];
};

/** The number of the step after which nothing is missing any more, or 0 when the road does not lead there. */
function opensAt(piece: AnyPiece, skill: GuitarSkill): number {
  const at = missing(piece, skill).map((name) => skill.opens.get(name) ?? 0);
  return at.includes(0) ? 0 : Math.max(0, ...at);
}

/** The chords of a song that only count because their step was left out. */
const leftOutIn = (piece: AnyPiece, skill: GuitarSkill): string[] => chordsOf(piece).filter((name) => skill.out.has(name));
/** "G", "G and C", "G and 2 more". */
const few = (names: string[]): string => (names.length < 3 ? names.join(' and ') : `${names[0]} and ${names.length - 1} more`);

/** What stands beside a song in the list: what is new in it, or how it begins, and the step that brings it. */
export function beside(piece: AnyPiece, skill: Skill, group: Group['id']): { text: string; step: number } {
  if (skill.instrument === 'piano') return besidePiano(piece, skill, group);
  const names = missing(piece, skill);
  // Two names are enough to see how far it is.
  return { text: names.slice(0, 2).join(' ') + (names.length > 2 ? ` +${names.length - 2}` : ''), step: group === 'near' || group === 'later' ? opensAt(piece, skill) : 0 };
}

/** Where a song opens the first time, when the road has an opinion on it. */
export const levelFor = (piece: AnyPiece, skill: Skill): number | undefined => (skill.instrument === 'piano' ? levelNow(piece, skill) || undefined : undefined);

export interface Group {
  id: 'own' | 'now' | 'tune' | 'low' | 'near' | 'later';
  name: string;
  /** Why these songs are here, in a few words. */
  why: string;
  songs: AnyPiece[];
}

export function groupsOf(pieces: AnyPiece[], skill: Skill): Group[] {
  if (skill.instrument === 'piano') return pianoGroups(pieces, skill);
  const placeOf = (piece: AnyPiece): Group['id'] => {
    const far = missing(piece, skill);
    if (!far.length && chordsOf(piece).length) return 'now';
    if (skill.tab && piece.views.includes('notes')) return 'tune';
    return far.length === 1 && far[0] !== TAB ? 'near' : 'later';
  };
  const all = pieces.map((piece) => ({ piece, place: placeOf(piece) })).sort((a, b) => a.piece.title.localeCompare(b.piece.title, 'en'));
  const pick = (id: Group['id']) => all.filter((x) => x.place === id).map((x) => x.piece);
  // "You know" is only said of what was finished or shown. Where a group leans on steps that were left out, it says so.
  const leans = (id: Group['id']) => pick(id).some((piece) => leftOutIn(piece, skill).length > 0);
  const groups: Group[] = [
    { id: 'now', name: 'You can play these now', why: leans('now') ? 'Every chord is behind you, some in steps you left out.' : 'You know every chord.', songs: pick('now') },
    { id: 'tune', name: 'You can play the tune', why: skill.tabOut ? 'From tab, in a step you left out. These chords are still new.' : 'From tab. These chords are still new.', songs: pick('tune') },
    { id: 'near', name: 'One new chord', why: leans('near') ? 'The others are behind you, some in steps you left out.' : 'You know all the others.', songs: pick('near') },
    { id: 'later', name: 'Later', why: 'Two or more things are new.', songs: pick('later') },
  ];
  return groups.filter((group) => group.songs.length);
}

// ---------- the search ----------

/** Only letters and digits, without accents, so that "frere", "im yours" and "jingle  bells" find their songs. */
const bare = (text: string) => text.toLowerCase().normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '');
/** The other names in the line under a title: “Itsy Bitsy Spider”, or from Peer Gynt. Its key, its time and its hints are no names. */
const namesIn = (meta: string) => (meta.match(/“[^”]+”|\bfrom [^·]+/g) ?? []).map((name) => name.replace(/^from /, '')).join(' ');
/** What else the songs of the app are called: in Swedish, from the list of the piano, and in that line, from the one of the guitar. A song has the same id in both. */
const called = new Map<string, string>(pianoPieces.map(({ id, song }) => [id, song.swedish ?? '']));
for (const { id, song } of guitarPieces) called.set(id, `${called.get(id) ?? ''} ${namesIn(song.meta)}`);
/** Songs whose names and artist hold every word of the text. */
export function search(pieces: AnyPiece[], text: string): AnyPiece[] {
  const words = text.split(/\s+/).map(bare).filter(Boolean);
  return pieces.filter((p) => { const all = bare(`${p.title} ${p.by} ${called.get(p.id) ?? ''}`); return words.every((word) => all.includes(word)); });
}

// ---------- three songs for one tap ----------

const DAY = 86_400_000;
export interface Offer { label: string; piece: AnyPiece }

/** The song played last, a favourite, and one small new thing. What is missing of these is filled up, so that there are always three. */
export function threeSongs(songs: Song[], skill: Skill, progress: Progress, played: Played, now: number): Offer[] {
  const pieces = songs.map(pieceOf);
  const groups = groupsOf(skill.instrument === 'guitar' ? pieces.filter(({ id }) => !skill.waiting.has(id)) : pieces, skill);
  // A song counts as played on the stand and in the lessons alike.
  const heard = pieces.flatMap((piece) => {
    const [stand, lesson] = [played[piece.id], progress.songs[piece.id]];
    const at = Math.max(stand?.at ?? 0, lesson?.at ?? 0);
    return at ? [{ piece, at, times: (stand?.times ?? 0) + (lesson?.times ?? 0) }] : [];
  }).sort((a, b) => b.at - a.at);
  const last = heard[0]?.piece;
  const favourite = heard.slice(1).filter((x) => x.times > 1).sort((a, b) => b.times - a.times)[0]?.piece;

  // Every day begins at another place of a group.
  const turn = <T,>(list: T[]): T[] => { const at = list.length ? Math.floor(now / DAY) % list.length : 0; return [...list.slice(at), ...list.slice(0, at)]; };
  const group = (id: Group['id']) => turn(groups.find((g) => g.id === id)?.songs ?? []);
  /** The songs with something new, the nearest first. At the piano a song that can be played already is new enough. */
  const smallNews = (): AnyPiece[] => {
    if (skill.instrument === 'piano') {
      // The step of a song is looked up once and not at every comparison: the start page waits for this list.
      const waiting = [...group('near'), ...group('later')].map((piece) => ({ piece, step: comesWith(piece, skill) || 99 }));
      return [...group('now'), ...group('low'), ...waiting.sort((a, b) => a.step - b.step).map(({ piece }) => piece)];
    }
    const nearest = [...group('later')].sort((a, b) => missing(a, skill).length - missing(b, skill).length);
    return [...group('near').filter((piece) => opensAt(piece, skill)), ...group('tune'), ...group('now'), ...group('near'), ...nearest];
  };
  const unheard = (piece: AnyPiece) => !heard.some((x) => x.piece === piece);
  const own = pieces.filter((piece) => isOwn(piece) && unheard(piece));
  const small = smallNews();
  const fresh = small.filter(unheard);
  const isCarol = (piece: AnyPiece | undefined) => piece?.shelf === 'christmas';
  const noCarolFirst = (list: AnyPiece[]) => [...list.filter((piece) => !isCarol(piece)), ...list];
  // One carol among the three is enough. A song the player has just added comes before all others.
  const news = (last && own[0]) ?? (isWinter(now) && !isCarol(last) && !isCarol(favourite) ? inSeason(fresh, songs, now) : noCarolFirst(fresh))[0];

  const labelOf = (piece: AnyPiece): string => {
    if (isOwn(piece)) return 'Your own song';
    if (skill.instrument === 'piano') return saidPiano(piece, skill);
    const chords = missing(piece, skill);
    const id = groups.find((g) => g.songs.includes(piece))?.id;
    const out = leftOutIn(piece, skill);
    if (id === 'now') return out.length ? `You left out ${few(out)}` : 'You know its chords';
    if (id === 'near') return out.length ? `${chords[0]} is new. You left out ${few(out)}` : `One new chord, ${chords[0]}`;
    return id === 'tune' ? (skill.tabOut ? 'In tab, which you left out' : 'You can play its tune') : 'To listen to';
  };
  const out: Offer[] = [];
  const add = (piece: AnyPiece | undefined, label: string) => { if (piece && !out.some((offer) => offer.piece === piece)) out.push({ label, piece }); };
  // Whoever comes with songs of their own and has played nothing here yet finds these first.
  if (!last) for (const piece of own.slice(0, 3)) add(piece, labelOf(piece));
  add(last, 'Last played');
  add(favourite, 'A favourite');
  for (const piece of noCarolFirst([...group('now'), ...group('tune'), ...group('low'), ...small])) if (piece !== news && out.length < (news ? 2 : 3)) add(piece, labelOf(piece));
  if (news && out.length < 3) add(news, labelOf(news));
  return out;
}
