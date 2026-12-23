// The column at the side: wide while one chooses, narrow while one plays. The large button at its foot is always the same
// one. It says what comes next: Start, Pause, Go on, Next.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { BackIcon, CheckIcon, GuitarIcon, LoopIcon, NextIcon, PianoIcon, SettingsIcon } from '../kit/icons';
import type { AnyPiece, Instrument, View } from '../kit/piece';
import { roadOf, stepCount, type Plan } from '../kit/plan';
import { groupsOf, search } from '../kit/songs';
import { partsOf, type Music } from '../kit/useMusic';
import { clock } from '../kit/useSession';
import type { Player } from './Host';
import { AgainIcon, LensIcon, PlusIcon } from './icons';
import { inWords, rowWords } from './texts';
import type { Practice } from './useDay';

export type Place = 'today' | 'road' | 'songs';

// ---------- the wide column ----------

export function Head({ instrument, place, onInstrument, onPlace, onSettings }: { instrument: Instrument; place: Place; onInstrument: (i: Instrument) => void; onPlace: (p: Place) => void; onSettings: () => void }) {
  return (
    <>
      <div className="switch" role="group" aria-label="Instrument">
        <button type="button" data-do="guitar" aria-pressed={instrument === 'guitar'} onClick={() => onInstrument('guitar')}><GuitarIcon size={26} />Guitar</button>
        <button type="button" data-do="piano" aria-pressed={instrument === 'piano'} onClick={() => onInstrument('piano')}><PianoIcon size={26} />Piano</button>
      </div>
      <nav className="menu" aria-label="Places">
        <button type="button" data-do="home" aria-current={place === 'today' ? 'page' : undefined} onClick={() => onPlace('today')}>Today</button>
        <button type="button" data-do="road" aria-current={place === 'road' ? 'page' : undefined} onClick={() => onPlace('road')}>Road</button>
        <button type="button" data-do="songs" aria-current={place === 'songs' ? 'page' : undefined} onClick={() => onPlace('songs')}>Songs</button>
        <button type="button" className="gear" aria-label="Settings" onClick={onSettings}><SettingsIcon size={26} /></button>
      </nav>
    </>
  );
}

export function Today({ day }: { day: Practice }) {
  const { plan } = day;
  return (
    <>
      <header className="step">
        <h1>{plan.title}</h1>
        <p>Step {plan.step} of {stepCount(plan)}, {inWords(day.week)} of {inWords(plan.week.goal)} sessions this week</p>
      </header>
      <PlanList day={day} />
    </>
  );
}

