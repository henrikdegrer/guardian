// The one bar on top: the name on the left, the three places in the middle, the instrument and the settings on the right.
// It stays the same on every place, and it is gone as soon as music is on the stand.
import { INSTRUMENTS } from '../lib/instrument';
import { SettingsIcon } from '../music/icons';
import type { Instrument } from '../music/piece';

export type Place = 'home' | 'road' | 'songs' | 'add' | 'settings';
export interface TopProps {
  place: Place;
  onPlace: (place: Place) => void;
  instrument: Instrument;
  onInstrument: (instrument: Instrument) => void;
  /** Claude reads a sheet, or has something to show. The mark stands at Songs. */
  mark?: string;
}

const PLACES: ['home' | 'road' | 'songs', string][] = [['home', 'Today'], ['road', 'Road'], ['songs', 'Songs']];

const NAMES: Record<Instrument, string> = { guitar: 'Guitar', piano: 'Piano' };

export const Wordmark = () => <span className="wordmark">Music<b>AI</b></span>;

export function Top({ place, onPlace, instrument, onInstrument, mark }: TopProps) {
  return (
    <header className="bp-top">
      <Wordmark />
      <nav className="bp-menu" aria-label="Places">
        {PLACES.map(([id, name]) => (
          <button type="button" key={id} data-do={id} aria-current={id === place || (id === 'songs' && place === 'add') ? 'page' : undefined} onClick={() => onPlace(id)}>
            <span>{name}{id === 'songs' && mark && <i className="bp-mark" role="status" aria-label={mark} />}</span>
          </button>
        ))}
      </nav>
      <div className="bp-ends">
        <div className="bp-switch" role="group" aria-label="Instrument">
          {INSTRUMENTS.map((id) => <button type="button" key={id} data-instrument={id} aria-pressed={id === instrument} aria-label={`${NAMES[id]} lessons and songs`} onClick={() => { if (id !== instrument) onInstrument(id); }}>{NAMES[id]}</button>)}
        </div>
        <button type="button" className="bp-gear" data-do="settings" aria-label="Settings" aria-current={place === 'settings' ? 'page' : undefined} onClick={() => onPlace('settings')}><SettingsIcon size={28} /></button>
      </div>
    </header>
  );
}
