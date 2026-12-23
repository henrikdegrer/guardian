// Today's practice, one part at a time. Every part has a page to look at, with one amber button at the lower right that
// says what comes next. A part with music then puts its page on the stand.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Art } from '../kit/Bits';
import { Strings } from '../kit/Extras';
import { Keys } from '../kit/Pictures';
import { useSize } from '../kit/Sheet';
import { Band } from '../kit/band';
import { CheckIcon, CloseIcon, NextIcon, PlayIcon, StopIcon } from '../kit/icons';
import type { Part, PartKind, Plan } from '../kit/plan';
import { roadOf } from '../kit/plan';
import { useSession, type Session } from '../kit/useSession';
import { BigPage } from './BigPage';
import { Stage, type Tool } from './Stage';
import { Week, word } from './Week';
import { usePlayer } from './player';

export interface PracticeProps {
  plan: Plan;
  /** The part to begin with. */
  from: number;
  /** Only this one part. */
  short: boolean;
  /** Sessions done this week before this one. */
  done: number;
  onLeave: (at: number) => void;
  onOver: () => void;
}

export function Practice({ plan, from, short, done, onLeave, onOver }: PracticeProps) {
  const session = useSession(plan, from);
  const { part, index, over } = session;
  const [played, setPlayed] = useState<ReadonlySet<PartKind>>(new Set());
  const began = useRef(Date.now());
  const [before] = useState(done);
  const told = useRef(false);
  useEffect(() => { if (over && !told.current) { told.current = true; onOver(); } }, [over, onOver]);

  if (over) return <Over plan={plan} played={played} short={short} done={before + 1} minutes={Math.max(1, Math.round((Date.now() - began.current) / 60000))} onLeave={() => onLeave(0)} />;
  const next = () => (short ? session.jump(plan.parts.length) : session.next());
  const after = short ? undefined : plan.parts[index + 1];
  const common = { session, next, after: after?.name ?? 'The end', short, onLeave: () => onLeave(index) };
  return (
    <main className="bp-practice" data-now={part.kind}>
      {part.play ? <MusicPart key={part.kind} {...common} onPlayed={() => setPlayed((set) => (set.has(part.kind) ? set : new Set(set).add(part.kind)))} /> : <Lesson key={part.kind} {...common} />}
    </main>
  );
}

interface PartProps { session: Session; next: () => void; after: string; short: boolean; onLeave: () => void }

/** The head of every page to look at: the way through the practice, the name of the part and what to do. */
function Head({ session, short, onLeave, children }: { session: Session; short: boolean; onLeave: () => void; children?: ReactNode }) {
  const { plan, part, index } = session;
  return (
    <>
      <nav className="bp-way" aria-label="The parts of today">
        {short ? <span className="bp-only" /> : (
          <ol>
            {plan.parts.map((p, i) => (
              <li key={p.kind} style={{ flexGrow: p.minutes }}>
                <button type="button" className={i < index ? 'past' : i === index ? 'now' : ''} aria-label={`${p.name}, ${p.minutes} minutes`} aria-current={i === index ? 'step' : undefined} onClick={() => session.jump(i)}><i /></button>
              </li>
            ))}
          </ol>
        )}
        <button type="button" className="bp-close" data-do="leave" aria-label="Leave the practice" onClick={onLeave}><CloseIcon size={30} /></button>
      </nav>
      <header className="bp-head">
        <p className="bp-small">{short ? `${part.minutes} minutes` : `${index + 1} of ${plan.parts.length}, ${part.minutes} ${part.minutes === 1 ? 'minute' : 'minutes'}`}</p>
        <h1>{part.name}</h1>
        <p className="bp-say">{part.say}</p>
      </header>
      {children}
    </>
  );
}

const Main = ({ children, name, onClick }: { children: ReactNode; name: string; onClick: () => void }) => <button type="button" className="bp-main" data-do={name} onClick={onClick}>{children}</button>;

