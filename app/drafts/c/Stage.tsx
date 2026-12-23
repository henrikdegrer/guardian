// The stage beside the column: a large line that says what to do, and below it what one plays or looks at. When music
// starts, the line goes and the music takes its place. From then on nothing on the stage moves, also not on pause.
import { useMemo, type ReactNode } from 'react';
import { Art, BarLine } from '../kit/Bits';
import { Strings } from '../kit/Extras';
import { CheckIcon, CloseIcon } from '../kit/icons';
import * as Draw from '../kit/piano/draw.js';
import type { Plan } from '../kit/plan';
import type { Music } from '../kit/useMusic';
import { LINE, type Geometry, type Stand } from './geometry';
import { Rows } from './Rows';
import { capital, inWords, type Words } from './texts';
import type { Practice } from './useDay';

interface StageProps {
  geo: Geometry;
  stand: Stand;
  words: Words;
  music: Music | null;
  /** What stands on the stage when there is no music. */
  children?: ReactNode;
  /** The part of the practice that is on, for whoever looks from outside. */
  now?: string;
  /** Tells one screen from the next, so that what is new comes in softly. */
  id: string;
}

export function Stage({ geo, stand, words, music, children, now, id }: StageProps) {
  const at = geo.music(stand);
  const head = geo.title(stand);
  const board = geo.board(stand);
  return (
    <main className="stage" data-now={now} data-playing={music ? String(music.playing) : undefined}
      onClickCapture={(e) => { if (music?.playing) { e.stopPropagation(); music.stop(); } }}>
      {stand !== 'full' && (
        <header className="title" key={`${id}-${stand}`} style={{ left: head.x, top: head.y, width: head.width }}>
          <h2 style={{ fontSize: Math.min(head.largest, head.width / (words.title.length * 0.525)) }}>{words.title}</h2>
          <p>{words.line}</p>
        </header>
      )}
      {music ? (
        <div className="music" key={`${id}-${stand === 'waiting'}`} style={{ width: at.width, height: at.height, transform: `translate(${at.x}px, ${at.y}px) scale(${at.scale})` }}>
          <BarLine music={music} onBar={music.tapBar} />
          <Rows music={music} width={at.width} height={at.height - LINE} />
        </div>
      ) : (
        <div className="board" key={id} style={{ left: board.x, top: board.y, width: board.width, height: board.height }}>{children}</div>
      )}
    </main>
  );
}

/** Shows only a part of a drawing, so that what matters in it is large. */
const crop = (svg: string, frame: string) => svg.replace(/viewBox="[^"]*"/, `viewBox="${frame}"`);

/** Get ready: the six strings to tune by, or how to sit at the piano. */
export function Ready({ plan, height }: { plan: Plan; height: number }) {
  const player = useMemo(() => crop(Draw.player({ label: 'The player sits upright. The upper arms hang, the forearms are level with the keys.', notes: true }), '0 62 640 518'), []);
  if (plan.instrument === 'guitar') return <Strings height={height} />;
  return <div className="sit" role="img" aria-label="How to sit at the piano" dangerouslySetInnerHTML={{ __html: player }} />;
}

/** New today: the right way as large as it fits, the wrong way beside it, small. Words stand in the picture or below it, not in both. */
export function NewToday({ plan, width, height }: { plan: Plan; width: number; height: number }) {
  const guitar = plan.instrument === 'guitar';
  const shape = guitar ? 4 / 3 : 3 / 2;
  const upright = height > width;
  const large = upright ? width : Math.min(width - 32 - Math.max(236, width * 0.26), (height - 104) * shape);
  const small = upright ? width * 0.5 : Math.min(320, width - 32 - large);
  return (
    <div className="pair" style={{ gridTemplateColumns: upright ? `${width}px` : `${large}px ${small}px` }}>
      {plan.pictures.map((p) => {
        const svg = guitar ? (p.good ? p.svg : p.svg.replace(/<text.*?<\/text>/g, '')) : crop(p.svg, '120 76 360 240');
        return (
          <figure key={p.label} className={p.good ? 'good' : 'bad'} style={{ width: p.good ? large : small }}>
            <Art svg={svg} label={p.label} guitar={guitar} />
            <figcaption>{p.good ? <CheckIcon size={30} /> : <CloseIcon size={26} />}<span><b>{p.good ? 'Like this' : 'Not like this'}</b>{guitar && p.good ? null : p.label}</span></figcaption>
          </figure>
        );
      })}
    </div>
  );
}

/** The end of a session: what was played, and the week. */
export function Closing({ day }: { day: Practice }) {
  const { plan, played, week } = day;
  const goal = plan.week.goal;
  return (
    <div className="closing">
      <ul>
        {Object.entries(played).map(([i, p]) => <li key={i}><small>{p.part}</small><b>{p.what}</b><span>{p.tempo} beats a minute</span></li>)}
      </ul>
      <p className="week"><span aria-hidden="true">{Array.from({ length: Math.max(goal, week) }, (_, i) => <i key={i} className={i < week ? 'on' : ''} />)}</span>{capital(inWords(week))} of {inWords(goal)} this week</p>
    </div>
  );
}
