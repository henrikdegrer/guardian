// Simple line icons. Every icon is drawn in a field that is 24 high, and 24 wide unless it says so.
import type { SVGProps } from 'react';

const make = (paths: string, solid = false, wide = 24) => ({ size = 24, ...rest }: SVGProps<SVGSVGElement> & { size?: number }) => (
  <svg width={(size * wide) / 24} height={size} viewBox={`0 0 ${wide} 24`} fill={solid ? 'currentColor' : 'none'} stroke={solid ? 'none' : 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}><path d={paths} /></svg>
);
export const PlayIcon = make('M8 5.2v13.6a.6.6 0 0 0 .92.5l10.6-6.8a.6.6 0 0 0 0-1L8.92 4.7A.6.6 0 0 0 8 5.2Z', true);
export const StopIcon = make('M7 6h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Z', true);
export const LoopIcon = make('M17 2l4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3');
export const BackIcon = make('M15 5l-7 7 7 7');
export const NextIcon = make('M9 5l7 7-7 7');
export const CloseIcon = make('M6 6l12 12M18 6L6 18');
export const CheckIcon = make('M5 12.5l4.5 4.5L19 7.5');
/** Two small arrows: passed, not played. It stands where a tick would say "done". */
export const PassedIcon = make('M6 7l5 5-5 5M13 7l5 5-5 5');
export const SongIcon = make('M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z');
export const CameraIcon = make('M4 8h3l1.6-2.5h6.8L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1ZM15.6 13a3.6 3.6 0 1 1-7.2 0 3.6 3.6 0 0 1 7.2 0Z');
export const PathIcon = make('M4 20h4v-5h4v-5h4V5h4');
export const TodayIcon = make('M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z');
export const SettingsIcon = make('M4 7h9M17 7h3M4 17h3M11 17h9M15 4.8v4.4M9 14.8v4.4');
export const GuitarIcon = make('M20 4l-7.2 7.2M18 2.5l3.5 3.5M12.4 9.4c-1.4-1.3-3.7-1-4.7.7-.4.7-1 1.100-1.800 1.300-2.700.6-3.700 3.900-1.700 6.000l1.400 1.400c2.100 2.000 5.400 1.000 6.000-1.700.2-.8.6-1.400 1.300-1.800 1.700-1.000 2.000-3.300.7-4.700M10.800 14.400a1.200 1.200 0 1 1-2.400 0 1.200 1.200 0 0 1 2.400 0Z');
export const PianoIcon = make('M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1ZM9 19v-6M15 19v-6M7.500 5v8h3V5M13.500 5v8h3V5');
export const MoreIcon = make('M6 12h.01M12 12h.01M18 12h.01');
export const ClockIcon = make('M12 7v5l3.500 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z');
export const FullIcon = make('M9 4H4v5M15 4h5v5M4 15v5h5M20 15v5h-5');
export const NoteIcon = make('M12.4 2.500h1.900v15.800c0 2-2.200 3.600-4.700 3.600-2 0-3.500-1.100-3.500-2.700 0-2 2.200-3.600 4.700-3.600.6 0 1.100.1 1.600.3V2.500Z', true);
/** A note with a flag, for the songs that have a melody. It is narrow, so that it can stand in front of a name. */
export const MelodyIcon = make('M6.9 15.6V2.2h1.5c.4 3.2 4.9 4.7 4.9 8.9 0 1.5-.4 2.8-1 4-.3.6-1.1.3-.9-.4.3-1 .4-1.8.3-2.6-.2-2-1.5-2.9-3-3.8v9c0 2.3-2.5 4.7-5.3 4.9-2.2.2-3.6-1-3.5-2.7.1-2.2 2.7-4.3 5.3-4.4.7 0 1.3.1 1.7.5Z', true, 14);
