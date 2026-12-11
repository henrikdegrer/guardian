// A chord box: six strings, four frets, a coloured dot with the finger number on each fretted string.
import type { Shape } from '../types';

const FINGER: Record<number, string> = { 1: '#5CB8FF', 2: '#4ADE80', 3: '#F5A524', 4: '#C4A1FF' };
const GAP = 20; // between strings
const FRET = 28; // height of a fret

export function ChordDiagram({ name, shape }: { name: string; shape: Shape | undefined }) {
  if (!shape) {
    return (
      <div className="chord">
        <span className="chord-name">{name}</span>
        <span className="muted small">no diagram yet</span>
      </div>
    );
  }
  const strings = [6, 5, 4, 3, 2, 1];
  return (
    <div className="chord">
      <span className="chord-name">{name}</span>
      <div className="chord-box" role="img" aria-label={`${name} chord shape`} style={{ width: GAP * 5 + 2, height: FRET * 4 }}>
        {strings.map((s, i) => {
          const value = shape[String(s)];
          const x = i * GAP + 1;
          if (value === 'x' || value === undefined) return <span className="chord-mark muted" key={s} style={{ left: x - 7 }}>×</span>;
          if (value[0] === 0) return <span className="chord-mark" key={s} style={{ left: x - 7 }}>○</span>;
          return (
            <span className="chord-dot" key={s} style={{ left: x - 10, top: (value[0] - 0.5) * FRET - 10, background: FINGER[value[1]] ?? '#F3F1EC' }}>
              {value[1]}
            </span>
          );
        })}
      </div>
    </div>
  );
}
