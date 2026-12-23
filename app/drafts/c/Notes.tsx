// Written notes for the piano: two bars on one line, drawn by abcjs, and how large they can be.
// The kit draws the words of a song always in one size. Then a song with many syllables gets small notes, because the
// words would touch. Here the words become a little smaller first, so that the notes can stay large.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { toAbc, type PianoPiece, type Sound } from '../kit/piece';
import type { Music } from '../kit/useMusic';

interface Look { width: number; scale: number; word: number }

interface Row {
  height: number;
  /** How many times as large the words could be before two of them touch. Below 1 they touch, or the notes are wider than the line. */
  room: number;
  /** The sign on the page for each sound. */
  signs: Map<string, Element>;
  bars: { bar: number; x: number; width: number }[];
}

/** Draws the bars from..to on one line. All measures are those of the page, also when the page is shown smaller. */
function drawRow(host: HTMLElement, piece: PianoPiece, level: number, sounds: Sound[], from: number, to: number, { width, scale, word }: Look): Row {
  let abc = toAbc(piece.song, level, { first: from, last: to, perLine: to - from + 1, words: true });
  if (from > 0) abc = abc.replace(/^M:.*$/m, 'M:none');
  if (to < piece.bars - 1) abc = abc.replaceAll('|]', '|');
  window.ABCJS.renderAbc(host, abc, {
    add_classes: true, staffwidth: width - 3, scale, paddingleft: 0, paddingright: 0, paddingtop: 0, paddingbottom: 0, foregroundColor: 'currentColor',
    format: { vocalfont: `Inter ${word}`, gchordfont: '"Space Grotesk" 15 bold', annotationfont: 'Inter 10 bold', stretchlast: 1, vocalspace: 12, staffsep: 46, sysstaffsep: 44 },
  });
  const svg = host.querySelector('svg')!;
  const ink = svg.getBBox();
  // abcjs enlarges with a transform, which leaves the layout box small. Here the drawing is enlarged by its viewBox.
  svg.removeAttribute('style');
  const height = Math.ceil((ink.height + 6) * scale);
  svg.setAttribute('viewBox', `0 ${(ink.y - 3).toFixed(1)} ${(width / scale).toFixed(1)} ${(ink.height + 6).toFixed(1)}`);
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `${piece.title}, bars ${from + 1} to ${to + 1}`);

  const frame = svg.getBoundingClientRect();
  const shown = frame.width / width || 1;
  const words = [...host.querySelectorAll('.abcjs-lyric')].map((w) => w.getBoundingClientRect()).filter((r) => r.width > 0);
  const reach = (ink.x + ink.width) * scale;
  let room = reach > width + 2 ? width / reach : 9;
  for (let i = 1; i < words.length; i++) {
    const [last, next] = [words[i - 1], words[i]];
    if (Math.abs(next.top - last.top) >= 4 || next.left <= last.left) continue;
    room = Math.min(room, ((next.left + next.right - last.left - last.right) / 2 - 6 * shown) / ((next.width + last.width) / 2));
  }

  const signs = new Map<string, Element>();
  const here = sounds.filter((s) => (s.bar >= from && s.bar <= to) || (from === 0 && s.bar === -1));
  for (const [hand, voice] of [['r', 0], ['l', 1]] as const) {
    const drawn = host.querySelectorAll(`.abcjs-note.abcjs-v${voice}`);
    here.filter((s) => s.hand === hand).forEach((s, i) => { if (drawn[i]) signs.set(s.id, drawn[i]); });
  }

  const lines = [...new Set([...host.querySelectorAll('.abcjs-bar')].map((b) => Math.round((b.getBoundingClientRect().left - frame.left) / shown)))].sort((a, b) => a - b).filter((x, i, all) => i === 0 || x - all[i - 1] > 12);
  const lead = from === 0 && piece.lead > 0 ? 1 : 0;
  const bars = lines.map((x, i) => ({ bar: i - lead + from, x: i ? lines[i - 1] : 0, width: x - (i ? lines[i - 1] : 0) })).filter((b) => b.bar <= to);
  return { height, room, signs, bars };
}

export interface NotesFit { size: number; word: number; height: number }

/** The size of the words beside notes of size 1. They may shrink so far that the notes can grow. */
const WORDS = { usual: 13, least: 10 };

