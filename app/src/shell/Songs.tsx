// All songs, like the index of a songbook: three columns of names, first the ones that can be played now.
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Step } from '../lessons/types';
import type { Progress } from '../lib/progress';
import type { AnyPiece } from '../music/piece';
import type { Song } from '../types';
import { Top, type TopProps } from './Top';
import { groupsOf, knownChords, newChords, pieceOf, search, type Group } from './songs';

const SHELVES: Record<AnyPiece['shelf'], string> = { christmas: 'Christmas', famous: 'Famous', folk: 'Folk', mine: 'My songs' };
/** Where the list was left, so that one comes back to the same place after a song. */
let left = { top: 0, shelf: '', text: '' };

export interface SongsProps {
  top: TopProps;
  steps: Step[];
  songs: Song[];
  progress: Progress;
  onOpen: (piece: AnyPiece) => void;
  onAdd: () => void;
}

export function Songs({ top, steps, songs, progress, onOpen, onAdd }: SongsProps) {
  const [text, setText] = useState(left.text);
  const [shelf, setShelf] = useState(left.shelf);
  const list = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => { if (list.current) list.current.scrollTop = left.top; }, []);
  const keep = () => { left = { top: list.current?.scrollTop ?? 0, shelf, text }; };

  const pieces = useMemo(() => songs.map(pieceOf), [songs]);
  const known = useMemo(() => knownChords(steps, progress), [steps, progress]);
  const shelves = (Object.keys(SHELVES) as AnyPiece['shelf'][]).filter((s) => pieces.some((p) => p.shelf === s));
  const inShelf = (some: AnyPiece[]) => some.filter((p) => !shelf || p.shelf === shelf);
  const found: Group[] = text.trim() ? [{ id: 'now', name: 'Found', why: '', songs: search(pieces, text) }] : groupsOf(inShelf(pieces), known);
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
        <button type="button" className="bp-add" data-do="add" onClick={onAdd}>Add a song</button>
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
                    {g.id === 'near' && <span>{newChords(p, known)[0]}</span>}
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
