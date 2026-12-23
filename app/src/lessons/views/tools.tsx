// The exercises. Each one runs by itself on the screen and ends with something the player counted or felt: the app never
// says that it heard anything.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useScreenOn } from '../../lib/awake';
import { addScore, lastOf, pairName } from '../../lib/progress';
import { useCountdown } from '../../lib/useCountdown';
import { CountIn, Tempo } from '../../music/Bits';
import { Figure } from '../../music/Figures';
import { ChordBox } from '../../music/Pictures';
import { useSize } from '../../music/Sheet';
import { Arrows } from '../../music/Tab';
import { Band } from '../../music/band';
import { shapeOf } from '../../music/piece';
import { useMusic, type Music } from '../../music/useMusic';
import { clickPiece, entryPiece, strumPiece } from '../made';
import { afterFive, cleanMeans } from '../plan';
import { guilty, silentHelp, stringNames } from '../strings';
import type { Exercise } from '../types';
import { Choice, Five, NumberRow } from './answers';
import { Picture } from './Picture';
import { useStage, type Act } from './stage';

export interface ToolProps<E extends Exercise = Exercise> {
  exercise: E;
  title: string;
  say?: string;
  /** What to reach, in words. */
  goal?: string;
  /** One go only: in a check, cold at the start of a session, and once more at its end. */
  once?: boolean;
  /** Only these two chords. */
  pair?: [string, string];
  /** What was reached last time. */
  last: number | null;
  keep?: (n: number) => void;
  done: () => void;
  /** What stands on the button when the exercise is over. */
  then: string;
}

/** How a number compares with the one before. It never sounds like a reproach: some days are slower, and hands get tired. */
export const compared = (n: number, before: number | null, today = false): string => {
  if (before === null) return 'That is your first number.';
  const then = today ? 'a moment ago' : 'last time';
  return n > before ? `${n - before} more than ${then}.` : n === before ? `The same as ${then}.` : today ? `A moment ago it was ${before}. Hands get tired.` : `Last time it was ${before}. Some days are slower.`;
};

// ---------- chord changes in a minute ----------

const LEAD = 3;
const MINUTE = 60;

