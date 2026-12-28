// The quick questions of "Get ready". A right tap leads straight on, and the next page begins with "Yes, G." After a wrong
// one, or after "I do not know yet", the page shows what it was, with one sentence. A last page says what follows.
import { useMemo, useRef, useState } from 'react';
import { isLeftOut, told } from '../../lib/progress';
import type { Instrument } from '../../music/piece';
import { ChordBox } from '../../music/Pictures';
import { CheckIcon } from '../../music/icons';
import { SILENT } from '../../music/useMusic';
import { DOUBLE_TAP, ignoreNextTap } from '../../piano/hooks';
import type { Follows } from '../day';
import { Blocks } from '../piano/Echo';
import { Keys, type Lit } from '../piano/Keys';
import { Notes } from '../piano/Notes';
import { TwoShapes } from '../piano/Pictures';
import { chance, echoTune, rhythmOf } from '../piano/made';
import { Answers, Room } from '../piano/parts';
import { useTune } from '../piano/useTune';
import { currentStep } from '../plan';
import { FAR, asksAfter, cardOf, wasAsked, wasShown, type Answered, type Asked, type Why } from '../quiz';
import { instead, pageOf, type Page } from '../thingPages';
import { THINGS } from '../things';
import { Picture } from './Picture';
import { useStage, type Act } from './stage';
import './quiz.css';

/** The rhythm sounds as slowly as the echo that comes after it. */
const PACE = 72;

/** The same things in an order by chance. */
function mixed(list: string[], rnd: (n: number) => number): string[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) { const k = rnd(i + 1); [out[i], out[k]] = [out[k], out[i]]; }
  return out;
}

interface QuestionProps {
  id: string;
  /** The small words under the title: what the answer before it was, and why this is asked. */
  say: string;
  /** Quiet buttons beside "I do not know yet". */
  side?: Act[];
  /** The answer, at the first tap. It gives back whether another question comes. */
  onAnswer: (right: boolean) => boolean;
  /** On from this page: at once after a right answer, with the words for the next page, and after a wrong one with the large button. */
  onDone: (yes: string) => void;
}

/** One question with its answer. Every question needs a page of its own (`key`), because two can follow each other with the same title. */
export function Question({ id, say, side = [], onAnswer, onDone }: QuestionProps) {
  const stage = useStage();
  const page = useMemo(() => pageOf(id), [id]);
  const { keys, answers, rhythms, boxes } = page;
  const [order] = useState(() => mixed(rhythms ?? boxes ?? [], chance(stage.now())));
  const player = useTune();
  /** It was not right, and the page shows what is. `tapped` is what was tapped instead, or nothing. */
  const [missed, setMissed] = useState<{ tapped?: string | number[]; more: boolean } | null>(null);
  /** The keys of a chord so far. */
  const [down, setDown] = useState<number[]>([]);
  /** A word about a key that counts as no answer. */
  const [aside, setAside] = useState('');
  /** The rhythms can be tapped once the app has begun to play. Before that, and without a sound, every tap would be a guess. */
  const [heard, setHeard] = useState(false);
  if (player.now && !heard) setHeard(true);
  // A second tap that comes this soon was meant for the page before, or it is the same tap on the same key.
  const opened = useRef(performance.now());
  const struck = useRef({ key: -1, at: 0 });
  const isSoon = (at: number) => performance.now() - at < DOUBLE_TAP;

  const answer = (right: boolean, tapped?: string | number[]) => {
    if (missed || isSoon(opened.current)) return;
    ignoreNextTap();
    player.stop();
    const more = onAnswer(right);
    if (right) onDone(`Yes, ${page.yes}. `); else setMissed({ tapped, more });
  };
  const onKey = (key: number) => {
    player.tap(key);
    const { right, aside: words } = keys!;
    if (missed || !right || isSoon(opened.current) || (struck.current.key === key && isSoon(struck.current.at))) return;
    struck.current = { key, at: performance.now() };
    setAside(words?.[key] ?? '');
    if (words?.[key]) return;
    const now = down.includes(key) ? down.filter((one) => one !== key) : [...down, key].sort((a, b) => a - b);
    setDown(now);
    if (now.length === right.length) answer(now.every((one) => right.includes(one)), now);
  };
  // Nobody has to get ready for it, so it begins at once. Clicks before it would sound like a row of equal notes.
  const hear = () => {
    player.play({ ...echoTune(rhythms![0]), bars: rhythmOf(rhythms![0]).length }, { tempo: PACE, click: 'beats' });
  };

  if (missed) {
    const { tapped, more } = missed;
    const play = keys?.right ? ` Now play ${keys.right.length > 1 ? 'them' : 'it'}.` : '';
    return (
      <stage.Screen
        title={page.told}
        say={player.mute ? SILENT : `${tapped && !rhythms ? instead(page, tapped) : ''}${page.help}${play}`}
        main={{ text: more ? 'Next question' : 'Go on', sign: 'next', go: () => { player.stop(); onDone(''); } }}
        side={rhythms ? [{ text: 'Hear it again', go: hear }] : []}
      >
        {rhythms ? <div className="qz-rows"><div><Blocks rhythm={rhythms[0]} named={false} lit={player.now?.lit} /></div></div>
          : boxes ? <div className="qz-boxes">{[boxes[0], ...(tapped ? [tapped as string] : [])].map((chord, i) => <div key={chord} className={i ? '' : 'yes'}><ChordBox name={chord} size={220} /></div>)}</div>
            : <Shown page={page} solved onKey={keys?.right && onKey} instead={Array.isArray(tapped) ? tapped.filter((key) => !keys!.right!.includes(key)) : []} />}
      </stage.Screen>
    );
  }
  return (
    <stage.Screen
      title={page.title}
      say={rhythms && player.mute ? SILENT : aside || say}
      main={!rhythms ? undefined : player.playing ? { text: 'Stop', sign: 'stop', go: player.stop } : { text: 'Listen', sign: 'play', go: hear }}
      side={[...side, { text: 'I do not know yet', go: () => answer(false) }]}
      tools={answers && <Answers names={answers.every((text) => text.length < 4)} answers={answers.map((text) => ({ text, go: () => answer(text === page.right, text) }))} />}
    >
      {/* Read out loud, a row and a box do not say which one is right. */}
      {rhythms ? <div className="qz-rows">{order.map((one) => <button type="button" key={one} disabled={!heard || player.mute} aria-label={`The rhythm ${one}`} onClick={() => answer(one === rhythms[0], one)}><Blocks rhythm={one} named={false} /></button>)}</div>
        : boxes ? <div className="qz-boxes">{order.map((chord) => <button type="button" key={chord} data-box={chord} aria-label="A chord box" onClick={() => answer(chord === boxes[0], chord)}><span aria-hidden="true"><ChordBox name={chord} title={false} size={210} /></span></button>)}</div>
          : <Shown page={page} onKey={keys?.right && onKey} down={down} />}
    </stage.Screen>
  );
}

