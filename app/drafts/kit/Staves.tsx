// Piano music as written notes, drawn by abcjs. A row is one line of music; the strip is the whole song as one line.
// Notes are lit by hand: blue is right, violet is left.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { toAbc, type PianoPiece, type Sound } from './piece';

interface AbcOptions { [key: string]: unknown }
declare global {
  interface Window { ABCJS: { renderAbc: (target: Element, abc: string, options: AbcOptions) => unknown } }
}

export interface Drawn {
  height: number;
  /** True when words run into each other or the notes are wider than the row. */
  crowded: boolean;
  /** The sign on the page for each sound. */
  signs: Map<string, Element>;
  /** Where each moment stands, in pixels from the left edge. */
  places: { at: number; x: number }[];
  /** The left and right edge of every bar. */
  bars: { bar: number; x: number; width: number }[];
}

const signsOf = (host: Element, voice: number) => [...host.querySelectorAll(`.abcjs-note.abcjs-v${voice}`)];

/** Draws bars from..to on one line that is `width` pixels wide. */
export function drawStaff(host: HTMLElement, piece: PianoPiece, level: number, sounds: Sound[], from: number, to: number, { width, scale, words = true }: { width: number; scale: number; words?: boolean }): Drawn {
  let abc = toAbc(piece.song, level, { first: from, last: to, perLine: to - from + 1, words });
  if (from > 0) abc = abc.replace(/^M:.*$/m, 'M:none').replace(/^X:1$/m, 'X:1');
  if (to < piece.bars - 1) abc = abc.replaceAll('|]', '|');
  window.ABCJS.renderAbc(host, abc, {
    add_classes: true, staffwidth: width - 3, scale, paddingleft: 0, paddingright: 0, paddingtop: 0, paddingbottom: 0, foregroundColor: 'currentColor',
    format: { vocalfont: 'Inter 13', gchordfont: '"Space Grotesk" 15 bold', annotationfont: 'Inter 10 bold', stretchlast: 1, vocalspace: 12, staffsep: 46, sysstaffsep: 44 },
  });
  const svg = host.querySelector('svg')!;
  const ink = svg.getBBox();
  // abcjs enlarges with a transform, which leaves the layout box small. Here the drawing is enlarged by its viewBox instead.
  svg.removeAttribute('style');
  const height = Math.ceil((ink.height + 6) * scale);
  svg.setAttribute('viewBox', `0 ${(ink.y - 3).toFixed(1)} ${(width / scale).toFixed(1)} ${(ink.height + 6).toFixed(1)}`);
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `${piece.title}, bars ${from + 1} to ${to + 1}`);

  const frame = svg.getBoundingClientRect();
  const lyric = [...host.querySelectorAll('.abcjs-lyric')].map((w) => w.getBoundingClientRect()).filter((r) => r.width > 0);
  const crowded = (ink.x + ink.width) * scale > width + 2 || lyric.some((r, i) => { const n = lyric[i + 1]; return !!n && Math.abs(n.top - r.top) < 4 && n.left > r.left && n.left - r.right < 5; });

  const signs = new Map<string, Element>();
  const places: { at: number; x: number }[] = [];
  const here = sounds.filter((s) => (s.bar >= from && s.bar <= to) || (from === 0 && s.bar === -1));
  for (const [hand, voice] of [['r', 0], ['l', 1]] as const) {
    const drawn = signsOf(host, voice);
    here.filter((s) => s.hand === hand).forEach((s, i) => {
      const sign = drawn[i];
      if (!sign) return;
      signs.set(s.id, sign);
      const head = (sign.querySelector('.abcjs-notehead') ?? sign).getBoundingClientRect();
      places.push({ at: s.at, x: head.left - frame.left + head.width / 2 });
    });
  }
  places.sort((a, b) => a.at - b.at);

  const lines = [...new Set([...host.querySelectorAll('.abcjs-bar')].map((b) => Math.round(b.getBoundingClientRect().left - frame.left)))].sort((a, b) => a - b).filter((x, i, all) => i === 0 || x - all[i - 1] > 12);
  const bars: Drawn['bars'] = [];
  let left = 0;
  const lead = from === 0 && piece.lead > 0 ? 1 : 0;
  lines.forEach((x, i) => { if (i - lead + from <= to) bars.push({ bar: i - lead + from, x: left, width: x - left }); left = x; });
  return { height, crowded, signs, places, bars };
}

