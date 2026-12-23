// One row of music: tab from the kit, staves from the kit, and the chords of this draft, which are bars between bar lines
// with very large names instead of a grid of boxes. And the line above the chords that says how one bar is played.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChordBox, Keys, type Lit } from '../music/Pictures';
import { drawStaff, type Drawn } from '../music/Staves';
import { Arrows, TabRow } from '../music/Tab';
import { chordKeys, type AnyPiece, type GuitarPiece, type PianoPiece, type Sound } from '../music/piece';
import type { Music } from '../music/useMusic';
import { APART, PAD, partsOfName, type Fit } from './fit';

const NONE: ReadonlySet<string> = new Set();

interface RowProps {
  music: Music;
  fit: Fit;
  width: number;
  from: number;
  to: number;
  /** The bar that is marked. */
  here?: number;
  onBar?: (bar: number) => void;
}

export function Row({ music, fit, width, from, to, here, onBar }: RowProps) {
  const { piece, level, now } = music;
  const lit = now?.lit ?? NONE;
  if (fit.kind === 'chords') return <ChordRow music={music} fit={fit} width={width} from={from} to={to} here={here} onBar={onBar} />;
  if (fit.kind === 'tab') return <Tab music={music} fit={fit} width={width} from={from} to={to} here={here} onBar={onBar} />;
  return <Staff piece={piece as PianoPiece} level={level} sounds={music.sounds} from={from} to={to} width={width} scale={fit.size} lit={lit} here={here} onBar={onBar} />;
}

// ---------- words ----------

/** Each of two words that are closer than `room` gives way by half, as in printed music. The kit keeps words from touching,
 * but large letters need more than that to be read as two words. `start` is where the group begins that holds a word. */
function moveApart(host: Element, name: string, room: number, start = (_: Element) => 0) {
  const words = [...host.querySelectorAll<SVGTextElement>(name)].map((el) => {
    el.removeAttribute('transform');
    const box = el.getBBox();
    const left = start(el) + box.x;
    return { el, left, right: left + box.width, by: 0 };
  }).filter((w) => w.right > w.left);
  for (let round = 0; round < 4; round++) {
    for (let i = 1; i < words.length; i++) {
      const [a, b] = [words[i - 1], words[i]];
      const short = room - (b.left + b.by - a.right - a.by);
      if (short > 0) { a.by -= short / 2; b.by += short / 2; }
    }
  }
  for (const w of words) if (w.by) w.el.setAttribute('transform', `translate(${w.by.toFixed(1)} 0)`);
}

// ---------- tab ----------

/** Tab from the kit, with room between the words. */
function Tab({ music, fit, width, from, to, here, onBar }: RowProps) {
  const { piece, level, now } = music;
  const host = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => moveApart(host.current!, '.word', fit.size * 0.3, (el) => Number(/translate\(([-\d.]+)/.exec(el.closest('.bar')?.getAttribute('transform') ?? '')?.[1] ?? 0)), [piece, level, from, to, width, fit]);
  return (
    <div className={`bp-tab${fit.size < APART ? ' close' : ''}`} ref={host}>
      <TabRow piece={piece as GuitarPiece} level={level} from={from} to={to} perRow={fit.perRow} width={width} gap={fit.size} words={fit.word} chordSize={fit.name} numbers={false} edge={String(from + 1).length * 15 + 10} lit={now?.lit ?? NONE} here={here} onBar={onBar} />
      <span className="bp-number" style={{ top: fit.size * 1.13 }}>{from + 1}</span>
    </div>
  );
}

// ---------- staves ----------

/** The size of the words and of the finger numbers before a staff is enlarged. */
const WORDS = 17;
const FINGERS = 13;

/** The finger numbers of the left hand stand as one group above the notes. The library sets them far apart and at a fixed
 * height, where the lowest one lies on a high note. */
function groupFingers(host: Element) {
  for (const note of host.querySelectorAll('.abcjs-note.abcjs-v1')) {
    const numbers = [...note.querySelectorAll<SVGTextElement>('.abcjs-annotation')].map((el) => ({ el, y: Number(el.getAttribute('y')) })).sort((a, b) => b.y - a.y);
    const parts = [...note.querySelectorAll<SVGGraphicsElement>('.abcjs-notehead, .abcjs-stem')];
    if (!numbers.length || !parts.length) continue;
    let y = Math.min(numbers[0].y, Math.min(...parts.map((el) => el.getBBox().y)) - FINGERS * 0.35);
    for (const { el } of numbers) { el.setAttribute('y', y.toFixed(1)); y -= FINGERS * 1.15; }
  }
}

interface StaffProps { piece: PianoPiece; level: number; sounds: Sound[]; from: number; to: number; width: number; scale: number; lit: ReadonlySet<string>; here?: number; onBar?: (bar: number) => void }