/** How far the notes or the letters stand from the keys, beside each other and above each other. */
const GAP = { beside: 40, above: 16 };

/**
 * Written notes or large letters, and the keyboard beside them, or below them on an upright page. `down` are the keys that
 * were tapped so far. `solved`: the page shows the answer, and `instead` are the keys that were tapped and are not right.
 */
function Shown({ page, down = [], solved = false, instead: tapped, onKey }: { page: Page; down?: number[]; solved?: boolean; instead?: number[]; onKey?: (key: number) => void }) {
  const { tab, big, under, keys } = page;
  const { paper = page.paper, pair, show = tab && { note: tab } }: NonNullable<Page['solved']> = (solved && page.solved) || {};
  const notes = useMemo(() => new Set(paper?.lit), [paper]);
  const part = `qz-part${page.answers ? ' buttons' : ''}`;
  if (pair) return <div className={part}><TwoShapes pair={pair} hand="l" notes={2} /></div>;
  if (show) return <div className={part}><Picture show={show} /></div>;
  const lit: Lit = new Map(keys && [
    ...(keys.lit ?? []).map(([key, finger]) => [key, { hand: keys.hand, finger: finger ?? (solved ? keys.fingers?.[key] : undefined) }] as const),
    ...(solved ? keys.right ?? [] : down).map((key) => [key, { hand: keys.hand, finger: solved ? keys.fingers?.[key] : undefined }] as const),
  ]);
  const alone = !paper && !big;
  return (
    <Room name={`${part}${keys?.unnamed && !solved ? ' unnamed' : ''}`}>
      {(width, height) => {
        const beside = !!keys && !alone && width > 1.5 * height;
        const [wide, high] = !keys ? [width, height] : beside ? [Math.min(400, width * 0.31), height] : [width, Math.min(300, height * 0.4)];
        const board = alone ? { width, height } : beside ? { width: width - wide - GAP.beside, height } : { width, height: height - high - GAP.above };
        return (
          <div className={`qz-pair${beside ? ' beside' : ''}`} style={{ gap: beside ? GAP.beside : GAP.above }}>
            {paper && <Notes {...paper} most={paper.plain ? 5.4 : undefined} width={paper.plain ? Math.min(440, wide) : Math.min(1000, wide)} height={high} lit={notes} label="Written notes" />}
            {big && <p className="qz-big" style={{ width: beside ? wide : undefined, height: high }}><b className={big.length > 5 ? 'long' : ''}>{big}</b>{under && <span>{under}</span>}</p>}
            {keys && <Keys named middle={!!keys.middle} from={keys.from} to={keys.to} width={board.width} height={Math.min(440, board.height)} lit={lit} hand={keys.hand} tapped={tapped} onKey={onKey} label="A stretch of the keyboard" />}
          </div>
        );
      }}
    </Room>
  );
}

