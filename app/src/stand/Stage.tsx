// The stand: a page of music, below it a thin line that shows how far the music is, and nothing else. A tap anywhere
// pauses. Then the page steps back a little, and the tools lie below it.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useScreenOn } from '../lib/awake';
import { shownName, useShown } from '../lib/shown';
import { PlayIcon, CloseIcon, BackIcon, FullIcon, NoteIcon } from '../music/icons';
import { FixStand } from '../piano/FixStand';
import { canFix } from '../piano/stand';
import { Full } from './Full';
import { PauseSign, Thread, look } from './Thread';
import { useSize } from '../music/Sheet';
import { SILENT, partsOf, type Music } from '../music/useMusic';
import { About } from './About';
import { BigPage, type Size } from './BigPage';
import type { Fit } from './fit';
import { Hands } from './Hands';
import type { Player } from './player';
import { loadSize, saveSize } from './size';

export type Tool = 'repeat' | 'level' | 'view' | 'hands' | 'fingers' | 'about';
type Panel = null | Exclude<Tool, 'view' | 'fingers'>;

export interface StageProps {
  player: Player;
  /** What is on the stand, said on pause. */
  title: string;
  tools: Tool[];
  onLeave: () => void;
  /** The way on: the next song. */
  next: { kind: string; name: string; go: () => void };
  /** It is offered at the end, and on every pause when the music goes round and has no end. */
  nextOnPause?: boolean;
  /** Piano: the only hand that is to be played. */
  hand?: 'l' | 'r';
  /** Only for a song of the player's own. It is asked once before. */
  onDelete?: () => void;
}

/** Free space above the page and below it while the music plays, and what lies below it on pause besides the tools. */
const TOP = 12;
const LEDGE = 56;
const LEDGE_UP = 76;
/** That a tap pauses is said once, during the first count-in. */
let saidOnce = false;
/** What the marks on the neck and on the keys mean. At the piano a ring comes only when the hand moves, and the keys of the hand that the player plays are never full. */
const SIGNS = { neck: 'Full is now, a ring comes next. ', keys: 'Full is now. A ring shows where the hand goes next. ', own: 'A ring shows where the hand goes next. ' };

/** What a page-turner pedal and a keyboard send. */
const FORWARD = ['PageDown', 'ArrowRight', 'ArrowDown', ' ', 'Enter'];
const BACK = ['PageUp', 'ArrowLeft', 'ArrowUp'];

