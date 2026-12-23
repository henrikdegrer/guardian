// The instrument itself, always in the same band below the line: the neck, two chord shapes or the keys, with what the
// hands do now and what comes next.
import { useMemo, type ReactNode } from 'react';
import { NeckNow, chordsNow, nowAndNext } from '../kit/Helper';
import { ChordBox } from '../kit/Pictures';
import type { Sound } from '../kit/piece';
import { useSize } from '../kit/Sheet';
import type { Music } from '../kit/useMusic';
import { Board, keysFor, type Press } from './Board';
import type { Named } from './fingers';

export type Hand = 'l' | 'r';

/** `aside` takes the place of the next chord when there is only one chord to play. `alone` shows the keys of one hand only. */
export function Hands({ music, aside, alone }: { music: Music; aside?: ReactNode; alone?: Hand }) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const guitar = music.piece.instrument === 'guitar';
  const chords = music.view === 'chords';
  const { sounds } = music;
  const own = useMemo(() => (alone ? sounds.filter((s) => s.hand === alone) : sounds), [sounds, alone]);
  const due = chords ? chordsNow(music) : null;
  return (
    <>
      {!guitar && due && <div className="names"><Name name={due.now} />{due.next && <Name name={due.next} next />}</div>}
      <div className="hands" ref={ref}>
        {width > 0 && (guitar
          ? due ? <TwoShapes now={due.now} next={due.next} height={height} aside={aside} /> : <NeckNow music={music} width={width} height={height} />
          : <Keys music={{ ...music, sounds: own }} soon={!!due && due.beatsLeft <= music.piece.beats} width={width} height={height} />)}
      </div>
    </>
  );
}

const Name = ({ name, next }: { name: string; next?: boolean }) => <p className={next ? 'next' : ''}><small>{next ? 'Next' : 'Now'}</small><b>{name}</b></p>;

/** The chord that is due stands under the mark. When it is over, the next one comes over from the right, as on the line. */
function TwoShapes({ now, next, height, aside }: { now: string; next: string | null; height: number; aside?: ReactNode }) {
  const size = Math.min(236, height * 0.985);
  return <div className="two"><Due name={now} size={size} key={`now ${now}`} />{next ? <Due name={next} size={size} next key={`next ${next}`} /> : aside && <div className="aside">{aside}</div>}</div>;
}

const Due = ({ name, size, next }: { name: string; size: number; next?: boolean }) => (
  <div className={`due${next ? ' next' : ''}`}>
    <div className="named"><small>{next ? 'Next' : 'Now'}</small><b className={name.length > 4 ? 'long' : ''}>{name}</b></div>
    <ChordBox name={name} title={false} size={size} />
  </div>
);

/** The keys with what is pressed now and what comes next. In a song of chords these are whole chords, and the next one
    shows only in the bar before it comes. */
function Keys({ music, soon, width, height }: { music: Music; soon: boolean; width: number; height: number }) {
  const { sounds, view, piece, bar, now: moment } = music;
  const [from, to] = useMemo(() => keysFor(sounds.flatMap((s) => s.pitches), width > 900 ? 3 : 2), [sounds, width > 900]);
  const spans = useMemo(() => (view === 'chords' ? spansOf(piece.harmony, piece.beats) : []), [view, piece]);
  let due: { now: Sound[]; next: Sound[] };
  if (view === 'chords') {
    const at = bar * piece.beats + (moment && !moment.counting ? moment.count - 1 : 0);
    const here = spans.findIndex((s) => at >= s.at - 0.01 && at < s.end - 0.01);
    const inside = (span?: Span) => (span ? sounds.filter((s) => s.at >= span.at - 0.01 && s.at < Math.min(span.end, span.at + piece.beats) - 0.01) : []);
    due = { now: inside(spans[here]), next: soon ? inside(spans[here + 1]) : [] };
  } else due = nowAndNext(music);
  return <Board from={from} to={to} width={width} height={height} now={press(due.now)} next={press(due.next)} onKey={(m) => music.tapNotes([m])} />;
}

const press = (list: Named[]) => new Map(list.flatMap((s) => s.pitches.map((m, i): [number, Press] => [m, { hand: s.hand ?? 'r', text: String(s.fingers?.[i] ?? s.names?.[i] ?? '') }])));

interface Span { name: string; at: number; end: number }
/** Every chord with the time it lasts; one that is played again belongs to it. */
function spansOf(harmony: string[][], beats: number): Span[] {
  const out: Span[] = [];
  harmony.forEach((names, bar) => names.forEach((name, i) => {
    const at = (bar + i / names.length) * beats;
    const end = at + beats / names.length;
    const last = out.at(-1);
    if (last?.name === name) last.end = end;
    else out.push({ name, at, end });
  }));
  return out;
}
