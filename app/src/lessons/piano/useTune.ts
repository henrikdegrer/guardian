// Plays the small music of the exercises. The stand has useMusic for whole songs, which always counts in and never changes
// its piece. Here the app plays a bit three times, then only half of it, slower, and all that on one page.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAway } from '../../lib/awake';
import { Band, type Click, type Now } from '../../music/band';
import type { Tune } from './made';

export interface How {
  tempo: number;
  countIn?: boolean;
  click?: Click;
  /** Only the click: the player plays. */
  quiet?: boolean;
  rounds?: number;
}

export interface Player {
  now: Now | null;
  playing: boolean;
  /** The sound of the piano could not be loaded. */
  mute: boolean;
  /** Call it from a tap. `then` comes when the music has ended by itself, not when it was stopped. */
  play: (tune: Tune, how: How, then?: () => void) => void;
  stop: () => void;
  /** One key now. */
  tap: (key: number) => void;
}

export function useTune(): Player {
  const band = useRef<Band | null>(null);
  band.current ??= new Band();
  const run = useRef(0);
  const [now, setNow] = useState<Now | null>(null);
  const [playing, setPlaying] = useState(false);
  const [mute, setMute] = useState(false);
  const stop = useCallback(() => { run.current++; band.current!.stop(); setNow(null); setPlaying(false); }, []);
  useEffect(() => () => band.current!.stop(), []);
  // A call takes the sound, or the app is put away: then nothing may go on unheard.
  useAway(playing, stop);
  const play: Player['play'] = ({ sounds, beats, bars, lead }, { tempo, countIn = false, click, quiet = false, rounds = 1 }, then) => {
    const mine = ++run.current;
    const b = band.current!;
    setMute(false);
    setNow(null);
    setPlaying(true);
    b.onNow = (next) => { setNow(next); if (!next) { setPlaying(false); then?.(); } };
    void b.play({ instrument: 'piano', sounds, beats, tempo, from: 0, to: bars - 1, lead, countIn, click, quiet, rounds }).then((fine) => {
      if (!fine && mine === run.current) { setPlaying(false); setMute(true); }
    });
  };
  return { now, playing, mute, play, stop, tap: (key) => void band.current!.tap('piano', [key]) };
}
