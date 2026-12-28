// How large an element is, so that the music can be made as large as it fits.
import { useCallback, useLayoutEffect, useRef, useState } from 'react';

/** The size of an element, kept up to date, also when another one takes its place. The browser tells of a new size only once it has
 * painted it. Where the page around the element changes together with `again`, it is measured before that. */
export function useSize<T extends HTMLElement>(again?: unknown) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const measure = useRef(() => {});
  const ref = useCallback((el: T | null) => {
    if (!el) return;
    measure.current = () => setSize((s) => (s.width === el.clientWidth && s.height === el.clientHeight ? s : { width: el.clientWidth, height: el.clientHeight }));
    measure.current();
    const observer = new ResizeObserver(() => measure.current());
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => measure.current(), [again]);
  return [ref, size] as const;
}
