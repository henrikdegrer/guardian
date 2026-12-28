// The quick questions about the ticks of "Place me again": the same pages as in a session, in a frame of their own. The
// answers only decide which ticks stay, and nothing of them is stored.
import { useRef, useState } from 'react';
import { TILES, tickToAsk, type TickAnswer } from '../lessons/tiles';
import { Question } from '../lessons/views/Quiz';
import { StageProvider, type ScreenProps, type Stage } from '../lessons/views/stage';
import type { Progress } from '../lib/progress';
import { CloseIcon, NextIcon } from '../music/icons';
import { ignoreNextTap } from '../piano/hooks';
import type { Lessons } from './Begin';

/** What a question stands in: the head, the part and the foot of a session. Its button is not brass, because nothing starts. */
function Screen({ title, say, children, main, side = [], tools }: ScreenProps) {
  return (
    <>
      <header className="bp-head">
        <p className="bp-small">About your ticks</p>
        <h1 className={title.length > 24 ? 'long' : ''}>{title}</h1>
        {say && <p className="bp-say">{say}</p>}
      </header>
      <section className="bp-part">{children}</section>
      <footer className="bp-foot">
        {tools}
        <span className="bp-room" />
        {side.map(({ text, go }) => <button type="button" className="bp-quiet outline" data-do="side" key={text} onClick={go}>{text}</button>)}
        {main && <button type="button" className="bp-main done" data-do="main" onClick={main.go}><span>{main.text}</span><NextIcon size={38} /></button>}
      </footer>
    </>
  );
}

const nothing = () => undefined;

export interface TicksProps {
  lessons: Lessons;
  progress: Progress;
  /** The ticks that are new: only these are asked about. */
  open: boolean[];
  /** The answers so far. They stay when the player goes back to the tiles in between, so nothing is asked twice. */
  given: TickAnswer[];
  onGiven: (given: TickAnswer[]) => void;
  onDone: (given: TickAnswer[]) => void;
  /** Back to the tiles. */
  onBack: () => void;
}

export function Ticks({ lessons, progress, open, given, onGiven, onDone, onBack }: TicksProps) {
  const { instrument, steps, songs } = lessons;
  const tiles = TILES[instrument];
  const all = useRef(given);
  const next = () => tickToAsk(tiles, open, all.current);
  const [at, setAt] = useState(next);
  /** "Yes, A." after a right answer, for the next page. */
  const [yes, setYes] = useState('');
  const { name, ask } = tiles[at];
  const many = tiles.filter((tile, i) => open[i] && tile.ask).length > 1;

  const answered = (right: boolean): boolean => {
    all.current = [...all.current, [at, right]];
    onGiven(all.current);
    return next() >= 0;
  };
  const onward = (word: string) => {
    ignoreNextTap();
    if (next() < 0) { onDone(all.current); return; }
    setYes(word);
    setAt(next());
  };
  // A question asks the stage for these. Here nothing is kept and no time runs.
  const stage: Stage = { instrument, steps, songs, progress, change: nothing, now: Date.now, left: 0, next: nothing, played: nothing, Screen, Sheet: nothing, Fingers: nothing };
  return (
    <main className="bp-look bp-ticks">
      <div className="bp-way"><button type="button" className="bp-close" data-do="back" aria-label="Back to what you can play" onClick={() => { ignoreNextTap(); onBack(); }}><CloseIcon size={30} /></button></div>
      <StageProvider value={stage}>
        <Question key={at} id={ask!} say={`${yes}You ticked “${name}”.${given.length ? '' : ` ${many ? 'A few quick questions' : 'One quick question'}, then you see your place.`}`} onAnswer={answered} onDone={onward} />
      </StageProvider>
    </main>
  );
}
