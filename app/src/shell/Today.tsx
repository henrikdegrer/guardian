// The start screen: one card that says what today is about, one amber button, and below it three songs that start at once.
import { useMemo } from 'react';
import { keptDay } from '../lessons/day';
import { currentStep, planSession, road, type Block } from '../lessons/plan';
import type { Step } from '../lessons/types';
import { GOAL } from '../lessons/views/Ends';
import { PARTS, nameOf } from '../lessons/views/Session';
import type { Played } from '../lib/played';
import { sessionsThisWeek, type Progress } from '../lib/progress';
import { PlayIcon } from '../music/icons';
import type { AnyPiece } from '../music/piece';
import type { Song } from '../types';
import { Top, type TopProps } from './Top';
import { Week, word } from './Week';
import { groupsOf, knownChords, newChords, pieceOf } from './songs';

export interface TodayProps {
  top: TopProps;
  steps: Step[];
  songs: Song[];
  progress: Progress;
  played: Played;
  now: number;
  onStart: (length: 'long' | 'short', goOn: boolean) => void;
  onSong: (piece: AnyPiece) => void;
}

/** The parts of a session with their minutes. Blocks of the same part count as one. */
function partsOf(blocks: Block[]): { part: Block['part']; minutes: number; last: number }[] {
  const out: { part: Block['part']; minutes: number; last: number }[] = [];
  blocks.forEach((block, i) => {
    if (block.kind === 'end') return;
    const before = out[out.length - 1];
    if (before?.part === block.part) { before.minutes += block.minutes; before.last = i; }
    else out.push({ part: block.part, minutes: block.minutes, last: i });
  });
  return out;
}

/** Three songs for one tap: the last one, one that was played often, and one that is a small thing away. */
function three(songs: Song[], steps: Step[], progress: Progress, played: Played): { label: string; piece: AnyPiece }[] {
  const pieces = songs.map(pieceOf);
  const known = knownChords(steps, progress);
  const groups = groupsOf(pieces, known);
  const byId = (id: string | undefined) => pieces.find((p) => p.id === id);
  const order = Object.entries(played).filter(([, left]) => left.at > 0).sort((a, b) => b[1].at - a[1].at);
  const last = byId(order[0]?.[0]);
  const often = byId(order.slice(1).sort((a, b) => b[1].times - a[1].times)[0]?.[0]);
  const near = groups.find((g) => g.id === 'near')?.songs.find((p) => !played[p.id]) ?? groups.find((g) => g.id === 'later')?.songs[0];
  const now = groups.find((g) => g.id === 'now')?.songs.filter((p) => p !== last && p !== often && p !== near) ?? [];
  const out: { label: string; piece: AnyPiece }[] = [];
  if (last) out.push({ label: 'Last played', piece: last });
  if (often) out.push({ label: 'A favourite', piece: often });
  while (out.length < (near ? 2 : 3) && now.length) out.push({ label: 'You know its chords', piece: now.shift()! });
  if (near) { const fresh = newChords(near, known); out.push({ label: fresh.length === 1 ? `One new chord, ${fresh[0]}` : 'A song to listen to', piece: near }); }
  return out.slice(0, 3);
}

export function Today({ top, steps, songs, progress, played, now, onStart, onSong }: TodayProps) {
  const kept = useMemo(() => keptDay(steps, now), [steps, now]);
  const step = currentStep(steps, progress, now);
  const plan = useMemo(() => kept?.blocks ?? planSession(steps, songs, progress, now, 'long'), [kept, steps, songs, progress, now]);
  const parts = partsOf(plan);
  const at = kept?.index ?? 0;
  const left = plan.slice(at).reduce((sum, block) => sum + block.minutes, 0);
  const done = sessionsThisWeek(progress, now);
  const week = `${word(done)} of ${word(GOAL)} sessions this week`;
  const list = useMemo(() => three(songs, steps, progress, played), [songs, steps, progress, played]);
  const onRoad = road(steps, now);
  return (
    <main className="bp-place bp-today">
      <Top {...top} />
      <section className="bp-card" aria-label="Today">
        <p className="bp-small"><span>{step ? `Step ${steps.indexOf(step) + 1} of ${steps.length}` : `All ${onRoad.length} steps are done`}</span><span className="week">{week[0].toUpperCase() + week.slice(1)}<Week done={done} goal={GOAL} /></span></p>
        <h1>{step?.title ?? 'Songs, and nothing but songs'}</h1>
        <p className="bp-say">{step?.goal ?? 'The road has nothing new for you. Each session brings songs back that you have not played for a while.'}</p>
        <ol className="bp-plan" aria-label="The parts of today">
          {parts.map((p, i) => <li key={i} style={{ flexGrow: p.minutes }} className={p.last < at ? 'past' : ''}><i />{PARTS[p.part]}</li>)}
        </ol>
        <div className="bp-begin">
          {kept
            ? <button type="button" className="bp-quiet outline" onClick={() => onStart('long', false)}>From the beginning</button>
            : progress.sessions.length > 0
              ? <button type="button" className="bp-quiet outline two" onClick={() => onStart('short', false)}>Only 5 minutes<small>one exercise and a song</small></button>
              : <span />}
          <button type="button" className="bp-main" data-do="start" onClick={() => onStart('long', !!kept)}>
            <PlayIcon size={42} />{kept ? `Go on: ${nameOf(plan[at], steps, songs)}` : 'Start'}<small>{Math.max(1, Math.round(left))} minutes</small>
          </button>
        </div>
      </section>
      <ul className="bp-three" aria-label="Songs that start at once">
        {list.map(({ label, piece }) => (
          <li key={piece.id}>
            <button type="button" data-song={piece.id} onClick={() => onSong(piece)}><PlayIcon size={30} /><small>{label}</small><b>{piece.title}</b></button>
          </li>
        ))}
      </ul>
    </main>
  );
}
