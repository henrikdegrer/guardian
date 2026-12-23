// A song that is not saved yet, on a small stand: to hear it and to compare it with the sheet.
import { useMemo } from 'react';
import { PlayIcon, StopIcon } from '../music/icons';
import { guitarPiece } from '../music/piece';
import { useMusic } from '../music/useMusic';
import { BigPage } from '../stand/BigPage';
import type { Song } from '../types';

export function Preview({ song }: { song: Song }) {
  const piece = useMemo(() => guitarPiece(song), [song]);
  const music = useMusic(piece);
  const views = { notes: 'Tab', chords: 'Chords' };
  return (
    <div className="preview">
      <div className="row">
        <button type="button" className="button" data-do="hear" onClick={music.toggle}>{music.playing ? <><StopIcon size={22} />Stop</> : <><PlayIcon size={22} />Play</>}</button>
        {piece.views.length > 1 && piece.views.map((view) => <button type="button" className="button" key={view} aria-pressed={music.view === view} onClick={() => music.setView(view)}>{views[view]}</button>)}
      </div>
      <div className="music"><BigPage music={music} numbers inView={8} /></div>
    </div>
  );
}
