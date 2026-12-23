// The pictures that only the piano needs: keys with fingers on them, a few written notes, both hands, and the pedal.
import { useEffect, useMemo, useRef } from 'react';
import { Band } from '../../music/band';
import { useSize } from '../../music/Sheet';
import type { LitKey } from '../../piano/Keyboard';
import { leftFingers, rightFingers } from '../../piano/music/chords';
import { isBlack, whiteKeys } from '../../piano/music/keys';
import { deepFinger, shapesOf } from '../../piano/music/arrange';
import type { Hand } from '../../piano/types';
import type { Placed, Show, Written } from '../types';
import { Keys } from './Keys';
import { Notes } from './Notes';
import { nameOf, written } from './made';
import './piano-lessons.css';

export type PianoShow = Extract<Show, { keys: unknown } | { staff: unknown } | { hands: true } | { pedal: string[] }>;

export const isPianoShow = (show: Show): show is PianoShow => 'keys' in show || 'staff' in show || 'hands' in show || 'pedal' in show;

/** A tap on a drawn key sounds. */
function useTap(): (key: number) => void {
  const band = useRef<Band | null>(null);
  useEffect(() => () => band.current?.stop(), []);
  return (key) => { band.current ??= new Band(); void band.current.tap('piano', [key]); };
}

const lightsOf = (placed: Placed[] = [], hand: Hand) => placed.map((one): [number, LitKey] => { const [key, finger] = [one].flat(); return [key, { hand, finger }]; });
const spoken = (hand: string, placed: Placed[] = []) => (placed.length ? `${hand} hand on ${placed.map((one) => { const [key, finger] = [one].flat(); return `${nameOf(key)}${finger ? ` with finger ${finger}` : ''}`; }).join(', ')}` : '');

function KeysPicture({ keys: { r, l }, from, to, width, height }: Extract<PianoShow, { keys: unknown }> & { width: number; height: number }) {
  const lit = useMemo(() => new Map([...lightsOf(l, 'l'), ...lightsOf(r, 'r')]), [r, l]);
  return <Keys width={width} height={height} from={from} to={to} lit={lit} named onKey={useTap()} label={[spoken('Right', r), spoken('Left', l)].filter(Boolean).join('. ') || 'The keys around middle C'} />;
}

function StaffPicture({ staff, width, height }: { staff: Written; width: number; height: number }) {
  const paper = useMemo(() => written(staff), [staff]);
  const count = [staff.r, staff.l].join(' ').split(':').length - 1;
  // Where nothing is counted, the time would only be one more sign to ask about.
  const plain = !staff.beats && !/\|/.test(`${staff.r}${staff.l}`) && count < 4;
  // One or two notes on a line across the whole page would stand far apart.
  const wide = Math.min(width, plain ? 260 + count * 130 : 380 + count * 150);
  return <Notes {...paper} width={wide} height={height} sung={!!staff.words} named={!!staff.chords} plain={plain} label="Written notes" />;
}

// ---------- the two hands ----------

type Dot = [x: number, y: number, r: number];
const n = (x: number) => x.toFixed(1);

/** A limb around some circles, as if a skin was drawn over them. */
function limb(dots: Dot[]): string {
  const discs = dots.map(([x, y, r]) => `M${n(x - r)} ${n(y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`);
  const between = dots.slice(1).map(([x2, y2, r2], i) => {
    const [x1, y1, r1] = dots[i];
    const long = Math.hypot(x2 - x1, y2 - y1);
    // The edge touches both circles, so it turns a little when one of them is larger.
    const turn = Math.atan2(y2 - y1, x2 - x1);
    const lean = Math.acos((r1 - r2) / long);
    const at = (x: number, y: number, r: number, side: number) => `${n(x + r * Math.cos(turn + side * lean))} ${n(y + r * Math.sin(turn + side * lean))}`;
    return `M${at(x1, y1, r1, 1)}L${at(x2, y2, r2, 1)}L${at(x2, y2, r2, -1)}L${at(x1, y1, r1, -1)}Z`;
  });
  return [...discs, ...between].join('');
}

