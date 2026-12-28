// Whether the fingers are shown with the music, the same for all pieces of one instrument: the keys of the piano or the neck of
// the guitar below the notes, and the shapes of the chords below their names.
import { useSyncExternalStore } from 'react';
import type { Instrument, View } from '../music/piece';
import { read, write } from './store';

const key = (instrument: Instrument) => `guitair.hands.${instrument}`;

/** The button and the music stand in different parts of the page, and both have to know. */
const watching = new Set<() => void>();
const watch = (then: () => void) => { watching.add(then); return () => { watching.delete(then); }; };
/** What was chosen since the app was opened. It counts also where nothing can be stored. */
const chosen: Partial<Record<Instrument, boolean>> = {};
/** They are there until the player puts them away. Then more bars have room. */
const isShown = (instrument: Instrument) => chosen[instrument] ?? read(key(instrument)) !== 'off';

export function useShown(instrument: Instrument): [boolean, (on: boolean) => void] {
  const shown = useSyncExternalStore(watch, () => isShown(instrument));
  return [shown, (on) => { chosen[instrument] = on; write(key(instrument), on ? 'on' : 'off'); for (const tell of watching) tell(); }];
}

/** A page of a lesson has no room for them now and then before it plays. They come with the music then, and the switch says so. */
let roomy = true;
export const useRoomy = () => useSyncExternalStore(watch, () => roomy);
export function tellRoom(on: boolean) { if (on !== roomy) { roomy = on; for (const tell of watching) tell(); } }

/** What the switch is called. With a tab the picture is the neck, and the numbers on it are frets like those of the tab, not fingers. */
export const shownName = (instrument: Instrument, view: View) => (instrument === 'guitar' && view === 'notes' ? 'Neck' : 'Fingers');
