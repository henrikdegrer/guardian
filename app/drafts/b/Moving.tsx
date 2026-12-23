// The line of music and the one place it runs past. The kit draws the music; the line itself belongs to this draft: the
// count-in stands on it, one number on each beat, and passes the mark like the notes do; the name of what comes next
// stands at the mark until the music starts; and the mark lies behind the notes, so that it hides nothing.
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import type { GuitarPiece, PianoPiece } from '../kit/piece';
import { useSize } from '../kit/Sheet';
import { ChartStrip, STRING_NAMES, TabStrip } from '../kit/Tab';
import { BeatStrip } from './BeatStrip';
import type { Hand } from './Hands';
import { plainScale, widest, type Room, type Scale } from './scale';
import { Staff, type Staves } from './Staff';
import type { Play } from './usePlay';

/** How far the music waits to the right of the mark while the name of a part stands there, as a share of the width. */
const REST = 0.42;
/** The line comes to a new place in so many milliseconds. */
const GLIDE = 420;
/** The name of the chord that sounds never leaves the screen: it waits here until its bar is over. */
const STAY = 32;

export interface MovingProps {
  play: Play;
  /** The name of what comes stands at the mark and the music waits to the right of it. */
  resting: boolean;
  /** What stands at the mark while it rests. */
  title?: ReactNode;
  /** What has just gone by, to the left of the mark. */
  gone?: ReactNode;
  /** Only this hand plays (piano); the notes of the other one step back. */
  alone?: Hand;
  /** A tap on the music, and the bar it met. */
  onTap: (bar: number) => void;
}

