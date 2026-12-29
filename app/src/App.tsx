// The app: three places with one bar on top, and the stand, which fills the screen as soon as there is music.
import { Component, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import { flushSync } from 'react-dom';
import { ImportPage, type ImportStatus } from './components/ImportPage';
import { SettingsPage, type Side } from './components/SettingsPage';
import { cleaned, isStale, keepDay, keptDay, settle, type Day } from './lessons/day';
import type { Step } from './lessons/types';
import { steps as guitarSteps } from './lessons/guitar';
import { steps as pianoSteps } from './lessons/piano/road';
import { asSong, pianoLibrary } from './lessons/piano/songs';
import { inItsTime, isWinter } from './lessons/songs';
import { Session } from './lessons/views/Session';
import { keepAnswer } from './lib/draft';
import { loadChoice, otherThan, saveChoice } from './lib/instrument';
import { library } from './lib/library';
import { isForPiano, type OwnSong } from './lib/own';
import { loadPlayed, mergePlayed, savePlayed, type Left, type Played } from './lib/played';
import { loadProgress, mergeProgress, noProgress, saveProgress, type Progress } from './lib/progress';
import { canWrite, clearSongs, deleteSong, keepStorage, loadSettings, loadSongs, saveSettings, saveSong, saveSongs, type Settings } from './lib/store';
import { wake } from './music/band';
import type { AnyPiece, Instrument } from './music/piece';
import type { Start } from './music/useMusic';
import { ignoreNextTap } from './piano/hooks';
import type { Lessons } from './shell/Begin';
import { First } from './shell/First';
import { Fingers, Frame, Sheet } from './shell/Frame';
import { PlaceAgain } from './shell/Place';
import { Read } from './shell/Read';
import type { Kind } from './shell/pages';
import { Road } from './shell/Road';
import { SkipAhead } from './shell/Skip';
import { SoFar, type SoFarPart } from './shell/SoFar';
import { Songs, inShelf, type ListLeft } from './shell/Songs';
import { Today } from './shell/Today';
import { Top, type Place, type TopProps } from './shell/Top';
import { forgetMove, isStaleMove, keepMove, lastMove, placing, skipsFrom, takenBack, wayBack, type Stand } from './shell/move';
import { forgetPicked, pick, pickedStep, unpick } from './shell/road';
import { groupsOf, isOwn, levelFor, pieceOf, skillOf, threeSongs } from './shell/songs';
import { SongStand, startOf } from './stand/SongStand';
import type { Song } from './types';

/** If a screen breaks, the others stay usable: the bar on top is still there. */
class Guard extends Component<{ top: TopProps; hidden?: boolean; onBack: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const { top, hidden, onBack } = this.props;
    const leave = (go: () => void) => () => { onBack(); go(); this.setState({ failed: false }); };
    return (
      <main className="bp-place bp-broken" role="alert" hidden={hidden}>
        <Top {...top} onPlace={(place) => leave(() => top.onPlace(place))()} />
        <div className="bp-card">
          <h1>This page has a problem</h1>
          <p className="bp-say">Your songs and your progress are safe.</p>
          <button type="button" className="bp-main" data-do="back" onClick={leave(() => top.onPlace('home'))}>Back to the start page</button>
        </div>
      </main>
    );
  }
}

const STORE_TROUBLE = 'This device would not store the song. Check that the browser is not in private mode and has free space, then try again.';
const READ_TROUBLE = 'Your own songs could not be read from this device. The songs that come with the app still work.';
const DELETE_TROUBLE = 'The song could not be deleted. Please try again.';
const WRITE_TROUBLE = 'This device keeps nothing for the app at the moment, so your progress is lost when you close it. Check that the browser is not in private mode and has free space.';
const MARKS: Record<ImportStatus, string | undefined> = { idle: undefined, reading: 'Claude is reading', ready: 'Claude has read your song', failed: 'The reading failed' };

