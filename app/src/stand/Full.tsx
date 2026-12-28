// The full screen: the notes from edge to edge and nothing else, until the player asks for the fingers as well. The notes stand
// still, so that one plays at one's own pace. A tap on the right turns the page, a tap on the left goes back, and a page-turner
// pedal does the same. The app plays along only when it is asked to, on the same page.
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { shownName, useShown } from '../lib/shown';
import { CloseIcon, PlayIcon } from '../music/icons';
import { SILENT } from '../music/useMusic';
import { DOUBLE_TAP } from '../piano/hooks';
import { BigPage } from './BigPage';
import { Hands } from './Hands';
import { PauseSign, Thread } from './Thread';
import type { Fit } from './fit';
import { usePedal } from './pedal';
import type { Player } from './player';

/** How to turn a page is said until it has been done once. */
let turnedOnce = false;

export function Full({ player, title, hand, onClose }: { player: Player; title: string; hand?: 'l' | 'r'; onClose: () => void }) {
  const { music, on, calm } = player;
  const { piece, view, loop, bar } = music;
  const [large, setLarge] = useState(false);
  const [fit, setFit] = useState<Fit | null>(null);
  /** Whether the notes can also be larger. */
  const [grows, setGrows] = useState(false);
  // When the app stops playing, the page stays as it is until it is turned.
  const [asPlayed, setAsPlayed] = useState(false);
  useEffect(() => { if (on) setAsPlayed(true); }, [on]);
  /** The keys or the neck below the notes, or the shapes below the names of the chords. */
  const [fingers, setFingers] = useShown(`full.${piece.instrument}`);
  const shapes = piece.instrument === 'guitar' && view === 'chords';
  const useful = !shapes || fit?.asked !== undefined;
  const below = fingers && !shapes;

  const first = loop?.a ?? 0;
  const count = loop ? loop.b - loop.a + 1 : piece.bars;
  const each = fit ? fit.perRow * fit.rows : count;
  const pages = Math.ceil(count / each);
  const page = Math.max(0, Math.floor((bar - first) / each));
  // Without music there is nothing to mark, except the bar at which it was stopped.
  const marked = on || (asPlayed && !music.finished) || bar !== first + page * each;

  const turn = (by: 1 | -1) => {
    if (on) { player.pause(); return; }
    if (calm || !fit || pages < 2) return;
    turnedOnce = true;
    // After the last page comes the first one again, so that a pedal with one button is enough.
    const to = asPlayed && by < 0 ? page : (page + by + pages) % pages;
    setAsPlayed(false);
    music.tapBar(first + to * each);
  };
  usePedal({ forward: () => turn(1), back: () => turn(-1), leave: onClose });

  // The second half of a double tap on the button that opened this page is not meant to turn it. It counts from the moment at
  // which the page could first be seen.
  const opened = useRef(Infinity);
  useEffect(() => { const frame = requestAnimationFrame(() => { opened.current = performance.now(); }); return () => cancelAnimationFrame(frame); }, []);
  // A tap or a swipe. The left third goes back, the rest goes on, because that is needed more often.
  const down = useRef<{ x: number; y: number } | null>(null);
  const press = (e: PointerEvent) => { down.current = performance.now() - opened.current < DOUBLE_TAP ? null : { x: e.clientX, y: e.clientY }; };
  const lift = (e: PointerEvent) => {
    const from = down.current;
    down.current = null;
    if (!from) return;
    const [dx, dy] = [e.clientX - from.x, e.clientY - from.y];
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) turn(dx < 0 ? 1 : -1);
    else if (Math.hypot(dx, dy) < 24) turn(e.clientX > window.innerWidth / 3 ? 1 : -1);
  };

  return (
    <section className={`bp-full${on ? ' on' : ''}`} aria-label={`${title}, full screen`} data-full data-playing={music.playing} inert={calm}
      onPointerDown={press} onPointerUp={lift} onPointerCancel={() => { down.current = null; }}>
      <div className="bp-sheet" data-below={below ? piece.instrument : undefined}>
        <BigPage music={music} whole={large ? 'larger' : true} leaf={!on && !asPlayed} quiet={!marked} numbers hand={hand} shapes={fingers && shapes} fingers={fingers} low={below} taps={false} onFit={(next, more) => { setFit(next); if (more !== undefined) setGrows(more); }} />
        {/* A tap on them turns the page as well, so the keys do not sound. */}
        {below && <Hands music={music} hand={hand} />}
      </div>
      {on ? <><Thread music={music} /><PauseSign onPause={player.pause} /></> : (
        <footer className="bp-margin" onPointerDown={(e) => e.stopPropagation()}>
          {pages > 1 && <span className="of">Page {page + 1} of {pages}</span>}
          {music.silent ? <span role="alert">{SILENT}</span> : pages > 1 && !turnedOnce && <span className="how">Tap on the right for the next page, on the left to go back.</span>}
          <i />
          {grows && <button type="button" data-do="size" onClick={() => { setAsPlayed(false); setLarge(!large); }}>{large ? 'Smaller' : 'Larger'}</button>}
          {useful && <button type="button" data-do="fingers" onClick={() => { setAsPlayed(false); setFingers(!fingers); }}>{fingers ? 'Hide' : 'Show'} {shownName(piece.instrument, view).toLowerCase()}</button>}
          <button type="button" data-do="play" aria-label="Let the app play" onClick={() => player.play()}><PlayIcon size={26} /></button>
          <button type="button" data-do="leave" aria-label="Leave the full screen" onClick={onClose}><CloseIcon size={28} /></button>
        </footer>
      )}
    </section>
  );
}
