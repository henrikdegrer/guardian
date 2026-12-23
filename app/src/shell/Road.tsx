// The road: every step in its stage, like the stops of a line. A tap on a stop says below what it is about.
import { useRef, useState, type CSSProperties } from 'react';
import { entryPiece } from '../lessons/made';
import { currentStep } from '../lessons/plan';
import type { Stage, Step, StepSong } from '../lessons/types';
import type { Progress } from '../lib/progress';
import { rungsTo } from '../lib/strum';
import { CheckIcon } from '../music/icons';
import type { AnyPiece } from '../music/piece';
import type { Start } from '../music/useMusic';
import type { Song } from '../types';
import { BeginButton, waiting } from './Begin';
import { Top, type TopProps } from './Top';
import { goalOf, pickedStep, stepsNow } from './road';

const STAGES: { id: Stage; name: string }[] = [{ id: 'Foundations', name: 'First sounds' }, { id: 'Beginner', name: 'First songs' }, { id: 'Improver', name: 'More songs' }];

/** The songs of a step, each once as chords and once as a tune. */
const songsOf = (step: Step, songs: Song[]): { entry: StepSong; song: Song }[] =>
  step.songs.flatMap((entry, i) => {
    const song = songs.find((s) => s.id === entry.id);
    return song && step.songs.findIndex((other) => other.id === entry.id && other.view === entry.view) === i ? [{ entry, song }] : [];
  });

/** A song the way the step plays it, at the speed the step begins with. */
function asInStep({ entry, song }: { entry: StepSong; song: Song }): [AnyPiece, Start] {
  const piece = entryPiece(song, entry);
  const tempo = entry.tempos[0];
  return [piece, entry.view === 'tune'
    ? { view: 'notes', level: entry.level ?? 2, tempo }
    : { view: 'chords', level: rungsTo(song.beats, entry.strum).length, tempo, loop: piece.bars <= 8 ? { a: 0, b: piece.bars - 1 } : null }];
}

export interface RoadProps {
  top: TopProps;
  steps: Step[];
  songs: Song[];
  progress: Progress;
  now: number;
  /** The step that was looked at when a song was opened from here. */
  looked: string;
  onLook: (step: string) => void;
  onStart: (goOn: boolean) => void;
  onPick: (step: Step) => void;
  onUnpick: () => void;
  onSong: (piece: AnyPiece, start: Start) => void;
}

export function Road({ top, steps, songs, progress, now, looked, onLook, onStart, onPick, onUnpick, onSong }: RoadProps) {
  const onRoad = stepsNow(steps, progress, now);
  const here = currentStep(steps, progress, now);
  const [chosen, setChosen] = useState(looked || (here?.id ?? onRoad[onRoad.length - 1].id));
  const step = onRoad.find((s) => s.id === chosen) ?? onRoad[0];
  const stateOf = (s: Step) => (s === here ? 'now' : progress.done[s.id] ? 'done' : 'later');
  const state = stateOf(step);
  const numberOf = (s: Step) => onRoad.indexOf(s) + 1;
  // A second shape of a chord, like "G small", is no new name.
  const chords = [...new Set(step.chords.map((name) => name.split(' ')[0]))];
  const session = waiting(steps, songs, progress, now);
  const before = steps.find((s) => s.id === pickedStep(progress)?.from);
  const stages = STAGES.map((stage) => ({ ...stage, steps: onRoad.filter((s) => s.stage === stage.id) }));
  const most = Math.max(...stages.map((stage) => stage.steps.length));
  // The amber button comes where the finger has just been, so a second quick tap must not press it.
  const changed = useRef(-1000);
  const change = (how: () => void) => () => { if (performance.now() - changed.current < 650) return; changed.current = performance.now(); how(); };
  const calm = (how: () => void) => () => { if (performance.now() - changed.current > 650) how(); };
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
                  <button type="button" data-step={s.id} aria-pressed={s === step} aria-label={`Step ${numberOf(s)}, ${s.title}${stateOf(s) === 'done' ? ', done' : stateOf(s) === 'now' ? ', you are here' : ''}`} onClick={() => { setChosen(s.id); onLook(s.id); }}>
                    <i>{stateOf(s) === 'done' ? <CheckIcon size={24} strokeWidth={2.8} /> : numberOf(s)}</i>
                    <span>{s.title}</span>
                  </button>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
      <section className="bp-about" aria-live="polite">
        <div className="what">
          <p className="bp-small"><span>Step {numberOf(step)}{state === 'done' ? ', done' : state === 'now' ? ', you are here' : ''}</span>{chords.length > 0 && <span>New {chords.length === 1 ? 'chord' : 'chords'}: <b>{chords.join(', ')}</b></span>}</p>
          <h1>{step.title}</h1>
          <p className="bp-say">{goalOf(step, state === 'done')}</p>
        </div>
        <div className="do">
          {state === 'now' && <BeginButton session={session} onClick={calm(() => onStart(session.kept))} />}
          {state === 'now' && session.kept && <button type="button" className="bp-quiet outline" data-do="anew" onClick={calm(() => onStart(false))}>From the beginning</button>}
          {state === 'now' && before && <button type="button" className="bp-quiet outline" data-do="unpick" onClick={change(() => { setChosen(before.id); onLook(before.id); onUnpick(); })}>Back to step {numberOf(before)}</button>}
          {state === 'later' && <button type="button" className="bp-quiet outline tall" data-do="pick" onClick={change(() => onPick(step))}>Go to this step now</button>}
          {state === 'done' && <button type="button" className="bp-quiet outline tall" data-do="pick" onClick={change(() => onPick(step))}>Work on it again</button>}
        </div>
        <dl>
          <dt>Songs</dt>
          <dd className="songs">{songsOf(step, songs).map((it) => <button type="button" key={`${it.entry.id} ${it.entry.view}`} data-song={it.entry.id} onClick={() => onSong(...asInStep(it))}>{it.song.title}{it.entry.view === 'tune' && <small>tune</small>}</button>)}</dd>
          <dt>Ideas from</dt>
          <dd>{step.from.map(([name, page]) => <a key={page} href={page} target="_blank" rel="noreferrer">{name}</a>)}</dd>
        </dl>
      </section>
    </main>
  );
}
