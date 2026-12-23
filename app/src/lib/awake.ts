// Keeps the screen on during a session and while a song is on the stand, the way a music stand does not go dark, and
// while Claude reads a sheet. And what happens when the player puts the app away while something runs.
import { useEffect, useRef, useState } from 'react';

/** After half an hour without a touch nobody is there any more. */
const GONE = 30 * 60_000;

/**
 * Asks the device not to dim while this is wanted. Where that is not possible the screen dims as usual, and also when
 * nobody has touched it for a long time. While something is busy, music or a read, that does not count.
 */
export function useScreenOn(wanted: boolean, busy = false) {
  const [gone, setGone] = useState(false);
  useEffect(() => {
    setGone(false);
    if (!wanted || busy) return;
    let timer = 0;
    const here = () => { setGone(false); window.clearTimeout(timer); timer = window.setTimeout(() => setGone(true), GONE); };
    here();
    window.addEventListener('pointerdown', here);
    window.addEventListener('keydown', here);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', here);
      window.removeEventListener('keydown', here);
    };
  }, [wanted, busy]);

  const on = wanted && !gone;
  useEffect(() => {
    if (!on) return;
    let lock: WakeLockSentinel | null = null;
    let closed = false;
    const ask = async () => {
      if (closed || document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return;
      try {
        const next = await navigator.wakeLock.request('screen');
        if (closed) void next.release().catch(() => {});
        else lock = next;
      } catch {
        // Safari says no until the player has touched the screen, so the next tap asks again. It also says no when the battery is low.
        if (!closed) document.addEventListener('click', again, { once: true });
      }
    };
    const again = () => void ask();
    void ask();
    // The device lets go of the lock when the app is put away, so it is asked for again on return.
    document.addEventListener('visibilitychange', again);
    return () => {
      closed = true;
      document.removeEventListener('visibilitychange', again);
      document.removeEventListener('click', again);
      void lock?.release().catch(() => {});
    };
  }, [on]);
}

/** Stops what runs when the app is put away or the device takes the sound, for a call or a timer. Otherwise a minute would go on unheard. */
export function useAway(running: boolean, stop: () => void) {
  const latest = useRef(stop);
  latest.current = stop;
  useEffect(() => {
    if (!running) return;
    const hidden = () => { if (document.visibilityState === 'hidden') latest.current(); };
    const lost = () => latest.current();
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('soundlost', lost);
    return () => {
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('soundlost', lost);
    };
  }, [running]);
}
