// Dark, light, or as the iPad is set.
import { read, write } from './store';

export type Look = 'dark' | 'light' | 'auto';
const KEY = 'guitair.look';
const bright = window.matchMedia('(prefers-color-scheme: light)');

export function loadLook(): Look {
  const stored = read(KEY);
  return stored === 'light' || stored === 'auto' ? stored : 'dark';
}

/** Puts the look on the page. */
export function showLook(look: Look = loadLook()) {
  document.documentElement.dataset.look = look === 'auto' ? (bright.matches ? 'light' : 'dark') : look;
}

export function saveLook(look: Look) {
  write(KEY, look === 'dark' ? '' : look);
  showLook(look);
}

bright.addEventListener('change', () => showLook());
