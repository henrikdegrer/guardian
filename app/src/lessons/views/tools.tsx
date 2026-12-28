// The exercises. Each one runs by itself on the screen and ends with something the player counted or felt: the app never
// says that it heard anything.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAway } from '../../lib/awake';
import { addCount, pairName, type Score } from '../../lib/progress';
import { useCountdown } from '../../lib/useCountdown';
import { DOUBLE_TAP } from '../../piano/hooks';
import { CountIn } from '../../music/Bits';
import { Figure } from '../../music/Figures';
import { ChordBox } from '../../music/Pictures';
import { useSize } from '../../music/Sheet';
import { Arrows } from '../../music/Tab';
import { Band } from '../../music/band';
import { shapeOf } from '../../music/piece';
import { SILENT, useMusic, type Music } from '../../music/useMusic';
import { clickPiece, entryPiece, strumPiece } from '../made';
import { TwoShapes } from '../piano/Pictures';
import { Copy, Echo, Find, Read } from '../piano/tools';
import { afterFive, cleanMeans, offBeat } from '../plan';
import type { LineToday } from '../quiz';
import { guilty, silentHelp, stringNames } from '../strings';
import type { Exercise } from '../types';
import { Choice, Five, NumberRow, compared } from './answers';
import { Speed } from './controls';
import { Picture } from './Picture';
import { lineOf, roundsFor, useStage, useTimeUp, type Act } from './stage';

export interface ToolProps<E extends Exercise = Exercise> {
  exercise: E;
  title: string;
  say?: string;
  /** What to reach, in words. */
  goal?: string;
  /** One go only: in a check, as the first try of a session, and once more at its end. */
  once?: boolean;
  /** Only these two chords. */
  pair?: [string, string];
  /** A text to read out loud while the strum goes on. */
  read?: string;
  /** What was reached last time. */
  last: number | null;
  keep?: (n: number) => void;
  /** Piano: by how many bars on each side some bars have grown so far, or how many bits by ear worked in a row, and what to do when it is more. */
  grew?: number;
  onGrow?: (n: number) => void;
  /** Piano: how the first new line to read begins, and where its answers go. */
  line?: LineToday & { onAnswer: (name: string, n: 0 | 1) => void };
  done: () => void;
  /** What stands on the button when the exercise is over. */
  then: string;
}

const HOUR = 3_600_000;

/** Was this so short ago that it still belongs to this session? */
const justNow = (score: Score, now: number) => now - score.at < 3 * HOUR;

// ---------- chord changes in a minute ----------

const LEAD = 3;
const MINUTE = 60;
/** A tap in the last seconds is meant for the end of the minute, so the minute counts. */
const LATE = 5;

