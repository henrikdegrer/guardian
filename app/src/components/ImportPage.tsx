// Add a song from a PDF or a photo: choose the file, let Claude read it, check the result, save it.
import { useEffect, useRef, useState } from 'react';
import { DEFAULT_MODEL, explain, readSheet, type ReadResult } from '../lib/claude';
import { barChords, findShape } from '../lib/engine';
import { isPdf, prepareFile } from '../lib/files';
import { library } from '../lib/library';
import { clampTempo, sheetToSong } from '../lib/sheet';
import type { Settings } from '../lib/store';
import type { Song } from '../types';
import { SongView } from './SongView';

/** What the Add a song screen is doing, for the mark on its menu button. */
export type ImportStatus = 'idle' | 'reading' | 'ready';

interface Props {
  /** The screen keeps its work while another screen is open, so a read that has started is not lost. */
  active: boolean;
  settings: Settings;
  /** Saves the song on this device. Rejects with a message for the player if that fails. */
  onSave: (song: Song) => Promise<void>;
  onSettings: () => void;
  onStatus: (status: ImportStatus) => void;
}

const sizeText = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} kB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

type Stage =
  | { name: 'choose' }
  | { name: 'reading'; since: number; characters: number }
  | { name: 'review'; song: Song; problems: string[]; result: ReadResult; tempoText: string; saveError: string }
  | { name: 'failed'; message: string; needsKey: boolean };

