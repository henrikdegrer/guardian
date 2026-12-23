// The form Claude answers in when it reads a sheet, and the step that turns that answer into a song.
import { z } from 'zod';
import type { Note, Song } from '../types';

// The page's content policy forbids eval, so the schema library must not try it (it would only speed up parsing).
z.config({ jitless: true });

// Whole numbers are asked for in words. An integer type would put its very large limits into the text Claude reads.
const SheetNote = z.object({
  string: z.number().describe('A whole number: 1 is the high e string, 6 is the low E string. 0 means a rest.'),
  fret: z.number().describe('A whole number: the fret. 0 is the open string. 0 for a rest.'),
  beats: z.number().describe('Length in beats of the time signature: in 4/4 a quarter note is 1 and an eighth is 0.5; in 6/8 an eighth is 1.'),
  text: z.string().describe('The syllable sung on this note, or an empty string.'),
});

const SheetBar = z.object({
  chords: z.string().describe('The chord over this bar, like "G" or "Am". Two chords in one bar are separated by a space. Empty if the sheet has no chord names.'),
  notes: z.array(SheetNote).describe('The melody of this bar, in order. Empty when the sheet gives no melody.'),
  why: z.string().describe('A few words on what was unclear in this bar, or an empty string.'),
  // Kept last: a bar that ended in free text could make Claude stop after the first one.
  unsure: z.boolean().describe('True if this bar could not be read with confidence.'),
});

export const Sheet = z.object({
  found: z.boolean().describe('False if there is no sheet music, tab or chord sheet to see, or if a whole page is too unclear to read.'),
  title: z.string(),
  artist: z.string().describe('Composer or performer as printed, or an empty string.'),
  key: z.string().describe('Like "G major" or "A minor"; an empty string if it cannot be told.'),
  beats_per_bar: z.number().describe('A whole number: the top number of the time signature; 4 for cut time (2/2).'),
  beat_unit: z.enum(['quarter', 'eighth']).describe('The bottom number of the time signature: 4 is quarter, 8 is eighth. Quarter for cut time (2/2).'),
  tempo: z.number().describe('A whole number: beats per minute in the beat unit. A calm practice tempo if none is printed.'),
  capo: z.number().describe('A whole number: the capo fret, or 0.'),
  strum: z.string().describe('A strumming or picking pattern, printed or suggested, like "D-DU-UDU".'),
  has_tab: z.boolean().describe('True if the melody notes are given in the bars.'),
  pickup: z.array(SheetNote).describe('Notes before the first full bar; empty if there are none.'),
  bars: z.array(SheetBar).describe('Every bar in playing order.'),
  remarks: z.string().describe('One to three sentences for the player about what to check, or an empty string.'),
});

export type SheetData = z.infer<typeof Sheet>;

const clean = (text: string) => text.replace(/\s+/g, ' ').trim();

/** The tempo control goes from 40 to 220 beats per minute. */
export const clampTempo = (tempo: number): number => (Number.isFinite(tempo) && tempo > 0 ? Math.min(220, Math.max(40, Math.round(tempo))) : 90);

function toNote(note: SheetData['pickup'][number]): Note {
  const string = Number.isInteger(note.string) && note.string >= 1 && note.string <= 6 ? note.string : 0; // anything else is a rest
  const fret = string === 0 ? 0 : Math.min(24, Math.max(0, Math.round(note.fret)));
  const beats = note.beats > 0 && note.beats <= 16 ? Math.round(note.beats * 1000) / 1000 : 1;
  return [string, fret, string === 0 ? '' : clean(note.text), beats];
}

/** Bar numbers in a sentence: 3, 7 and 12–14. */
export function barList(bars: number[]): string {
  const runs: string[] = [];
  for (let i = 0; i < bars.length; i++) {
    const first = bars[i];
    while (bars[i + 1] === bars[i] + 1) i++;
    runs.push(first === bars[i] ? `${first}` : `${first}–${bars[i]}`);
  }
  return runs.length > 1 ? `${runs.slice(0, -1).join(', ')} and ${runs[runs.length - 1]}` : runs.join('');
}

/** The bars whose notes do not fill the bar or do not fit in it, one line for each wrong length. */
function wrongLengths(totals: number[], beats: number): string[] {
  const wrong = new Map<number, number[]>();
  totals.forEach((total, i) => {
    // Lengths such as a third of a beat are rounded. The last bar may be short: the notes before bar 1 often complete it.
    if (Math.abs(total - beats) < 0.1 || (total < beats && total > 0 && i === totals.length - 1)) return;
    wrong.set(total, [...(wrong.get(total) ?? []), i + 1]);
  });
  return [...wrong].map(([total, bars]) => {
    const many = bars.length > 1;
    const which = `Bar${many ? 's' : ''} ${barList(bars)} ${many ? 'have' : 'has'}`;
    return total === 0 ? `${which} no notes.` : `${which} ${total} beat${total === 1 ? '' : 's'}${many ? ' each' : ''}, but the time signature gives ${beats}.`;
  });
}