/** A row of staves. As in the kit, but it also comes out right when it is drawn while the page has stepped back. */
function Staff({ piece, level, sounds, from, to, width, scale, lit, here, onBar }: StaffProps) {
  const host = useRef<HTMLDivElement | null>(null);
  const [drawn, setDrawn] = useState<Drawn | null>(null);
  const lights = useRef(new Set<Element>());
  const names = useRef<{ el: Element; bar: number }[]>([]);
  useLayoutEffect(() => {
    lights.current.clear();
    const el = host.current!;
    const result = drawStaff(el, piece, level, sounds, from, to, { width, scale });
    // The word that is on is bold and a little wider.
    moveApart(el, '.abcjs-lyric', WORDS * 0.36);
    groupFingers(el);
    // The bars are measured on the screen, where a page that has stepped back is smaller.
    const box = el.getBoundingClientRect();
    const share = box.width / el.offsetWidth || 1;
    const bars = result.bars.map((b) => ({ ...b, x: b.x / share, width: b.width / share }));
    let before = '';
    names.current = [...el.querySelectorAll('.abcjs-chord')].map((sign) => {
      const name = sign.textContent ?? '';
      if (name === before) sign.classList.add('same');
      before = name;
      const at = sign.getBoundingClientRect();
      const x = (at.left + at.width / 2 - box.left) / share;
      return { el: sign, bar: bars.find((b) => x < b.x + b.width)?.bar ?? to };
    });
    setDrawn({ ...result, bars });
  }, [piece, level, sounds, from, to, width, scale]);
  useEffect(() => {
    for (const el of lights.current) el.classList.remove('lit', 'left');
    lights.current.clear();
    for (const id of lit) {
      const el = drawn?.signs.get(id);
      if (!el) continue;
      el.classList.add('lit');
      if (id.startsWith('l')) el.classList.add('left');
      lights.current.add(el);
    }
  }, [drawn, lit]);
  // The chord of the bar that is on is never pale.
  useEffect(() => { for (const name of names.current) name.el.classList.toggle('due', name.bar === here); }, [drawn, here]);
  return (
    <div className="staves" style={{ width, height: drawn?.height }}>
      {drawn?.bars.map((b) => <button type="button" key={b.bar} className={`staffbar${here === b.bar ? ' here' : ''}`} style={{ left: b.x, width: b.width }} disabled={!onBar || b.bar < 0} aria-label={`Bar ${b.bar + 1}`} onClick={() => onBar?.(b.bar)} />)}
      <div className="ink" ref={host} />
      <span className="bp-number">{from + 1}</span>
    </div>
  );
}

// ---------- chords ----------

/** A chord name as in a songbook: the letter large, what is added to it small and raised. */
function Name({ name, size }: { name: string; size: number }) {
  const { main, more } = partsOfName(name);
  return <b className="chordbig" style={{ fontSize: size }}>{main}{more && <sup>{more}</sup>}</b>;
}

/** Whether the app plays the chords of a bar for the player. Their names are pale then, and the hand only swings on. */
const forApp = (piece: AnyPiece, chords: string[]) => piece.instrument === 'guitar' && !!piece.mine && !chords.some((name) => piece.mine!.includes(name));

