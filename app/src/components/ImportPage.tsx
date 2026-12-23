// Add a song from photos, pictures or a PDF: take or choose the pages, let Claude read them, check the result, save it.
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useScreenOn } from '../lib/awake';
import { DEFAULT_MODEL, explain, readSheet, type ReadResult } from '../lib/claude';
import { keepAnswer, keepHint, loadAnswer, loadHint, type Waiting } from '../lib/draft';
import { barChords, findShape } from '../lib/engine';
import { MAX_PAGES, canTakePhotos } from '../lib/files';
import { library } from '../lib/library';
import { useSheetPages } from '../lib/pages';
import { clampTempo, sheetToSong } from '../lib/sheet';
import type { Settings } from '../lib/store';
import type { Song } from '../types';
import { PageStrip } from './PageStrip';
import { SongView } from './SongView';

/** What the Add a song screen is doing, for the mark on its menu button. */
export type ImportStatus = 'idle' | 'reading' | 'ready' | 'failed';

interface Props {
  /** The screen keeps its work while another screen is open, so a read that has started is not lost. */
  active: boolean;
  settings: Settings;
  /** Saves the song on this device. Rejects with a message for the player if that fails. */
  onSave: (song: Song) => Promise<void>;
  onSettings: () => void;
  onStatus: (status: ImportStatus) => void;
}

type Stage =
  | { name: 'choose' }
  | { name: 'reading'; since: number; characters: number }
  | { name: 'review'; song: Song; problems: string[]; result: ReadResult; tempoText: string; saveError: string }
  | { name: 'failed'; message: string; needsKey: boolean; seen: boolean };

const CameraIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 8H7.5L9 5.5H15L16.5 8H20A1 1 0 0 1 21 9V18A1 1 0 0 1 20 19H4A1 1 0 0 1 3 18V9A1 1 0 0 1 4 8Z" /><circle cx="12" cy="13" r="3.5" />
  </svg>
);

/** What Claude found on the sheet, for the line above the review. */
function foundText(song: Song): string {
  const chords = song.chords.some(Boolean);
  if (!song.tab.length) return 'Chords only, so the app shows a picking pattern made from them.';
  return chords ? 'Chords and a melody tab.' : 'A melody tab. The sheet has no chord names, so there is no chord chart.';
}

/** Builds the song from Claude's answer and lists what the player should check. What the player has corrected already is kept. */
function reviewOf({ song: kept, ...result }: Waiting): Stage {
  const { song: made, problems } = sheetToSong(result.sheet, `my-${Date.now().toString(36)}`);
  const song = kept ?? made;
  const missing = [...new Set(barChords(song).flatMap((bar) => bar.split(' ').filter(Boolean)))].filter((name) => !findShape(library.shapes, name));
  if (missing.length) {
    const many = missing.length > 1;
    problems.push(`No chord box yet for ${missing.join(', ')}. The chart still shows ${many ? 'them' : 'it'}, but the app cannot play ${many ? 'those chords' : 'that chord'}.`);
  }
  return { name: 'review', song, problems, result, tempoText: String(song.tempo), saveError: '' };
}