/** The right hand from above: from the knuckle to the tip of each finger. The left one is its mirror. */
const FINGERS: Dot[][] = [
  [[121, 322, 37], [74, 272, 25], [44, 226, 21], [27, 190, 17]],
  [[112, 226, 25], [97, 150, 21], [89, 98, 18.5], [84, 62, 16]],
  [[151, 214, 25], [148, 128, 21.5], [147, 70, 19], [146, 30, 16.5]],
  [[190, 222, 24.5], [198, 142, 20.5], [203, 88, 18.5], [206, 50, 16]],
  [[224, 246, 22], [244, 182, 17.5], [255, 142, 16], [263, 110, 14]],
];
const PALM = 'M88 238C84 262 82 282 85 306C87 340 104 364 110 398C114 420 114 440 113 470H205C204 440 205 418 210 394C218 358 245 312 246 262C247 250 240 236 226 228L186 212L150 204L110 214Z';
const RIGHT = [PALM, ...FINGERS.map(limb)].join('');

/** The nail and the two folds of a finger, and the number in front of its tip. */
function Tip({ dots, finger, mirror }: { dots: Dot[]; finger: number; mirror: boolean }) {
  const [, second, first, tip] = dots;
  const turn = (Math.atan2(tip[1] - first[1], tip[0] - first[0]) * 180) / Math.PI + 90;
  const [x, y, r] = tip;
  const far = r + 27;
  const angle = ((turn - 90) * Math.PI) / 180;
  const fold = ([fx, fy, fr]: Dot) => <path key={fy} className="fold" transform={`translate(${fx} ${fy}) rotate(${turn})`} d={`M${-fr * 0.62} 1Q0 ${fr * 0.3} ${fr * 0.62} 1`} />;
  return (
    <>
      {(finger === 1 ? [first] : [second, first]).map(fold)}
      <rect className="nail" transform={`translate(${x} ${y}) rotate(${turn})`} x={-r * 0.62} y={-r * 0.78} width={r * 1.24} height={r * 1.5} rx={r * 0.6} />
      <text transform={`translate(${n(x + far * Math.cos(angle))} ${n(y + far * Math.sin(angle) + 13)})${mirror ? ' scale(-1 1)' : ''}`}>{finger}</text>
    </>
  );
}

const Side = ({ hand }: { hand: Hand }) => (
  <g className={hand} transform={hand === 'l' ? 'translate(322 34) scale(-1 1)' : 'translate(398 34)'}>
    <path className="edge" d={RIGHT} /><path className="skin" d={RIGHT} />
    {FINGERS.map((dots, i) => <Tip key={i} dots={dots} finger={i + 1} mirror={hand === 'l'} />)}
  </g>
);

function HandsPicture({ width, height }: { width: number; height: number }) {
  const size = Math.min(width / 1000, height / 424, 1.6);
  return (
    <svg className="pl-hands" width={1000 * size} height={424 * size} viewBox="-140 0 1000 424" role="img" aria-label="Both hands from above. The thumbs are 1, the index fingers 2, the long fingers 3, the ring fingers 4 and the little fingers 5.">
      <Side hand="l" /><Side hand="r" />
      <text className="side" x="-40" y="380">Left hand</text><text className="side" x="760" y="380">Right hand</text>
    </svg>
  );
}

// ---------- the pedal ----------

