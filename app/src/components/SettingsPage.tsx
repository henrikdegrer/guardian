// Settings, for someone who opens them twice a year: the look, the sessions of a week, the backup, the Claude key, starting again, and what this app is.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { DEFAULT_MODEL, explain, listModels, type ModelChoice } from '../lib/claude';
import { giveFile } from '../lib/files';
import { chooseFingering, chordOf, chosenShapes, fingering } from '../lib/fingers';
import { GOALS, goalFor, restoreGoal, saveGoal } from '../lib/goal';
import { library } from '../lib/library';
import { loadLook, saveLook, type Look } from '../lib/look';
import { toPlayed, type Played } from '../lib/played';
import { hasPractised, toProgress, type Progress } from '../lib/progress';
import { INSTRUMENTS } from '../lib/instrument';
import { isForPiano, toOwnSong, type OwnSong } from '../lib/own';
import { storageIsKept, type Settings } from '../lib/store';
import type { Instrument } from '../music/piece';

/** What is stored for one instrument: the place in the lessons, and how the songs were left on the stand. */
export interface Side { progress: Progress; played: Played }

interface Props {
  instrument: Instrument;
  settings: Settings;
  onChange: (settings: Settings) => void;
  imported: OwnSong[];
  sides: Record<Instrument, Side>;
  /** Adds the songs and the progress of a backup to what is on this device. Rejects if the device will not store them. */
  onRestore: (songs: OwnSong[], sides: Record<Instrument, Partial<Side>>) => Promise<void>;
  onDeleteAll: () => Promise<void>;
  /** Forgets the progress in the lessons of the instrument. */
  onStartOver: () => void;
}

const LOOKS: [Look, string][] = [['dark', 'Dark'], ['light', 'Light'], ['auto', 'As the iPad']];
const MAX_BACKUP_BYTES = 20 * 1024 * 1024;

/** On the Home Screen the app has a storage of its own, which stays. */
const atHome = window.matchMedia('(display-mode: standalone)').matches;

const songCount = (n: number) => `${n} ${n === 1 ? 'song' : 'songs'}`;
const together = (parts: (string | false | null)[]) => parts.filter(Boolean).join(' and ');

/** Whose place in the lessons it is. While there is only the guitar it need not be named. */
function placeIn(practised: Instrument[]): string | false {
  if (!practised.length) return false;
  return `your place in the ${practised.length > 1 ? 'guitar and piano ' : practised[0] === 'piano' ? 'piano ' : ''}lessons`;
}