// ---------- one after the other ----------

/** So many seconds of "Get ready" have to be left for one more question. At the piano the echo comes after them, and it takes most of a minute. */
const LEFT: Record<Instrument, number> = { piano: 60, guitar: 20 };
/** Two misses in a row are enough for one evening. */
const MISSES = 2;

const FIRST = 'A few quick questions. Tap your answers here on the page. They only decide what comes next.';
const WHY: Record<Why, string> = {
  again: 'One from before.',
  missed: 'This one once more.',
  new: 'One from your cards.',
  echo: 'You play this rhythm back in a moment.',
  ahead: 'This comes later. Do you know it already?',
};
/** The same as `new`, but the player never saw its card: the step was left out, or a quick check or two right answers have passed the card over. */
const LEFT_OUT = 'One from a step you left out.';
const NOT_SHOWN = 'Here is a new one.';

export interface QuizProps {
  asks: Asked[];
  /** All answers are there, or the player has skipped the rest. It gives back what follows from them. */
  onAnswered: (given: Answered[]) => Follows;
  /** What the large button of the last page says, and where it leads. */
  then: string;
  onDone: () => void;
}

export function Quiz({ asks: first, onAnswered, then, onDone }: QuizProps) {
  const stage = useStage();
  const [asks, setAsks] = useState(first);
  const [at, setAt] = useState(0);
  /** "Yes, G." after a right answer, for the next page. */
  const [yes, setYes] = useState('');
  const [end, setEnd] = useState<Follows | null>(null);
  const [isFirst] = useState(() => !wasAsked(stage.progress));
  const given = useRef<Answered[]>([]);
  /** Is there another question? Decided once, at the answer: the large button says it, and the clock runs on while the player reads. */
  const more = useRef(false);
  const ask = asks[at];

  const answered = (right: boolean): boolean => {
    const { steps, progress, now, left, instrument } = stage;
    given.current = [...given.current, { ...ask, right }];
    // What was not known before its card came never counts against the player.
    const next = (p: typeof progress) => told(p, ask.id, right ? 1 : ask.why === 'ahead' ? -1 : 0, now());
    stage.change(next);
    const all = asksAfter(steps, currentStep(steps, progress, now()), next(progress), now(), asks, at, right);
    setAsks(all);
    const enough = given.current.length >= MISSES && given.current.slice(-MISSES).every((one) => !one.right);
    more.current = at + 1 < all.length && !enough && left >= LEFT[instrument];
    return more.current;
  };
  const onward = (word: string) => {
    setYes(word);
    if (more.current) { setAt(at + 1); return; }
    const follows = onAnswered(given.current);
    setEnd(follows);
    if (follows.far) stage.change((p) => told(p, FAR, 1, stage.now()));
  };

  if (end) {
    return (
      <stage.Screen title="Good to know" say={`${yes}${end.say}`} main={{ text: then, sign: 'next', go: onDone }}>
        <ul className="ls-verdict qz-list">
          {given.current.map(({ id, right }) => <li key={id} className={right ? 'yes' : ''}><i aria-hidden="true">{right && <CheckIcon size={26} strokeWidth={3} />}</i>{pageOf(id).name}{right ? <span className="hidden">, known</span> : <span>{end.notes[id]}</span>}</li>)}
        </ul>
      </stage.Screen>
    );
  }
  const why = (): string => {
    if (ask.why !== 'new') return WHY[ask.why];
    const thing = THINGS.find(({ id }) => id === ask.id)!;
    const step = stage.steps.find(({ id }) => id === thing.step)!;
    return thing.from ? NOT_SHOWN : isLeftOut(stage.progress, step.id) ? LEFT_OUT : wasShown(stage.progress, step, cardOf(step, thing)) ? WHY.new : NOT_SHOWN;
  };
  const skip: Act = { text: 'Skip', go: () => { if (given.current.length) onAnswered(given.current); onDone(); } };
  return <Question key={at} id={ask.id} say={`${yes}${isFirst && at === 0 ? FIRST : why()}`} side={[skip]} onAnswer={answered} onDone={onward} />;
}
