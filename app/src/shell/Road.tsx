// The road: every step in its stage, like the stops of a line. A tap on a stop says below what it is about.
import { useState, type CSSProperties } from 'react';
import { keptDay } from '../lessons/day';
import { currentStep, road } from '../lessons/plan';
import type { Stage, Step } from '../lessons/types';
import { nameOf } from '../lessons/views/Session';
import type { Progress } from '../lib/progress';
import { CheckIcon, PlayIcon } from '../music/icons';
import type { AnyPiece } from '../music/piece';
import type { Start } from '../music/useMusic';
import type { Song } from '../types';
import { Top, type TopProps } from './Top';
import { pieceOf } from './songs';

const STAGES: { id: Stage; name: string }[] = [{ id: 'Foundations', name: 'First sounds' }, { id: 'Beginner', name: 'First songs' }, { id: 'Improver', name: 'More songs' }];

export interface RoadProps {
  top: TopProps;
  steps: Step[];
  songs: Song[];
  progress: Progress;
  now: number;
  onStart: (goOn: boolean) => void;
  /** The player wants to work on this step first. */
  onChoose: (step: Step) => void;
  onSong: (piece: AnyPiece, start: Start) => void;
}

export function Road({ top, steps, songs, progress, now, onStart, onChoose, onSong }: RoadProps) {
  const here = currentStep(steps, progress, now);
  const [chosen, setChosen] = useState(here?.id ?? steps[steps.length - 1].id);
  const step = steps.find((s) => s.id === chosen)!;
  const kept = keptDay(steps, now);
  const onRoad = road(steps, now);
  const stateOf = (s: Step) => (progress.done[s.id] ? 'done' : s === here ? 'now' : 'later');
  const state = stateOf(step);
  const n = steps.indexOf(step) + 1;
  const entry = step.songs.find((s) => songs.some((song) => song.id === s.id));
  const song = entry && songs.find((s) => s.id === entry.id);
  const stages = STAGES.map((stage) => ({ ...stage, steps: onRoad.filter((s) => s.stage === stage.id) }));
  const most = Math.max(...stages.map((stage) => stage.steps.length));
  return (
    <main className="bp-place bp-road">
      <Top {...top} />
      <div className="bp-stages" style={{ '--most': most } as CSSProperties}>
        {stages.map((stage) => (
          <section key={stage.id} aria-label={stage.name}>
            <h2>{stage.name}</h2>
            <ol>
              {stage.steps.map((s) => (
                <li key={s.id} className={stateOf(s)}>
                  <button type="button" data-step={s.id} aria-pressed={s.id === chosen} aria-label={`Step ${steps.indexOf(s) + 1}, ${s.title}${stateOf(s) === 'done' ? ', done' : stateOf(s) === 'now' ? ', you are here' : ''}`} onClick={() => setChosen(s.id)}>
                    <i>{stateOf(s) === 'done' ? <CheckIcon size={24} strokeWidth={2.8} /> : steps.indexOf(s) + 1}</i>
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
          <p className="bp-small">{state === 'done' ? `Step ${n}, done` : state === 'now' ? `Step ${n}, you are here` : `Step ${n}`}</p>
          <h1>{step.title}</h1>
          <p className="bp-say">{step.goal}</p>
        </div>
        {state === 'now'
          ? <button type="button" className="bp-main" data-do="start" onClick={() => onStart(!!kept)}><PlayIcon size={42} />{kept ? `Go on: ${nameOf(kept.blocks[kept.index], steps, songs)}` : 'Start'}</button>
          : state === 'done' && song
            ? <button type="button" className="bp-quiet outline song" onClick={() => onSong(pieceOf(song), { view: entry.view === 'tune' ? 'notes' : 'chords', level: entry.level })}><PlayIcon size={26} />{song.title}</button>
            : <button type="button" className="bp-quiet outline song" onClick={() => onChoose(step)}>Begin with this step</button>}
      </section>
    </main>
  );
}