export function ImportPage({ active, settings, onSave, onSettings, onStatus }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [hint, setHint] = useState('');
  const [stage, setStage] = useState<Stage>({ name: 'choose' });
  const [seconds, setSeconds] = useState(0);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);

  const since = stage.name === 'reading' ? stage.since : 0;
  useEffect(() => {
    if (!since) return;
    const timer = window.setInterval(() => setSeconds(Math.round((Date.now() - since) / 1000)), 500);
    return () => window.clearInterval(timer);
  }, [since]);

  const status: ImportStatus = stage.name === 'reading' ? 'reading' : stage.name === 'review' ? 'ready' : 'idle';
  useEffect(() => onStatus(status), [status, onStatus]);

  const read = async () => {
    if (!file) return;
    const controller = new AbortController();
    abort.current = controller;
    setSeconds(0);
    setStage({ name: 'reading', since: Date.now(), characters: 0 });
    try {
      const prepared = await prepareFile(file);
      const result = await readSheet({
        apiKey: settings.apiKey,
        model: settings.model || DEFAULT_MODEL,
        file: prepared,
        hint,
        signal: controller.signal,
        onProgress: (characters) => setStage((s) => (s.name === 'reading' ? { ...s, characters } : s)),
      });
      const { song, problems } = sheetToSong(result.sheet, `my-${Date.now().toString(36)}`);
      const missing = [...new Set(barChords(song).flatMap((bar) => bar.split(' ').filter(Boolean)))].filter((name) => !findShape(library.shapes, name));
      if (missing.length) {
        const many = missing.length > 1;
        problems.push(`No chord box yet for ${missing.join(', ')}. The chart still shows ${many ? 'them' : 'it'}, but the app cannot play ${many ? 'those chords' : 'that chord'}.`);
      }
      setStage({ name: 'review', song, problems, result, tempoText: String(song.tempo), saveError: '' });
    } catch (error) {
      const failure = explain(error);
      if (failure.kind === 'stopped') setStage({ name: 'choose' });
      else setStage({ name: 'failed', message: failure.message, needsKey: failure.kind === 'key' });
    }
  };

  const edit = (patch: Partial<Song>) => setStage((s) => (s.name === 'review' ? { ...s, song: { ...s.song, ...patch } } : s));

  const save = async (song: Song) => {
    try {
      await onSave(song);
      setFile(null);
      setHint('');
      setStage({ name: 'choose' });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'The song could not be saved on this device.';
      setStage((s) => (s.name === 'review' ? { ...s, saveError: message } : s));
    }
  };

  if (!active) return null;

  if (stage.name === 'review') {
    const { song, problems, result, tempoText, saveError } = stage;
    const hasTab = song.tab.length > 0;
    const commitTempo = () => {
      const tempo = clampTempo(Number(tempoText));
      setStage((s) => (s.name === 'review' ? { ...s, tempoText: String(tempo), song: { ...s.song, tempo } } : s));
    };
    return (
      <div className="page import">
        <h1>Here’s what Claude found</h1>
        <p className="lead">
          {hasTab ? 'Chords and a melody tab.' : 'Chords only, so the app shows a picking pattern made from them.'} Play it and compare it with your sheet before you save it.
        </p>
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
        {(problems.length > 0 || song.remarks) && (
          <div className="notice warn" role="status">
            <strong>To check</strong>
            <ul>
              {song.remarks && <li>{song.remarks}</li>}
              {problems.map((p) => <li key={p}>{p}</li>)}
            </ul>
          </div>
        )}
        <div className="preview">
          <SongView key={`${song.id}-${song.tempo}`} song={song} shapes={library.shapes} />
        </div>
        {saveError && (
          <div className="notice bad" role="alert">
            <strong>The song was not saved</strong>
            <span>{saveError}</span>
          </div>
        )}
        <div className="row">
          <button type="button" className="button primary" onClick={() => save({ ...song, title: song.title.trim() || 'Untitled song' })}>Save to My songs</button>
          <button type="button" className="button" onClick={() => setStage({ name: 'choose' })}>Discard</button>
          <span className="muted small">
            Read with {result.model}: {result.usage.input.toLocaleString('en')} tokens in, {result.usage.output.toLocaleString('en')} out, billed to your key.
          </span>
        </div>
      </div>
    );
  }

  const reading = stage.name === 'reading';
  return (
    <div className="page import">
      <h1>Add a song from a PDF or photo</h1>
      <p className="lead">
        Choose a page of tab, sheet music or a chord sheet that you have. Claude reads it into chords and tab, you check it, and it is saved on this device only.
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
          <span className="label">1. The file</span>
          <div className="row">
            <label className={`button file${reading ? ' off' : ''}`}>
              {file ? 'Choose another file' : 'Choose a file'}
              <input
                type="file"
                accept="application/pdf,image/*"
                disabled={reading}
                onChange={(e) => {
                  setFile(e.target.files?.[0] ?? null);
                  setStage({ name: 'choose' });
                  e.target.value = '';
                }}
              />
            </label>
            <span className="file-name">{file ? `${file.name} · ${sizeText(file.size)}` : 'Nothing chosen yet'}</span>
          </div>
          <span className="muted small">
            A PDF, or a photo or screenshot of one page. {file && isPdf(file) ? 'The whole PDF is sent, so a one-page PDF costs least.' : 'One page at a time reads best and costs least.'}
          </span>
        </div>
        <label className="field">
          <span className="label">2. Anything Claude should know (optional)</span>
          <input value={hint} disabled={reading} placeholder="For example: page 12, or only the melody line" onChange={(e) => setHint(e.target.value)} />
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
            <button type="button" className="button primary" disabled={!file || !settings.apiKey} onClick={read}>Read with Claude</button>
          )}
        </div>
        {reading && <p className="muted small">A full page can take a minute or two. You can look at other screens meanwhile; keep the app open.</p>}
      </div>

      {stage.name === 'failed' && (
        <div className="notice bad" role="alert">
          <strong>That didn’t work</strong>
          <span>{stage.message}</span>
          {stage.needsKey && <button type="button" className="button" onClick={onSettings}>Open Settings</button>}
        </div>
      )}

      <p className="muted small">
        The file goes to Anthropic only when you press Read. Your API key and your songs are stored on this device and nowhere else. Each read is billed to your key.
      </p>
    </div>
  );
}
