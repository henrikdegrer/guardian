// The pages of a sheet as small pictures in reading order. A tap shows one large, to check that the print is sharp.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { SheetPage } from '../lib/files';

interface Props {
  pages: SheetPage[];
  /** What the player can do with a page. Leave it out to only show the pages. */
  edit?: {
    turn: (id: number) => void;
    moveUp: (id: number) => void;
    remove: (id: number) => void;
    disabled: boolean;
  };
}

const Icon = ({ children }: { children: ReactNode }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);
const TurnIcon = () => <Icon><path d="M20 12A8 8 0 1 1 17.6 6.3L20 8.6" /><path d="M20 3.6V8.6H15" /></Icon>;

export function PageStrip({ pages, edit }: Props) {
  const [large, setLarge] = useState<number | null>(null);
  const shown = pages.findIndex((page) => page.id === large);
  const label = (i: number) => (pages[i].kind === 'pdf' ? 'PDF' : `Page ${i + 1}`);
  // For a button's spoken name: "page 2", or "the PDF".
  const spoken = (i: number) => (pages[i].kind === 'pdf' ? 'the PDF' : `page ${i + 1}`);

  return (
    <>
      <ol className={`page-strip${edit ? '' : ' compact'}`}>
        {pages.map((page, i) => (
          <li key={page.id}>
            {page.kind === 'pdf' ? (
              <div className="page-picture pdf">
                <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M14 3H7A2 2 0 0 0 5 5V19A2 2 0 0 0 7 21H17A2 2 0 0 0 19 19V8Z" /><path d="M14 3V8H19" />
                </svg>
                <span className="small">{page.name}</span>
              </div>
            ) : (
              <button type="button" className="page-picture" aria-label={`Show ${spoken(i)} large`} onClick={() => setLarge(page.id)}>
                <img src={page.picture} alt="" />
              </button>
            )}
            <div className="page-tools">
              <span className="small">{label(i)}</span>
              {edit && (
                <>
                  {i > 0 && (
                    <button type="button" className="icon" aria-label={`Move ${spoken(i)} forward`} title="Move forward" disabled={edit.disabled} onClick={() => edit.moveUp(page.id)}>
                      <Icon><path d="M19 12H5" /><path d="M11 6L5 12L11 18" /></Icon>
                    </button>
                  )}
                  {page.kind === 'image' && (
                    <button type="button" className="icon" aria-label={`Turn ${spoken(i)}`} title="Turn" disabled={edit.disabled} onClick={() => edit.turn(page.id)}>
                      <TurnIcon />
                    </button>
                  )}
                  <button type="button" className="icon" aria-label={`Remove ${spoken(i)}`} title="Remove" disabled={edit.disabled} onClick={() => edit.remove(page.id)}>
                    <Icon><path d="M6 6L18 18" /><path d="M18 6L6 18" /></Icon>
                  </button>
                </>
              )}
            </div>
          </li>
        ))}
      </ol>
      {shown >= 0 && (
        <PageViewer
          page={pages[shown]}
          label={pages.length > 1 ? `${label(shown)} of ${pages.length}` : label(shown)}
          onTurn={edit && !edit.disabled ? () => edit.turn(pages[shown].id) : undefined}
          onClose={() => setLarge(null)}
        />
      )}
    </>
  );
}

function PageViewer({ page, label, onTurn, onClose }: { page: SheetPage; label: string; onTurn?: () => void; onClose: () => void }) {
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
        <span className="grow soft">{label}</span>
        {onTurn && <button type="button" className="button" onClick={onTurn}><TurnIcon />Turn</button>}
        <button type="button" className="button primary" onClick={() => dialog.current?.close()}>Close</button>
      </div>
    </dialog>
  );
}
