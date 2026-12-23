// One song on the stand. From the list it lies still until the amber button is pressed; from the start screen it plays at once.
import { useEffect } from 'react';
import type { AnyPiece } from '../music/piece';
import type { Start } from '../music/useMusic';
import { Stage, type Tool } from './Stage';
import { usePlayer } from './player';

/** How a song opens the first time. The chords of a short song go round, because a song is longer than its chords. */
export function startOf(piece: AnyPiece): Start {
  const chart = piece.views[0] === 'chords';
  return { level: chart ? 2 : undefined, loop: chart && piece.bars <= 8 ? { a: 0, b: piece.bars - 1 } : null };
}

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
}

export function SongStand({ piece, atOnce, start, next, onLeave, onNext, onPlayed, onKeep }: SongStandProps) {
  const player = usePlayer(piece, start, atOnce);
  const { view, level, tempo, loop, now } = player.music;
  useEffect(() => { onKeep({ view, level, tempo, loop }); }, [view, level, tempo, loop]);
  const sounding = !!now && !now.counting;
  useEffect(() => { if (sounding) onPlayed(); }, [sounding]);
  const tools: Tool[] = piece.instrument === 'guitar' ? ['repeat', 'level', 'view', 'fingers'] : view === 'notes' ? ['repeat', 'level', 'hands', 'fingers'] : ['repeat', 'level', 'fingers'];
  return <Stage player={player} title={piece.title} tools={tools} onLeave={onLeave} next={{ kind: 'Next song', name: next.title, go: onNext }} />;
}
