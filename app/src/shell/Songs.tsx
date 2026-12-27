// All songs, like the index of a songbook: three columns of names, first the ones that can be played now.
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CloseIcon, MelodyIcon } from '../music/icons';
import type { AnyPiece } from '../music/piece';
import type { Song } from '../types';
import { Top, type TopProps } from './Top';
import { beside, groupsOf, hasMelody, isOwn, pieceOf, search, type Group, type Skill } from './songs';

export type Shelf = 'mine' | 'christmas' | 'famous' | 'folk' | 'melody';
const SHELVES: Record<Shelf, string> = { mine: 'My songs', christmas: 'Christmas', famous: 'Famous', folk: 'Traditional', melody: 'With melody' };
/** Only the player's own songs are "mine". What came with the app under that name is older music. */
const shelfOf = (piece: AnyPiece): Shelf => (isOwn(piece) ? 'mine' : piece.shelf === 'mine' ? 'folk' : piece.shelf);
/** The last shelf goes across the others. Its sign stands in front of every song with a melody, in all lists. */
export const inShelf = (pieces: AnyPiece[], shelf: Shelf | ''): AnyPiece[] => (shelf ? pieces.filter((p) => (shelf === 'melody' ? hasMelody(p) : shelfOf(p) === shelf)) : pieces);

/** How the list was left, so that one comes back to the same place after a song. */
export interface ListLeft { top: number; shelf: Shelf | ''; text: string }

export interface SongsProps {
  top: TopProps;
  songs: Song[];
  skill: Skill;
  left: ListLeft;
  onLeft: (left: ListLeft) => void;
  onOpen: (piece: AnyPiece) => void;
  onAdd: () => void;
}

/** On the guitar the names of the chords that are new, at the piano how to begin. And the step that brings what is missing. */
function Beside({ piece, skill, group }: { piece: AnyPiece; skill: Skill; group: Group['id'] }) {
  const { text, step } = beside(piece, skill, group);
  if (!text && !step) return null;
  return <span>{text && (skill.instrument === 'piano' ? <small>{text}</small> : <b>{text}</b>)}{step > 0 && <small>step {step}</small>}</span>;
}

export function Songs({ top, songs, skill, left, onLeft, onOpen, onAdd }: SongsProps) {
  const [text, setText] = useState(left.text);
  const [shelf, setShelf] = useState(left.shelf);
  const list = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => { if (list.current) list.current.scrollTop = left.top; }, []);
  /** Shows other songs, from the top. */
  const show = (next: { text: string; shelf: Shelf | '' }) => { setText(next.text); setShelf(next.shelf); if (list.current) list.current.scrollTop = 0; };

  const pieces = useMemo(() => songs.map(pieceOf), [songs]);
  const shelves = (Object.keys(SHELVES) as Shelf[]).filter((s) => inShelf(pieces, s).length);
  const searching = text.trim() !== '';
  const groups = useMemo((): Group[] => {
    if (!searching) return groupsOf(inShelf(pieces, shelf), skill);
    const found = search(pieces, text);
    return found.length ? [{ id: 'now', name: 'Found', why: found.length === 1 ? 'One song' : `${found.length} songs`, songs: found }] : [];
  }, [pieces, skill, shelf, text]);

  return (
    <main className="bp-place bp-songs">
      <Top {...top} />
      <div className="bp-find">
        <div className="bp-search">
          <input type="search" value={text} onChange={(e) => show({ text: e.target.value, shelf: '' })} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} placeholder="Search all songs" aria-label="Search all songs" autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="search" />
          {text && <button type="button" aria-label="Clear the search" onClick={() => show({ text: '', shelf: '' })}><CloseIcon size={26} /></button>}
        </div>
        <div className="bp-shelves" role="group" aria-label="Show">
          {(['', ...shelves] as const).map((s) => <button type="button" key={s} aria-pressed={!searching && shelf === s} onClick={() => show({ text: '', shelf: s })}>{s === 'melody' && <MelodyIcon size={25} />}{s ? SHELVES[s] : 'All'}</button>)}
        </div>
        <button type="button" className="bp-add" data-do="add" onClick={onAdd}>{top.mark && <i className="bp-mark" />}{top.mark ?? 'Add a song'}</button>
      </div>
      <div className="bp-list" ref={list}>
        {groups.map((g) => (
          <section key={g.id} className={g.id}>
            <header><h2>{g.name}</h2><p>{g.why}</p></header>
            <ul>
              {g.songs.map((p) => (
                <li key={p.id}>
                  <button type="button" data-song={p.id} onClick={() => { onLeft({ top: list.current?.scrollTop ?? 0, shelf, text }); onOpen(p); }}>
                    <b>{p.title}{isOwn(p) && shelf !== 'mine' && g.id !== 'own' && <em>yours</em>}</b>
                    {hasMelody(p) && <MelodyIcon size={25} role="img" aria-hidden={undefined} aria-label="with melody" />}
                    <Beside piece={p} skill={skill} group={g.id} />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {!groups.length && (
          <div className="bp-none">
            <p>There is no song with this name. You can add it from a photo or a PDF.</p>
            <button type="button" className="bp-quiet outline" onClick={onAdd}>Add a song</button>
          </div>
        )}
      </div>
    </main>
  );
}
