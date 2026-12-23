// What there is to know about a song, on pause and in the place of the music: the strum, the record it fits, the capo, what
// each level means, and for a song of one's own the bars that Claude was not sure about.
import { useState } from 'react';
import type { GuitarPiece } from '../music/piece';
import type { Music } from '../music/useMusic';
import { ownPattern } from '../lib/strum';

/** How many unclear bars are named. A long list would push everything else away. */
const NAMED = 5;

export function About({ music, onBar, onDelete }: { music: Music; onBar: (bar: number) => void; onDelete?: () => void }) {
  const { level, levels, view, capo } = music;
  const { song } = music.piece as GuitarPiece;
  const { record, unsure = [], remarks } = song;
  const [asking, setAsking] = useState(false);
  const chords = music.piece.harmony.some((bar) => bar.length);
  return (
    <div className="bp-facts">
      <div>
        <h2>{song.title}</h2>
        <p>{song.meta}</p>
        {record && <><h3>Fits the record</h3><p><b>{record.by}</b>{record.capo ? `Put a capo on fret ${record.capo} to play along.` : 'You need no capo to play along.'}</p></>}
        {chords && (
          <>
            <h3>Too low to sing?</h3>
            <p>Put a capo on the neck. You play the same chords and they sound higher. The app plays higher too.</p>
            <div className="bp-capo">
              <div className="bp-tempo" role="group" aria-label="Capo">
                <button type="button" aria-label="Capo lower" disabled={capo === 0} onClick={() => music.setCapo(capo - 1)}>−</button>
                <span>{capo ? <><b>{capo}</b><small>capo on fret</small></> : <b className="words">No capo</b>}</span>
                <button type="button" aria-label="Capo higher" disabled={capo === 7} onClick={() => music.setCapo(capo + 1)}>+</button>
              </div>
              {!!record?.capo && capo !== record.capo && <button type="button" className="bp-side" onClick={() => music.setCapo(record.capo)}><b>As on the record</b></button>}
            </div>
          </>
        )}
        {onDelete && (asking ? (
          <div className="bp-delete" role="group" aria-label="Delete this song">
            <p>Delete this song from the iPad? You cannot undo this.</p>
            <button type="button" className="bp-side" onClick={() => setAsking(false)}><b>Keep it</b></button>
            <button type="button" className="bp-side bad" data-do="delete-now" onClick={onDelete}><b>Delete it</b></button>
          </div>
        ) : <button type="button" className="bp-side bad" data-do="delete" onClick={() => setAsking(true)}><b>Delete this song</b></button>)}
      </div>
      <div>
        <h3>{view === 'chords' ? 'Ways to strum it' : 'The levels'}</h3>
        <ol>
          {levels.map((l) => <li key={l.n}><button type="button" aria-pressed={l.n === level} onClick={() => music.setLevel(l.n)}><i>{l.n}</i><span><b>{l.name}</b>{l.text}</span></button></li>)}
        </ol>
        {view === 'chords' && (ownPattern(song) ? levels.some(({ text }) => text.startsWith('D-')) && <p>D is a stroke down, U is a stroke up.</p> : <p>On the record: {song.strum}.</p>)}
      </div>
      {(unsure.length > 0 || remarks) && (
        <div>
          <h3>Compare with your sheet</h3>
          {remarks && <p>{remarks}</p>}
          {unsure.length > 0 && <p>These bars were hard to read. Tap one to go there.</p>}
          {unsure.length > 0 && (
            <ol>
              {unsure.slice(0, NAMED).map((u) => <li key={u.bar}><button type="button" aria-label={`Bar ${u.bar}, ${u.why}`} onClick={() => onBar(u.bar - 1)}><i>{u.bar}</i><span>{u.why}</span></button></li>)}
            </ol>
          )}
          {unsure.length > NAMED && <p>Also bars {unsure.slice(NAMED).map((u) => u.bar).join(', ')}.</p>}
        </div>
      )}
    </div>
  );
}