export function SettingsPage({ instrument, settings, onChange, imported, sides, onRestore, onDeleteAll, onStartOver }: Props) {
  const [look, setLook] = useState(loadLook);
  const goalsNow = () => ({ guitar: goalFor('guitar'), piano: goalFor('piano') });
  const [goals, setGoals] = useState(goalsNow);
  const [songsNote, setSongsNote] = useState('');
  const [againNote, setAgainNote] = useState('');
  const [kept, setKept] = useState<boolean | null>(null);
  const [licences, setLicences] = useState(false);

  useEffect(() => {
    let alive = true;
    void storageIsKept().then((value) => { if (alive) setKept(value); });
    return () => { alive = false; };
  }, [imported.length]);

  const lessons = INSTRUMENTS.filter((id) => hasPractised(sides[id].progress));
  const practised = lessons.includes(instrument);
  const something = imported.length > 0 || lessons.length > 0 || INSTRUMENTS.some((id) => Object.keys(sides[id].played).length > 0);
  // Where there are lessons for both, or only for the piano, the button says whose are meant.
  const whose = lessons.includes('piano') ? `${instrument} lessons` : 'lessons';
  // The songs of both instruments go. Unless they are all for the one that shows, the question says for which they are.
  const owners = INSTRUMENTS.filter((id) => imported.some((song) => isForPiano(song) === (id === 'piano')));
  const forWhom = owners.join() === instrument ? '' : ` for the ${owners.join(' and the ')}`;

  const backup = async () => {
    const now = new Date();
    // The day where the player is, not the one in Greenwich.
    const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
    const { guitar, piano } = sides;
    const name = `musicai-backup-${day}.json`;
    const way = await giveFile(name, JSON.stringify({ app: 'MusicAI', version: 1, songs: imported, lessons: guitar.progress, played: guitar.played, fingers: chosenShapes(), pianoLessons: piano.progress, pianoPlayed: piano.played, goal: goals.guitar, pianoGoal: goals.piano }, null, 1));
    if (way === 'closed') return setSongsNote('');
    setSongsNote(`The file ${name} was made.${way === 'downloaded' ? ' Look for it in Files, under Downloads.' : ''} It holds ${together([songCount(imported.length), placeIn(lessons)])}. Keep it outside this device too.`);
  };

  const restore = async (file: File) => {
    if (file.size > MAX_BACKUP_BYTES) return setSongsNote('That file is too big to be a backup of this app.');
    let data: { songs?: unknown; lessons?: unknown; played?: unknown; fingers?: unknown; pianoLessons?: unknown; pianoPlayed?: unknown; goal?: unknown; pianoGoal?: unknown } = {};
    try {
      const read: unknown = JSON.parse(await file.text());
      if (Array.isArray(read)) data = { songs: read }; // the first backups were only a list of songs
      else if (read && typeof read === 'object') data = read;
    } catch {
      // not a backup
    }
    if (!Array.isArray(data.songs)) return setSongsNote('That file is not a backup of this app.');
    const songs = data.songs.map(toOwnSong).filter((song) => song !== null);
    const side = (progress: unknown, left: unknown): Partial<Side> => ({ ...(progress ? { progress: toProgress(progress) } : {}), ...(left ? { played: toPlayed(left) } : {}) });
    // A backup from before the piano has only the guitar's.
    const back = { guitar: side(data.lessons, data.played), piano: side(data.pianoLessons, data.pianoPlayed) };
    const begun = INSTRUMENTS.filter((id) => back[id].progress && hasPractised(back[id].progress));
    const left = data.songs.length - songs.length;
    if (!songs.length && !back.guitar.progress && !back.piano.progress) return setSongsNote('That backup is empty.');
    try {
      await onRestore(songs, back);
      // What was chosen on this device stays.
      if (Array.isArray(data.fingers)) for (const shape of data.fingers) if (typeof shape === 'string' && shape in library.shapes && fingering(chordOf(shape)) === chordOf(shape)) chooseFingering(shape);
      restoreGoal(data.goal, 'guitar');
      restoreGoal(data.pianoGoal, 'piano');
      setGoals(goalsNow());
      setSongsNote(`Added from the backup: ${together([(songs.length > 0 || !begun.length) && songCount(songs.length), placeIn(begun)])}.${left ? ` ${songCount(left)} could not be read and ${left === 1 ? 'was' : 'were'} left out.` : ''}`);
    } catch {
      setSongsNote('This device would not store the songs. Check that the browser is not in private mode and has free space.');
    }
  };

  const deleteAll = async () => {
    try {
      await onDeleteAll();
      setAgainNote('Your own songs were deleted from this device.');
    } catch {
      setAgainNote('The songs could not be deleted.');
    }
  };

  return (
    <div className="settings">
      <h1>Settings</h1>

      <section>
        <h2>Look</h2>
        <div className="choice" role="group" aria-label="Look">
          {LOOKS.map(([id, name]) => <button type="button" key={id} aria-pressed={look === id} onClick={() => { saveLook(id); setLook(id); }}>{name}</button>)}
        </div>
      </section>

      <section>
        <h2>Sessions a week</h2>
        <div className="goals">
          {INSTRUMENTS.map((id) => (
            <div className="row" key={id}>
              <span>{id === 'piano' ? 'Piano' : 'Guitar'}</span>
              <div className="choice" role="group" aria-label={`Sessions a week, ${id}`}>
                {GOALS.map((goal) => <button type="button" key={goal} aria-pressed={goals[id] === goal} onClick={() => { saveGoal(goal, id); setGoals(goalsNow()); }}>{goal}</button>)}
              </div>
            </div>
          ))}
          <p className="aside">Every session counts, also one of 5 minutes.</p>
        </div>
      </section>

      <section>
        <h2>Backup</h2>
        <div>
          <p>
            Your own songs and your place in the lessons are stored on this device only.{' '}
            {something && kept === false && !atHome ? 'The browser may clear them when the app is not used for some weeks. Put the app on the Home Screen, and make a backup now and then.' : 'With a backup you can move them to another one.'}
          </p>
          <div className="row">
            <button type="button" className="button" disabled={!something} onClick={backup}>Make a backup</button>
            <label className="button file">
              Restore a backup
              <input type="file" accept="application/json,.json" onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) void restore(file);
              }} />
            </label>
          </div>
          {songsNote && <p className="note" role="status">{songsNote}</p>}
          <p className="aside">A restored backup is added to what is here. Nothing is deleted. Your Claude key is never in a backup.</p>
        </div>
      </section>

      <section>
        <h2>Claude</h2>
        <ClaudeKey settings={settings} onChange={onChange} />
      </section>

      <section>
        <h2>Start again</h2>
        <div>
          {practised && <Ask key={whose} label={`Start the ${whose} over`} question="Forget your place, your counts and your sessions?" yes="Start over" no="Keep them" onYes={() => { onStartOver(); setAgainNote(`The ${whose} begin at the first step again.`); }} />}
          {imported.length > 0 && <Ask label="Delete my own songs" question={imported.length === 1 ? `Delete the song you added${forWhom}? Only a backup can bring it back.` : `Delete the ${imported.length} songs you added${forWhom}? Only a backup can bring them back.`} yes="Delete" no={imported.length === 1 ? 'Keep it' : 'Keep them'} onYes={deleteAll} />}
          {!practised && !imported.length && !againNote && <p>There is nothing to start over yet.</p>}
          {againNote && <p className="note" role="status">{againNote}</p>}
        </div>
      </section>

      <section>
        <h2>This app</h2>
        <div>
          <p>MusicAI {__APP_VERSION__}, for the guitar and the piano. The app cannot hear you play.</p>
          <div className="row"><button type="button" className="button" onClick={() => setLicences(true)}>Open-source licences</button></div>
        </div>
      </section>
      {licences && <Licences onClose={() => setLicences(false)} />}
    </div>
  );
}