/** The chords on a line of time, and under them the foot: it comes up with the new chord and goes down just after it. */
function PedalPicture({ pedal: chords, both, width, height }: Extract<PianoShow, { pedal: string[] }> & { width: number; height: number }) {
  // The signs keep their size, and only the time gets longer or shorter with the page.
  const size = Math.min(1.25, height / 330, width / 760);
  const [w, h] = [width / size, height / size];
  const left = 118;
  const each = (w - left) / chords.length;
  const top = Math.max(0, (h - 330) / 2);
  const [chord, up, down] = [top + 44, top + 196, top + 272];
  const x = (i: number) => left + i * each;
  const foot = chords.map((_, i) => `${i ? `L${x(i) + 12} ${up}` : ''}H${x(i) + 34}L${x(i) + 62} ${down}H${i < chords.length - 1 ? x(i + 1) - 4 : w}`).join('');
  return (
    <svg className={`pl-pedal${both ? ' both' : ''}`} width={width} height={height} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`The chords ${chords.join(', ')}. The foot comes up when a new chord sounds and goes down just after it.`}>
      {chords.map((name, i) => (
        <g key={i}>
          <path className="when" d={`M${x(i)} ${top}V${down + 14}`} />
          <rect className="chord" x={x(i) + 3} y={chord - 34} width={each - 10} height={76} rx={14} />
          <text className="name" x={x(i) + 24} y={chord + 17}>{name}</text>
        </g>
      ))}
      <path className="under" d={`M${left} ${up}${foot}V${down + 22}H${left}Z`} />
      <path className="foot" d={`M${left} ${up}${foot}`} />
      <text className="row" x="0" y={chord + 12}>{both ? 'Hands' : 'Hand'}</text>
      <text className="row" x="0" y={up + 46}>Foot</text>
      {chords.map((_, i) => (
        <g key={i}><text className="say" x={x(i) + 24} y={up - 18}>up</text><text className="say" x={x(i) + (each + 58) / 2} y={down - 20}>down</text></g>
      ))}
    </svg>
  );
}

/** The picture of a card, as large as its place allows. */
export function PianoPicture({ show, width, height }: { show: PianoShow; width: number; height: number }) {
  if ('keys' in show) return <KeysPicture {...show} width={width} height={height} />;
  if ('staff' in show) return <StaffPicture staff={show.staff} width={width} height={height} />;
  if ('hands' in show) return <HandsPicture width={width} height={height} />;
  return <PedalPicture {...show} width={width} height={height} />;
}

// ---------- two chords and the way between them ----------

type Fingered = [key: number, finger: number][];

const shapeOf = (chord: string) => shapesOf({ chords: [chord], beats: 4, unit: 4, tune: [], pickup: [] } as unknown as Parameters<typeof shapesOf>[0])[0][0];

/** The keys of a chord and the fingers on them, exactly as the songs play it. */
export function shapeFor(chord: string, hand: Hand, notes: 2 | 3): Fingered {
  const { left, right, two } = shapeOf(chord);
  const keys = hand === 'l' ? left : right;
  const fingers = hand === 'l' ? leftFingers(left) : rightFingers(right);
  const all = keys.map((key, i): [number, number] => [key, fingers[i]]);
  return hand === 'l' && notes === 2 ? two.map((i) => all[i]) : all;
}

const listed = (fingers: number[]) => fingers.join(', ').replace(/, (\d)$/, ' and\u00a0$1');
/** From one white key to the next, or to the black one beside it. */
const isNext = (a: number, b: number) => a !== b && (Math.abs(a - b) === 1 || (!isBlack(a) && !isBlack(b) && whiteKeys(Math.min(a, b), Math.max(a, b)) === 2));

/** Which fingers stay on their key between two chords, and which ones only go to the key beside it. */
export function wayAtPiano(a: Fingered, b: Fingered): { stay: number[]; near: number[] } {
  const pairs = a.flatMap(([key, finger]) => b.filter((other) => other[1] === finger).map(([other]) => ({ finger, key, other })));
  return { stay: pairs.filter((p) => p.key === p.other).map((p) => p.finger).sort(), near: pairs.filter((p) => isNext(p.key, p.other)).map((p) => p.finger).sort() };
}

