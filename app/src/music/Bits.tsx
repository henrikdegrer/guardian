// Small parts that the stand and the lessons share.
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
