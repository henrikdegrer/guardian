// What the exercises of the piano have in common: two answers in the place of the large button, dots for notes, and lights.
import { useEffect, useState, type ReactNode } from 'react';
import type { Sound } from '../../music/piece';
import { useSize } from '../../music/Sheet';
import type { Lit } from './Keys';
import { nameOf } from './made';

/** A place that knows its size. It is measured from its first moment on, so every page of an exercise has one of its own. */
export function Room({ name = 'pl-box', children }: { name?: string; children: (width: number, height: number) => ReactNode }) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  return <div className={name} ref={ref}>{width > 0 && height > 0 && children(width, height)}</div>;
}

/** The answers stand where the large button is on the other pages. The page above them stays as it was. */
export const Answers = ({ answers, names = false }: { answers: { text: string; go: () => void }[]; names?: boolean }) => (
  <div className={`ls-choice pl-answers${names ? ' names' : ''}`}>
    {answers.map(({ text, go }) => <button type="button" key={text} onClick={go}><b>{text}</b></button>)}
  </div>
);

/** One dot for every note, a little apart from bar to bar. The one that sounds is lit. `names`: the key of the piece, when the notes show what they are called. */
export function Dots({ notes, lit, names, width }: { notes: Sound[]; lit?: string; names?: string; width: number }) {
  const bars = [...new Set(notes.map((note) => note.bar))];
  const size = Math.min(76, (width - 30 * (bars.length - 1) - 10 * (notes.length - bars.length)) / notes.length);
  return (
    <div className="pl-dots" role="img" aria-label={names ? notes.map((note) => nameOf(note.pitches[0], names)).join(', ') : `${notes.length} ${notes.length === 1 ? 'note' : 'notes'}`}>
      {bars.map((bar) => (
        <span key={bar}>
          {notes.filter((note) => note.bar === bar).map((note) => <i key={note.id} className={note.id === lit ? note.hand : ''} style={{ width: size, height: size }}>{names && nameOf(note.pitches[0], names)}</i>)}
        </span>
      ))}
    </div>
  );
}

/** The keys of some notes with their fingers. */
export const litBy = (notes: Sound[]): Lit => new Map(notes.flatMap((note) => note.pitches.map((key, i) => [key, { hand: note.hand ?? 'r', finger: note.fingers?.[i] }] as const)));

/** The note that sounds. When it is the same key as before, it is dark for a moment, or nobody would see that it was struck again. */
export function useStruck(note: Sound | undefined): Sound | undefined {
  const [dark, setDark] = useState<string>();
  const [before, setBefore] = useState(note);
  if (note?.id !== before?.id || note?.bar !== before?.bar) {
    setBefore(note);
    setDark(note && before && note.pitches[0] === before.pitches[0] ? note.id : undefined);
  }
  useEffect(() => {
    if (!dark) return;
    const timer = window.setTimeout(() => setDark(undefined), 90);
    return () => window.clearTimeout(timer);
  }, [dark]);
  return note && note.id === dark ? undefined : note;
}

export const NUMBERS = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export const inWords = (n: number) => NUMBERS[n] ?? String(n);
