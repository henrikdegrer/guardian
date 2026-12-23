import { useEffect, useRef, useState } from 'react';

/** Counts whole seconds down. It goes by the clock, so it is still right after the device was busy. */
export function useCountdown(onEnd: () => void) {
  const [left, setLeft] = useState(0);
  const [running, setRunning] = useState(false);
  const deadline = useRef(0);
  const ended = useRef(onEnd);
  ended.current = onEnd;

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      const next = Math.max(0, Math.ceil((deadline.current - performance.now()) / 1000));
      setLeft(next);
      if (next === 0) {
        setRunning(false);
        ended.current();
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [running]);

  return {
    left,
    running,
    start: (seconds: number) => {
      deadline.current = performance.now() + seconds * 1000;
      setLeft(seconds);
      setRunning(true);
    },
    stop: () => setRunning(false),
  };
}
