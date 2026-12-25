// The picture of a card or of a mistake: a drawing of the hands, a right and a wrong one side by side, or something the app
// draws itself. It is as large as its place allows.
import { useState } from 'react';
import { chooseFingering, chordOf, fingering } from '../../lib/fingers';
import { library } from '../../lib/library';
import { CheckIcon, CloseIcon } from '../../music/icons';
import { Figure } from '../../music/Figures';
import { ChordBox } from '../../music/Pictures';
import { useSize } from '../../music/Sheet';
import { PianoPicture, isPianoShow } from '../piano/Pictures';
import type { Point, Show } from '../types';
import { Moving, movesIn, useCalm, useMove } from './Moving';
import { useStage } from './stage';
import { Strings } from './Strings';

const DRAWINGS = import.meta.glob<string>('../../art/*.svg', { eager: true, query: '?raw', import: 'default' });
const drawing = (name: string): string | undefined => DRAWINGS[`../../art/${name}.svg`];

/** What a drawing shows, in its own words. */
const labelOf = (svg: string) => /aria-label="([^"]*)"/.exec(svg)?.[1] ?? '';

interface Panel { svg: string; good?: boolean }

/** The drawings behind a name: a pair of right and wrong, or one alone. */
const panelsOf = (name: string): Panel[] => {
  const [good, bad] = [drawing(`${name}-good`), drawing(`${name}-bad`)];
  if (good && bad) return [{ svg: good, good: true }, { svg: bad, good: false }];
  const one = drawing(name);
  return one ? [{ svg: one }] : [];
};

/** Is this picture one drawing: one that stands alone, or a pair that moves? */
export function isOneDrawing(show: Show | undefined, calm: boolean): boolean {
  if (!show || !('art' in show)) return false;
  const names = [show.art].flat();
  return names.length === 1 && (panelsOf(names[0]).length === 1 || (!calm && movesIn(show).length > 0));
}

/** These hands at the piano are drawn as the music stand sees them, because only from there every fingertip shows. */
const FACING = /^piano-(chord|ghost|thumb|walk)/;

/** Drawings side by side, all of the same height. A pair that stands alone is one drawing that moves, once its movement has come. */
function Drawings({ names, width, height }: { names: string[]; width: number; height: number }) {
  const panels = names.flatMap(panelsOf);
  const alone = names.length === 1 && panels.length === 2;
  // With "Reduce Motion" on the device the two drawings stay as they are.
  const move = useMove(useCalm() || !alone ? undefined : names[0]);
  const gap = 24;
  const label = panels.some((p) => p.good !== undefined) ? 48 : 0;
  const facing = names.some((name) => FACING.test(name));
  // Every drawing is made in a field of 400 × 300. A pair that moves is one drawing and has the whole room.
  const count = move ? 1 : panels.length;
  const each = Math.min((width - gap * (count - 1)) / count, ((height - label - (facing ? 40 : 0)) * 4) / 3);
  const drawings = (
    <div className="ls-drawings" style={{ gap }}>
      {move ? <Moving key={move.name} move={move} width={each} /> : panels.map(({ svg, good }, i) => (
        <figure key={i} className={good === undefined ? '' : good ? 'good' : 'bad'} style={{ width: each }}>
          <div className="art guitar-art" role="img" aria-label={labelOf(svg)} dangerouslySetInnerHTML={{ __html: svg }} />
          {good !== undefined && <figcaption>{good ? <><CheckIcon size={26} strokeWidth={2.8} />Like this</> : <><CloseIcon size={26} strokeWidth={2.8} />Not like this</>}</figcaption>}
        </figure>
      ))}
    </div>
  );
  return facing ? <div className="ls-facing">{drawings}<p>Seen from the music stand, so left and right are swapped</p></div> : drawings;
}

/** Two or more ways to finger a chord. The one the player taps is used everywhere from then on. */
function Either({ shapes, width, height, onChoose }: { shapes: string[]; width: number; height: number; onChoose?: () => void }) {
  const [, again] = useState(0);
  const mine = fingering(chordOf(shapes[0]));
  // A box is a quarter higher than wide, and its button adds 80 around it. On a low page the whole button has to fit.
  const size = Math.min(230, (width - 40 * shapes.length) / shapes.length, (height - 82) * 0.8);
  return (
    <div className="ls-either" role="group" aria-label="Tap the one you use">
      {shapes.map((shape) => (
        <button type="button" key={shape} aria-pressed={mine === shape} aria-label={`Fingers ${shape}`} onClick={() => { chooseFingering(shape); again((n) => n + 1); onChoose?.(); }}>
          <ChordBox name={chordOf(shape)} shape={library.shapes[shape]} size={size} />
          <span>{mine === shape ? <><CheckIcon size={22} />Mine</> : 'Use this one'}</span>
        </button>
      ))}
    </div>
  );
}

/** One note in tab, large enough to read at a glance. */
function OneNote({ note: [string, fret], width, height }: { note: [string: number, fret: number]; width: number; height: number }) {
  const w = Math.min(1000, width, height * 2.4);
  const y = (s: number) => 24 + (s - 1) * 32;
  return (
    <svg className="sketch" width={w} height={w / 2.6} viewBox="0 0 520 200" role="img" aria-label="A note in tab">
      {[1, 2, 3, 4, 5, 6].map((s) => <path key={s} className="tabline" d={s === string ? `M20 ${y(s)}H236M284 ${y(s)}H500` : `M20 ${y(s)}H500`} />)}
      <path className="tabline strong" d={`M20 ${y(1)}V${y(6)}M500 ${y(1)}V${y(6)}`} />
      <text className="fretbig" x="260" y={y(string) + 11}>{fret}</text>
    </svg>
  );
}

export function Picture({ show, onChoose }: { show: Show; onChoose?: () => void }) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  return (
    <div className={`ls-picture ${useStage().instrument}`} ref={ref}>
      {width > 0 && height > 0 && (
        'art' in show ? <Drawings names={[show.art].flat()} width={width} height={height} />
          : 'either' in show ? <Either shapes={show.either} width={width} height={height} onChoose={onChoose} />
            : 'note' in show ? <OneNote note={show.note} width={width} height={height} />
              : 'tune' in show ? <Strings />
                : isPianoShow(show) ? <PianoPicture show={show} width={width} height={height} />
                  : <Figure show={show} width={Math.min(width, height * 2.6, 'sketch' in show ? 900 : 1200)} height={height} />
      )}
    </div>
  );
}

/** The words of a card, for the way the player fingers the chord. */
export const wordsOf = ({ text, other }: Pick<Point, 'text' | 'other'>): string =>
  Object.entries(other ?? {}).find(([shape]) => fingering(chordOf(shape)) === shape)?.[1] ?? text;
