// The app: a menu on the left and one screen at a time on the right.
import { Component, useCallback, useEffect, useState, type ReactNode } from 'react';
import { ImportPage, type ImportStatus } from './components/ImportPage';
import { SettingsPage } from './components/SettingsPage';
import { Sidebar, type Page } from './components/Sidebar';
import { SongsPage } from './components/SongsPage';
import { clearSongs, deleteSong, keepStorage, loadPlace, loadSettings, loadSongs, savePlace, saveSettings, saveSong, saveSongs, type Place, type Settings } from './lib/store';
import type { Song } from './types';

/** If a screen breaks, the menu and the other screens stay usable. */
class Guard extends Component<{ resetKey: string; shown?: boolean; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidUpdate(previous: { resetKey: string }) {
    if (previous.resetKey !== this.props.resetKey && this.state.failed) this.setState({ failed: false });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    if (this.props.shown === false) return null;
    return (
      <div className="page">
        <div className="notice bad" role="alert">
          <strong>This screen ran into a problem</strong>
          <span>Pick another song or screen, or try again.</span>
          <button type="button" className="button" onClick={() => this.setState({ failed: false })}>Try again</button>
        </div>
      </div>
    );
  }
}

const STORE_TROUBLE = 'This device would not store the song. Check that the browser is not in private mode and has free space, then try again.';

export function App() {
  const [page, setPage] = useState<Page>('songs');
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [imported, setImported] = useState<Song[]>([]);
  const [place, setPlace] = useState<Place>(loadPlace);
  const [importStatus, setImportStatus] = useState<ImportStatus>('idle');
  const [trouble, setTrouble] = useState('');

  const refresh = useCallback(async () => {
    try {
      setImported(await loadSongs());
      setTrouble('');
    } catch {
      setTrouble('Your own songs could not be read from this device. The songs that come with the app still work.');
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const changeSettings = (next: Settings) => {
    saveSettings(next);
    setSettings(next);
  };

  const changePlace = (next: Place) => {
    savePlace(next);
    setPlace(next);
  };

  const save = async (song: Song) => {
    try {
      await saveSong(song);
    } catch {
      throw new Error(STORE_TROUBLE);
    }
    void keepStorage();
    await refresh();
    changePlace({ shelf: 'mine', chosen: { ...place.chosen, mine: song.id } });
    setPage('songs');
  };

  const remove = async (song: Song) => {
    try {
      await deleteSong(song.id);
    } catch {
      setTrouble('The song could not be deleted.');
      return;
    }
    await refresh();
  };

  const restore = async (songs: Song[]) => {
    await saveSongs(songs);
    void keepStorage();
    await refresh();
  };

  const deleteAll = async () => {
    await clearSongs();
    await refresh();
  };

  return (
    <div className="app">
      <Sidebar page={page} onPage={setPage} importStatus={importStatus} />
      <main>
        {trouble && <div className="notice bad banner" role="alert">{trouble}</div>}
        {page === 'songs' && (
          <Guard resetKey={`${place.shelf}:${place.chosen[place.shelf] ?? ''}`}>
            <SongsPage imported={imported} place={place} onPlace={changePlace} onDelete={remove} onImport={() => setPage('import')} />
          </Guard>
        )}
        <Guard resetKey="import" shown={page === 'import'}>
          <ImportPage active={page === 'import'} settings={settings} onSave={save} onSettings={() => setPage('settings')} onStatus={setImportStatus} />
        </Guard>
        {page === 'settings' && (
          <Guard resetKey="settings">
            <SettingsPage settings={settings} onChange={changeSettings} imported={imported} onRestore={restore} onDeleteAll={deleteAll} />
          </Guard>
        )}
      </main>
    </div>
  );
}
