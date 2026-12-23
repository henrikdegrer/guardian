// A song of chords for the piano, built like the one for the guitar: a box for every bar with the name of the chord,
// and the beats below it. In place of the arrows it says what each hand presses, and how long: above the right hand,
// below the left.
import { memo } from 'react';
import type { PianoPiece } from '../kit/piece';
import { chartHeight } from '../kit/Tab';
import type { Named } from './fingers';

interface BeatStripProps {
  piece: PianoPiece;
  sounds: Named[];
  /** One beat in pixels, and the size everything goes by. */
  beat: number;
  gap: number;
  lit?: ReadonlySet<string>;
  here?: number;
}

export function BeatStrip({ piece, sounds, beat, gap, lit, here }: BeatStripProps) {
  const each = beat * piece.beats;
  return (
    <svg className="chart strip" width={each * piece.bars + 4} height={chartHeight(gap)}>
      {piece.harmony.map((chords, bar) => {
        const own = sounds.filter((s) => s.bar === bar);
        return <g key={bar} transform={`translate(${bar * each} 0)`} className={`bar${here === bar ? ' here' : ''}`}><Box chords={chords.join(' ')} sounds={own} from={bar * piece.beats} beats={piece.beats} beat={beat} gap={gap} on={own.filter((s) => lit?.has(s.id)).map((s) => s.id).join(' ')} /></g>;
      })}
    </svg>
  );
}

interface BoxProps { chords: string; sounds: Named[]; from: number; beats: number; beat: number; gap: number; /** The sounds that are lit, as text, so that a box where nothing has changed is not drawn again. */ on: string }

const same = (a: BoxProps, b: BoxProps) => a.on === b.on && a.chords === b.chords && a.from === b.from && a.beats === b.beats && a.beat === b.beat && a.gap === b.gap && a.sounds.length === b.sounds.length && a.sounds.every((s, i) => s.id === b.sounds[i].id);

const Box = memo(function Box({ chords, sounds, from, beats, beat, gap, on }: BoxProps) {
  const each = beat * beats;
  const names = chords.split(' ');
  const thick = gap * 0.6;
  const x = (at: number) => gap * 0.55 + at * beat;
  const lit = on.split(' ');
  return (
    <>
      <rect className="paper box" x={2} y={gap * 0.12} width={each - 4} height={chartHeight(gap) - gap * 0.4} rx={gap * 0.42} />
      {names.map((name, k) => <text key={k} className="chordbig left" x={gap * 0.4 + (each * k) / names.length} y={gap * 2.62} fontSize={gap * 1.85}>{name}</text>)}
      {sounds.map((s) => {
        const left = x(s.at - from) - thick / 2;
        const y = gap * (s.hand === 'l' ? 4.36 : 3.58);
        return (
          <g key={s.id} className={`press ${s.hand}${lit.includes(s.id) ? ' on' : ''}`}>
            <rect x={left} y={y - thick / 2} width={Math.max(thick, s.beats * beat - gap * 0.14)} height={thick} rx={thick / 2} />
            <text x={left + thick * 0.34} y={y + gap * 0.145} fontSize={gap * 0.4}>{s.names?.join(' ')}</text>
          </g>
        );
      })}
      {Array.from({ length: beats }, (_, i) => <text key={i} className={`beat${i === 0 || (beats === 6 && i === 3) ? ' strong' : ''}`} x={x(i)} y={gap * 5.31} fontSize={gap * 0.575}>{i + 1}</text>)}
      {/* In 6/8 the beats go in two groups of three. */}
      {beats === 6 && [0, 3].map((i) => <path key={i} className="group" d={`M${x(i) - gap * 0.2} ${gap * 5.5}H${x(i + 2) + gap * 0.2}`} strokeWidth={gap * 0.045} />)}
    </>
  );
}, same);
