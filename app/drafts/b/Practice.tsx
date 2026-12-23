// Today's practice as one line of six parts. The first two wait for the player, because nobody knows how long tuning
// takes. From the third on it goes by itself: the music, a rest with the name of what comes, the count, the music.
import { useEffect, useRef, useState } from 'react';
import { Art } from '../kit/Bits';
import { Strings } from '../kit/Extras';
import { BackIcon, CheckIcon, CloseIcon, NextIcon, PlayIcon } from '../kit/icons';
import { Band } from '../kit/band';
import type { AnyPiece } from '../kit/piece';
import type { Plan } from '../kit/plan';
import { about } from '../kit/songs';
import { useSession } from '../kit/useSession';
import { useScreenOn } from '../../src/lib/awake';
import { useSize } from '../kit/Sheet';
import { Board } from './Board';
import { Player } from './Player';
import { Places, type Place } from './Strip';
import { Week, closer, large, nextSong, ofWeek } from './shared';

/** How often an exercise goes round. */
const ROUNDS = 3;

export interface PracticeProps {
  plan: Plan;
  from: number;
  /** The parts that were played before, when the practice goes on after a break. */
  before: ReadonlySet<number>;
  /** Sessions this week, without this one. */
  sessions: number;
  onLeave: (index: number, played: ReadonlySet<number>) => void;
  onDone: () => void;
  onSong: (piece: AnyPiece) => void;
  go: (place: Place) => void;
}

export function Practice({ plan, from, before, sessions, onLeave, onDone, onSong, go }: PracticeProps) {
  const session = useSession(plan, from);
  const { part, index } = session;
  const [played, setPlayed] = useState(before);
  // Only what was really played stands to the left of the mark.
  const last = plan.parts[index - 1];
  const did = played.has(index - 1);
  // The way back to a part starts it at once, without another rest.
  const [turn, setTurn] = useState({ n: 0, direct: false });
  const forward = (done: boolean) => {
    const now = done ? new Set(played).add(index) : played;
    setPlayed(now);
    setTurn((t) => ({ n: t.n + 1, direct: false }));
    if (index === plan.parts.length - 1 && madeMusic(plan, now)) onDone();
    session.next();
  };
  const back = (direct: boolean) => { setTurn((t) => ({ n: t.n + 1, direct })); session.back(); };
  const leave = () => onLeave(session.over ? 0 : index, session.over ? new Set() : played);

  // The hands are on the instrument, also while it is tuned and between two parts.
  useScreenOn(!session.over);

  if (session.over) return <Over plan={plan} played={played} sessions={sessions} onLeave={leave} onSong={onSong} onPart={session.jump} go={go} />;

  const line = (share: number) => <DayLine plan={plan} index={index} share={share} played={played} />;
  const after = plan.parts[index + 1];
  if (part.kind === 'ready' || part.kind === 'new') {
    return (
      <section className={`screen waits ${part.kind} ${plan.instrument}`} data-now={part.kind} key={part.kind}>
        <header className="top">
          <p className="corner"><b>{plan.name}</b><small>{plan.title}</small></p>
          {line(0)}
          <button type="button" className="cross" data-do="leave" aria-label="Leave" onClick={leave}><CloseIcon size={30} /></button>
        </header>
        <div className="arrival">
          <i className="mark-line" />
          <div className="gone">{did && <><CheckIcon size={30} />{last.name}</>}</div>
          <div className="title"><h1>{part.name}</h1><p>{part.say}</p></div>
        </div>
        {part.kind === 'ready' ? <Ready plan={plan} /> : <NewToday plan={plan} />}
        <div className="dock waiting">
          {index > 0 && <button type="button" className="field" data-do="back" onClick={() => back(false)}><BackIcon size={28} /><span>Back</span></button>}
          <p className="hint">{part.kind === 'new' ? <>Think only of this: <b>{plan.cue}</b></> : plan.instrument === 'guitar' ? 'Tap a string to hear it. Turn the peg until yours sounds the same.' : 'Tap a key to hear it, then play it on your piano.'}</p>
          <button type="button" className="field main" data-do="next" onClick={() => forward(true)}><span>Next: {after.name}</span><NextIcon size={34} /></button>
        </div>
      </section>
    );
  }

  const { piece, view, level, tempo, loop } = part.play!;
  return (
    <Player
      key={`${index}-${turn.n}`}
      kind={part.kind}
      piece={piece} view={view} level={level} tempo={tempo} part={loop} rounds={loop ? ROUNDS : 1}
      name={part.name} say={part.say} corner={[loop ? part.name : `${part.name}: ${piece.title}`, part.kind === 'fun' ? piece.by : large(plan.cue)]}
      rest={turn.direct ? 'none' : 'short'}
      gone={did ? last.name : undefined}
      alone={plan.instrument === 'piano' && part.kind === 'drill' ? 'l' : undefined}
      aside={part.kind === 'drill' && <Art svg={closer(plan.pictures[0].svg)} label={plan.pictures[0].label} guitar={plan.instrument === 'guitar'} />}
      before={last && { name: did ? `${last.name} again` : `Back to ${last.name}`, go: () => back(true) }}
      place={(_play, share) => line(share)}
      next={{ name: after ? 'Next' : 'Finish', go: forward }}
      onEnd={() => forward(true)}
      onLeave={leave}
    />
  );
}