export function Stage({ player, title, tools, onLeave, next, nextOnPause = false, hand, onDelete }: StageProps) {
  const { music, on, begun, calm } = player;
  const [ref, { height }] = useSize<HTMLElement>();
  const [strip, { height: tall }] = useSize<HTMLDivElement>();
  const [panel, setPanel] = useState<Panel>(null);
  const [full, setFull] = useState(false);
  /** The size the player wants for every song, and the one that this page has. */
  const { instrument } = music.piece;
  const [smaller, setSmaller] = useState(() => loadSize(instrument));
  const [size, setSize] = useState<Size>({ step: 0, last: true });
  const resize = (steps: number) => { saveSize(instrument, steps); setSmaller(steps); };
  /** Piano: one bar is being repaired on a page of its own. */
  const [fixing, setFixing] = useState(false);
  // Also for the full screen, which lies on top of this.
  useScreenOn(true, on);
  const counting = on && !!music.now?.counting;
  const [saying, setSaying] = useState(false);
  useEffect(() => { if (counting && !saidOnce) { saidOnce = true; setSaying(true); } else if (!counting) setSaying(false); }, [counting]);
  const ended = music.finished && !on;

  const under = tall + LEDGE_UP;
  const page = Math.max(1, height - TOP - LEDGE);
  const share = height && tall ? (height - TOP - under) / page : 1;
  const play = () => { setPanel(null); player.play(); };
  const about = panel === 'about' && !on;
  const { piece, view, loop, bar } = music;

  const fit = useRef<Fit | null>(null);
  /** The fingers stay on the page while the music plays: the keys or the neck below the notes, or on the guitar the shapes below
   * the names of the chords. A short song shows these anyway, and then there is nothing to ask for. */
  const [shown, setShown] = useShown(instrument);
  const shapes = instrument === 'guitar' && view === 'chords';
  const [pictured, setPictured] = useState(false);
  const useful = shapes && pictured ? tools.filter((tool) => tool !== 'fingers') : tools;
  const fingers = shown && useful.includes('fingers');
  const below = fingers && !shapes;
  /** To the start of the row, or of the one before it when the music is there already. */
  const back = () => {
    const first = loop?.a ?? 0;
    const each = fit.current?.perRow ?? 4;
    const start = first + Math.floor((bar - first) / each) * each;
    const to = bar === start && (!on || counting) ? Math.max(first, start - each) : start;
    if (on) player.play(to); else music.toBar(to);
  };
  const forward = () => { if (on) player.pause(); else if (ended) next.go(); else play(); };
  const latest = useRef({ back, forward, calm });
  latest.current = { back, forward, calm };
  useEffect(() => {
    if (full) return;
    // Who goes from button to button with the Tab key presses the button with Enter. For everyone else it is the pedal.
    let tabbed = false;
    const touch = () => { tabbed = false; };
    const press = (e: KeyboardEvent) => {
      if (e.key === 'Tab') tabbed = true;
      const by = FORWARD.includes(e.key) ? 'forward' : BACK.includes(e.key) ? 'back' : null;
      if (!by || (tabbed && (e.key === ' ' || e.key === 'Enter'))) return;
      e.preventDefault();
      if (!e.repeat && !latest.current.calm) latest.current[by]();
    };
    window.addEventListener('keydown', press);
    window.addEventListener('pointerdown', touch);
    return () => { window.removeEventListener('keydown', press); window.removeEventListener('pointerdown', touch); };
  }, [full]);

  if (full) return <Full player={player} title={title} hand={hand} onClose={() => setFull(false)} />;
  if (fixing && piece.instrument === 'piano') return <FixStand song={piece.song} level={music.level} bar={music.bar} tempo={music.tempo} onClose={() => setFixing(false)} />;
  return (
    <section className={`bp-stage${on ? ' on' : ' off'}${about ? ' covered' : ''}`} ref={ref} data-playing={music.playing} inert={calm} onPointerUp={on ? player.pause : undefined}
      style={{ '--share': share.toFixed(4), '--under': `${under}px` } as CSSProperties}>
      <div className="bp-paper" data-below={below ? instrument : undefined}>
        <BigPage music={music} numbers taps={!on} hand={hand} shapes={fingers && shapes} fingers={fingers} low={below} onFit={(now) => { fit.current = now; setPictured(now.picture > 0 && !now.asked); }} smaller={smaller} onSize={setSize} />
        {below && <Hands music={music} hand={hand} taps={!on} />}
      </div>
      {about && <div className="bp-help"><About music={music} onBar={(at) => { music.tapBar(at); setPanel(null); }} onDelete={onDelete} /></div>}

      {on && (saying ? <p className="bp-saying">{below && SIGNS[instrument === 'guitar' ? 'neck' : !music.mute.l === !music.mute.r ? 'keys' : 'own']}A tap anywhere pauses.</p> : <Thread music={music} />)}
      {on && <PauseSign onPause={player.pause} />}
      {music.silent && !on && <div className="bp-trouble" role="alert"><p>{SILENT}</p></div>}

      <div className="bp-desk" inert={on}>
        <Ledge music={music} title={title} onFull={() => setFull(true)} onFix={() => setFixing(true)} size={size} onSize={resize} about={tools.includes('about') ? about : undefined} onAbout={() => setPanel(about ? null : 'about')} />
        <div className={`bp-strip${ended ? ' ended' : ''}`} ref={strip}>
          {ended ? (
            <>
              <button type="button" className="bp-tool alone" data-do="leave" aria-label="Leave" onClick={onLeave}><CloseIcon size={30} /></button>
              <button type="button" className="bp-side" onClick={() => player.again(-8)}><b>Slower</b><small>{Math.max(40, music.tempo - 8)} beats a minute</small></button>
              <button type="button" className="bp-side" data-do="again" onClick={() => player.again()}><b>Again</b><small>{music.tempo} beats a minute</small></button>
              <button type="button" className={`bp-go wide${next.name.length > 24 ? ' long' : ''}`} data-do="next" onClick={next.go}><small>{next.kind}</small><b>{next.name}</b></button>
            </>
          ) : (
            <>
              <Tools music={music} tools={useful} panel={panel} onPanel={setPanel} onLeave={onLeave} fingers={fingers} onFingers={setShown} />
              {nextOnPause && <button type="button" className="bp-side next" data-do="next" aria-label={`${next.kind}: ${next.name}`} onClick={next.go}><b>{next.kind}</b></button>}
              <button type="button" className="bp-go" data-do="play" onClick={play}><PlayIcon size={34} /><b>{begun ? 'Go on' : 'Play'}</b></button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

/** On pause: what is on the stand, and the line of bars, now high enough for a finger. A tap on it goes to another place. */
interface LedgeProps { music: Music; title: string; onFull: () => void; onFix: () => void; size: Size; onSize: (steps: number) => void; about?: boolean; onAbout: () => void }
function Ledge({ music, title, onFull, onFix, size, onSize, about, onAbout }: LedgeProps) {
  const { piece, bar } = music;
  return (
    <div className="bp-ledge">
      <b className="bp-what"><i>{title}</i>{music.capo > 0 && <span>capo on fret {music.capo}</span>}</b>
      {about !== undefined && <button type="button" className="bp-more about" data-do="about" aria-pressed={about} onClick={onAbout}>About</button>}
      <div className={`barmap bp-bars${piece.bars > 40 ? ' many' : ''}`} role="group" aria-label={`Bar ${bar + 1} of ${piece.bars}`}>
        {piece.harmony.map((_, i) => (
          <button type="button" key={i} aria-label={`Go to bar ${i + 1}`} onClick={() => music.tapBar(i)} className={`${look(music, i)}${i % 4 === 3 ? ' four' : ''}`}><i /></button>
        ))}
      </div>
      {piece.instrument === 'piano' && canFix(piece.song, music.level, bar) && <button type="button" className="bp-more p-fix" data-do="fix" onClick={onFix}>{/* What was read wrongly from a sheet is not repaired there. */}{piece.song.addedAt ? 'Practise' : 'Fix'} bar {bar + 1}</button>}
      {(size.step > 0 || !size.last) && (
        <div className="bp-size" role="group" aria-label="Size of the music">
          <button type="button" data-do="smaller" aria-label="Smaller, more bars" disabled={size.last} onClick={() => onSize(size.step + 1)}><NoteIcon size={20} /></button>
          <button type="button" data-do="larger" aria-label="Larger" disabled={size.step === 0} onClick={() => onSize(size.step - 1)}><NoteIcon size={34} /></button>
        </div>
      )}
      <button type="button" className="bp-more" data-do="full" aria-label="Full screen" onClick={onFull}><FullIcon size={24} /><span>Full screen</span></button>
    </div>
  );
}

// ---------- the tools ----------

function Tools({ music, tools, panel, onPanel, onLeave, fingers, onFingers }: { music: Music; tools: Tool[]; panel: Panel; onPanel: (panel: Panel) => void; onLeave: () => void; fingers: boolean; onFingers: (on: boolean) => void }) {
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
      {has('fingers') && <button type="button" className="bp-tool" data-do="fingers" aria-pressed={fingers} onClick={() => onFingers(!fingers)}><b>{shownName(piece.instrument, view)}</b><small>{fingers ? 'shown' : 'hidden'}</small></button>}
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
  const parts = partsOf(piece);
  const is = (a: number, b: number) => !!loop && loop.a === a && loop.b === b;
  return (
    <Choice name="Repeat" onBack={onBack}>
      <button type="button" aria-pressed={!loop} onClick={() => music.setLoop(null)}><b className="words">Off</b></button>
      <button type="button" aria-pressed={is(0, last)} onClick={() => music.setLoop({ a: 0, b: last })}><b className="words">All</b></button>
      {parts.length > 1 && parts.map((p) => <button type="button" key={p.a} aria-pressed={is(p.a, p.b)} aria-label={p.name} onClick={() => music.setLoop({ a: p.a, b: p.b })}><b className="words">{p.a === p.b ? p.a + 1 : `${p.a + 1}–${p.b + 1}`}</b></button>)}
    </Choice>
  );
}