/** The largest notes at which every line still fits. Finding them means drawing the lines several times, so the answer is kept. */
const known = new Map<string, NotesFit>();
export function fitNotes(piece: PianoPiece, level: number, sounds: Sound[], rows: [number, number][], width: number, tall: number): NotesFit {
  const key = [piece.id, level, width, tall].join();
  if (!known.has(key)) known.set(key, find(piece, level, sounds, rows, width, tall));
  return known.get(key)!;
}

function find(piece: PianoPiece, level: number, sounds: Sound[], rows: [number, number][], width: number, tall: number): NotesFit {
  const probe = document.createElement('div');
  probe.style.cssText = `position:absolute;visibility:hidden;width:${width}px`;
  document.body.append(probe);
  let word = WORDS.usual;
  let size = 5;
  const heights: number[] = [];
  const rooms: number[] = [];
  const draw = (r: number) => {
    const row = drawRow(probe, piece, level, sounds, rows[r][0], rows[r][1], { width, scale: size, word });
    heights[r] = row.height / size;
    rooms[r] = row.room;
    return row;
  };
  /** Makes everything smaller until this row is low enough. */
  const lower = (r: number) => { while (draw(r).height > tall + 0.5 && size > 0.9) size *= Math.min(0.995, tall / (heights[r] * size)); };
  const finish = () => { probe.remove(); return { size, word, height: Math.ceil(Math.max(...heights) * size) }; };

  // Words of the usual size, and the notes as large as the height allows. Most songs fit like this.
  const all = rows.map((_, r) => r);
  const tight = all.find((r) => { lower(r); return rooms[r] < 1; });
  if (tight === undefined) return finish();

  // Words touch. So they shrink, and only when that is not enough the notes shrink too.
  word = WORDS.least;
  size *= 1.04;
  for (const r of [tight, ...all.filter((r) => r !== tight)]) {
    lower(r);
    while (rooms[r] < 1 && size > 0.9) { size *= Math.min(0.98, 0.3 + 0.7 * Math.max(0, rooms[r])); draw(r); }
  }
  // What room is left goes back to the words.
  const most = Math.min(WORDS.usual, WORDS.least * Math.min(...rooms) * 0.97);
  if (most < WORDS.least * 1.04) return finish();
  word = most;
  const close = all.filter((r) => rooms[r] * WORDS.least < most * 1.12);
  for (const r of new Set([heights.indexOf(Math.max(...heights)), ...close])) {
    lower(r);
    while (rooms[r] < 1 && word > WORDS.least) { word = Math.max(WORDS.least, word * Math.min(0.98, rooms[r])); draw(r); }
  }
  return finish();
}

interface StaffProps { piece: PianoPiece; level: number; sounds: Sound[]; from: number; to: number; width: number; scale: number; word: number; here: number; loop: Music['loop']; lit?: ReadonlySet<string>; onBar: (bar: number) => void }

/** One line of notes. The notes that sound are lit: blue is the right hand, violet the left. */
export function Staff({ piece, level, sounds, from, to, width, scale, word, here, loop, lit, onBar }: StaffProps) {
  const host = useRef<HTMLDivElement | null>(null);
  const [drawn, setDrawn] = useState<Row | null>(null);
  const lights = useRef<Element[]>([]);
  useLayoutEffect(() => {
    lights.current = [];
    setDrawn(drawRow(host.current!, piece, level, sounds, from, to, { width, scale, word }));
  }, [piece, level, sounds, from, to, width, scale, word]);
  useEffect(() => {
    for (const el of lights.current) el.classList.remove('lit', 'left');
    lights.current = [...(lit ?? [])].flatMap((id) => drawn?.signs.get(id) ?? []);
    for (const el of lights.current) el.classList.add('lit');
    for (const id of lit ?? []) if (id.startsWith('l')) drawn?.signs.get(id)?.classList.add('left');
  }, [drawn, lit]);
  return (
    <div className="staves" style={{ width, height: drawn?.height }}>
      {drawn?.bars.map((b) => (
        <button type="button" key={b.bar} tabIndex={-1} disabled={b.bar < 0} aria-label={`Bar ${b.bar + 1}`} onClick={() => onBar(b.bar)}
          className={`staffbar${here === b.bar ? ' here' : ''}${loop && b.bar >= loop.a && b.bar <= loop.b ? ' looped' : ''}`}
          style={{ left: b.x, width: b.width }} />
      ))}
      <div className="ink" ref={host} />
      <span className="rownum">{from + 1}</span>
    </div>
  );
}