/** The songs that come with the app for each instrument, and its road, for most of the year and for the winter. */
const LIBRARIES: Record<Instrument, Song[]> = { guitar: library.songs, piano: pianoLibrary };
const roadsOf = (steps: Step[]) => ({ year: inItsTime(steps, false), winter: inItsTime(steps, true) });
const ROADS: Record<Instrument, ReturnType<typeof roadsOf>> = { guitar: roadsOf(guitarSteps), piano: roadsOf(pianoSteps) };
/** What the app has for an instrument at this time of the year. */
const courseOf = (instrument: Instrument, now: number): Lessons => ({ instrument, steps: ROADS[instrument][isWinter(now) ? 'winter' : 'year'], songs: LIBRARIES[instrument] });
const instrumentOf = (song: OwnSong): Instrument => (isForPiano(song) ? 'piano' : 'guitar');
const songOf = (song: OwnSong): Song => (isForPiano(song) ? asSong(song) : song);

/** The progress on this device. A session that was left and is not picked up any more counts from here on. */
function progressOf(instrument: Instrument): Progress {
  const now = Date.now();
  const course = courseOf(instrument, now);
  return settle(course, cleaned(course.steps, loadProgress(instrument)), now);
}

type Screen = null
  | { name: 'session'; length: 'long' | 'short'; day: Day | null }
  /** `kept`: how the song is left counts for the next time. A song the way a step plays it changes nothing in the list. */
  | { name: 'song'; piece: AnyPiece; atOnce: boolean; start: Start; kept: boolean };

/**
 * A page beside Today and the Road: the skip that is looked at, a step that is read, or the tiles that place the player again. Nothing is stored
 * while it is open, so it is simply gone when a place is opened or the app is loaded again.
 */
type Aside = null
  | { name: 'skip'; to?: string }
  | { name: 'read'; step: Step; from: Kind }
  /** `first`: the tiles come before the very first session. `from`: the skip page they were opened from. */
  | { name: 'place'; first?: boolean; from?: Aside };

/** Until something has been played or answered, both doors of the first page stay open. */
const untouched = (progress: Progress): boolean =>
  !progress.sessions.length && !progress.chosen && ![progress.done, progress.checks, progress.cards].some((some) => Object.keys(some).length);

/** How the places were left when a song was opened from them. */
const nothingLeft = (): { list: ListLeft; step: string } => ({ list: { top: 0, shelf: '', text: '' }, step: '' });

/** What the bar on top and the page for a new song need from the instrument that is shown. */
interface Inside {
  goTo: (place: Place) => void;
  /** A song that was just saved goes on the stand. */
  openSaved: (song: OwnSong) => void;
}

