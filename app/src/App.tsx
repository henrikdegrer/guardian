// The app: three places with one bar on top, and the stand, which fills the screen as soon as there is music.
import { Component, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { ImportPage, type ImportStatus } from './components/ImportPage';
import { SettingsPage } from './components/SettingsPage';
import { cleaned, keptDay, settle } from './lessons/day';
import { steps } from './lessons/guitar';
import { Session } from './lessons/views/Session';
import { library } from './lib/library';
import { loadPlayed, mergePlayed, savePlayed, type Left, type Played } from './lib/played';
import { loadProgress, mergeProgress, noProgress, saveProgress, type Progress } from './lib/progress';
import { clearSongs, keepStorage, loadSettings, loadSongs, saveSettings, saveSong, saveSongs, type Settings } from './lib/store';
import { wake } from './music/band';
import type { AnyPiece } from './music/piece';
import type { Start } from './music/useMusic';
import { First } from './shell/First';
import { Frame, Sheet } from './shell/Frame';
import { Road } from './shell/Road';
import { Songs } from './shell/Songs';
import { Today } from './shell/Today';
import { Top, type Place } from './shell/Top';
import { groupsOf, knownChords, pieceOf } from './shell/songs';
import { SongStand, startOf } from './stand/SongStand';
import type { Song } from './types';

/** If a screen breaks, the others stay usable. */
class Guard extends Component<{ onBack: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="bp-place bp-broken" role="alert">
        <div className="bp-card">
          <h1>This screen ran into a problem</h1>
          <p className="bp-say">Your songs and your progress are safe.</p>
          <button type="button" className="bp-main" data-do="back" onClick={() => { this.setState({ failed: false }); this.props.onBack(); }}>Back to the start</button>
        </div>
      </main>
    );
  }
}

const STORE_TROUBLE = 'This device would not store the song. Check that the browser is not in private mode and has free space, then try again.';
const MARKS: Record<ImportStatus, string | undefined> = { idle: undefined, reading: 'Claude is reading', ready: 'Claude has read your song', failed: 'The reading failed' };

type Screen = null | { name: 'session'; length: 'long' | 'short'; goOn: boolean } | { name: 'song'; piece: AnyPiece; atOnce: boolean; start: Start };

