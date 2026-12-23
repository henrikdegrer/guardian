// The start screen: one card that says what today is about, one amber button, and below it three songs that start at once.
import { PlayIcon } from '../kit/icons';
import { pieceById, type AnyPiece } from '../kit/piece';
import { stepCount, type Plan } from '../kit/plan';
import { newChords } from '../kit/songs';
import { Top, type TopProps } from './Top';
import { Week, word } from './Week';

export interface TodayProps {
  top: TopProps;
  plan: Plan;
  done: number;
  /** The part at which today's practice was left, 0 when it was not. */
  stopped: number;
  last: AnyPiece;
  onStart: (from: number, short: boolean) => void;
  onSong: (piece: AnyPiece) => void;
}

/** Two more songs besides the last one: a favourite, and one that is a small thing away. */
const MORE = { guitar: ['sb', 'rt', 'ag'], piano: ['al', 'am', 'twinkle'] };

export function Today({ top, plan, done, stopped, last, onStart, onSong }: TodayProps) {
  const { instrument, parts, week } = plan;
  const song = parts.findIndex((p) => p.kind === 'song');
  const [favourite, near] = MORE[instrument].filter((id) => id !== last.id).map((id) => pieceById(instrument, id));
  const fresh = newChords(near)[0];
  const songs = [
    { label: 'Last played', piece: last },
    { label: 'A favourite', piece: favourite },
    { label: instrument === 'guitar' && fresh ? `One new chord, ${fresh}` : 'A little further', piece: near },
  ];
  const first = `${word(done)} of ${word(week.goal)} sessions this week`;
  return (
    <main className="bp-place bp-today">
      <Top {...top} />
      <section className="bp-card" aria-label="Today">
        <p className="bp-small"><span>Step {plan.step} of {stepCount(plan)}</span><span className="week">{first[0].toUpperCase() + first.slice(1)}<Week done={done} goal={week.goal} /></span></p>
        <h1>{plan.title}</h1>
        <p className="bp-say">{plan.goal}</p>
        <ol className="bp-plan" aria-label="The parts of today">
          {parts.map((p, i) => <li key={p.kind} style={{ flexGrow: p.minutes }} className={i < stopped ? 'past' : ''}><i />{p.name}</li>)}
        </ol>
        <div className="bp-begin">
          {stopped > 0
            ? <button type="button" className="bp-quiet outline" onClick={() => onStart(0, false)}>From the beginning</button>
            : <button type="button" className="bp-quiet outline two" onClick={() => onStart(song, true)}>Only 5 minutes<small>just the song</small></button>}
          <button type="button" className="bp-main" data-do="start" onClick={() => onStart(stopped, false)}>
            <PlayIcon size={42} />{stopped > 0 ? `Go on: ${parts[stopped].name}` : 'Start'}<small>{parts.slice(stopped).reduce((sum, p) => sum + p.minutes, 0)} minutes</small>
          </button>
        </div>
      </section>
      <ul className="bp-three" aria-label="Songs that start at once">
        {songs.map(({ label, piece }) => (
          <li key={label}>
            <button type="button" onClick={() => onSong(piece)}><PlayIcon size={30} /><small>{label}</small><b>{piece.title}</b></button>
          </li>
        ))}
      </ul>
    </main>
  );
}
