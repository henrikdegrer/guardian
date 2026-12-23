// The menu down the left side: the logo and one button per screen.
import type { ReactNode } from 'react';
import type { ImportStatus } from './ImportPage';

export type Page = 'songs' | 'import' | 'settings';

interface Props {
  page: Page;
  onPage: (page: Page) => void;
  importStatus: ImportStatus;
}

const ITEMS: { id: Page; label: string; icon: ReactNode }[] = [
  { id: 'songs', label: 'Songs', icon: <><path d="M9 18V5L20 3V16" /><circle cx="6" cy="18" r="3" /><circle cx="17" cy="16" r="3" /></> },
  { id: 'import', label: 'Add a song', icon: <><path d="M14 3H7A2 2 0 0 0 5 5V19A2 2 0 0 0 7 21H17A2 2 0 0 0 19 19V8Z" /><path d="M14 3V8H19" /><path d="M12 11.5V17.5M9 14.5H15" /></> },
  {
    id: 'settings',
    label: 'Settings',
    icon: <><circle cx="12" cy="12" r="3" /><path d="M12 3V5.5M12 18.5V21M3 12H5.5M18.5 12H21M5.6 5.6L7.4 7.4M16.6 16.6L18.4 18.4M5.6 18.4L7.4 16.6M16.6 7.4L18.4 5.6" /></>,
  },
];

const IMPORT_NOTE: Record<ImportStatus, string> = { idle: '', reading: 'Claude is reading a sheet', ready: 'A song is ready to check', failed: 'Claude could not read the sheet' };

/** Logo C: an amber pick with a spark on a dark tile with six tab lines. */
export function Logo({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 1024 1024" aria-hidden="true">
      <rect width="1024" height="1024" rx="228" fill="#262B34" />
      <g stroke="#636B78">
        <path d="M0 300H1024" strokeWidth="18" /><path d="M0 385H1024" strokeWidth="20" /><path d="M0 470H1024" strokeWidth="22" />
        <path d="M0 555H1024" strokeWidth="24" /><path d="M0 640H1024" strokeWidth="26" /><path d="M0 725H1024" strokeWidth="28" />
      </g>
      <g transform="translate(202 200) scale(6.2)">
        <path d="M50 97C42.5 97 8.5 61 6 35C4 15 22 4 50 4C78 4 96 15 94 35C91.5 61 57.5 97 50 97Z" fill="#F5A524" />
        <path d="M50 19C51.6 34 55.5 38.8 70 41C55.5 43.2 51.6 48 50 63C48.4 48 44.5 43.2 30 41C44.5 38.8 48.4 34 50 19Z" fill="#14171C" />
        <path d="M71 13C71.6 18.6 72.6 19.6 78 20.2C72.6 20.8 71.6 21.8 71 27.4C70.4 21.8 69.4 20.8 64 20.2C69.4 19.6 70.4 18.6 71 13Z" fill="#14171C" />
      </g>
    </svg>
  );
}

export function Sidebar({ page, onPage, importStatus }: Props) {
  return (
    <nav className="rail" aria-label="Main">
      <div className="brand">
        <Logo size={44} />
        <span className="wordmark">Guit<b>AI</b>r</span>
      </div>
      {ITEMS.map((item) => {
        const note = item.id === 'import' ? IMPORT_NOTE[importStatus] : '';
        return (
          <button type="button" key={item.id} aria-current={page === item.id ? 'page' : undefined} onClick={() => onPage(item.id)}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {item.icon}
            </svg>
            <span>{item.label}</span>
            {note && <span className={`badge ${importStatus}`} role="img" aria-label={note} title={note} />}
          </button>
        );
      })}
    </nav>
  );
}
