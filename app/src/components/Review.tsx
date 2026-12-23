// What Claude read, beside the player's own page: to look at, to play and to correct before it is saved.
import { useMemo, useState } from 'react';
import type { ReadResult } from '../lib/claude';
import type { SheetPage } from '../lib/files';
import { isForPiano, type OwnSong } from '../lib/own';
import { clampTempo } from '../lib/sheet';
import { BackIcon, NextIcon, PlayIcon, StopIcon } from '../music/icons';
import { guitarPiece, pianoPiece } from '../music/piece';
import { useMusic } from '../music/useMusic';
import type { PianoSong } from '../piano';
import { opening } from '../piano/stand';
import { BigPage } from '../stand/BigPage';
import type { Song } from '../types';
import { PageViewer } from './PageStrip';

/** What the player can correct. */
export type Correction = Partial<Pick<Song, 'title' | 'meta' | 'tempo'> & Pick<PianoSong, 'by' | 'learn'>>;

interface Props {
  song: OwnSong;
  /** What does not add up in the answer. A line about a bar begins with "Bar" and its number. */
  problems: string[];
  result: ReadResult;
  pages: SheetPage[];
  saveError: string;
  onEdit: (patch: Correction) => void;
  onSave: (song: OwnSong) => void;
  onDiscard: () => void;
}

function foundText(song: OwnSong): string {
  if (isForPiano(song)) {
    if (!song.tune.length) return 'Claude found the chords. The sheet has no notes.';
    return song.left ? 'Claude found the notes for both hands.' : 'Claude found the tune. The app makes a left hand from the chords.';
  }
  if (!song.tab.length) return 'Claude found the chords. The sheet has no melody.';
  return song.chords.some(Boolean) ? 'Claude found the chords and the melody.' : 'Claude found the melody. The sheet has no chord names.';
}

/** The bars Claude was not sure about, one line for bars that follow each other for the same reason. */
function unclear(song: OwnSong): string[] {
  const runs: { from: number; to: number; why: string }[] = [];
  for (const { bar, why } of song.unsure ?? []) {
    const last = runs.at(-1);
    if (last && last.to === bar - 1 && last.why === why) last.to = bar;
    else runs.push({ from: bar, to: bar, why });
  }
  return runs.map(({ from, to, why }) => `${from === to ? `Bar ${from}` : `Bars ${from}–${to}`}: ${why.replace(/\.$/, '')}.`);
}

