// The road: one line for each instrument, guitar above and piano below. The place where one is stands under the same
// mark as the music. A tap on a step brings it to the mark, and there it says what it is about.
import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckIcon } from '../kit/icons';
import { roadOf, stepCount, type Plan } from '../kit/plan';
import type { Instrument } from '../kit/piece';
import { InstrumentSign } from './shared';

/** One line on each step. The one for the present step comes from the plan. */
const LINES: Record<string, string> = {
  'The guitar sits still': 'Three places hold the guitar. The left hand carries nothing.',
  'Two easy chords': 'Em and D6/9, two fingers each, and a first song with them.',
  'A strum on every beat': 'Down on every beat, slow and even.',
  'G, C and D in time': 'The three chords of most songs, one after the other without a gap.',
  'A melody from tab': 'Six lines, one number, one finger: the first tune from tab.',
  'Light touch, clean strings': 'Right behind the wire and with little force, so that every string rings.',
  'A, D and E': 'Three new chords, and one finger that slides from one to the next.',
  'Chord changes on the beat': 'All fingers land together, and they land on the one.',
  'Three beats in a bar': 'One strong beat and two light ones.',
  'Chords with a bass note': 'First the bass string, then the rest of the chord.',
  'The first barre chord': 'One finger lies across the strings. It starts with a small F.',
  'Picking patterns': 'One string after the other instead of strumming.',
  'Melody and chords together': 'The tune on top and the chord beneath it, on one guitar.',
  'A free arm': 'The arm hangs, the wrist floats, the shoulder does nothing.',
  'One finger, one note': 'One finger falls, and you listen until the tone is gone.',
  'Echo a rhythm': 'Clap it first, then play it on one key.',
  'Five fingers, five keys': 'Every finger has its own key, from C to G.',
  'Jingle Bells, the tune': 'The first whole tune. The hand stays in one place.',
  'Ode to Joy, the tune': 'Step by step up and down, without moving the hand.',
  'Connected notes': 'One key goes down while the other comes up.',
  'A soft left hand': 'One low note under the tune, softer than the tune.',
  'Twinkle, both hands': 'A tune you know, now with a note in the left hand.',
  'Moving the hand': 'The hand travels to a new place between two notes.',
  'The thumb passes under': 'Past the fifth note without a gap.',
  'Silent Night': 'Three beats in a bar, and the right hand moves.',
  'Whole chords, softly': 'Three notes at once, still softer than the tune.',
  'The pedal': 'Down just after the chord, up with the next one.',
  'Ten songs by heart': 'Ten songs without looking at the notes.',
};

export function Road({ plans, first }: { plans: Record<Instrument, Plan>; first: Instrument }) {
  return (
    <section className="screen road">
      <i className="mark-line" />
      <RoadLine plan={plans.guitar} on={first === 'guitar'} />
      <RoadLine plan={plans.piano} on={first === 'piano'} />
    </section>
  );
}

function RoadLine({ plan, on }: { plan: Plan; on: boolean }) {
  const line = useRef<HTMLDivElement | null>(null);
  const stages = useMemo(() => roadOf(plan), [plan]);
  const steps = useMemo(() => stages.flatMap((s) => s.steps.map((step) => ({ ...step, stage: s.name }))), [stages]);
  const [at, setAt] = useState(plan.step - 1);
  const step = steps[at];

  // Every step is equally wide, so the one at the mark follows from how far the line has been pushed.
  const wide = () => line.current?.querySelector('li')?.offsetWidth ?? 1;
  const bring = (index: number, smooth: boolean) => line.current?.scrollTo({ left: index * wide(), behavior: smooth ? 'smooth' : 'instant' });
  useEffect(() => { bring(plan.step - 1, false); }, [plan]);

  return (
    <div className={`road-line${on ? ' on' : ''}`}>
      <div className="road-head">
        <span className="who"><InstrumentSign instrument={plan.instrument} />{plan.name}</span>
        <div className="about" aria-live="polite">
          <small>Step {step.n} of {stepCount(plan)}{step.state === 'now' ? ', you are here' : step.state === 'done' ? ', done' : ''}</small>
          <h1>{step.title}</h1>
          <p>{step.state === 'now' ? plan.goal : LINES[step.title]}</p>
        </div>
      </div>
      <div className="steps" ref={line} onScroll={(e) => { const i = Math.max(0, Math.min(steps.length - 1, Math.round(e.currentTarget.scrollLeft / wide()))); if (i !== at) setAt(i); }}>
        {stages.map((stage) => (
          <section key={stage.name} aria-label={stage.name}>
            <h2>{stage.name}</h2>
            <ol>
              {stage.steps.map((s) => (
                <li key={s.n} className={`${s.state}${s.n === step.n ? ' at' : ''}`}>
                  <button type="button" aria-current={s.state === 'now' ? 'step' : undefined} aria-label={`Step ${s.n}: ${s.title}${s.state === 'done' ? ', done' : ''}`} onClick={() => bring(s.n - 1, true)}>
                    <i>{s.state === 'done' && <CheckIcon size={22} />}</i>
                    <span>{s.title}</span>
                  </button>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
    </div>
  );
}
