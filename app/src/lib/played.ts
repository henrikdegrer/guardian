// How every song was left on the stand, and how often it was played. Kept on this device, and it goes into the backup.
import type { Instrument, View } from '../music/piece';
import { keyFor } from './instrument';
import { read, write } from './store';

export interface Left {
  /** When it was last played. 0: it was opened, but never played. */
  at: number;
  /** On how many occasions it was played. */
  times: number;
  view?: View;
  level?: number;
  tempo?: number;
  loop?: { a: number; b: number } | null;
  capo?: number;
  /** Whether the shapes of the chords stay on the page. */
  fingers?: boolean;
  /** Piano: the level that the road offered when the song was left, or 0 when it was too early for it. When it offers more, the song opens on that. */
  offered?: number;
}
export type Played = Record<string, Left>;

const KEY = 'guitair.played';
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/** Reads what is stored and leaves out what does not fit. */
export function toPlayed(value: unknown): Played {
  const out: Played = {};
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return out;
  for (const [id, entry] of Object.entries(value as Record<string, Partial<Left> | null>)) {
    if (!entry || !isNumber(entry.at) || !isNumber(entry.times)) continue;
    const left: Left = { at: entry.at, times: entry.times };
    if (entry.view === 'notes' || entry.view === 'chords') left.view = entry.view;
    if (isNumber(entry.level)) left.level = entry.level;
    if (isNumber(entry.tempo)) left.tempo = entry.tempo;
    if (entry.loop && isNumber(entry.loop.a) && isNumber(entry.loop.b)) left.loop = { a: entry.loop.a, b: entry.loop.b };
    if (isNumber(entry.capo)) left.capo = entry.capo;
    if (typeof entry.fingers === 'boolean') left.fingers = entry.fingers;
    if (isNumber(entry.offered)) left.offered = entry.offered;
    out[id] = left;
  }
  return out;
}

export function loadPlayed(instrument: Instrument): Played {
  try {
    return toPlayed(JSON.parse(read(keyFor(KEY, instrument)) || 'null'));
  } catch {
    return {};
  }
}

export const savePlayed = (played: Played, instrument: Instrument) => write(keyFor(KEY, instrument), JSON.stringify(played));

/** Two lists as one, for a backup. What was played later counts. */
export function mergePlayed(a: Played, b: Played): Played {
  const out = { ...a };
  for (const [id, left] of Object.entries(b)) {
    const here = out[id];
    out[id] = !here || left.at > here.at ? { ...left, times: Math.max(left.times, here?.times ?? 0) } : { ...here, times: Math.max(left.times, here.times) };
  }
  return out;
}
