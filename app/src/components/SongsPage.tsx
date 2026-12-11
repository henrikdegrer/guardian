// The song lists (My songs, Christmas, Famous) with the chosen song beside them.
import { useState } from 'react';
import { useScreenOn } from '../lib/awake';
import { SHELVES, library, partOf, shelfSongs } from '../lib/library';
import type { Place } from '../lib/store';
import type { Song } from '../types';
import { SongView } from './SongView';

interface Props {
  imported: Song[];
  /** The list that is open and the song chosen on each list. */
  place: Place;
  onPlace: (place: Place) => void;
  onDelete: (song: Song) => void;
  onImport: () => void;
}

const TAG: Record<ReturnType<typeof partOf>, string> = { melody: 'Melody tab', riff: 'Riff tab', picking: 'Picking tab', chords: 'Chords' };

export function SongsPage({ imported, place, onPlace, onDelete, onImport }: Props) {
  const [wide, setWide] = useState(false);
  const [confirming, setConfirming] = useState(false);
  useScreenOn();

  const shelf = place.shelf;
  const songs = shelfSongs(shelf, imported);
  const song = songs.find((s) => s.id === place.chosen[shelf]) ?? songs[0];

  return (
    <div className={`songs${wide ? ' wide' : ''}`}>
      {!wide && (
        <div className="song-list">
          <div className="segment shelves" role="group" aria-label="Song lists">
            {SHELVES.map((s) => (
              <button type="button" key={s.id} aria-pressed={shelf === s.id} onClick={() => { onPlace({ ...place, shelf: s.id }); setConfirming(false); }}>
                {s.label}
              </button>
            ))}
          </div>
          <div className="song-items">
            {shelf === 'mine' && (
              <button type="button" className="song-item add" onClick={onImport}>
                <span className="song-item-title">+ Add a song from a PDF or photo</span>
                <span className="muted small">Claude reads your sheet into chords and tab. It stays on this device.</span>
              </button>
            )}
            {songs.map((s) => (
              <button
                type="button"
                key={s.id}
                className={`song-item${s.id === song?.id ? ' on' : ''}`}
                aria-pressed={s.id === song?.id}
                onClick={() => { onPlace({ shelf, chosen: { ...place.chosen, [shelf]: s.id } }); setConfirming(false); }}
              >
                <span className="song-item-title">{s.title}</span>
                <span className="muted small">{s.meta.split(' · ').slice(0, 2).join(' · ')}</span>
                <span className="tags">
                  <span className="tag">{TAG[partOf(s)]}</span>
                  {s.imported && <span className="tag mine">Imported</span>}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="song-pane">
        {song ? (
          <SongView
            key={song.id}
            song={song}
            shapes={library.shapes}
            actions={
              <>
                {song.imported &&
                  (confirming ? (
                    <>
                      <button type="button" className="button danger" onClick={() => { setConfirming(false); onDelete(song); }}>Delete it</button>
                      <button type="button" className="button" onClick={() => setConfirming(false)}>Keep</button>
                    </>
                  ) : (
                    <button type="button" className="button" onClick={() => setConfirming(true)}>Delete</button>
                  ))}
                <button type="button" className="button" aria-pressed={wide} onClick={() => setWide(!wide)}>{wide ? 'Show the list' : 'Full width'}</button>
              </>
            }
          />
        ) : (
          <p className="muted">No songs here yet.</p>
        )}
      </div>
    </div>
  );
}