export function Moving({ play, resting, title, gone, alone, onTap }: MovingProps) {
  const [zone, { width, height }] = useSize<HTMLDivElement>();
  const { music, track, first } = play;
  const { piece, view, level, sounds, now, playing, bar } = music;
  const guitar = piece.instrument === 'guitar';
  const staves = !guitar && view === 'notes';
  const upright = width < 1150;
  const counting = !!now?.counting;

  // ---- how large, and where everything stands ----
  // Upright the staves need more room to the left of the mark: clef and key stand there.
  const mark = width * (staves && upright ? 0.36 : 0.25);
  const room = useMemo((): Room => ({ width, height, mark, ahead: guitar ? 2 : staves && upright ? 1.5 : 1.85, largest: (view === 'chords' ? 66 : 56) * Math.min(1, width / 1376) }), [width, height, mark, guitar, staves, upright, view]);
  const plain = useMemo(() => (height && !staves ? plainScale(music, room) : null), [piece, view, level, room, staves]);
  const [drawn, setDrawn] = useState<Staves | null>(null);
  // When the same music is written out anew for a repeat, it keeps its size.
  const basis = useRef<{ room: Room; level: number; most: number; widest: number } | null>(null);
  const size = useMemo(() => {
    const was = basis.current;
    return was?.room === room && was.level === level ? { most: was.most, widest: was.widest } : { most: room.largest / 14, widest: widest(music, room) };
  }, [piece, level, room]);
  const onDrawn = useCallback((next: Staves) => {
    if (basis.current?.room !== room || basis.current.level !== level) basis.current = { room, level, most: next.gap / 7.75, widest: next.beat };
    setDrawn(next);
  }, [room, level]);
  const scale: Scale | null = staves ? drawn : plain;

  // ---- where the line is ----
  const strip = useRef<HTMLDivElement | null>(null);
  const place = useRef<{ x: number; scale: Scale | null }>({ x: 0, scale: null });
  const held = useHeldName(strip, scale, play, resting ? bar : first);
  const put = (x: number) => { place.current.x = x; strip.current!.style.transform = `translate3d(${x.toFixed(2)}px,0,0)`; held(x); };
  const standing = playing ? play.runs : bar;
  useLayoutEffect(() => {
    if (!scale) return;
    const goal = () => (resting ? mark + REST * width - scale.edges[bar] : mark - scale.zero - (play.clock() ?? music.position()) * scale.beat);
    // It glides from where it stood. A line that was drawn anew is at its place at once, and the first one comes from the right.
    const known = place.current.scale;
    const from = known === scale ? place.current.x - goal() : known ? 0 : width * 0.4;
    place.current.scale = scale;
    const began = performance.now();
    let frame = 0;
    const step = () => {
      const left = 1 - Math.min(1, (performance.now() - began) / GLIDE);
      // At the very end the clock has stopped a moment before the screen knows: then the line stays.
      if (!playing || play.clock() !== null) put(goal() + from * left ** 3);
      if (playing || left > 0) frame = requestAnimationFrame(step);
    };
    step();
    return () => cancelAnimationFrame(frame);
  }, [scale, width, resting, playing, counting, standing]);

  // ---- taps, and pushing the line with a finger while nothing plays ----
  const push = useRef<{ x: number; from: number; last: number; time: number; speed: number; moved: boolean } | null>(null);
  const hold = (e: PointerEvent) => { if (!playing && !play.called && !resting && scale) push.current = { x: e.clientX, from: place.current.x, last: e.clientX, time: e.timeStamp, speed: 0, moved: false }; };
  const drag = (e: PointerEvent) => {
    const p = push.current;
    if (!p || !scale || (!p.moved && Math.abs(e.clientX - p.x) < 10)) return;
    if (!p.moved) { p.moved = true; zone.current!.setPointerCapture(e.pointerId); }
    p.speed = (e.clientX - p.last) / Math.max(1, e.timeStamp - p.time);
    p.last = e.clientX;
    p.time = e.timeStamp;
    put(Math.min(mark - scale.edges[0], Math.max(mark - scale.width, p.from + e.clientX - p.x)));
  };
  const release = (e: PointerEvent) => {
    const p = push.current;
    push.current = null;
    if (!p?.moved || !scale) return;
    // It comes to rest at the start of a bar, further on after a quick push.
    const x = mark - place.current.x - (e.timeStamp - p.time < 80 ? p.speed * 160 : 0);
    const next = scale.edges.slice(0, -1).reduce((best, edge, i) => (Math.abs(edge - x) < Math.abs(scale.edges[best] - x) ? i : best), 0);
    if (next === bar) { put(mark - scale.zero - music.position() * scale.beat); } else music.tapBar(next);
    pushed.current = e.timeStamp;
  };
  const pushed = useRef(-1000);
  const tap = (x: number, time: number) => {
    if (time - pushed.current < 60) return; // the end of a push is not a tap
    const at = scale ? x - zone.current!.getBoundingClientRect().left - place.current.x : 0;
    onTap(scale ? Math.max(0, Math.min(piece.bars - 1, scale.edges.filter((edge) => at >= edge).length - 1)) : bar);
  };

  // Where this run of the music began: nothing to the left of it is shown until it has gone by.
  const fresh = resting ? bar : first;
  const edges = scale?.edges ?? [];
  const lit = now?.lit;
  const here = playing || resting ? undefined : bar;
  return (
    <div
      className={`moving-line ${piece.instrument} ${view}${staves ? ' of-staves' : ''}${resting ? ' resting' : ''}${counting ? ' counting' : ''}${fresh !== null ? ' fresh' : ''}${alone ? ` only-${alone}` : ''}`}
      ref={zone} style={{ '--mark': `${mark}px`, '--cut': `${fresh !== null && scale ? Math.round(edges[fresh] - 3) : 0}px` } as CSSProperties}
      onClick={(e) => tap(e.clientX, e.timeStamp)} onPointerDown={hold} onPointerMove={drag} onPointerUp={release} onPointerCancel={release}
    >
      <i className="mark-line" />
      <div className="line">
        {height > 0 && (
          <div className="moving" ref={strip} style={{ height: scale?.height }}>
            {scale && track.round && <i className="round-ground" style={{ left: edges[track.round.first], width: edges[track.round.last] - edges[track.round.first] }} />}
            {scale && staves && here !== undefined && <i className="chosen" style={{ left: edges[here], width: edges[here + 1] - edges[here] }} />}
            {staves ? <Staff piece={piece as PianoPiece} level={level} sounds={sounds} height={height} most={size.most} widest={size.widest} before={mark} lit={lit} onDrawn={onDrawn} />
              : !plain ? null
              : view === 'notes' ? <TabStrip piece={piece as GuitarPiece} level={level} ppb={plain.beat} gap={plain.gap} lit={lit} here={here} />
              : guitar ? <ChartStrip piece={piece as GuitarPiece} level={level} ppb={plain.beat} gap={plain.gap} lit={lit} here={here} />
              : <BeatStrip piece={piece as PianoPiece} sounds={sounds} beat={plain.beat} gap={plain.gap} lit={lit} here={here} />}
            {scale && <Numbers scale={scale} at={staves ? { x: 0, y: (drawn?.top ?? 0) - 27, size: 17 } : view === 'notes' ? { x: scale.gap * 0.2, y: scale.gap * 0.26, size: scale.gap * 0.4 } : { x: scale.gap * 0.44, y: scale.gap * 0.34, size: scale.gap * 0.4 }} from={fresh ?? 0} source={track.source} />}
            {scale && track.seams.map((seam) => <i key={seam} className="turn" style={{ left: edges[seam] }} />)}
            {scale && first !== null && <Count play={play} scale={scale} first={first} top={staves && drawn ? drawn.middle : height && scale.height / 2} most={staves ? scale.gap * 9.4 : scale.height * 0.42} />}
          </div>
        )}
        {staves && drawn && <Front of={drawn} />}
      </div>
      {view === 'chords' && <svg className="chart held" height={scale?.height} aria-hidden="true"><text className="chordbig left" /></svg>}
      {guitar && view === 'notes' && plain && (
        <div className="string-names" style={{ height: plain.height }} aria-hidden="true">
          <i style={{ top: 1.5 * plain.gap, height: 6.1 * plain.gap }} />
          {STRING_NAMES.map((name, i) => <span key={i} style={{ top: (2.05 + i) * plain.gap, fontSize: Math.min(26, plain.gap * 0.46) }}>{name}</span>)}
        </div>
      )}
      {resting && (
        <div className="arrival">
          <div className="gone">{gone}</div>
          <div className="title">{title}</div>
        </div>
      )}
    </div>
  );
}

