// The songs of the piano in the form the planner knows, and a song the way one step of the road plays it. The planner
// was made for the guitar and only looks at bars, chords and the number of notes. The piano song itself goes along.
import { pianoPiece, type PianoPiece } from '../../music/piece';
import { pianoSongs, type PianoSong } from '../../piano';
import type { Note, Song } from '../../types';
import type { StepSong } from '../types';

/** One entry for every note that is struck: how many there are says how much a bar asks for. */
const asTab = (notes: PianoSong['pickup']): Note[] => notes.filter((note) => note.keys.length > (note.held?.length ?? 0)).map((note) => [1, 0, note.word ?? '', note.beats]);

export const asSong = (song: PianoSong): Song => ({
  id: song.id,
  title: song.title,
  meta: song.by,
  shelf: song.shelf,
  beats: song.beats,
  tempo: song.tempo,
  strum: '',
  chords: song.chords,
  parts: song.parts,
  pick: asTab(song.pickup),
  tab: song.tune.map(asTab),
  ...(song.addedAt && { imported: true, addedAt: song.addedAt }),
  remarks: song.remarks,
  unsure: song.unsure,
  piano: song,
});

export const pianoLibrary: Song[] = pianoSongs.map(asSong);

const WHITE = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];
const whiteAt = (key: number) => Math.floor(key / 12) * 7 + WHITE[key % 12];
/** The finger that lies on a key after these notes: a number is only printed where the hand moves, and after that the fingers follow the keys. */
function fingerAt(before: PianoSong['pickup'], key: number): number | undefined {
  const last = before.filter((note) => note.fingers?.[0] && note.keys.length === 1).at(-1);
  const finger = last && last.fingers![0]! + whiteAt(key) - whiteAt(last.keys[0]);
  return finger && finger >= 1 && finger <= 5 ? finger : undefined;
}

/** Only some bars of a song, as a song of their own. The notes before bar 1 belong to bar 1. */
export function excerpt(song: PianoSong, { part, bars }: Pick<StepSong, 'part' | 'bars'>): PianoSong {
  const parts = song.parts ?? [];
  const at = parts.findIndex(({ name }) => name === part);
  const [first, end] = at < 0 ? [0, song.chords.length] : [parts[at].bar - 1, (parts[at + 1]?.bar ?? song.chords.length + 1) - 1];
  const [from, to] = bars ? [first + bars[0] - 1, Math.min(end, first + bars[1])] : [first, end];
  if (from === 0 && to === song.chords.length) return song;
  const inside = (list: number[] | undefined) => list?.flatMap((bar) => (bar > from && bar <= to ? [bar - from] : []));
  const tune = song.tune.slice(from, to);
  const [start, ...rest] = tune[0] ?? [];
  const finger = start?.fingers || !start?.keys.length || !from ? undefined : fingerAt(song.tune.slice(0, from).flat(), start.keys[0]);
  // A part can begin with notes at the end of the bar before it, and those stay with that bar.
  return {
    ...song,
    chords: song.chords.slice(from, to),
    tune: finger ? [[{ ...start, fingers: [finger] }, ...rest], ...tune.slice(1)] : tune,
    pickup: from ? [] : song.pickup,
    ...(song.left && { left: song.left.slice(from, to), pickupLeft: from ? [] : song.pickupLeft }),
    early: inside(song.early),
    quiet: inside(song.quiet),
    under: inside(song.under),
    parts: parts.flatMap(({ bar, name }) => (bar > from && bar <= to ? [{ bar: bar - from, name }] : [])),
  };
}

const made = new WeakMap<PianoSong, Map<string, PianoPiece>>();
/** A song the way a step plays it, made once. */
export function pianoEntry(song: PianoSong, entry: StepSong): PianoPiece {
  const known = made.get(song) ?? new Map<string, PianoPiece>();
  made.set(song, known);
  const key = `${entry.part ?? ''} ${entry.bars ?? ''}`;
  const piece = known.get(key) ?? pianoPiece(excerpt(song, entry));
  known.set(key, piece);
  return piece;
}
