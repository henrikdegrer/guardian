// One song on the stand. From the list it lies still until the amber button is pressed; from the start screen it plays at once.
import { useEffect, useRef, useState } from 'react';
import type { AnyPiece } from '../music/piece';
import type { Start } from '../music/useMusic';
import { opening } from '../piano/stand';
import { Stage, type Tool } from './Stage';
import { usePlayer } from './player';

/** How a song opens the first time. The chords of a short song go round, because a song is longer than its chords. At the
 * piano it opens slowly: with the tune or the bass alone, and a song from the player's own sheet as it is printed. */
export function startOf(piece: AnyPiece): Start {
  const chart = piece.views[0] === 'chords';
  const loop = chart && piece.bars <= 8 ? { a: 0, b: piece.bars - 1 } : null;
  if (piece.instrument === 'piano') return { ...opening(piece.song), loop };
  return { level: chart ? 2 : undefined, loop };
}

/** A song that goes round ends with the round in which so many seconds are over. */
const LONG_ENOUGH = 180;

export interface SongStandProps {
  piece: AnyPiece;
  atOnce: boolean;
  start: Start;
  /** The song that comes after this one. */
  next: AnyPiece;
  onLeave: () => void;
  onNext: () => void;
  onPlayed: () => void;
  onKeep: (start: Start) => void;
  /** Only for a song of the player's own. The stand asks before. */
  onDelete?: () => void;
}

export function SongStand({ piece, atOnce, start, next, onLeave, onNext, onPlayed, onKeep, onDelete }: SongStandProps) {
  const player = usePlayer(piece, start, atOnce);
  const { view, level, tempo, loop, capo, now, finished } = player.music;
  const [fingers, setFingers] = useState(start.fingers ?? false);
  useEffect(() => { onKeep({ view, level, tempo, loop, capo, fingers }); }, [view, level, tempo, loop, capo, fingers]);
  const sounding = !!now && !now.counting;
  useEffect(() => { if (sounding) onPlayed(); }, [sounding]);

  // A part that repeats is practised as long as the player wants. The whole song comes to an end.
  const goesRound = !!loop && loop.a === 0 && loop.b === piece.bars - 1;
  const seconds = useRef(0);
  const music = useRef(player.music);
  music.current = player.music;
  useEffect(() => {
    if (!sounding || !goesRound) return;
    const timer = window.setInterval(() => {
      seconds.current++;
      const { rounds, bar, finish } = music.current;
      // Not in the last bar, where the pickup of the next round may be sounding already.
      if (seconds.current >= LONG_ENOUGH && rounds === Infinity && bar < piece.bars - 1) finish();
    }, 1000);
    return () => window.clearInterval(timer);
  }, [sounding, goesRound]);
  useEffect(() => { if (finished) seconds.current = 0; }, [finished]);

  const guitar = piece.instrument === 'guitar';
  const tools: Tool[] = guitar ? ['repeat', 'level', 'view', 'fingers', 'about'] : view === 'notes' ? ['repeat', 'level', 'hands', 'fingers', 'about'] : ['repeat', 'level', 'fingers', 'about'];
  return (
    <Stage player={player} title={piece.title} tools={tools} onLeave={onLeave} next={{ kind: 'Next song', name: next.title, go: onNext }} nextOnPause={goesRound}
      shapes={fingers} onShapes={guitar ? setFingers : undefined} onDelete={onDelete} />
  );
}