/** What both instruments share: the player's own songs, the settings, and the sheet that is being read. */
export function App() {
  const [instrument, setInstrument] = useState(loadChoice);
  const [place, setPlace] = useState<Place>('home');
  // It stays open when the player changes to the other instrument, to look at the numbers of both.
  const [soFar, setSoFar] = useState<SoFarPart | null>(null);
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [own, setOwn] = useState<OwnSong[]>([]);
  const [importStatus, setImportStatus] = useState<ImportStatus>('idle');
  const [trouble, setTrouble] = useState(() => (canWrite() ? '' : WRITE_TROUBLE));
  const inside = useRef<Inside | null>(null);

  const refresh = useCallback(async () => {
    try {
      setOwn(await loadSongs());
      setTrouble((before) => (before === READ_TROUBLE ? '' : before));
    } catch {
      setTrouble((before) => before || READ_TROUBLE);
    }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    if (trouble) return; // it was said at the start
    const onUnsaved = () => setTrouble(WRITE_TROUBLE);
    window.addEventListener('unsaved', onUnsaved);
    return () => window.removeEventListener('unsaved', onUnsaved);
  }, []);

  const goTo = (next: Place) => inside.current?.goTo(next);
  const change = (next: Instrument) => { saveChoice(next); setSoFar((part) => part && 'page'); setInstrument(next); };
  const save = async (song: OwnSong) => {
    try {
      await saveSong(song);
    } catch {
      throw new Error(STORE_TROUBLE);
    }
    void keepStorage();
    await refresh();
    // A song for the other instrument takes the player there, because only there it stands in the list.
    flushSync(() => { if (instrumentOf(song) !== instrument) change(instrumentOf(song)); setPlace('songs'); });
    inside.current?.openSaved(song);
  };

  const top: TopProps = { place, onPlace: goTo, instrument, onInstrument: change, mark: MARKS[importStatus] };
  const adding = place === 'add';
  return (
    <div className="app">
      {/* The other instrument begins anew, with everything that is stored for it. */}
      <Practice key={instrument} ref={inside} top={top} onPlace={setPlace} soFar={soFar} onSoFar={setSoFar} own={own} refresh={refresh} trouble={trouble} onTrouble={setTrouble}
        settings={settings} onSettings={(next) => { saveSettings(next); setSettings(next); }} />
      {/* This page keeps its work while another one is open, also of the other instrument, so that a reading that has started is not lost. */}
      {/* An answer that breaks the page would break it every time, so it goes. The pages stay and can be read again. */}
      <Guard top={top} hidden={!adding} onBack={() => void keepAnswer(null)}>
        <main className="bp-place" hidden={!adding}>
          <Top {...top} />
          <ImportPage active={adding} instrument={instrument} settings={settings} onSave={save} onSettings={() => goTo('settings')} onStatus={setImportStatus} />
        </main>
      </Guard>
    </div>
  );
}

interface PracticeProps {
  ref: Ref<Inside>;
  top: TopProps;
  onPlace: (place: Place) => void;
  /** The page "So far" or one of its lists lies over Today or the Road. */
  soFar: SoFarPart | null;
  onSoFar: (part: SoFarPart | null) => void;
  /** The own songs of both instruments. */
  own: OwnSong[];
  refresh: () => Promise<void>;
  trouble: string;
  onTrouble: (trouble: string) => void;
  settings: Settings;
  onSettings: (settings: Settings) => void;
}

