// Add a song from photos, pictures or a PDF: take or choose the pages, let Claude read them, check the result, save it.
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useScreenOn } from '../lib/awake';
import { DEFAULT_MODEL, ReadFailure, explain, readSheet, type ReadResult } from '../lib/claude';
import { keepAnswer, keepHint, keepInstrument, loadAnswer, loadHint, loadInstrument, type Waiting } from '../lib/draft';
import { barChords, findShape } from '../lib/engine';
import { MAX_PAGES, canTakePhotos } from '../lib/files';
import { library } from '../lib/library';
import { isForPiano, type OwnSong } from '../lib/own';
import { useSheetPages } from '../lib/pages';
import { sheetToSong } from '../lib/sheet';
import type { Settings } from '../lib/store';
import { CameraIcon } from '../music/icons';
import type { Instrument } from '../music/piece';
import { pianoSheetToSong } from '../piano/sheet';
import { PageStrip } from './PageStrip';
import { Review, type Correction } from './Review';

/** What the Add a song screen is doing, for the mark on its menu button. */
export type ImportStatus = 'idle' | 'reading' | 'ready' | 'failed';

interface Props {
  /** The screen keeps its work while another screen is open, so a read that has started is not lost. */
  active: boolean;
  /** Who plays from the next sheet. The player can say otherwise on the page. */
  instrument: Instrument;
  settings: Settings;
  /** Saves the song on this device. Rejects with a message for the player if that fails. */
  onSave: (song: OwnSong) => Promise<void>;
  onSettings: () => void;
  onStatus: (status: ImportStatus) => void;
}

type Stage =
  | { name: 'choose' }
  | { name: 'reading'; since: number; characters: number }
  | { name: 'review'; song: OwnSong; problems: string[]; result: ReadResult; saveError: string }
  | { name: 'failed'; message: string; needsKey: boolean; seen: boolean };

/** Builds the song from Claude's answer and lists what the player should check. What the player has corrected already is kept. */
function reviewOf({ song: kept, ...result }: Waiting): Stage {
  const id = `my-${Date.now().toString(36)}`;
  const { song: made, problems } = result.instrument === 'piano' ? pianoSheetToSong(result.sheet, id) : sheetToSong(result.sheet, id);
  const song = kept ?? made;
  const missing = isForPiano(song) ? [] : [...new Set(barChords(song).flatMap((bar) => bar.split(' ').filter(Boolean)))].filter((name) => !findShape(library.shapes, name));
  if (missing.length) {
    const many = missing.length > 1;
    problems.push(`The app has no picture and no sound for ${missing.join(', ')}. The name${many ? 's' : ''} still stand${many ? '' : 's'} in the song.`);
  }
  return { name: 'review', song, problems, result, saveError: '' };
}

/** What the page says about the two ways to read a sheet. */
const WORDS = {
  guitar: { name: 'Guitar', into: 'chords and tab', from: 'sheet music, tab, or words with chord names' },
  piano: { name: 'Piano', into: 'notes for both hands', from: 'piano music, a tune, or words with chord names' },
};
const INSTRUMENTS: Instrument[] = ['guitar', 'piano'];

