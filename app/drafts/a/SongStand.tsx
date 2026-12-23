// One song on the stand. From the list it lies still until the amber button is pressed; from the start screen it plays at once.
import { useEffect } from 'react';
import type { AnyPiece } from '../kit/piece';
import { groupsOf } from '../kit/songs';
import type { Start } from '../kit/useMusic';
import { Stage, type Tool } from './Stage';
import { usePlayer } from './player';

/** How a song opens the first time. The chords of a short song go round, because a song is longer than its chords. */
export function startOf(piece: AnyPiece): Start {
  const chart = piece.views[0] === 'chords';
  return { level: chart ? 2 : undefined, loop: chart && piece.bars <= 8 ? { a: 0, b: piece.bars - 1 } : null };
}

const after = (piece: AnyPiece): AnyPiece => {
  const all = groupsOf(piece.instrument).flatMap((g) => g.songs);
  return all[(all.findIndex((p) => p.id === piece.id) + 1) % all.length];
};

export interface SongStandProps {
  piece: AnyPiece;
  atOnce: boolean;
  start: Start;
  onLeave: () => void;
  onNext: (piece: AnyPiece) => void;
  onPlayed: () => void;
  onKeep: (start: Start) => void;
}

export function SongStand({ piece, atOnce, start, onLeave, onNext, onPlayed, onKeep }: SongStandProps) {
  const player = usePlayer(piece, start, atOnce);
  const { view, level, tempo, loop, playing } = player.music;
  useEffect(() => { onKeep({ view, level, tempo, loop }); }, [view, level, tempo, loop]);
  useEffect(() => { if (playing) onPlayed(); }, [playing]);
  const next = after(piece);
  const tools: Tool[] = piece.instrument === 'guitar' ? ['repeat', 'level', 'view', 'fingers'] : view === 'notes' ? ['repeat', 'level', 'hands', 'fingers'] : ['repeat', 'level', 'fingers'];
  return <Stage player={player} title={piece.title} tools={tools} onLeave={onLeave} next={{ kind: 'Next song', name: next.title, go: () => onNext(next) }} />;
}
