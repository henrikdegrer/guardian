// One written note after the other, and the player looks for its key on the piano. The app shows the key only when it is asked.
import { useMemo, useState } from 'react';
import type { Exercise } from '../types';
import { compared } from '../views/answers';
import { useStage } from '../views/stage';
import type { ToolProps } from '../views/tools';
import { Keys } from './Keys';
import { Notes } from './Notes';
import { chance, nameOf, nextToFind, oneNote, stretchFor, type Asked } from './made';
import { Answers, Room } from './parts';
import { useTune } from './useTune';
import './piano-lessons.css';

/** Three lines and a clef are enough paper for one note. */
const PAPER = 440;

export function Find({ exercise: { keys }, title, say, once, last, keep, done, then }: ToolProps<Extract<Exercise, { kind: 'find' }>>) {
  const stage = useStage();
  const all = once ? 5 : 10;
  const [rnd] = useState(() => chance(stage.now()));
  const [asked, setAsked] = useState<Asked[]>([]);
  const [key, setKey] = useState(() => nextToFind(keys, [], rnd));
  const [open, setOpen] = useState(false);
  /** The number of last time, or of the ten before these. */
  const [before, setBefore] = useState(last === null ? null : { n: last, today: false });
  const player = useTune();
  const paper = useMemo(() => oneNote(key), [key]);
  const range = useMemo(() => stretchFor(keys), [keys]);
  /** Two keys with the same letter are told apart: the low one and the high one. */
  const called = (one: number) => {
    const same = keys.filter((other) => other % 12 === one % 12);
    return one === 60 ? 'middle C' : same.length > 1 ? `${one === Math.min(...same) ? 'low' : 'high'} ${nameOf(one)}` : nameOf(one);
  };
  const found = asked.filter((one) => one.found).length;

  const show = () => { player.tap(key); setOpen(true); };
  const answer = (yes: boolean) => {
    stage.played();
    const now = [...asked, { key, found: yes }];
    player.stop();
    setAsked(now);
    setOpen(false);
    if (now.length < all) setKey(nextToFind(keys, now, rnd));
    else if (!once) keep?.(now.filter((one) => one.found).length);
  };
  const again = () => { setBefore({ n: found, today: true }); setAsked([]); setKey(nextToFind(keys, asked, rnd)); };

  if (asked.length === all) {
    const missed = [...new Set(asked.filter((one) => !one.found).map((one) => called(one.key)))];
    return (
      <stage.Screen
        title={found === all ? `All ${once ? 'five' : 'ten'} found` : `${found} of ${all}`}
        say={[!once && compared(found, before), missed.length ? `Look at ${missed.length > 1 ? `${missed.slice(0, -1).join(', ')} and ${missed[missed.length - 1]}` : missed[0]} once more, on the page and on the piano.` : 'You found every one of them.'].filter(Boolean).join(' ')}
        main={{ text: then, sign: 'next', go: done }}
        side={[{ text: once ? 'Another five' : 'Another ten', go: again }]}
      >
        <p className="ls-number"><b>{found}</b><span>of {all} keys found</span></p>
      </stage.Screen>
    );
  }
  const name = nameOf(key);
  return (
    <stage.Screen
      title={open ? `It is ${called(key)}` : `${title}${/[?.!]$/.test(title) ? '' : ','} ${asked.length + 1} of ${all}`}
      say={open ? 'Was it this key? Play it once more and look at the note.' : (!asked.length && say) || 'Find this key on the piano and play it. Then look whether it was the right one.'}
      main={open ? undefined : { text: 'Show me', go: show }}
      side={open ? [{ text: 'Hear it', go: () => player.tap(key) }] : [{ text: 'Skip', skip: !asked.length, go: done }]}
      tools={open && <Answers answers={[{ text: 'I had it', go: () => answer(true) }, { text: 'Not yet', go: () => answer(false) }]} />}
    >
      <Room name="pl-find">
        {(width, height) => (
          <>
            <Notes {...paper} plain most={5.6} width={PAPER} height={height} label={open ? `The note ${name}` : 'A note to find'} />
            {open && <Keys named {...range} width={width - PAPER - 48} height={Math.min(420, height)} lit={new Map([[key, { hand: paper.lower ? 'l' : 'r' }]])} onKey={player.tap} label={`The key ${name}`} />}
          </>
        )}
      </Room>
    </stage.Screen>
  );
}
