// What stands behind "More": how the music is shown, how much of it, and which bars go round. It takes the place of the
// instrument, never of the music, and every choice can be seen on the line at once.
import type { ReactNode } from 'react';
import type { AnyPiece } from '../kit/piece';
import { partsOf } from '../kit/useMusic';
import type { Play } from './usePlay';

interface ChoicesProps {
  play: Play;
  piece: AnyPiece;
  whole: boolean;
  /** Only in the practice, and only before the part has been played. */
  leaveOut?: () => void;
}

export function Choices({ play, piece, whole, leaveOut }: ChoicesProps) {
  const { music, repeat } = play;
  const { mute } = music;
  const level = music.levels.find((l) => l.n === music.level);
  const parts = whole && piece.bars > 4 ? partsOf(piece) : [];
  return (
    <div className="choices" role="group" aria-label="More">
      <Choice name="Level" after={level?.text}>
        {music.levels.map((l) => <button type="button" key={l.n} aria-pressed={l.n === music.level} aria-label={`Level ${l.n}, ${l.name}`} onClick={() => music.setLevel(l.n)}>{l.n}</button>)}
      </Choice>
      {piece.views.length > 1 && (
        <Choice name="Show">
          {([['notes', 'Tab'], ['chords', 'Chords']] as const).map(([view, name]) => <button type="button" key={view} aria-pressed={music.view === view} onClick={() => music.setView(view)}>{name}</button>)}
        </Choice>
      )}
      {piece.instrument === 'piano' && (
        <Choice name="The app plays">
          {([['both hands', {}], ['only the right', { l: true }], ['only the left', { r: true }]] as const).map(([name, off]) => {
            const on = !!mute.l === ('l' in off) && !!mute.r === ('r' in off);
            return <button type="button" key={name} aria-pressed={on} onClick={() => music.setMute(off)}>{name}</button>;
          })}
        </Choice>
      )}
      {parts.length > 1 && (
        <Choice name="Repeat" many={parts.length > 5}>
          <button type="button" aria-pressed={!repeat} onClick={() => play.turn(null)}>Nothing</button>
          {parts.map((p) => <button type="button" key={p.a} aria-pressed={repeat?.a === p.a && repeat.b === p.b} onClick={() => play.turn(p)}>{p.name.replace(/Bars? /, '')}</button>)}
        </Choice>
      )}
      {leaveOut && <button type="button" className="leave-out" onClick={leaveOut}>Leave out this part</button>}
    </div>
  );
}

const Choice = ({ name, after, many, children }: { name: string; after?: string; many?: boolean; children: ReactNode }) => (
  <div className="choice">
    <b>{name}</b>
    <div className={`seg${many ? ' many' : ''}`} role="group" aria-label={name}>{children}</div>
    {after && <span>{after}</span>}
  </div>
);
