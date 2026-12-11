// Turns a song into what the screen shows and the sound plays: the tab at a chosen level,
// a picking pattern for songs that only have chords, the loop, and the layout of the rows.
import type { Note, Shape, Song } from '../types';

/** MIDI pitch of each open string, 1 = high e. */
export const OPEN: Record<number, number> = { 1: 64, 2: 59, 3: 55, 4: 50, 5: 45, 6: 40 };
/** How many times a loop goes round before it stops. */
export const LOOP_ROUNDS = 12;

export type Position = [string: number, fret: number];

export interface PlacedNote {
  text: string;
  /** Start within the bar, in beats. */
  at: number;
  /** Index in the bar's note list, used to light the note that sounds. */
  index: number;
  /** The melody position first, then any bass or chord notes added by the level. */
  pos: Position[];
  shown: boolean;
}

export interface PlayEvent {
  at: number;
  note: number;
  pitches: number[];
  strum?: boolean;
  accent?: boolean;
}

export interface Arranged {
  /** Chord names per bar, without the hard-bar mark. */
  chords: string[];
  hard: boolean[];
  /** True when the song has no tab of its own and shows a picking pattern made from its chords. */
  chartOnly: boolean;
  bars: PlacedNote[][];
  pick: PlacedNote[];
  pickBeats: number;
  /** Level 4 moves the tune an octave up when all of it fits there; otherwise it only moves up the neck. */
  octaveUp: boolean;
}

export const barChords = (song: Song): string[] => song.chords.map((bar) => bar.replace('*', '').trim());
export const isChartOnly = (song: Song): boolean => song.tab.length === 0;

/** The shape for a chord name. A slash chord without a shape of its own, like "D/F#", uses the shape of its chord (D). */
export function findShape(shapes: Record<string, Shape>, name: string | null | undefined): Shape | undefined {
  if (!name) return undefined;
  return shapes[name] ?? shapes[name.split('/')[0]];
}

/** The frets of a chord shape for the strings that are played. */
export function shapeFrets(shape: Shape | undefined): Record<number, number> {
  const out: Record<number, number> = {};
  if (!shape) return out;
  for (const key of Object.keys(shape)) {
    const value = shape[key];
    if (value !== 'x') out[Number(key)] = value[0];
  }
  return out;
}

/**
 * One bar of fingerpicking for a chord chart: the thumb plays the bass note, the fingers strings 3, 2 and 1.
 * Six notes in 6/8 and 3/4 (bass 3 2 1 2 3), eight in 4/4 (bass 3 2 3 1 3 2 3). A second chord in the bar
 * starts the pattern again.
 */
export function pickingBar(bar: string, beats: number, shapes: Record<string, Shape>): Note[] {
  const sixEight = beats === 6;
  const slots = sixEight ? 6 : beats * 2;
  const length = sixEight ? 1 : 0.5;
  const secondAt = sixEight ? 3 : Math.ceil(beats / 2) * 2;
  const order = slots === 6 ? [0, 3, 2, 1, 2, 3] : [0, 3, 2, 3, 1, 3, 2, 3];
  const counts = sixEight ? ['1', '2', '3', '4', '5', '6'] : ['1', '&', '2', '&', '3', '&', '4', '&'];
  const parts = bar.split(' ').filter(Boolean);
  const out: Note[] = [];
  for (let i = 0; i < slots; i++) {
    const second = parts.length > 1 && i >= secondAt;
    const frets = shapeFrets(findShape(shapes, second ? parts[1] : parts[0]));
    const played = [6, 5, 4, 3, 2, 1].filter((s) => frets[s] !== undefined);
    const k = order[(second ? i - secondAt : i) % order.length];
    if (!played.length) {
      out.push([0, 0, '', length]);
      continue;
    }
    const string = k === 0 ? played[0] : frets[k] !== undefined ? k : played[played.length - 1];
    out.push([string, frets[string], counts[i % counts.length], length]);
  }
  return out;
}

function place(pitch: number, ranges: [number, number][]): Position | null {
  for (const [low, high] of ranges) {
    for (let string = 1; string <= 6; string++) {
      const fret = pitch - OPEN[string];
      if (fret >= low && fret <= high) return [string, fret];
    }
  }
  return null;
}

/**
 * The song at one of five levels:
 * 1 the first note of each bar, 2 the whole tune in open position, 3 plus a bass note at the start of each bar,
 * 4 higher up the neck, 5 chord melody (the chord under the first note of each bar).
 */
