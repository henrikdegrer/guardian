// The lessons in a plain frame, to look at them and to test them without any layout. This page is not part of the app that is published.
import './music/theme.css';
import './lessons/views/lessons.css';
import './try.css';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { library } from './lib/library';
import { loadProgress, saveProgress } from './lib/progress';
import { keptDay } from './lessons/day';
import { steps } from './lessons/guitar';
import { PARTS, Session, type SessionState } from './lessons/views/Session';
import type { ScreenProps } from './lessons/views/stage';
import { CheckIcon, LoopIcon, NextIcon, PlayIcon, StopIcon } from './music/icons';
import { Page } from './music/Sheet';
import { guitarPiece } from './music/piece';
import { useMusic } from './music/useMusic';

const SIGNS = { play: PlayIcon, stop: StopIcon, next: NextIcon, done: CheckIcon, loop: LoopIcon };

function Frame({ title, say, children, main, side = [], tools, running, session }: ScreenProps & { session: SessionState }) {
  const Sign = main?.sign && SIGNS[main.sign];
  return (
    <main className={`try${running ? ' running' : ''}`} data-kind={session.block.kind} data-index={session.index}>
      <nav>{session.day.blocks.map((block, i) => <i key={i} title={PARTS[block.part]} style={{ flexGrow: Math.max(0.4, block.minutes) }} className={i < session.index ? 'past' : i === session.index ? 'now' : ''} />)}<span>{Math.ceil(session.left / 60)} min</span></nav>
      <header><h1>{title}</h1>{say && <p>{say}</p>}</header>
      <section>{children}</section>
      <footer>
        {tools}
        <span className="room" />
        {side.map((act) => <button type="button" className="side" key={act.text} disabled={act.off} onClick={act.go}>{act.text}</button>)}
        {main && <button type="button" className={`main${main.sign === 'stop' ? ' quiet' : ''}`} disabled={main.off} onClick={main.go}>{Sign && <Sign size={34} />}{main.text}</button>}
      </footer>
    </main>
  );
}

function Try() {
  const [progress, setProgress] = useState(loadProgress);
  const [open, setOpen] = useState<'long' | 'short' | null>(null);
  const kept = keptDay(steps, Date.now());
  const save = (next: typeof progress) => { setProgress(next); saveProgress(next); };
  if (open) return <Session steps={steps} songs={library.songs} progress={progress} onProgress={save} length={open} resume={kept} onLeave={() => setOpen(null)} Frame={Frame} Sheet={({ music }) => <Page music={music} minBars={8} turner={false} focus />} />;
  return (
    <main className="try home">
      <button type="button" className="main" onClick={() => setOpen('long')}>{kept ? 'Go on' : 'Start: 20 minutes'}</button>
      <button type="button" className="side" onClick={() => setOpen('short')}>5 minutes</button>
      {!progress.start && !progress.sessions.length && ['nothing', 'finding'].map((start) => <button type="button" className="side" key={start} onClick={() => save({ ...progress, start: start as 'nothing' })}>{start}</button>)}
      <p>{progress.start ?? 'no start'}, {progress.sessions.length} sessions</p>
    </main>
  );
}

/** One song alone, to measure how it is drawn: try.html?show=au&level=2 or ?show=kh&view=chords */
function Show({ id, view, level }: { id: string; view: 'notes' | 'chords'; level: number }) {
  const [piece] = useState(() => guitarPiece(library.songs.find((song) => song.id === id)!));
  const music = useMusic(piece, { view, level });
  return <main className="try show"><section><Page music={music} minBars={8} turner={false} /></section></main>;
}

const query = new URLSearchParams(location.search);
document.documentElement.dataset.look = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
createRoot(document.getElementById('root')!).render(query.get('show') ? <Show id={query.get('show')!} view={(query.get('view') ?? 'notes') as 'notes'} level={Number(query.get('level') ?? 2)} /> : <Try />);
