// The small controls that belong to the music of a part, at the lower left: the speed, the strum, and which bar.
import type { ReactNode } from 'react';
import type { Music } from '../../music/useMusic';

function Steps({ name, value, unit, less, more, wide = false }: { name: string; value: ReactNode; unit: string; less: [name: string, go: () => void, off: boolean]; more: [name: string, go: () => void, off: boolean]; wide?: boolean }) {
  return (
    <div className={`bp-tempo${wide ? ' wide' : ''}`} role="group" aria-label={name}>
      <button type="button" aria-label={less[0]} disabled={less[2]} onClick={less[1]}>−</button>
      <span><b>{value}</b><small>{unit}</small></span>
      <button type="button" aria-label={more[0]} disabled={more[2]} onClick={more[1]}>+</button>
    </div>
  );
}

/** Beats a minute in steps of four, which is also how the exercises get faster. */
export const Speed = ({ music }: { music: Music }) => (
  <Steps name="Speed" value={music.tempo} unit="beats a minute" less={['Slower', () => music.setTempo(music.tempo - 4), music.tempo <= 40]} more={['Faster', () => music.setTempo(music.tempo + 4), music.tempo >= 200]} />
);

/** Fewer strums or more of them. */
export const StrumPick = ({ music }: { music: Music }) => (
  <Steps wide name="Strum" value={music.levels.find((level) => level.n === music.level)?.name} unit="strum"
    less={['Fewer strums', () => music.setLevel(music.level - 1), music.level <= 1]} more={['More strums', () => music.setLevel(music.level + 1), music.level >= music.levels.length]} />
);

export const BarPick = ({ music }: { music: Music }) => (
  <Steps name="Bar" value={`Bar ${music.bar + 1}`} unit={`of ${music.piece.bars}`} less={['One bar earlier', () => music.tapBar(music.bar - 1), music.bar <= 0]} more={['One bar later', () => music.tapBar(music.bar + 1), music.bar >= music.piece.bars - 1]} />
);