const light = (drawn: { signs: Map<string, Element> } | null, lit: ReadonlySet<string> | undefined, before: Set<Element>) => {
  for (const el of before) el.classList.remove('lit', 'left');
  before.clear();
  if (!drawn || !lit) return;
  for (const id of lit) {
    const el = drawn.signs.get(id);
    if (!el) continue;
    el.classList.add('lit');
    if (id.startsWith('l')) el.classList.add('left');
    before.add(el);
  }
};

export interface StaffProps {
  piece: PianoPiece;
  level: number;
  sounds: Sound[];
  from: number;
  to: number;
  width: number;
  scale: number;
  words?: boolean;
  lit?: ReadonlySet<string>;
  here?: number;
  loop?: { a: number; b: number } | null;
  onBar?: (bar: number) => void;
  onDrawn?: (drawn: Drawn) => void;
}

export function StaffRow({ piece, level, sounds, from, to, width, scale, words = true, lit, here, loop, onBar, onDrawn }: StaffProps) {
  const host = useRef<HTMLDivElement | null>(null);
  const [drawn, setDrawn] = useState<Drawn | null>(null);
  const before = useRef(new Set<Element>());
  useLayoutEffect(() => {
    before.current.clear();
    const result = drawStaff(host.current!, piece, level, sounds, from, to, { width, scale, words });
    setDrawn(result);
    onDrawn?.(result);
  }, [piece, level, sounds, from, to, width, scale, words]);
  useEffect(() => light(drawn, lit, before.current), [drawn, lit]);
  return (
    <div className="staves" style={{ width, height: drawn?.height }}>
      {drawn?.bars.map((b) => (
        <button type="button" key={b.bar} className={`staffbar${here === b.bar ? ' here' : ''}${loop && b.bar >= loop.a && b.bar <= loop.b ? ' looped' : ''}`} style={{ left: b.x, width: b.width }} disabled={!onBar || b.bar < 0} aria-label={`Bar ${b.bar + 1}`} onClick={() => onBar?.(b.bar)} />
      ))}
      <div className="ink" ref={host} />
      <span className="rownum">{from + 1}</span>
    </div>
  );
}

/** The largest scale at which every row still fits: no crowded words, and no row taller than `tallest`. */
export function fitStaves(piece: PianoPiece, level: number, sounds: Sound[], rows: [number, number][], width: number, tallest: number, { words = true, most = 3.2, least = 0.9 } = {}): number {
  const probe = document.createElement('div');
  probe.style.cssText = `position:absolute;left:0;top:0;visibility:hidden;width:${width}px`;
  document.body.append(probe);
  let scale = most;
  try {
    for (const [from, to] of rows) {
      for (;;) {
        const drawn = drawStaff(probe, piece, level, sounds, from, to, { width, scale, words });
        if (scale <= least) break;
        const over = drawn.height / tallest;
        if (over > 1.001) scale = Math.max(least, scale / Math.max(1.02, over));
        else if (drawn.crowded) scale = Math.max(least, scale * 0.94);
        else break;
      }
    }
  } finally {
    probe.remove();
  }
  return scale;
}

/** The whole song on one line. Every beat is equally wide, so that the line passes the mark at an even pace. */
export interface Strip extends Omit<Drawn, 'crowded' | 'places'> {
  scale: number;
  width: number;
  /** Pixels for one beat, and from the left edge to the start of bar 1. */
  ppb: number;
  zero: number;
  /** Clef, key and time: they stay in place while the notes move. */
  front: { svg: SVGSVGElement; width: number };
}