function Changes({ exercise: { pairs, target, hand = 'l', notes = 3 }, say, once, pair, done, then }: ToolProps<Extract<Exercise, { kind: 'changes' }>>) {
  const stage = useStage();
  const piano = stage.instrument === 'piano';
  // Every pair once and then the slower one again. A single pair gets a second minute. At the piano two pairs are enough for one evening.
  const rounds = pair ? 1 : once ? pairs.length : pairs.length > 1 ? pairs.length + (piano ? 0 : 1) : 2;
  const [counts, setCounts] = useState<number[]>([]);
  const [phase, setPhase] = useState<'ready' | 'running' | 'pick' | 'result'>('ready');
  const slower = pairs[pairs.length > 1 && counts[1] < counts[0] ? 1 : 0];
  const pairAt = (at: number) => pair ?? pairs[at] ?? slower;
  const at = phase === 'result' ? counts.length - 1 : counts.length;
  const [a, b] = pairAt(at);
  const name = pairName(a, b, piano ? { hand, notes } : undefined);
  const band = useRef<Band | null>(null);
  useEffect(() => () => band.current?.stop(), []);
  /** A minute went to its end. Who lost count has done the exercise all the same. */
  const [ran, setRan] = useState(false);
  const over = () => { setRan(true); stage.played(); setPhase('pick'); };
  const clock = useCountdown(over);

  const start = () => {
    band.current ??= new Band();
    band.current.signals(LEAD, MINUTE);
    clock.start(LEAD + MINUTE);
    setPhase('running');
  };
  const halt = (next: 'ready' | 'pick') => { clock.stop(); band.current?.stop(); if (next === 'pick') over(); else setPhase(next); };
  useAway(clock.running, () => halt('ready'));
  /** The number is kept. "Another number" takes the one that was tapped by mistake away again. */
  const [wrong, setWrong] = useState(false);
  const list = stage.progress.changes[name] ?? [];
  const pick = (n: number) => {
    stage.change((p) => addCount(p, name, n, stage.now(), wrong));
    setCounts([...counts, n]);
    setWrong(false);
    setPhase('result');
  };

  const timeUp = useTimeUp(`${phase} ${counts.length}`);

  if (phase === 'pick') {
    const last = list[list.length - (wrong ? 2 : 1)];
    return (
      <stage.Screen title="How many changes?" say={`${last ? `${justNow(last, stage.now()) ? 'Today so far' : 'Last time'}: ${last.n}. ` : ''}${cleanMeans({ kind: 'changes', pairs, target }, piano)}`} side={wrong ? [] : [{ text: 'I lost count', go: () => setPhase('ready') }]}>
        <NumberRow last={last?.n ?? null} onPick={pick} />
      </stage.Screen>
    );
  }
  if (phase === 'result') {
    const n = counts[counts.length - 1];
    const before = list[list.length - 2];
    const more = counts.length < rounds;
    const [c, d] = pairAt(counts.length);
    const other: Act = { text: 'Another number', go: () => { setWrong(true); setCounts(counts.slice(0, -1)); setPhase('pick'); } };
    const another: Act = { text: c === a && d === b ? 'A second minute' : `Next: ${c} and ${d}`, sign: 'next', go: () => setPhase('ready') };
    // A minute of chords is tiring, so at the piano the way on is the large button as soon as the time is up.
    const enough = piano && timeUp;
    return (
      <stage.Screen
        title={`${a} and ${b}`}
        say={`${compared(n, before ? { n: before.n, today: justNow(before, stage.now()) } : null)} ${n >= target ? `You have reached the goal: ${target}.` : `The goal is ${target}.`}`}
        main={more && !enough ? another : { text: then, sign: 'next', go: done }}
        side={more ? [other, enough ? { ...another, sign: undefined } : { text: then, go: done }] : [other, { text: 'One more minute', go: () => { setCounts(counts.slice(0, -1)); setPhase('ready'); } }]}
      >
        <p className="ls-number"><b>{n}</b><span>{n === 1 ? 'change' : 'changes'} in a minute</span></p>
      </stage.Screen>
    );
  }
  const running = phase === 'running';
  const last = list[list.length - 1];
  const rest = 'Shake your hand out. If it hurts, stop for today. If not,';
  const words = pair || at === 0 ? say : at < pairs.length ? `Now the same with ${a} and ${b}.` : pairs.length > 1 ? `${rest} once more with the slower pair.` : `${rest} a second minute.`;
  return (
    <stage.Screen
      title={`${a} and ${b}`}
      say={words}
      running={running}
      line={{ at: Math.max(0, MINUTE - clock.left) / MINUTE, of: 1 }}
      main={running ? { text: 'Stop', sign: 'stop', go: () => halt(clock.left <= LATE ? 'pick' : 'ready') } : { text: 'Start the minute', sign: 'play', go: start }}
      side={[at > 0 || ran ? { text: then, go: done } : { text: 'Skip', skip: true, go: done }]}
    >
      {piano ? <TwoShapes pair={[a, b]} hand={hand} notes={notes} /> : <TwoChords a={a} b={b} />}
      <p className={`ls-clock${running ? (clock.left > MINUTE ? ' soon' : '') : piano ? ' still pl-low' : ' still'}`} role="timer">
        {running ? <b>{clock.left > MINUTE ? clock.left - MINUTE : clock.left}</b>
          : <span>{last ? `${justNow(last, stage.now()) ? 'Today so far' : 'Last time'}: ${last.n}. ` : ''}The goal is {target}{last ? '' : ' changes in a minute'}.</span>}
      </p>
    </stage.Screen>
  );
}