/**
 * Builds a song from what Claude read, and lists what the player should check.
 * Nothing is thrown away quietly: a bar that does not add up is kept and reported.
 */
export function sheetToSong(sheet: SheetData, id: string): { song: Song; problems: string[] } {
  const beats = Number.isInteger(sheet.beats_per_bar) && sheet.beats_per_bar >= 1 && sheet.beats_per_bar <= 12 ? sheet.beats_per_bar : 4;
  const problems: string[] = [];
  const unsure: { bar: number; why: string }[] = [];
  let lastChord = '';
  const chords: string[] = [];
  const tab: Note[][] = [];
  sheet.bars.forEach((bar, i) => {
    const chord = clean(bar.chords) || lastChord;
    lastChord = chord;
    chords.push(chord);
    if (bar.unsure) unsure.push({ bar: i + 1, why: clean(bar.why) || 'hard to read' });
    tab.push(bar.notes.map(toNote));
  });
  if (!sheet.bars.length) problems.push('No bars were found on the sheet.');
  const hasTab = sheet.has_tab && tab.some((bar) => bar.some((n) => n[0] > 0));
  if (hasTab) problems.push(...wrongLengths(tab.map((bar) => Math.round(bar.reduce((sum, n) => sum + n[3], 0) * 100) / 100), beats));
  const time = `${beats}/${sheet.beat_unit === 'eighth' ? 8 : 4}`;
  const meta = [clean(sheet.artist), clean(sheet.key), time, sheet.capo >= 1 ? `capo ${Math.round(sheet.capo)}` : ''].filter(Boolean).join(' · ');
  const song: Song = {
    id,
    title: clean(sheet.title) || 'Untitled song',
    meta,
    shelf: 'mine',
    beats,
    tempo: clampTempo(sheet.tempo),
    strum: clean(sheet.strum) || 'D-DU-UDU',
    chords,
    pick: hasTab ? sheet.pickup.map(toNote) : [],
    tab: hasTab ? tab : [],
    imported: true,
    addedAt: Date.now(),
    remarks: clean(sheet.remarks),
    unsure,
  };
  return { song, problems };
}

const isNote = (n: unknown): n is Note =>
  Array.isArray(n) && n.length === 4 && typeof n[0] === 'number' && typeof n[1] === 'number' && typeof n[2] === 'string' && typeof n[3] === 'number' && n[3] > 0;
const isBar = (bar: unknown): bar is Note[] => Array.isArray(bar) && bar.every(isNote);
const text = (value: unknown, fallback = ''): string => (typeof value === 'string' ? value : fallback);

/**
 * A song from storage or from a backup file, checked piece by piece. Anything that is not
 * a song gives null, so a damaged file cannot break the screen.
 */
export function toSong(value: unknown): Song | null {
  if (!value || typeof value !== 'object') return null;
  const s = value as Record<string, unknown>;
  if (typeof s.id !== 'string' || !s.id || !Array.isArray(s.chords) || !s.chords.every((c) => typeof c === 'string')) return null;
  const pick = s.pick ?? [];
  if (!isBar(pick) || !Array.isArray(s.tab) || !s.tab.every(isBar)) return null;
  const unsure = Array.isArray(s.unsure)
    ? s.unsure.flatMap((u: unknown) => {
        const entry = u as { bar?: unknown; why?: unknown } | null;
        return entry && typeof entry.bar === 'number' ? [{ bar: entry.bar, why: text(entry.why, 'hard to read') }] : [];
      })
    : [];
  return {
    id: s.id,
    title: text(s.title).trim() || 'Untitled song',
    meta: text(s.meta),
    shelf: 'mine',
    beats: typeof s.beats === 'number' && s.beats >= 1 && s.beats <= 12 ? Math.round(s.beats) : 4,
    tempo: clampTempo(typeof s.tempo === 'number' ? s.tempo : 90),
    strum: text(s.strum, 'D-DU-UDU'),
    chords: s.chords as string[],
    pick,
    tab: s.tab,
    imported: true,
    addedAt: typeof s.addedAt === 'number' ? s.addedAt : Date.now(),
    remarks: text(s.remarks),
    unsure,
  };
}