/** Something that cannot be taken back: the first tap asks, the second does it. */
function Ask({ label, question, yes, no, onYes }: { label: string; question: string; yes: string; no: string; onYes: () => void }) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <div className="row"><button type="button" className="button" onClick={() => setAsking(true)}>{label}</button></div>;
  return (
    <div className="row" role="group" aria-label={label}>
      <p className="grow">{question}</p>
      <button type="button" className="button danger" onClick={() => { setAsking(false); onYes(); }}>{yes}</button>
      <button type="button" className="button" onClick={() => setAsking(false)}>{no}</button>
    </div>
  );
}

/** The player's own key, and the model that reads the sheets. The key is typed in once and never shown again. */
function ClaudeKey({ settings, onChange }: Pick<Props, 'settings' | 'onChange'>) {
  const { apiKey } = settings;
  const [typed, setTyped] = useState('');
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const [testing, setTesting] = useState(false);
  const [models, setModels] = useState<ModelChoice[] | null>(null);
  const model = settings.model || DEFAULT_MODEL;

  const test = async (key: string) => {
    setTesting(true);
    setNote({ text: 'Asking Claude…' });
    try {
      const list = await listModels(key);
      setModels(list);
      setNote(list.some((m) => m.id === model) ? { text: 'The key works.' } : { text: 'The key works, but not with the model below. Choose another one.', bad: true });
    } catch (error) {
      setNote({ text: `The key is saved, but the test failed. ${explain(error).message}`, bad: true });
    }
    setTesting(false);
  };
  const save = () => {
    const key = typed.trim();
    if (!key) return;
    onChange({ ...settings, apiKey: key });
    setTyped('');
    void test(key);
  };
  const remove = () => {
    setModels(null);
    setNote({ text: 'The key was removed from this device.' });
    onChange({ ...settings, apiKey: '' });
  };

  const name = (m: ModelChoice) => (m.id === DEFAULT_MODEL ? `${m.name} (the app’s choice)` : m.name);
  const known = models ?? [{ id: DEFAULT_MODEL, name: 'Standard' }];
  const options = known.some((m) => m.id === model) ? known : [{ id: model, name: model }, ...known];

  return (
    <div>
      <p>Claude reads the sheets you add. For this you need your own API key. It stays on this device and goes only to Anthropic, which bills every sheet to it.</p>
      {apiKey ? (
        <>
          <p className="saved">A key is saved. It ends in <b>{apiKey.slice(-4)}</b></p>
          <div className="row"><button type="button" className="button" disabled={testing} onClick={() => void test(apiKey)}>Test the key</button></div>
        </>
      ) : (
        <>
          <div className="row">
            <input className="grow" type="password" value={typed} aria-label="API key" autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} placeholder="Paste your key here"
              onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') save(); }} />
            <button type="button" className="button primary" disabled={!typed.trim()} onClick={save}>Save the key</button>
          </div>
          <p className="aside">To get a key, sign in at platform.claude.com, open “API keys” and create one. It has its own billing, apart from a Claude subscription.</p>
        </>
      )}
      {note && <p className={`note${note.bad ? ' bad' : ''}`} role="status">{note.text}</p>}
      {apiKey && (
        <>
          <label className="field">
            Model that reads the sheets
            <select value={model} onChange={(e) => { onChange({ ...settings, model: e.target.value === DEFAULT_MODEL ? '' : e.target.value }); setNote(null); }}>
              {options.map((m) => <option key={m.id} value={m.id}>{name(m)}</option>)}
            </select>
          </label>
          <p className="aside">{models ? 'These models can read pictures and work with your key.' : 'Test the key to see the other models.'}</p>
          <Ask label="Remove the key" question="Remove the key? The app cannot show it to you again." yes="Remove" no="Keep it" onYes={remove} />
        </>
      )}
    </div>
  );
}

/** The licences are shown inside the app, because an app on the Home Screen has no way back from another page. */
function Licences({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement | null>(null);
  const [text, setText] = useState<ReactNode>('One moment…');
  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
    fetch('./third-party-licenses.txt').then((answer) => (answer.ok ? answer.text() : Promise.reject())).then(setText, () => setText('The licences could not be loaded. Try again with a connection.'));
  }, []);
  return (
    <dialog className="licences" ref={dialog} aria-label="Open-source licences" onClose={onClose}>
      <pre>{text}</pre>
      <button type="button" className="button" onClick={() => dialog.current?.close()}>Close</button>
    </dialog>
  );
}