/** Two keyboards side by side with the shapes of two chords, and between them what helps from one to the other. */
export function TwoShapes({ pair, hand, notes }: { pair: [string, string]; hand: Hand; notes: 2 | 3 }) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const tap = useTap();
  const [a, b] = useMemo(() => pair.map((chord) => shapeFor(chord, hand, notes)), [pair[0], pair[1], hand, notes]);
  const { stay, near } = wayAtPiano(a, b);
  // Both show the same keys, so that the eye sees which fingers move.
  const { from, to } = spanOf([...a, ...b].map(([key]) => key));
  const each = (width - 210) / 2;
  const NAME = 72;
  return (
    <div className="pl-two" ref={ref}>
      {height > 0 && [a, b].map((shape, i) => (
        <div className="pl-shape" key={i} style={{ width: each }}>
          <h2 style={{ height: NAME }}>{pair[i]}</h2>
          <Keys width={each} height={height - NAME} from={from} to={to} named middle={height > 400} lit={new Map(shape.map(([key, finger]) => [key, { hand, finger }]))} onKey={tap} label={`${pair[i]}, ${spoken(hand === 'l' ? 'left' : 'right', shape)}`} />
        </div>
      ))}
      {height > 0 && (
        <div className="pl-way">
          <svg width="92" height="30" viewBox="0 0 92 30" aria-hidden="true"><path d="M4 15H88M16 4L4 15L16 26M76 4L88 15L76 26" /></svg>
          {stay.length > 0 && <p>Finger{stay.length > 1 ? 's' : ''} {listed(stay)} stay{stay.length > 1 ? '' : 's'}</p>}
          {near.length > 0 && <p>Finger{near.length > 1 ? 's' : ''} {listed(near)} move{near.length > 1 ? '' : 's'} one{'\u00a0'}key</p>}
          {!stay.length && !near.length && <p>The whole hand moves</p>}
        </div>
      )}
    </div>
  );
}

/** The chords of a song, to look one of them up: the keys of the right hand, and what the left hand plays under them. For the left hand alone they are single deep keys. */
export function PianoChords({ names, hands }: { names: string[]; hands: Hand | 'both' }) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const tap = useTap();
  const chords = useMemo(() => names.map((name) => ({ name, right: shapeFor(name, 'r', 3), deep: shapeOf(name).deep })), [names.join(' ')]);
  if (hands === 'l') {
    const lit = new Map(chords.map(({ deep }): [number, LitKey] => [deep, { hand: 'l', finger: deepFinger(deep) ?? undefined }]));
    return <div className="pl-box" ref={ref}>{height > 0 && <Keys width={width} height={Math.min(420, height)} from={36} to={60} lit={lit} named onKey={tap} label={spoken('Left', chords.map(({ deep }) => [deep, deepFinger(deep) ?? 1]))} />}</div>;
  }
  const across = chords.length < 4 ? chords.length : Math.ceil(chords.length / 2);
  const down = Math.ceil(chords.length / across);
  const { from, to } = spanOf(chords.flatMap(({ right }) => right.map(([key]) => key)));
  const [NAME, GAP] = [170, 26];
  const each = (width - GAP * (across - 1)) / across;
  // Four chords stand two by two, with their names beside the keys. All others have them above.
  const above = chords.length !== 4;
  return (
    <div className={`pl-chords${above ? ' above' : ''}`} ref={ref} style={{ gridTemplateColumns: `repeat(${across}, minmax(0, 1fr))`, gap: GAP }}>
      {height > 0 && chords.map(({ name, right, deep }) => (
        <div key={name}>
          <h2>{name}{hands === 'both' && <small>{nameOf(deep)}, finger {deepFinger(deep)}</small>}</h2>
          <Keys width={above ? each : each - NAME} height={(height - GAP * (down - 1)) / down - (above ? 60 : 0)} from={from} to={to} middle={false} lit={new Map(right.map(([key, finger]) => [key, { hand: 'r', finger }]))} onKey={tap} label={`${name}, ${spoken('right', right)}`} />
        </div>
      ))}
    </div>
  );
}

/** From one white key below the shapes to one above them, and at least nine of them. */
function spanOf(keys: number[]): { from: number; to: number } {
  const next = (key: number, way: 1 | -1) => (isBlack(key + way) ? key + 2 * way : key + way);
  let from = next(isBlack(Math.min(...keys)) ? Math.min(...keys) - 1 : Math.min(...keys), -1);
  let to = next(isBlack(Math.max(...keys)) ? Math.max(...keys) + 1 : Math.max(...keys), 1);
  for (let i = 0; whiteKeys(from, to) < 9; i++) if (i % 2) from = next(from, -1); else to = next(to, 1);
  return { from, to };
}
