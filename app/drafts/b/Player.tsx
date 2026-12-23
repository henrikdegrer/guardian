// The screen with the music: the line, the instrument below it, and the strip. It is the same for a part of the
// practice and for a song. Music always arrives in the same way: its name stands at the mark, then the count, then it runs.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useScreenOn } from '../../src/lib/awake';
import { CheckIcon, CloseIcon, LoopIcon, NextIcon, PlayIcon } from '../kit/icons';
import type { AnyPiece } from '../kit/piece';
import type { PartKind } from '../kit/plan';
import { Choices } from './Choices';
import { Hands, type Hand } from './Hands';
import { Moving } from './Moving';
import { BackSign, MinusSign, MoreSign, PauseSign, PlusSign } from './signs';
import { Field } from './Strip';
import type { Bars } from './unroll';
import { usePlay, type Play, type Setting } from './usePlay';

export interface PlayerProps extends Partial<Setting> {
  /** The part of the practice; songs have none. */
  kind?: PartKind;
  piece: AnyPiece;
  /** Only these bars, and how many times. */
  part?: Bars;
  rounds?: number;
  name: string;
  say: string;
  /** What stands in the upper left corner: what this is, and below it what to think of. */
  corner: [string, string];
  /** The name at the mark: for a moment, then it starts by itself; not at all; or until a tap. */
  rest: 'short' | 'none' | 'long';
  /** What has just gone by. */
  gone?: string;
  /** The part is for this hand alone (piano): the other hand steps back on the staves and on the keys. */
  alone?: Hand;
  /** Stands beside a single chord that does not change. */
  aside?: ReactNode;
  /** The way back to the part before this one. */
  before?: { name: string; go: () => void };
  /** The song that has just ended, to play it again; then the next one waits at the mark. */
  ended?: { name: string; again: () => void; slower: () => void };
  /** The thin line at the top. `share` is how far the music has come, `still` means that nothing plays, and `onBar` is a
      tap on a bar. */
  place: (play: Play, share: number, still: boolean, onBar: (bar: number) => void) => ReactNode;
  /** `played` is false when the music has not begun yet. */
  next: { name: string; go: (played: boolean) => void };
  onEnd: (played: Setting) => void;
  onLeave: () => void;
}

/** From the tap to the first note it never takes longer than this many seconds: one bar with the name, one to count. */
const MOST = 6.8;
/** Long enough to read the name and one line. */
const READ = 2.6;
/** After a pause a second tap on the music does nothing for so many milliseconds. */
const DEAF = 400;

