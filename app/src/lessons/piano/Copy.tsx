// A few bars by ear, the heart of the road: hear a bit three times, play it, say how it was, and only then see its notes.
import { useMemo, useRef, useState } from 'react';
import { onLevel } from '../../piano/stand';
import type { Exercise } from '../types';
import { useStage, useTimeUp, type Act } from '../views/stage';
import { barsText, type ToolProps } from '../views/tools';
import { Keys, type Lit } from './Keys';
import { Notes, type Shade } from './Notes';
import { begun, bitOf, cut, nameOf, plainId, repeated, stretchFor, type Bit, type Tune } from './made';
import { Answers, Dots, Room, inWords, litBy, useStruck } from './parts';
import { SILENT } from '../../music/useMusic';
import { useTune } from './useTune';
import './piano-lessons.css';

type Words = { title: string; say: string };
type Phase = 'hear' | 'turn' | 'see' | 'leave' | 'end' | 'memory' | 'compare';

const TIMES = 3;
/** So many bars of written notes are shown at once. */
const IN_VIEW = 4;

export function Copy({ exercise: { song: entry, bits: asked }, title, say, goal, once, grew = 0, keep, onGrow, done, then }: ToolProps<Extract<Exercise, { kind: 'copy' }>>) {
  const stage = useStage();
  const song = (stage.songs.find((one) => one.id === entry.id && one.piano) ?? stage.songs.find((one) => one.piano?.tune.length))!.piano!;
  const bits = useMemo(() => (once ? asked.slice(-1) : asked).map((bit) => bitOf(song, entry, bit)), [song, entry, asked, once]);
  const range = useMemo(() => stretchFor(bits.flatMap((bit) => bit.notes.flatMap((note) => note.pitches))), [bits]);
  /** The bits that worked last time are not learned again: it goes on with the first one that is missing, or with all of it. */
  const [begin] = useState(() => (once ? 0 : Math.min(grew, bits.length - 1)));
  const [at, setAt] = useState(begin);
  const [phase, setPhase] = useState<Phase>(once ? 'memory' : 'hear');
  const [words, setWords] = useState<Words | null>(null);
  const [misses, setMisses] = useState(0);
  /** The keys and the names are shown. */
  const [help, setHelp] = useState(false);
  /** Only the first half of the bit. */
  const [small, setSmall] = useState(false);
  /** The bits that went well, by their place in the list. */
  const [right, setRight] = useState<number[]>(() => Array.from({ length: begin }, (_, i) => i));
  /** What was reached before all of it was begun once more. */
  const best = useRef<number[]>([]);
  const store = () => {
    stage.played();
    const most = best.current.length > right.length ? best.current : right;
    keep?.(most.length);
    onGrow?.(bits.findIndex((_, i) => !most.includes(i)) < 0 ? bits.length : bits.findIndex((_, i) => !most.includes(i)));
  };
  const player = useTune();
  const bit = bits[at];
  const half = Math.ceil(bit.notes.length / 2);
  const notes = small ? bit.notes.slice(0, half) : bit.notes;
  const tempo = entry.tempos[0];
  const slow = Math.max(40, Math.round(tempo * 0.8));
  const start = bit.notes[0];
  const startWords = `Start on ${nameOf(start.pitches[0], song.key)}${start.fingers?.[0] ? ` with finger ${start.fingers[0]}` : ''}.`;
  const last = at === bits.length - 1;
  /** Nothing was answered yet today. */
  const untried = right.length === begin && !misses && !best.current.length;

  /** What was played last on the page "Listen", to begin it again when a call has stopped it. */
  const replay = useRef(() => {});
  const hear = (tune: Tune, speed: number, said: Words | null) => {
    setPhase('hear');
    setWords(said);
    replay.current = () => hear(tune, speed, said);
    player.play(tune, { tempo: speed }, () => setPhase('turn'));
  };
  const threeTimes = (i: number) => {
    setAt(i); setMisses(0); setHelp(false); setSmall(false);
    hear(repeated(bits[i], TIMES), tempo, null);
  };
  const next = () => (last ? setPhase('end') : threeTimes(at + 1));
  const leaveIt = () => { player.stop(); store(); done(); };
  const timeUp = useTimeUp(`${phase} ${at} ${misses}`);
  // When the time is up, the way on is the large button. The other bits come another evening.
  const early = timeUp && !last;
  const onward: Act = early ? { text: then, sign: 'next', go: leaveIt } : { text: last ? 'That was the last bit' : 'Next bit', sign: 'next', go: next };
  const more: Act[] = early ? [{ text: 'Next bit', go: next }] : [];

  const good = () => {
    if (small) { setSmall(false); hear(bit, slow, { title: 'Good. Now all of it', say: 'Listen to the whole bit once, slowly.' }); return; }
    setRight([...right, at]);
    setPhase('see');
  };
  const miss = () => {
    const n = misses + 1;
    setMisses(n);
    if (n > 2) { setSmall(false); setPhase('leave'); return; }
    setHelp(true);
    setSmall(n === 2 && half < bit.notes.length);
    if (n === 1) hear(bit, slow, { title: 'Listen once more', say: 'That is normal. Now it is a little slower, and the keys light up.' });
    else hear(begun(bit, half), slow, { title: 'We make it smaller', say: `Only the first ${half === 1 ? 'note' : `${inWords(half)} notes`}. The rest comes later.` });
  };

  const sounding = player.playing && player.now ? bit.notes.find((note) => [...player.now!.lit].some((id) => plainId(id) === note.id)) : undefined;
  const lamp = useStruck(sounding);
  const mark = litBy([start]);
  const page = (lit: Lit) => (
    <Room key="page" name="pl-page">
      {(width, height) => (
        <>
          <Dots notes={notes} lit={lamp?.id} names={help ? song.key : undefined} width={width} />
          <Keys width={width} height={Math.min(400, height - 104)} {...range} lit={lit} onKey={player.playing ? undefined : player.tap} label="The keys to play on" />
        </>
      )}
    </Room>
  );

  if (phase === 'memory' || phase === 'compare') {
    const hearIt = () => player.play(bit, { tempo }, () => setPhase('compare'));
    const compare = phase === 'compare' && !player.playing;
    return (
      <stage.Screen
        title={player.playing ? 'Listen and compare' : compare ? 'Was that it?' : title}
        say={player.mute ? SILENT : player.playing ? 'The app plays it once.' : compare ? 'Only you can tell.' : `${say ? `${say} ` : ''}It is ${song.title}, ${barsText(bit.first, bit.last).toLowerCase()}. ${startWords} Play it from memory. Then hear it and compare.`}
        main={player.playing ? { text: 'I have heard it', go: () => { player.stop(); setPhase('compare'); } } : compare ? undefined : { text: 'Hear it', sign: 'play', go: hearIt }}
        side={compare ? [{ text: 'Hear it again', go: hearIt }] : player.playing ? [] : [{ text: 'Skip', skip: true, go: done }]}
        tools={compare && <Answers answers={[{ text: 'That was it', go: done }, { text: 'Not yet', go: done }]} />}
      >
        {page(mark)}
      </stage.Screen>
    );
  }
  if (phase === 'end') {
    const n = right.length;
    const all = n === bits.length;
    return (
      <stage.Screen
        title={all ? 'All of it by ear' : n * 2 >= bits.length ? 'That went well' : n ? 'A good start' : 'Your ears have worked'}
        say={all ? 'You heard it first, and then you found it yourself. Songs that are learned like this stay for a long time.'
          : n ? 'The other bits often go better tomorrow. The ear goes on working while you sleep.'
            : 'Listening is a large part of it, also when the fingers do not find the keys yet. It often goes better tomorrow.'}
        main={{ text: then, sign: 'next', go: () => { store(); done(); } }}
        side={[{ text: 'All of it once more', go: () => { if (n > best.current.length) best.current = right; setRight([]); threeTimes(0); } }]}
      >
        <p className="ls-number"><b>{n}</b><span>of {bits.length} bits worked by ear</span></p>
      </stage.Screen>
    );
  }
  if (phase === 'leave') {
    return (
      <stage.Screen
        title="Leave this bit for today" say="It often goes better tomorrow." main={onward}
        side={[...more, { text: 'Try once more', go: () => { setMisses(0); setSmall(false); hear(bit, slow, { title: 'Listen once more', say: 'Slowly, with the keys lit.' }); } }]}
      >
        {page(litBy(bit.notes))}
      </stage.Screen>
    );
  }
  if (phase === 'see') {
    const again = () => player.play(bit, { tempo });
    return (
      <stage.Screen
        title="Now you see it" say={player.mute ? SILENT : 'Play it again while you look at it.'}
        main={{ ...onward, go: () => { player.stop(); onward.go(); } }}
        side={[player.playing ? { text: 'Stop', go: player.stop } : { text: 'Hear it', go: again }, ...more]}
      >
        <Room key="seen">{(width, height) => <Seen bits={bits} right={right} bit={bit} lit={player.playing ? player.now?.lit : undefined} width={width} height={height} />}</Room>
      </stage.Screen>
    );
  }
  if (phase === 'hear') {
    const fresh = !words;
    const round = Math.min(TIMES, Math.floor((player.now?.bar ?? 0) / (bit.bars + 1)) + 1);
    const count = bits.length > 1 ? `Bit ${at + 1} of ${bits.length}. ` : '';
    // Before the very first sound the page says what the exercise is about.
    const first = fresh && at === begin && !player.playing;
    const further = begin > 0 ? `Last time ${inWords(begin)} ${begin === 1 ? 'bit' : 'bits'} worked. Today it goes on with ${begin === bits.length - 1 ? 'the last one, all of it together' : `bit ${inWords(begin + 1)}`}. You hear it three times. ${startWords}` : say;
    return (
      <stage.Screen
        title={words?.title ?? (first ? title : 'Listen')}
        say={player.mute ? SILENT : words?.say ?? (first ? further ?? 'You hear a few notes three times. Then you play them yourself.' : `${count}${round === 1 ? 'You hear it three times. Hands in your lap.' : round === 2 ? 'The second time. Hum along.' : 'The last time. Hum along, and think of the keys.'}`)}
        main={player.playing ? { text: 'I have it, my turn', go: () => { player.stop(); setPhase('turn'); } } : { text: 'Listen', sign: 'play', go: () => (first ? threeTimes(begin) : replay.current()) }}
        side={player.playing ? [] : [{ text: 'Skip', skip: untried, go: done }]}
      >
        {first ? <Before goal={goal} range={range} /> : page(help || (at === begin && fresh) ? litBy(lamp ? [lamp] : []) : mark)}
      </stage.Screen>
    );
  }
  return (
    <stage.Screen
      title="Your turn"
      say={help ? `${startWords} ${small ? `Only ${half === 1 ? 'this note' : `these ${inWords(half)} notes`}.` : 'The names of the notes are in the circles.'} Slowly is fine.` : `${at === 0 && start.hand !== 'l' ? 'With your right hand. ' : ''}${startWords}`}
      tools={<Answers answers={[{ text: 'That was it', go: good }, { text: 'Not yet', go: miss }]} />}
      side={[
        { text: 'Hear it again', go: () => hear(small ? begun(bit, half) : bit, help ? slow : tempo, { title: 'Listen', say: 'Once more, and then it is your turn again.' }) },
        ...(help ? [] : [{ text: 'Show the keys', go: () => setHelp(true) }]),
        ...(timeUp ? [{ text: 'Skip', skip: untried, go: leaveIt }] : []),
      ]}
    >
      {page(help ? litBy(notes) : mark)}
    </stage.Screen>
  );
}

