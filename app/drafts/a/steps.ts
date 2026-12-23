// What each step of the road is about, in a line or two, and a song that belongs to it.
import type { Instrument, View } from '../kit/piece';

export interface About { text: string; song?: { id: string; view?: View; level?: number } }

const guitar: About[] = [
  { text: 'Thigh, chest and forearm hold the guitar. The left hand carries nothing and is free to move.' },
  { text: 'Em and D6/9, two fingers each. They are all that A Horse with No Name needs.', song: { id: 'hn' } },
  { text: 'One stroke down on every beat, and the foot counts with you.', song: { id: 'be', level: 2 } },
  { text: 'Three chords, each one there on the first beat. With them you can play Amazing Grace.', song: { id: 'ag', view: 'chords', level: 2 } },
  { text: 'Your hand keeps moving, down and up, even when a chord comes late.' },
  { text: 'The six lines are the strings, the numbers are the frets. You read and play the tune of Jingle Bells.', song: { id: 'jb', view: 'notes', level: 2 } },
  { text: 'Press close to the fret and only as hard as it takes, so that every string rings.', song: { id: 'fj', view: 'notes', level: 2 } },
  { text: 'The second family of chords. Three Little Birds needs no others.', song: { id: 'tb' } },
  { text: 'The fingers leave the old chord early, so that the new one is there on beat one.', song: { id: 'cr' } },
  { text: 'Count one, two, three. Silent Night moves like this.', song: { id: 'sn', view: 'chords' } },
  { text: 'First the low string alone, then the rest of the chord.', song: { id: 'os', view: 'chords' } },
  { text: 'F, first the small shape, then with one finger across all strings. House of the Rising Sun waits for it.', song: { id: 'hr', view: 'chords' } },
  { text: 'The fingers pluck the strings one after the other, always in the same order.', song: { id: 'hl' } },
  { text: 'The tune on the thin strings and the chord under it, on one guitar.', song: { id: 'ag', view: 'notes', level: 5 } },
];

const piano: About[] = [
  { text: 'The arm hangs from the shoulder, and its weight carries the finger into the key.' },
  { text: 'Each finger plays one note, and the wrist stays soft.' },
  { text: 'Hear a short rhythm, clap it, then play it on one key.' },
  { text: 'One finger for each key, and the hand stays where it is.', song: { id: 'ode', level: 1 } },
  { text: 'A whole tune with the right hand alone.', song: { id: 'jingle', level: 1 } },
  { text: 'A tune in steps, up and down, with almost no jumps.', song: { id: 'ode', level: 1 } },
  { text: 'One key goes up as the next goes down, so that no gap is heard.', song: { id: 'al', level: 1 } },
  { text: 'The left hand plays long, quiet notes under the tune.', song: { id: 'al', level: 2 } },
  { text: 'The left hand joins the tune with one soft note in every bar.' },
  { text: 'The tune moves further up, while the left hand stays calm.', song: { id: 'twinkle', level: 2 } },
  { text: 'Count one, two, three. The first beat is a little heavier.', song: { id: 'ag', level: 2 } },
  { text: 'The hand travels to a new place and is there in time.', song: { id: 'joy', level: 1 } },
  { text: 'This is how a hand plays more than five notes in a row.', song: { id: 'dd', level: 1 } },
  { text: 'Three beats, a wide tune and a quiet left hand.', song: { id: 'silent', level: 2 } },
  { text: 'Three notes at once in the left hand, all equally soft.', song: { id: 'silent', level: 4 } },
  { text: 'The foot connects what the fingers cannot.', song: { id: 'silent', level: 5 } },
  { text: 'Songs you can play anywhere, with no page in front of you.', song: { id: 'uh', level: 2 } },
];

export const aboutSteps: Record<Instrument, About[]> = { guitar, piano };