export function Player(props: PlayerProps) {
  const { piece, ended, before } = props;
  const play = usePlay(piece, props);
  const { music, track, base, start: begin } = play;
  const { now, playing } = music;

  // Whether anything was played at all: what is left out is not counted as done.
  const played = useRef(false);
  if (now && !now.counting) played.current = true;

  // ---- arriving: the name stands at the mark, and after a rest the music starts by itself ----
  const [begun, setBegun] = useState(false);
  const resting = !begun && !playing;
  useLayoutEffect(() => { if (playing) setBegun(true); }, [playing]);
  const [held, setHeld] = useState(props.rest === 'long');
  const [more, setMore] = useState(false);
  const start = useCallback(() => { setMore(false); begin(); }, [begin]);
  const waiting = resting && !held && !play.called;
  const bar = (music.piece.beats * 60) / music.tempo;
  const seconds = props.rest === 'none' ? 0 : Math.max(2, Math.min(Math.max(bar, READ), MOST - play.count));
  const [wait] = useState(seconds);
  useEffect(() => {
    if (!waiting) return;
    const timer = window.setTimeout(start, wait * 1000);
    return () => window.clearTimeout(timer);
  }, [waiting, wait, start]);

  const running = playing || play.called;
  const deaf = useRef(0);
  const pause = () => { deaf.current = performance.now() + DEAF; play.pause(); };
  const hold = () => { setHeld(true); if (running) pause(); };
  const toggle = () => { if (running) pause(); else start(); };

  // The end. In a layout effect, so that the line does not run back to its start before the next thing stands there.
  const { finished } = music;
  useLayoutEffect(() => { if (finished) props.onEnd({ level: music.level, tempo: music.tempo, view: music.view }); }, [finished]);
  useScreenOn(running || waiting);

  const keys = useRef(toggle);
  keys.current = waiting ? hold : toggle;
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.target instanceof HTMLInputElement) return;
      e.preventDefault();
      keys.current();
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);

  const tapped = (at: number) => {
    if (waiting) hold();
    else if (running) pause();
    else if (!resting && performance.now() > deaf.current) music.tapBar(at);
  };

  const beat = now && !now.counting ? now.count - 1 : 0;
  const share = resting ? 0 : (track.home(music.bar) + beat / music.piece.beats) / base.piece.bars;
  const chords = music.view === 'chords' && piece.instrument === 'piano';

  return (
    <section className={`screen player${playing ? ' runs' : ''}${chords ? ' by-name' : ''}`} data-now={props.kind} data-playing={playing}>
      <header className="top">
        <p className="corner"><b>{props.corner[0]}</b><small>{props.corner[1]}</small></p>
        {props.place(play, share, !running && !resting, tapped)}
        <button type="button" className="cross" data-do="leave" aria-label="Leave" onClick={props.onLeave}><CloseIcon size={30} /></button>
      </header>

      <Moving
        play={play} resting={resting} alone={props.alone} onTap={tapped}
        gone={props.gone && props.rest !== 'none' && <><CheckIcon size={30} />{props.gone}</>}
        title={props.rest !== 'none' && (
          <>
            <h1>{props.name}</h1>
            <p>{props.say}</p>
            {props.rest === 'short' && <i className="wait" style={{ animationDuration: `${wait}s`, animationPlayState: waiting ? 'running' : 'paused' }} />}
          </>
        )}
      />

      {more
        ? <Choices play={play} piece={piece} whole={!props.part} leaveOut={props.kind && !played.current ? () => props.next.go(false) : undefined} />
        : <Hands music={music} aside={props.aside} alone={props.alone} />}

      {resting && ended ? (
        <div className="dock ended">
          <div className="once">
            <small>{ended.name}</small>
            <Field name="Again" icon={<LoopIcon size={28} />} what="again" onClick={ended.again} />
            <Field name="Slower" icon={<MinusSign />} onClick={ended.slower} />
          </div>
          <Field name={`Next: ${props.name}`} icon={<PlayIcon size={34} />} what="next play" tone="main" onClick={start} />
        </div>
      ) : (
        <div className="dock playing">
          {waiting
            ? <Field name="Pause" icon={<PauseSign size={40} />} what="hold" tone="wide" onClick={hold} />
            : running
              ? <Field name="Pause" icon={<PauseSign size={40} />} what="play" tone="wide" onClick={toggle} />
              : <Field name="Play" icon={<PlayIcon size={40} />} what="play" tone="main" onClick={toggle} />}
          {resting && before
            ? <Field name={before.name} icon={<BackSign />} what="back" onClick={before.go} />
            : <Field name="Back 4 bars" icon={<BackSign />} off={resting} onClick={() => play.back(4)} />}
          <div className="pace">
            <Field name="Slower" icon={<MinusSign />} onClick={() => music.setTempo(music.tempo - 5)} />
            <output aria-label="Beats a minute">{music.tempo}</output>
            <Field name="Faster" icon={<PlusSign />} onClick={() => music.setTempo(music.tempo + 5)} />
          </div>
          <Field name="Repeat" icon={<LoopIcon size={28} />} pressed={!!play.repeat} off={resting || play.called} onClick={() => play.turn()} />
          <Field name="More" icon={<MoreSign />} tone="open" pressed={more} onClick={() => { if (waiting) hold(); else if (running) pause(); setMore(!more); }} />
          {/* While it counts nothing can be passed over: the finger that has just started it is still there. */}
          {resting && !play.called
            ? <Field name="Start now" icon={<PlayIcon size={30} />} what="play" tone={held ? undefined : 'begin'} onClick={start} />
            : <Field name={props.next.name} icon={<NextIcon size={28} />} what="next" off={play.called || !!now?.counting} onClick={() => props.next.go(played.current)} />}
        </div>
      )}
    </section>
  );
}
