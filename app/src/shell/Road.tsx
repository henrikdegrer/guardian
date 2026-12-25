// The road: every step in its stage, like the stops of a line. A tap on a stop says below what it is about.
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { entryPiece } from '../lessons/made';
import { STAGES, currentStep, road } from '../lessons/plan';
import type { Step, StepSong } from '../lessons/types';
import { dayOf, isLeftOut, leftOutAt, type Progress } from '../lib/progress';
import { rungsTo } from '../lib/strum';
import { movesIn, wantMoves } from '../lessons/views/Moving';
import { CheckIcon, PassedIcon } from '../music/icons';
import type { AnyPiece } from '../music/piece';
import type { Start } from '../music/useMusic';
import type { Song } from '../types';
import { BeginButton, waiting, type Lessons } from './Begin';
import { startOf } from '../stand/SongStand';
import { Top, type TopProps } from './Top';
import { skipsFrom } from './move';
import { readChips, type Kind } from './pages';
import { chordsOf, goalOf, pickedStep, stepBefore } from './road';

/** The songs of a step, each once as chords and once as a tune. */
const songsOf = (step: Step, songs: Song[]): { entry: StepSong; song: Song }[] =>
  step.songs.flatMap((entry, i) => {
    const song = songs.find((s) => s.id === entry.id);
    return song && step.songs.findIndex((other) => other.id === entry.id && other.view === entry.view) === i ? [{ entry, song }] : [];
  });

/** At the piano a step brings the same song in several ways: a few bars, one hand, all of it. Here it stands once, as whole as the step plays it: if it can be, with both hands heard. */
const pianoSongsOf = (step: Step, songs: Song[]): { entry: StepSong; song: Song }[] =>
  [...new Set(step.songs.map((entry) => entry.id))].flatMap((id) => {
    const song = songs.find((s) => s.id === id);
    const ways = step.songs.filter((entry) => entry.id === id);
    const whole = ways.filter((way) => !way.bars && !way.part);
    const entry = whole.filter((way) => !way.hand).at(-1) ?? whole.at(-1) ?? ways.at(-1);
    return song && entry ? [{ entry, song }] : [];
  });

/** A song the way the step plays it, at the speed the step begins with. */
function asInStep({ entry, song }: { entry: StepSong; song: Song }): [AnyPiece, Start] {
  const piece = entryPiece(song, entry);
  const tempo = entry.tempos[0];
  if (piece.instrument === 'piano') return [piece, { ...startOf(piece), level: entry.level, tempo, mute: entry.hand && { [entry.hand]: true } }];
  return [piece, entry.view === 'tune'
    ? { view: 'notes', level: entry.level ?? 2, tempo }
    : { view: 'chords', level: rungsTo(song.beats, entry.strum).length, tempo, loop: piece.bars <= 8 ? { a: 0, b: piece.bars - 1 } : null }];
}

/** With more steps than this in one row, the shorter rows get wider places of their own, so that their names need only two lines. */
const ROOMY = 7;
// For this long after the buttons of the card have changed, a tap on them is taken as the second half of a double tap.
const QUIET = 650;

export interface RoadProps {
  top: TopProps;
  lessons: Lessons;
  progress: Progress;
  now: number;
  /** The step that was looked at when a song was opened from here. */
  looked: string;
  onLook: (step: string) => void;
  onStart: (goOn: boolean) => void;
  onPick: (step: Step) => void;
  onUnpick: () => void;
  onSong: (piece: AnyPiece, start: Start) => void;
  /** Opens the cards or the common mistakes of a step to read. */
  onRead: (step: Step, from: Kind) => void;
  /** Opens the page before a skip, with this step to land on. */
  onSkip: (step: Step) => void;
  /** Opens the tiles of "Place me again". */
  onPlace: () => void;
  /** Opens the player's own numbers over the weeks. */
  onSoFar: () => void;
}

/** What a stop says when it is read out, and what stands above its name in the box below. */
const SAID = { now: ', you are here', done: ', done', out: ', left out', later: '' };

