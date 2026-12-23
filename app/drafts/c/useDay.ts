// The practice of one day for one instrument: which part is on, what is done, and how much time is left. The time only
// runs while the player practises. Nothing moves on by itself.
import { useEffect, useMemo, useState } from 'react';
import type { Instrument } from '../kit/piece';
import { plans, type Part, type Plan } from '../kit/plan';

export interface Played { part: string; what: string; tempo: number }

export interface Day {
  index: number;
  done: boolean[];
  /** "Only 5 minutes": just the song. */
  short: boolean;
  over: boolean;
  /** Seconds left in the part that is on, and seconds practised so far. */
  left: number;
  spent: number;
  /** Sessions of this week. */
  week: number;
  /** What was played, by the number of the part. */
  played: Record<number, Played>;
}

const fresh = (plan: Plan, week: number): Day => ({
  index: 0, short: false, week, over: false, spent: 0, played: {}, done: plan.parts.map(() => false), left: plan.parts[0].minutes * 60,
});

/** A session counts for the week when something was played, or when at least a minute went into it. */
export const counts = (d: Day) => Object.keys(d.played).length > 0 || d.spent >= 60;

export interface Practice extends Day {
  plan: Plan;
  part: Part;
  /** The part after this one, or null after the last. */
  nextPart: Part | null;
  /** Whole minutes until the end of the session. */
  minutesLeft: number;
  jump: (index: number) => void;
  /** On to the next part. The part that is on gets its tick when it was done, which `played` tells. */
  next: (played: Played | null) => void;
  onlySong: () => void;
  /** After the closing screen: ready for the next time. */
  tidy: () => void;
}

export function useDay(instrument: Instrument, running: boolean): Practice {
  const [days, setDays] = useState<Record<Instrument, Day>>(() => ({
    guitar: fresh(plans.guitar, plans.guitar.week.done),
    piano: fresh(plans.piano, plans.piano.week.done),
  }));
  const plan = plans[instrument];
  const day = days[instrument];

  useEffect(() => {
    if (!running || day.over) return;
    const timer = window.setInterval(() => setDays((all) => {
      const d = all[instrument];
      return { ...all, [instrument]: { ...d, left: Math.max(0, d.left - 1), spent: d.spent + 1 } };
    }), 1000);
    return () => window.clearInterval(timer);
  }, [running, day.over, day.index, instrument]);

  return useMemo(() => {
    const change = (f: (d: Day) => Day) => setDays((all) => ({ ...all, [instrument]: f(all[instrument]) }));
    const songAt = plan.parts.findIndex((p) => p.kind === 'song');
    const last = day.short ? songAt : plan.parts.length - 1;
    const rest = plan.parts.slice(day.index + 1, last + 1).reduce((sum, p) => sum + p.minutes, 0);
    return {
      ...day,
      plan,
      part: plan.parts[day.index],
      nextPart: day.index < last ? plan.parts[day.index + 1] : null,
      minutesLeft: Math.ceil(day.left / 60) + rest,
      jump: (index) => change((d) => (index === d.index && !d.over ? d : { ...d, index, over: false, short: d.short && index === songAt, left: plan.parts[index].minutes * 60 })),
      next: (played) => change((d) => {
        const now = { ...d, done: d.done.map((x, i) => x || (i === d.index && !!played)), played: played?.what ? { ...d.played, [d.index]: played } : d.played };
        return d.index >= last ? { ...now, over: true, week: d.week + (counts(now) ? 1 : 0) } : { ...now, index: d.index + 1, left: plan.parts[d.index + 1].minutes * 60 };
      }),
      onlySong: () => change((d) => ({ ...d, short: true, over: false, index: songAt, left: plan.parts[songAt].minutes * 60 })),
      tidy: () => change((d) => fresh(plan, d.week)),
    };
  }, [day, plan, instrument]);
}