function Changes({ exercise: { pairs, target }, say, once, pair, done, then }: ToolProps<Extract<Exercise, { kind: 'changes' }>>) {
  const stage = useStage();
  // Every pair once and then the slower one again. A single pair gets a second minute.
  const rounds = pair ? 1 : once ? pairs.length : pairs.length > 1 ? pairs.length + 1 : 2;
  const [counts, setCounts] = useState<number[]>([]);
  const [before, setBefore] = useState<number | null>(null);
  const [phase, setPhase] = useState<'ready' | 'running' | 'pick' | 'result'>('ready');
  const at = phase === 'result' ? counts.length - 1 : counts.length;
  const slower = pairs[counts[1] < counts[0] ? 1 : 0];
  const [a, b] = pair ?? pairs[at] ?? slower;
  const name = pairName(a, b);
  const band = useRef<Band | null>(null);
  useEffect(() => () => band.current?.stop(), []);
  const clock = useCountdown(() => setPhase('pick'));
  useScreenOn(clock.running);

  const start = () => {
    band.current ??= new Band();
    band.current.signals(LEAD, MINUTE);
    clock.start(LEAD + MINUTE);
    setPhase('running');
  };
  const stop = () => { clock.stop(); band.current?.stop(); setPhase('ready'); };
  const pick = (n: number) => {
    setBefore(lastOf(stage.progress.changes[name]));
    stage.change((p) => ({ ...p, changes: { ...p.changes, [name]: addScore(p.changes[name], n, stage.now()) } }));
    setCounts([...counts, n]);
    setPhase('result');
  };

  const last = lastOf(stage.progress.changes[name]);
  if (phase === 'pick') {
    return (
      <stage.Screen title="How many changes?" say={cleanMeans({ kind: 'changes', pairs, target })} side={[{ text: 'I lost count. Once more', go: () => setPhase('ready') }]}>
        <NumberRow last={last} onPick={pick} />
      </stage.Screen>
    );
  }
  if (phase === 'result') {
    const n = counts[counts.length - 1];
    const more = counts.length < rounds;
    return (
      <stage.Screen
        title={`${n} ${n === 1 ? 'change' : 'changes'}`}
        say={`${compared(n, before, counts.length > pairs.length || (pairs.length === 1 && counts.length > 1))}${n >= target ? ' That is enough to go on.' : ` The goal of this step is ${target}.`}`}
        main={more ? { text: 'Go on', sign: 'next', go: () => setPhase('ready') } : { text: then, sign: 'next', go: done }}
        side={more ? [{ text: 'That is enough for today', go: done }] : [{ text: 'Once more', go: () => { setCounts(counts.slice(0, -1)); setPhase('ready'); } }]}
      >
        <p className="ls-number" aria-hidden="true"><b>{n}</b><span>{a} and {b}</span></p>
      </stage.Screen>
    );
  }
  const running = phase === 'running';
  const words = pair || at === 0 ? say : at < pairs.length ? `Now the same with ${a} and ${b}.` : pairs.length > 1 ? 'Shake your hand out. Then once more with the slower pair.' : 'Shake your hand out. Then a second minute.';
  return (
    <stage.Screen
      title={`${a} and ${b}`}
      say={running ? undefined : words}
      running={running}
      main={running ? { text: 'Stop', sign: 'stop', go: stop } : { text: 'Start the minute', sign: 'play', go: start }}
      side={running ? [] : at > 0 ? [{ text: 'That is enough for today', go: done }] : undefined}
    >
      <TwoChords a={a} b={b} />
      <p className="ls-clock" role="timer">
        {running
          ? clock.left > MINUTE ? <b className="soon">{clock.left - MINUTE}</b> : <b>{clock.left}</b>
          : <span>{last === null ? `The goal is ${target} changes in a minute.` : `Last time: ${last}. The goal is ${target}.`}</span>}
      </p>
    </stage.Screen>
  );
}

function TwoChords({ a, b }: { a: string; b: string }) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  return <div className="ls-two" ref={ref}>{height > 0 && <Figure show={{ chords: [a, b], way: true }} width={width} height={height} />}</div>;
}

// ---------- strumming with the click ----------

/** Seconds of a run, in whole rounds. */
const roundsFor = (music: Music, bars: number, seconds: number) => Math.max(1, Math.round((seconds * music.tempo) / 60 / music.piece.beats / bars));

/** Is the click silent in the bar that is played now? Then the screen must not give the beat away either. */
const isDropped = (music: Music, bars: number) => music.click === 'drop' && !!music.now && !music.now.counting && (music.round * bars + music.bar) % 4 >= 2;

/** The strokes of the bar, as large as they fit, with the chord of every bar. */
function BigStrum({ marks, beats, chords, music }: { marks: string; beats: number; chords?: string[]; music: Music }) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const bars = chords?.length ? chords : [''];
  const gap = 36;
  const each = (width - gap * (bars.length - 1)) / bars.length;
  const boxes = chords ? Math.min(330, height * 0.5, each * 0.6) : 0;
  // The frame around a bar takes a few pixels of its width.
  const inner = each - 6;
  const size = Math.min(110, (inner / marks.length) * 0.8, (height - boxes * 1.25 - 60) / 2);
  const dark = isDropped(music, bars.length);
  return (
    <div className="ls-strum" ref={ref}>
      {width > 0 && bars.map((chord, bar) => {
        const here = music.playing && !music.now?.counting && music.bar === bar;
        const lit = here && !dark ? [...music.now!.lit].map((id) => id.split('-').pop()).join() : '';
        return (
          <div key={bar} className={here && bars.length > 1 && !dark ? 'here' : ''} style={{ width: each }}>
            {chord && <ChordBox name={chord} size={boxes} />}
            <svg className="chart" width={inner} height={size * 1.9} viewBox={`0 0 ${inner} ${size * 1.9}`} role="img" aria-label={`The strum ${marks}`}>
              <Arrows marks={marks} beats={beats} width={inner} y={size * 0.62} size={size} lit={lit} />
            </svg>
          </div>
        );
      })}
    </div>
  );
}

