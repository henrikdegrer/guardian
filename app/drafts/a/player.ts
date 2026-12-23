// Playing as this draft needs it: a piece can start as soon as it is opened, and it can start again at another tempo.
import { useEffect, useRef, useState } from 'react';
import { Band } from '../kit/band';
import type { AnyPiece } from '../kit/piece';
import { useMusic, type Music, type Start } from '../kit/useMusic';

export interface Player {
  music: Music;
  /** Playing, or about to: the piano has to be loaded the first time. */
  on: boolean;
  /** It has been played since it was opened. */
  begun: boolean;
  play: () => void;
  pause: () => void;
  /** From the start again, slower or faster by so many beats a minute. */
  again: (by?: number) => void;
}

export function usePlayer(piece: AnyPiece, start: Start, atOnce = false): Player {
  const music = useMusic(piece, start);
  const [asked, setAsked] = useState(atOnce);
  const [begun, setBegun] = useState(atOnce);
  const [next, setNext] = useState<number | null>(null);
  const latest = useRef(music);
  latest.current = music;
  const { playing, tempo } = music;

  // The tap that opened the piece also starts it.
  useEffect(() => { if (atOnce) latest.current.toggle(); }, [atOnce]);
  useEffect(() => { if (playing) setAsked(false); }, [playing]);
  useEffect(() => {
    if (!asked) return;
    const timer = window.setTimeout(() => setAsked(false), 9000); // the sound could not be loaded: the controls come back
    return () => window.clearTimeout(timer);
  }, [asked]);
  // A new tempo has to reach the music before it starts.
  useEffect(() => { if (next !== null && tempo === next) { setNext(null); latest.current.toggle(); } }, [next, tempo]);

  const begin = () => { setAsked(true); setBegun(true); };
  return {
    music,
    on: playing || asked,
    begun,
    play: () => { if (playing) return; begin(); music.toggle(); },
    pause: () => { setAsked(false); music.stop(); },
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
