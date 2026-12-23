// The songs as lines: the name of the line stands at the left, the songs run off the right edge and are pushed sideways.
import { useLayoutEffect, useState, type CSSProperties } from 'react';
import { CloseIcon } from '../kit/icons';
import type { AnyPiece, Instrument, PianoPiece } from '../kit/piece';
import { useSize } from '../kit/Sheet';
import { chordsOf, groupsOf, newChords, search, type Group } from '../kit/songs';
import { SearchSign, PlusSign } from './signs';
import { InstrumentSign } from './shared';

export function Songs({ instrument, hidden, onSong, onAdd }: { instrument: Instrument; hidden: boolean; onSong: (piece: AnyPiece) => void; onAdd: () => void }) {
  const [text, setText] = useState('');
  const found = text.trim() ? search(instrument, text) : null;
  const groups = groupsOf(instrument);
  const [shelves, { height }] = useSize<HTMLDivElement>();
  const [lines, setLines] = useState<Lines | null>(null);
  useLayoutEffect(() => {
    if (!height || found) return;
    const names = [...shelves.current!.querySelectorAll<HTMLElement>('.shelf-name')].map((n) => n.offsetHeight);
    setLines(share(groups, names, height));
  }, [groups, height, !found]);
  return (
    <section className="screen songs" hidden={hidden}>
      <header className="lane-head">
        <span className="who"><InstrumentSign instrument={instrument} />Songs</span>
        <label className="search"><SearchSign size={28} /><input type="search" value={text} placeholder="Search" aria-label="Search songs" onChange={(e) => setText(e.target.value)} />{text && <button type="button" aria-label="Empty the search" onClick={() => setText('')}><CloseIcon size={24} /></button>}</label>
        <button type="button" className="add" onClick={onAdd}><PlusSign size={26} />Add a song</button>
      </header>
      <div className="shelves" ref={shelves} style={lines && !found ? { '--each': `${lines.each}px` } as CSSProperties : undefined}>
        {found ? (
          <div className="shelf">
            <div className="shelf-name"><h2>{found.length === 0 ? 'Nothing found' : found.length === 1 ? 'One song' : `${found.length} songs`}</h2>{found.length === 0 && <p>You can add it at the top.</p>}</div>
            <div className="shelf-line found">{found.map((p) => <Song key={p.id} piece={p} onSong={onSong} />)}</div>
          </div>
        ) : groups.map((g, i) => (
          <div className="shelf" key={g.id}>
            <div className="shelf-name"><h2>{g.name}</h2><p>{g.why}</p></div>
            <div className="shelf-line" style={{ gridTemplateRows: `repeat(${lines?.rows[i] ?? 1}, auto)` }}>{g.songs.map((p) => <Song key={p.id} piece={p} onSong={onSong} />)}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

interface Lines { rows: number[]; each: number }
/** Space below a shelf, as in the style file. */
const BELOW = 24;
/** Gives the shelves as many lines as fit on the screen together. The shelf with the fewest gets the next one, and of
    these the one that stands higher, because its songs are easier. */
function share(groups: Group[], names: number[], height: number): Lines {
  const rows = groups.map(() => 1);
  const total = (each: number) => rows.reduce((sum, n, i) => sum + Math.max(names[i] ?? 0, n * each) + BELOW, 0);
  const fits = (i: number) => {
    // At least four songs stay side by side, so that every shelf runs off the right edge.
    if (groups[i].songs.length / (rows[i] + 1) < 4) return false;
    rows[i] += 1;
    const ok = total(LEAST) <= height;
    rows[i] -= 1;
    return ok;
  };
  for (;;) {
    const next = groups.map((_, i) => i).filter(fits).sort((a, b) => rows[a] - rows[b] || a - b)[0];
    if (next === undefined) break;
    rows[next] += 1;
  }
  let each = LEAST;
  while (each < 104 && total(each + 1) <= height) each += 1;
  return { rows, each };
}
/** The least height of a song in which its two lines of text have room. */
const LEAST = 80;

const NUMBERS: Record<string, string> = { Five: '5', Six: '6', Seven: '7', Eight: '8', Nine: '9', Ten: '10' };
/** How far the hands reach, always written in the same way: "5 keys". */
const reach = (piece: PianoPiece) => piece.song.reach.split(/[:,]/)[0].replace(/^\w+/, (word) => NUMBERS[word] ?? word);

function Song({ piece, onSong }: { piece: AnyPiece; onSong: (piece: AnyPiece) => void }) {
  const fresh = piece.instrument === 'guitar' ? newChords(piece) : [];
  const chords = piece.instrument === 'guitar' || piece.views[0] === 'chords' ? chordsOf(piece).slice(0, 6) : null;
  return (
    <button type="button" className="song" data-song={piece.id} onClick={() => onSong(piece)}>
      <b>{piece.title}</b>
      <span>{chords ? chords.map((c) => <i key={c} className={fresh.includes(c) ? 'fresh' : ''}>{c}</i>) : <i>{reach(piece as PianoPiece)}</i>}</span>
    </button>
  );
}
