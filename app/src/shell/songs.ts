// The song list in an order that helps: first what the player can play now, then what is one small thing away.
import { judge, road } from '../lessons/plan';
import { inSeason, isWinter } from '../lessons/songs';
import type { Step } from '../lessons/types';
import type { Played } from '../lib/played';
import type { Progress } from '../lib/progress';
import { chordsOf, guitarPiece, type AnyPiece, type GuitarPiece } from '../music/piece';
import type { Song } from '../types';
import { pickedStep } from './road';

const made = new WeakMap<Song, GuitarPiece>();
/** The song as the stand shows it. It is made once. */
export function pieceOf(song: Song): GuitarPiece {
  let piece = made.get(song);
  if (!piece) made.set(song, piece = guitarPiece(song));
  return piece;
}

export const isOwn = (piece: AnyPiece): boolean => (piece.instrument === 'guitar' ? !!piece.song.imported : !!piece.song.addedAt);

/** What the player can do already, and where on the road the rest comes. */
export interface Skill {
  chords: ReadonlySet<string>;
  /** Can read a tune from tab. */
  tab: boolean;
  /** The number of the step that brings a chord, or the reading of tab. */
  opens: ReadonlyMap<string, number>;
}

/** What a tune asks for, beside the names of chords. */
const TAB = 'tab';
const TAB_STEP = 'tune-from-tab';

/** The chords of a step that were on its cards so far. One that is on no card counts from the first card on. */
function metIn(step: Step, cards: number): string[] {
  if (!cards) return [];
  const names = (show: Step['points'][number]['show']): string[] =>
    (!show ? [] : 'chords' in show ? show.chords : 'halves' in show ? [show.halves] : 'either' in show ? show.either : []);
  // A shape is called after its chord, like "G 1-2-3".
  const cardOf = (chord: string) => step.points.findIndex(({ show }) => names(show).some((name) => name === chord || name.startsWith(`${chord} `)));
  return step.chords.filter((chord) => cardOf(chord) < cards);
}

export function skillOf(steps: Step[], progress: Progress, now: number): Skill {
  const picked = pickedStep(progress);
  // A step that is worked on again was finished once, and one that passed its check is known too.
  const finished = (step: Step) => {
    const yes = progress.checks[step.id]?.yes ?? [];
    return !!progress.done[step.id] || (picked?.step === step.id && !!picked.done) || (yes.length > 0 && judge(yes) !== 'lesson');
  };
  const opens = new Map<string, number>();
  road(steps, now, progress).forEach((step, i) => {
    for (const thing of step.id === TAB_STEP ? [...step.chords, TAB] : step.chords) if (!opens.has(thing)) opens.set(thing, i + 1);
  });
  return {
    chords: new Set(steps.flatMap((step) => (finished(step) ? step.chords : metIn(step, progress.cards[step.id] ?? 0)))),
    tab: steps.some((step) => step.id === TAB_STEP && finished(step)),
    opens,
  };
}

/** What the player does not know yet of a song: its new chords, or, when it has no chords, the reading of tab. */
export const missing = (piece: AnyPiece, skill: Skill): string[] => {
  const chords = chordsOf(piece);
  return chords.length ? chords.filter((name) => !skill.chords.has(name)) : skill.tab ? [] : [TAB];
};

/** The number of the step after which nothing is missing any more, or 0 when the road does not lead there. */
export function opensAt(piece: AnyPiece, skill: Skill): number {
  const at = missing(piece, skill).map((name) => skill.opens.get(name) ?? 0);
  return at.includes(0) ? 0 : Math.max(0, ...at);
}

export interface Group {
  id: 'now' | 'tune' | 'near' | 'later';
  name: string;
  /** Why these songs are here, in a few words. */
  why: string;
  songs: AnyPiece[];
}