export interface StripSize {
  /** The room there is. */
  height: number;
  /** The most the music may be enlarged. */
  most: number;
  /** The most a beat may take, so that enough bars are in view. */
  widest: number;
  /** Lines drawn to the left of the first note, in pixels. */
  before: number;
  words?: boolean;
}

export function drawStrip(host: HTMLElement, piece: PianoPiece, level: number, sounds: Sound[], { height, most, widest, before, words = true }: StripSize): Strip {
  const abc = toAbc(piece.song, level, { first: 0, last: piece.bars - 1, perLine: piece.bars, words });
  window.ABCJS.renderAbc(host, abc, {
    add_classes: true, staffwidth: 170 * (piece.bars + 1), scale: 1, paddingleft: 0, paddingright: 0, paddingtop: 0, paddingbottom: 0, foregroundColor: 'currentColor',
    format: { vocalfont: 'Inter 11.5', gchordfont: '"Space Grotesk" 15 bold', annotationfont: 'Inter 10 bold', stretchlast: 1, vocalspace: 12, staffsep: 46, sysstaffsep: 44 },
  });
  host.removeAttribute('style'); // abcjs gives it a fixed height
  const svg = host.querySelector('svg')!;
  svg.removeAttribute('style');
  const ink = svg.getBBox();

  interface Sign { at: number; el: SVGGraphicsElement; x: number }
  const signs = new Map<string, Element>();
  const notes: Sign[] = [];
  const texts: { at: number; el: SVGGraphicsElement; left: number; right: number }[] = [];
  // How far a note, its word, its chord name and its finger number reach to both sides decides how close beats may be.
  let need = piece.unit === 8 ? 21 : 38;
  for (const [hand, voice] of [['r', 0], ['l', 1]] as const) {
    const drawn = signsOf(host, voice) as SVGGraphicsElement[];
    const last: Record<string, { at: number; right: number }> = {};
    sounds.filter((s) => s.hand === hand).forEach((s, i) => {
      const el = drawn[i];
      if (!el) return;
      signs.set(s.id, el);
      const head = (el.querySelector<SVGGraphicsElement>('.abcjs-notehead') ?? el).getBBox();
      const x = head.x + head.width / 2;
      notes.push({ at: s.at, el, x });
      const parts: [string, DOMRect[], number][] = [
        ['note', [...el.querySelectorAll<SVGGraphicsElement>('path')].map((p) => p.getBBox()), 4],
        ...(['chord', 'annotation'] as const).map((kind): [string, DOMRect[], number] => [kind, [...el.querySelectorAll<SVGGraphicsElement>(`.abcjs-${kind}`)].map((t) => t.getBBox()), kind === 'annotation' ? 3 : 7]),
      ];
      const word = el.querySelector<SVGGraphicsElement>('.abcjs-lyric');
      const own = word?.getBBox();
      if (word && own && own.width > 1) texts.push({ at: s.at, el: word, left: x - own.x, right: own.x + own.width - x });
      for (const [kind, boxes, gap] of parts) {
        if (!boxes.length) continue;
        const left = x - Math.min(...boxes.map((b) => b.x));
        const right = Math.max(...boxes.map((b) => b.x + b.width)) - x;
        if (last[kind] && s.at > last[kind].at) need = Math.max(need, (last[kind].right + left + gap) / (s.at - last[kind].at));
        last[kind] = { at: s.at, right };
      }
    });
  }
  // A word may stand a little beside its note, as in printed music. Then the average of the words decides, not the longest.
  const SHIFT = 10;
  const apart = (i: number) => texts[i].right + texts[i + 1].left + 5;
  for (let i = 0; i < texts.length; i++) {
    let sum = 0;
    for (let k = i + 1; k < Math.min(texts.length, i + 12); k++) {
      sum += apart(k - 1);
      need = Math.max(need, (sum - 2 * SHIFT) / (texts[k].at - texts[i].at));
    }
  }
  const tall = ink.height + 6;
  const scale = Math.max(1.2, Math.min(most, height / tall, widest / need));
  const beat = Math.max(need, Math.min(widest / scale, need * 1.15));
  const zero = before / scale + piece.lead * beat;
  const end = piece.bars * piece.beats;
  // A bar line stands before the beat, and closer to it when a short note comes right before the line.
  const barAt = (at: number) => {
    const before = Math.max(at - piece.beats, ...notes.map((n) => n.at).filter((t) => t < at - 0.01));
    return zero + at * beat - Math.max(8, Math.min(19, (at - before) * beat * 0.39));
  };

  // How far everything moves: exactly for notes and bar lines, in between for what stands between them.
  const moves: { x: number; by: number }[] = notes.map(({ at, x }) => ({ x, by: zero + at * beat - x }));
  const bars = [...host.querySelectorAll<SVGGraphicsElement>('.abcjs-bar')].map((el) => ({ el, x: el.getBBox().x })).sort((a, b) => a.x - b.x);
  const lines = bars.map((b) => b.x).filter((x, i, all) => i === 0 || x - all[i - 1] > 12);
  const first = piece.lead > 0 ? 0 : 1;
  const lineOf = (x: number) => { let k = 0; while (k < lines.length - 1 && x - lines[k] > 12) k++; return k; };
  lines.forEach((x, i) => moves.push({ x, by: barAt((i + first) * piece.beats) - x }));
  moves.sort((a, b) => a.x - b.x);
  const between = (x: number) => {
    if (x <= moves[0].x) return moves[0].by;
    for (let i = 1; i < moves.length; i++) {
      const [a, b] = [moves[i - 1], moves[i]];
      if (x <= b.x) return b.x === a.x ? b.by : a.by + ((b.by - a.by) * (x - a.x)) / (b.x - a.x);
    }
    return moves[moves.length - 1].by;
  };
  const heads = [...notes].sort((a, b) => a.x - b.x);
  const nearest = (x: number) => { const n = heads.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a)); return zero + n.at * beat - n.x; };
  /** Moves every point of a path that is written with places on the page (M, L, C). */
  const bend = (path: Element, by: (x: number) => number) => {
    const d = path.getAttribute('d') ?? '';
    if (/[a-y]/.test(d)) { path.setAttribute('transform', `translate(${by((path as SVGGraphicsElement).getBBox().x).toFixed(2)} 0)`); return; }
    path.setAttribute('d', d.replace(/([MLC])([^MLCz]*)/g, (_, command: string, rest: string) => {
      const values = rest.trim().split(/[\s,]+/).map(Number);
      return command + values.map((v, i) => (i % 2 ? v : v + by(v)).toFixed(2)).join(' ');
    }));
  };
  // Measured first and moved afterwards: a moved sign must not be measured again.
  const rests = [...host.querySelectorAll<SVGGraphicsElement>('.abcjs-rest')].map((el) => { const b = el.getBBox(); return { el, by: between(b.x + b.width / 2) }; });
  const width = barAt(end) + 4;
  const front = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const extras = [...host.querySelectorAll<SVGGraphicsElement>('.abcjs-staff-extra, .abcjs-brace')];
  const edge = Math.max(...extras.map((el) => { const b = el.getBBox(); return b.x + b.width; })) + 10;
  const start = [...host.querySelectorAll('path')].find((p) => !p.getAttribute('class') && /^M 10 [\d.]+L 10 /.test(p.getAttribute('d') ?? '') && !p.closest('.abcjs-staff'));
  for (const path of [...host.querySelectorAll('path')]) {
    if (path.closest('.abcjs-note, .abcjs-rest, .abcjs-bar, .abcjs-staff, .abcjs-staff-extra') || path.classList.contains('abcjs-brace') || path === start) continue;
    bend(path, path.classList.contains('abcjs-beam-elem') ? nearest : between);
  }
  for (const { at, el, x } of notes) el.setAttribute('transform', `translate(${(zero + at * beat - x).toFixed(2)} 0)`);
  const latest = texts.map(() => SHIFT);
  for (let i = texts.length - 2; i >= 0; i--) latest[i] = Math.min(SHIFT, latest[i + 1] + (texts[i + 1].at - texts[i].at) * beat - apart(i));
  texts.reduce((before, { at, el }, i) => {
    const least = i ? before + apart(i - 1) - (at - texts[i - 1].at) * beat : -SHIFT;
    const by = Math.min(Math.max(0, least), Math.max(latest[i], least));
    if (Math.abs(by) > 0.3) el.setAttribute('transform', `translate(${by.toFixed(2)} 0)`);
    return by;
  }, 0);
  for (const { el, by } of rests) el.setAttribute('transform', `translate(${by.toFixed(2)} 0)`);
  for (const { el, x } of bars) el.setAttribute('transform', `translate(${(barAt((lineOf(x) + first) * piece.beats) - x).toFixed(2)} 0)`);
  for (const staff of host.querySelectorAll('.abcjs-staff')) {
    const copy = staff.cloneNode(true) as Element;
    for (const [path, to] of [...[...staff.children].map((p) => [p, width] as const), ...[...copy.children].map((p) => [p, edge] as const)]) {
      const [, y1, , , , y2] = (path.getAttribute('d') ?? '').match(/-?[\d.]+/g)!.map(Number);
      // One more bar of empty lines to the left, for the count-in.
      const from = to === edge ? 10 : -piece.beats * beat;
      path.setAttribute('d', `M ${from} ${y1} L ${to.toFixed(2)} ${y1} L ${to.toFixed(2)} ${y2} L ${from} ${y2} z`);
    }
    front.append(copy);
  }
  for (const el of [...extras, ...(start ? [start] : [])]) front.append(el);

  const box = (w: number) => `0 ${(ink.y - 3).toFixed(1)} ${w.toFixed(1)} ${tall.toFixed(1)}`;
  for (const [el, w] of [[svg, width], [front, edge]] as const) {
    el.setAttribute('viewBox', box(w));
    el.setAttribute('width', (w * scale).toFixed(1));
    el.setAttribute('height', (tall * scale).toFixed(1));
  }
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', piece.title);
  front.setAttribute('aria-hidden', 'true');
  return {
    height: tall * scale, scale, width: width * scale, ppb: beat * scale, zero: zero * scale, signs, front: { svg: front, width: edge * scale },
    bars: Array.from({ length: piece.bars }, (_, bar) => ({ bar, x: barAt(bar * piece.beats) * scale, width: (barAt((bar + 1) * piece.beats) - barAt(bar * piece.beats)) * scale })),
  };
}

