// The stand: a page of music, below it a thin line that shows how far the music is, and nothing else. A tap anywhere
// pauses. Then the page steps back a little, and the tools lie below it.
import { useState, type CSSProperties, type ReactNode } from 'react';
import { PlayIcon, CloseIcon, BackIcon } from '../kit/icons';
import { useSize } from '../kit/Sheet';
import { partsOf, type Music } from '../kit/useMusic';
import { BigPage } from './BigPage';
import { Fingers } from './Fingers';
import type { Player } from './player';

export type Tool = 'repeat' | 'level' | 'view' | 'hands' | 'fingers';
type Panel = null | Exclude<Tool, 'view'>;

export interface StageProps {
  player: Player;
  /** What is on the stand, said on pause. */
  title: string;
  tools: Tool[];
  onLeave: () => void;
  /** The way on: the next part of the practice, or the next song. */
  next: { kind: string; name: string; go: () => void };
  /** An exercise goes round until its minutes are over. Then the line shows the minutes, not the bars. */
  minutes?: { all: number; left: number };
  /** The next song is offered only at the end, the next part of the practice on every pause. */
  nextOnPause?: boolean;
  /** Piano: the only hand that is to be played. */
  hand?: 'l' | 'r';
}

/** Free space above the page and below it while the music plays, and what lies below it on pause besides the tools. */
const TOP = 12;
const LEDGE = 56;
const LEDGE_UP = 76;

export function Stage({ player, title, tools, onLeave, next, minutes, nextOnPause = false, hand }: StageProps) {
  const { music, on, begun } = player;
  const [ref, { width, height }] = useSize<HTMLElement>();
  const [strip, { height: tall }] = useSize<HTMLDivElement>();
  const [panel, setPanel] = useState<Panel>(null);
  const ended = music.finished && !on;
  const due = !!minutes && minutes.left === 0;

  const under = tall + LEDGE_UP;
  const page = Math.max(1, height - TOP - LEDGE);
  const share = height && tall ? (height - TOP - under) / page : 1;
  const play = () => { setPanel(null); player.play(); };
  const fingers = panel === 'fingers' && !on;

  return (
    <section className={`bp-stage${on ? ' on' : ' off'}${fingers ? ' fingers' : ''}`} ref={ref} data-playing={music.playing} onClick={on ? player.pause : undefined}
      style={{ '--share': share.toFixed(4), '--under': `${under}px` } as CSSProperties}>
      <div className="bp-paper"><BigPage music={music} numbers hand={hand} /></div>
      {fingers && <div className={`bp-help${hand ? ` only-${hand}` : ''}`}><Fingers music={music} hand={hand} /></div>}

      {on && <Thread music={music} minutes={minutes} />}
      {on && <button type="button" className="bp-pause" data-do="play" aria-label="Pause" onClick={player.pause}><i /><i /></button>}

      <div className="bp-desk" inert={on}>
        <Ledge music={music} title={title} minutes={minutes} />
        <div className={`bp-strip${ended ? ' ended' : ''}`} ref={strip} onClick={(e) => e.stopPropagation()}>
          {ended ? (
            <>
              <button type="button" className="bp-tool alone" data-do="leave" aria-label="Leave" onClick={onLeave}><CloseIcon size={30} /></button>
              <button type="button" className="bp-side" onClick={() => player.again(-8)}><b>Slower</b><small>{Math.max(40, music.tempo - 8)} beats a minute</small></button>
              <button type="button" className="bp-side" data-do="again" onClick={() => player.again()}><b>Again</b><small>{music.tempo} beats a minute</small></button>
              <button type="button" className="bp-go wide" data-do="next" onClick={next.go}><small>{next.kind}</small><b>{next.name}</b></button>
            </>
          ) : (
            <>
              <Tools music={music} tools={tools} panel={panel} onPanel={setPanel} onLeave={onLeave} />
              {/* The amber button always says what to do now: go on, and once the minutes of an exercise are over, the next part. */}
              {nextOnPause && !due && <button type="button" className="bp-side next" data-do="next" onClick={next.go}><small>Next</small><b>{next.name}</b></button>}
              <button type="button" className={due ? 'bp-side' : 'bp-go'} data-do="play" onClick={play}><PlayIcon size={due ? 24 : 34} /><b>{begun ? 'Go on' : 'Play'}</b></button>
              {nextOnPause && due && <button type="button" className="bp-go" data-do="next" onClick={next.go}><small>Next</small><b>{next.name}</b></button>}
            </>
          )}
        </div>
      </div>
    </section>
  );
}

/** Blue marks the bars that repeat, but only a part of the piece: when all of it goes round, there is nothing to tell apart. */
const looped = ({ piece, loop }: Music, bar: number) => !!loop && !(loop.a === 0 && loop.b === piece.bars - 1) && bar >= loop.a && bar <= loop.b;
const look = (music: Music, bar: number) => `${bar < music.bar ? 'past' : bar === music.bar ? 'here' : ''}${looped(music, bar) ? ' looped' : ''}`;

/** While the music plays: one thin line that says how far it is, for reading only. */
function Thread({ music, minutes }: { music: Music; minutes?: StageProps['minutes'] }) {
  if (minutes) return <div className="bp-thread"><span className="bp-time"><i style={{ width: `${100 * (1 - minutes.left / minutes.all)}%` }} /></span></div>;
  return (
    <div className="bp-thread" role="img" aria-label={`Bar ${music.bar + 1} of ${music.piece.bars}`}>
      {music.piece.harmony.map((_, i) => <i key={i} className={look(music, i)} />)}
    </div>
  );
}

