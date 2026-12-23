// The grey strip above every draft: which draft this is, the way to the others, and dark or light. It is not part of the app.
import { useEffect, useState, type ReactNode } from 'react';

type Look = 'dark' | 'light';
const KEY = 'musicai-drafts.look';
const read = (): Look => { try { return localStorage.getItem(KEY) === 'light' ? 'light' : 'dark'; } catch { return 'dark'; } };

export function Frame({ draft, name, children }: { draft: 'a' | 'b' | 'c'; name: string; children: ReactNode }) {
  const [look, setLook] = useState<Look>(read);
  useEffect(() => {
    document.documentElement.dataset.look = look;
    try { localStorage.setItem(KEY, look); } catch { /* a private window keeps nothing */ }
  }, [look]);
  return (
    <div className="draft">
      <div className="draft-strip">
        <a href="./">All drafts</a>
        <span className="grow"><b>Draft {draft.toUpperCase()}: {name}</b></span>
        <div className="group" role="group" aria-label="Look">
          {(['dark', 'light'] as const).map((l) => <button type="button" key={l} aria-pressed={look === l} onClick={() => setLook(l)}>{l === 'dark' ? 'Dark' : 'Light'}</button>)}
        </div>
        <nav className="group" aria-label="Drafts">
          {(['a', 'b', 'c'] as const).map((d) => <a key={d} href={`${d}.html`} aria-current={d === draft ? 'page' : undefined}>{d.toUpperCase()}</a>)}
        </nav>
      </div>
      <div className="draft-app">{children}</div>
    </div>
  );
}

export const Wordmark = () => <span className="wordmark">Music<b>AI</b></span>;
