// A guided session: which part it is, how long it still takes, and on to the next one.
import { useEffect, useState } from 'react';
import type { Part, Plan } from './plan';

export interface Session {
  plan: Plan;
  part: Part;
  index: number;
  /** Seconds this part has left. It never moves on by itself. */
  left: number;
  /** Whole minutes left in the session. */
  minutesLeft: number;
  next: () => void;
  back: () => void;
  jump: (index: number) => void;
  /** True after the last part. */
  over: boolean;
}

export function useSession(plan: Plan, from = 0): Session {
  const [index, setIndex] = useState(from);
  const [left, setLeft] = useState(plan.parts[Math.min(from, plan.parts.length - 1)].minutes * 60);
  const over = index >= plan.parts.length;
  const part = plan.parts[Math.min(index, plan.parts.length - 1)];
  useEffect(() => {
    if (over) return;
    const timer = window.setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [over, index]);
  const go = (i: number) => {
    const next = Math.max(0, Math.min(plan.parts.length, i));
    setIndex(next);
    if (next < plan.parts.length) setLeft(plan.parts[next].minutes * 60);
  };
  const rest = plan.parts.slice(index + 1).reduce((sum, x) => sum + x.minutes, 0);
  return { plan, part, index, left, over, minutesLeft: Math.ceil(left / 60) + rest, next: () => go(index + 1), back: () => go(index - 1), jump: go };
}

export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