/** The page before the first sound: only the keyboard, so that the player can look for the place. */
const Before = ({ goal, range }: { goal?: string; range: { from: number; to: number } }) => (
  <div className="pl-page">
    <Room>{(width, height) => <Keys width={width} height={Math.min(420, height)} {...range} label="The keys around this tune" />}</Room>
    {goal && <p className="pl-goal">Goal: {goal}</p>}
  </div>
);

/** The bars that were learned so far. The new ones are clear, the ones before them pale, and the ones that are to come are still empty. */
function Seen({ bits, right, bit, lit, width, height }: { bits: Bit[]; right: number[]; bit: Bit; lit?: ReadonlySet<string>; width: number; height: number }) {
  const { song } = bit;
  const first = Math.min(...bits.map((one) => one.first));
  const end = Math.max(...bits.map((one) => one.last));
  // A long row would make the notes small. Then only the bars around the new ones are shown.
  const from = end - first < IN_VIEW ? first : Math.max(first, bit.last - IN_VIEW + 1);
  const to = Math.min(end, from + IN_VIEW - 1);
  const music = useMemo(() => cut(onLevel(song, 1), from, to), [song, from, to]);
  const shade = useMemo(() => (bar: number): Shade => {
    const inside = (one: Bit) => bar + from >= one.first && bar + from <= one.last;
    return inside(bit) ? 'new' : right.some((i) => inside(bits[i])) ? 'known' : 'hidden';
  }, [bits, right, bit, from]);
  return <Notes music={music} lower={false} width={width} height={height} sung most={3.6} lit={lit} before={from * song.beats} shade={shade} label={`Bars ${from + 1} to ${to + 1} of ${song.title}`} />;
}
