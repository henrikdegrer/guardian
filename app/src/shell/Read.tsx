// The cards and the common mistakes of a step, to read without taking the step: the same pages as in a session, in one row.
// Nothing is stored here. A card that was read still comes in its session, and a session that was begun waits as it is.
import { createContext, useContext, useEffect, useMemo, useRef, useState, type SyntheticEvent } from 'react';
import { road } from '../lessons/plan';
import type { Step } from '../lessons/types';
import { CardPart, WatchPart } from '../lessons/views/Card';
import { movesIn, wantMoves } from '../lessons/views/Moving';
import { StageProvider, type ScreenProps, type Stage } from '../lessons/views/stage';
import { useScreenOn } from '../lib/awake';
import type { Progress } from '../lib/progress';
import { NextIcon } from '../music/icons';
import type { Lessons } from './Begin';
import { Fingers, Sheet } from './Frame';
import { pagesOf, type Kind } from './pages';

export interface ReadProps {
  lessons: Lessons;
  progress: Progress;
  now: number;
  step: Step;
  /** The chip on the Road that was tapped: the page opens with the first card or with the first mistake. */
  from: Kind;
  onBack: () => void;
}

/** For so long after a page has changed a tap still belongs to the page before it. */
const GUARD = 400;

const Small = createContext('');

/** What a card or a mistake stands in. The button that a session has for it is not used: the foot of this page leads on. */
function Screen({ title, say, children }: ScreenProps) {
  return (
    <>
      <header className="bp-head">
        <p className="bp-small">{useContext(Small)}</p>
        <h1 className={title.length > 24 ? 'long' : ''}>{title}</h1>
        {say && <p className="bp-say">{say}</p>}
      </header>
      <section className="bp-part">{children}</section>
    </>
  );
}

const nothing = () => undefined;

export function Read({ lessons, progress, now, step, from, onBack }: ReadProps) {
  const { instrument, steps, songs } = lessons;
  // The number the step had on the Road when the page was opened.
  const [number] = useState(() => road(steps, now, progress).findIndex(({ id }) => id === step.id) + 1);
  const pages = useMemo(() => pagesOf(step), [step]);
  const [at, setAt] = useState(() => Math.max(0, pages.findIndex(({ kind }) => kind === from)));
  const page = pages[at];
  const next = pages[at + 1];

  const until = useRef(0);
  if (!until.current) until.current = performance.now() + GUARD;
  const guard = (e: SyntheticEvent) => { if (performance.now() < until.current) e.stopPropagation(); };
  const turn = (to: number) => () => { if (to === at) return; until.current = performance.now() + GUARD; setAt(to); };

  // Hands on the instrument, eyes on the page: the screen stays on, as in a session.
  useScreenOn(true);
  // A drawing that moves shall move from its first moment, wherever the player leafs to.
  useEffect(() => wantMoves(movesIn([step.points, step.mistakes])), [step]);

  // A part of a session asks the stage for these. Here nothing is kept, no time runs, and no page says that it belongs to
  // a question that is still open: that is a reason to show it in a session, and here the player asked for it.
  const stage: Stage = { instrument, steps, songs, progress: { ...progress, gaps: {} }, change: nothing, now: Date.now, left: 0, next: nothing, played: nothing, Screen, Sheet, Fingers };

  return (
    <main className="bp-look bp-read" onClickCapture={guard} onPointerUpCapture={guard}>
      <nav className="bp-way" aria-label={`What step ${number} says`}>
        <ol>
          {pages.map(({ kind, title, small }, i) => (
            <li key={i} className={`${i === at ? 'now' : ''}${i > 0 && kind !== pages[i - 1].kind ? ' other' : ''}`}>
              <button type="button" data-page={i} aria-current={i === at ? 'page' : undefined} aria-label={`${small[0].toUpperCase()}${small.slice(1)}: ${title}`} onClick={turn(i)}><i /></button>
            </li>
          ))}
        </ol>
      </nav>
      <Small.Provider value={`Step ${number}, ${page.small}`}>
        <StageProvider value={stage}>
          {page.kind === 'card' ? <CardPart key={at} step={step.id} points={[page.nth]} then="" /> : <WatchPart key={at} step={step.id} mistake={page.nth} then="" />}
        </StageProvider>
      </Small.Provider>
      <footer>
        <p className="from">Ideas from<span>{step.from.map(([name, link]) => <a key={link} href={link} target="_blank" rel="noreferrer">{name}</a>)}</span></p>
        <div className="bp-foot">
          {/* The way out stands at the left. On the last page it is the way on, and stands where the finger has been. */}
          {next && <button type="button" className="bp-quiet outline" data-do="leave" onClick={onBack}>Back to the Road</button>}
          <span className="bp-room" />
          {at > 0 && <button type="button" className="bp-quiet outline" data-do="back" onClick={turn(at - 1)}>Back</button>}
          {next
            ? <button type="button" className="bp-firm" data-do="next" onClick={turn(at + 1)}><span className={next.title.length > 20 ? 'long' : ''}>Next: {next.title}</span><NextIcon size={32} /></button>
            : <button type="button" className="bp-firm" data-do="leave" onClick={onBack}>Back to the Road</button>}
        </div>
      </footer>
    </main>
  );
}
