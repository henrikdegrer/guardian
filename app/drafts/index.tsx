// The first page of the drafts: three layouts side by side, in plain words, to choose from.
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './kit/theme.css';
import './index.css';
import { Wordmark } from './kit/Frame';
import { NextIcon } from './kit/icons';
import { drafts } from './drafts';

type Look = 'dark' | 'light';
const KEY = 'musicai-drafts.look';

function Overview() {
  const [look, setLook] = useState<Look>(() => { try { return localStorage.getItem(KEY) === 'light' ? 'light' : 'dark'; } catch { return 'dark'; } });
  useEffect(() => {
    document.documentElement.dataset.look = look;
    try { localStorage.setItem(KEY, look); } catch { /* a private window keeps nothing */ }
  }, [look]);
  return (
    <main className="overview">
      <header>
        <div>
          <h1><Wordmark /> in three layouts</h1>
          <p className="muted">All three have the same songs, the same lessons and the same sound, for guitar and for piano. Only the layout differs. A is chosen and becomes the app. B and C stay here to compare.</p>
        </div>
        <div className="seg" role="group" aria-label="Look">
          {(['dark', 'light'] as const).map((l) => <button type="button" key={l} aria-pressed={look === l} onClick={() => setLook(l)}>{l === 'dark' ? 'Dark' : 'Light'}</button>)}
        </div>
      </header>
      <ol className="choices">
        {drafts.map((d) => (
          <li key={d.id}>
            <a href={`${d.id}.html`}>
              <img src={`pictures/${d.id}-${look}.jpg`} alt="" width="688" height="496" />
              <h2><span className="letter">{d.id.toUpperCase()}</span>{d.name}{d.chosen && <small>Chosen</small>}</h2>
              <p>{d.what}</p>
              <dl>
                <dt>Strong</dt><dd>{d.strong}</dd>
                <dt>Weak</dt><dd>{d.weak}</dd>
              </dl>
              <span className={`btn${d.chosen ? ' main' : ''}`}>Open draft {d.id.toUpperCase()} <NextIcon size={20} /></span>
            </a>
          </li>
        ))}
      </ol>
      <footer className="muted">
        <p>These are drafts to try, not the app: nothing you do here is saved, adding a song and most settings do nothing yet, and the tuner only plays the strings. GuitAIr works as before until the new app is ready.</p>
        <p>Piano sound: Salamander Grand Piano by Alexander Holm, <a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a>, shortened and made smaller. Written notes: abcjs. Typefaces: Inter and Space Grotesk. <a href="licences.txt">Licences</a></p>
      </footer>
    </main>
  );
}
createRoot(document.getElementById('root')!).render(<Overview />);
