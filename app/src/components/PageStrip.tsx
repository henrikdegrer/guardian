// The pages of a sheet in reading order. A tap shows one large, to check that the print is sharp.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { SheetPage } from '../lib/files';
import { BackIcon, CloseIcon } from '../music/icons';

interface Props {
  pages: SheetPage[];
  /** What the player can do with a page. Leave it out to only show the pages. */
  edit?: {
    turn: (id: number) => void;
    moveUp: (id: number) => void;
    remove: (id: number) => void;
  };
  /** The place for the next page, after the last one. */
  children?: ReactNode;
}

const TurnIcon = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 12A8 8 0 1 1 17.6 6.3L20 8.6M20 3.6V8.6H15" /></svg>
);

export function PageStrip({ pages, edit, children }: Props) {
  const [large, setLarge] = useState<number | null>(null);
  const shown = pages.findIndex((page) => page.id === large);
  // For a button's spoken name: "page 2", or "the PDF".
  const spoken = (i: number) => (pages[i].kind === 'pdf' ? 'the PDF' : `page ${i + 1}`);

  return (
    <>
      <ol className={`page-strip${pages.length + (children ? 1 : 0) > 3 ? ' many' : ''}${edit ? '' : ' still'}`}>
        {pages.map((page, i) => (
          <li key={page.id}>
            {page.kind === 'pdf'
              ? <p className="page-picture pdf"><b>PDF</b>{page.name}</p>
              : <button type="button" className="page-picture" aria-label={`Show ${spoken(i)} large`} onClick={() => setLarge(page.id)}><img src={page.picture} alt="" /></button>}
            {edit && (
              <div className="page-tools">
                <button type="button" aria-label={`Remove ${spoken(i)}`} onClick={() => edit.remove(page.id)}><CloseIcon size={26} /></button>
                {page.kind === 'image' && <button type="button" aria-label={`Turn ${spoken(i)}`} onClick={() => edit.turn(page.id)}><TurnIcon /></button>}
                {i > 0 && <button type="button" aria-label={`Move ${spoken(i)} one place forward`} onClick={() => edit.moveUp(page.id)}><BackIcon size={26} /></button>}
              </div>
            )}
          </li>
        ))}
        {children && <li className="next">{children}</li>}
      </ol>
      {shown >= 0 && (
        <PageViewer page={pages[shown]} label={`Page ${shown + 1} of ${pages.length}`} onTurn={edit ? () => edit.turn(pages[shown].id) : undefined} onClose={() => setLarge(null)} />
      )}
    </>
  );
}

export function PageViewer({ page, label, onTurn, onClose }: { page: SheetPage; label: string; onTurn?: () => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement | null>(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element || element.open) return;
    element.autofocus = true; // otherwise Safari draws the focus ring around the first button
    element.showModal();
  }, []);
  return (
    <dialog className="page-viewer" ref={dialog} aria-label={label} onClose={onClose}>
      <img src={page.picture} alt={label} />
      <div className="row">
        <span className="grow">{label}</span>
        {onTurn && <button type="button" className="button" onClick={onTurn}><TurnIcon />Turn</button>}
        <button type="button" className="button" onClick={() => dialog.current?.close()}>Close</button>
      </div>
    </dialog>
  );
}
