// Draft C, "Plan and Music". A column at the side holds everything one looks up or touches, the stage beside it what one
// plays or looks at. The column has two widths: wide to choose, narrow to play. Its large button is always in the same
// corner and always says what comes next.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CountIn } from '../kit/Bits';
import { AddSong } from '../kit/Extras';
import { NextIcon, PlayIcon, SongIcon } from '../kit/icons';
import { pieceById, type AnyPiece, type Instrument } from '../kit/piece';
import { plans, roadOf } from '../kit/plan';
import { useSize } from '../kit/Sheet';
import { groupsOf } from '../kit/songs';
import type { Start } from '../kit/useMusic';
import { useScreenOn } from '../../src/lib/awake';
import { Big, Controls, Head, LevelRow, Leave, PlanList, Road, Songs, SongParts, Today, ViewRow, type BigProps, type Place } from './Column';
import { NARROW, geometry, type Side, type Stand } from './geometry';
import { Help } from './Help';
import { Host, type Given } from './Host';
import { PauseIcon } from './icons';
import { SettingsSheet } from './SettingsSheet';
import { Closing, NewToday, Ready, Stage } from './Stage';
import { partWords, songWords, stepShows, type Words } from './texts';
import { counts, useDay } from './useDay';

type Mode = 'choose' | 'practice' | 'song';
interface Load { id: string; piece: AnyPiece; start: Start }

const recall = (key: string) => { try { return localStorage.getItem(`musicai-c.${key}`); } catch { return null; } };
const keep = (key: string, value: string) => { try { localStorage.setItem(`musicai-c.${key}`, value); } catch { /* a private window keeps nothing */ } };