function Strum({ exercise, title, say, goal, once, last, keep, done, then }: ToolProps<Extract<Exercise, { kind: 'strum' }>>) {
  const stage = useStage();
  const { marks, beats, chords, string, from, target } = exercise;
  const piece = useMemo(() => strumPiece(exercise), [exercise]);
  const bars = piece.bars;
  const music = useMusic(piece, {
    view: string ? 'notes' : 'chords', level: string ? 2 : piece.levels.chords.length, click: exercise.click ?? 'beats',
    tempo: last === null ? from : once ? last : Math.min(target, last + 4), rounds: 1,
  });
  const [phase, setPhase] = useState<'ready' | 'hearing' | 'running' | 'ask' | 'result'>('ready');
  const [clean, setClean] = useState(false);
  useScreenOn(music.playing);
  useEffect(() => { if (music.finished) setPhase((p) => (p === 'running' ? 'ask' : 'ready')); }, [music.finished]);

  const start = () => { setPhase('running'); music.play({ quiet: true, rounds: roundsFor(music, bars, MINUTE) }); };
  const hear = () => { setPhase('hearing'); music.play({ quiet: false, rounds: roundsFor(music, bars, 8), click: exercise.click === 'drop' ? 'beats' : music.click }); };
  const stop = () => { music.stop(); setPhase('ready'); };
  const answer = (yes: boolean) => {
    if (yes) { keep?.(music.tempo); if (!once) music.setTempo(Math.min(target + 12, music.tempo + 4)); }
    setClean(yes);
    if (once) done(); else setPhase('result');
  };

  if (phase === 'ask') {
    const drop = exercise.click === 'drop';
    return (
      <stage.Screen title={drop ? 'When the click came back, were you together?' : string ? 'Did every note sound, all of them even?' : 'Did your hand keep going?'} say={cleanMeans(exercise)}>
        <Choice answers={[
          { text: 'Yes', note: drop ? 'four times out of five or more' : 'the whole minute', go: () => answer(true) },
          { text: 'Not yet', note: drop ? 'less often' : 'it stopped or got stuck', go: () => answer(false) },
        ]} />
      </stage.Screen>
    );
  }
  const playing = music.playing;
  const dark = isDropped(music, bars);
  return (
    <stage.Screen
      title={phase === 'result' ? (clean ? 'A clean minute' : 'Once more at this speed') : title}
      say={playing ? undefined : phase === 'result' ? (clean ? `The next one is at ${music.tempo}.` : 'Or go a little slower. Slow and even beats fast and stuck.') : say}
      running={playing}
      main={playing ? { text: 'Stop', sign: 'stop', go: stop } : phase === 'result' && stage.left <= 0 ? { text: then, sign: 'next', go: done } : { text: `One minute at ${music.tempo}`, sign: 'play', go: start }}
      side={playing ? [] : [
        ...(phase === 'result' && stage.left <= 0 ? [{ text: 'One more minute', go: start } as Act] : []),
        { text: 'Hear it', go: hear },
        ...(phase === 'result' && stage.left > 0 ? [{ text: then, go: done } as Act] : []),
      ]}
      tools={playing ? undefined : <Tempo music={music} />}
    >
      <BigStrum marks={marks} beats={beats} chords={chords} music={music} />
      <div className="ls-under">
        {music.now?.counting ? <CountIn music={music} /> : playing ? <p>{phase === 'hearing' ? 'Listen first' : dark ? 'No click. Keep going.' : 'Only the click. The strum is yours.'}</p> : goal && <p className="muted">Goal: {goal}</p>}
      </div>
    </stage.Screen>
  );
}