/** One instrument: its places, its sessions and its songs. */
function Practice({ ref, top, onPlace, soFar, onSoFar, own, refresh, trouble, onTrouble, settings, onSettings }: PracticeProps) {
  const { place, instrument } = top;
  const [screen, setScreen] = useState<Screen>(null);
  const [aside, setAside] = useState<Aside>(null);
  const [progress, setProgress] = useState<Progress>(() => progressOf(instrument));
  const [played, setPlayed] = useState<Played>(() => loadPlayed(instrument));
  // The time is taken when a place is opened, so that nothing on it changes while one looks at it.
  const [now, setNow] = useState(Date.now);
  const left = useRef(nothingLeft());
  const mine = useMemo(() => own.filter((song) => instrumentOf(song) === instrument).map(songOf), [own]);
  // A session keeps the songs it began with, because the season only changes with the time above.
  const { steps } = courseOf(instrument, now);
  const course = useMemo((): Lessons => ({ instrument, steps, songs: [...mine, ...LIBRARIES[instrument]] }), [steps, mine]);
  const { songs } = course;
  const skill = useMemo(() => skillOf(course, progress, now), [progress, now]);

  const changeProgress = useCallback((next: Progress) => setProgress(saveProgress(next, instrument)), []);
  const changePlayed = (how: (played: Played) => Played) => setPlayed((before) => { const next = how(before); savePlayed(next, instrument); return next; });
  /** Writes down the session that was left, when it can not go on any more, or with `all` in any case. */
  const settled = (all = false): Progress => {
    const after = settle(course, progress, Date.now(), all);
    if (after !== progress) setProgress(after);
    return after;
  };
  const arrive = () => { settled(); setNow(Date.now()); };
  const goTo = (next: Place) => { left.current = nothingLeft(); arrive(); setAside(null); onSoFar(null); onPlace(next); };
  /** Another page comes where the finger has just been, so a second quick tap is not meant for it. */
  const turnTo = (next: Aside) => { ignoreNextTap(); arrive(); setAside(next); };
  const turnSoFar = (next: SoFarPart | null) => { ignoreNextTap(); arrive(); onSoFar(next); };
  const back = () => { arrive(); setScreen(null); };

  // On the Home Screen the app stays open for days. When it comes back, the page shows the day it is now.
  const awake = useRef(() => {});
  awake.current = () => { if (!screen) arrive(); else if (screen.name === 'session' && isStale(course, Date.now())) back(); };
  useEffect(() => {
    const onChange = () => { if (document.visibilityState === 'visible') awake.current(); };
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);

  const show = (piece: AnyPiece, atOnce: boolean, start: Start, kept: boolean) => {
    wake();
    const next: Screen = { name: 'song', piece, atOnce, start, kept };
    // A song that starts at once has to start within the tap, or the iPad gives no sound.
    if (atOnce) flushSync(() => setScreen(next)); else setScreen(next);
  };
  const open = (piece: AnyPiece, atOnce: boolean) => {
    const { at: _, times: __, offered, ...how } = played[piece.id] ?? {};
    const first = startOf(piece);
    const level = levelFor(piece, skill);
    // A song played only inside a session has no way of its own yet. And when the road has led further since a song was left,
    // it opens on the level that stands in the list, slowly at first. What else the player chose stays.
    const further = level !== undefined && offered !== undefined && level > offered && level > (how.level ?? 0);
    show(piece, atOnce, how.view === undefined ? { ...first, level: level ?? first.level } : further ? { ...how, level, tempo: Math.min(how.tempo ?? piece.tempo, first.tempo ?? piece.tempo) } : how, true);
  };
  const begin = (length: 'long' | 'short', goOn: boolean) => {
    wake();
    void keepStorage();
    const day = goOn ? keptDay(course, Date.now()) : null;
    if (!day) settled(true);
    setScreen({ name: 'session', length, day });
  };
  useImperativeHandle(ref, () => ({ goTo, openSaved: (song) => { left.current = nothingLeft(); open(pieceOf(songOf(song)), false); } }));

  const remove = async (id: string) => {
    try {
      await deleteSong(id);
    } catch {
      onTrouble(DELETE_TROUBLE);
      back();
      return;
    }
    changePlayed(({ [id]: _, ...rest }) => rest);
    await refresh();
    back();
  };
  const other = otherThan(instrument);
  const restore = async (some: OwnSong[], sides: Record<Instrument, Partial<Side>>) => {
    await saveSongs(some);
    const [here, there] = [sides[instrument], sides[other]];
    // What a backup brings is not what the last skip left, so there is nothing to take back any more.
    // A session that waits belongs to the time before the backup: at its end everything in it would be news. So it is written down first.
    if (here.progress) { forgetMove(instrument); changeProgress(mergeProgress(settled(true), cleaned(steps, here.progress))); }
    if (here.played) { const add = here.played; changePlayed((before) => mergePlayed(before, add)); }
    if (there.progress) {
      const at = Date.now();
      const course = courseOf(other, at);
      forgetMove(other);
      saveProgress(mergeProgress(settle(course, progressOf(other), at, true), cleaned(course.steps, there.progress)), other);
    }
    if (there.played) savePlayed(mergePlayed(loadPlayed(other), there.played), other);
    void keepStorage();
    await refresh();
  };
  const deleteAll = async () => { await clearSongs(); await refresh(); };
  const startOver = () => { keepDay(null, instrument); forgetPicked(instrument); forgetMove(instrument); changeProgress(noProgress()); };

  /**
   * A skip or a placement. The session that was left belonged to the old place, so it is written down first. What the move
   * changes is kept beside the progress, so that Today can offer the way back, and the note of a step that was picked on the
   * Road is kept in step with it.
   */
  const move = (how: (before: Progress, at: number) => Stand | undefined): boolean => {
    const before = settled(true);
    const at = Date.now();
    const after = how(before, at);
    if (!after) return false;
    keepMove(course, before, after.progress, at, after.picked);
    changeProgress(after.progress);
    return true;
  };
  const skipTo = (to: Step) => {
    // After a skip no step is picked: the one that was is behind the player.
    move((before, at) => { const skip = skipsFrom(course, before, at).find((one) => one.to === to); return skip && { progress: skip.after, picked: null }; });
    ignoreNextTap();
    setNow(Date.now());
    setAside(null);
    onPlace('home');
  };
  const usePlace = (ticked: boolean[], first: boolean) => {
    // With nothing ticked the first evening is the one of the door "I already play a little", and there is nothing to take back.
    if (first && !ticked.some(Boolean)) changeProgress({ ...progress, start: 'finding' });
    else move((before, at) => placing(course, before, pickedStep(before, instrument), ticked, at));
    setAside(null);
    if (first) { begin('long', false); return; }
    ignoreNextTap();
    setNow(Date.now());
    onPlace('home');
  };
  /** The way back from the last skip or placement. A session that was begun at the new place is written down, and what it earned stays. */
  const takeBack = () => {
    const moved = lastMove(progress, instrument);
    if (!moved) return;
    ignoreNextTap();
    changeProgress(takenBack(course, settled(true), moved, Date.now()));
    setNow(Date.now());
  };
  // After the first session at the new place the way back is gone, and what was written down for it only lies around.
  useEffect(() => { if (isStaleMove(progress, instrument)) forgetMove(instrument); }, [progress]);

  // Until something has been played or answered, both doors stay open, also after a wrong tap on one of them.
  const fresh = untouched(progress) && !keptDay(course, now);
  const undo = useMemo(() => wayBack(course, progress, now), [course, progress, now]);
  /** The words of the way back: the step of before, unless the step of today would stay the same or there was none. */
  const undoWords = !undo ? undefined : untouched(undo.progress) ? 'Back to the beginning' : undo.same ? 'Back to how it was' : undo.step ? `Back to step ${undo.number}` : 'Back to the end of the road';
  const offers = useMemo(() => threeSongs(songs, skill, progress, played, now), [songs, skill, progress, played, now]);

  const inside = () => {
    if (screen?.name === 'session') {
      return <Session instrument={instrument} steps={steps} songs={songs} progress={progress} onProgress={changeProgress} length={screen.length} resume={screen.day} onLeave={back} Frame={Frame} Sheet={Sheet} Fingers={Fingers} />;
    }
    if (screen?.name === 'song') {
      const { piece, kept } = screen;
      // The next song is the next one of the list the player looks at.
      const pieces = songs.map(pieceOf);
      const listed = inShelf(pieces, left.current.list.shelf);
      const all = groupsOf(listed.length > 1 ? listed : pieces, skill).flatMap((group) => group.songs);
      const next = all[(all.findIndex((p) => p.id === piece.id) + 1) % all.length];
      const note = (what: (left: Left) => Partial<Left>) => changePlayed((before) => { const last = before[piece.id] ?? { at: 0, times: 0 }; return { ...before, [piece.id]: { ...last, ...what(last) } }; });
      return (
        <SongStand key={`${piece.id} ${kept}`} piece={piece} atOnce={screen.atOnce} start={screen.start} next={next} onLeave={back} onNext={() => open(next, false)}
          onPlayed={() => note((last) => ({ at: Date.now(), times: Date.now() - last.at > 3_600_000 ? last.times + 1 : last.times }))}
          onKeep={(start) => { if (kept) note(() => ({ ...start, offered: instrument === 'piano' ? levelFor(piece, skill) ?? 0 : undefined })); }}
          onDelete={isOwn(piece) ? () => remove(piece.id) : undefined} />
      );
    }
    if (aside?.name === 'skip' && (place === 'home' || place === 'road')) {
      return <SkipAhead top={top} lessons={course} progress={progress} now={now} to={aside.to} onSkip={skipTo} onBack={() => turnTo(null)} onPlace={(to) => turnTo({ name: 'place', from: { name: 'skip', to: to.id } })} />;
    }
    if (aside?.name === 'read' && place === 'road') {
      return <Read lessons={course} progress={progress} now={now} step={aside.step} from={aside.from} onBack={() => turnTo(null)} />;
    }
    if (aside?.name === 'place' && (place === 'home' || place === 'road')) {
      const { first = false, from = null } = aside;
      return <PlaceAgain top={top} lessons={course} progress={progress} now={now} first={first} onUse={(ticked) => usePlace(ticked, first)} onBack={() => turnTo(from)} onLeave={() => turnTo(null)} />;
    }
    if (soFar && (place === 'home' || place === 'road')) {
      return <SoFar top={top} lessons={course} progress={progress} now={now} part={soFar} onPart={turnSoFar} onSong={(piece) => open(piece, false)} onBack={() => turnSoFar(null)} />;
    }
    switch (place) {
      case 'home':
        return fresh
          ? <First instrument={instrument} top={top} own={mine.length} offers={offers} onStart={() => { changeProgress({ ...progress, start: 'nothing' }); begin('long', false); }} onPlace={() => turnTo({ name: 'place', first: true })} onSong={(piece) => open(piece, true)} />
          : <Today top={top} lessons={course} progress={progress} offers={offers} now={now} onStart={begin} onSong={(piece) => open(piece, true)}
              onSkip={() => turnTo({ name: 'skip' })} onPlace={() => turnTo({ name: 'place' })} onSoFar={() => turnSoFar('page')} back={undoWords} onBack={takeBack} />;
      case 'road':
        return (
          <Road top={top} lessons={course} progress={progress} now={now} looked={left.current.step} onLook={(step) => { left.current.step = step; }}
            onStart={(goOn) => begin('long', goOn)} onSong={(piece, start) => show(piece, false, start, false)}
            onRead={(step, from) => turnTo({ name: 'read', step, from })}
            onPick={(step) => changeProgress(pick(course, settled(true), step, Date.now()))} onUnpick={() => changeProgress(unpick(settled(true), instrument))}
            onSkip={(step) => turnTo({ name: 'skip', to: step.id })} onPlace={() => turnTo({ name: 'place' })} onSoFar={() => turnSoFar('page')} />
        );
      case 'songs':
        return <Songs top={top} songs={songs} skill={skill} left={left.current.list} onLeft={(list) => { left.current.list = list; }} onOpen={(piece) => open(piece, false)} onAdd={() => goTo('add')} />;
      case 'settings': {
        const sides = { [instrument]: { progress, played }, [other]: { progress: progressOf(other), played: loadPlayed(other) } } as Record<Instrument, Side>;
        return (
          <main className="bp-place">
            <Top {...top} />
            <SettingsPage instrument={instrument} settings={settings} onChange={onSettings} imported={own} sides={sides} onRestore={restore} onDeleteAll={deleteAll} onStartOver={startOver} />
          </main>
        );
      }
      case 'add':
        return null;
    }
  };

  return (
    <>
      {trouble && !screen && (
        <div className="bp-trouble" role="alert">
          <p>{trouble}</p>
          {trouble === READ_TROUBLE && <button type="button" onClick={() => void refresh()}>Try again</button>}
          <button type="button" onClick={() => onTrouble('')}>Close</button>
        </div>
      )}
      {/* What broke a session may break it again, so it does not go on. What was done in it counts. */}
      <Guard key={`${place} ${screen?.name ?? ''} ${aside?.name ?? ''} ${soFar ?? ''}`} top={top} onBack={() => { if (screen?.name === 'session') settled(true); setScreen(null); onSoFar(null); }}>{inside()}</Guard>
    </>
  );
}