/** On pause: what is on the stand, and the same line, now high enough for a finger. A tap on it goes to another place. */
function Ledge({ music, title, minutes }: { music: Music; title: string; minutes?: StageProps['minutes'] }) {
  const { piece, bar } = music;
  const left = minutes ? Math.ceil(minutes.left / 60) : 0;
  return (
    <div className="bp-ledge" onClick={(e) => e.stopPropagation()}>
      <b className="bp-what">{title}{minutes && <span>{left ? `${left} ${left === 1 ? 'minute' : 'minutes'} left` : 'The time is up'}</span>}</b>
      {minutes ? (
        <span className="bp-time" role="img" aria-label={`${left} minutes left`}><i style={{ width: `${100 * (1 - minutes.left / minutes.all)}%` }} /></span>
      ) : (
        <div className="barmap bp-bars" role="group" aria-label={`Bar ${bar + 1} of ${piece.bars}`}>
          {piece.harmony.map((_, i) => (
            <button type="button" key={i} aria-label={`Go to bar ${i + 1}`} onClick={() => music.tapBar(i)} className={`${look(music, i)}${i % 4 === 3 ? ' four' : ''}`}><i /></button>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------- the tools ----------

function Tools({ music, tools, panel, onPanel, onLeave }: { music: Music; tools: Tool[]; panel: Panel; onPanel: (panel: Panel) => void; onLeave: () => void }) {
  const { piece, loop, level, levels, view } = music;
  const has = (tool: Tool) => tools.includes(tool);
  if (panel === 'repeat') return <Repeat music={music} onBack={() => onPanel(null)} />;
  if (panel === 'level') {
    return (
      <Choice name="Level" onBack={() => onPanel(null)}>
        {levels.map((l) => <button type="button" key={l.n} aria-pressed={l.n === level} onClick={() => music.setLevel(l.n)}><b>{l.n}</b><small>{l.name}</small></button>)}
      </Choice>
    );
  }
  if (panel === 'hands') {
    const hands = [{ name: 'Both hands', mute: {} }, { name: 'Only the right', mute: { l: true } }, { name: 'Only the left', mute: { r: true } }];
    return (
      <Choice name="The app plays" onBack={() => onPanel(null)}>
        {hands.map((h) => <button type="button" key={h.name} aria-pressed={!!h.mute.l === !!music.mute.l && !!h.mute.r === !!music.mute.r} onClick={() => music.setMute(h.mute)}><b className="words">{h.name}</b></button>)}
      </Choice>
    );
  }
  const now = levels.find((l) => l.n === level);
  const plays = music.mute.l ? 'only the right' : music.mute.r ? 'only the left' : 'both play';
  return (
    <div className={`bp-tools${tools.length > 2 ? ' full' : ''}`}>
      <button type="button" className="bp-tool leave" data-do="leave" aria-label="Leave" onClick={onLeave}><CloseIcon size={30} /></button>
      <div className="bp-tempo" role="group" aria-label="Tempo">
        <button type="button" aria-label="Slower" onClick={() => music.setTempo(music.tempo - 4)}>−</button>
        <span><b>{music.tempo}</b><small>beats a minute</small></span>
        <button type="button" aria-label="Faster" onClick={() => music.setTempo(music.tempo + 4)}>+</button>
      </div>
      {has('repeat') && <button type="button" className="bp-tool" onClick={() => onPanel('repeat')}><b>Repeat</b><small>{!loop ? 'off' : loop.a === 0 && loop.b === piece.bars - 1 ? 'all of it' : `bars ${loop.a + 1}–${loop.b + 1}`}</small></button>}
      {has('level') && <button type="button" className="bp-tool" onClick={() => onPanel('level')}><b>Level {level}</b><small>{now?.name}</small></button>}
      {has('view') && piece.views.length > 1 && (
        <div className="bp-two" role="group" aria-label="What the page shows">
          <button type="button" aria-pressed={view === 'notes'} onClick={() => music.setView('notes')}>Tab</button>
          <button type="button" aria-pressed={view === 'chords'} onClick={() => music.setView('chords')}>Chords</button>
        </div>
      )}
      {has('hands') && <button type="button" className="bp-tool" onClick={() => onPanel('hands')}><b>Hands</b><small>{plays}</small></button>}
      {has('fingers') && <button type="button" className="bp-tool" aria-pressed={panel === 'fingers'} onClick={() => onPanel(panel === 'fingers' ? null : 'fingers')}><b>Fingers</b><small>{panel === 'fingers' ? 'shown' : 'where they go'}</small></button>}
    </div>
  );
}

/** The tools make room for one choice, in the same place. */
function Choice({ name, onBack, children }: { name: string; onBack: () => void; children: ReactNode }) {
  return (
    <div className="bp-tools bp-choice" role="group" aria-label={name}>
      <button type="button" className="bp-tool back" onClick={onBack}><BackIcon size={26} /><b>{name}</b></button>
      {children}
    </div>
  );
}

function Repeat({ music, onBack }: { music: Music; onBack: () => void }) {
  const { piece, loop } = music;
  const last = piece.bars - 1;
  const is = (a: number, b: number) => !!loop && loop.a === a && loop.b === b;
  return (
    <Choice name="Repeat" onBack={onBack}>
      <button type="button" aria-pressed={!loop} onClick={() => music.setLoop(null)}><b className="words">Off</b></button>
      <button type="button" aria-pressed={is(0, last)} onClick={() => music.setLoop({ a: 0, b: last })}><b className="words">All</b></button>
      {partsOf(piece).map((p) => <button type="button" key={p.a} className="blue" aria-pressed={is(p.a, p.b)} aria-label={p.name} onClick={() => music.setLoop({ a: p.a, b: p.b })}><b className="words">{p.a === p.b ? p.a + 1 : `${p.a + 1}–${p.b + 1}`}</b></button>)}
    </Choice>
  );
}