/** Only the click, for a minute. */
function ClickOnly({ exercise, title, say, done, then }: ToolProps<Extract<Exercise, { kind: 'click' }>>) {
  const stage = useStage();
  const piece = useMemo(() => clickPiece(exercise), [exercise]);
  const music = useMusic(piece, { view: 'chords', level: 1, click: exercise.click ?? 'beats', tempo: exercise.tempo, rounds: 1 });
  const [over, setOver] = useState(false);
  useScreenOn(music.playing);
  useEffect(() => { if (music.finished) setOver(true); }, [music.finished]);
  const start = () => { setOver(false); music.play({ quiet: true, rounds: roundsFor(music, 1, MINUTE) }); };
  const dark = isDropped(music, 1);
  return (
    <stage.Screen
      title={title}
      say={music.playing ? undefined : say}
      running={music.playing}
      main={music.playing ? { text: 'Stop', sign: 'stop', go: music.stop } : over ? { text: then, sign: 'next', go: done } : { text: 'Start the click', sign: 'play', go: start }}
      side={music.playing ? [] : over ? [{ text: 'Once more', go: start }] : [{ text: then, go: done }]}
      tools={music.playing ? undefined : <Tempo music={music} />}
    >
      <div className={`ls-beats${dark ? ' dark' : ''}`} role="img" aria-label={`${exercise.beats} beats`}>
        {Array.from({ length: exercise.beats }, (_, i) => <b key={i} className={music.now && !dark && music.now.count === i + 1 ? (music.now.counting ? 'soon' : 'on') : ''}>{i + 1}</b>)}
      </div>
      <div className="ls-under"><p className="muted">{music.now?.counting ? 'Get ready' : dark ? 'No click. Keep going.' : exercise.click === 'drop' ? 'Two bars with the click, two bars without it.' : ''}</p></div>
    </stage.Screen>
  );
}

// ---------- string by string ----------

