// Keeps the screen on while a song is open, the way a music stand does not go dark.
import { useEffect } from 'react';

/** Asks the device not to dim while this screen is shown. Where that is not possible the screen dims as usual. */
export function useScreenOn() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let closed = false;
    const ask = async () => {
      if (closed || document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return;
      try {
        const next = await navigator.wakeLock.request('screen');
        if (closed) void next.release().catch(() => {});
        else lock = next;
      } catch {
        // low battery, or the browser said no
      }
    };
    // The device lets go of the lock when the app is put away, so it is asked for again on return.
    const onReturn = () => void ask();
    void ask();
    document.addEventListener('visibilitychange', onReturn);
    return () => {
      closed = true;
      document.removeEventListener('visibilitychange', onReturn);
      void lock?.release().catch(() => {});
    };
  }, []);
}