export function ImportPage({ active, instrument, settings, onSave, onSettings, onStatus }: Props) {
  const { pages, loaded, busy, troubles, add, turn, moveUp, remove, clear } = useSheetPages();
  const [hint, setHint] = useState('');
  const [chosen, setChosen] = useState<Instrument | null>(null);
  /** The choice from last time has been read. */
  const [known, setKnown] = useState(false);
  const reader = chosen ?? instrument;
  const [stage, setStage] = useState<Stage>({ name: 'choose' });
  const [seconds, setSeconds] = useState(0);
  const abort = useRef<AbortController | null>(null);
  const putAway = useRef(false);
  const [camera] = useState(canTakePhotos);

  // A read can take minutes. If the screen went dark in the middle, the device would cut the connection.
  useScreenOn(stage.name === 'reading' || (active && stage.name === 'review'), stage.name === 'reading');

  useEffect(() => () => abort.current?.abort(), []);

  // An answer that was not saved before the app was closed waits here to be checked.
  useEffect(() => {
    void loadHint().then((stored) => setHint((typed) => typed || stored));
    void loadInstrument().then((stored) => { setChosen((now) => now ?? stored); setKnown(true); });
    void loadAnswer().then((answer) => {
      if (answer) setStage((s) => (s.name === 'choose' ? reviewOf(answer) : s));
    });
  }, []);

  // Kept with every correction, so a restart brings back the same song, under the same id.
  useEffect(() => {
    if (stage.name === 'review') void keepAnswer({ ...stage.result, song: stage.song });
  }, [stage]);

  const since = stage.name === 'reading' ? stage.since : 0;
  useEffect(() => {
    if (!since) return;
    const timer = window.setInterval(() => setSeconds(Math.round((Date.now() - since) / 1000)), 500);
    // Remembered for the message: a device often cuts the connection of an app that is not on the screen.
    putAway.current = false;
    const onChange = () => {
      if (document.visibilityState === 'hidden') putAway.current = true;
    };
    document.addEventListener('visibilitychange', onChange);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onChange);
    };
  }, [since]);

  // The menu marks a read that failed while another screen was open, until the player has seen why.
  const unseen = stage.name === 'failed' && !stage.seen;
  const status: ImportStatus = stage.name === 'reading' ? 'reading' : stage.name === 'review' ? 'ready' : unseen && !active ? 'failed' : 'idle';
  useEffect(() => onStatus(status), [status, onStatus]);
  useEffect(() => {
    if (active && unseen) setStage((s) => (s.name === 'failed' ? { ...s, seen: true } : s));
  }, [active, unseen]);

  // What went wrong can name a page by its number, so the message goes when the numbers change. Turning a page keeps them.
  // It goes as well when the key or the model was changed in the settings.
  const order = pages.map((page) => page.id).join();
  useEffect(() => setStage((s) => (s.name === 'failed' ? { name: 'choose' } : s)), [order, settings]);

  const addFiles = (event: ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.target.files ?? [])];
    event.target.value = ''; // so the same file can be chosen again
    if (files.length) add(files); // none if the camera was closed without a photo
  };

  const changeHint = (text: string) => {
    setHint(text);
    void keepHint(text);
  };

  const choose = (next: Instrument) => {
    setChosen(next);
    void keepInstrument(next);
  };
  // The pages are for the instrument that was showing when the first one came, unless the player says otherwise. A look at
  // the other instrument does not change that, and without a page there is nothing the choice could belong to.
  const some = pages.length > 0;
  useEffect(() => {
    if (!known || !loaded) return;
    if (some && !chosen) choose(instrument);
    if (!some && chosen) { setChosen(null); void keepInstrument(null); }
  }, [known, loaded, some]);

  const read = async () => {
    if (!pages.length) return;
    const controller = new AbortController();
    abort.current = controller;
    setSeconds(0);
    setStage({ name: 'reading', since: Date.now(), characters: 0 });
    try {
      const result = await readSheet({
        instrument: reader,
        apiKey: settings.apiKey,
        model: settings.model || DEFAULT_MODEL,
        pages,
        hint,
        signal: controller.signal,
        onProgress: (characters) => setStage((s) => (s.name === 'reading' ? { ...s, characters } : s)),
      });
      if (!result.sheet.bars.length) throw new ReadFailure('Claude found no bars on the sheet, so there is no song to show. Photograph the page again, or write below what to read.', 'not-music');
      setStage(reviewOf(result));
    } catch (error) {
      const failure = explain(error);
      const cut = failure.kind === 'offline' && putAway.current;
      if (failure.kind === 'stopped') setStage({ name: 'choose' });
      else setStage({ name: 'failed', message: cut ? 'The connection was cut while the screen was locked or another app was open. Your pages are still here: read them again and keep this app on the screen.' : failure.message, needsKey: failure.kind === 'key', seen: false });
    }
  };

  const edit = (patch: Correction) => setStage((s) => (s.name === 'review' ? { ...s, song: { ...s.song, ...patch } } : s));

  /** Leaves the review. The pages stay, so they can be read again. */
  const backToPages = () => {
    void keepAnswer(null);
    setStage({ name: 'choose' });
  };

  const save = async (song: OwnSong) => {
    try {
      await onSave(song);
      clear();
      changeHint('');
      backToPages();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'The song could not be saved on this device.';
      setStage((s) => (s.name === 'review' ? { ...s, saveError: message } : s));
    }
  };

  if (!active) return null;

  if (stage.name === 'review') {
    return <Review key={stage.song.id} song={stage.song} problems={stage.problems} result={stage.result} pages={pages} saveError={stage.saveError} onEdit={edit} onSave={save} onDiscard={backToPages} />;
  }

  const reading = stage.name === 'reading';
  const full = pages.length >= MAX_PAGES;
  const none = pages.length === 0;
  const noKey = !settings.apiKey || (stage.name === 'failed' && stage.needsKey);

  // The camera where there is one, otherwise the files.
  const photo = <input type="file" accept="image/*" capture="environment" aria-label={none ? 'Take a photo' : 'Photograph the next page'} onChange={addFiles} />;
  const { into, from } = WORDS[reader];
  const files = <input type="file" accept="application/pdf,image/*" multiple aria-label="Choose files" onChange={addFiles} />;

  const [title, say] =
    reading ? ['Claude is reading', `${pages.length > 1 ? 'Several pages can take some minutes.' : 'A page can take a minute or two.'} You can use the rest of the app meanwhile. Keep it open, and do not lock the iPad.`]
    : stage.name === 'failed' ? ['That did not work', stage.message]
    : !none ? ['Your pages', camera ? 'Tap a page to see it large. Is the small print sharp?' : 'Tap a page to see it large.']
    : !settings.apiKey ? ['Add a song', `Claude reads your sheet into ${into}. For this you need your own Claude API key.`]
    : ['Add a song', `Claude reads your sheet into ${into}. It can be ${from}.`];

  return (
    <section className="bp-card im-card import" aria-label="Add a song">
      <h1>{title}</h1>
      <p className="bp-say" role={reading ? 'status' : stage.name === 'failed' ? 'alert' : undefined}>{say}</p>

      {none ? (
        <ol className="im-steps">
          <li><b>{camera ? 'You photograph it' : 'You choose the pages'}</b>{camera ? 'One photo for each page, in order. Hold the iPad upright, then lower it until the page fills the picture. The photo is not added to Photos.' : 'Pictures, screenshots or a PDF. One picture for each page, in order.'}</li>
          <li><b>Claude reads it</b>The pages go to Anthropic when you tap Read, and only then. A page takes a minute or two and is billed to your key.</li>
          <li><b>You check it</b>You see your page beside the song, and you can play it. Then you save it on this device.</li>
        </ol>
      ) : (
        <PageStrip pages={pages} edit={reading ? undefined : { turn, moveUp, remove }}>
          {!full && !reading && <label className="page-next">{camera ? photo : files}<CameraIcon size={40} /><span>{camera ? 'Photograph the next page' : 'Add a page'}</span></label>}
        </PageStrip>
      )}

      {troubles.length > 0 && <div className="im-trouble" role="alert">{troubles.map((text) => <p key={text}>{text}</p>)}</div>}
      {!none && !reading && (
        <div className="im-ask">
          <div className="choice" role="group" aria-label="Who plays from it">
            {INSTRUMENTS.map((id) => <button type="button" key={id} aria-pressed={reader === id} onClick={() => choose(id)}>{WORDS[id].name}</button>)}
          </div>
          <label className="im-hint">
            Anything Claude should know?
            <input value={hint} placeholder="For example: only the second song" onChange={(e) => changeHint(e.target.value)} />
          </label>
        </div>
      )}

      <footer className="im-foot">
        {reading ? (
          <>
            <b className="im-clock">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</b>
            <span className="grow">{stage.characters > 0 ? `Claude is writing the song down: ${stage.characters.toLocaleString('en')} characters so far.` : 'Claude is looking at your sheet.'}</span>
            <button type="button" className="bp-quiet outline" onClick={() => abort.current?.abort()}>Stop</button>
          </>
        ) : (
          <>
            {none && noKey && <label className="bp-quiet outline file">{camera ? <><CameraIcon size={28} />Take a photo{photo}</> : <>Choose files{files}</>}</label>}
            {camera && !full && <label className="bp-quiet outline file">Choose files{files}</label>}
            <span className="grow" role="status">{busy ? 'Getting the page ready…' : full && !troubles.length ? `Only ${MAX_PAGES} pages fit in one go. Add a longer song in two parts.` : pages.some((page) => page.kind === 'pdf') ? 'The whole PDF is sent. A PDF with one page costs least.' : ''}</span>
            {stage.name === 'failed' && noKey && <button type="button" className="bp-quiet outline" onClick={read}>Read again</button>}
            {noKey ? <button type="button" className="bp-main" onClick={onSettings}>{settings.apiKey ? 'Open the settings' : 'Add your key'}</button>
              : none ? <label className="bp-main file">{camera ? <><CameraIcon size={42} />Take a photo{photo}</> : <>Choose files{files}</>}</label>
              : <button type="button" className="bp-main" disabled={busy} onClick={read}>{stage.name === 'failed' ? 'Read again' : 'Read with Claude'}</button>}
          </>
        )}
      </footer>
    </section>
  );
}