// ---------- parts with music ----------

/** "bars 1 to 4", or nothing for a whole piece. */
const barsOf = (part: Part) => (part.play?.loop ? `bars ${part.play.loop.a + 1} to ${part.play.loop.b + 1}` : '');

function MusicPart({ session, next, after, short, onLeave, onPlayed }: PartProps & { onPlayed: () => void }) {
  const { part, plan } = session;
  const { piece, view, level, tempo, loop } = part.play!;
  const player = usePlayer(piece, { view, level, tempo, loop });
  const { music } = player;
  // The exercise at the piano is for the left hand alone. So only the left hand is heard, and the notes of the right are pale.
  const hand = plan.instrument === 'piano' && part.kind === 'drill' ? 'l' : undefined;
  useEffect(() => { if (hand) music.setMute({ r: true }); }, [hand]);
  const [onStand, setOnStand] = useState(false);
  const [hearing, setHearing] = useState(false);
  const { playing, now } = music;
  const sounding = playing && !now?.counting;
  useEffect(() => { if (sounding && onStand) onPlayed(); }, [sounding, onStand]);
  useEffect(() => { if (!playing) setHearing(false); }, [playing]);

  // An exercise goes round. It ends by itself with the round in which its minutes run out, and the next part is laid out.
  // Hearing it first ends after one round.
  const latest = useRef(music);
  latest.current = music;
  const ends = !!loop && playing && (hearing || (onStand && session.left === 0));
  useEffect(() => {
    if (!ends || !loop) return;
    const end = (loop.b + 1) * piece.beats;
    let before = -Infinity;
    let frame = 0;
    const watch = () => {
      const at = latest.current.position();
      if (at > end - 0.06 || at < before - 1) {
        latest.current.stop();
        if (onStand) next();
        return;
      }
      before = at;
      frame = requestAnimationFrame(watch);
    };
    frame = requestAnimationFrame(watch);
    return () => cancelAnimationFrame(frame);
  }, [ends]);

  if (onStand) {
    const tools: Tool[] = loop ? (view === 'chords' ? [] : ['fingers']) : ['repeat', 'level', 'fingers'];
    return (
      <Stage player={player} tools={tools} onLeave={onLeave} title={loop ? part.name : piece.title}
        minutes={loop ? { all: part.minutes * 60, left: session.left } : undefined}
        next={{ kind: 'Next', name: after, go: next }} nextOnPause hand={hand} />
    );
  }
  return (
    <div className="bp-look" data-playing={playing}>
      <Head session={session} short={short} onLeave={onLeave} />
      <div className="bp-bit">
        <p className="bp-piece"><b>{piece.title}</b>{barsOf(part) && <span>{barsOf(part)}</span>}<span className="right">{music.tempo} beats a minute</span></p>
        <div className="bp-peek"><BigPage music={music} inView={loop ? 4 : view === 'chords' ? 8 : 4} quiet hand={hand} /></div>
      </div>
      <footer className="bp-foot">
        <button type="button" className="bp-quiet" data-do="next" onClick={next}>Skip</button>
        <button type="button" className="bp-quiet outline" onClick={() => { if (playing) { music.stop(); return; } setHearing(true); player.play(loop?.a ?? 0); }}>{hearing ? <><StopIcon size={26} />Stop</> : 'Hear it first'}</button>
        <Main name="play" onClick={() => { if (playing) music.stop(); setHearing(false); setOnStand(true); player.play(loop?.a ?? 0); }}><PlayIcon size={42} />Start: {part.name}</Main>
      </footer>
    </div>
  );
}

// ---------- parts without music ----------

/** The drawing of a hand at the piano has much air above it. Closer to the hand it is larger. */
const close = (svg: string) => svg.replace('viewBox="0 0 480 320"', 'viewBox="66 86 414 234"');

