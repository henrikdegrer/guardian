// The frame of a session: one page after the other, each with its amber button at the lower right. While music or a clock
// runs there is nothing on the page but the music, a thin line and the pause sign, and a tap anywhere stops it.
import { useRef, type MouseEvent } from 'react';
import type { Day } from '../lessons/day';
import { SMALL, type SessionState } from '../lessons/views/Session';
import type { ScreenProps } from '../lessons/views/stage';
import { CheckIcon, CloseIcon, LoopIcon, NextIcon, PlayIcon, StopIcon } from '../music/icons';
import type { Music } from '../music/useMusic';
import { ignoreNextTap } from '../piano/hooks';
import { BigPage } from '../stand/BigPage';
import { PauseSign } from '../stand/Thread';

const SIGNS = { play: PlayIcon, stop: StopIcon, next: NextIcon, done: CheckIcon, loop: LoopIcon };

/** One stroke for every part of the session, as on the start page: blocks of the same part that follow each other are one. */
function partsOf({ blocks }: Day): { from: number; to: number; minutes: number }[] {
  const out: { from: number; to: number; minutes: number }[] = [];
  blocks.forEach((block, i) => {
    if (block.kind === 'end') return;
    if (i > 0 && blocks[i - 1].part === block.part) { out[out.length - 1].to = i; out[out.length - 1].minutes += block.minutes; }
    else out.push({ from: i, to: i, minutes: block.minutes });
  });
  return out;
}

/** The thin line while something runs. Every round of the music is a stroke of its own, unless there are too many of them. */
function Line({ at, of }: { at: number; of: number }) {
  const strokes = of <= 12 ? of : 1;
  const done = (at / of) * strokes;
  return <div className="bp-thread">{Array.from({ length: strokes }, (_, i) => <span className="bp-time" key={i}><i style={{ width: `${100 * Math.max(0, Math.min(1, done - i))}%` }} /></span>)}</div>;
}

/** For so long after a page has changed a tap still belongs to the page before it: a second tap, or one that came too late. */
const GUARD = 400;
const GUARD_AFTER_MUSIC = 800;

export function Frame({ title, say, children, main, side = [], tools, running = false, line, session }: ScreenProps & { session: SessionState }) {
  const { day, block, index, left, leave } = session;
  const Sign = main?.sign && SIGNS[main.sign];
  const minutes = Math.ceil(left / 60);
  const over = block.kind === 'end';

  // The sign of the large button belongs to it: some pages keep their title when it leads somewhere else. Its words do not,
  // because they can follow a choice, such as the bars that minus and plus go through.
  const page = `${index} ${running || `${title} ${main?.sign}`.replace(/\d+/g, '')}`;
  // Every part has a frame of its own, so its first page is guarded from the start.
  const seen = useRef({ page, running, until: performance.now() + GUARD });
  if (seen.current.page !== page) {
    // When music ends, the page can change once more a moment later. The longer guard stays.
    const until = performance.now() + (seen.current.running ? GUARD_AFTER_MUSIC : GUARD);
    seen.current = { page, running, until: Math.max(until, seen.current.until) };
  }
  const guard = (e: MouseEvent) => { if (performance.now() < seen.current.until && !(e.target as Element).closest('[data-do=leave]')) e.stopPropagation(); };
  /** The start page comes next, and it has no guard. */
  const out = (go: () => void) => () => { ignoreNextTap(); go(); };

  // The page of the part has to stay the same element while everything around it goes, or the music would begin anew.
  return (
    <main className={`bp-look${running ? ' running' : ''}`} data-kind={block.kind} data-index={index} onClickCapture={guard} onPointerUpCapture={guard} onPointerUp={running ? main?.go : undefined}>
      <nav className="bp-way" aria-label="The parts of today" hidden={running}>
        <ol>{partsOf(day).map(({ from, to, minutes: long }) => <li key={from} className={index > to ? 'past' : index >= from ? 'now' : ''} style={{ flexGrow: Math.max(1, long) }}><i /></li>)}</ol>
        {!over && <button type="button" className="bp-close" data-do="leave" aria-label="Leave the session" onClick={out(leave)}><CloseIcon size={30} /></button>}
      </nav>
      <header className="bp-head" hidden={running}>
        {!over && <p className="bp-small">{SMALL[block.kind]}{minutes > 0 ? `, ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}` : ', the time is up'}</p>}
        <h1 className={title.length > 24 ? 'long' : ''}>{title}</h1>
        {say && <p className="bp-say">{say}</p>}
      </header>
      <section className="bp-part">{children}</section>
      {running && (
        <>
          {/* In the first session the line waits until the player has read how to stop. */}
          {!day.before.sessions.length && !line?.at ? <p className="bp-saying">A tap anywhere stops.</p> : <Line {...(line ?? { at: 0, of: 1 })} />}
          <PauseSign onPause={() => main?.go()} />
        </>
      )}
      <footer className="bp-foot" hidden={running}>
        {tools}
        <span className="bp-room" />
        {side.map((act) => <button type="button" className="bp-quiet outline" data-do="side" key={act.text} disabled={act.off} onClick={act.go}>{act.text}</button>)}
        {main && <button type="button" className={`bp-main${over ? ' done' : ''}`} data-do="main" disabled={main.off} onClick={over ? out(main.go) : main.go}>{Sign && main.sign !== 'next' && <Sign size={42} />}<span className={main.text.length > 24 ? 'long' : ''}>{main.text}</span>{main.sign === 'next' && <NextIcon size={38} />}</button>}
      </footer>
    </main>
  );
}

/** The music of a part, as large as the page allows. Before it plays it shows a few bars, and while it plays as many as the stand. At the piano, where a bar is to be tapped, it is a page of a book: as many bars as can be read, in their order. */
export const Sheet = ({ music, taps = false }: { music: Music; taps?: boolean }) => {
  const book = taps && !music.playing && music.piece.instrument === 'piano';
  return <div className="bp-peek"><BigPage music={music} inView={music.playing || book ? 16 : music.view === 'chords' ? 8 : 4} quiet={!taps} numbers={music.playing} taps={taps && !music.playing} whole={book} leaf={book} /></div>;
};
