// "So far": the player's own numbers over the weeks, on one page. It opens from the week on Today and from the Road.
// Nothing here is a mark or a goal. The one brass thing is the column of this week, because it is now.
import { Fragment, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { goalFor } from '../lib/goal';
import type { Progress } from '../lib/progress';
import { FEW, countsOf, dayWords, firstsOf, headline, roadWords, songsOf, thenAndNow, weeksOf, type Row, type SongRow, type Weeks as WeeksOf } from '../lib/sofar';
import type { AnyPiece } from '../music/piece';
import { withKept, type Lessons } from './Begin';
import { Top, type TopProps } from './Top';
import { awayWords, fullWords } from './Week';
import { pieceOf } from './songs';

/** The page itself, or one of its two lists in full. */
export type SoFarPart = 'page' | 'counts' | 'songs';

export interface SoFarProps {
  top: TopProps;
  lessons: Lessons;
  progress: Progress;
  now: number;
  part: SoFarPart;
  onPart: (part: SoFarPart) => void;
  onSong: (piece: AnyPiece) => void;
  onBack: () => void;
}

// ---------- the pieces of the page ----------

/** A list that shows as many of its lines as have room. All lines of a list are equally high. */
function useRoom(count: number) {
  const list = useRef<HTMLUListElement | null>(null);
  const [room, setRoom] = useState(count);
  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    const measure = () => { const high = el.firstElementChild?.getBoundingClientRect().height; if (high) setRoom(Math.max(1, Math.floor((el.clientHeight + 1) / high))); };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, [count]);
  return { list, room, style: { '--lines': count } as CSSProperties };
}

/** The first and the newest number, with the words for when they were. */
function Numbers({ first, last, of, now }: { first: Row['first']; last: Row['last']; of?: number; now: number }) {
  const [then, today] = thenAndNow(first, last, now, true);
  return <span className="numbers"><span>{first.n}{of && ` of ${of}`} {then},</span> <b>{last.n} {today}</b></span>;
}

/** All counts of a pair in their order, equally far apart: most of them lie close together, and then come weeks with none. */
function Line({ line, from, to }: Row) {
  if (!line.length) return <span className="line" />;
  const high = (n: number) => (to > from ? (100 * (n - from)) / (to - from) : 50);
  return (
    <span className="line" aria-hidden="true">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points={line.map((n, i) => `${(100 * i) / (line.length - 1)},${100 - high(n)}`).join(' ')} /></svg>
      <i style={{ left: 0, bottom: `${high(line[0])}%` }} /><i className="last" style={{ left: '100%', bottom: `${high(line[line.length - 1])}%` }} />
    </span>
  );
}

/** The fingers in the name of a chord, "G 1-2-3-4", stay on one line. */
const named = (text: string) => text.split(/([A-G]\S* \d(?:-\d)+)/).map((part, i) => (i % 2 ? <span key={i} className="one">{part}</span> : <Fragment key={i}>{part}</Fragment>));

const Count = ({ row, now }: { row: Row; now: number }) => (
  <li>
    <span className="name"><b>{named(row.name)}</b>{row.how && <small>{row.how}</small>}</span>
    <Line {...row} />
    {row.line.length ? <Numbers {...row} now={now} /> : <span className="numbers">your first number: <b>{row.last.n}{row.of && ` of ${row.of}`}</b></span>}
  </li>
);

function SongLine({ row, piece, now, onSong }: { row: SongRow; piece?: AnyPiece; now: number; onSong: (piece: AnyPiece) => void }) {
  const inside = (
    <>
      <b className="name">{row.title ?? 'A song you have deleted'}</b>
      {row.first && row.last && (row.first.at === row.last.at ? <span className="numbers">at <b>{row.last.n}</b></span> : <Numbers first={row.first} last={row.last} now={now} />)}
    </>
  );
  return <li>{piece ? <button type="button" data-song={row.id} onClick={() => onSong(piece)}>{inside}</button> : <p>{inside}</p>}</li>;
}

/** One dot for a session, and the line at the player's own number. */
function Weeks({ columns, goal }: { columns: WeeksOf['columns']; goal: number }) {
  const most = Math.max(goal, ...columns.map(({ sessions }) => sessions));
  return (
    <div className="weeks" role="img" aria-label={`Sessions a week, the oldest first: ${columns.map(({ sessions }) => sessions).join(', ')}`} style={{ '--most': most, '--goal': goal, '--weeks': columns.length } as CSSProperties}>
      <ol>{columns.map(({ at, sessions, month }, i) => <li key={at} className={i === columns.length - 1 ? 'now' : ''}><span>{Array.from({ length: sessions }, (_, k) => <i key={k} />)}</span>{month && <small data-short={month.slice(0, 3)}>{month}</small>}{i === columns.length - 1 && <small>this week</small>}</li>)}</ol>
      <em>{goal}</em>
    </div>
  );
}

function Block({ name, title, unit, all, count, children }: { name: string; title: string; unit?: string; all?: ReactNode; count?: number; children: ReactNode }) {
  return <section className={`sf-block ${name}`} aria-label={title} style={{ '--lines': count ?? 0 } as CSSProperties}><header><h2>{title}</h2>{unit && <small>{unit}</small>}{all}</header>{children}</section>;
}

/** How far down the list of all songs was when one of them was opened from it. */
let left = 0;

// ---------- the page ----------

