// One song: its tab at five levels or its chords, with playback, a loop and a tempo control.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Player, type Tick } from '../lib/audio';
import { LOOP_ROUNDS, arrange, barsPerRow, findShape, loopFor, melodyEvents, type PlacedNote } from '../lib/engine';
import { partOf } from '../lib/library';
import { ownPattern, patternFor, songStrums, type StrumLevel } from '../lib/strum';
import type { Shape, Song } from '../types';
import { ChordDiagram } from './ChordDiagram';
import { StrumRow } from './StrumRow';

interface Props {
  song: Song;
  shapes: Record<string, Shape>;
  /** Extra buttons for the header, such as Delete on an imported song. */
  actions?: ReactNode;
}

const STRINGS = [1, 2, 3, 4, 5, 6];
/** How many unclear bars are named above the song; a long list would push the tab off the screen. */
const UNSURE_NAMED = 8;
const STRUM_LEVELS: { level: StrumLevel; label: string }[] = [
  { level: 1, label: 'Once a chord' },
  { level: 2, label: 'Every beat' },
  { level: 3, label: 'The pattern' },
];

export function SongView({ song, shapes, actions }: Props) {
  const part = partOf(song);
  const [view, setView] = useState<'tab' | 'chords'>(part === 'chords' ? 'chords' : 'tab');
  const [level, setLevel] = useState(2);
  const [strum, setStrum] = useState<StrumLevel>(2);
  const [tempo, setTempo] = useState(song.tempo);
  const [cursor, setCursor] = useState(0);
  const [loop, setLoop] = useState<{ a: number; b: number } | null>(null);
  const [loopPending, setLoopPending] = useState(false);
  const [tick, setTick] = useState<Tick | null>(null);
  const [silent, setSilent] = useState(false);
  const [width, setWidth] = useState(900);

  const player = useRef<Player | null>(null);
  if (!player.current) player.current = new Player();
  const area = useRef<HTMLDivElement | null>(null);
  const root = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const p = player.current!;
    p.onTick = (next) => {
      setTick(next);
      if (next && next.bar >= 0) setCursor(next.bar);
    };
    return () => p.stop();
  }, []);

  // Measured before the first paint, so the rows do not jump.
  useLayoutEffect(() => {
    const element = area.current;
    if (!element) return;
    const measure = () => setWidth(Math.max(280, element.clientWidth - 22));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [view]);

  const arranged = useMemo(() => arrange(song, level, shapes), [song, level, shapes]);
  const total = arranged.chords.length;
  const playing = tick !== null;

  // While the music plays, the bar that sounds is kept on the screen, with the next row in view below it.
  useEffect(() => {
    if (!playing) return;
    const bar = root.current?.querySelector<HTMLElement>(`[data-bar="${cursor}"]`);
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    (bar?.closest<HTMLElement>('.tab-row') ?? bar)?.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
  }, [cursor, playing]);

  /** Stops the sound; every change of song part, level, tempo, loop or start bar goes through here. */
  const halt = () => {
    player.current!.stop();
    setTick(null);
  };

  const play = () => {
    const events = view === 'tab' ? arranged.bars.map(melodyEvents) : songStrums(song, shapes, strum);
    const started = player.current!.play({
      beats: song.beats,
      tempo,
      events,
      pickEvents: view === 'tab' ? melodyEvents(arranged.pick) : [],
      pickBeats: arranged.pickBeats,
      first: loop ? loop.a : cursor,
      last: loop ? loop.b : events.length - 1,
      rounds: loop ? LOOP_ROUNDS : 1,
    });
    setSilent(!started);
  };

  // Tapping a bar moves the start there. With the loop on, the first tap sets the loop's start and the next its end.
  const pickBar = (i: number) => {
    halt();
    if (!loop) {
      setCursor(i);
    } else if (!loopPending) {
      setLoop({ a: i, b: i });
      setLoopPending(true);
      setCursor(i);
    } else {
      const a = Math.min(loop.a, i);
      setLoop({ a, b: Math.max(loop.a, i) });
      setLoopPending(false);
      setCursor(a);
    }
  };

  const toggleLoop = () => {
    halt();
    setLoopPending(false);
    if (loop) {
      setLoop(null);
    } else {
      const range = loopFor(arranged.hard, cursor);
      setLoop(range);
      setCursor(range.a);
    }
  };

  // A song that is strummed once a chord anyway needs no third choice.
  const own = ownPattern(song);
  const strums = STRUM_LEVELS.filter((s) => s.level < 3 || (own && own.marks !== patternFor(song, 1).marks));
  const chordsHere = (arranged.chords[cursor] ?? '').split(' ').filter(Boolean).length;
  const inLoop = (i: number) => loop !== null && i >= loop.a && i <= loop.b;
  const range = loop ? (loop.a === loop.b ? `bar ${loop.a + 1}` : `bars ${loop.a + 1}–${loop.b + 1}`) : '';
  const status = (() => {
    if (silent) return 'This browser cannot play sound.';
    if (tick?.counting) return 'Count-in…';
    if (tick && tick.bar === -1) return 'Playing · pickup';
    if (tick && loop) return `Looping ${range} · round ${tick.round + 1} of ${LOOP_ROUNDS}`;
    if (tick) return `Playing · bar ${cursor + 1} of ${total}`;
    if (loop && loopPending) return `Loop starts at bar ${loop.a + 1} · now tap its last bar`;
    if (loop) return `Loop: ${range} · tap a bar to move it`;
    return `Bar ${cursor + 1} of ${total} · press play to listen`;
  })();

  const partLabel = part === 'melody' ? 'Melody' : part === 'riff' ? 'Riff' : 'Picking';
  const levelText: Record<number, string> = {
    1: 'Main notes only: you play the first note of each bar.',
    2:
      part === 'chords'
        ? 'A picking pattern made from the chords: the thumb plays the bass note, the fingers strings 3, 2 and 1. It is not the song’s melody.'
        : `The whole ${part === 'melody' ? 'melody' : part === 'riff' ? 'riff' : 'picking pattern'} in open position.`,
    3: 'With a bass note (blue) at the start of each bar.',
    4: arranged.octaveUp ? 'An octave higher, around frets 7–10.' : 'Higher up the neck, around frets 5–8.',
    5: 'Chord melody: the chord (blue) under the first note of each bar.',
  };

  // Rows of tab: as many bars as fit without the words running together.
  const perRow = barsPerRow(arranged.bars, width, arranged.pick);
  const rows: number[][] = [];
  arranged.bars.forEach((_, i) => {
    if (i % perRow === 0) rows.push([]);
    rows[rows.length - 1].push(i);
  });
  const pickShown = arranged.pick.filter((n) => n.shown);
  const unsure = song.unsure ?? [];
  const unsureBars = new Map(unsure.map((u) => [u.bar - 1, u.why]));

  const noteColumn = (n: PlacedNote, sounding: boolean, key: string) => (
    <span className="tab-note" key={key}>
      {STRINGS.map((s) => {
        const k = n.pos.findIndex((p) => p[0] === s);
        const cls = k < 0 ? 'tab-cell' : `tab-cell on${k > 0 ? ' extra' : ''}${sounding && k === 0 ? ' lit' : ''}`;
        return (
          <span className={cls} key={s}>
            {k < 0 ? '' : n.pos[k][1]}
          </span>
        );
      })}
      <span className={`tab-word${sounding ? ' lit' : ''}`}>{n.text}</span>
    </span>
  );

  const partAt = new Map((song.parts ?? []).map((p) => [p.bar, p.name]));
  const usedChords = [...new Set(arranged.chords.flatMap((bar) => bar.split(' ').filter(Boolean)))];
  // A sheet with notes only, like a simple melody, has no chords to show, strum or add under the melody.
  const noChords = usedChords.length === 0 && part !== 'chords';

  return (
    <section className="song" aria-label={song.title} ref={root}>
      <header className="song-head">
        <div className="song-title">
          <h2>{song.title}</h2>
          <span className="muted">{song.meta}</span>
        </div>
        <div className="song-actions">{actions}</div>
      </header>

      <div className="controls">
        {!noChords && (
          <div className="segment" role="group" aria-label="Show chords or tab">
            <button type="button" aria-pressed={view === 'chords'} onClick={() => { halt(); setView('chords'); }}>Chords</button>
            <button type="button" aria-pressed={view === 'tab'} onClick={() => { halt(); setView('tab'); }}>{partLabel}</button>
          </div>
        )}
        {view === 'tab' && (
          <div className="levels" role="group" aria-label="Difficulty">
            <span className="muted small">Level</span>
            {[1, 2, 3, 4, 5].map((n) => (
              <button type="button" key={n} aria-pressed={level === n} aria-label={`Difficulty ${n} of 5`} onClick={() => { halt(); setLevel(n); }}>
                {n}
              </button>
            ))}
          </div>
        )}
        <div className="spacer" />
        <button type="button" className={`loop${loop ? ' on' : ''}`} aria-pressed={loop !== null} onClick={toggleLoop}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M17 2L21 6L17 10" /><path d="M3 11V10A4 4 0 0 1 7 6H21" /><path d="M7 22L3 18L7 14" /><path d="M21 13V14A4 4 0 0 1 17 18H3" />
          </svg>
          Loop
        </button>
        <div className="tempo" role="group" aria-label="Tempo">
          <button type="button" aria-label="Slower" onClick={() => { halt(); setTempo((t) => Math.max(40, t - 4)); }}>−</button>
          <span>{tempo} bpm</span>
          <button type="button" aria-label="Faster" onClick={() => { halt(); setTempo((t) => Math.min(220, t + 4)); }}>+</button>
        </div>
        <button type="button" className="play" aria-label={playing ? 'Stop' : 'Play'} onClick={() => (playing ? halt() : play())}>
          {playing ? (
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
          ) : (
            <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5V18.5L19 12Z" /></svg>
          )}
        </button>
      </div>

      <p className={`status${playing ? ' playing' : loop ? ' looping' : ''}`} role="status">{status}</p>

      {unsure.length > 0 && (
        <p className="check-note">
          Check against your sheet: {unsure.slice(0, UNSURE_NAMED).map((u) => `bar ${u.bar} (${u.why})`).join(', ')}
          {unsure.length > UNSURE_NAMED && ` and ${unsure.length - UNSURE_NAMED} more, marked in the tab`}.
        </p>
      )}

      {view === 'tab' ? (
        <>
          <p className="level-text"><strong>Level {level} of 5.</strong> {noChords && (level === 3 || level === 5) ? 'This song has no chords to add, so it is the same as level 2.' : levelText[level]} Tap a bar to start there.</p>
          <div className="tab-rows" ref={area}>
            {rows.map((row, r) => (
              <div className="tab-row" key={r}>
                <div className="tab-strings" aria-hidden="true"><span className="tab-num">{row[0] + 1}</span><span>e</span><span>B</span><span>G</span><span>D</span><span>A</span><span>E</span></div>
                <div className="tab-staff" style={{ width: `calc((100% - 22px) * ${Math.min(1, row.length / perRow)})` }}>
                  {r === 0 && pickShown.length > 0 && (
                    <button type="button" className="tab-bar pickup" aria-label="Pickup before bar 1. Start from the beginning." onClick={() => pickBar(0)}>
                      <span className="tab-chord" />
                      <span className="tab-line" />
                      <span className="tab-notes">{pickShown.map((n) => noteColumn(n, tick?.bar === -1 && tick.note === n.index, `p${n.index}`))}</span>
                    </button>
                  )}
                  {row.map((i) => {
                    const here = i === cursor;
                    const cls = `tab-bar${here ? ' here' : inLoop(i) ? ' looped' : ''}${unsureBars.has(i) ? ' unsure' : ''}`;
                    return (
                      <button type="button" className={cls} key={i} data-bar={i} aria-label={`Bar ${i + 1}, ${arranged.chords[i] || 'no chord'}. Start here.`} title={unsureBars.get(i)} onClick={() => pickBar(i)}>
                        <span className="tab-chord">{arranged.chords[i]}</span>
                        <span className="tab-line" />
                        <span className="tab-notes">
                          {arranged.bars[i].filter((n) => n.shown).map((n) => noteColumn(n, tick?.bar === i && tick.note === n.index, `${i}-${n.index}`))}
                        </span>
                      </button>
                    );
                  })}
                  <span className="tab-line end" />
                </div>
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="chords-view">
          <div className="chord-shapes">
            {usedChords.map((name) => <ChordDiagram key={name} name={name} shape={findShape(shapes, name)} />)}
            <div className="strum">
              <div className="segment" role="group" aria-label="How to strum">
                {strums.map((s) => (
                  <button type="button" key={s.level} aria-pressed={strum === s.level} onClick={() => { halt(); setStrum(s.level); }}>{s.label}</button>
                ))}
              </div>
              <StrumRow pattern={patternFor(song, strum, chordsHere)} lit={tick && !tick.counting ? tick.note : -1} />
              {!own && <span className="muted small">On the record: {song.strum}</span>}
              {song.record && <span className="muted small">Fits the record: {song.record.by}. {song.record.capo ? `Put a capo on fret ${song.record.capo} to play along.` : 'No capo.'}</span>}
            </div>
          </div>
          <div className="chart">
            {arranged.chords.map((chord, i) => {
              const cls = `chart-bar${i === cursor ? ' here' : inLoop(i) ? ' looped' : ''}${arranged.hard[i] ? ' hard' : ''}`;
              return (
                <button type="button" className={cls} key={i} data-bar={i} aria-label={`Bar ${i + 1}, ${chord || 'no chord'}. Start here.`} onClick={() => pickBar(i)}>
                  <span className="chart-num">{i + 1}{partAt.has(i + 1) && <strong> {partAt.get(i + 1)}</strong>}</span>
                  <span className={`chart-chord${chord.length > 8 ? ' longer' : chord.length > 5 ? ' long' : ''}`}>{chord || '–'}</span>
                </button>
              );
            })}
          </div>
          {arranged.hard.some(Boolean) && <p className="muted small">Bars with an amber edge are the hard part. Loop starts there.</p>}
        </div>
      )}
    </section>
  );
}
