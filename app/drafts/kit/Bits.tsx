// Small parts that all three drafts use in the same way.
import type { ReactNode } from 'react';
import type { Level } from './piece';
import type { Music } from './useMusic';

/** Counting in: large numbers, out of the way of the first bar. The last bar before the music is amber. `--count` sets their size. */
export function CountIn({ music }: { music: Music }) {
  const { now, piece } = music;
  if (!now?.counting) return null;
  return (
    <div className={`count-in${now.left <= piece.beats ? ' last' : ''}`} role="status" aria-label={`Counting in, ${now.count}`}>
      {Array.from({ length: piece.beats }, (_, i) => <b key={i} className={now.count === i + 1 ? 'on' : ''}>{i + 1}</b>)}
    </div>
  );
}

/** Five dots: how many of the five levels are filled. */
export const Dots = ({ of, level }: { of: number; level: number }) => <span className="dots" aria-label={`Level ${level} of ${of}`}>{Array.from({ length: of }, (_, i) => <i key={i} className={i < level ? 'on' : ''} />)}</span>;

/** The thin line that shows how far the music is, bar by bar. */
export function BarLine({ music, onBar }: { music: Music; onBar?: (bar: number) => void }) {
  const { piece, bar, loop } = music;
  return (
    <div className="barmap" aria-label={`Bar ${bar + 1} of ${piece.bars}`}>
      {piece.harmony.map((_, i) => {
        const cls = `${i < bar ? 'past ' : ''}${i === bar ? 'here ' : ''}${loop && i >= loop.a && i <= loop.b ? 'looped' : ''}`;
        return onBar ? <button type="button" key={i} className={cls} aria-label={`Go to bar ${i + 1}`} onClick={() => onBar(i)}><i /></button> : <span key={i} className={cls}><i /></span>;
      })}
    </div>
  );
}

/** Tempo in steps of five, with the number large enough to read from the stand. */
export function Tempo({ music, label = 'Tempo' }: { music: Music; label?: string }) {
  return (
    <div className="tempo" role="group" aria-label={label}>
      <button type="button" aria-label="Slower" onClick={() => music.setTempo(music.tempo - 5)}>−</button>
      <span><b>{music.tempo}</b><small>beats a minute</small></span>
      <button type="button" aria-label="Faster" onClick={() => music.setTempo(music.tempo + 5)}>+</button>
    </div>
  );
}

/** The five levels as a row of buttons, with what the chosen one means below. */
export function Levels({ music }: { music: Music }) {
  const now: Level | undefined = music.levels.find((l) => l.n === music.level);
  return (
    <div className="levels">
      <div className="seg" role="group" aria-label="Level">{music.levels.map((l) => <button type="button" key={l.n} aria-pressed={l.n === music.level} aria-label={`Level ${l.n}: ${l.name}`} onClick={() => music.setLevel(l.n)}>{l.n}</button>)}</div>
      {now && <span className="muted">{now.name}</span>}
    </div>
  );
}

export const Art = ({ svg, label, guitar }: { svg: string; label: string; guitar: boolean }) => <div className={`art${guitar ? ' guitar-art' : ''}`} role="img" aria-label={label} dangerouslySetInnerHTML={{ __html: svg }} />;

export const Kbd = ({ children }: { children: ReactNode }) => <span className="chip">{children}</span>;