/** A chord picked string by string, five times. The player taps what does not ring, and the app says which finger to look at. */
function StringByString({ exercise: { chords }, title, say, goal, once, keep, done, then }: ToolProps<Extract<Exercise, { kind: 'strings' }>>) {
  const stage = useStage();
  const chord = chords[0];
  const shape = shapeOf(chord)!;
  const [tries, setTries] = useState<boolean[]>([]);
  const [marked, setMarked] = useState<number[]>([]);
  const [asked, setAsked] = useState<number | null>(null);
  const [help, setHelp] = useState<string | null>(null);
  const band = useRef<Band | null>(null);
  useEffect(() => () => band.current?.stop(), []);
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const box = Math.max(200, Math.min(350, height / 1.3, width * 0.3));
  const all = once ? 1 : 5;
  const over = tries.length >= all;

  const tap = (string: number) => {
    setHelp(null);
    if (marked.includes(string)) { setMarked(marked.filter((s) => s !== string)); setAsked(null); return; }
    setMarked([...marked, string]);
    const silent = shape[string] === 'x';
    setAsked(silent ? null : string);
    if (silent) setHelp(silentHelp(shape, string));
  };
  const next = () => {
    const good = [...tries, marked.length === 0];
    setTries(good);
    setMarked([]); setAsked(null); setHelp(null);
    if (good.length === all && !once) keep?.(good.filter(Boolean).length);
    if (once) done();
  };
  const hear = () => { band.current ??= new Band(); void band.current.oneByOne([6, 5, 4, 3, 2, 1].flatMap((s) => (shape[s] === 'x' || !shape[s] ? [] : [{ string: s, fret: shape[s][0] }]))); };

  const rang = tries.filter(Boolean).length;
  if (over) {
    return (
      <stage.Screen title={rang === 5 ? 'All five times' : `${rang} of 5 times`} say={rang >= 4 ? `Every string of ${chord} rang. That is what this exercise wants.` : 'Some strings need a few more evenings. That is normal, and the later songs keep training it.'} main={{ text: then, sign: 'next', go: done }} side={[{ text: 'Another five', go: () => setTries([]) }]}>
        <div className="ls-middle"><Five done={5} good={tries} /></div>
      </stage.Screen>
    );
  }
  return (
    <stage.Screen
      title={title}
      say={say}
      main={{ text: once ? then : tries.length === all - 1 ? 'That was the last one' : 'Next try', sign: 'next', go: next }}
      side={[{ text: `Hear ${chord}`, go: hear }]}
    >
      <div className="ls-strings" ref={ref}>
        <ChordBox name={chord} size={box} hot={asked ? guilty(shape, asked).fingers : []} />
        <div>
          <p className="ls-lead">{once ? '' : `Try ${tries.length + 1} of 5. `}Set the chord, pick every string on its own, and tap the ones that do not sound right.</p>
          <div className="ls-six" role="group" aria-label={`The strings of ${chord}`} style={{ height: box * 1.02 }}>
            {[6, 5, 4, 3, 2, 1].map((s) => {
              const silent = shape[s] === 'x';
              const bad = marked.includes(s);
              return (
                <button type="button" key={s} aria-pressed={bad} className={silent ? 'silent' : ''} onClick={() => tap(s)}>
                  <b>{stringNames[s]}</b><i style={{ width: 1.5 + s * 0.9 }} /><span>{bad ? (silent ? 'it rings' : 'does not ring') : silent ? 'silent' : 'rings'}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <div className="ls-help">
        {asked && !help && (
          <div className="ls-ask"><p>String {asked}: do you hear a thud or a buzz?</p>
            <button type="button" onClick={() => setHelp(guilty(shape, asked).thud)}>A dull thud</button>
            <button type="button" onClick={() => setHelp(guilty(shape, asked).buzz)}>A rattling buzz</button>
          </div>
        )}
        {help && <p className="ls-tip">{help}</p>}
        {!asked && !help && !once && <div className="ls-tries"><Five done={tries.length} good={tries} />{goal && <p className="muted">Goal: {goal}</p>}</div>}
      </div>
    </stage.Screen>
  );
}

// ---------- five tries ----------

function Tries({ exercise: { show }, title, say, goal, once, keep, done, then }: ToolProps<Extract<Exercise, { kind: 'tries' }>>) {
  const stage = useStage();
  const [asking, setAsking] = useState(false);
  const [worked, setWorked] = useState<number | null>(null);
  const answer = (n: number) => { keep?.(n); setWorked(n); setAsking(false); if (once) done(); };
  if (asking) {
    return (
      <stage.Screen title="How many of the five worked?" say={goal && `Goal: ${goal}`}>
        <Choice answers={[{ text: 'All five', go: () => answer(5) }, { text: 'Three or four', go: () => answer(4) }, { text: 'Fewer', go: () => answer(2) }]} />
      </stage.Screen>
    );
  }
  const again: Act = { text: worked === null ? 'I did all five' : 'I did another five', sign: 'done', go: () => setAsking(true) };
  return (
    <stage.Screen
      title={worked === null ? title : worked === 5 ? 'All five, that is it' : worked === 4 ? 'Nearly all of them' : 'Slower, and with less force'}
      say={worked === null || worked < 5 ? say : 'Another five keep it that way. Or go on.'}
      main={worked === 5 || (worked !== null && stage.left <= 0) ? { text: then, sign: 'next', go: done } : again}
      side={worked === null ? [] : worked === 5 || stage.left <= 0 ? [{ ...again, sign: undefined }] : [{ text: then, go: done }]}
    >
      {show ? <Picture show={show} /> : <div className="ls-middle"><Five done={0} /></div>}
    </stage.Screen>
  );
}

// ---------- a few bars, round and round ----------

const barsText = (a: number, b: number) => (a === b ? `Bar ${a + 1}` : `Bars ${a + 1} to ${b + 1}`);

export function Loop({ exercise, title, say, goal, once, last, keep, done, then, tempo }: ToolProps<Extract<Exercise, { kind: 'loop' }>> & { tempo?: number }) {
  const stage = useStage();
  const { song: entry, bars, from, target } = exercise;
  const song = stage.songs.find((s) => s.id === entry.id) ?? stage.songs[0];
  const piece = useMemo(() => entryPiece(song, entry), [song, entry]);
  const within: [number, number] = [exercise.within[0] - 1, exercise.within[1] - 1];
  // Once the whole piece went through, the next session begins with all of it.
  const first = last === null && !once ? { a: within[0], b: Math.min(within[1], within[0] + bars - 1) } : { a: within[0], b: within[1] };
  const tune = entry.view === 'tune';
  const music = useMusic(piece, {
    view: tune ? 'notes' : 'chords', level: tune ? entry.level ?? 2 : piece.levels.chords.length, click: 'beats',
    tempo: tempo ?? (last === null ? from : once ? last : Math.min(target, last + 4)), loop: first, rounds: once ? 1 : 5,
  });
  const loop = music.loop ?? first;
  const [asking, setAsking] = useState(false);
  const [word, setWord] = useState('');
  /** All of it went through at the speed it should have in the end. */
  const [fastEnough, setFastEnough] = useState(false);
  useScreenOn(music.playing);
  useEffect(() => { if (music.finished) { if (once) done(); else setAsking(true); } }, [music.finished]);

  const answer = (clean: 'all' | 'most' | 'few') => {
    const whole = loop.a === within[0] && loop.b === within[1];
    if (clean === 'all' && whole) keep?.(music.tempo);
    setAsking(false);
    if (clean === 'all' && whole && music.tempo >= target) { setFastEnough(true); setWord('That is fast enough'); return; }
    setFastEnough(false);
    const next = afterFive({ tempo: music.tempo, ...loop }, clean, within, bars <= within[1] - within[0]);
    const tempo = clean === 'all' ? Math.max(music.tempo, Math.min(target, next.tempo)) : next.tempo;
    music.setTempo(tempo);
    music.setLoop({ a: next.a, b: next.b });
    setWord(clean === 'most' ? 'Stay here for another five' : clean === 'few' ? `A little slower, at ${tempo}` : tempo !== music.tempo ? `Now at ${tempo}` : `Now ${barsText(next.a, next.b).toLowerCase()}`);
  };
  if (asking) {
    return (
      <stage.Screen title="How many of the five were clean?" say={cleanMeans(exercise)}>
        <Choice answers={[{ text: 'All five', go: () => answer('all') }, { text: 'Three or four', go: () => answer('most') }, { text: 'Fewer', go: () => answer('few') }]} />
      </stage.Screen>
    );
  }
  const counting = music.now?.counting;
  const onward = !!word && (fastEnough || stage.left <= 0);
  return (
    <stage.Screen
      title={music.playing ? `${song.title}, ${barsText(loop.a, loop.b).toLowerCase()}` : word || title}
      say={music.playing ? undefined : word ? undefined : say}
      running={music.playing}
      main={music.playing ? { text: 'Stop', sign: 'stop', go: music.stop } : onward ? { text: then, sign: 'next', go: done } : { text: once ? 'Play it once' : word ? 'Another five rounds' : 'Five rounds', sign: 'play', go: () => music.play() }}
      side={music.playing ? [] : onward ? [{ text: 'Another five', go: () => music.play() }] : [{ text: then, go: done }]}
      tools={music.playing ? undefined : <Tempo music={music} />}
    >
      <stage.Sheet music={music} />
      <div className="ls-under">
        {counting ? <CountIn music={music} /> : once ? null : <><Five done={music.playing ? music.round : 0} />{!music.playing && <p className="muted">{barsText(loop.a, loop.b)} of {song.title}{goal ? `. Goal: ${goal}` : ''}</p>}</>}
      </div>
    </stage.Screen>
  );
}

// ---------- which one ----------

/** Any exercise except the ones that are a song, see Song.tsx. */
export function Tool(props: ToolProps) {
  const { exercise } = props;
  switch (exercise.kind) {
    case 'changes': return <Changes {...props} exercise={exercise} />;
    case 'strum': return <Strum {...props} exercise={exercise} />;
    case 'click': return <ClickOnly {...props} exercise={exercise} />;
    case 'strings': return <StringByString {...props} exercise={exercise} />;
    case 'tries': return <Tries {...props} exercise={exercise} />;
    case 'loop': return <Loop {...props} exercise={exercise} />;
    default: return null;
  }
}
