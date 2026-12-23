// Playing as the stand needs it: a piece can start as soon as it is opened, and it can start again at another tempo.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Band } from '../music/band';
import type { AnyPiece } from '../music/piece';
import { useMusic, type Music, type Start } from '../music/useMusic';

export interface Player {
  music: Music;
  /** Playing, or about to: the piano has to be loaded the first time. */
  on: boolean;
  /** It has been played since it was opened. */
  begun: boolean;
  /** The moment after a pause or the end, in which nothing reacts: a quick tap would press something that has only just appeared. */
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
  const [calm, setCalm] = useState(false);
  const [next, setNext] = useState<number | null>(null);
  const latest = useRef(music);
  latest.current = music;
  const { playing, finished, tempo } = music;

  // The tap that opened the piece also starts it.
  useEffect(() => { if (atOnce) latest.current.toggle(); }, [atOnce]);
  useEffect(() => { if (playing) setAsked(false); }, [playing]);
  useEffect(() => {
    if (!asked) return;
    const timer = window.setTimeout(() => setAsked(false), 9000); // the sound could not be loaded: the controls come back
    return () => window.clearTimeout(timer);
  }, [asked]);
  useEffect(() => {
    if (!calm) return;
    const timer = window.setTimeout(() => setCalm(false), CALM);
    return () => window.clearTimeout(timer);
  }, [calm]);
  useLayoutEffect(() => { if (finished) setCalm(true); }, [finished]);
  // A new tempo has to reach the music before it starts.
  useEffect(() => { if (next !== null && tempo === next) { setNext(null); latest.current.toggle(); } }, [next, tempo]);

  const begin = () => { setAsked(true); setBegun(true); };
  return {
    music,
    on: playing || asked,
    begun,
    calm,
    play: (bar) => { begin(); music.play({ start: bar ?? music.bar }); },
    pause: () => {
      // The last note has been played: the end comes by itself in a moment, and a tap must not turn it into a pause.
      if (playing && !music.now?.counting && music.position() >= ((music.loop?.b ?? piece.bars - 1) + 1) * piece.beats) return;
      setAsked(false);
      music.stop();
      setCalm(true);
    },
    again: (by = 0) => {
      begin();
      if (!by) { music.toggle(); return; }
      const wanted = Math.max(40, Math.min(200, tempo + by));
      music.setTempo(wanted);
      setNext(wanted);
    },
  };
}

/** Loads the piano before it is needed. It needs a tap, like every sound on an iPad. */
export const warmUp = () => void new Band().tap('piano', []);
