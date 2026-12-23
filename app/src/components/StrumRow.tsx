// One bar of strumming as arrows over the counts: down on the beat, up in between, and a faint arrow where the hand
// moves on without touching the strings.
import { countsOf, type Pattern } from '../lib/strum';

const WORDS: Record<string, string> = { D: 'down', d: 'light down', U: 'up', u: 'light up', B: 'bass string', X: 'muted', '-': 'miss' };
const KIND: Record<string, string> = { d: ' soft', u: ' soft', X: ' dull', '-': ' miss' };

interface Props {
  pattern: Pattern;
  /** The mark that sounds. */
  lit?: number;
  large?: boolean;
}

export function StrumRow({ pattern, lit = -1, large = false }: Props) {
  const { marks, beats } = pattern;
  const counts = countsOf(pattern);
  const upBetween = marks.length > beats;
  // What the row says to someone who cannot see it, like "1 down, & miss, 2 down, & up".
  const spoken = [...marks].map((mark, i) => `${counts[i]} ${WORDS[mark]}`).join(', ');
  return (
    <div className={`strum-row${large ? ' large' : ''}`} role="img" aria-label={`${pattern.swing ? 'Shuffle, long-short: ' : ''}${spoken}`}>
      {[...marks].map((mark, i) => {
        const up = mark === 'U' || mark === 'u' || (mark === '-' && upBetween && i % 2 === 1);
        return (
          <span className={`strum-mark${KIND[mark] ?? ''}${i === lit ? ' lit' : ''}`} key={i}>
            <svg viewBox="0 0 24 36" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {mark === 'B' ? <circle cx="12" cy="18" r="5" fill="currentColor" />
                : mark === 'X' ? <path d="M5 11L19 25M19 11L5 25" />
                : up ? <path d="M12 33V4M4 12L12 4L20 12" />
                : <path d="M12 3V32M4 24L12 32L20 24" />}
            </svg>
            <span className="strum-count">{counts[i]}</span>
          </span>
        );
      })}
    </div>
  );
}
