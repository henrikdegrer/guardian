// Everything a playing screen needs: the piece, how it is shown, where the music is, and the controls.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Band, type Click, type Now } from './band';
import type { AnyPiece, Level, Sound, View } from './piece';

export interface Start {
  view?: View;
  level?: number;
  tempo?: number;
  loop?: { a: number; b: number } | null;
  click?: Click | null;
  /** How often a loop goes round, or the whole piece. Without it a loop goes on and the piece is played once. */
  rounds?: number;
  capo?: number;
  /** The shapes of the chords stay on the page while the music plays. */
  fingers?: boolean;
  /** The hand the app leaves to the player (piano). */
  mute?: { l?: boolean; r?: boolean };
}

export interface Music {
  piece: AnyPiece;
  view: View;
  setView: (view: View) => void;
  level: number;
  setLevel: (level: number) => void;
  levels: Level[];
  sounds: Sound[];
  tempo: number;
  setTempo: (tempo: number) => void;
  /** The bars that go round, or null for the whole piece. */
  loop: { a: number; b: number } | null;
  setLoop: (loop: { a: number; b: number } | null) => void;
  /** Whether a tap on a bar marks the loop. */
  marking: boolean;
  setMarking: (on: boolean) => void;
  /** The bar that sounds, or where the music starts. */
  bar: number;
  now: Now | null;
  playing: boolean;
  /** The music has just come to its end by itself. */
  finished: boolean;
  /** The sound could not be loaded, so nothing plays (piano). */
  silent: boolean;
  /** How often the music has gone round since it started, from 0. */
  round: number;
  /** How often it goes round in all. */
  rounds: number;
  click: Click | null;
  setClick: (click: Click | null) => void;
  /** The app is silent, and only the click is heard. */
  quiet: boolean;
  setQuiet: (quiet: boolean) => void;
  /** The fret of the capo; 0 without one. The music sounds that much higher (guitar). */
  capo: number;
  setCapo: (fret: number) => void;
  /** The hand the app leaves to the player (piano). */
  mute: { l?: boolean; r?: boolean };
  setMute: (mute: { l?: boolean; r?: boolean }) => void;
  toggle: () => void;
  stop: () => void;
  /** Starts the music. What is given here counts for this one time. */
  play: (once?: { quiet?: boolean; rounds?: number; click?: Click | null; start?: number }) => void;
  /** Lets the round come to its end and stops there. */
  finish: () => void;
  /** A tap on the music. While it plays: pause. Otherwise the music starts at that bar, or the loop is marked. */
  tapBar: (bar: number) => void;
  /** Stops, and the next start is at this bar. */
  toBar: (bar: number) => void;
  /** The exact place in beats from the start of bar 1; the start of the chosen bar when nothing plays. */
  position: () => number;
  tapNotes: (pitches: number[]) => void;
}

/** What to say then. */
export const SILENT = 'The sound of the piano could not be loaded. Look at your connection and try once more.';