function ChordRow({ music, fit, width, from, to, here, onBar }: RowProps) {
  const { piece, level } = music;
  const each = width / fit.perRow;
  const guitar = piece.instrument === 'guitar';
  const mine = guitar && !!piece.mine;
  const range = useMemo(() => (guitar ? null : keysOf(piece as PianoPiece, level)), [guitar, piece, level]);
  return (
    <div className={`chart bp-chords${fit.beside ? ' beside' : ''}${fit.picture ? ' pictures' : ''}${fit.tight ? ' tight' : ''}`} role="group" aria-label={`Chords, bars ${from + 1} to ${to + 1}`} style={{ width, height: fit.row }}>
      {Array.from({ length: to - from + 1 }, (_, i) => from + i).map((bar) => {
        const chords = piece.harmony[bar];
        const before = bar > from ? piece.harmony[bar - 1].at(-1) : null;
        return (
          <div key={bar} className={`bar${here === bar ? ' here' : ''}${bar === piece.bars - 1 ? ' last' : ''}${forApp(piece, chords) ? ' forapp' : ''}`} style={{ width: each }} role={onBar ? 'button' : undefined} aria-label={`Bar ${bar + 1}, ${chords.join(' and ')}`} onClick={onBar ? () => onBar(bar) : undefined}>
            {(bar === from || piece.parts[bar]) && <span className="barnum">{bar + 1}{piece.parts[bar] && <b>{piece.parts[bar]}</b>}</span>}
            {chords.map((name, i) => (
              // A chord that only goes on is pale, so that the eye finds the changes. Where the app plays some of them, pale means the app.
              <div key={i} className={`bp-chord${!mine && name === (i ? chords[i - 1] : before) ? ' same' : ''}`}>
                <Name name={name} size={chords.length > 1 ? fit.pair : fit.size} />
                {fit.picture > 0 && (guitar
                  ? <ChordBox name={name} size={chords.length > 1 ? fit.small : fit.picture} title={false} />
                  : <Keys width={(each - 2 * PAD) / chords.length - (chords.length > 1 ? 12 : 0)} height={fit.picture} from={range!.from} to={range!.to} lit={litKeys(piece as PianoPiece, bar, i, level)} names="none" />)}
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}

/** The piece of the keyboard that holds every chord of a song: the bass on level 1, the right hand on the others. */
function keysOf(piece: PianoPiece, level: number): { from: number; to: number } {
  const all = piece.harmony.flatMap((chords, bar) => chords.flatMap((_, i) => { const keys = chordKeys(piece, bar, i); return level === 1 ? [keys.deep] : keys.right; }));
  let from = Math.min(...all);
  let to = Math.max(...all);
  while (![0, 5].includes(from % 12)) from--;
  while (![4, 11].includes(to % 12)) to++;
  return { from, to };
}
function litKeys(piece: PianoPiece, bar: number, index: number, level: number): Map<number, Lit> {
  const keys = chordKeys(piece, bar, index);
  return new Map<number, Lit>(level === 1 ? [[keys.deep, { hand: 'l' }]] : keys.right.map((m) => [m, { hand: 'r' }]));
}

// ---------- how one bar is played ----------

interface BeatProps { music: Music; size: number; width: number }

/** Once for the whole page, because it is the same in every bar. What sounds at this moment is lit. */
export const BeatLine = (props: BeatProps) => (props.music.piece.instrument === 'guitar' ? <Strum {...props} /> : <HandLine {...props} />);

/** The strum, as arrows. */
function Strum({ music, size, width }: BeatProps) {
  const { level, now } = music;
  const piece = music.piece as GuitarPiece;
  // Before it starts the line shows what the player will strum, also when the first bars belong to the app.
  const own = music.playing ? -1 : piece.harmony.findIndex((chords, i) => i >= music.bar && !forApp(piece, chords));
  const bar = own < 0 ? music.bar : own;
  const pattern = piece.strum(level, bar);
  // Without any chord of their own the player strums quiet strings all the time.
  const marks = piece.mine?.length && forApp(piece, piece.harmony[bar]) ? pattern.marks.replace(/[^-]/g, '-') : pattern.marks;
  // It is as wide as two bars of the page below it, or as one when the bars are wide.
  const each = width / 2 / pattern.marks.length;
  const lit = [...now?.lit ?? NONE].find((id) => id.startsWith(`s${bar}-`))?.split('-')[1];
  const wide = each * pattern.marks.length;
  const height = size * 1.7;
  return (
    <svg className="chart bp-strum" width={wide} height={height} viewBox={`0 0 ${wide} ${height}`} role="img" aria-label="The strum of every bar">
      <Arrows marks={marks} beats={pattern.beats} width={wide} y={size * 0.52} size={size} lit={lit} />
    </svg>
  );
}

/** The two hands: which one plays on which beat, how many notes, and how long they are held. */
function HandLine({ music, size, width }: BeatProps) {
  const { sounds, bar, now } = music;
  const piece = music.piece as PianoPiece;
  const lit = now?.lit ?? NONE;
  const labels = 66;
  const each = (width / 2 - labels) / piece.beats;
  const thick = size * 0.15;
  const step = size * 0.25;
  const under = step * 3 + size * 0.09;
  // A hand that rests on this level has no line, and the other one stands in the middle.
  const [right, left] = (['r', 'l'] as const).map((hand) => sounds.some((s) => s.hand === hand));
  const upper = left ? 0 : step / 2;
  const lower = right ? under : step * 1.5;
  const wide = labels + each * piece.beats;
  const height = size * 1.7;
  const span = piece.beats / piece.harmony[bar].length;
  const start = bar * piece.beats;
  return (
    <svg className={`bp-hands${music.playing ? '' : ' still'}`} width={wide} height={height} viewBox={`0 0 ${wide} ${height}`} role="img" aria-label="What each hand plays in every bar">
      {right && <text className="r" x="0" y={upper + step + thick / 2 + 6}>Right</text>}
      {left && <text className="l" x="0" y={lower + thick / 2 + 6}>Left</text>}
      {sounds.filter((s) => s.bar === bar).flatMap((s) => {
        const at = s.at - start;
        const tones = chordKeys(piece, bar, Math.min(piece.harmony[bar].length - 1, Math.floor(at / span))).right;
        return s.pitches.map((m) => (
          <rect key={`${s.id}-${m}`} className={`${s.hand}${lit.has(s.id) ? ' lit' : ''}`} x={labels + at * each} y={s.hand === 'l' ? lower : upper + (2 - Math.max(0, tones.indexOf(m))) * step} width={s.beats * each - 8} height={thick} rx={thick / 2} />
        ));
      })}
      {Array.from({ length: piece.beats }, (_, i) => <text key={i} className={`count${now && !now.counting && now.count === i + 1 ? ' lit' : ''}`} x={labels + i * each} y={under + thick + size * 0.56} fontSize={size * 0.46}>{i + 1}</text>)}
    </svg>
  );
}