/** The six parts of the day: done, now, and what comes. The same list in both widths. */
export function PlanList({ day, narrow = false }: { day: Practice; narrow?: boolean }) {
  return (
    <ol className="plan" aria-label="Plan of the day">
      {day.plan.parts.map((part, i) => {
        const now = i === day.index && !day.over;
        const off = day.short && part.kind !== 'song';
        return (
          <li key={part.kind} className={`${now ? 'now' : ''}${day.done[i] ? ' done' : ''}${off ? ' off' : ''}`}>
            <button type="button" aria-current={now ? 'step' : undefined} aria-label={`${part.name}, ${part.minutes} minutes${day.done[i] ? ', done' : ''}`} onClick={() => day.jump(i)}>
              <i>{day.done[i] && <CheckIcon size={narrow ? 22 : 26} />}</i>
              <b>{part.name}</b>
              <small>{now && narrow ? clock(day.left) : `${part.minutes} min`}</small>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

export function Road({ plan, chosen, onChoose }: { plan: Plan; chosen: number; onChoose: (step: number) => void }) {
  const stages = roadOf(plan);
  const [open, setOpen] = useState(() => stages.findIndex((s) => s.steps.some((x) => x.n === chosen)));
  return (
    <ol className="stages">
      {stages.map((stage, i) => {
        const done = stage.steps.filter((s) => s.state === 'done').length;
        return (
          <li key={stage.name} className={i === open ? 'open' : ''}>
            <button type="button" className="stage-name" aria-expanded={i === open} onClick={() => setOpen(i)}>
              <b>{stage.name}</b><small>{done === stage.steps.length ? <CheckIcon size={24} /> : done ? `${done} of ${stage.steps.length}` : `${stage.steps.length} steps`}</small>
            </button>
            {i === open && (
              <ol className="plan">
                {stage.steps.map((s) => (
                  <li key={s.n} className={`${s.state}${s.n === chosen ? ' chosen' : ''}`}>
                    <button type="button" aria-current={s.n === chosen ? 'step' : undefined} onClick={() => onChoose(s.n)}>
                      <i>{s.state === 'done' ? <CheckIcon size={24} /> : s.n}</i><b>{s.title}</b>{s.state === 'now' && <small>now</small>}
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </li>
        );
      })}
    </ol>
  );
}

const SHORT: Record<Instrument, Record<string, string>> = {
  guitar: { now: 'Now', near: 'One new', later: 'Later' },
  piano: { now: 'Now', near: 'Further', later: 'Later', chords: 'Chords' },
};
/** Where each list was left, so that it opens there again. */
const left: Partial<Record<Instrument, number>> = {};

export function Songs({ instrument, chosen, onChoose, onAdd }: { instrument: Instrument; chosen: string; onChoose: (id: string) => void; onAdd: () => void }) {
  const [text, setText] = useState('');
  const groups = groupsOf(instrument);
  const found = useMemo(() => (text.trim() ? search(instrument, text) : null), [instrument, text]);
  const list = useRef<HTMLDivElement | null>(null);
  const [group, setGroup] = useState(groups[0].id);
  const tops = () => [...list.current!.querySelectorAll<HTMLElement>('section')].map((s) => s.offsetTop);
  const look = () => {
    const el = list.current;
    if (!el || found) return;
    left[instrument] = el.scrollTop;
    const passed = tops().filter((top) => top <= el.scrollTop + 40).length;
    setGroup(groups[Math.max(0, passed - 1)].id);
  };
  useLayoutEffect(() => { if (!found) list.current!.scrollTop = left[instrument] ?? 0; look(); }, [instrument, found]);
  const row = (piece: AnyPiece) => (
    <button type="button" key={piece.id} data-song={piece.id} aria-pressed={piece.id === chosen} onClick={() => onChoose(piece.id)}>
      <b>{piece.title}</b><small>{rowWords(piece)}</small>
    </button>
  );
  return (
    <>
      <div className="search">
        <label><LensIcon size={24} /><input type="search" placeholder="Search" aria-label="Search songs" enterKeyHint="search" autoComplete="off" autoCorrect="off" value={text} onChange={(e) => setText(e.target.value)} /></label>
        <button type="button" aria-label="Add a song" onClick={onAdd}><PlusIcon size={28} /></button>
      </div>
      <div className="seg jump" role="group" aria-label="Groups">
        {groups.map((g, i) => (
          <button type="button" key={g.id} aria-pressed={!found && g.id === group} aria-label={`${g.name}, ${g.songs.length} songs`}
            onClick={() => { setText(''); requestAnimationFrame(() => list.current?.scrollTo({ top: tops()[i], behavior: 'smooth' })); }}>
            {SHORT[instrument][g.id]}
          </button>
        ))}
      </div>
      <div className="songs" ref={list} onScroll={look}>
        {found
          ? <section>{found.length ? found.map(row) : <p className="none">No song with this name. The + adds one.</p>}</section>
          : groups.map((g) => <section key={g.id}><h3>{g.name}<small>{g.songs.length}</small></h3>{g.songs.map(row)}</section>)}
      </div>
    </>
  );
}

/** How the chosen song is played: its level, and tab or chords, or which hand is heard. */
export function LevelRow({ music }: { music: Music }) {
  const { levels, level } = music;
  return (
    <div className="level">
      <div className="seg" role="group" aria-label="Level">{levels.map((l) => <button type="button" key={l.n} aria-pressed={l.n === level} aria-label={`Level ${l.n}: ${l.name}`} onClick={() => music.setLevel(l.n)}>{l.n}</button>)}</div>
      <p><small>Level {level}</small>{levels.find((l) => l.n === level)?.name}</p>
    </div>
  );
}

const VIEWS: { view: View; name: string }[] = [{ view: 'notes', name: 'Melody' }, { view: 'chords', name: 'Chords' }];
const HANDS = [{ name: 'Both hands', mute: {} }, { name: 'Right', mute: { l: true } }, { name: 'Left', mute: { r: true } }];

export function ViewRow({ music }: { music: Music }) {
  const { piece, view, mute, sounds } = music;
  if (piece.instrument === 'guitar') {
    return (
      <div className="seg" role="group" aria-label="Melody or chords">
        {VIEWS.map((v) => <button type="button" key={v.view} aria-pressed={v.view === view} disabled={!piece.views.includes(v.view)} onClick={() => music.setView(v.view)}>{v.name}</button>)}
      </div>
    );
  }
  const has = { r: sounds.some((s) => s.hand === 'r'), l: sounds.some((s) => s.hand === 'l') };
  const on = !has.l ? 1 : !has.r ? 2 : mute.l ? 1 : mute.r ? 2 : 0;
  return (
    <div className="seg" role="group" aria-label="Which hand sounds">
      {HANDS.map((h, i) => <button type="button" key={h.name} aria-pressed={i === on} disabled={i !== on && !(has.r && has.l)} onClick={() => music.setMute(h.mute)}>{h.name}</button>)}
    </div>
  );
}

/** Two quick taps are one: what a button says next must be read before it is pressed. */
function useCalm(says: string) {
  const since = useRef(0);
  useEffect(() => { since.current = performance.now(); }, [says]);
  return (press: () => void) => () => { if (performance.now() - since.current > 250) press(); };
}

// ---------- the narrow column ----------

export function Leave({ to, onLeave, children }: { to: string; onLeave: () => void; children?: ReactNode }) {
  return <header className="leave"><button type="button" data-do="leave" onClick={onLeave}><BackIcon size={24} />{to}</button>{children}</header>;
}

/** One song in the narrow column: its name, and its parts to go to and repeat. */
export function SongParts({ music }: { music: Player }) {
  const { piece, loop } = music;
  const all = !loop || (loop.a === 0 && loop.b === piece.bars - 1);
  // A song of four bars goes round as a whole.
  const whole = piece.bars <= 4 ? { a: 0, b: piece.bars - 1 } : null;
  return (
    <div className="song-parts">
      <h1>{piece.title}</h1>
      <div className="parts" role="group" aria-label="Parts of the song">
        <button type="button" className="whole" aria-pressed={all} onClick={() => music.change(() => music.setLoop(whole))}>Whole song</button>
        {partsOf(piece).map((p) => (
          <button type="button" key={p.a} className="part" aria-label={p.name} aria-pressed={!all && loop!.a === p.a && loop!.b === p.b} onClick={() => music.change(() => music.setLoop({ a: p.a, b: p.b }))}>{p.name.replace(/^Bars? /, '')}</button>
        ))}
      </div>
    </div>
  );
}

/** Tempo, repeat and next. They are always there and always at the same place. `due`: the time of the part is over. */
export function Controls({ music, ended, due, onNext, nextName }: { music: Player; ended: boolean; due: boolean; onNext: () => void; nextName: string }) {
  const { loop, piece, bar } = music;
  const calm = useCalm(nextName);
  const tempo = (by: number) => music.change(() => music.setTempo(music.tempo + by), ended);
  const repeat = () => music.change(() => {
    if (loop) { music.setLoop(null); return; }
    const part = piece.bars <= 4 ? { a: 0, b: piece.bars - 1 } : partsOf(piece).find((p) => bar >= p.a && bar <= p.b)!;
    music.setLoop({ a: part.a, b: part.b });
  });
  return (
    <div className="controls">
      <div className="pace" role="group" aria-label={`Tempo, ${music.tempo} beats a minute`}>
        <button type="button" onClick={() => tempo(-5)}><i>−</i>Slower</button>
        <b aria-hidden="true">{music.tempo}</b>
        <button type="button" onClick={() => tempo(5)}><i>+</i>Faster</button>
      </div>
      {ended ? <button type="button" className="again" data-do="again" onClick={() => music.toggle()}><AgainIcon size={30} />Again</button> : (
        <>
          <button type="button" className="repeat" aria-pressed={!!loop} onClick={repeat}><LoopIcon size={30} />Repeat</button>
          <button type="button" data-do="next" className={due ? 'due' : undefined} aria-label={`Next, ${nextName}`} onClick={calm(onNext)}><NextIcon size={30} />Next</button>
        </>
      )}
    </div>
  );
}

// ---------- the large button ----------

export interface BigProps {
  look: 'start' | 'quiet' | 'count' | 'last';
  icon?: ReactNode;
  title?: string;
  sub?: string;
  /** Its name for the check. */
  does: string;
  onPress: () => void;
  children?: ReactNode;
}

export function Big({ look, icon, title, sub, does, onPress, children }: BigProps) {
  const calm = useCalm(`${look === 'last' ? 'count' : look} ${title} ${sub}`);
  return (
    <button type="button" className={`big ${look}`} data-do={does} onClick={calm(onPress)}>
      {children ?? <>{icon}<span><b>{title}</b>{sub && <small>{sub}</small>}</span></>}
    </button>
  );
}