export function useMusic(piece: AnyPiece, start: Start = {}): Music {
  const band = useRef<Band | null>(null);
  if (!band.current) band.current = new Band();
  /** This level, or the nearest easier one that the piece has. */
  const levelOf = (view: View, level = view === 'notes' && piece.instrument === 'piano' ? 3 : 2) => (piece.levels[view].filter(({ n }) => n <= level).at(-1) ?? piece.levels[view][0]).n;
  const [view, setViewState] = useState<View>(start.view && piece.views.includes(start.view) ? start.view : piece.views[0]);
  const [level, setLevelState] = useState(() => levelOf(view, start.level));
  const [tempo, setTempoState] = useState(start.tempo ?? piece.tempo);
  // A stored loop may be from a longer version of the song.
  const given = start.loop && start.loop.a >= 0 && start.loop.a <= start.loop.b && start.loop.b < piece.bars ? start.loop : null;
  const [loop, setLoopState] = useState(given);
  const [marking, setMarking] = useState(false);
  const [cursor, setCursor] = useState(given?.a ?? 0);
  const [now, setNow] = useState<Now | null>(null);
  const [mute, setMuteState] = useState<{ l?: boolean; r?: boolean }>(start.mute ?? {});
  const [finished, setFinished] = useState(false);
  const [silent, setSilent] = useState(false);
  const [click, setClickState] = useState<Click | null>(start.click ?? null);
  const [quiet, setQuietState] = useState(false);
  const [capo, setCapoState] = useState(start.capo ?? 0);
  const [rounds, setRounds] = useState(1);
  const marked = useRef<number | null>(null);

  const stop = useCallback(() => { band.current!.stop(); setNow(null); }, []);
  useEffect(() => {
    const b = band.current!;
    b.onNow = (next) => {
      setNow(next);
      if (next) setCursor(next.bar);
      else { setCursor(loop ? loop.a : 0); setFinished(true); } // it came to its end
    };
  }, [loop, piece]);
  useEffect(() => () => band.current!.stop(), []);
  // When the app is put away or a call takes the sound, the music pauses. So the page never shows music that nobody hears.
  const playing = now !== null;
  useEffect(() => {
    if (!playing) return;
    const away = () => { if (document.hidden) stop(); };
    document.addEventListener('visibilitychange', away);
    window.addEventListener('soundlost', stop);
    return () => { document.removeEventListener('visibilitychange', away); window.removeEventListener('soundlost', stop); };
  }, [playing]);

  const sounds = useMemo(() => piece.sounds(view, level), [piece, view, level]);
  const levels = piece.levels[view];

  const play: Music['play'] = (once = {}) => {
    setFinished(false);
    setSilent(false);
    const beat = 'click' in once ? once.click : click;
    const count = once.rounds ?? start.rounds ?? (loop ? Infinity : 1);
    setRounds(count);
    void band.current!.play({
      instrument: piece.instrument, sounds, beats: piece.beats, tempo, lead: piece.lead, mute,
      // A piece that goes round begins at the bar the player chose, and after that at the first one.
      from: loop ? loop.a : 0, start: once.start ?? (loop ? loop.a : cursor), to: loop ? loop.b : piece.bars - 1, rounds: count,
      click: beat ?? undefined, quiet: once.quiet ?? quiet, capo,
    }).then((fine) => setSilent(!fine));
  };
  const toggle = () => { if (now) { setFinished(false); stop(); } else play(); };

  return {
    piece, view, level, levels, sounds, tempo, loop, marking, now, mute, click, quiet, capo,
    round: now?.round ?? 0,
    rounds,
    bar: cursor,
    playing,
    finished,
    silent,
    setView: (next) => { stop(); setViewState(next); setLevelState(levelOf(next)); },
    setLevel: (next) => { stop(); setLevelState(next); },
    setTempo: (next) => { stop(); setTempoState(Math.max(40, Math.min(220, next))); },
    setLoop: (next) => { stop(); setLoopState(next); marked.current = null; if (next) setCursor(next.a); },
    setMarking: (on) => { stop(); setMarking(on); marked.current = null; },
    setMute: (next) => { stop(); setMuteState(next); },
    setClick: (next) => { stop(); setClickState(next); },
    setQuiet: (next) => { stop(); setQuietState(next); },
    setCapo: (next) => { stop(); setCapoState(Math.max(0, Math.min(7, next))); },
    toggle,
    stop,
    toBar: (bar) => { stop(); setFinished(false); setCursor(bar); },
    play,
    finish: () => { setRounds((now?.round ?? 0) + 1); band.current!.finish(); },
    tapBar: (bar) => {
      setFinished(false);
      if (now) { stop(); return; }
      if (!marking) {
        setCursor(bar);
        if (loop && (bar < loop.a || bar > loop.b)) setLoopState(null);
        return;
      }
      if (marked.current === null) {
        marked.current = bar;
        setLoopState({ a: bar, b: bar });
        setCursor(bar);
      } else {
        const a = Math.min(marked.current, bar);
        setLoopState({ a, b: Math.max(marked.current, bar) });
        setCursor(a);
        marked.current = null;
        setMarking(false);
      }
    },
    position: () => band.current!.position() ?? (cursor === 0 && !loop ? -piece.lead : cursor * piece.beats),
    tapNotes: (pitches) => void band.current!.tap(piece.instrument, piece.instrument === 'guitar' ? pitches.map((midi) => midi + capo) : pitches),
  };
}

/** The piece in parts of four bars, so that a part can be chosen with one tap instead of marking bars. */
export function partsOf(piece: AnyPiece): { name: string; a: number; b: number }[] {
  const size = piece.bars <= 6 ? 2 : 4;
  const out: { name: string; a: number; b: number }[] = [];
  for (let a = 0; a < piece.bars; a += size) {
    // A short rest at the end belongs to the part before it.
    const b = piece.bars - (a + size) < size / 2 ? piece.bars - 1 : a + size - 1;
    out.push({ name: a === b ? `Bar ${a + 1}` : `Bars ${a + 1}\u2013${b + 1}`, a, b });
    if (b === piece.bars - 1) break;
  }
  return out;
}