export function ImportPage({ active, settings, onSave, onSettings, onStatus }: Props) {
  const { pages, busy, troubles, add, turn, moveUp, remove, clear } = useSheetPages();
  const [hint, setHint] = useState('');
  const [stage, setStage] = useState<Stage>({ name: 'choose' });
  const [seconds, setSeconds] = useState(0);
  const [discarding, setDiscarding] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const putAway = useRef(false);
  const [camera] = useState(canTakePhotos);

  // A read can take minutes. If the screen went dark in the middle, the device would cut the connection.
  useScreenOn(stage.name === 'reading' || (active && stage.name === 'review'));

  useEffect(() => () => abort.current?.abort(), []);

  // An answer that was not saved before the app was closed waits here to be checked.
  useEffect(() => {
    void loadHint().then((stored) => setHint((typed) => typed || stored));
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
  const order = pages.map((page) => page.id).join();
  useEffect(() => setStage((s) => (s.name === 'failed' ? { name: 'choose' } : s)), [order]);

  const addFiles = (event: ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.target.files ?? [])];
    event.target.value = ''; // so the same file can be chosen again
    if (files.length) add(files); // none if the camera was closed without a photo
  };

  const changeHint = (text: string) => {
    setHint(text);
    void keepHint(text);
  };

  const read = async () => {
    if (!pages.length) return;
    const controller = new AbortController();
    abort.current = controller;
    setSeconds(0);
    setStage({ name: 'reading', since: Date.now(), characters: 0 });
    try {
      const result = await readSheet({
        apiKey: settings.apiKey,
        model: settings.model || DEFAULT_MODEL,
        pages,
        hint,
        signal: controller.signal,
        onProgress: (characters) => setStage((s) => (s.name === 'reading' ? { ...s, characters } : s)),
      });
      setStage(reviewOf(result));
    } catch (error) {
      const failure = explain(error);
      const cut = failure.kind === 'offline' && putAway.current;
      if (failure.kind === 'stopped') setStage({ name: 'choose' });
      else setStage({ name: 'failed', message: cut ? 'The connection was cut while the screen was locked or another app was open. Your pages are still here: read them again and keep this app on the screen.' : failure.message, needsKey: failure.kind === 'key', seen: false });
    }
  };

  const edit = (patch: Partial<Song>) => setStage((s) => (s.name === 'review' ? { ...s, song: { ...s.song, ...patch } } : s));

  /** Leaves the review. The pages stay, so they can be read again. */
  const backToPages = () => {
    void keepAnswer(null);
    setDiscarding(false);
    setStage({ name: 'choose' });
  };

  const save = async (song: Song) => {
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
    const { song, problems, result, tempoText, saveError } = stage;
    const pictures = pages.some((page) => page.kind === 'image');
    const commitTempo = () => {
      const tempo = clampTempo(Number(tempoText));
      setStage((s) => (s.name === 'review' ? { ...s, tempoText: String(tempo), song: { ...s.song, tempo } } : s));
    };
    return (
      // The key makes it a new element, so it starts at the top and not where the pages were scrolled to.
      <div className="page import" key="review">
        <h1>Here’s what Claude found</h1>
        <p className="lead">{foundText(song)} Play it and compare it with your sheet before you save it.</p>
        <div className="fields">
          <label>Title<input value={song.title} onChange={(e) => edit({ title: e.target.value })} /></label>
          <label>Details<input value={song.meta} onChange={(e) => edit({ meta: e.target.value })} /></label>
          <label className="narrow">
            Tempo (bpm)
            <input
              inputMode="numeric"
              value={tempoText}
              onChange={(e) => setStage((s) => (s.name === 'review' ? { ...s, tempoText: e.target.value } : s))}
              onBlur={commitTempo}
              onKeyDown={(e) => { if (e.key === 'Enter') commitTempo(); }}
            />
          </label>
        </div>
        <div className="compare">
          {(problems.length > 0 || song.remarks) && (
            <div className="notice warn" role="status">
              <strong>To check</strong>
              <ul>
                {song.remarks && <li>{song.remarks}</li>}
                {problems.map((p) => <li key={p}>{p}</li>)}
              </ul>
            </div>
          )}
          {pictures && (
            <div className="field">
              <span className="label">Your pages · tap one to compare</span>
              <PageStrip pages={pages} />
            </div>
          )}
        </div>
        <div className="preview">
          <SongView key={`${song.id}-${song.tempo}`} song={song} shapes={library.shapes} />
        </div>
        {saveError && (
          <div className="notice bad" role="alert">
            <strong>The song was not saved</strong>
            <span>{saveError}</span>
          </div>
        )}
        <div className="row save-row">
          {discarding ? (
            <>
              <button type="button" className="button danger" onClick={backToPages}>Throw it away</button>
              <button type="button" className="button" onClick={() => setDiscarding(false)}>Keep it</button>
            </>
          ) : (
            <>
              <button type="button" className="button primary" onClick={() => save({ ...song, title: song.title.trim() || 'Untitled song' })}>Save to My songs</button>
              <button type="button" className="button" onClick={() => setDiscarding(true)}>Discard</button>
            </>
          )}
          <span className="muted small">
            Read with {result.model}: {result.usage.input.toLocaleString('en')} tokens in, {result.usage.output.toLocaleString('en')} out, billed to your key.
          </span>
        </div>
      </div>
    );
  }

  const reading = stage.name === 'reading';
  const full = pages.length >= MAX_PAGES;
  return (
    <div className="page import">
      <h1>Add a song from a photo or PDF</h1>
      <p className="lead">
        {camera ? 'Photograph your sheet, or choose a file you have.' : 'Choose a photo, a screenshot or a PDF of your sheet.'} It can be sheet music, tab or a chord sheet. Claude reads it into chords and tab, you check it, and the
        song is saved on this device only.
      </p>

      {!settings.apiKey && (
        <div className="notice" role="status">
          <strong>One step first</strong>
          <span>Reading a sheet uses your own Claude API key. Add it in Settings; it stays on this device.</span>
          <button type="button" className="button primary" onClick={onSettings}>Open Settings</button>
        </div>
      )}

      <div className="card">
        <div className="field">
          <span className="label">1. The pages</span>
          <div className="row">
            {camera && (
              <label className={`button file${pages.length ? '' : ' primary'}${reading || full ? ' off' : ''}`}>
                <CameraIcon />
                {pages.length ? 'Photograph the next page' : 'Take a photo'}
                <input type="file" accept="image/*" capture="environment" disabled={reading || full} onChange={addFiles} />
              </label>
            )}
            <label className={`button file${reading || full ? ' off' : ''}`}>
              Choose a PDF or pictures
              <input type="file" accept="application/pdf,image/*" multiple disabled={reading || full} onChange={addFiles} />
            </label>
            {full && !busy && !troubles.length && <span className="muted">Only {MAX_PAGES} pages fit in one go. Add a longer song in two parts.</span>}
          </div>
          {troubles.length > 0 && (
            <div role="alert">{troubles.map((text) => <p className="check failed" key={text}>{text}</p>)}</div>
          )}
          {pages.length > 0 && <PageStrip pages={pages} edit={{ turn, moveUp, remove, disabled: reading }} />}
          <span className="muted small">
            {pages.some((page) => page.kind === 'pdf')
              ? 'The whole PDF is sent, so a one-page PDF costs least.'
              : camera
                ? 'One photo per page, in order. Hold the iPad upright, then lower it over the page until the page fills the picture. Turn one that comes out sideways.'
                : 'One picture per page, in order. Turn one that is on its side.'}
            {pages.length > 1 && ' A page you add later goes last; its arrow moves it one place earlier.'}
          </span>
        </div>
        <label className="field">
          <span className="label">2. Anything Claude should know (optional)</span>
          <input value={hint} disabled={reading} placeholder="For example: the second song on the page, or only the melody" onChange={(e) => changeHint(e.target.value)} />
        </label>
        <div className="row">
          {reading ? (
            <>
              <span className="status playing" role="status">
                Claude is reading… {seconds} s{stage.characters > 0 ? ` · writing the song (${stage.characters.toLocaleString('en')} characters)` : ''}
              </span>
              <button type="button" className="button" onClick={() => abort.current?.abort()}>Stop</button>
            </>
          ) : (
            <button type="button" className="button primary" disabled={!pages.length || busy || !settings.apiKey} onClick={read}>Read with Claude</button>
          )}
          {busy && <span className="muted" role="status">Getting the page ready…</span>}
        </div>
        {reading && (
          <p className="muted small">
            {pages.length > 1 ? 'Several pages can take some minutes.' : 'A full page can take a minute or two.'} You can look at other screens of the app meanwhile, but do not lock the iPad or open another app.
          </p>
        )}
      </div>

      {stage.name === 'failed' && (
        <div className="notice bad" role="alert">
          <strong>That didn’t work</strong>
          <span>{stage.message}</span>
          {stage.needsKey && <button type="button" className="button" onClick={onSettings}>Open Settings</button>}
        </div>
      )}

      <p className="muted small">
        The pages go to Anthropic only when you press Read. Your API key, your pages and your songs are stored on this device and nowhere else{camera && '; a photo you take here is not added to Photos'}. Each read is
        billed to your key.
      </p>
    </div>
  );
}
