// A page-turner pedal sends the keys of a keyboard, so both do the same.
import { useEffect, useRef } from 'react';

const FORWARD = ['PageDown', 'ArrowRight', 'ArrowDown', ' ', 'Enter'];
const BACK = ['PageUp', 'ArrowLeft', 'ArrowUp'];

/** What the keys do. `off` while another page lies on top and listens itself. */
export function usePedal(does: { forward: () => void; back: () => void; leave?: () => void }, off = false) {
  const latest = useRef(does);
  latest.current = does;
  useEffect(() => {
    if (off) return;
    // Who goes from button to button with the Tab key presses the button with Enter. For everyone else that is the pedal.
    let tabbed = false;
    const touch = () => { tabbed = false; };
    const press = (e: KeyboardEvent) => {
      if (e.key === 'Tab') tabbed = true;
      const { forward, back, leave } = latest.current;
      const go = FORWARD.includes(e.key) ? forward : BACK.includes(e.key) ? back : e.key === 'Escape' ? leave : undefined;
      if (!go || (tabbed && (e.key === ' ' || e.key === 'Enter') && e.target instanceof Element && e.target.closest('button'))) return;
      e.preventDefault();
      if (!e.repeat) go();
    };
    window.addEventListener('keydown', press);
    // Before the page hears of it, because some parts of it keep a tap to themselves.
    window.addEventListener('pointerdown', touch, true);
    return () => { window.removeEventListener('keydown', press); window.removeEventListener('pointerdown', touch, true); };
  }, [off]);
}