export function App() {
  const [place, setPlace] = useState<Place>('home');
  const [screen, setScreen] = useState<Screen>(null);
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [own, setOwn] = useState<Song[]>([]);
  // A session that was left and is not picked up any more counts from here on.
  const [progress, setProgress] = useState<Progress>(() => settle({ steps, songs: library.songs }, cleaned(steps, loadProgress()), Date.now()));
  const [played, setPlayed] = useState<Played>(loadPlayed);
  const [importStatus, setImportStatus] = useState<ImportStatus>('idle');
  const [trouble, setTrouble] = useState('');
  // The time is taken when a place is opened, so that nothing on it changes while one looks at it.
  const [now, setNow] = useState(Date.now);
  const songs = useMemo(() => [...own, ...library.songs], [own]);

  const refresh = useCallback(async () => {
    try {
      setOwn(await loadSongs());
      setTrouble('');
    } catch {
      setTrouble('Your own songs could not be read from this device. The songs that come with the app still work.');
    }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);

  const changeProgress = useCallback((next: Progress) => { saveProgress(next); setProgress(next); }, []);
  const changePlayed = (how: (played: Played) => Played) => setPlayed((before) => { const next = how(before); savePlayed(next); return next; });
  const changeSettings = (next: Settings) => { saveSettings(next); setSettings(next); };
  const goTo = (next: Place) => { setNow(Date.now()); setPlace(next); };
  const back = () => { setNow(Date.now()); setScreen(null); };

  const open = (piece: AnyPiece, atOnce: boolean, start?: Start) => {
    wake();
    const left = played[piece.id];
    const next: Screen = { name: 'song', piece, atOnce, start: start ?? (left ? { view: left.view, level: left.level, tempo: left.tempo, loop: left.loop } : startOf(piece)) };
    // A song that starts at once has to start within the tap, or the iPad gives no sound.
    if (atOnce) flushSync(() => setScreen(next)); else setScreen(next);
  };
  const begin = (length: 'long' | 'short', goOn: boolean) => {
    wake();
    void keepStorage();
    if (!goOn) setProgress((before) => settle({ steps, songs }, before, Date.now(), true));
    setScreen({ name: 'session', length, goOn });
  };

  const save = async (song: Song) => {
    try {
      await saveSong(song);
    } catch {
      throw new Error(STORE_TROUBLE);
    }
    void keepStorage();
    await refresh();
    setPlace('songs');
    open(pieceOf(song), false);
  };
  const restore = async (some: Song[], lessons: Progress | null, stand: Played | null) => {
    await saveSongs(some);
    if (lessons) changeProgress(mergeProgress(progress, cleaned(steps, lessons)));
    if (stand) changePlayed((before) => mergePlayed(before, stand));
    void keepStorage();
    await refresh();
  };
  const deleteAll = async () => { await clearSongs(); await refresh(); };

  const top = { place, onPlace: goTo, mark: MARKS[importStatus] };
  const fresh = !progress.start && progress.sessions.length === 0;

  const inside = () => {
    if (screen?.name === 'session') {
      return <Session steps={steps} songs={songs} progress={progress} onProgress={changeProgress} length={screen.length} resume={screen.goOn ? keptDay(steps, Date.now()) : null} onLeave={back} Frame={Frame} Sheet={Sheet} />;
    }
    if (screen?.name === 'song') {
      const { piece } = screen;
      const all = groupsOf(songs.map(pieceOf), knownChords(steps, progress)).flatMap((group) => group.songs);
      const next = all[(all.findIndex((p) => p.id === piece.id) + 1) % all.length];
      const note = (what: (left: Left) => Partial<Left>) => changePlayed((before) => { const left = before[piece.id] ?? { at: 0, times: 0 }; return { ...before, [piece.id]: { ...left, ...what(left) } }; });
      return (
        <SongStand key={piece.id} piece={piece} atOnce={screen.atOnce} start={screen.start} next={next} onLeave={back} onNext={() => open(next, false)}
          onPlayed={() => note((left) => ({ at: Date.now(), times: Date.now() - left.at > 3_600_000 ? left.times + 1 : left.times }))}
          onKeep={(start) => note(() => start)} />
      );
    }
    switch (place) {
      case 'home':
        return fresh
          ? <First top={top} onStart={(start) => { changeProgress({ ...progress, start }); begin('long', false); }} />
          : <Today top={top} steps={steps} songs={songs} progress={progress} played={played} now={now} onStart={begin} onSong={(piece) => open(piece, true)} />;
      case 'road':
        return <Road top={top} steps={steps} songs={songs} progress={progress} now={now} onStart={(goOn) => begin('long', goOn)} onSong={(piece, start) => open(piece, false, start)}
          onChoose={(step) => { changeProgress({ ...progress, start: progress.start ?? 'found', chosen: step.id }); goTo('home'); }} />;
      case 'songs':
        return <Songs top={top} steps={steps} songs={songs} progress={progress} onOpen={(piece) => open(piece, false)} onAdd={() => goTo('add')} />;
      case 'settings':
        return (
          <main className="bp-place">
            <Top {...top} />
            <SettingsPage settings={settings} onChange={changeSettings} imported={own} progress={progress} played={played} onRestore={restore} onDeleteAll={deleteAll} onStartOver={() => changeProgress(noProgress())} />
          </main>
        );
      case 'add':
        return null;
    }
  };

  return (
    <div className="app">
      {trouble && !screen && <div className="notice bad banner" role="alert">{trouble}</div>}
      <Guard onBack={() => { setPlace('home'); back(); }}>{inside()}</Guard>
      {/* This page keeps its work while another one is open, so that a reading that has started is not lost. */}
      <main className="bp-place" hidden={!!screen || place !== 'add'}>
        <Top {...top} />
        <ImportPage active={!screen && place === 'add'} settings={settings} onSave={save} onSettings={() => goTo('settings')} onStatus={setImportStatus} />
      </main>
    </div>
  );
}
