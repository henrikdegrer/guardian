// "Place me again": ten tiles about what the player can play already, a few quick questions about the new ticks, and then
// the place they lead to. Nothing is stored before "Use this place". The app has no microphone, so every tile names
// something the player can count, see or feel.
import { useRef, useState } from 'react';
import { currentStep, road, stillFinding } from '../lessons/plan';
import { TILES, tickToAsk, ticksKept, type TickAnswer } from '../lessons/tiles';
import type { Step } from '../lessons/types';
import { isLeftOut, type Progress } from '../lib/progress';
import { CheckIcon, PassedIcon } from '../music/icons';
import { DOUBLE_TAP, ignoreNextTap } from '../piano/hooks';
import type { Lessons } from './Begin';
import { Ticks } from './Ticks';
import { Top, type TopProps } from './Top';
import { comesBack, placed, ticksOf, tileState } from './move';

export interface PlaceProps {
  top: TopProps;
  lessons: Lessons;
  progress: Progress;
  now: number;
  /** Before the very first session: the tiles belong to the door "I already play a little". */
  first: boolean;
  onUse: (ticked: boolean[]) => void;
  /** Back from the tiles, to where they were opened. */
  onBack: () => void;
  /** "Leave it as it was". */
  onLeave: () => void;
}

const TRY = { guitar: 'Have your guitar with you and try it if you are not sure.', piano: 'Sit at the piano and try it if you are not sure.' };

/** "1 step is", "3 steps are". */
const stepsAre = (n: number) => (n === 1 ? '1 step is' : `${n} steps are`);