export function App() {
  const [ref, size] = useSize<HTMLDivElement>();
  const [side, setSide] = useState<Side>(() => (recall('side') === 'right' ? 'right' : 'left'));
  const [instrument, setInstrument] = useState<Instrument>(() => (recall('instrument') === 'piano' ? 'piano' : 'guitar'));
  const [place, setPlace] = useState<Place>('today');
  const [mode, setMode] = useState<Mode>('choose');
  const [chosen, setChosen] = useState<Record<Instrument, { song: string; step: number }>>(() => ({
    guitar: { song: plans.guitar.song.id, step: plans.guitar.step }, piano: { song: plans.piano.song.id, step: plans.piano.step },
  }));
  const [sheet, setSheet] = useState<'settings' | 'add' | null>(null);
  const [given, setGiven] = useState<Given | null>(null);
  /** The music that has been started: from then on it keeps its full size, also on pause. */
  const [begun, setBegun] = useState<string | null>(null);
  /** Goes up with every session, so that each one starts with fresh music. */
  const [session, setSession] = useState(0);
  const day = useDay(instrument, mode === 'practice');
  useScreenOn(mode !== 'choose');
  useEffect(() => keep('side', side), [side]);
  useEffect(() => keep('instrument', instrument), [instrument]);

  const { plan, part, index, over } = day;
  const { song, step } = chosen[instrument];
  const practice = mode === 'practice';
  const narrow = mode !== 'choose';

  // ---- what is on the stage ----
  const load = useMemo((): Load | null => {
    if (place === 'today') {
      const play = plans[instrument].parts[index].play;
      return play && !over ? { id: `day-${instrument}-${session}-${index}`, piece: play.piece, start: { view: play.view, level: play.level, tempo: play.tempo, loop: play.loop } } : null;
    }
    if (place === 'road') {
      const show = stepShows[instrument][step - 1];
      return { id: `road-${instrument}-${step}`, piece: pieceById(instrument, show.song), start: { view: show.view, level: show.level, loop: goesRound(pieceById(instrument, show.song)) } };
    }
    const piece = pieceById(instrument, song);
    return { id: `song-${instrument}-${song}`, piece, start: { level: instrument === 'piano' ? (piece.views[0] === 'chords' ? 3 : 2) : undefined, loop: goesRound(piece) } };
  }, [place, instrument, index, over, session, song, step]);
  const take = useCallback((next: Given) => setGiven(next), []);
  const music = load && given?.id === load.id ? given.music : null;
  const started = !!load && begun === load.id;
  const ended = !!music && !music.playing && started && (music.finished || (practice && day.left === 0));

  const inStep = roadOf(plan).flatMap((stage) => stage.steps)[step - 1];
  const list = groupsOf(instrument);
  const following = (() => { const all = list.flatMap((g) => g.songs); return all[(all.findIndex((p) => p.id === song) + 1) % all.length]; })();

  let words: Words;
  if (place === 'songs') {
    const piece = pieceById(instrument, song);
    words = { title: piece.title, line: songWords(piece) };
  } else if (place === 'road') {
    words = { title: inStep.title, line: stepShows[instrument][step - 1].line };
  } else if (over) {
    const minutes = Math.max(1, Math.round(day.spent / 60));
    words = { title: 'Done for today', line: counts(day) ? `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} of ${plan.name.toLowerCase()}.` : 'Nothing was played this time.' };
  } else {
    words = partWords[instrument][part.kind];
  }
  const stand: Stand = !narrow ? 'wide' : started && music ? 'full' : 'waiting';

  // ---- what the large button does ----
  const begin = () => { if (load) setBegun(load.id); music?.toggle(); };
  const next = () => {
    music?.stop();
    const { loop } = music ?? {};
    day.next(!music || started ? { part: part.name, what: music ? `${music.piece.title}${loop ? `, bars ${loop.a + 1} to ${loop.b + 1}` : ''}` : '', tempo: music?.tempo ?? 0 } : null);
  };
  const leave = () => {
    music?.stop();
    setMode('choose');
    if (practice && over) { day.tidy(); setSession((n) => n + 1); }
  };
  const nextSong = () => { music?.stop(); setPlace('songs'); setChosen((all) => ({ ...all, [instrument]: { ...all[instrument], song: following.id } })); };

  const big = ((): BigProps => {
    const play = <PlayIcon size={narrow ? 48 : 64} />;
    const onward = <NextIcon size={40} strokeWidth={2.8} />;
    if (!narrow) {
      if (place === 'today') {
        const fresh = !day.done.some(Boolean) && !started;
        return { look: 'start', icon: play, title: fresh ? 'Start' : 'Go on', sub: index === 0 && fresh ? `${plan.minutes} minutes` : part.name, does: 'start', onPress: () => { setMode('practice'); if (part.play) begin(); } };
      }
      if (place === 'road' && inStep.state === 'now') return { look: 'start', icon: play, title: 'Start', sub: 'Today’s practice', does: 'start', onPress: () => { setPlace('today'); setMode('practice'); } };
      return { look: 'start', icon: play, title: 'Play', does: 'play', onPress: () => { setMode('song'); begin(); } };
    }
    if (practice && over) return { look: 'start', icon: <SongIcon size={40} />, title: 'Songs', sub: 'Play one more', does: 'songs', onPress: () => { leave(); setPlace('songs'); } };
    if (practice && !part.play) return { look: 'start', icon: onward, title: 'Next', sub: day.nextPart?.name, does: 'next', onPress: next };
    if (music?.now?.counting) return { look: music.now.left <= music.piece.beats ? 'last' : 'count', does: 'play', onPress: music.toggle, children: <CountIn music={music} /> };
    if (music?.playing) return { look: 'quiet', icon: <PauseIcon size={44} />, title: 'Pause', does: 'play', onPress: music.toggle };
    if (ended && practice) return { look: 'start', icon: onward, title: day.nextPart ? 'Next' : 'Finish', sub: day.nextPart?.name ?? 'Today is done', does: 'next', onPress: next };
    if (ended) return { look: 'start', icon: onward, title: 'Next', sub: following.title, does: 'next', onPress: nextSong };
    return { look: 'start', icon: play, title: started ? 'Go on' : 'Start', sub: started ? undefined : practice ? part.name : undefined, does: 'play', onPress: begin };
  })();

  const geo = useMemo(() => (size.width ? geometry(size.width, size.height, side) : null), [size, side]);
  const only = practice && instrument === 'piano' && part.kind === 'drill' ? 'l' : undefined;

  return (
    <div className={`c-app ${side}${narrow ? ' narrow' : ' wide'}${geo?.upright ? ' upright' : ''}${size.height < 950 ? ' low' : ''}`} ref={ref} style={{ '--column': `${narrow ? NARROW : (geo?.wide ?? 440)}px` } as React.CSSProperties}>
      {load && <Host key={load.id} id={load.id} piece={load.piece} start={load.start} give={take} />}
      {geo && (
        <>
          <Stage geo={geo} stand={stand} words={words} music={music} now={practice ? (over ? 'over' : part.kind) : undefined} id={load?.id ?? `${instrument}-${over ? 'over' : part.kind}`}>
            {over ? <Closing day={day} /> : part.kind === 'ready' ? <Ready plan={plan} height={geo.board(stand).height} /> : <NewToday plan={plan} width={geo.board(stand).width} height={geo.board(stand).height} />}
          </Stage>
          <aside className="column">
            {narrow ? (
              <div className="inside" key="narrow">
                <Leave to={place === 'today' ? 'Today' : place === 'road' ? 'Road' : 'Songs'} onLeave={leave}>{practice && !over && <small>{day.minutesLeft} min left</small>}</Leave>
                {practice ? <PlanList day={day} narrow /> : music && <SongParts music={music} />}
                {music ? <><Help music={music} only={only} /><Controls music={music} ended={ended} due={practice && day.left === 0 && music.playing && !music.now?.counting} onNext={practice ? next : nextSong} nextName={practice ? (day.nextPart?.name ?? 'the end') : following.title} /></> : <div className="help" />}
              </div>
            ) : (
              <div className="inside" key="wide">
                <Head instrument={instrument} place={place} onInstrument={setInstrument} onPlace={setPlace} onSettings={() => setSheet('settings')} />
                {place === 'today' && <Today day={day} />}
                {place === 'road' && <Road key={instrument} plan={plan} chosen={step} onChoose={(n) => setChosen((all) => ({ ...all, [instrument]: { ...all[instrument], step: n } }))} />}
                {place === 'songs' && <Songs key={instrument} instrument={instrument} chosen={song} onChoose={(id) => setChosen((all) => ({ ...all, [instrument]: { ...all[instrument], song: id } }))} onAdd={() => setSheet('add')} />}
                {place === 'songs' && music && <LevelRow music={music} />}
              </div>
            )}
            <Big {...big} />
            {!narrow && (
              <div className="below">
                {place === 'today' && <button type="button" className="short" onClick={() => { day.onlySong(); setMode('practice'); }}>Only 5 minutes</button>}
                {place === 'songs' && music && <ViewRow music={music} />}
                {place === 'road' && load && <p>{inStep.state === 'now' ? `${plan.minutes} minutes` : load.piece.title}</p>}
              </div>
            )}
          </aside>
        </>
      )}
      {sheet === 'add' && <AddSong instrument={instrument} onClose={() => setSheet(null)} />}
      {sheet === 'settings' && <SettingsSheet side={side} onSide={setSide} onClose={() => setSheet(null)} />}
    </div>
  );
}

/** A song of four bars is a loop: it goes round until it is paused. */
const goesRound = (piece: AnyPiece) => (piece.bars <= 4 ? { a: 0, b: piece.bars - 1 } : null);
