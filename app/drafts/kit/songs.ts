// The song list in an order that helps: first what the player can play now, then what is one small thing away.
import { piecesOf, type AnyPiece, type Instrument } from './piece';
import { plans } from './plan';

export interface Group {
  id: 'now' | 'near' | 'later' | 'chords';
  name: string;
  /** Why these songs are here, in a few words. */
  why: string;
  songs: AnyPiece[];
}

/** The guitar chords the sample player knows on the day the drafts show. */
const KNOWN = new Set(['Em', 'D6/9', 'E', 'G', 'C', 'D', 'D7', 'A7']);
export const chordsOf = (piece: AnyPiece): string[] => [...new Set(piece.harmony.flat().filter(Boolean))];
/** The chords of a song that the player does not know yet. */
export const newChords = (piece: AnyPiece): string[] => chordsOf(piece).filter((name) => !KNOWN.has(name.replace(/\/[A-G][#b]?$/, '')));

/** How far the right hand has to travel for the tune, in half steps. */
function reach(piece: AnyPiece): number {
  if (!piece.views.includes('notes')) return 99;
  const notes = piece.sounds('notes', 1).filter((s) => s.hand !== 'l').flatMap((s) => s.pitches);
  return notes.length ? Math.max(...notes) - Math.min(...notes) : 99;
}

/** One short line about a song: its chords, or how the tune lies under the hand. */
export function about(piece: AnyPiece): string {
  if (piece.instrument === 'guitar') return chordsOf(piece).join(' ');
  const far = reach(piece);
  return far === 99 ? `Chords only: ${chordsOf(piece).slice(0, 5).join(' ')}` : far <= 7 ? 'The hand stays in one place' : far <= 12 ? 'The hand moves a little' : 'The hand moves';
}

const distance = (piece: AnyPiece): number => {
  if (piece.instrument === 'guitar') return newChords(piece).length;
  const far = reach(piece);
  return far === 99 ? 3 : far <= 9 ? 0 : far <= 12 ? 1 : 2;
};

const cache = new Map<Instrument, Group[]>();
export function groupsOf(instrument: Instrument): Group[] {
  const known = cache.get(instrument);
  if (known) return known;
  const first = plans[instrument].song.id;
  const all = piecesOf(instrument).map((piece) => ({ piece, far: distance(piece) }));
  const pick = (test: (far: number) => boolean) => all.filter((x) => test(x.far)).map((x) => x.piece).sort((a, b) => (b.id === first ? 1 : 0) - (a.id === first ? 1 : 0) || a.title.localeCompare(b.title));
  const groups: Group[] = instrument === 'guitar'
    ? [
        { id: 'now', name: 'You can play these now', why: 'You know every chord.', songs: pick((far) => far === 0) },
        { id: 'near', name: 'One new chord away', why: 'Everything else you know.', songs: pick((far) => far === 1) },
        { id: 'later', name: 'Later', why: 'Two or more new chords.', songs: pick((far) => far > 1) },
      ]
    : [
        { id: 'now', name: 'You can play these now', why: 'The hand stays where it is, or almost.', songs: pick((far) => far === 0) },
        { id: 'near', name: 'A little further', why: 'The hand has to move once or twice.', songs: pick((far) => far === 1) },
        { id: 'later', name: 'Later', why: 'Bigger moves.', songs: pick((far) => far === 2) },
        { id: 'chords', name: 'By chords only', why: 'Sing, or play along with a recording.', songs: pick((far) => far === 3) },
      ];
  const filled = groups.filter((g) => g.songs.length);
  cache.set(instrument, filled);
  return filled;
}
/** Songs whose name or artist holds the text. */
export const search = (instrument: Instrument, text: string): AnyPiece[] => {
  const wanted = text.trim().toLowerCase();
  return piecesOf(instrument).filter((p) => `${p.title} ${p.by}`.toLowerCase().includes(wanted));
};
