// All songs, like the index of a songbook: three columns of names, first the ones that can be played now.
import { useLayoutEffect, useRef, useState } from 'react';
import type { AnyPiece } from '../kit/piece';
import { piecesOf } from '../kit/piece';
import { groupsOf, newChords, search, type Group } from '../kit/songs';
import { Top, type TopProps } from './Top';

const SHELVES: Record<AnyPiece['shelf'], string> = { christmas: 'Christmas', famous: 'Famous', folk: 'Folk', mine: 'My songs' };
/** Where each list was left, so that one comes back to the same place after a song. */
const left = new Map<string, { top: number; shelf: string; text: string }>();

export function Songs({ top, onOpen, onAdd }: { top: TopProps; onOpen: (piece: AnyPiece) => void; onAdd: () => void }) {
  const { instrument } = top;
  const before = left.get(instrument);
  const [text, setText] = useState(before?.text ?? '');
  const [shelf, setShelf] = useState(before?.shelf ?? '');
  const list = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => { if (list.current && before) list.current.scrollTop = before.top; }, []);
  const keep = () => left.set(instrument, { top: list.current?.scrollTop ?? 0, shelf, text });

  const shelves = (Object.keys(SHELVES) as AnyPiece['shelf'][]).filter((s) => piecesOf(instrument).some((p) => p.shelf === s));
  const inShelf = (songs: AnyPiece[]) => songs.filter((p) => !shelf || p.shelf === shelf);
  const found: Group[] = text.trim()
    ? [{ id: 'now', name: 'Found', why: '', songs: inShelf(search(instrument, text)) }]
    : groupsOf(instrument).map((g) => ({ ...g, songs: inShelf(g.songs) }));
  const groups = found.filter((g) => g.songs.length);

  return (
    <main className="bp-place bp-songs">
      <Top {...top} />
      <div className="bp-find">
        <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search" aria-label="Search the songs" />
        <div className="bp-shelves" role="group" aria-label="Show">
          <button type="button" aria-pressed={!shelf} onClick={() => setShelf('')}>All</button>
          {shelves.map((s) => <button type="button" key={s} aria-pressed={shelf === s} onClick={() => setShelf(s)}>{SHELVES[s]}</button>)}
        </div>
        <button type="button" className="bp-add" onClick={onAdd}>Add a song</button>
      </div>
      <div className="bp-list" ref={list} onScroll={keep}>
        {groups.map((g) => (
          <section key={g.id} className={g.id}>
            <header><h2>{g.name}</h2><p>{g.why}</p></header>
            <ul>
              {g.songs.map((p) => (
                <li key={p.id}>
                  <button type="button" data-song={p.id} onClick={() => { keep(); onOpen(p); }}>
                    <b>{p.title}</b>
                    {g.id === 'near' && instrument === 'guitar' && <span>{newChords(p)[0]}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {!groups.length && <div className="bp-none"><p>No song with this name.</p><button type="button" className="bp-quiet outline" onClick={onAdd}>Add a song</button></div>}
      </div>
    </main>
  );
}