function Lesson({ session, next, after, short, onLeave }: PartProps) {
  const { plan, part } = session;
  const guitar = plan.instrument === 'guitar';
  const ready = part.kind === 'ready';
  return (
    <div className="bp-look">
      <Head session={session} short={short} onLeave={onLeave} />
      {!ready ? <Pair plan={plan} /> : guitar ? <Tune /> : <Sit plan={plan} />}
      <footer className="bp-foot">
        <p className="bp-hint">{ready ? (guitar ? 'Tap a string, then turn its peg until yours sounds the same.' : 'Tap the marked key, then play the same one on your piano.') : <>Think of one thing only:<b>{plan.cue}</b></>}</p>
        <Main name="next" onClick={next}>Next: {after}<NextIcon size={38} /></Main>
      </footer>
    </div>
  );
}

/** The strings to tune by, as high as the page allows. */
function Tune() {
  const [ref, { height }] = useSize<HTMLDivElement>();
  return <div className="bp-tune" ref={ref}>{height > 0 && <Strings height={height} />}</div>;
}

/** Sitting down at the piano: how the arm hangs, and one key that sounds. */
function Sit({ plan }: { plan: Plan }) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const band = useRef<Band | null>(null);
  const [rung, setRung] = useState(false);
  useEffect(() => () => band.current?.stop(), []);
  const ring = (midi: number) => { band.current ??= new Band(); void band.current.tap('piano', [midi]); setRung(true); };
  const picture = plan.pictures[0];
  return (
    <div className="bp-sit" ref={ref}>
      <figure><Art svg={close(picture.svg)} label={picture.label} guitar={false} /></figure>
      {height > 0 && <Keys width={(width - 40) / 2} height={Math.min(height, 420)} from={48} to={59} lit={new Map([[52, { hand: 'l', finger: 3, soft: rung }]])} onKey={ring} />}
    </div>
  );
}

/** Right and wrong, side by side. */
function Pair({ plan }: { plan: Plan }) {
  return (
    <div className="bp-pair">
      {plan.pictures.map((p) => (
        <figure key={p.label} className={p.good ? 'good' : 'wrong'}>
          <Art svg={close(p.svg)} label={p.label} guitar={plan.instrument === 'guitar'} />
          <figcaption>{p.good ? <CheckIcon size={30} strokeWidth={2.6} /> : <CloseIcon size={30} strokeWidth={2.6} />}<span>{p.label}</span></figcaption>
        </figure>
      ))}
    </div>
  );
}

// ---------- the end ----------

function Over({ plan, played, short, done, minutes, onLeave }: { plan: Plan; played: ReadonlySet<PartKind>; short: boolean; done: number; minutes: number; onLeave: () => void }) {
  const parts = plan.parts.filter((p) => p.play && (!short || p.kind === 'song'));
  const after = roadOf(plan).flatMap((s) => s.steps).find((s) => s.n === plan.step + 1);
  return (
    <main className="bp-over" data-now="over">
      <header>
        <h1>That was today.</h1>
        <p className="bp-say">{minutes === 1 ? 'One minute' : `${minutes} minutes`}, and session {word(done)} of {word(plan.week.goal)} this week. <Week done={done} goal={plan.week.goal} /></p>
      </header>
      <ul>
        {parts.map((p) => (
          <li key={p.kind} className={played.has(p.kind) ? '' : 'out'}>
            <b>{p.name}</b>
            <span>{p.play!.piece.title}{barsOf(p) && `, ${barsOf(p)}`}</span>
            <em>{played.has(p.kind) ? <><CheckIcon size={26} strokeWidth={2.6} />played</> : 'left out'}</em>
          </li>
        ))}
      </ul>
      <footer className="bp-foot">
        <p className="bp-hint">{after && <>After this step comes<b>{after.title}</b></>}</p>
        <button type="button" className="bp-main done" data-do="leave" onClick={onLeave}>Done</button>
      </footer>
    </main>
  );
}
