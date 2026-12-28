// A few written notes, as large as they fit, drawn like the songs on the stand (../../piano/staff.ts). That one always
// draws whole rows of a song with both staves. Here there may be one staff alone, also the lower one, and bars that are
// not shown yet.
import { renderAbc } from 'abcjs';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import '../../piano/stand.css';
import { finish, write } from '../../piano/music/written';
import { WORDS, wordsReady } from '../../piano/typeface';
import { soundId, type OnPaper } from './made';

export type Shade = 'new' | 'known' | 'hidden';

interface Props extends OnPaper {
  width: number;
  height: number;
  label: string;
  /** The largest scale. At 1 the five lines are 31 pixels high. */
  most?: number;
  /** The words of the notes themselves, set by the library. */
  sung?: boolean;
  /** Words that come and go under the notes. The notes keep their place and their size. */
  under?: string[];
  /** The names of the chords stand above the notes. */
  named?: boolean;
  /** Only the staff and its clef: no time and no bar lines. */
  plain?: boolean;
  lit?: ReadonlySet<string>;
  /** Beats before the first bar of these, when they come from the middle of a song. The sounds count from its start. */
  before?: number;
  shade?: (bar: number) => Shade;
}

interface Drawn { signs: Map<string, Element>; places: number[]; bottom: number; bars: Map<number, Element[]> }

const FORMAT = { vocalfont: `"${WORDS}" 13`, gchordfont: '"Literata" 15 bold', annotationfont: 'Inter 11 bold', stretchlast: 1 };
/** Room for the words that come and go: two lines, because "jump down" is wide. */
const UNDER = 76;
/** With this scale the words are 20 pixels high, and smaller ones cannot be read from the stand. */
const LEAST = 1.55;

/** Two words stand so close to each other that they read as one. The space inside a label grows with its letters, and so does the one beside it. */
const touching = (svg: SVGSVGElement) => {
  const words = [...svg.querySelectorAll('.abcjs-lyric')].map((word) => word.getBoundingClientRect()).filter((box) => box.width > 0);
  return words.some((word, i) => i > 0 && word.left > words[i - 1].left && word.left - words[i - 1].right < Math.max(12, word.height * 0.6));
};

/**
 * The numbers of a chord stand close together over it. The library sets them far apart, which makes the notes small, and it
 * lets a number touch a high note.
 */
function gather(host: HTMLElement) {
  for (const note of host.querySelectorAll('.abcjs-note')) {
    const numbers = [...note.querySelectorAll<SVGTextElement>('.abcjs-annotation')].map((el) => ({ el, y: Number(el.getAttribute('y')) })).sort((a, b) => b.y - a.y);
    if (!numbers.length) continue;
    const top = Math.min(...[...note.querySelectorAll<SVGGraphicsElement>('.abcjs-notehead, .abcjs-stem')].map((el) => el.getBBox().y));
    let y = Math.min(numbers[0].y, top - 5);
    for (const { el } of numbers) { el.setAttribute('y', y.toFixed(1)); y -= 13.5; }
  }
}

