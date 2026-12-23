// Everything the player needs: what stands on the line, where the music is, and the controls. It does what the kit's
// useMusic does, and it does not stop for a new tempo or for a repeat: both take hold at a bar line, without a new count.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { timeOf } from '../../src/lib/strum';
import type { AnyPiece, Sound, View } from '../kit/piece';
import { partsOf, type Music } from '../kit/useMusic';
import { fingered } from './fingers';
import { Stage, type Moment, type Score } from './stage';
import { partTrack, roundTrack, wholeTrack, type Bars, type Track } from './unroll';

export interface Setting { view: View; level: number; tempo: number }
export interface PlayStart extends Partial<Setting> { /** Only these bars, so many times. */ part?: Bars; rounds?: number }

export interface Play {
  music: Music;
  /** What stands on the line, and what stood there without a repeat. */
  track: Track;
  base: Track;
  /** The bars that go round, as bars of the piece. */
  repeat: Bars | null;
  /** Lets a part go round, or none. Without a part: the one that sounds. */
  turn: (part?: Bars | null) => void;
  start: () => void;
  pause: () => void;
  /** Back by some bars, with a count when the music runs. */
  back: (bars: number) => void;
  /** The music has been called for and may still be loading. */
  called: boolean;
  /** Grows with every start, also when the music starts over while it runs. */
  runs: number;
  /** The bar where this run began, as long as nothing after it has sounded. */
  first: number | null;
  /** Seconds the count-in takes. */
  count: number;
  /** The exact place in the music, in beats, or null when nothing plays. */
  clock: () => number | null;
}

/** The hands need a moment from the screen to the instrument: one bar, or two when a bar is short. */
const barsToCount = (beats: number, tempo: number) => { const bar = (beats * 60) / tempo; return bar >= 2.2 ? 1 : 2 * Math.ceil(2.2 / bar / 2); };
/** Taps on Slower and Faster are gathered for so long. */
const GATHER = 1000;