export function SoFar({ top, lessons, progress: kept, now, part, onPart, onSong, onBack }: SoFarProps) {
  const { instrument, songs, steps } = lessons;
  const goal = goalFor(instrument);
  const { counts, played, weeks, firsts, words, road, pieces, sessions } = useMemo(() => {
    // A session that was left counts here as it does on Today.
    const progress = withKept(lessons, kept, now);
    return {
      counts: countsOf(lessons, progress), played: songsOf(lessons, progress), weeks: weeksOf(progress, goal, now), firsts: firstsOf(lessons, progress), words: headline(lessons, progress, now), road: roadWords(steps, progress, now),
      pieces: new Map(songs.map((song) => [song.id, song])), sessions: progress.sessions.length,
    };
  }, [lessons, kept, now, goal]);
  const pieceFor = (id: string) => { const song = pieces.get(id); return song && pieceOf(song); };
  const [countRoom, songRoom, firstRoom] = [useRoom(counts.length), useRoom(played.length), useRoom(firsts.length)];
  // Two dots are no picture of the weeks yet, and after a long break there may be none to show. The number of full weeks stays.
  const drawn = sessions >= FEW && weeks.columns.some((week) => week.sessions);
  const countTitle = instrument === 'piano' ? 'Exercises' : 'Changes in a minute';
  const songTitle = `${played.length} ${played.length === 1 ? 'song' : 'songs'} played to the end`;
  const countLine = (row: Row) => <Count key={row.key} row={row} now={now} />;
  const list = useRef<HTMLDivElement | null>(null);
  const songLine = (row: SongRow) => <SongLine key={row.id} row={row} piece={pieceFor(row.id)} now={now} onSong={(piece) => { left = list.current?.scrollTop ?? 0; onSong(piece); }} />;
  // Back from the stand, the list is where it was. Opened anew, it begins at its top.
  useLayoutEffect(() => { if (list.current && part === 'songs') list.current.scrollTop = left; left = 0; }, [part]);

  if (part !== 'page') {
    return (
      <main className="bp-place bp-sofar whole">
        <Top {...top} />
        <header className="sf-head">
          <h1>{part === 'counts' ? countTitle : songTitle}{part === 'songs' && <small>beats a minute</small>}</h1>
          <button type="button" className="bp-pill" data-do="back" onClick={() => onPart('page')}>Back</button>
        </header>
        <div className="sf-all" ref={list}><ul className={part === 'counts' && instrument === 'piano' ? 'two' : ''}>{part === 'counts' ? counts.map(countLine) : played.map(songLine)}</ul></div>
      </main>
    );
  }
  return (
    <main className={`bp-place bp-sofar${instrument === 'piano' ? ' two' : ''}`}>
      <Top {...top} />
      <header className="sf-head">
        <div>
          <h1>{named(words.large)}</h1>
          {words.small && <p className="bp-small">{words.small}</p>}
        </div>
        <button type="button" className="bp-pill" data-do="back" onClick={onBack}>{top.place === 'road' ? 'Back to the Road' : 'Back to Today'}</button>
      </header>
      <div className={`sf-body${drawn || firsts.length ? '' : ' bare'}`} style={{ '--counted': counts.length } as CSSProperties}>
        <div>
          <Block name="time" title="Weeks">
            {drawn && <Weeks columns={weeks.columns} goal={goal} />}
            <p className="tell">{drawn ? fullWords(weeks.full, goal) : sessions >= FEW ? awayWords(weeks.full, weeks.any, goal) : 'Here every session becomes a dot, week by week.'}</p>
          </Block>
          <Block name="way" title="The Road">
            <p className="tell">{road}</p>
            {firsts.length > 0 && (
              <ul ref={firstRoom.list} style={firstRoom.style}>
                {firsts.slice(0, Math.min(4, firstRoom.room)).map(({ what, which, at }) => <li key={what}><span className="name"><b>{what}</b><small>{which}</small></span><span className="numbers">{dayWords(at, now, true).split(/ (?=\d{4}$)/).map((part, i) => <span key={i}>{i > 0 && ' '}{part}</span>)}</span></li>)}
              </ul>
            )}
          </Block>
        </div>
        <div>
          <Block name="counts" title={countTitle} count={counts.length} all={countRoom.room < counts.length && <button type="button" className="bp-pill" data-do="counts" onClick={() => onPart('counts')}>All {counts.length}</button>}>
            {counts.length ? <ul ref={countRoom.list} style={countRoom.style} className={instrument === 'piano' ? 'two' : ''}>{counts.slice(0, countRoom.room).map(countLine)}</ul>
              : <p className="tell">{instrument === 'piano' ? 'What you count in an exercise stands here, the first number beside the newest.' : 'When you count the changes between two chords for a minute, your numbers stand here.'}</p>}
          </Block>
          <Block name="songs" title={played.length ? songTitle : 'Songs played to the end'} unit={played.some(({ last }) => last) ? 'beats a minute' : undefined} count={played.length} all={songRoom.room < played.length && <button type="button" className="bp-pill" data-do="played" onClick={() => onPart('songs')}>All {played.length}</button>}>
            {played.length ? <ul ref={songRoom.list} style={songRoom.style}>{played.slice(0, songRoom.room).map(songLine)}</ul> : <p className="tell">A song that you play from its start to its end stands here with its speed.</p>}
          </Block>
        </div>
      </div>
    </main>
  );
}
