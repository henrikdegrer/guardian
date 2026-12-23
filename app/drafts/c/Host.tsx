// Holds the music for whatever is on the stage. The hook of the kit wants a new component for every piece; this one draws
// nothing and hands the music up, so that the column and the stage stay where they are when the piece changes.
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { AnyPiece } from '../kit/piece';
import { useMusic, type Music, type Start } from '../kit/useMusic';

export interface Player extends Music {
  /** Changes tempo or bars. Music that was playing starts again with a count-in; `play` starts it in any case. */
  change: (what: () => void, play?: boolean) => void;
}
export interface Given { id: string; music: Player }

export const Host = memo(function Host({ id, piece, start, give }: { id: string; piece: AnyPiece; start: Start; give: (given: Given) => void }) {
  const music = useMusic(piece, start);
  const [, redraw] = useState(0);
  const again = useRef(false);
  const change: Player['change'] = (what, play = false) => {
    again.current = music.playing || play;
    what();
    redraw((n) => n + 1);
  };
  useLayoutEffect(() => { give({ id, music: { ...music, change } }); });
  // The new tempo or the new bars are in the hook after its next drawing. Then the music may start again.
  useEffect(() => {
    if (!again.current) return;
    again.current = false;
    music.toggle();
  });
  return null;
});