function TwoChords({ a, b }: { a: string; b: string }) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  return <div className="ls-two" ref={ref}>{height > 0 && <Figure show={{ chords: [a, b], way: true }} width={width} height={height} />}</div>;
}

// ---------- strumming with the click ----------

/** Is the click silent in the bar that is played now? Then the screen must not give the beat away either. */
const isDropped = (music: Music, bars: number) => music.click === 'drop' && !!music.now && !music.now.counting && (music.round * bars + music.bar) % 4 >= 2;

/** The strokes of the bar, as large as they fit, with the chord of every bar. */
function BigStrum({ marks, beats, chords, music, dark }: { marks: string; beats: number; chords?: string[]; music: Music; dark: boolean }) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const bars = chords?.length ? chords : [''];
  const gap = 36;
  const each = (width - gap * (bars.length - 1)) / bars.length;
  // The frame around a bar takes a few pixels of its width.
  const inner = each - 6;
  const widest = (inner / marks.length) * 0.92;
  // On a low page the box keeps a size that can be read, and the arrows give way.
  const boxes = chords ? Math.max(130, Math.min(300, (height - Math.min(100, widest) * 1.9 - 50) / 1.25, each * 0.6)) : 0;
  const size = Math.min(chords ? 100 : 170, widest, (height - boxes * 1.25 - 50) / 1.9);
  return (
    <div className="ls-strum" ref={ref}>
      {width > 0 && bars.map((chord, bar) => {
        const here = music.playing && !music.now?.counting && music.bar === bar;
        // The strum before may still be lit while the next one starts. The last one is the one of now.
        const lit = here && !dark ? [...music.now!.lit].pop()?.split('-').pop() ?? '' : '';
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

function Strum({ exercise, title, say, goal, once, read, last, keep, done, then }: ToolProps<Extract<Exercise, { kind: 'strum' }>>) {
  const stage = useStage();
  const { marks, beats, chords, string, from, target } = exercise;
  const piece = useMemo(() => strumPiece(exercise), [exercise]);
  const bars = piece.bars;
  const music = useMusic(piece, {
    view: string ? 'notes' : 'chords', level: string ? 2 : piece.levels.chords.length, click: exercise.click ?? 'beats',
    tempo: last === null ? from : once ? last : Math.min(target, last + 4),
  });
  const [phase, setPhase] = useState<'rest' | 'hearing' | 'running' | 'ask'>('rest');
  /** How the last whole minute went. It stays when the player listens or stops in between, and so does the way on. */
  const [result, setResult] = useState<{ clean: boolean; tempo: number } | null>(null);
  useEffect(() => {
    if (!music.finished) return;
    // In a check the questions of the check come next.
    if (phase === 'running' && once && !keep) done(); else setPhase(phase === 'running' ? 'ask' : 'rest');
  }, [music.finished]);

  const start = () => { setPhase('running'); music.play({ quiet: true, start: 0, rounds: roundsFor(music, bars, MINUTE) }); };
  const hear = () => { setPhase('hearing'); music.play({ quiet: false, start: 0, rounds: roundsFor(music, bars, 8), click: exercise.click === 'drop' ? 'beats' : music.click }); };
  const stop = () => { music.stop(); setPhase('rest'); };
  useAway(music.playing, stop);
  const answer = (clean: boolean) => {
    stage.played();
    if (clean) keep?.(music.tempo);
    if (once) { done(); return; }
    setResult({ clean, tempo: music.tempo });
    if (clean) music.setTempo(Math.min(target + 12, music.tempo + 4));
    setPhase('rest');
  };

  const timeUp = useTimeUp(`${phase} ${result?.clean} ${result?.tempo}`);
  if (phase === 'ask') {
    const drop = exercise.click === 'drop';
    return (
      <stage.Screen title={drop ? 'When the click came back, were you together?' : string ? 'Did every note sound, all of them even?' : /[XB]/.test(marks) || offBeat(marks) ? 'Was it a clean minute?' : 'Did your hand keep going?'} say={drop ? 'Yes means: four times out of five or more.' : cleanMeans(exercise)}>
        <Choice answers={[{ text: 'Yes', go: () => answer(true) }, { text: 'Not yet', go: () => answer(false) }]} />
      </stage.Screen>
    );
  }
  const { playing } = music;
  const dark = phase === 'running' && isDropped(music, bars);
  const reached = !!result?.clean && result.tempo >= target;
  const onward = !!result && (reached || timeUp);
  const words = !result ? say
    : reached ? `A clean minute at ${result.tempo}. Everything faster is extra.`
      : result.clean ? `That was at ${result.tempo}. The next one is a little faster.`
        : 'Or go a little slower. A slow, even strum is worth more than a fast one that gets stuck.';
  return (
    <stage.Screen
      title={!result ? title : reached ? 'You reached the goal' : result.clean ? 'A clean minute' : 'Once more at this speed'}
      say={words}
      running={playing}
      line={lineOf(music)}
      main={playing ? { text: 'Stop', sign: 'stop', go: stop } : onward ? { text: then, sign: 'next', go: done } : { text: `One minute at ${music.tempo}`, sign: 'play', go: start }}
      side={[...(onward ? [{ text: `One more at ${music.tempo}`, go: start }] : [{ text: 'Hear it', go: hear }, result ? { text: then, go: done } : { text: 'Skip', skip: true, go: done }])]}
      tools={<div className="bp-tools"><Speed music={music} /></div>}
    >
      <BigStrum marks={marks} beats={beats} chords={chords} music={music} dark={dark} />
      <div className="ls-under">
        {music.now?.counting ? <CountIn music={music} />
          : !playing ? goal && <p>Goal: {goal}</p>
            : read && phase === 'running' ? <q className="ls-read">{read}</q>
              : <p>{phase === 'hearing' ? 'Listen first.' : dark ? 'No click. Keep going.' : 'Only the click. The strum is yours.'}</p>}
      </div>
    </stage.Screen>
  );
}

/** Only the click, for a minute. As an exercise of a step the player says afterwards whether they met it again. */
function ClickOnly({ exercise, title, say, goal, once, keep, done, then }: ToolProps<Extract<Exercise, { kind: 'click' }>>) {
  const piece = useMemo(() => clickPiece(exercise), [exercise]);
  const music = useMusic(piece, { view: 'chords', level: 1, click: exercise.click ?? 'beats', tempo: exercise.tempo });
  const [over, setOver] = useState(false);
  const [asking, setAsking] = useState(false);
  const [met, setMet] = useState<boolean | null>(null);
  useEffect(() => { if (music.finished) { if (keep && exercise.click === 'drop') setAsking(true); else setOver(true); } }, [music.finished]);
  const stage = useStage();
  const { now, playing } = music;
  const start = () => music.play({ quiet: true, start: 0, rounds: roundsFor(music, 1, MINUTE) });
  useAway(playing, music.stop);
  const dark = isDropped(music, 1);
  if (asking) {
    const answer = (yes: boolean) => { stage.played(); if (yes) keep?.(1); setAsking(false); setMet(yes); setOver(true); if (once) done(); };
    return (
      <stage.Screen title="When the click came back, were you together?" say="Yes means: three times out of four or more.">
        <Choice answers={[{ text: 'Yes', go: () => answer(true) }, { text: 'Not yet', go: () => answer(false) }]} />
      </stage.Screen>
    );
  }
  return (
    <stage.Screen
      title={met ? 'Together with the click' : met === false ? 'That comes with time' : title}
      say={met ? 'You keep the beat by yourself, also when nobody helps.' : met === false ? 'Count aloud through the quiet bars. A slower speed helps too.' : say}
      running={playing}
      line={lineOf(music)}
      main={playing ? { text: 'Stop', sign: 'stop', go: music.stop } : over ? { text: then, sign: 'next', go: done } : { text: 'Start the click', sign: 'play', go: start }}
      side={[over ? { text: 'One more minute', go: start } : { text: 'Skip', skip: true, go: done }]}
      tools={<div className="bp-tools"><Speed music={music} /></div>}
    >
      <div className={`ls-beats${dark ? ' dark' : ''}`} role="img" aria-label={`${exercise.beats} beats`}>
        {Array.from({ length: exercise.beats }, (_, i) => <b key={i} className={now && !dark && now.count === i + 1 ? (now.counting ? 'soon' : 'on') : ''}>{i + 1}</b>)}
      </div>
      <div className="ls-under"><p>{now?.counting ? 'Get ready.' : dark ? 'No click. Keep going.' : exercise.click !== 'drop' ? '' : goal && !playing ? `Goal: ${goal}` : 'Two bars with the click, two bars without it.'}</p></div>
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
  const box = Math.max(200, Math.min(350, height / 1.35, width * 0.3));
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
  const tapped = useRef(-DOUBLE_TAP);
  const next = () => {
    if (once) { done(); return; }
    // A second tap by mistake is not a second try without a buzz.
    if (performance.now() - tapped.current < DOUBLE_TAP) return;
    tapped.current = performance.now();
    stage.played();
    const good = [...tries, marked.length === 0];
    setTries(good);
    setMarked([]); setAsked(null); setHelp(null);
    if (good.length === all) keep?.(good.filter(Boolean).length);
  };
  const hear = () => { band.current ??= new Band(); void band.current.oneByOne([6, 5, 4, 3, 2, 1].flatMap((s) => (shape[s] === 'x' || !shape[s] ? [] : [{ string: s, fret: shape[s][0] }]))); };

  const rang = tries.filter(Boolean).length;
  if (over) {
    return (
      <stage.Screen
        title={rang === 5 ? 'All five times' : `${rang} of 5 times`}
        say={rang === 5 ? `Every string of ${chord} rang.` : rang === 4 ? 'That is what this exercise wants.' : 'Some strings need a few more evenings. That is normal, and the later songs keep training it.'}
        main={{ text: then, sign: 'next', go: done }} side={[{ text: 'Another five', go: () => setTries([]) }]}
      >
        <div className="ls-middle"><Five done={5} good={tries} /></div>
      </stage.Screen>
    );
  }
  return (
    <stage.Screen
      title={once ? title : `${title}, ${tries.length + 1} of 5`}
      say={tries.length ? 'Take your hand off and set the chord again. Pick every string, and tap the ones that do not ring.' : <>{say}{!/tap the strings/i.test(say ?? '') && ' Tap the strings that do not ring.'}</>}
      main={{ text: once ? then : tries.length === all - 1 ? 'That was the last one' : 'Next try', sign: once ? 'next' : 'done', go: next }}
      side={[{ text: `Hear ${chord}`, go: hear }, ...(once ? [] : [{ text: 'Skip', skip: !tries.length, go: done }])]}
    >
      <div className="ls-strings" ref={ref}>
        <ChordBox name={chord} size={box} hot={asked ? guilty(shape, asked).fingers : []} />
        <div className="ls-six" role="group" aria-label={`The strings of ${chord}`}>
          {[6, 5, 4, 3, 2, 1].map((s) => {
            const silent = shape[s] === 'x';
            const bad = marked.includes(s);
            return (
              <button type="button" key={s} aria-pressed={bad} className={silent ? 'silent' : ''} onClick={() => tap(s)}>
                <b>{stringNames[s]}</b><i style={{ width: 1.5 + s * 0.9 }} /><span>{bad ? (silent ? 'it rings' : 'no') : silent ? 'silent' : 'rings'}</span>
              </button>
            );
          })}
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
        {!asked && !help && !once && <div className="ls-tries"><Five done={tries.length} good={tries} />{goal && <p>Goal: {goal}</p>}</div>}
      </div>
    </stage.Screen>
  );
}

// ---------- five tries ----------

function Tries({ exercise: { show }, title, say, goal, once, keep, done, then }: ToolProps<Extract<Exercise, { kind: 'tries' }>>) {
  const stage = useStage();
  const [asking, setAsking] = useState(false);
  const [worked, setWorked] = useState<number | null>(null);
  const answer = (n: number) => { stage.played(); keep?.(n); setWorked(n); setAsking(false); if (once) done(); };
  const timeUp = useTimeUp(`${asking} ${worked}`);
  if (asking) {
    return (
      <stage.Screen title="How many of the five worked?" say={goal && `Goal: ${goal}`}>
        <Choice answers={[{ text: 'All five', go: () => answer(5) }, { text: '3 or 4', go: () => answer(4) }, { text: 'Fewer', go: () => answer(2) }]} />
      </stage.Screen>
    );
  }
  const onward = worked === 5 || (worked !== null && timeUp);
  // In a check the questions of the check come next.
  const checked = once && !keep;
  const again: Act = { text: checked ? 'I have tried it' : worked === null ? 'I did five' : 'I did another five', go: () => (checked ? done() : setAsking(true)) };
  return (
    <stage.Screen
      title={worked === null ? title : worked === 5 ? 'Done, all five' : worked === 4 ? 'Nearly all of them' : 'Slower, and with less force'}
      say={worked === 5 ? 'Another five keep it that way. Or go on.' : say}
      main={onward ? { text: then, sign: 'next', go: done } : { ...again, sign: 'done' }}
      side={[onward ? again : worked === null ? { text: 'Skip', skip: true, go: done } : { text: then, go: done }]}
    >
      {show ? <Picture show={show} /> : <div className="ls-middle"><Five done={0} /></div>}
    </stage.Screen>
  );
}

// ---------- a few bars, round and round ----------

export const barsText = (a: number, b: number) => (a === b ? `Bar ${a + 1}` : `Bars ${a + 1} ${b - a === 1 ? 'and' : 'to'} ${b + 1}`);

export function Loop({ exercise, title, say, goal, once, last, keep, grew = 0, onGrow, done, then, tempo }: ToolProps<Extract<Exercise, { kind: 'loop' }>> & { tempo?: number }) {
  const stage = useStage();
  const { song: entry, bars, from, target } = exercise;
  const song = stage.songs.find((s) => s.id === entry.id) ?? stage.songs[0];
  const piece = useMemo(() => entryPiece(song, entry), [song, entry]);
  const within: [number, number] = [exercise.within[0] - 1, exercise.within[1] - 1];
  const all = within[1] - within[0] + 1;
  // Once the whole piece went through, the next session begins with all of it.
  const grown = last !== null && !once && bars < all;
  const begin = (exercise.start ?? exercise.within[0]) - 1;
  // As long as not all of it has worked, it goes on with the bars that were reached. The first try and the last one of a session have the same ones.
  const small = last === null && (!once || !!onGrow);
  const [steps, setSteps] = useState(grew);
  const [first] = useState(() => (small ? { a: Math.max(within[0], begin - grew), b: Math.min(within[1], begin + bars - 1 + grew) } : { a: within[0], b: within[1] }));
  // A song of the piano has the same levels with and without a tune.
  const tune = entry.view === 'tune' || !!song.piano;
  const music = useMusic(piece, {
    mute: entry.hand && { [entry.hand]: true },
    view: tune ? 'notes' : 'chords', level: tune ? entry.level ?? 2 : piece.levels.chords.length, click: 'beats',
    tempo: tempo ?? (last === null ? from : once ? last : Math.min(target, last + 4)), loop: first,
  });
  const loop = music.loop ?? first;
  const [asking, setAsking] = useState(false);
  const [word, setWord] = useState<{ title: string; say: string } | null>(null);
  /** All of it went through at the speed it should have in the end. */
  const [fastEnough, setFastEnough] = useState(false);
  useEffect(() => { if (music.finished) { if (once) done(); else setAsking(true); } }, [music.finished]);
  const play = () => music.play({ start: loop.a, rounds: once ? 1 : 5 });
  useAway(music.playing, music.stop);

  const answer = (clean: 'all' | 'most' | 'few') => {
    stage.played();
    const whole = loop.a === within[0] && loop.b === within[1];
    if (clean === 'all' && whole) keep?.(music.tempo);
    setAsking(false);
    if (clean === 'all' && whole && music.tempo >= target) { setFastEnough(true); setWord({ title: 'That is fast enough', say: `All five were clean at ${music.tempo}.` }); return; }
    setFastEnough(false);
    const next = afterFive({ tempo: music.tempo, ...loop }, clean, within, bars <= within[1] - within[0]);
    const speed = clean === 'all' ? Math.max(music.tempo, Math.min(target, next.tempo)) : next.tempo;
    if (next.a !== loop.a || next.b !== loop.b) { setSteps(steps + 1); onGrow?.(steps + 1); }
    music.setTempo(speed);
    music.setLoop({ a: next.a, b: next.b });
    setWord(clean === 'most' ? { title: 'Another five', say: `Stay at ${speed} until all five are clean.` }
      : clean === 'few' ? { title: speed < music.tempo ? `A little slower, at ${speed}` : `Once more at ${speed}`, say: 'First slow and clean. Fast comes later.' }
        : speed !== music.tempo ? { title: `Now at ${speed}`, say: 'All five were clean, so it goes a little faster.' }
          : { title: `Now ${barsText(next.a, next.b).toLowerCase()}`, say: 'All five were clean, so there are more bars now.' });
  };
  const timeUp = useTimeUp(`${asking} ${music.playing} ${word?.title}`);
  if (asking) {
    return (
      <stage.Screen title="How many of the five were clean?" say={stage.instrument === 'piano' ? 'Clean means: the right keys, in time, and no stop.' : cleanMeans(exercise)}>
        <Choice answers={[{ text: 'All five', go: () => answer('all') }, { text: '3 or 4', go: () => answer('most') }, { text: 'Fewer', go: () => answer('few') }]} />
      </stage.Screen>
    );
  }
  const onward = !!word && (fastEnough || timeUp);
  return (
    <stage.Screen
      title={word?.title ?? (grown ? `All ${all} bars round` : title)}
      say={music.silent ? SILENT : word?.say ?? (grown ? `All ${all} bars together now. Five rounds are a set. When all five are clean, it gets a little faster.` : small && grew > 0 && !once ? `Last time you came as far as ${barsText(first.a, first.b).toLowerCase()}, so it goes on with them. When all five rounds are clean, ${first.a > within[0] || first.b < within[1] ? 'there are more bars' : 'it goes a little faster'}.` : say)}
      running={music.playing}
      line={lineOf(music)}
      main={music.playing ? { text: 'Stop', sign: 'stop', go: music.stop } : onward ? { text: then, sign: 'next', go: done } : { text: once ? 'Play it once' : 'Five rounds', sign: 'play', go: play }}
      side={[onward ? { text: 'Another five', go: play } : word ? { text: then, go: done } : { text: 'Skip', skip: true, go: done }]}
      tools={<div className="bp-tools"><Speed music={music} /><stage.Fingers music={music} /></div>}
    >
      <stage.Sheet music={music} />
      {!once && (music.playing ? <div className="ls-under"><Five done={music.round} /></div> : (word || goal) && <div className="ls-under"><p>{barsText(loop.a, loop.b)} of {song.title}{goal ? `. Goal: ${goal}` : ''}</p></div>)}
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
    case 'copy': return <Copy {...props} exercise={exercise} />;
    case 'read': return <Read {...props} exercise={exercise} />;
    case 'find': return <Find {...props} exercise={exercise} />;
    case 'echo': return <Echo {...props} exercise={exercise} />;
    default: return null;
  }
}