export function groupsOf(pieces: AnyPiece[], skill: Skill): Group[] {
  const placeOf = (piece: AnyPiece): Group['id'] => {
    const far = missing(piece, skill);
    if (!far.length && chordsOf(piece).length) return 'now';
    if (skill.tab && piece.views.includes('notes')) return 'tune';
    return far.length === 1 && far[0] !== TAB ? 'near' : 'later';
  };
  const all = pieces.map((piece) => ({ piece, place: placeOf(piece) })).sort((a, b) => a.piece.title.localeCompare(b.piece.title, 'en'));
  const pick = (id: Group['id']) => all.filter((x) => x.place === id).map((x) => x.piece);
  const groups: Group[] = [
    { id: 'now', name: 'You can play these now', why: 'You know every chord.', songs: pick('now') },
    { id: 'tune', name: 'You can play the tune', why: 'From tab. These chords are still new.', songs: pick('tune') },
    { id: 'near', name: 'One new chord', why: 'You know all the others.', songs: pick('near') },
    { id: 'later', name: 'Later', why: 'Two or more things are new.', songs: pick('later') },
  ];
  return groups.filter((group) => group.songs.length);
}

// ---------- the search ----------

/** Only letters and digits, without accents, so that "frere", "im yours" and "jingle  bells" find their songs. */
const bare = (text: string) => text.toLowerCase().normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '');
/** Songs whose name and artist hold every word of the text. */
export function search(pieces: AnyPiece[], text: string): AnyPiece[] {
  const words = text.split(/\s+/).map(bare).filter(Boolean);
  return pieces.filter((p) => { const all = bare(`${p.title} ${p.by}`); return words.every((word) => all.includes(word)); });
}

// ---------- three songs for one tap ----------

const DAY = 86_400_000;
export interface Offer { label: string; piece: AnyPiece }

/** The song played last, a favourite, and one small new thing. What is missing of these is filled up, so that there are always three. */
export function threeSongs(songs: Song[], skill: Skill, progress: Progress, played: Played, now: number): Offer[] {
  const pieces = songs.map(pieceOf);
  const groups = groupsOf(pieces, skill);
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
  const nearest = [...group('later')].sort((a, b) => missing(a, skill).length - missing(b, skill).length);
  const unheard = (piece: AnyPiece) => !heard.some((x) => x.piece === piece);
  const own = pieces.filter((piece) => isOwn(piece) && unheard(piece));
  const small = [...group('near').filter((piece) => opensAt(piece, skill)), ...group('tune'), ...group('now'), ...group('near'), ...nearest];
  const fresh = small.filter(unheard);
  const isCarol = (piece: AnyPiece | undefined) => piece?.shelf === 'christmas';
  const noCarolFirst = (list: AnyPiece[]) => [...list.filter((piece) => !isCarol(piece)), ...list];
  // One carol among the three is enough. A song the player has just added comes before all others.
  const news = (last && own[0]) ?? (isWinter(now) && !isCarol(last) && !isCarol(favourite) ? inSeason(fresh, songs, now) : noCarolFirst(fresh))[0];

  const labelOf = (piece: AnyPiece): string => {
    const chords = missing(piece, skill);
    const id = groups.find((g) => g.songs.includes(piece))?.id;
    if (isOwn(piece)) return 'Your own song';
    return id === 'now' ? 'You know its chords' : id === 'tune' ? 'You can play its tune' : id === 'near' ? `One new chord, ${chords[0]}` : 'To listen to';
  };
  const out: Offer[] = [];
  const add = (piece: AnyPiece | undefined, label: string) => { if (piece && !out.some((offer) => offer.piece === piece)) out.push({ label, piece }); };
  // Whoever comes with songs of their own and has played nothing here yet finds these first.
  if (!last) for (const piece of own.slice(0, 3)) add(piece, labelOf(piece));
  add(last, 'Last played');
  add(favourite, 'A favourite');
  for (const piece of noCarolFirst([...group('now'), ...group('tune'), ...small])) if (piece !== news && out.length < (news ? 2 : 3)) add(piece, labelOf(piece));
  if (news && out.length < 3) add(news, labelOf(news));
  return out;
}