export function Review({ song, problems, result, pages, saveError, onEdit, onSave, onDiscard }: Props) {
  // The name and the details do not change the music.
  const piece = useMemo(() => (isForPiano(song) ? pianoPiece(song) : guitarPiece(song)), [song.id]);
  // At the piano the sheet is compared as it is printed, not in one of its easier forms.
  const music = useMusic(piece, isForPiano(song) ? { level: opening(song).level } : {});
  const [tempo, setTempo] = useState(String(song.tempo));
  const [asking, setAsking] = useState(false);
  const [large, setLarge] = useState<number | null>(null);
  /** How many bars the page of music shows at once. */
  const [shown, setShown] = useState(piece.bars);

  const toCheck = [
    ...(song.remarks ? [song.remarks] : []),
    ...unclear(song),
    ...problems,
  ].map((text) => ({ text, bar: Number(/^Bars? (\d+)/.exec(text)?.[1] ?? 0) }));

  const goTo = (bar: number) => {
    const at = Math.max(0, Math.min(piece.bars - 1, bar));
    if (music.playing) music.play({ start: at });
    else music.tapBar(at);
  };
  const first = Math.floor(music.bar / shown) * shown;
  const commitTempo = () => {
    const next = clampTempo(Number(tempo));
    setTempo(String(next));
    if (next === song.tempo) return;
    music.setTempo(next);
    onEdit(isForPiano(song) ? { tempo: next, learn: Math.min(next, song.learn) } : { tempo: next });
  };
  const onLarge = pages.find((page) => page.id === large);

  return (
    <section className="review" aria-label="Check the song">
      <div className="rv-sheet">
        <header>
          <h1>Check the song</h1>
          <p>{foundText(song)} Play it and compare it with your sheet. Wrong notes? Discard it, tell Claude what is wrong, and read it again.</p>
        </header>
        {toCheck.length > 0 && (
          <ul className="rv-check" aria-label="To check">
            {toCheck.map(({ text, bar }) => (
              <li key={text}>{bar > 0 ? <button type="button" onClick={() => goTo(bar - 1)}><span>{text}</span><small>Show</small></button> : <p>{text}</p>}</li>
            ))}
          </ul>
        )}
        <ol className="rv-pages" aria-label="Your pages">
          {pages.map((page, i) => (
            <li key={page.id}>
              {page.kind === 'pdf' ? <p>{page.name}</p> : <button type="button" aria-label={`Show page ${i + 1} large`} onClick={() => setLarge(page.id)}><img src={page.picture} alt="" /></button>}
            </li>
          ))}
        </ol>
      </div>

      <div className="rv-song">
        <div className="rv-fields">
          <label>Title<input value={song.title} onChange={(e) => onEdit({ title: e.target.value })} /></label>
          {isForPiano(song)
            ? <label className="wide">Composer<input value={song.by} onChange={(e) => onEdit({ by: e.target.value })} /></label>
            : <label className="wide">Details<input value={song.meta} onChange={(e) => onEdit({ meta: e.target.value })} /></label>}
          <label>Beats a minute<input inputMode="numeric" value={tempo} onChange={(e) => setTempo(e.target.value)} onBlur={commitTempo} onKeyDown={(e) => { if (e.key === 'Enter') commitTempo(); }} /></label>
        </div>
        <div className="rv-music" data-playing={music.playing}><BigPage music={music} numbers inView={8} leaf={!music.playing} onFit={(fit) => setShown(fit.perRow * fit.rows)} /></div>
        <div className="rv-tools">
          <button type="button" className="button" data-do="hear" onClick={music.toggle}>{music.playing ? <><StopIcon size={24} />Stop</> : <><PlayIcon size={24} />Play</>}</button>
          {piece.views.length > 1 && song.chords.some(Boolean) && (
            <div className="choice" role="group" aria-label="Show">
              <button type="button" aria-pressed={music.view === 'notes'} onClick={() => music.setView('notes')}>Tab</button>
              <button type="button" aria-pressed={music.view === 'chords'} onClick={() => music.setView('chords')}>Chords</button>
            </div>
          )}
          {piece.bars > shown && (
            <div className="rv-turn">
              <button type="button" className="button" aria-label="Earlier bars" disabled={first === 0} onClick={() => goTo(first - shown)}><BackIcon size={26} /></button>
              <span>Bars {first + 1}–{Math.min(piece.bars, first + shown)} of {piece.bars}</span>
              <button type="button" className="button" aria-label="Later bars" disabled={first + shown >= piece.bars} onClick={() => goTo(first + shown)}><NextIcon size={26} /></button>
            </div>
          )}
        </div>
      </div>

      <footer className="im-foot">
        {asking ? (
          <>
            <span className="grow">Throw this song away? Your pages stay, but reading them again costs again.</span>
            <button type="button" className="bp-quiet outline danger" onClick={onDiscard}>Throw it away</button>
            <button type="button" className="bp-quiet outline" onClick={() => setAsking(false)}>Keep it</button>
          </>
        ) : (
          <>
            <button type="button" className="bp-quiet outline" onClick={() => setAsking(true)}>Discard</button>
            {saveError
              ? <span className="grow bad" role="alert">{saveError}</span>
              : <span className="grow">Read with {result.model}: {result.usage.input.toLocaleString('en')} tokens in, {result.usage.output.toLocaleString('en')} out, billed to your key.</span>}
            <button type="button" className="bp-main" onClick={() => onSave({ ...song, tempo: clampTempo(Number(tempo)), title: song.title.trim() || 'Untitled song' })}>Save to My songs</button>
          </>
        )}
      </footer>
      {onLarge && <PageViewer page={onLarge} label={`Page ${pages.indexOf(onLarge) + 1} of ${pages.length}`} onClose={() => setLarge(null)} />}
    </section>
  );
}
