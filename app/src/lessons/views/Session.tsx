// A whole session. It knows the plan and the clock, and it gives the layout one part after the other.
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { lastOf, type Progress } from '../../lib/progress';
import type { Music } from '../../music/useMusic';
import type { Song } from '../../types';
import { backward, begin, blockOf, checked, decided, isOver, keepDay, left as leftEarly, lessonInstead, onward, type Day } from '../day';
import { drillKey, drilled, slowestPair, type Block, type Part } from '../plan';
import type { Step } from '../types';
import { CardPart, WatchPart } from './Card';
import { CheckPart, EnoughPart } from './Check';
import { EndPart, ReadyPart, StartPart } from './Ends';
import { Heart } from './Heart';
import { LikedPart, OldPart, SongPart, SongPlay, SpotPart } from './Song';
import { StageProvider, stepOf, useStage, type ScreenProps, type Stage } from './stage';
import { Tool } from './tools';

/** What the parts are called, on the way at the top and on the buttons. */
export const PARTS: Record<Part, string> = {
  ready: 'Get ready', new: 'New today', drill: 'Exercise', hard: 'Hard bars', song: 'Song', other: 'Second song', fun: 'For fun', end: 'The end',
};

export interface SessionState {
  day: Day;
  block: Block;
  index: number;
  /** Seconds left for this part. */
  left: number;
  next: () => void;
  back: () => void;
  leave: () => void;
}

export interface SessionProps {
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
}

export function Session({ steps, songs, progress, onProgress, length, resume, onLeave, Frame, Sheet }: SessionProps) {
  const course = useMemo(() => ({ steps, songs }), [steps, songs]);
  const now = useCallback(() => Date.now(), []);
  const [day, setDay] = useState<Day>(() => resume ?? begin(course, progress, now(), length));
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
  useEffect(() => keepDay(day), [day.index, day.blocks, Math.floor(day.seconds / 15)]);
  const left = Math.max(0, block.minutes * 60 - spent);

  const save = (next: Progress) => { latest.current.progress = next; onProgress(next); };
  const change: Stage['change'] = (how) => save(how(latest.current.progress));
  const go = (next: { day: Day; progress: Progress }) => { latest.current.day = next.day; setDay(next.day); save(next.progress); };
  const next = () => { const { day: d, progress: p } = latest.current; go(onward(d, course, p, now())); };
  const answer = (how: typeof lessonInstead) => { const { day: d, progress: p } = latest.current; const after = how(d, course, p, now()); go(onward(after.day, course, after.progress, now())); };
  const leave = () => { const { day: d, progress: p } = latest.current; save(leftEarly(d, course, p, now())); keepDay(null); onLeave(); };
  const state: SessionState = { day, block, index: day.index, left, next, back: () => setDay(backward(day)), leave };

  // The frame has to stay the same component from one drawing to the next, or everything in it would begin anew.
  const frame = useRef(state);
  frame.current = state;
  const Screen = useMemo(() => function LessonScreen(props: ScreenProps) { return <Frame {...props} session={frame.current} />; }, [Frame]);
  const stage: Stage = { steps, songs, progress, change, now, left, next, Screen, Sheet };

  const after = day.blocks[day.index + 1];
  const then = !after || after.kind === 'end' ? 'Finish' : `Next: ${nameOf(after, steps, songs)}`;
  const part = () => {
    switch (block.kind) {
      case 'ready': return <ReadyPart then={then} />;
      case 'card': return <CardPart step={block.step} points={block.points} />;
      case 'watch': return <WatchPart step={block.step} mistake={block.mistake} />;
      case 'check': return <CheckPart step={block.step} items={block.items} review={block.review} then={'Go on'} onAnswers={(yes) => answer((d, c, p, at) => checked(d, c, p, yes, at))} onLesson={() => answer(lessonInstead)} />;
      case 'enough': return <EnoughPart step={block.step} onDecide={(goOn) => answer((d, c, p, at) => decided(d, c, p, goOn, at))} />;
      case 'cold': return <DrillPart step={block.step} form={block.form} pair={block.pair} once="cold" then={then} />;
      case 'drill': return <DrillPart step={block.step} form={block.form} then={then} />;
      case 'again': return <DrillPart step={block.step} form={block.form} once="again" then={then} />;
      case 'spot': return <SpotPart step={block.step} nth={block.nth} then={then} />;
      case 'song': case 'other': return <SongPart step={block.step} nth={block.nth} then={then} />;
      case 'old': return <OldPart then={then} away={day.index === 1 && day.blocks[0].kind === 'ready' && day.length === 'long' && !!progress.sessions.length} />;
      case 'liked': return <LikedPart then={then} step={lastStep(day.blocks)} first={day.index === 1 && !progress.sessions.length} />;
      case 'start': return <StartPart then={then} />;
      case 'end': return <EndPart before={day.before} minutes={Math.max(1, Math.round(day.seconds / 60))} onDone={() => { keepDay(null); onLeave(); }} />;
    }
  };
  return <StageProvider value={stage} key={day.index}>{part()}</StageProvider>;
}

/** What a part is about, for the button that leads to it. */
export function nameOf(block: Block, steps: Step[], songs: Song[]): string {
  const step = 'step' in block ? steps.find((s) => s.id === block.step) : undefined;
  const song = (nth: number) => songs.find((s) => s.id === step?.songs[nth]?.id)?.title;
  switch (block.kind) {
    case 'song': case 'other': return song(block.nth) ?? PARTS[block.part];
    case 'spot': return PARTS.hard;
    case 'card': return step?.points[block.points[0]].title ?? PARTS.new;
    case 'drill': return step?.drills[block.form].name ?? PARTS.drill;
    case 'check': return block.items ? 'one question' : 'the quick check';
    case 'enough': return 'two or three questions';
    case 'cold': return 'one minute, cold';
    case 'again': return 'once more';
    case 'watch': return 'a common mistake';
    case 'start': return 'where you begin';
    default: return PARTS[block.part];
  }
}

/** The step this session is about, for the words of its last minutes. */
const lastStep = (blocks: Block[]): string | undefined => blocks.flatMap((block) => (block.kind === 'song' ? [block.step] : [])).pop();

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
  const say = once === 'cold' ? 'Once, before anything else. It shows what has stayed since last time.' : once === 'again' ? 'Once more at the end. Your hands know it now.' : drill.how;
  if (drill.kind === 'song') return <SongPlay entry={drill.song} click={drill.click} then={then} done={stage.next} />;
  if (drill.kind === 'heart') return <Heart title={drill.name} say={say} entries={step.songs} then={then} done={stage.next} />;
  return <Tool exercise={drill} title={once === 'cold' ? 'Cold, once' : once === 'again' ? 'Once more' : drill.name} say={say} goal={once ? undefined : drill.goal} once={!!once} pair={only} last={last} keep={keep} done={stage.next} then={then} />;
}
