// The road: every step in its stage, like the stops of a line. A tap on a stop says below what it is about.
import { useState, type CSSProperties } from 'react';
import { CheckIcon, PlayIcon } from '../kit/icons';
import { pieceById, type AnyPiece } from '../kit/piece';
import { roadOf, type Plan } from '../kit/plan';
import type { Start } from '../kit/useMusic';
import { Top, type TopProps } from './Top';
import { aboutSteps } from './steps';

export function Road({ top, plan, onSong, onStart }: { top: TopProps; plan: Plan; onSong: (piece: AnyPiece, start: Start) => void; onStart: () => void }) {
  const [chosen, setChosen] = useState(plan.step);
  const road = roadOf(plan);
  const step = road.flatMap((s) => s.steps).find((s) => s.n === chosen)!;
  const about = aboutSteps[plan.instrument][chosen - 1];
  const song = about.song && pieceById(plan.instrument, about.song.id);
  const most = Math.max(...road.map((s) => s.steps.length));
  return (
    <main className="bp-place bp-road">
      <Top {...top} />
      <div className="bp-stages" style={{ '--most': most } as CSSProperties}>
        {road.map((stage) => (
          <section key={stage.name} aria-label={stage.name}>
            <h2>{stage.name}</h2>
            <ol>
              {stage.steps.map((s) => (
                <li key={s.n} className={s.state}>
                  <button type="button" aria-pressed={s.n === chosen} aria-label={`Step ${s.n}, ${s.title}${s.state === 'done' ? ', done' : s.state === 'now' ? ', you are here' : ''}`} onClick={() => setChosen(s.n)}>
                    <i>{s.state === 'done' ? <CheckIcon size={24} strokeWidth={2.8} /> : s.n}</i>
                    <span>{s.title}</span>
                  </button>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
      <section className="bp-about" aria-live="polite">
        <div>
          <p className="bp-small">{step.state === 'done' ? `Step ${step.n}, done` : step.state === 'now' ? `Step ${step.n}, you are here` : `Step ${step.n}`}</p>
          <h1>{step.title}</h1>
          <p className="bp-say">{about.text}</p>
        </div>
        {step.state === 'now'
          ? <button type="button" className="bp-main" onClick={onStart}><PlayIcon size={42} />Start</button>
          : song && <button type="button" className="bp-quiet outline song" onClick={() => onSong(song, { view: about.song!.view, level: about.song!.level })}><PlayIcon size={26} />{song.title}</button>}
      </section>
    </main>
  );
}
