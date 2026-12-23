// Where the column and the music stand. A row always holds two bars, so the lines break the same way in every state and a
// bar never jumps to another place.
export type Side = 'left' | 'right';
/** wide: choosing, the column is wide and the music is shown smaller. waiting: a part waits under its title.
    full: the music has the whole stage. */
export type Stand = 'wide' | 'waiting' | 'full';

export const NARROW = 256;
/** The space around the music. */
const EDGE = 16;
const TOP = 4;
/** The lower edge of everything, in the column and on the stage. */
const FOOT = 18;
/** The thin line of bars above the music. */
export const LINE = 34;

export interface Spot { x: number; y: number; width: number; height: number; scale: number }

export interface Geometry {
  width: number;
  height: number;
  /** The iPad stands upright. */
  upright: boolean;
  /** The width of the wide column. */
  wide: number;
  /** The music: the size it is drawn at, where it goes, and how much smaller it is shown. */
  music: (stand: Stand) => Spot;
  /** The text above it. */
  title: (stand: Stand) => { x: number; y: number; width: number; largest: number };
  /** What stands on the stage when there is no music. */
  board: (stand: Stand) => { x: number; y: number; width: number; height: number };
}

export function geometry(width: number, height: number, side: Side): Geometry {
  const upright = height > width;
  const wide = upright ? 400 : 440;
  const left = side === 'left';
  const x = { wide: (left ? wide : 0) + 32, waiting: (left ? NARROW : 0) + EDGE, full: (left ? NARROW : 0) + EDGE };
  const room = { wide: width - wide - 64, waiting: width - NARROW - 2 * EDGE, full: width - NARROW - 2 * EDGE };
  const head = { wide: upright ? 220 : 172, waiting: upright ? 190 : 158, full: TOP };
  return {
    width, height, upright, wide,
    music: (stand) => {
      // The boxes are drawn 2 px inside their place.
      const bottom = FOOT - 2;
      const size = { width: room.full, height: height - (stand === 'waiting' ? head.waiting : TOP) - bottom };
      const scale = stand === 'wide' ? Math.min(room.wide / size.width, (height - head.wide - bottom) / size.height) : 1;
      return { ...size, scale, x: x[stand], y: height - bottom - size.height * scale };
    },
    title: (stand) => ({ x: x[stand], y: 22, width: room[stand], largest: stand === 'wide' ? 62 : 72 }),
    board: (stand) => ({ x: x[stand], y: head[stand] + 28, width: room[stand], height: height - head[stand] - 28 - FOOT }),
  };
}