export function PlaceAgain({ top, lessons, progress, now, first, onUse, onBack, onLeave }: PlaceProps) {
  const { instrument, steps } = lessons;
  const tiles = TILES[instrument];
  const [ticked, setTicked] = useState(() => ticksOf(instrument, progress));
  const [page, setPage] = useState<'tiles' | 'questions' | 'place'>('tiles');
  /** These ticks stay: the ones from before, and those that had their questions in this visit. So whoever sets one again has the last word. */
  const [settled, setSettled] = useState(ticked);
  const [given, setGiven] = useState<TickAnswer[]>([]);
  /** The ticks that the questions have taken away, by their place in the list. */
  const [gone, setGone] = useState<number[]>([]);
  const open = ticked.map((on, i) => on && !settled[i]);
  // A second quick tap on a tile was meant as the same tap, so it does not take the tick away again.
  const tapped = useRef({ tile: -1, at: -1000 });
  const tick = (i: number) => {
    if (tapped.current.tile === i && performance.now() - tapped.current.at < DOUBLE_TAP) return;
    tapped.current = { tile: i, at: performance.now() };
    setTicked((before) => before.map((on, n) => (n === i ? !on : on)));
  };
  /** After the questions, or without any: the ticks that stay, and the place they lead to. */
  const settle = (answers: TickAnswer[]) => {
    const kept = ticksKept(tiles, ticked, open, answers);
    setSettled(settled.map((on, i) => on || ticked[i]));
    setGiven([]);
    setGone(ticked.flatMap((on, i) => (on && !kept[i] ? [i] : [])));
    setTicked(kept);
    setPage('place');
  };
  // Another page comes where the finger has just been.
  const show = () => { ignoreNextTap(); if (tickToAsk(tiles, open, given) < 0) settle(given); else setPage('questions'); };
  const change = () => { ignoreNextTap(); setPage('tiles'); };

  if (page === 'questions') return <Ticks lessons={lessons} progress={progress} open={open} given={given} onGiven={setGiven} onDone={settle} onBack={() => setPage('tiles')} />;
  if (page === 'tiles') {
    return (
      <main className="bp-place bp-tiles">
        <Top {...top} />
        <header className="lead ask">
          <h1>What can you play already?</h1>
          <p className="bp-say">Tap what works nearly every time. {TRY[instrument]} Leave the rest: it gets a short check, so you lose nothing.</p>
        </header>
        <ul className="tiles" aria-label="What you can play">
          {tiles.map((tile, i) => {
            const known = tileState(tile, progress) === 'done';
            return (
              <li key={tile.name}>
                {/* Read out, the name, the small words and the sentence need something between them. On the page the gaps do that. */}
                <button type="button" data-tile={i + 1} aria-pressed={ticked[i]} disabled={known} aria-label={`${tile.name}${known ? ', done in the app' : ''}. ${tile.say}`} onClick={() => tick(i)}>
                  <i>{ticked[i] && <CheckIcon size={24} strokeWidth={2.8} />}</i>
                  <b>{tile.name}{known && <small>done in the app</small>}</b>
                  <span>{tile.say}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className="bp-begin">
          <button type="button" className="bp-quiet outline" data-do="back" onClick={onBack}>Back</button>
          <button type="button" className="bp-firm" data-do="show" onClick={show}>Show my place</button>
        </div>
      </main>
    );
  }

  const after = placed(lessons, progress, ticked, now);
  const onRoad = road(steps, now, after);
  const step = currentStep(steps, after, now);
  const numberOf = (s: Step) => onRoad.indexOf(s) + 1;
  // What this placement does: steps that are left out from now on, and steps it opens again.
  const out = steps.filter((s) => isLeftOut(after, s.id) && !isLeftOut(progress, s.id));
  const opened = steps.filter((s) => isLeftOut(progress, s.id) && !after.done[s.id]);
  // All that is left out afterwards and has not had its check yet, also from an earlier time.
  const waiting = onRoad.filter((s) => isLeftOut(after, s.id) && after.done[s.id].seen === undefined);
  const same = step === currentStep(steps, progress, now) && !first;
  const check = step && stillFinding(step, after);
  const title = !step ? 'You are at the end of the road' : same ? `Your place stays the same: step ${numberOf(step)}` : `You begin at step ${numberOf(step)}: ${step.title}`;
  // A step that is opened again is named: only a tick the player took away opens one.
  const numbers = opened.map(numberOf);
  const openAgain = numbers.length === 1 ? `Step ${numbers[0]} is open again.` : `Steps ${numbers.slice(0, -1).join(', ')} and ${numbers.at(-1)} are open again.`;
  const upTo = tiles.filter((_, i) => i < gone[0] && ticked[i]).at(-1);
  // They are named when no answer was wrong, because then only ticks without a question went, and when later ticks from before stay.
  const quoted = gone.map((i) => `“${tiles[i].name}”`);
  const named = quoted.length > 1 ? `${quoted.slice(0, -1).join(', ')} and ${quoted.at(-1)}` : quoted[0];
  const [it, gets] = quoted.length > 1 ? ['they', 'get'] : ['it', 'gets'];
  const say = [
    !gone.length ? ''
      : !gone.some((i) => tiles[i].ask) ? `A tap cannot show ${named}, so ${it} ${gets} a short check.`
      : ticked.some((on, i) => on && i > gone[0]) ? `${named} ${gets} a short check instead.`
      : upTo ? `Your ticks stay up to “${upTo.name}”. What comes after it gets a short check.` : 'What you ticked gets a short check instead.',
    !out.length && !opened.length && !first ? 'Your answers leave no step out and open none.' : '',
    waiting.length ? `${stepsAre(waiting.length)} left out${out.length ? '' : ' already'}. ${comesBack(waiting.length)}` : '',
    opened.length ? openAgain : '',
    step && check ? `Step ${numberOf(step)} begins with a quick check${waiting.length ? ' as well' : ''}.` : '',
  ].filter(Boolean).join(' ');
  return (
    <main className="bp-place bp-tiles found">
      <Top {...top} />
      <header className="lead">
        <h1>{title}</h1>
        <p className="bp-say">{say}</p>
      </header>
      <ol className={`ls-road${onRoad.length > 16 ? ' three' : ''}`} aria-label="The road">
        {onRoad.map((s) => {
          const state = isLeftOut(after, s.id) ? 'out' : after.done[s.id] ? 'done' : s === step ? 'at' : '';
          return (
            <li key={s.id} className={state}>
              <i>{state === 'done' ? <CheckIcon size={24} strokeWidth={3} /> : state === 'out' ? <PassedIcon size={22} strokeWidth={2.6} /> : numberOf(s)}</i>
              <span>{s.title}{state === 'out' && <span className="hidden">, left out</span>}{state === 'at' && <span className="hidden">, you begin here</span>}</span>
            </li>
          );
        })}
      </ol>
      <div className="bp-begin">
        <button type="button" className="bp-quiet" data-do="keep" onClick={onLeave}>Leave it as it was</button>
        <button type="button" className="bp-quiet outline" data-do="change" onClick={change}>Change my answers</button>
        <button type="button" className="bp-firm" data-do="use" onClick={() => onUse(ticked)}>Use this place</button>
      </div>
    </main>
  );
}