export function arrange(song: Song, level: number, shapes: Record<string, Shape>): Arranged {
  const chords = barChords(song);
  const chartOnly = isChartOnly(song);
  const tab = chartOnly ? chords.map((bar) => pickingBar(bar, song.beats, shapes)) : song.tab;
  const sounding = [...song.pick, ...tab.flat()].filter((n) => n[0] > 0);
  const octaveUp = sounding.every((n) => place(OPEN[n[0]] + n[1] + 12, [[7, 10], [5, 12]]) !== null);
  const neck = (string: number, fret: number): Position =>
    place(OPEN[string] + fret + (octaveUp ? 12 : 0), octaveUp ? [[7, 10], [5, 12]] : [[5, 8], [4, 9]]) ?? [string, fret];

  const arrangeBar = (bar: Note[], chord: string | null): PlacedNote[] => {
    const out: PlacedNote[] = [];
    let at = 0;
    bar.forEach((n, index) => {
      if (n[0] > 0) {
        const first = out.length === 0;
        const pos: Position[] = [level === 4 ? neck(n[0], n[1]) : [n[0], n[1]]];
        const frets = shapeFrets(findShape(shapes, chord));
        const strings = Object.keys(frets).map(Number);
        if (first && level === 3 && strings.length) {
          const low = Math.max(...strings);
          if (low > n[0]) pos.push([low, frets[low]]);
        }
        if (first && level === 5) {
          strings.filter((s) => s > n[0]).sort((a, b) => a - b).forEach((s) => pos.push([s, frets[s]]));
        }
        out.push({ text: n[2], at, index, pos, shown: level !== 1 || first });
      }
      at += n[3];
    });
    return out;
  };

  return {
    chords,
    hard: song.chords.map((bar) => bar.trim().endsWith('*')),
    chartOnly,
    bars: tab.map((bar, i) => arrangeBar(bar, (chords[i] ?? '').split(' ')[0] || null)),
    pick: arrangeBar(song.pick, null).map((n) => ({ ...n, shown: level !== 1 })),
    pickBeats: song.pick.reduce((sum, n) => sum + n[3], 0),
    octaveUp,
  };
}

export const melodyEvents = (bar: PlacedNote[]): PlayEvent[] =>
  bar.map((n) => ({ at: n.at, note: n.index, pitches: n.pos.map((p) => OPEN[p[0]] + p[1]) }));

/** The chords strummed once on every beat; a second chord takes over halfway through the bar. */
export function strumEvents(song: Song, shapes: Record<string, Shape>): PlayEvent[][] {
  return barChords(song).map((bar) => {
    const parts = bar.split(' ').filter(Boolean);
    const out: PlayEvent[] = [];
    for (let i = 0; i < song.beats; i++) {
      const frets = shapeFrets(findShape(shapes, parts.length > 1 && i >= song.beats / 2 ? parts[1] : parts[0]));
      const pitches = [6, 5, 4, 3, 2, 1].filter((s) => frets[s] !== undefined).map((s) => OPEN[s] + frets[s]);
      out.push({ at: i, note: -1, pitches, strum: true, accent: i === 0 });
    }
    return out;
  });
}

/** The bars to loop: the song's hard part, or four bars from the cursor. */
export function loopFor(hard: boolean[], cursor: number): { a: number; b: number } {
  const first = hard.indexOf(true);
  if (first < 0) return { a: cursor, b: Math.min(hard.length - 1, cursor + 3) };
  let last = first;
  while (last + 1 < hard.length && hard[last + 1]) last++;
  // One hard bar is practised with the bar before it, because the change into it is the hard part.
  return { a: first === last && first > 0 ? first - 1 : first, b: last };
}

/**
 * How many bars fit on a row of the given width without the words running together.
 * A pickup sits before bar 1, so the first row has to hold it as well.
 */
export function barsPerRow(bars: PlacedNote[][], width: number, pick: PlacedNote[] = []): number {
  const barWidth = (bar: PlacedNote[]) =>
    16 + bar.filter((n) => n.shown).reduce((w, n) => w + Math.max(30, 8.5 * n.text.length + 10), 0);
  const widest = Math.max(0, ...bars.map(barWidth));
  const lead = pick.some((n) => n.shown) ? barWidth(pick) : 0;
  return [6, 4, 3, 2].find((k) => k * widest + lead <= width) ?? 1;
}

export const timeText = (song: Song): string => {
  const m = /(\d+)\/(\d+)/.exec(song.meta);
  return m ? `${m[1]}/${m[2]}` : `${song.beats}/4`;
};
