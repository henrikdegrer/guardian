// The start screen: today as a line. What is due stands in front as a large panel, what comes stands behind it and runs
// off the right edge. The line of the other instrument lies closed below; a tap brings it up.
import { useEffect, useRef } from 'react';
import { Art } from '../kit/Bits';
import { CheckIcon, NextIcon, PlayIcon, SettingsIcon } from '../kit/icons';
import { stepCount, type Part, type Plan } from '../kit/plan';
import { InstrumentSign, Week, closer, ofWeek } from './shared';
import { UpSign } from './signs';

/** What is played in a part, in a word or two. */
function content(part: Part): string {
  if (!part.play) return '';
  const { piece, view, loop } = part.play;
  if (!loop) return piece.title;
  return view === 'chords' ? [...new Set(piece.harmony.slice(loop.a, loop.b + 1).flat())].join('  ') : `Bars ${loop.a + 1} to ${loop.b + 1}`;
}
/** Longer parts take more of the line. */
const widthOf = (part: Part) => Math.max(224, 60 + part.minutes * 58);

export interface Line { plan: Plan; /** The part that is due. */ front: number; /** The parts that were played today. */ played: ReadonlySet<number>; sessions: number; done: boolean }

interface TodayProps {
  top: Line;
  below: Line;
  onFront: (index: number) => void;
  onStart: (index: number) => void;
  onSwap: () => void;
  onSettings: () => void;
}

export function Today({ top, below, onFront, onStart, onSwap, onSettings }: TodayProps) {
  const { plan, front, played, done } = top;
  const line = useRef<HTMLDivElement | null>(null);
  const first = useRef(true);
  const short = plan.parts.findIndex((p) => p.kind === 'song');
  const left = plan.parts.slice(front).reduce((sum, p) => sum + p.minutes, 0);

  // The part that is due comes to the front, wherever the line was pushed to.
  const toFront = (smooth: boolean) => line.current?.scrollTo({ left: plan.parts.slice(0, front).reduce((sum, p) => sum + widthOf(p), 0), behavior: smooth ? 'smooth' : 'instant' });
  useEffect(() => { toFront(!first.current); first.current = false; }, [front]);

  return (
    <section className="screen today">
      <header className="lane-head">
        <button type="button" className="who" data-do={plan.instrument} aria-label={`${plan.name}, today's line`} onClick={() => toFront(true)}><InstrumentSign instrument={plan.instrument} />{plan.name}</button>
        <p className="step">Step {plan.step} of {stepCount(plan)}: <b>{plan.title}</b></p>
        <p className="weekly"><Week done={top.sessions} goal={plan.week.goal} />{ofWeek(top.sessions, plan.week.goal)}</p>
        <button type="button" className="gear" aria-label="Settings" onClick={onSettings}><SettingsIcon size={30} /></button>
      </header>

      <div className="day" ref={line}>
        {plan.parts.map((part, i) => (
          <div className={`part${i === front ? ' front' : played.has(i) ? ' past' : ''}`} key={part.kind} style={i === front ? undefined : { width: widthOf(part) }}>
            {i === front ? (
              <div className="due-now">
                <small>{done && !played.size ? 'Done for today. Next time' : 'Now'}</small>
                <h1>{part.name}</h1>
                <p>{part.say}</p>
                <div className="doing">
                  <button type="button" className="go" data-do="start" onClick={() => onStart(i)}><PlayIcon size={38} />{played.size ? 'Go on' : 'Start'}<small>{left} minutes</small></button>
                  {front < short && <button type="button" className="less" onClick={() => onStart(short)}>Only 5 minutes: the song<NextIcon size={24} /></button>}
                </div>
              </div>
            ) : (
              <button type="button" className="coming" onClick={() => onFront(i)}>
                <small>{played.has(i) && <CheckIcon size={26} />}</small>
                <h2>{part.name}</h2>
                <p>{part.say}</p>
                {part.kind === 'new' ? <Art svg={closer(plan.pictures[0].svg)} label="" guitar={plan.instrument === 'guitar'} /> : <b>{content(part)}</b>}
              </button>
            )}
          </div>
        ))}
        <i className="end" aria-hidden="true" />
      </div>

      <button type="button" className="lane-head closed" data-do={below.plan.instrument} onClick={onSwap}>
        <span className="who"><InstrumentSign instrument={below.plan.instrument} />{below.plan.name}</span>
        <span className="step">Step {below.plan.step} of {stepCount(below.plan)}<b>{below.plan.title}</b></span>
        <span className="weekly"><Week done={below.sessions} goal={below.plan.week.goal} />{ofWeek(below.sessions, below.plan.week.goal)}</span>
        <span className="up"><UpSign size={28} />Switch to {below.plan.name.toLowerCase()}</span>
      </button>
    </section>
  );
}
