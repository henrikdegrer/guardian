// A new line to read, another one every time. First the eyes and the voice, then the hands, and the ear says whether it was right.
import { useMemo, useRef, useState } from 'react';
import type { Exercise } from '../types';
import { useStage, useTimeUp, type Act } from '../views/stage';
import type { ToolProps } from '../views/tools';
import { Notes } from './Notes';
import { helpFor, nameOf, namesFor, newLine } from './made';
import { Answers, Room } from './parts';
import { Count } from '../../music/Bits';
import { SILENT } from '../../music/useMusic';
import { useTune } from './useTune';
import { DOUBLE_TAP, ignoreNextTap } from '../../piano/hooks';
import { lineId, noteId } from '../quiz';
import './piano-lessons.css';

const PACE = 72;
const SLOW = 54;
const NONE: string[] = [];

export function Read({ exercise, title, say, goal, once, keep, line: today, done, then }: ToolProps<Extract<Exercise, { kind: 'read' }>>) {
  const stage = useStage();
  // The time of opening is the seed. So nobody meets a line twice, and a test that stops the clock always gets the same one.
  const [seed, setSeed] = useState(stage.now);
  const [lines, setLines] = useState(1);
  // The first line of a session begins as `today` says, and its answers are kept. Every other one is made by chance.
  const own = lines === 1 ? today : undefined;
  const skips = own?.jumps ?? exercise.skips;
  /** It has jumps before the step that teaches them. */
  const early = !!skips && !exercise.skips;
  const line = useMemo(() => newLine({ ...exercise, skips }, seed, own?.first), [exercise, skips, seed, own?.first]);
  const [phase, setPhase] = useState<'name' | 'say' | 'hear' | 'answer' | 'after'>('name');
  /** The names that were wrong are gone, and there is a sentence that helps. */
  const [wrong, setWrong] = useState<string[]>([]);
  /** "I do not know yet": the sentence that helps is there, and so are all the names. */
  const [asked, setAsked] = useState(false);
  const helped = asked || wrong.length > 0;
  const [slower, setSlower] = useState(false);
  const [words, setWords] = useState(false);
  const [misses, setMisses] = useState(0);
  const [right, setRight] = useState(0);
  /** What runs: the player reads with the click, or the app plays the line. */
  const [reading, setReading] = useState(false);
  const player = useTune();
  const tempo = slower ? SLOW : PACE;
  const first = nameOf(line.keys[0]);
  const start = `Start on ${first} with ${line.lower ? 'left ' : ''}finger ${line.finger}.`;

  const leave = () => { player.stop(); if (!once && (right || misses)) keep?.(right); done(); };
  const another = () => { player.stop(); setSeed(seed + 1); setLines(lines + 1); setWrong([]); setAsked(false); setWords(false); setMisses(0); setPhase('name'); };
  const read = () => { setReading(true); player.play(line.tune, { tempo, countIn: true, click: 'beats', quiet: true }, () => setPhase('hear')); };
  const hear = () => { setReading(false); player.play(line.tune, { tempo }, () => setPhase((p) => (p === 'hear' ? 'answer' : p))); };
  /** When the last wrong name went. The other names have moved, and a second tap would answer with one of them. */
  const moved = useRef(0);
  /** A tap on a name, or without one on "I do not know yet". */
  const name = (called?: string) => {
    if (performance.now() - moved.current < DOUBLE_TAP) return;
    if (!helped) own?.onAnswer(noteId(line.keys[0]), called === first ? 1 : 0);
    if (called === first) { setPhase('say'); return; }
    moved.current = performance.now();
    if (called) { setWrong([...wrong, called]); return; }
    // This button goes, and "Skip" moves to its place.
    ignoreNextTap();
    setAsked(true);
  };
  const answer = (yes: boolean) => {
    stage.played();
    if (!right && !misses) own?.onAnswer(lineId(exercise), yes && !helped ? 1 : 0);
    if (yes) setRight(right + 1);
    else { setMisses(misses + 1); setSlower(true); }
    setPhase(yes || misses ? 'after' : 'say');
  };

  const timeUp = useTimeUp(`${phase} ${lines}`);
  const { now, playing } = player;
  const running = playing && reading;
  const listening = playing && !reading;
  const paper = (
    <div className="pl-page">
      <Room>
        {(width, height) => <Notes {...line} width={width} height={height} under={words && !running ? line.words : NONE} lit={listening ? now?.lit : undefined} label={`A new line that starts on ${phase === 'name' ? 'a note to name' : first}`} />}
      </Room>
      {running && <div className="ls-under">{now?.counting && <Count count={now.count} left={now.left} beats={line.tune.beats} />}</div>}
    </div>
  );
  const pace: Act = { text: slower ? 'Faster' : 'Slower', go: () => setSlower(!slower) };
  const show: Act = { text: words ? 'Hide the words' : 'Show me', go: () => setWords(!words) };
  const listen: Act = listening ? { text: 'Stop', go: player.stop } : { text: 'Hear it again', go: hear };

  if (phase === 'name') {
    const tries = namesFor(line, exercise.starts).filter((name) => !wrong.includes(name));
    return (
      <stage.Screen
        title="Which note does it start on?"
        say={helped ? `${wrong.length ? `Not ${wrong.at(-1)}. ` : ''}${helpFor(line.keys[0], line.lower)}`
          : lines === 1 ? say ?? `A new line for your ${line.lower ? 'left' : 'right'} hand.${own?.missed ? ' It begins on a note you missed.' : ''}${early ? ' The last three went well, so this one has jumps.' : ''}${goal ? ` Goal: ${goal}` : ''}` : 'Another new line.'}
        tools={<Answers names answers={tries.map((text) => ({ text, go: () => name(text) }))} />}
        side={[{ text: 'Skip', skip: lines === 1 && !right && !misses, go: leave }, ...(helped ? [] : [{ text: 'I do not know yet', go: () => name() }])]}
      >
        {paper}
      </stage.Screen>
    );
  }
  if (phase === 'say') {
    return (
      <stage.Screen
        title={misses ? 'Once more, slower' : 'Say it first, then play it'}
        say={player.mute ? SILENT : `${misses ? 'That happens to everybody who reads. ' : early ? 'A jump leaves one key out: from line to line, or from space to space. ' : ''}Say it out loud: up, down${skips ? ', the same or a jump' : ' or the same'}. ${start}`}
        running={running}
        line={{ at: now && !now.counting ? (now.bar * line.tune.beats + now.count - 1) / (line.tune.bars * line.tune.beats) : 0, of: 1 }}
        main={running ? { text: 'Stop', sign: 'stop', go: player.stop } : { text: 'Count me in', sign: 'play', go: read }}
        side={[show, pace]}
      >
        {paper}
      </stage.Screen>
    );
  }
  if (phase === 'hear') {
    return (
      <stage.Screen
        // The frame knows a new page by its title. So a second tap does not cut the line short, and one that comes as it ends does not answer.
        title={listening ? 'Listen' : 'Was that the line?'} say={player.mute ? SILENT : 'Hear it, and compare it with what you played.'}
        main={listening ? { text: 'I have heard it', go: () => { player.stop(); setPhase('answer'); } } : { text: 'Hear it', sign: 'play', go: hear }}
      >
        {paper}
      </stage.Screen>
    );
  }
  if (phase === 'answer') {
    return (
      <stage.Screen title="Was that the line?" say="Only you can tell." side={[listen]} tools={<Answers answers={[{ text: 'Yes', go: () => { player.stop(); answer(true); } }, { text: 'Not yet', go: () => { player.stop(); answer(false); } }]} />}>
        {paper}
      </stage.Screen>
    );
  }
  const readIt = misses < 2;
  const onward = once || !readIt || timeUp;
  const more: Act = { text: 'Another line', go: another };
  return (
    <stage.Screen
      title={readIt ? 'You have read it' : 'Enough of this line'}
      say={readIt ? `You had never seen it before.${right > 1 ? ` That makes ${right} new lines today.` : ''}` : 'Reading comes slowly for most people, a little in every session. The next line is a new one.'}
      main={onward ? { text: then, sign: 'next', go: leave } : { ...more, sign: 'next' }}
      side={[listen, onward ? more : { text: then, go: leave }]}
    >
      {paper}
    </stage.Screen>
  );
}