export function usePlay(given: AnyPiece, begin: PlayStart = {}): Play {
  const piece = useMemo(() => fingered(given), [given]);
  const first = (view: View) => (view === 'notes' ? (piece.instrument === 'piano' ? 3 : 2) : 2);
  const [base] = useState(() => (begin.part ? partTrack(piece, begin.part, begin.rounds ?? 1) : wholeTrack(piece)));
  const [track, setTrack] = useState(base);
  const [set, setSet] = useState<Setting>(() => {
    const view = begin.view && piece.views.includes(begin.view) ? begin.view : piece.views[0];
    return { view, level: begin.level ?? first(view), tempo: begin.tempo ?? piece.tempo };
  });
  const [mute, setMute] = useState<Music['mute']>({});
  const [bar, setBar] = useState(0);
  const [now, setNow] = useState<Moment | null>(null);
  const [called, setCalled] = useState(false);
  const [finished, setFinished] = useState(false);
  const [runs, setRuns] = useState(0);
  const { view, level, tempo } = set;
  const line = track.piece;
  const sounds = useMemo(() => line.sounds(view, level), [line, view, level]);
  const score = useMemo((): Score => {
    // Where the hand moves on without touching the strings the arrow lights up too.
    const missed = line.instrument === 'guitar' && view === 'chords' ? line.harmony.flatMap((_, b): Sound[] => {
      const pattern = line.strum(level, b);
      return [...pattern.marks].flatMap((mark, i) => (mark === '-' ? [{ id: `s${b}-${i}`, at: b * line.beats + timeOf(pattern, i), beats: 0, bar: b, pitches: [], strum: true }] : []));
    }) : [];
    return { instrument: line.instrument, beats: line.beats, bars: line.bars, sounds: [...sounds, ...missed] };
  }, [line, view, level, sounds]);

  const stage = useRef<Stage | null>(null);
  stage.current ??= new Stage();
  const playing = now !== null;
  /** What the timers and the clock need of the last drawing. */
  const latest = useRef({ set, score, track, bar, now, mute });
  latest.current = { set, score, track, bar, now, mute };

  useEffect(() => {
    const s = stage.current!;
    s.onNow = (next) => {
      setNow(next);
      if (next) setBar(next.bar);
      else { setBar(0); setFinished(true); }
    };
    return () => { window.clearTimeout(gathering.current); s.stop(); };
  }, []);

  const gathering = useRef(0);
  const pause = useCallback(() => { window.clearTimeout(gathering.current); stage.current!.stop(); setNow(null); setCalled(false); }, []);
  const start = useCallback(() => {
    const { set: { tempo: speed }, score: what, track: { round }, bar: at, mute: off } = latest.current;
    window.clearTimeout(gathering.current);
    setFinished(false);
    setCalled(true);
    setRuns((n) => n + 1);
    void stage.current!.play(what, { bar: at, count: barsToCount(what.beats, speed), tempo: speed, turn: round && { from: round.from, to: round.to }, mute: off }).then((ok) => { if (!ok) setCalled(false); });
  }, []);
  useEffect(() => { if (playing) setCalled(false); }, [playing]);

  // The line has been written anew while the music runs: the clock goes on at the same place of the new one.
  const before = useRef(track);
  useLayoutEffect(() => {
    const was = before.current;
    before.current = track;
    if (was !== track && playing) stage.current!.change(score, track.round && { from: track.round.from, to: track.round.to }, (b) => track.away(was.home(b)));
  }, [track]);

  const show = (next: Track, to = next.away(track.home(bar))) => { setTrack(next); setBar(to); };
  const turn = (part?: Bars | null) => {
    if (part === null || (part === undefined && track.round)) { show(base); return; }
    // A bar that is fixed already cannot be changed any more, so the part is the one that bar belongs to.
    const here = track.home((playing ? stage.current!.heading() : null) ?? bar);
    const source = base.source(here);
    const bars = part ?? begin.part ?? partsOf(piece).find((p) => source >= p.a && source <= p.b) ?? { a: 0, b: piece.bars - 1 };
    const inside = source >= bars.a && source <= bars.b;
    const next = roundTrack(piece, base, { a: bars.a, b: bars.b }, inside ? here - (source - bars.a) : bars.a);
    show(next, inside ? undefined : bars.a);
  };

  const setTempo = (wanted: number) => {
    const speed = Math.max(40, Math.min(200, wanted));
    setSet((s) => ({ ...s, tempo: speed }));
    if (!playing && !called) return;
    window.clearTimeout(gathering.current);
    gathering.current = window.setTimeout(() => {
      // In the count there is no music to break off: it is counted anew in the new tempo.
      if (latest.current.now?.counting) start();
      else stage.current!.setTempo(latest.current.set.tempo);
    }, GATHER);
  };

  const back = (bars: number) => {
    const to = Math.max(0, bar - bars);
    latest.current.bar = to;
    setBar(to);
    if (playing || called) { stage.current!.stop(); start(); }
  };

  const music: Music = {
    piece: line, view, level, levels: piece.levels[view], sounds, tempo, now, mute, bar, playing, finished,
    // The repeat is written out on the line, so for the pictures of the instrument there is none.
    loop: null, setLoop: () => {}, marking: false, setMarking: () => {},
    setView: (next) => { pause(); setSet((s) => ({ ...s, view: next, level: first(next) })); },
    setLevel: (next) => { pause(); setSet((s) => ({ ...s, level: next })); },
    setTempo,
    setMute: (next) => { pause(); setMute(next); },
    toggle: () => { if (playing || called) pause(); else start(); },
    stop: pause,
    tapBar: (to) => {
      if (playing || called) { pause(); return; }
      setFinished(false);
      // A bar outside the part that goes round ends the repeat.
      const { round } = track;
      if (round && (to < round.first || to >= round.last)) { setTrack(base); setBar(track.home(to)); }
      else setBar(to);
    },
    position: () => stage.current!.position() ?? (bar === 0 ? -line.lead : bar * line.beats),
    tapNotes: (pitches) => stage.current!.tap(piece.instrument, pitches),
  };
  return { music, track, base, repeat: track.round?.part ?? null, turn, start, pause, back, called, runs, first: now?.first ?? null, count: (barsToCount(line.beats, tempo) * line.beats * 60) / tempo, clock: () => stage.current!.position() };
}
