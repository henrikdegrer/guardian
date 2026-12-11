// Settings: the player's own Claude API key, the model that reads sheets, and a backup of their songs.
import { useEffect, useState } from 'react';
import { DEFAULT_MODEL, explain, listModels, type ModelChoice } from '../lib/claude';
import { download } from '../lib/files';
import { toSong } from '../lib/sheet';
import { storageIsKept, type Settings } from '../lib/store';
import type { Song } from '../types';

interface Props {
  settings: Settings;
  onChange: (settings: Settings) => void;
  imported: Song[];
  /** Adds the songs of a backup to the ones on this device. Rejects if the device will not store them. */
  onRestore: (songs: Song[]) => Promise<void>;
  onDeleteAll: () => Promise<void>;
}

type Check = { state: 'idle' | 'checking' | 'ok' | 'failed'; message: string };

const MAX_BACKUP_BYTES = 20 * 1024 * 1024;

export function SettingsPage({ settings, onChange, imported, onRestore, onDeleteAll }: Props) {
  const [key, setKey] = useState(settings.apiKey);
  const [shown, setShown] = useState(false);
  const [check, setCheck] = useState<Check>({ state: 'idle', message: '' });
  const [models, setModels] = useState<ModelChoice[] | null>(null);
  const [songsNote, setSongsNote] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [kept, setKept] = useState<boolean | null>(null);

  useEffect(() => {
    let alive = true;
    void storageIsKept().then((value) => { if (alive) setKept(value); });
    return () => { alive = false; };
  }, [imported.length]);

  const model = settings.model || DEFAULT_MODEL;
  const choices: ModelChoice[] = models ?? [];
  const options = choices.some((m) => m.id === model) ? choices : [{ id: model, name: model }, ...choices];

  const saveAndTest = async () => {
    const apiKey = key.trim();
    setKey(apiKey);
    onChange({ ...settings, apiKey });
    if (!apiKey) {
      setModels(null);
      setCheck({ state: 'idle', message: '' });
      return;
    }
    setCheck({ state: 'checking', message: 'Asking Claude…' });
    try {
      const list = await listModels(apiKey);
      setModels(list);
      const usable = list.some((m) => m.id === model);
      setCheck({
        state: 'ok',
        message: usable
          ? `The key works. ${list.length} ${list.length === 1 ? 'model' : 'models'} on it can read sheets.`
          : 'The key works, but it cannot use the model chosen below. Pick another one there.',
      });
    } catch (error) {
      setCheck({ state: 'failed', message: `The key is saved, but the test failed. ${explain(error).message}` });
    }
  };

  const removeKey = () => {
    setKey('');
    setModels(null);
    setCheck({ state: 'idle', message: 'The key was removed from this device.' });
    onChange({ ...settings, apiKey: '' });
  };

  const backup = () => {
    const day = new Date().toISOString().slice(0, 10);
    download(`guitair-songs-${day}.json`, JSON.stringify({ app: 'GuitAIr', version: 1, songs: imported }, null, 1));
    setSongsNote(`A backup of ${imported.length} ${imported.length === 1 ? 'song' : 'songs'} was downloaded.`);
  };

  const restore = async (file: File) => {
    if (file.size > MAX_BACKUP_BYTES) {
      setSongsNote('That file is too big to be a GuitAIr backup.');
      return;
    }
    let found: unknown;
    try {
      const data = JSON.parse(await file.text()) as unknown;
      found = Array.isArray(data) ? data : (data as { songs?: unknown } | null)?.songs;
    } catch {
      found = null;
    }
    if (!Array.isArray(found)) {
      setSongsNote('That file is not a GuitAIr backup.');
      return;
    }
    const songs = found.map(toSong).filter((song): song is Song => song !== null);
    if (!songs.length) {
      setSongsNote('No songs were found in that file.');
      return;
    }
    try {
      await onRestore(songs);
      const skipped = found.length - songs.length;
      setSongsNote(`${songs.length} ${songs.length === 1 ? 'song' : 'songs'} restored${skipped ? `; ${skipped} could not be read and ${skipped === 1 ? 'was' : 'were'} left out` : ''}.`);
    } catch {
      setSongsNote('This device would not store the songs. Check that the browser is not in private mode and has free space.');
    }
  };

  const deleteAll = async () => {
    setConfirming(false);
    try {
      await onDeleteAll();
      setSongsNote('All your imported songs were deleted from this device.');
    } catch {
      setSongsNote('The songs could not be deleted.');
    }
  };

  return (
    <div className="page settings">
      <h1>Settings</h1>

      <section className="card" aria-labelledby="key-title">
        <h2 id="key-title">Your Claude API key</h2>
        <p className="soft">
          The app uses the key when you press Read with Claude on the Add a song screen. It is stored on this device only and is sent to Anthropic and nowhere else.
        </p>
        <label className="field">
          <span className="label">API key</span>
          <span className="row">
            <input
              className="grow"
              type={shown ? 'text' : 'password'}
              value={key}
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              placeholder="Paste your key here"
              onChange={(e) => setKey(e.target.value)}
            />
            <button type="button" className="button" aria-pressed={shown} onClick={() => setShown(!shown)}>{shown ? 'Hide' : 'Show'}</button>
          </span>
        </label>
        <div className="row">
          <button type="button" className="button primary" disabled={check.state === 'checking' || (!key.trim() && !settings.apiKey)} onClick={saveAndTest}>Save and test</button>
          {settings.apiKey && <button type="button" className="button" onClick={removeKey}>Remove the key</button>}
          {check.message && <span className={`check ${check.state}`} role="status">{check.message}</span>}
        </div>
        <p className="muted small">
          To get a key, sign in to the Claude Console at platform.claude.com, open API keys and create one. The Console has its own billing, separate from a Claude subscription. Each sheet you read is
          billed to the key.
        </p>
      </section>

      <section className="card" aria-labelledby="model-title">
        <h2 id="model-title">Model that reads your sheets</h2>
        <label className="field">
          <span className="label">Model</span>
          <select value={model} onChange={(e) => onChange({ ...settings, model: e.target.value === DEFAULT_MODEL ? '' : e.target.value })}>
            {options.map((m) => (
              <option key={m.id} value={m.id}>{m.id === DEFAULT_MODEL ? `${m.name} (the app’s choice)` : m.name}</option>
            ))}
          </select>
        </label>
        <p className="muted small">
          {models
            ? 'These are the models on your key that can read pictures and answer in the form the app needs.'
            : 'Press Save and test above to see the other models your key can use.'}{' '}
          If a model declines a page, Anthropic may pass the request to another model it recommends; the review screen names the model that answered.
        </p>
      </section>

      <section className="card" aria-labelledby="songs-title">
        <h2 id="songs-title">Your songs</h2>
        <p className="soft">
          {imported.length === 0
            ? 'You have not added any songs yet.'
            : `${imported.length} ${imported.length === 1 ? 'song' : 'songs'} added by you ${imported.length === 1 ? 'is' : 'are'} stored on this device.`}{' '}
          {imported.length > 0 && kept === false && 'The browser may clear them if the app is not used for a while. Adding GuitAIr to the Home Screen and keeping a backup protects them.'}
          {imported.length > 0 && kept === true && 'The browser has agreed to keep them.'}
        </p>
        <div className="row">
          <button type="button" className="button" disabled={imported.length === 0} onClick={backup}>Download a backup</button>
          <label className="button file">
            Restore from a backup
            <input
              type="file"
              accept="application/json,.json"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) void restore(file);
              }}
            />
          </label>
          {imported.length > 0 &&
            (confirming ? (
              <>
                <button type="button" className="button danger" onClick={deleteAll}>Delete all {imported.length}</button>
                <button type="button" className="button" onClick={() => setConfirming(false)}>Keep them</button>
              </>
            ) : (
              <button type="button" className="button" onClick={() => setConfirming(true)}>Delete all my songs</button>
            ))}
        </div>
        {songsNote && <p className="check ok" role="status">{songsNote}</p>}
        <p className="muted small">Restoring adds the songs in the backup to the ones here. A song that is already here is replaced by the backup’s copy.</p>
      </section>

      <section className="card" aria-labelledby="about-title">
        <h2 id="about-title">About</h2>
        <p className="soft">
          This is the first version of the real app: the songs with sound, levels and a loop, and adding your own songs from a PDF or photo. The other screens are still a{' '}
          <a href="../mockup/">design preview</a>.
        </p>
        <p className="muted small">
          GuitAIr {__APP_VERSION__} · <a href="./third-party-licenses.txt">Open-source licences</a>
        </p>
      </section>
    </div>
  );
}
