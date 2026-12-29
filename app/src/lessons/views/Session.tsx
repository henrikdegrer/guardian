// A whole session. It knows the plan and the clock, and it gives the layout one part after the other.
import { Component, useCallback, useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { useScreenOn } from '../../lib/awake';
import { lastOf, told, type Progress } from '../../lib/progress';
import type { Instrument } from '../../music/piece';
import type { Music } from '../../music/useMusic';
import type { Song } from '../../types';
import { answeredAll, begin, blockOf, checked, decided, followsFrom, isOver, keepDay, lessonInstead, notToday, onward, questionsOf, sounded, type Day } from '../day';
import { HABIT, LOOK, PARTS, drillKey, drilled, grownBy, grownKey, slowestPair, type Block } from '../plan';
import { lineToday, type Answered } from '../quiz';
import { songAt } from '../songs';
import type { Step } from '../types';
import { CardPart, WatchPart } from './Card';
import { CheckPart, EnoughPart } from './Check';
import { EndPart, ReadyPart, StartPart } from './Ends';
import { Heart } from './Heart';
import { movesIn, wantMoves } from './Moving';
import { LikedPart, OldPart, SongPart, SongPlay, SpotPart } from './Song';
import { StageProvider, stepOf, useStage, type ScreenProps, type Stage } from './stage';
import { Tool } from './tools';

/** The small line at the top of a page: what kind of page it is. */
const SMALL: Record<Block['kind'], string> = {
  ready: 'Get ready', card: 'New today', watch: 'A common mistake', check: 'Quick check', enough: 'The next step', cold: 'First try today', drill: 'Exercise',
  line: 'A new line', spot: 'Hard bars', song: 'Song', other: 'Second song', old: 'Songs', again: 'Once more', liked: 'For fun', start: 'Where you begin', end: '',
};

/** What kind of page a part is, in the words of the small line. */
export const kindOf = (block: Block): string => (block.kind === 'watch' && block.old ? HABIT : block.kind === 'card' && block.back ? LOOK : SMALL[block.kind]);

/** The page to play for oneself was only looked at when it is left sooner than this, in seconds. */
const A_LOOK = 15;

export interface SessionState {
  day: Day;
  block: Block;
  index: number;
  /** Seconds left for this part. */
  left: number;
  next: () => void;
  leave: () => void;
}

export interface SessionProps {
  instrument: Instrument;
  steps: Step[];
  songs: Song[];
  progress: Progress;
  onProgress: (progress: Progress) => void;
  length: 'long' | 'short';
  /** A session that was interrupted. */
  resume?: Day | null;
  onLeave: () => void;
  /** The frame of the layout. It gets the state of the session as well, for the way and the clock. */
  Frame: ComponentType<ScreenProps & { session: SessionState }>;
  Sheet: ComponentType<{ music: Music }>;
  Fingers: ComponentType<{ music: Music }>;
}

export function Session({ instrument, steps, songs, progress, onProgress, length, resume, onLeave, Frame, Sheet, Fingers }: SessionProps) {
  const course = useMemo(() => ({ instrument, steps, songs }), [instrument, steps, songs]);
  const now = useCallback(() => Date.now(), []);
  const [day, setDay] = useState<Day>(() => (resume ? { ...resume, at: now() } : begin(course, progress, now(), length)));
  const block = blockOf(day);
  const [spent, setSpent] = useState(0);
  const latest = useRef({ day, progress });
  latest.current = { day, progress };

  // The clock only runs while the app is in front.
  useEffect(() => {
    if (isOver(day)) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      setSpent((s) => s + 1);
      setDay((d) => ({ ...d, seconds: d.seconds + 1 }));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isOver(day)]);
  useEffect(() => setSpent(0), [day.index]);
  // Every quarter of a minute is enough, so that little is lost when the iPad closes the app.
  useEffect(() => keepDay(day, instrument), [day.index, day.blocks, day.went, Math.floor(day.seconds / 15)]);
  // A drawing that moves shall move from its first moment: the movements of what this part and the next one show are
  // fetched now, a page ahead. (Fetched only after its page is there, the two still drawings show for a blink.)
  useEffect(() => {
    wantMoves(movesIn([block, day.blocks[day.index + 1]].map((one) => one && shownBy(one, steps))));
  }, [day.index, day.blocks, steps]);
  // The player has no hand free, so the screen stays on for the whole session.
  useScreenOn(!isOver(day));
  const left = Math.max(0, block.minutes * 60 - spent);

  const save = (next: Progress) => { latest.current.progress = next; onProgress(next); };
  const change: Stage['change'] = (how) => save(how(latest.current.progress));
  const go = (next: { day: Day; progress: Progress }) => { latest.current.day = next.day; setDay(next.day); save(next.progress); };
  /** The tap that leads on was "Skip", or a page to play for oneself was left at once. */
  const skipping = useRef(false);
  const skip = (go: () => void) => { skipping.current = true; go(); skipping.current = false; };
  // The songs you can play are a list to tap. Without a tap nothing was played there, however long the page was open.
  const passed = () => skipping.current || block.kind === 'old' || (block.kind === 'liked' && spent < A_LOOK);
  const next = () => { const { day: d, progress: p } = latest.current; go(onward(d, course, p, now(), passed())); };
  const answer = (how: typeof lessonInstead) => { const { day: d, progress: p } = latest.current; const after = how(d, course, p, now()); go(onward(after.day, course, after.progress, now(), passed())); };
  const played = (song?: string) => {
    // An exercise that is tried in a check is no answer to its questions.
    if (!song && block.kind === 'check') return;
    latest.current.day = sounded(latest.current.day, song);
    setDay((d) => sounded(d, song));
  };
  // What was played to oneself also counts when the session is left and picked up again.
  useEffect(() => { if (block.kind === 'liked' && spent === A_LOOK) played(); }, [spent]);
  // The place is kept: the start page offers to go on from here. What was done counts when the session is not picked up again.
  const leave = () => { keepDay({ ...latest.current.day, at: now() }, instrument); onLeave(); };
  const state: SessionState = { day, block, index: day.index, left, next, leave };

  // The frame has to stay the same component from one drawing to the next, or everything in it would begin anew.
  const frame = useRef(state);
  frame.current = state;
  const Screen = useMemo(() => function LessonScreen(props: ScreenProps) {
    const side = props.side?.map((act) => (act.skip ? { ...act, go: () => skip(act.go) } : act));
    return <Frame {...props} side={side} session={frame.current} />;
  }, [Frame]);
  const stage: Stage = { instrument, steps, songs, progress, change, now, left, next, played, Screen, Sheet, Fingers };

  // The quick questions are chosen once, when the session opens. Their answers can change what comes after them.
  const [asks] = useState(() => questionsOf(day, course, progress, now()));
  const onAnswered = (given: Answered[]) => {
    const { day: d, progress: p } = latest.current;
    const next = answeredAll(d, course, p, now());
    go(next);
    return followsFrom(d, next.day, course, p, given, now());
  };

  const after = day.blocks[day.index + 1];
  const then = !after || after.kind === 'end' ? 'Finish' : `Next: ${nameOf(after, steps, songs)}`;
  const part = () => {
    switch (block.kind) {
      case 'ready': return <ReadyPart then={then} short={block.minutes < 2} asks={asks} onAnswered={onAnswered} />;
      case 'card': return <CardPart step={block.step} points={block.points} back={block.back} then={then} />;
      case 'watch': return <WatchPart step={block.step} mistake={block.mistake} old={block.old} then={then} />;
      case 'check': return <CheckPart step={block.step} items={block.items} review={block.review} leftOut={block.leftOut} then="Go on" onAnswers={(yes, back) => answer((d, c, p, at) => checked(d, c, p, yes, at, back))} onLesson={() => answer(lessonInstead)} onPutOff={() => answer(notToday)} />;
      case 'enough': return <EnoughPart step={block.step} onDecide={(goOn, all) => answer((d, c, p, at) => decided(d, c, p, goOn, at, all))} />;
      case 'cold': return <DrillPart step={block.step} form={block.form} pair={block.pair} once="cold" then={then} />;
      case 'drill': return <DrillPart step={block.step} form={block.form} then={then} />;
      case 'again': return <DrillPart step={block.step} form={block.form} once="again" then={then} />;
      case 'line': return <LinePart step={block.step} nth={block.nth} then={then} />;
      case 'spot': return <SpotPart step={block.step} nth={block.nth} then={then} />;
      case 'song': case 'other': return <SongPart step={block.step} nth={block.nth} then={then} />;
      case 'old': return <OldPart then={then} away={!!block.away} />;
      case 'liked': return <LikedPart then={then} step={lastStep(day.blocks)} first={day.index === 1 && !progress.sessions.length} />;
      case 'start': return <StartPart then={then} />;
      case 'end': return <EndPart day={day} onDone={() => { keepDay(null, instrument); onLeave(); }} />;
    }
  };
  return <PartGuard key={day.index} Screen={Screen} then={then} next={() => skip(next)}><StageProvider value={stage}>{part()}</StageProvider></PartGuard>;
}

/**
 * What the pages of a part take their pictures from: the cards, the mistake, the exercise or the check it is made of.
 * Only for fetching ahead what those pictures need (wantMoves); a part without pictures of its step gives nothing.
 */
export function shownBy(block: Block, steps: Step[]): unknown[] {
  const step = 'step' in block ? steps.find((one) => one.id === block.step) : undefined;
  if (!step) return [];
  switch (block.kind) {
    case 'card': return block.points.map((n) => step.points[n]?.show);
    case 'watch': return [(step.mistakes[block.mistake] ?? step.mistakes[0])?.show];
    case 'cold': case 'drill': case 'again': return [step.drills[block.form] ?? step.drills[0]];
    case 'check': return [step.check];
    default: return [];
  }
}

/** When something in one part breaks, the session goes on with the next one. */
class PartGuard extends Component<{ Screen: Stage['Screen']; then: string; next: () => void; children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  render() {
    const { Screen, then, next, children } = this.props;
    return this.state.broken ? <Screen title="This part does not work" say="That is a mistake in the app, not yours. What you have done today is kept." main={{ text: then, sign: 'next', go: next }} /> : children;
  }
}

/** What a part is about, for the button that leads to it. */
export function nameOf(block: Block, steps: Step[], songs: Song[]): string {
  const step = 'step' in block ? steps.find((s) => s.id === block.step) : undefined;
  const song = (nth: number) => songs.find((s) => s.id === (step && songAt(step, nth))?.id)?.title;
  switch (block.kind) {
    case 'song': case 'other': return song(block.nth) ?? PARTS[block.part];
    case 'spot': return PARTS.hard;
    case 'card': return step?.points[block.points[0]].title ?? PARTS.new;
    case 'drill': return step?.drills[block.form].name ?? PARTS.drill;
    case 'check': return block.items ? 'One question' : 'Quick check';
    case 'enough': return step?.enough.length === 1 ? 'One question' : 'Two questions';
    case 'cold': return 'First try today';
    case 'again': return 'The last exercise';
    case 'watch': return kindOf(block);
    case 'start': return 'Where you begin';
    default: return PARTS[block.part];
  }
}

/** The step this session is about, for the words of its last minutes. */
const lastStep = (blocks: Block[]): string | undefined => blocks.flatMap((block) => (block.kind === 'song' ? [block.step] : [])).pop();

/** One new line to read, made the way the step asks for. What was missed before and what went well decide how it begins. */
function LinePart({ step: id, nth, then }: { step: string; nth: number; then: string }) {
  const stage = useStage();
  const exercise = stepOf(stage, id).reads![nth];
  const [today] = useState(() => lineToday(exercise, stage.progress, stage.now()));
  const line = { ...today, onAnswer: (name: string, n: 0 | 1) => stage.change((p) => told(p, name, n, stage.now())) };
  return <Tool exercise={exercise} title="A new line" once last={null} line={line} done={stage.next} then={then} />;
}

/** An exercise of a step: in full, once cold at the start, or once more at the end. */
function DrillPart({ step: id, form, pair, once, then }: { step: string; form: number; pair?: [string, string]; once?: 'cold' | 'again'; then: string }) {
  const stage = useStage();
  const step = stepOf(stage, id);
  const drill = step.drills[form] ?? step.drills[0];
  const key = drillKey(step, form);
  // The number of last time is the one from before this part.
  const [last] = useState(() => lastOf(stage.progress.tempos[key]));
  const [only] = useState(() => pair ?? (once && drill.kind === 'changes' ? slowestPair([step], stage.progress, 200)?.pair ?? drill.pairs[0] : undefined));
  const keep = (n: number) => stage.change((p) => drilled(p, step, form, n, stage.now()));
  // At the piano bars that grow over several evenings go on where they were, and so do the bits by ear.
  const growing = stage.instrument === 'piano' && (drill.kind === 'loop' || drill.kind === 'copy');
  const [grew] = useState(() => (growing ? lastOf(stage.progress.tempos[grownKey(step, form)]) ?? 0 : 0));
  const onGrow = growing ? (n: number) => stage.change((p) => grownBy(p, step, form, n, stage.now())) : undefined;
  // To a click alone nobody would know what to play.
  const say = drill.kind === 'click' ? drill.how : once === 'cold' ? 'One minute before you practise anything. It shows what has stayed since last time.' : once === 'again' ? 'Once more, as easily as you can.' : drill.how;
  // At the piano the words of a whole song speak of all its rounds, and once more is one round.
  if (drill.kind === 'song') return <SongPlay entry={drill.song} click={drill.click} task={stage.instrument === 'piano' && once === 'again' ? say : drill.how} minutes={once ? 1 : drill.minutes} then={then} done={stage.next} />;
  if (drill.kind === 'heart') return <Heart title={drill.name} say={say} entries={step.songs} once={!!once} then={then} done={stage.next} />;
  return <Tool exercise={drill} title={drill.name} say={say} goal={once ? undefined : drill.goal} once={!!once} pair={only} last={last} keep={keep} grew={grew} onGrow={onGrow} done={stage.next} then={then} />;
}