export function Road({ top, lessons, progress, now, looked, onLook, onStart, onPick, onUnpick, onSong, onRead, onSkip, onPlace, onSoFar }: RoadProps) {
  const { instrument, steps, songs } = lessons;
  const onRoad = road(steps, now, progress);
  const here = currentStep(steps, progress, now);
  const [chosen, setChosen] = useState(looked || (here?.id ?? onRoad[onRoad.length - 1].id));
  const step = onRoad.find((s) => s.id === chosen) ?? onRoad[0];
  // A step that was left out is behind the player, but nobody saw it: it has a state of its own, and no tick.
  const stateOf = (s: Step) => (s === here ? 'now' : isLeftOut(progress, s.id) ? 'out' : progress.done[s.id] ? 'done' : 'later');
  const state = stateOf(step);
  const numberOf = (s: Step) => onRoad.indexOf(s) + 1;
  const chords = chordsOf(steps, step);
  const session = waiting(lessons, progress, now);
  // Where "Back to step N" leads is worked out, so that it names the step Today shows afterwards.
  const before = stepBefore(lessons, progress, pickedStep(progress, instrument), now);
  // A later step can be tried, which lets the steps before it wait, or skipped to, which leaves them out.
  // A skip that would leave nothing out is no skip: it only gives back a step the player is working on again, as "Try this step" does.
  const skip = useMemo(() => skipsFrom(lessons, progress, now), [lessons, progress, now]).find(({ to, out }) => to === step && out.length > 0);
  const stages = STAGES.map((stage) => ({ ...stage, steps: onRoad.filter((s) => s.stage === stage.id) }));
  const most = Math.max(...stages.map((stage) => stage.steps.length));
  // Only the road of the piano is that long. The one of the guitar keeps its columns.
  const long = instrument === 'piano' && most > ROOMY;
  // The brass button comes where the finger has just been, so a second quick tap must not press it.
  // While it does not, it does not look pressed either: "data-wait" switches the answer to the finger off (theme.css).
  const changed = useRef(-1000);
  const [wait, setWait] = useState(0);
  useEffect(() => {
    if (!wait) return;
    const timer = window.setTimeout(() => setWait(0), QUIET);
    return () => window.clearTimeout(timer);
  }, [wait]);
  const change = (how: () => void) => () => { if (performance.now() - changed.current < QUIET) return; changed.current = performance.now(); setWait(changed.current); how(); };
  const calm = (how: () => void) => () => { if (performance.now() - changed.current > QUIET) how(); };
  // The two pages a tap can open from here: what moves on them moves from its first moment.
  useEffect(() => wantMoves(movesIn([step.points[0]?.show, step.mistakes[0]?.show])), [step]);
  return (
    <main className={`bp-place bp-road${long ? ' long' : ''}`}>
      <Top {...top} />
      <div className="bp-stages" style={{ '--most': most } as CSSProperties}>
        {stages.map((stage, row) => (
          <section key={stage.id} aria-label={stage.name} style={long ? { '--most': Math.max(ROOMY, stage.steps.length) } as CSSProperties : undefined}>
            <h2>{stage.name}</h2>
            {row === 0 && <div className="ways"><button type="button" className="bp-pill" data-do="place" onClick={calm(onPlace)}>Place me again</button><button type="button" className="bp-pill" data-do="sofar" onClick={calm(onSoFar)}>So far</button></div>}
            <ol>
              {stage.steps.map((s) => (
                <li key={s.id} className={stateOf(s)}>
                  <button type="button" data-step={s.id} aria-pressed={s === step} aria-label={`Step ${numberOf(s)}, ${s.title}${SAID[stateOf(s)]}`} onClick={() => { setChosen(s.id); onLook(s.id); }}>
                    <i>{stateOf(s) === 'done' ? <CheckIcon size={24} strokeWidth={2.8} /> : stateOf(s) === 'out' ? <PassedIcon size={24} strokeWidth={2.4} /> : numberOf(s)}</i>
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
          <p className="bp-small"><span>Step {numberOf(step)}{state === 'out' ? `, left out on ${dayOf(leftOutAt(progress, step.id) ?? now)}` : SAID[state]}</span>{chords.length > 0 && <span>New {chords.length === 1 ? 'chord' : 'chords'}: <b>{chords.join(', ')}</b></span>}</p>
          <h1>{step.title}</h1>
          <p className="bp-say">{goalOf(step, state === 'done')}</p>
        </div>
        <div className="do" data-wait={wait ? '' : undefined}>
          {state === 'now' && <BeginButton session={session} onClick={calm(() => onStart(session.kept))} />}
          {state === 'now' && session.kept && <button type="button" className="bp-quiet outline" data-do="anew" onClick={calm(() => onStart(false))}>From the beginning</button>}
          {state === 'now' && before && <button type="button" className="bp-quiet outline" data-do="unpick" onClick={change(() => { setChosen(before.step.id); onLook(before.step.id); onUnpick(); })}>Back to step {before.number}</button>}
          {state === 'later' && <button type="button" className={`bp-quiet outline two ${skip ? 'pair' : 'tall'}`} data-do="pick" onClick={change(() => onPick(step))}>Try this step<small>the steps before it wait</small></button>}
          {state === 'later' && skip && <button type="button" className="bp-quiet outline two pair" data-do="skip" onClick={calm(() => onSkip(step))}>Skip to this step<small>leaves out {skip.out.length === 1 ? '1 step' : `${skip.out.length} steps`}</small></button>}
          {state === 'out' && <button type="button" className="bp-quiet outline tall" data-do="pick" onClick={change(() => onPick(step))}>Take this step after all</button>}
          {state === 'done' && <button type="button" className="bp-quiet outline tall" data-do="pick" onClick={change(() => onPick(step))}>Work on it again</button>}
        </div>
        <dl>
          <dt>Songs</dt>
          <dd className="songs">{(instrument === 'piano' ? pianoSongsOf : songsOf)(step, songs).map((it) => <button type="button" key={`${it.entry.id} ${it.entry.view}`} data-song={it.entry.id} onClick={() => onSong(...asInStep(it))}>{it.song.title}{instrument === 'guitar' && it.entry.view === 'tune' && <small>tune</small>}</button>)}</dd>
          <dt>Read</dt>
          <dd className="read">{readChips(step).map(({ kind, text }) => <button type="button" key={kind} data-read={kind} onClick={calm(() => onRead(step, kind))}>{text}</button>)}</dd>
        </dl>
      </section>
    </main>
  );
}
