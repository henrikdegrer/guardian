// A few signs the kit does not have, drawn in the same way.
import type { ReactNode } from 'react';

const sign = (inside: ReactNode, solid = false) => ({ size = 28 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={solid ? 'currentColor' : 'none'} stroke={solid ? 'none' : 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{inside}</svg>
);
export const PauseSign = sign(<><rect x="6" y="5" width="4.2" height="14" rx="1.1" /><rect x="13.800" y="5" width="4.200" height="14" rx="1.100" /></>, true);
export const BackSign = sign(<path d="M11 6l-6 6 6 6M19 6l-6 6 6 6" />);
export const MinusSign = sign(<path d="M5 12h14" />);
export const PlusSign = sign(<path d="M5 12h14M12 5v14" />);
export const MoreSign = sign(<><circle cx="4.5" cy="12" r="2.300" /><circle cx="12" cy="12" r="2.300" /><circle cx="19.500" cy="12" r="2.300" /></>, true);
export const UpSign = sign(<path d="M12 19V5M6 11l6-6 6 6" />);
export const SearchSign = sign(<path d="M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13ZM15.500 15.500L20 20" />);
