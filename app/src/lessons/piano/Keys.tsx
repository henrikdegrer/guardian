// The drawn keyboard in a lesson: as large as its place allows, with the names of the lit keys below it.
import { Keyboard, type LitKey } from '../../piano/Keyboard';
import '../../piano/piano.css';
import { isBlack, whiteKeys } from '../../piano/music/keys';
import { nameOf, stretchFor } from './made';

export type Lit = ReadonlyMap<number, LitKey>;

interface Props {
  width: number;
  height: number;
  label: string;
  lit?: Lit;
  /** The first and the last key. Without them it is a stretch of two octaves around the lit keys. */
  from?: number;
  to?: number;
  /** The names of the lit keys stand below them, and with `middle` also which C is the middle one. */
  named?: boolean;
  middle?: boolean;
  onKey?: (key: number) => void;
  /** The hand a tapped key belongs to. */
  hand?: 'l' | 'r';
  /** Keys that were tapped and are not the right ones. They get a frame with their name. */
  tapped?: number[];
}

/** How long a white key is, when it is 100 wide. Shorter ones do not look like a piano any more, longer ones only take room. */
const SHORT = 230;
const LONG = 470;
const NAMES = { plain: 44, middle: 66 };

/** The middle of a key, in white keys from the left edge. A black key lies between two white ones. */
const middleOf = (key: number, from: number) => whiteKeys(from, key) - (isBlack(key) ? 0 : 0.5);

export function Keys({ width, height, label, lit, from, to, named = false, middle = true, onKey, hand, tapped }: Props) {
  const around = stretchFor([...lit?.keys() ?? []]);
  let first = from ?? around.from;
  let last = to ?? around.to;
  if (isBlack(first)) first--;
  if (isBlack(last)) last++;
  const count = whiteKeys(first, last);
  const under = middle ? NAMES.middle : NAMES.plain;
  const high = height - (named ? under : 0);
  const tall = Math.max(SHORT, Math.min(LONG, (high * count * 100) / width));
  const wide = Math.min(width, (high * count * 100) / tall);
  const names = [...new Set([...lit?.keys() ?? [], ...(middle && first <= 60 && last >= 60 ? [60] : [])])].sort((a, b) => a - b);
  return (
    <div className="pl-keys" style={{ width: wide }}>
      <Keyboard from={first} to={last} tall={tall} label={label} lit={lit} names={named ? [] : [60]} onKey={onKey} hand={hand} framed={tapped && new Map(tapped.map((key) => [key, nameOf(key)]))} />
      {named && (
        <div className="pl-names" style={{ height: under }}>
          {names.map((key) => (
            <b key={key} className={lit?.get(key)?.hand ?? ''} style={{ left: `clamp(33px, ${(100 * middleOf(key, first)) / count}%, calc(100% - 33px))` }}>{nameOf(key)}{key === 60 && middle && <small>middle</small>}</b>
          ))}
        </div>
      )}
    </div>
  );
}
