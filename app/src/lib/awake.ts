// Keeps the screen on while a song is open, the way a music stand does not go dark, and while Claude reads a sheet. And
// what happens when the player puts the app away while something runs.
import { useEffect, useRef } from 'react';

/** Asks the device not to dim while this is wanted. Where that is not possible the screen dims as usual. */
export function useScreenOn(wanted = true) {
  useEffect(() => {
    if (!wanted) return;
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
  }, [wanted]);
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
