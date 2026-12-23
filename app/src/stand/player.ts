// Playing as the stand needs it: a piece can start as soon as it is opened, and it can start again at another tempo.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Band } from '../music/band';
import type { AnyPiece } from '../music/piece';
import { useMusic, type Music, type Start } from '../music/useMusic';
import { DOUBLE_TAP, ignoreNextTap } from '../piano/hooks';

export interface Player {
  music: Music;
  /** Playing, or about to: the piano has to be loaded the first time. */
  on: boolean;
  /** It has been played since it was opened. */
  begun: boolean;
  /** The moment after it was opened, after a pause or the end, in which nothing reacts: a quick tap would press something that has only just appeared. */
  calm: boolean;
  /** From the marked bar, or from the one that is named. */
  play: (bar?: number) => void;
  pause: () => void;
  /** From the start again, slower or faster by so many beats a minute. */
  again: (by?: number) => void;
}

const CALM = 650;

export function usePlayer(piece: AnyPiece, start: Start, atOnce = false): Player {
  const music = useMusic(piece, start);
  const [asked, setAsked] = useState(atOnce);
  const [begun, setBegun] = useState(atOnce);
  /** How long that moment lasts, in milliseconds. 0: it is over. */
  const [calm, setCalm] = useState(atOnce ? 0 : DOUBLE_TAP);
  const [next, setNext] = useState<number | null>(null);
  const latest = useRef(music);
  latest.current = music;
  /** When the page that plays could first be seen. Drawing a long song takes a while, and until then no tap can be meant as a pause. */
  const shown = useRef(0);
  const show = () => { shown.current = Infinity; requestAnimationFrame(() => { shown.current = performance.now(); }); };
  const { playing, finished, tempo } = music;

  // The page that comes after the stand is a list of songs, and a second tap on Leave would open one of them.
  useEffect(() => ignoreNextTap, []);
  // The tap that opened the piece also starts it.
  useEffect(() => { if (atOnce) { show(); latest.current.toggle(); } }, [atOnce]);
  useEffect(() => { if (playing || music.silent) setAsked(false); }, [playing, music.silent]);
  useEffect(() => {
    if (!asked) return;
    // No sound comes, or it takes too long: the controls come back.
    const back = () => setAsked(false);
    const timer = window.setTimeout(back, 9000);
    window.addEventListener('soundlost', back);
    return () => { window.clearTimeout(timer); window.removeEventListener('soundlost', back); };
  }, [asked]);
  useEffect(() => {
    if (!calm) return;
    const timer = window.setTimeout(() => setCalm(0), calm);
    return () => window.clearTimeout(timer);
  }, [calm]);
  useLayoutEffect(() => { if (finished) setCalm(CALM); }, [finished]);
  // A new tempo has to reach the music before it starts.
  useEffect(() => { if (next !== null && tempo === next) { setNext(null); latest.current.toggle(); } }, [next, tempo]);

  const on = playing || asked;
  const begin = () => { if (!on) show(); setAsked(true); setBegun(true); };
  return {
    music,
    on,
    begun,
    calm: calm > 0,
    play: (bar) => { begin(); music.play({ start: bar ?? music.bar }); },
    pause: () => {
      // The second half of a double tap on Play is not meant as a pause.
      if (performance.now() - shown.current < DOUBLE_TAP) return;
      // The last note has been played: the end comes by itself in a moment, and a tap must not turn it into a pause.
      if (playing && !music.now?.counting && music.position() >= ((music.loop?.b ?? piece.bars - 1) + 1) * piece.beats) return;
      setAsked(false);
      music.stop();
      setCalm(CALM);
    },
    again: (by = 0) => {
      begin();
      if (!by) { music.toggle(); return; }
      const wanted = Math.max(40, Math.min(220, tempo + by));
      music.setTempo(wanted);
      setNext(wanted);
    },
  };
}

/** Loads the piano before it is needed. It needs a tap, like every sound on an iPad. */
export const warmUp = () => void new Band().tap('piano', []);
