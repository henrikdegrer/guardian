// The two staves as one long line, drawn by the kit and finished here: every note gets a bar as long as it sounds, like
// the numbers of the tab; the bar lines end at the staves, so that the words between them stay free; and the time
// signature stands before the first bar and runs away with it, so that clef and key take little room at the left edge.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PianoPiece, Sound } from '../kit/piece';
import { drawStrip, type Strip } from '../kit/Staves';
import type { Scale } from './scale';

/** Also where the upper staff begins, and the middle between the two staves. */
export interface Staves extends Scale { front: { svg: SVGSVGElement; width: number }; top: number; middle: number }

interface StaffProps {
  piece: PianoPiece;
  level: number;
  sounds: Sound[];
  height: number;
  most: number;
  /** The most a beat may take, in pixels. */
  widest: number;
  before: number;
  lit?: ReadonlySet<string>;
  onDrawn: (staves: Staves) => void;
}

const NS = 'http://www.w3.org/2000/svg';
/** Free room at the left edge of the screen, in units of the drawing. */
const EDGE = 5;

export function Staff({ piece, level, sounds, height, most, widest, before, lit, onDrawn }: StaffProps) {
  const host = useRef<HTMLDivElement | null>(null);
  const [signs, setSigns] = useState<Map<string, Element[]>>(new Map());
  const on = useRef<Element[]>([]);
  useLayoutEffect(() => {
    on.current = [];
    const strip = drawStrip(host.current!, piece, level, sounds, { height, most, widest, before });
    const done = finish(host.current!, strip, piece, sounds);
    setSigns(done.signs);
    onDrawn(done.staves);
  }, [piece, level, sounds, height, most, widest, before]);
  useEffect(() => {
    for (const el of on.current) el.classList.remove('lit', 'left');
    on.current = [...(lit ?? [])].flatMap((id) => (signs.get(id) ?? []).map((el) => { el.classList.add('lit'); if (id.startsWith('l')) el.classList.add('left'); return el; }));
  }, [signs, lit]);
  return <div className="staves"><div className="ink" ref={host} /></div>;
}

/** The numbers in the drawing of a line or a box. */
const numbers = (path: Element) => (path.getAttribute('d')?.match(/-?[\d.]+/g) ?? []).map(Number);

function finish(host: HTMLElement, strip: Strip, piece: PianoPiece, sounds: Sound[]): { signs: Map<string, Element[]>; staves: Staves } {
  const svg = host.querySelector('svg')!;
  const { scale } = strip;
  const zero = strip.zero / scale;
  const beat = strip.ppb / scale;
  const front = strip.front.svg;
  const tall = Number(front.getAttribute('viewBox')!.split(' ')[3]);
  const high = Number(front.getAttribute('viewBox')!.split(' ')[1]);

  // From the lower staff the bar lines run up to the upper one, right through the words.
  const [upper, lower] = [0, 1].map((voice) => {
    const lines = [...svg.querySelectorAll(`.abcjs-staff.abcjs-v${voice} path`)].map((line) => numbers(line)[1]);
    return { from: Math.min(...lines), to: Math.max(...lines) };
  });
  for (const path of svg.querySelectorAll('.abcjs-bar.abcjs-v1 path')) {
    const [x1, y2, , , x2] = numbers(path);
    path.setAttribute('d', `M ${x1} ${y2} L ${x1} ${lower.from} L ${x2} ${lower.from} L ${x2} ${y2} z`);
  }

  // A bar for every head, as high as the head and as long as the note.
  const signs = new Map<string, Element[]>();
  const lengths = document.createElementNS(NS, 'g');
  lengths.setAttribute('class', 'lengths');
  for (const s of sounds) {
    const sign = strip.signs.get(s.id) as SVGGraphicsElement | undefined;
    if (!sign) continue;
    const own: Element[] = [sign];
    for (const head of sign.querySelectorAll<SVGGraphicsElement>('.abcjs-notehead')) {
      const box = head.getBBox();
      const tail = document.createElementNS(NS, 'rect');
      const thick = 7.5;
      const from = zero + s.at * beat - box.width / 2 - 2.2;
      tail.setAttribute('x', from.toFixed(2));
      tail.setAttribute('y', (box.y + box.height / 2 - thick / 2).toFixed(2));
      tail.setAttribute('width', Math.max(box.width + 4.4, s.beats * beat - 1.8).toFixed(2));
      tail.setAttribute('height', String(thick));
      tail.setAttribute('rx', String(thick / 2));
      tail.setAttribute('class', s.hand === 'l' ? 'l' : 'r');
      lengths.append(tail);
      own.push(tail);
    }
    signs.set(s.id, own);
  }
  svg.prepend(lengths);

  // The time signature goes to the first bar. What is left of the front is as wide as it has to be.
  const first = zero - piece.lead * beat;
  let start = first - 20;
  for (const sign of front.querySelectorAll<SVGGraphicsElement>('.abcjs-time-signature')) {
    svg.append(sign);
    const box = sign.getBBox();
    sign.setAttribute('transform', `translate(${(first - 21 - box.width - box.x).toFixed(2)} 0)`);
    start = first - 26 - box.width;
  }
  svg.append(front); // it can only be measured while it is on the page
  const clef = Math.max(...[...front.querySelectorAll<SVGGraphicsElement>('.abcjs-clef')].map((el) => { const b = el.getBBox(); return b.x + b.width; }));
  let edge = clef;
  for (const key of front.querySelectorAll<SVGGraphicsElement>('.abcjs-key-signature')) {
    const box = key.getBBox();
    if (!box.width) continue;
    const by = clef + 4.5 - box.x;
    key.setAttribute('transform', `translate(${by.toFixed(2)} 0)`);
    edge = Math.max(edge, box.x + box.width + by);
  }
  const wide = EDGE + edge + 7;
  front.remove();
  front.setAttribute('viewBox', `${-EDGE} ${high} ${wide.toFixed(1)} ${tall}`);
  front.setAttribute('width', (wide * scale).toFixed(1));

  return {
    signs,
    staves: {
      gap: 7.75 * scale, beat: strip.ppb, zero: strip.zero, width: strip.width, height: strip.height,
      edges: [start * scale, ...strip.bars.slice(1).map((b) => b.x), strip.bars.at(-1)!.x + strip.bars.at(-1)!.width],
      front: { svg: front, width: wide * scale }, top: (upper.from - high) * scale, middle: ((upper.to + lower.from) / 2 - high) * scale,
    },
  };
}
