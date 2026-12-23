// The frame of a session: one page after the other, each with its amber button at the lower right. While music or a clock
// runs there is nothing on the page but the music, a thin line and the pause sign, and a tap anywhere stops it.
import { PARTS, type SessionState } from '../lessons/views/Session';
import type { ScreenProps } from '../lessons/views/stage';
import { CheckIcon, CloseIcon, LoopIcon, NextIcon, PlayIcon, StopIcon } from '../music/icons';
import type { Music } from '../music/useMusic';
import { BigPage } from '../stand/BigPage';
import { PauseSign } from '../stand/Thread';

const SIGNS = { play: PlayIcon, stop: StopIcon, next: NextIcon, done: CheckIcon, loop: LoopIcon };

export function Frame({ title, say, children, main, side = [], tools, running = false, session }: ScreenProps & { session: SessionState }) {
  const { day, block, index, left, leave } = session;
  const Sign = main?.sign && SIGNS[main.sign];
  const minutes = Math.ceil(left / 60);
  const over = block.kind === 'end';
  // The page of the part has to stay the same element while everything around it goes, or the music would begin anew.
  return (
    <main className={`bp-look${running ? ' running' : ''}`} data-kind={block.kind} data-index={index} onClick={running && main && !main.off ? main.go : undefined}>
      <nav className="bp-way" aria-label="The parts of today" hidden={running}>
        <ol>{day.blocks.map((b, i) => (b.kind === 'end' ? null : <li key={i} style={{ flexGrow: Math.max(0.4, b.minutes) }}><span className={i < index ? 'past' : i === index ? 'now' : ''}><i /></span></li>))}</ol>
        {!over && <button type="button" className="bp-close" data-do="leave" aria-label="Leave the session" onClick={leave}><CloseIcon size={30} /></button>}
      </nav>
      <header className="bp-head" hidden={running}>
        {!over && <p className="bp-small">{PARTS[block.part]}{minutes > 0 ? `, ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}` : ', the time is up'}</p>}
        <h1>{title}</h1>
        {say && <p className="bp-say">{say}</p>}
      </header>
      <section className="bp-part">{children}</section>
      {running && main && (
        <>
          <div className="bp-thread"><span className="bp-time"><i style={{ width: `${100 * (1 - left / (block.minutes * 60))}%` }} /></span></div>
          <PauseSign onPause={main.go} />
        </>
      )}
      <footer className="bp-foot" hidden={running}>
        {tools}
        <span className="bp-room" />
        {side.map((act) => <button type="button" className="bp-quiet outline" key={act.text} disabled={act.off} onClick={act.go}>{act.text}</button>)}
        {main && <button type="button" className="bp-main" data-do="main" disabled={main.off} onClick={main.go}>{Sign && main.sign !== 'next' && <Sign size={42} />}{main.text}{main.sign === 'next' && <NextIcon size={38} />}</button>}
      </footer>
    </main>
  );
}

/** The music of a part, as large as the page allows. */
export const Sheet = ({ music }: { music: Music }) => <div className="bp-peek"><BigPage music={music} inView={8} numbers /></div>;
