// One song. It arrives like every part of the practice: its name at the mark, the count, the music. When it has ended,
// the next song of the same line stands at the mark and waits.
import { useState } from 'react';
import type { AnyPiece } from '../kit/piece';
import { chordsOf } from '../kit/songs';
import { Player, type PlayerProps } from './Player';
import { nextSong } from './shared';
import type { Play, Setting } from './usePlay';

const say = (piece: AnyPiece) => (piece.instrument === 'guitar' || piece.views[0] === 'chords' ? chordsOf(piece).slice(0, 6).join('  ') : piece.by);

interface Turn { n: number; piece: AnyPiece; rest: PlayerProps['rest']; set?: Setting; ended?: { piece: AnyPiece; set: Setting } }

export function SongScreen({ first, onLeave }: { first: AnyPiece; onLeave: () => void }) {
  const [turn, setTurn] = useState<Turn>({ n: 0, piece: first, rest: 'short' });
  const { piece, ended } = turn;
  const after = nextSong(piece);
  const to = (next: Omit<Turn, 'n'>) => setTurn((t) => ({ ...next, n: t.n + 1 }));
  return (
    <Player
      key={turn.n}
      piece={piece} {...turn.set}
      name={piece.title} say={say(piece)} corner={[piece.title, piece.by]}
      rest={turn.rest}
      gone={ended?.piece.title}
      ended={ended && {
        name: ended.piece.title,
        again: () => to({ piece: ended.piece, rest: 'none', set: ended.set }),
        slower: () => to({ piece: ended.piece, rest: 'none', set: { ...ended.set, tempo: ended.set.tempo - 10 } }),
      }}
      place={(play, _share, still, onBar) => <SongLine play={play} still={still} onBar={onBar} />}
      next={{ name: 'Next', go: () => to({ piece: after, rest: 'short' }) }}
      onEnd={(set) => to({ piece: after, rest: 'long', ended: { piece, set } })}
      onLeave={onLeave}
    />
  );
}

/** The song as a thin line, four bars to a piece. When nothing plays, the pieces say their bars, and a tap goes there.
    While it plays a tap does what every tap on the music does: it pauses. */
function SongLine({ play: { music, track, base, repeat }, still, onBar }: { play: Play; still: boolean; onBar: (bar: number) => void }) {
  const { bars } = base.piece;
  const here = track.home(music.bar);
  const looped = (bar: number) => !!track.round && bar >= track.round.first && bar < track.round.first + track.round.part.b - track.round.part.a + 1;
  const groups = Array.from({ length: Math.ceil(bars / 4) }, (_, i) => ({ a: i * 4, b: Math.min(bars, i * 4 + 4) - 1 }));
  return (
    <div className={`place song-line${still ? ' still' : ''}`} role="group" aria-label={`Bar ${here + 1} of ${bars}`}>
      {groups.map(({ a, b }) => (
        <button type="button" key={a} style={{ flexGrow: b - a + 1 }} aria-label={a === b ? `Go to bar ${a + 1}` : `Go to bars ${a + 1} to ${b + 1}`} onClick={() => onBar(track.away(a))}>
          <span>{Array.from({ length: b - a + 1 }, (_, i) => a + i).map((bar) => <i key={bar} className={bar === here ? 'here' : looped(bar) ? 'looped' : bar < here && !repeat ? 'past' : ''} />)}</span>
          <small>{a === b ? a + 1 : `${a + 1}–${b + 1}`}</small>
        </button>
      ))}
    </div>
  );
}
