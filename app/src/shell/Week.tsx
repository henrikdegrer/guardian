// The sessions of this week, in words and as dots.
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];
export const word = (n: number) => WORDS[n] ?? String(n);
const large = (text: string) => text[0].toUpperCase() + text.slice(1);

export const weekWords = (done: number, goal: number) =>
  (done === 0 ? 'No session yet this week' : large(done > goal ? `${word(done)} sessions this week` : `${word(done)} of ${word(goal)} sessions this week`));

export const Week = ({ done, goal }: { done: number; goal: number }) => (
  <span className="bp-week" role="img" aria-label={`${done} of ${goal} sessions this week`}>
    {Array.from({ length: Math.max(goal, done) }, (_, i) => <i key={i} className={i < done ? 'on' : ''} />)}
  </span>
);
