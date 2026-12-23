// The strip along the lower edge. It is on every screen at the same place: three places to go to while choosing, and
// the buttons for playing while there is music.
import type { ReactNode } from 'react';
import { PathIcon, SongIcon, TodayIcon } from '../kit/icons';

export type Place = 'road' | 'home' | 'songs';

const PLACES: { id: Place; name: string; icon: ReactNode }[] = [
  { id: 'road', name: 'Road', icon: <PathIcon size={30} /> },
  { id: 'home', name: 'Today', icon: <TodayIcon size={30} /> },
  { id: 'songs', name: 'Songs', icon: <SongIcon size={30} /> },
];

export function Places({ at, go }: { at: Place | null; go: (place: Place) => void }) {
  return (
    <nav className="dock places" aria-label="Places">
      {PLACES.map((p) => (
        <button type="button" key={p.id} data-do={p.id} aria-current={at === p.id ? 'page' : undefined} onClick={() => go(p.id)}>{p.icon}{p.name}</button>
      ))}
    </nav>
  );
}

interface FieldProps {
  name: ReactNode;
  icon?: ReactNode;
  what?: string;
  label?: string;
  tone?: 'main' | 'wide' | 'begin' | 'open';
  pressed?: boolean;
  off?: boolean;
  onClick: () => void;
}
/** One field of the strip: a sign above a word. */
export function Field({ name, icon, what, label, tone, pressed, off, onClick }: FieldProps) {
  return <button type="button" className={`field${tone ? ` ${tone}` : ''}`} data-do={what} aria-label={label} aria-pressed={pressed} disabled={off} onClick={onClick}>{icon}<span>{name}</span></button>;
}
