// A rhythm to play back: the app plays it on one key, and the player answers in the bars after it, twice.
import { useMemo, useState } from 'react';
import type { Exercise } from '../types';
import { Choice } from '../views/answers';
import { isNew, useStage } from '../views/stage';
import type { ToolProps } from '../views/tools';
import { echoTune, rhythmOf } from './made';
import { Room, inWords } from './parts';
import { Count } from '../../music/Bits';
import { SILENT } from '../../music/useMusic';
import { useTune } from './useTune';
import './piano-lessons.css';

const ROUNDS = 2;
/** One more try takes about so many seconds. */
const AGAIN = 30;
const HEELS = 'Keep your toes on the floor and lift your heels on every beat.';
/** Only the first rhythms say which notes are long and which are short. After that the width says it. */
const NAMED = 2;

export function Echo({ exercise: { rhythms: all, tempo: pace }, title, say, goal, once, keep, done, then }: ToolProps<Extract<Exercise, { kind: 'echo' }>>) {
  const stage = useStage();
  const rhythms = once ? all.slice(0, 1) : all;
  const [at, setAt] = useState(0);
  const [phase, setPhase] = useState<'ready' | 'ask' | 'end'>('ready');
  const [misses, setMisses] = useState(0);
  const [right, setRight] = useState(0);
  const player = useTune();
  const tune = useMemo(() => echoTune(rhythms[at]), [rhythms[at]]);
  const tempo = misses ? Math.max(44, Math.round(pace * 0.85)) : pace;
  const { now, playing } = player;

  const go = () => player.play(tune, { tempo, countIn: true, click: 'beats', rounds: ROUNDS }, () => setPhase('ask'));
  const next = () => { setMisses(0); if (at + 1 < rhythms.length) { setAt(at + 1); setPhase('ready'); } else setPhase('end'); };
  const answer = (yes: boolean) => {
    stage.played();
    // At the start of a session there is time for one more try, slower.
    if (once && (yes || misses || stage.left < AGAIN)) { done(); return; }
    if (yes) { setRight(right + 1); next(); }
    else if (misses) next();
    else { setMisses(1); setPhase('ready'); }
  };

  if (phase === 'ask') {
    return (
      <stage.Screen title="Did it sound the same?" say="The long notes long, the short ones short, and all of them together with the click.">
        <Choice answers={[{ text: 'Yes', go: () => answer(true) }, { text: 'Not yet', go: () => answer(false) }]} />
      </stage.Screen>
    );
  }
  if (phase === 'end') {
    return (
      <stage.Screen
        title={right === rhythms.length ? 'All of them sounded the same' : 'Enough for today'}
        say={right === rhythms.length ? 'Your ear and your hand keep the beat together.' : 'Rhythm comes slowly for most people. That is why there is a short echo in every session.'}
        main={{ text: then, sign: 'next', go: () => { keep?.(right); done(); } }}
        side={[{ text: 'All of them again', go: () => { setAt(0); setRight(0); setPhase('ready'); } }]}
      >
        <p className="ls-number"><b>{right}</b><span>of {rhythms.length} rhythms</span></p>
      </stage.Screen>
    );
  }
  const mine = !!now && !now.counting && now.bar >= tune.bars / 2;
  const first = say ?? `Listen to the rhythm. Then play it back on G${isNew(stage) ? ', the fifth white key from middle C,' : ''} with finger 3.`;
  const total = tune.bars * tune.beats;
  return (
    <stage.Screen
      title={misses ? 'Once more, slower' : at ? `Rhythm ${inWords(at + 1)} of ${inWords(rhythms.length)}` : title}
      say={player.mute ? SILENT : misses ? 'Say “long” and “short” out loud while you listen.' : at ? 'First you listen, then you play. Twice.' : `${first}${/heels/i.test(first) ? '' : ` ${HEELS}`}`}
      running={playing}
      line={{ at: now && !now.counting ? now.round + (now.bar * tune.beats + now.count - 1) / total : 0, of: ROUNDS }}
      main={playing ? { text: 'Stop', sign: 'stop', go: player.stop } : { text: at || misses ? 'Start' : 'Listen, then play', sign: 'play', go }}
      side={[{ text: at || misses ? then : 'Skip', skip: !at && !misses, go: () => { if (!once && (right || misses)) keep?.(right); done(); } }]}
    >
      <div className="pl-page">
        <Blocks rhythm={rhythms[at]} named={at < NAMED || misses > 0} lit={mine ? undefined : now?.lit} />
        <div className="ls-under">
          {now?.counting ? <Count count={now.count} left={now.left} beats={tune.beats} />
            : playing ? <p className="pl-turn">{!now ? '' : mine ? 'You play' : 'Listen'}</p>
              : goal && <p>Goal: {goal}</p>}
        </div>
      </div>
    </stage.Screen>
  );
}

/** What a note is called beside the others: the shortest is short, and one that is much longer is long. One in between has no name. */
function wordFor(long: number, all: number[]): '' | 'long' | 'short' {
  const shortest = Math.min(...all);
  if (shortest === Math.max(...all)) return '';
  return long === shortest ? 'short' : shortest >= 1 || long >= 3 * shortest ? 'long' : '';
}

/** Every note is as wide as it is long. */
export function Blocks({ rhythm, named, lit }: { rhythm: string; named: boolean; lit?: ReadonlySet<string> }) {
  const bars = rhythmOf(rhythm);
  const all = bars.flat();
  const beats = all.reduce((sum, long) => sum + long, 0);
  return (
    <div className="pl-blocks" role="img" aria-label={bars.map((bar) => bar.map((long) => wordFor(long, all) || 'one beat').join(', ')).join('. ')}>
      <Room name="pl-bars">
        {(width) => bars.map((bar, b) => (
          <div key={b}>
            {bar.map((long, i) => {
              const wide = (long * width) / beats - 14;
              return <i key={i} className={lit?.has(`${b}-${i}`) ? 'on' : ''} style={{ flex: `${long} 1 0`, fontSize: Math.min(32, wide / 2.7) }}>{named && wide > 58 && wordFor(long, all)}</i>;
            })}
          </div>
        ))}
      </Room>
    </div>
  );
}