export type StaffStripProps = Omit<StaffProps, 'from' | 'to' | 'width' | 'scale' | 'onDrawn'> & StripSize & { onDrawn?: (strip: Strip) => void };

export function StaffStrip({ piece, level, sounds, height, most, widest, before, words = true, lit, here, loop, onBar, onDrawn }: StaffStripProps) {
  const host = useRef<HTMLDivElement | null>(null);
  const [strip, setStrip] = useState<Strip | null>(null);
  const lights = useRef(new Set<Element>());
  useLayoutEffect(() => {
    lights.current.clear();
    const result = drawStrip(host.current!, piece, level, sounds, { height, most, widest, before, words });
    setStrip(result);
    onDrawn?.(result);
  }, [piece, level, sounds, height, most, widest, before, words]);
  useEffect(() => light(strip, lit, lights.current), [strip, lit]);
  return (
    <div className="staves" style={{ width: strip?.width, height: strip?.height }}>
      {strip?.bars.map((b) => (
        <button type="button" key={b.bar} className={`staffbar${here === b.bar ? ' here' : ''}${loop && b.bar >= loop.a && b.bar <= loop.b ? ' looped' : ''}`} style={{ left: b.x, width: b.width }} disabled={!onBar} aria-label={`Bar ${b.bar + 1}`} onClick={() => onBar?.(b.bar)} />
      ))}
      <div className="ink" ref={host} />
    </div>
  );
}
