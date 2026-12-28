// Where the fingers go, below the notes: the keys of the piano, or the neck of the guitar. It stays while the music plays and
// goes along with it. What is shown at which moment is worked out in places.ts.
import { useMemo } from 'react';
import { Keys, Neck } from '../music/Pictures';
import { useSize } from '../music/Sheet';
import type { GuitarPiece } from '../music/piece';
import type { Music } from '../music/useMusic';
import { dotsAt, fretsOf, keysAt, picksOf, pressesOf, type Hand } from './places';

interface HandsProps {
  music: Music;
  /** Piano: the only hand that is to be played. */
  hand?: Hand;
  /** Whether a key can be heard with a tap. */
  taps?: boolean;
}

export function Hands(props: HandsProps) {
  const [ref, { width, height }] = useSize<HTMLDivElement>(props.music.playing);
  const Picture = props.music.piece.instrument === 'piano' ? PianoKeys : GuitarNeck;
  return <div className="bp-below" ref={ref}>{width > 0 && height > 0 && <Picture {...props} width={width} height={height} />}</div>;
}

type Placed = HandsProps & { width: number; height: number };

function GuitarNeck({ music, width, height }: Placed) {
  const { piece, level, sounds } = music;
  const picks = useMemo(() => picksOf(piece as GuitarPiece, level, sounds), [piece, level, sounds]);
  return <Neck width={width} height={height} frets={fretsOf(picks)} capo={music.capo} dots={dotsAt(picks, music)} />;
}

function PianoKeys({ music, hand, taps, width, height }: Placed) {
  const { sounds, mute } = music;
  // Who plays one hand sees that one. The app plays the other.
  const only = mute.l && !mute.r ? 'l' : mute.r && !mute.l ? 'r' : hand;
  const hands = useMemo(() => {
    const [r, l] = [pressesOf(sounds, 'r'), pressesOf(sounds, 'l')];
    // On a level with one hand only that one is there to be seen, whoever plays it.
    return { r: only === 'l' && l.length ? [] : r, l: only === 'r' && r.length ? [] : l };
  }, [sounds, only]);
  // Two octaves at least, with the keys that are played in the middle.
  const [from, to] = useMemo(() => {
    const all = [...hands.r, ...hands.l].flatMap(({ keys }) => keys.map(([key]) => key));
    if (!all.length) return [48, 71]; // a sheet for the left hand only has no tune
    const [lowest, highest] = [Math.min(...all), Math.max(...all)];
    const more = Math.max(0, Math.round((23 - (highest - lowest)) / 2));
    let [low, high] = [lowest - more, highest + more];
    while (![0, 5].includes(low % 12)) low--;
    while (![4, 11].includes(high % 12)) high++;
    return [low, high];
  }, [hands]);
  return <Keys width={width} height={height} from={from} to={to} lit={keysAt(hands, music)} onKey={taps ? (key) => music.tapNotes([key]) : undefined} />;
}