/** Clef and key at the left edge, in front of the moving notes. */
function Front({ of: { front, height } }: { of: Staves }) {
  const host = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => { host.current!.replaceChildren(front.svg); }, [front]);
  return <div className="front" ref={host} style={{ width: front.width, height }} />;
}

/** The number of every bar, as it stands in the song. */
function Numbers({ scale: { edges }, at, from, source }: { scale: Scale; at: { x: number; y: number; size: number }; from: number; source: (bar: number) => number }) {
  return <>{edges.slice(0, -1).map((x, bar) => bar >= from && <small key={bar} className="number" style={{ left: x + at.x, top: at.y, fontSize: at.size }}>{source(bar) + 1}</small>)}</>;
}

/** The count-in as the bar before the music: one number on each beat, until the first note. */
function Count({ play: { music }, scale, first, top, most }: { play: Play; scale: Scale; first: number; top: number; most: number }) {
  const { piece } = music;
  const now = music.now!;
  const at = (i: number) => (first - 1) * piece.beats + i;
  // The notes of a pickup already stand on the last beats of this bar.
  const free = Array.from({ length: piece.beats }, (_, i) => i).filter((i) => first > 0 || at(i) < -piece.lead - 0.3);
  return (
    <div className={`${now.counting ? 'count-in ' : ''}count-line${now.counting && now.left > piece.beats ? '' : ' last'}`} role={now.counting ? 'status' : undefined} aria-label={now.counting ? `Counting in, ${now.count}` : undefined} style={{ fontSize: Math.min(scale.beat * 1.35, most) }}>
      {free.map((i) => <span key={i} className={now.counting && now.count === i + 1 ? 'on' : ''} style={{ left: scale.zero + at(i) * scale.beat, top }}>{i + 1}</span>)}
    </div>
  );
}

// ---------- the names of the chords ----------

interface Name { text: string; bar: number; /** Where it stands, where its place ends, and how wide it is. */ x: number; end: number; wide: number; size: string; y: string; el: SVGTextElement }

/** Makes long names smaller until they fit, and holds the name of the chord that sounds at the left edge of the screen.
    Returns what has to be called with every new place of the line. */
function useHeldName(strip: { current: HTMLDivElement | null }, scale: Scale | null, { music, track }: Play, from: number | null) {
  const { piece, view, level } = music;
  const names = useRef<Name[]>([]);
  const shown = useRef<Name | null>(null);
  useLayoutEffect(() => {
    names.current = [];
    shown.current?.el.classList.remove('away');
    shown.current = null;
    if (!scale || view !== 'chords') return;
    const { gap, edges } = scale;
    [...strip.current!.querySelectorAll<SVGGElement>('.chart .bar')].forEach((box, bar) => {
      const texts = [...box.querySelectorAll<SVGTextElement>('.chordbig')];
      texts.forEach((el, i) => {
        el.style.fontSize = '';
        const inside = Number(el.getAttribute('x'));
        const end = texts[i + 1] ? Number(texts[i + 1].getAttribute('x')) : edges[bar + 1] - edges[bar];
        const long = el.getComputedTextLength();
        const size = Number(el.getAttribute('font-size')) * Math.min(1, (end - inside - gap * 0.3) / long);
        el.style.fontSize = `${size.toFixed(1)}px`;
        names.current.push({ text: el.textContent ?? '', bar, x: edges[bar] + inside, end: edges[bar] + end, wide: Math.min(long, end - inside - gap * 0.3), size: `${size.toFixed(1)}px`, y: el.getAttribute('y') ?? '0', el });
      });
    });
  }, [scale, piece, view, level, track]);

  return (x: number) => {
    if (view !== 'chords') return;
    const box = strip.current?.closest('.moving-line')?.querySelector<SVGSVGElement>('.held');
    const text = box?.querySelector('text');
    if (!box || !text) return;
    const left = STAY - x;
    const name = names.current.find((n) => n.x < left && n.end > left && (from === null || n.bar >= from)) ?? null;
    if (name !== shown.current) {
      shown.current?.el.classList.remove('away');
      name?.el.classList.add('away');
      shown.current = name;
      text.textContent = name?.text ?? '';
      if (name) { text.style.fontSize = name.size; text.setAttribute('y', name.y); }
    }
    // The end of its place pushes it out.
    if (name) box.style.transform = `translate3d(${Math.min(STAY, name.end + x - name.wide - 14).toFixed(1)}px,-50%,0)`;
  };
}
