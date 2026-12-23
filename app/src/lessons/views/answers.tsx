// The ways to answer in a lesson. All of them are one tap, with targets that can be hit with a guitar on the lap.
import { useEffect, useRef } from 'react';
import { CheckIcon } from '../../music/icons';

/** Questions with yes or no. The answers are true, false, or null while a question is open. */
export function Questions({ asks, answers, onAnswer }: { asks: { ask: string; note?: string }[]; answers: (boolean | null)[]; onAnswer: (index: number, yes: boolean) => void }) {
  return (
    <ul className="ls-questions">
      {asks.map(({ ask, note }, i) => (
        <li key={ask}>
          <p id={`ask-${i}`}>{ask}{note && <small>{note}</small>}</p>
          <div role="group" aria-labelledby={`ask-${i}`}>
            <button type="button" aria-pressed={answers[i] === true} onClick={() => onAnswer(i, true)}>{answers[i] === true && <CheckIcon size={26} strokeWidth={2.8} />}Yes</button>
            <button type="button" aria-pressed={answers[i] === false} onClick={() => onAnswer(i, false)}>Not yet</button>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** One question with a few answers side by side. The tap is the answer; there is nothing to confirm. */
export function Choice({ answers }: { answers: { text: string; note?: string; go: () => void }[] }) {
  return (
    <div className="ls-choice">
      {answers.map(({ text, note, go }) => <button type="button" key={text} onClick={go}><b>{text}</b>{note && <span>{note}</span>}</button>)}
    </div>
  );
}

const HIGHEST = 120;

/** A row of numbers to tap, from 0 on. It opens at the number of last time, or where a beginner usually is. */
export function NumberRow({ last, onPick }: { last: number | null; onPick: (n: number) => void }) {
  const row = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = row.current;
    const cell = el?.children[last ?? 14] as HTMLElement | undefined;
    if (el && cell) el.scrollLeft = cell.offsetLeft + cell.offsetWidth / 2 - el.clientWidth / 2;
  }, [last]);
  return (
    <div className="ls-numbers">
      <div ref={row} role="group" aria-label="How many">
        {Array.from({ length: HIGHEST + 1 }, (_, n) => (
          <button type="button" key={n} className={n === last ? 'last' : ''} onClick={() => onPick(n)}>{n}{n === last && <small>last time</small>}</button>
        ))}
      </div>
    </div>
  );
}

/** Five dots for a set of five. */
export const Five = ({ done, good }: { done: number; good?: boolean[] }) => (
  <div className="ls-five" role="img" aria-label={`${done} of 5`}>
    {[0, 1, 2, 3, 4].map((i) => <i key={i} className={i < done ? (good && !good[i] ? 'no' : 'yes') : i === done ? 'now' : ''} />)}
  </div>
);
