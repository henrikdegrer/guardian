// Piano music as written notes, drawn by abcjs. A row is one line of music.
import { toAbc, type PianoPiece, type Sound } from './piece';

interface AbcOptions { [key: string]: unknown }
declare global {
  interface Window { ABCJS: { renderAbc: (target: Element, abc: string, options: AbcOptions) => unknown } }
}

export interface Drawn {
  height: number;
  /** True when words run into each other or the notes are wider than the row. */
  crowded: boolean;
  /** The sign on the page for each sound. */
  signs: Map<string, Element>;
  /** Where each moment stands, in pixels from the left edge. */
  places: { at: number; x: number }[];
  /** The left and right edge of every bar. */
  bars: { bar: number; x: number; width: number }[];
}

const signsOf = (host: Element, voice: number) => [...host.querySelectorAll(`.abcjs-note.abcjs-v${voice}`)];

/** Draws bars from..to on one line that is `width` pixels wide. */
export function drawStaff(host: HTMLElement, piece: PianoPiece, level: number, sounds: Sound[], from: number, to: number, { width, scale, words = true }: { width: number; scale: number; words?: boolean }): Drawn {
  let abc = toAbc(piece.song, level, { first: from, last: to, perLine: to - from + 1, words });
  if (from > 0) abc = abc.replace(/^M:.*$/m, 'M:none').replace(/^X:1$/m, 'X:1');
  if (to < piece.bars - 1) abc = abc.replaceAll('|]', '|');
  window.ABCJS.renderAbc(host, abc, {
    add_classes: true, staffwidth: width - 3, scale, paddingleft: 0, paddingright: 0, paddingtop: 0, paddingbottom: 0, foregroundColor: 'currentColor',
    format: { vocalfont: 'Inter 13', gchordfont: '"Space Grotesk" 15 bold', annotationfont: 'Inter 10 bold', stretchlast: 1, vocalspace: 12, staffsep: 46, sysstaffsep: 44 },
  });
  const svg = host.querySelector('svg')!;
  const ink = svg.getBBox();
  // abcjs enlarges with a transform, which leaves the layout box small. Here the drawing is enlarged by its viewBox instead.
  svg.removeAttribute('style');
  const height = Math.ceil((ink.height + 6) * scale);
  svg.setAttribute('viewBox', `0 ${(ink.y - 3).toFixed(1)} ${(width / scale).toFixed(1)} ${(ink.height + 6).toFixed(1)}`);
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `${piece.title}, bars ${from + 1} to ${to + 1}`);

  const frame = svg.getBoundingClientRect();
  const lyric = [...host.querySelectorAll('.abcjs-lyric')].map((w) => w.getBoundingClientRect()).filter((r) => r.width > 0);
  const crowded = (ink.x + ink.width) * scale > width + 2 || lyric.some((r, i) => { const n = lyric[i + 1]; return !!n && Math.abs(n.top - r.top) < 4 && n.left > r.left && n.left - r.right < 5; });

  const signs = new Map<string, Element>();
  const places: { at: number; x: number }[] = [];
  const here = sounds.filter((s) => (s.bar >= from && s.bar <= to) || (from === 0 && s.bar === -1));
  for (const [hand, voice] of [['r', 0], ['l', 1]] as const) {
    const drawn = signsOf(host, voice);
    here.filter((s) => s.hand === hand).forEach((s, i) => {
      const sign = drawn[i];
      if (!sign) return;
      signs.set(s.id, sign);
      const head = (sign.querySelector('.abcjs-notehead') ?? sign).getBoundingClientRect();
      places.push({ at: s.at, x: head.left - frame.left + head.width / 2 });
    });
  }
  places.sort((a, b) => a.at - b.at);

  const lines = [...new Set([...host.querySelectorAll('.abcjs-bar')].map((b) => Math.round(b.getBoundingClientRect().left - frame.left)))].sort((a, b) => a - b).filter((x, i, all) => i === 0 || x - all[i - 1] > 12);
  const bars: Drawn['bars'] = [];
  let left = 0;
  const lead = from === 0 && piece.lead > 0 ? 1 : 0;
  lines.forEach((x, i) => { if (i - lead + from <= to) bars.push({ bar: i - lead + from, x: left, width: x - left }); left = x; });
  return { height, crowded, signs, places, bars };
}

/** The largest scale at which every row still fits: no crowded words, and no row taller than `tallest`. */
export function fitStaves(piece: PianoPiece, level: number, sounds: Sound[], rows: [number, number][], width: number, tallest: number, { words = true, most = 3.2, least = 0.9 } = {}): number {
  const probe = document.createElement('div');
  probe.style.cssText = `position:absolute;left:0;top:0;visibility:hidden;width:${width}px`;
  document.body.append(probe);
  let scale = most;
  try {
    for (const [from, to] of rows) {
      for (;;) {
        const drawn = drawStaff(probe, piece, level, sounds, from, to, { width, scale, words });
        if (scale <= least) break;
        const over = drawn.height / tallest;
        if (over > 1.001) scale = Math.max(least, scale / Math.max(1.02, over));
        else if (drawn.crowded) scale = Math.max(least, scale * 0.94);
        else break;
      }
    }
  } finally {
    probe.remove();
  }
  return scale;
}
