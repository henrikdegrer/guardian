// The one bar on top: the instrument on the left, the three places in the middle, the settings on the right. It stays the
// same on all three places, and it is gone as soon as music is on the stand.
import { SettingsIcon } from '../kit/icons';
import type { Instrument } from '../kit/piece';

export type Place = 'home' | 'road' | 'songs';
export interface TopProps {
  instrument: Instrument;
  place: Place;
  onInstrument: (instrument: Instrument) => void;
  onPlace: (place: Place) => void;
  onSettings: () => void;
}

const PLACES: [Place, string][] = [['home', 'Today'], ['road', 'Road'], ['songs', 'Songs']];

export function Top({ instrument, place, onInstrument, onPlace, onSettings }: TopProps) {
  return (
    <header className="bp-top">
      <div className="bp-switch" role="group" aria-label="Instrument">
        {(['guitar', 'piano'] as const).map((i) => <button type="button" key={i} data-do={i} aria-pressed={i === instrument} onClick={() => onInstrument(i)}>{i === 'guitar' ? 'Guitar' : 'Piano'}</button>)}
      </div>
      <nav className="bp-menu" aria-label="Places">
        {PLACES.map(([id, name]) => <button type="button" key={id} data-do={id} aria-current={id === place ? 'page' : undefined} onClick={() => onPlace(id)}><span>{name}</span></button>)}
      </nav>
      <button type="button" className="bp-gear" aria-label="Settings" onClick={onSettings}><SettingsIcon size={28} /></button>
    </header>
  );
}