/** Whether a part with music has been played: only then the day counts. */
const madeMusic = (plan: Plan, played: ReadonlySet<number>) => plan.parts.some((p, i) => p.play && played.has(i));

/** The day as a thin line: what has gone by, how far this part is, and what comes. Longer parts are longer. What was left
    out stays empty. */
function DayLine({ plan, index, share, played }: { plan: Plan; index: number; share: number; played: ReadonlySet<number> }) {
  // An exercise goes round a few times, so its piece of the line has as many pieces.
  const rounds = plan.parts[index]?.play?.loop ? ROUNDS : 1;
  return (
    <div className="place" role="img" aria-label={index < plan.parts.length ? `Part ${index + 1} of ${plan.parts.length}, ${plan.parts[index].name}` : 'All parts are over'}>
      {plan.parts.map((p, i) => (
        <span key={p.kind} style={{ flexGrow: p.minutes }} className={i === index ? 'here' : i < index ? (played.has(i) ? 'past' : 'empty') : ''}>
          {i === index && Array.from({ length: rounds }, (_, r) => <i key={r}><b style={{ width: `${(Math.max(0, Math.min(1, share * rounds - r)) * 100).toFixed(1)}%` }} /></i>)}
        </span>
      ))}
    </div>
  );
}

// ---------- get ready ----------

function Ready({ plan }: { plan: Plan }) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  if (plan.instrument === 'guitar') return <div className="ready-strings" ref={ref}>{height > 0 && <Strings height={height} />}</div>;
  return (
    <>
      <div className="ready-hand"><p>{plan.pictures[0].label}</p><Art svg={closer(plan.pictures[0].svg)} label={plan.pictures[0].label} guitar={false} /></div>
      <div className="hands" ref={ref}>{width > 0 && <OneNote width={width} height={height} />}</div>
    </>
  );
}

/** Keys to try one note on. */
function OneNote({ width, height }: { width: number; height: number }) {
  const band = useRef<Band | null>(null);
  const [on, setOn] = useState(48);
  useEffect(() => () => band.current?.stop(), []);
  const ring = (midi: number) => { band.current ??= new Band(); void band.current.tap('piano', [midi]); setOn(midi); };
  const name = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'][on % 12];
  return <Board width={width} height={height} from={41} to={width > 900 ? 76 : 64} now={new Map([[on, { hand: on < 60 ? 'l' : 'r', text: name }]])} onKey={ring} />;
}

// ---------- new today ----------

function NewToday({ plan }: { plan: Plan }) {
  return (
    <div className="pictures">
      {plan.pictures.map((p) => (
        <figure key={p.label} className={p.good ? 'good' : 'bad'}>
          <Art svg={p.svg.replace('viewBox="0 0 480 320"', 'viewBox="112 36 368 278"')} label={p.label} guitar={plan.instrument === 'guitar'} />
          <figcaption><b>{p.good ? <><CheckIcon size={30} />Like this</> : <><CloseIcon size={30} />Not like this</>}</b><span>{p.label}</span></figcaption>
        </figure>
      ))}
    </div>
  );
}

// ---------- the end ----------

/** The day has gone by: what was done stands to the left of the mark, and at the mark there is nothing left to do. */
function Over({ plan, played, sessions, onLeave, onSong, onPart, go }: { plan: Plan; played: ReadonlySet<number>; sessions: number; onLeave: () => void; onSong: (piece: AnyPiece) => void; onPart: (index: number) => void; go: (place: Place) => void }) {
  const counts = madeMusic(plan, played);
  const short = plan.parts.findIndex((p) => p.kind === 'song');
  const song = counts ? nextSong(plan.song) : plan.song;
  return (
    <section className="screen over" data-now="over">
      <header className="top">
        <p className="corner"><b>{plan.name}</b><small>{plan.title}</small></p>
        <DayLine plan={plan} index={plan.parts.length} share={0} played={played} />
        <button type="button" className="cross" data-do="leave" aria-label="Close" onClick={onLeave}><CloseIcon size={30} /></button>
      </header>
      <div className="over-text">
        <i className="mark-line" />
        <ul>{plan.parts.map((p, i) => <li key={p.kind} className={played.has(i) ? 'did' : ''}>{played.has(i) && <CheckIcon size={26} />}{p.play && !p.play.loop ? p.play.piece.title : p.name}</li>)}</ul>
        <div>
          <h1>{counts ? 'Done for today' : 'No music yet'}</h1>
          <p><Week done={sessions} goal={plan.week.goal} />{counts ? ofWeek(sessions, plan.week.goal) : 'Today counts as soon as one part is played.'}</p>
        </div>
      </div>
      <div className="one-more">
        <span>{counts ? 'One more, if you like' : 'If you have five minutes'}</span>
        <h2>{song.title}</h2>
        <small>{about(song)}</small>
        <button type="button" className="go" onClick={() => (counts ? onSong(song) : onPart(short))}><PlayIcon size={34} />Play</button>
      </div>
      <Places at={null} go={go} />
    </section>
  );
}
