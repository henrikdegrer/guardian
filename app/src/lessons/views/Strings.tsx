// The six open strings, to tap and to tune by.
import { useEffect, useRef, useState } from 'react';
import { useAway } from '../../lib/awake';
import { OPEN } from '../../lib/engine';
import { Band } from '../../music/band';
import { useSize } from '../../music/Sheet';
import { stringNames } from '../strings';

/** The six strings to tune by. A string that was tapped sounds again every two seconds until it is tapped once more. */
export function Strings() {
  const [ref, { height }] = useSize<HTMLDivElement>();
  const band = useRef<Band | null>(null);
  const [on, setOn] = useState<number | null>(null);
  useEffect(() => {
    if (on === null) return;
    const ring = () => void band.current?.tap('guitar', [OPEN[on]]);
    ring();
    const timer = window.setInterval(ring, 2200);
    return () => { window.clearInterval(timer); band.current?.stop(); };
  }, [on]);
  useAway(on !== null, () => setOn(null));
  const tap = (string: number) => { band.current ??= new Band(); setOn(on === string ? null : string); };
  return (
    <div className="bp-tune" ref={ref}>
      <div className="strings" style={{ height: Math.min(470, height) }} role="group" aria-label="The six strings">
        {[6, 5, 4, 3, 2, 1].map((string) => (
          <button type="button" key={string} aria-label={`String ${string}, ${stringNames[string]}`} aria-pressed={on === string} className={on === string ? 'on' : ''} onClick={() => tap(string)}>
            <b>{stringNames[string]}</b><i style={{ width: 1.5 + string * 0.9 }} /><small>{string === 6 ? '6 thick' : string === 1 ? '1 thin' : string}</small>
          </button>
        ))}
      </div>
    </div>
  );
}
