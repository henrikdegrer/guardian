// The song list in an order that helps: first what the player can play now, then what is one small thing away.
import type { Step } from '../lessons/types';
import type { Progress } from '../lib/progress';
import { chordsOf, guitarPiece, type AnyPiece, type GuitarPiece } from '../music/piece';
import type { Song } from '../types';

const made = new WeakMap<Song, GuitarPiece>();
/** The song as the stand shows it. It is made once. */
export function pieceOf(song: Song): GuitarPiece {
  let piece = made.get(song);
  if (!piece) made.set(song, piece = guitarPiece(song));
  return piece;
}

export interface Group {
  id: 'now' | 'near' | 'later';
  name: string;
  /** Why these songs are here, in a few words. */
  why: string;
  songs: AnyPiece[];
}

/** The chords the player has met: those of the finished steps, and those of the present one once its cards were shown. */
export const knownChords = (steps: Step[], progress: Progress): ReadonlySet<string> =>
  new Set(steps.filter((step) => progress.done[step.id] || progress.cards[step.id]).flatMap((step) => step.chords));

/** The chords of a song that the player does not know yet. */
export const newChords = (piece: AnyPiece, known: ReadonlySet<string>): string[] => chordsOf(piece).filter((name) => !known.has(name));

export function groupsOf(pieces: AnyPiece[], known: ReadonlySet<string>): Group[] {
  const all = pieces.map((piece) => ({ piece, far: newChords(piece, known).length })).sort((a, b) => a.piece.title.localeCompare(b.piece.title, 'en'));
  const pick = (test: (far: number) => boolean) => all.filter((x) => test(x.far)).map((x) => x.piece);
  const groups: Group[] = [
    { id: 'now', name: 'You can play these now', why: 'You know every chord.', songs: pick((far) => far === 0) },
    { id: 'near', name: 'One new chord away', why: 'Everything else you know.', songs: pick((far) => far === 1) },
    { id: 'later', name: 'Later', why: 'Two or more new chords.', songs: pick((far) => far > 1) },
  ];
  return groups.filter((group) => group.songs.length);
}

/** Letters without accents and signs, so that "Fur Elise" and "Knockin on" find their songs. */
const bare = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’`]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
/** Songs whose name or artist holds the text. */
export const search = (pieces: AnyPiece[], text: string): AnyPiece[] => pieces.filter((p) => bare(`${p.title} ${p.by}`).includes(bare(text)));
