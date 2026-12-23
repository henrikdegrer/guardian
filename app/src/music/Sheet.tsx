// How large an element is, so that the music can be made as large as it fits.
import { useLayoutEffect, useRef, useState } from 'react';
import { BigPage } from '../stand/BigPage';
import type { Music } from './useMusic';

/** The size of an element, kept up to date. */
export function useSize<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setSize((s) => (s.width === el.clientWidth && s.height === el.clientHeight ? s : { width: el.clientWidth, height: el.clientHeight }));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, size] as const;
}

/** Only for the old test page try.tsx. It goes with that page. */
export const Page = ({ music }: { music: Music; minBars?: number; turner?: boolean; focus?: boolean }) => <BigPage music={music} inView={8} />;
