// The ways to answer in a lesson. All of them are one tap, with targets that can be hit with a guitar on the lap or from the piano.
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

/** The numbers from 0 to 69 on one page, ten in a row. The number of last time has a frame. */
export function NumberRow({ last, onPick, look = '' }: { last: number | null; onPick: (n: number) => void; look?: string }) {
  // Who gets close to the end sees the numbers after it.
  const from = last !== null && last > 55 ? 40 : 0;
  return (
    <div className={`ls-numbers ${look}`} role="group" aria-label="How many">
      {Array.from({ length: 70 }, (_, i) => from + i).map((n) => <button type="button" key={n} className={n === last ? 'last' : ''} onClick={() => onPick(n)}>{n}</button>)}
    </div>
  );
}

/** Five dots for a set of five. */
export const Five = ({ done, good }: { done: number; good?: boolean[] }) => (
  <div className="ls-five" role="img" aria-label={`${done} of 5`}>
    {[0, 1, 2, 3, 4].map((i) => <i key={i} className={i < done ? (good && !good[i] ? 'no' : 'yes') : i === done ? 'now' : ''} />)}
  </div>
);

/** How a number compares with the one before. It never sounds like a reproach: some days are slower, and hands get tired. */
export function compared(n: number, before: { n: number; today: boolean } | null): string {
  if (!before) return 'That is your first number.';
  const { today } = before;
  const then = today ? 'a moment ago' : 'last time';
  return n > before.n ? `${n - before.n} more than ${then}.` : n === before.n ? `The same as ${then}.` : today ? `A moment ago it was ${before.n}. Hands get tired.` : `Last time it was ${before.n}. Some days are slower.`;
}
