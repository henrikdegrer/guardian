// The sessions of this week, in words and as dots.
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];
export const word = (n: number) => WORDS[n] ?? String(n);
const large = (text: string) => text[0].toUpperCase() + text.slice(1);

/** A full week stays full: more sessions only make the number larger. */
export const weekWords = (done: number, goal: number) =>
  (done === 0 ? 'No session yet this week' : done >= goal ? `This week is full: ${word(done)} sessions` : large(`${word(done)} of ${word(goal)} sessions this week`));

/** What the line in the weeks stands for, with the number that can only grow. */
export const fullWords = (weeks: number, goal: number) => (weeks ? `${weeks} ${weeks === 1 ? 'week' : 'weeks'} with ${word(goal)} sessions or more` : `The line is at ${word(goal)} sessions a week.`);

/** The same without the picture, when the last weeks have no session to show. */
export const awayWords = (full: number, any: number, goal: number) => (full ? fullWords(full, goal) : `${any} ${any === 1 ? 'week' : 'weeks'} with a session`);

export const Week = ({ done, goal }: { done: number; goal: number }) => (
  <span className="bp-week" role="img" aria-label={`${done} of ${goal} sessions this week`}>
    {Array.from({ length: Math.max(goal, done) }, (_, i) => <i key={i} className={i < done ? 'on' : ''} />)}
  </span>
);
