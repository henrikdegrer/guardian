// The sessions of this week, as words and as dots.
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];
export const word = (n: number) => WORDS[n] ?? String(n);

export const Week = ({ done, goal }: { done: number; goal: number }) => (
  <span className="bp-week" role="img" aria-label={`${done} of ${goal} sessions this week`}>
    {Array.from({ length: Math.max(goal, done) }, (_, i) => <i key={i} className={i < done ? 'on' : ''} />)}
  </span>
);