function draw(host: HTMLElement, { music, lower, width, height, most = 4.2, sung = false, named = false, plain = false }: Props): Drawn {
  const [line] = write(music, { perLine: music.bars.length, words: sung, chordNames: named });
  let abc = line.abc.replaceAll('|]', '|');
  if (lower) abc = abc.replace('clef=treble', 'clef=bass');
  if (plain) abc = abc.replace(/^M:.*$/m, 'M:none').replace(/\s*\|\s*$/m, '');
  let svg: SVGSVGElement;
  for (let scale = most; ; ) {
    renderAbc(host, abc, { add_classes: true, staffwidth: width - 3, scale, paddingleft: 0, paddingright: 0, paddingtop: 0, paddingbottom: 0, foregroundColor: 'currentColor', format: FORMAT, afterParsing: (tune) => finish(tune, line, music.bars, sung) });
    svg = host.querySelector('svg')!;
    gather(host);
    // The library enlarges with a transform, which leaves the box of the drawing small. The viewBox does the same and keeps it true.
    const ink = svg.getBBox();
    const tall = (ink.height + 6) * scale;
    svg.removeAttribute('style');
    svg.classList.add('p-staff');
    svg.setAttribute('viewBox', `0 ${(ink.y - 3).toFixed(1)} ${(width / scale).toFixed(1)} ${(ink.height + 6).toFixed(1)}`);
    svg.setAttribute('width', String(width));
    svg.setAttribute('height', String(Math.ceil(tall)));
    svg.setAttribute('aria-hidden', 'true');
    if (scale <= LEAST) { if (touching(svg)) svg.classList.add('p-tight'); break; }
    if (tall > height) { scale = Math.max(LEAST, scale / Math.max(1.02, tall / height)); continue; }
    const tight = touching(svg);
    if (tight) svg.classList.add('p-tight'); // where words nearly touch, all of them are first set a little narrower
    if ((ink.x + ink.width) * scale <= width + 2 && !(tight && touching(svg))) break;
    scale = Math.max(LEAST, scale * 0.94);
  }

  host.removeAttribute('style'); // the library leaves the height there that it would have needed
  const frame = host.getBoundingClientRect();
  const signs = new Map<string, Element>();
  const bars = new Map<number, Element[]>();
  const places: number[] = [];
  [line.right, line.left].forEach((steps, voice) => {
    const drawn = [...host.querySelectorAll(`.abcjs-note.abcjs-v${voice}:not(.abcjs-rest)`)];
    steps.filter((step) => step.keys.length > 0).forEach((step, i) => {
      const at = step.bar < 0 ? step.at - music.pickup!.beats : step.bar * music.song.beats + step.at;
      signs.set(soundId(step.hand, at), drawn[i]);
      if (voice) return;
      const head = (drawn[i].querySelector('.abcjs-notehead') ?? drawn[i]).getBoundingClientRect();
      places.push(head.left - frame.left + head.width / 2);
    });
  });
  // The library counts the bars it draws, and a pickup is the first of them.
  line.bars.forEach((bar, i) => bars.set(bar, [...host.querySelectorAll(`.abcjs-m${i}:not(.abcjs-bar, .abcjs-staff, .abcjs-staff-extra)`)]));
  return { signs, places, bottom: svg!.getBoundingClientRect().bottom - frame.top, bars };
}

/** Words are measured to place the notes, so their letters have to be there first. */
function useLetters(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => { let here = true; void Promise.all([wordsReady, document.fonts.load('700 11px Inter')]).finally(() => { if (here) setReady(true); }); return () => { here = false; }; }, []);
  return ready;
}

/** As large as the words can be without touching: a word is not quite twice as wide as it is high. */
const wordSize = (places: number[]) => Math.max(22, Math.min(32, (Math.min(...places.slice(1).map((x, i) => x - places[i])) - 11) / 1.85));

export function Notes(props: Props) {
  const { music, lower, width, height, label, most, sung, plain, under, lit, before = 0, shade } = props;
  const host = useRef<HTMLDivElement>(null);
  const [drawn, setDrawn] = useState<Drawn | null>(null);
  const ready = useLetters();
  const room = under ? height - UNDER : height;
  useLayoutEffect(() => { if (ready && width > 0 && room > 0) setDrawn(draw(host.current!, { ...props, height: room })); }, [ready, music, lower, width, room, most, sung, plain]);
  useLayoutEffect(() => {
    if (!drawn) return;
    for (const [bar, parts] of drawn.bars) for (const part of parts) part.setAttribute('data-shade', shade?.(Math.max(0, bar)) ?? 'new');
  }, [drawn, shade]);
  useLayoutEffect(() => {
    if (!drawn) return;
    const on = [...lit ?? []].flatMap((id) => { const place = Number(id.slice(1)) - before * 48; const sign = drawn.signs.get(`${id[0]}${place}`) ?? drawn.signs.get(`r${place}`); return sign ? [{ sign, left: id[0] === 'l' || lower }] : []; });
    for (const { sign, left } of on) { sign.classList.add('lit'); sign.classList.toggle('left', left); }
    return () => { for (const { sign } of on) sign.classList.remove('lit', 'left'); };
  }, [drawn, lit, before]);
  return (
    <div className="staves pl-notes" style={{ width }} role="img" aria-label={label}>
      {/* The library paints a note red when it is tapped, and colour on a note means a hand. So no tap reaches the drawing. */}
      <div className="ink" ref={host} />
      {under && drawn && <div className="pl-words" style={{ height: UNDER, fontSize: wordSize(drawn.places) }}>{drawn.places.map((x, i) => under[i] && <span key={i} style={{ left: x }}>{under[i].split(' ').map((word) => <i key={word}>{word}</i>)}</span>)}</div>}
    </div>
  );
}
