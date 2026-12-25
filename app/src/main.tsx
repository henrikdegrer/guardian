import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { showLook } from './lib/look';
import './music/theme.css';
import './music/art.css';
import './stand/stand.css';
import './lessons/views/lessons.css';
import './shell/shell.css';
import './shell/session.css';
import './shell/move.css';
import './shell/read.css';
import './shell/sofar.css';
import './components/pages.css';

showLook();
// A button answers the finger while it is held (":active", at the end of theme.css). Safari on the iPad only shows that for
// a touch when something on the page listens for touches. This listener does nothing else and holds nothing back.
document.addEventListener('touchstart', () => {}, { passive: true });
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// The service worker keeps the app usable without a connection. It is only used in the built app.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // the app works without it
    });
  });
}
