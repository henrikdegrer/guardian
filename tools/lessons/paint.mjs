// The drawings take their colours from the look of the app, so a new set of colours also changes the hands, the wood
// and the keys:  node tools/lessons/paint.mjs
//
// A drawing is written with the colours below. This turns every one of them into a class: fill="#E7E2DB" becomes
// class="f-skin" and stroke="#8F98A3" becomes class="s-line". What colour a class has in the dark and in the light look
// is said in app/src/music/theme.css, as --art-skin, --art-line and so on. The rules between the classes and those names
// are written by this file into app/src/music/art.css.
//
// Run it after adding a drawing by hand. The drawings of the piano road pass through it on their own (see art.mjs).
// Two drawings of one thing, <name>-bad.svg and <name>-good.svg, are shown as one drawing that moves: after this, run
// node tools/lessons/moves.mjs, which makes their movement.
//
// It also lays a dark edge under every green or red arrow, ring, line and patch of a drawing (see `edged`). Green and red
// are easy to see on the felt behind a drawing, but they nearly vanish on the pale top of a guitar, on skin and on a
// shirt. The edge has the colour of the felt (--art-dark is --art-bg), so on the felt nothing of it is seen. Green and
// red words get the same edge from theme.css. Running this file again changes nothing.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ART = join(HERE, '../../app/src/art');
const RULES = join(HERE, '../../app/src/music/art.css');

/** Name, the colour a drawing is written in, and what it paints. */
export const PAINTS = [
  ['line', '#8F98A3', 'outlines of hands, people, strings and frets'],
  ['skin', '#E7E2DB', 'skin'],
  ['skin-shade', '#CFC8BE', 'skin in the shade'],
  ['skin-far', '#D6D0C7', 'skin of the far arm'],
  ['skin-far-shade', '#BDB6AB', 'skin of the far arm in the shade'],
  ['nail', '#F4F1EC', 'fingernails'],
  ['metal', '#D9DDE3', 'strings, fret wires, pedals'],
  ['metal-shade', '#C9CED6', 'metal in the shade'],
  ['metal-dark', '#A8B0BC', 'metal seen from below'],
  ['metal-dark', '#A7B0BC'],
  ['key', '#ECEAE4', 'white keys from above, paper'],
  ['key-front', '#D8D4CA', 'front of a white key'],
  ['key-side', '#C9C4B9', 'side of a white key'],
  ['key-edge', '#A9A59B', 'lines between white keys'],
  ['black-key', '#1E2126', 'black keys from above'],
  ['black-key-side', '#0E1013', 'sides of a black key'],
  ['black-key-edge', '#6A727D', 'outline of a black key'],
  ['black-key-far', '#17191D', 'black keys seen from far away'],
  ['wood', '#8A5A33', 'wood in the light'],
  ['wood-shade', '#6B4526', 'wood in the shade'],
  ['wood-dark', '#4A2F1B', 'wood from below, and its outline at the piano'],
  ['wood-line', '#5E3B20', 'grain and outline of wood at the guitar, hair'],
  ['wood-mid', '#7B4F2C', 'the side of a guitar'],
  ['wood-pale', '#B27A45', 'the top of a guitar'],
  ['fretboard', '#3A2A20', 'the fretboard'],
  ['hole', '#1A1410', 'the sound hole and deep shade on wood'],
  ['hair-line', '#7A5232', 'outline of hair'],
  ['hair-shade', '#4E3019', 'hair in the shade'],
  ['good', '#5CB8FF', 'arrows, rings and words on the right way'],
  ['bad', '#FF7A59', 'arrows, rings and words on the wrong way'],
  // At the piano an arrow is ivory in the right and in the wrong picture alike. Which of the two it is say the tick and
  // the cross under the pictures and the words beside them. Green and red mark right and wrong at the guitar only.
  ['mark', '#F6F4EF', 'arrows and lines at the piano'],
  ['mark-edge', '#171C22', 'the dark edge round those arrows'],
  ['dark', '#14171C', 'the edge round green and red marks at the guitar. It has the colour of the felt'],
  ['pick', '#F5A524', 'the pick'],
  ['pick-edge', '#7A4D08', 'outline of the pick'],
  ['shirt', '#3A4352', 'shirt'],
  ['shirt-shade', '#323A47', 'shirt in the shade'],
  ['shirt-fold', '#2C333F', 'the far sleeve'],
  ['trousers', '#2A3039', 'trousers, chair'],
  ['trousers-shade', '#232931', 'trousers in the shade'],
  ['trousers-far', '#232935', 'the far leg'],
  ['shoe', '#59636F', 'shoes'],
  ['shoe-shade', '#48515C', 'shoes in the shade'],
  ['wall', '#232A33', 'the wall behind a person at the piano'],
  ['floor', '#262E38', 'the floor under the pedals'],
  ['shadow', '#12161B', 'shadow on the floor'],
];

const NAME = new Map(PAINTS.map(([name, colour]) => [colour, name]));
const KIND = { fill: 'f', stroke: 's' };

/** The same drawing with classes in place of its colours. A colour that is not in the list stops everything. */
export function classed(svg, where = 'a drawing') {
  return svg.replace(/<([a-zA-Z][\w:-]*)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>/g, (all, tag, attrs, end) => {
    const classes = [];
    let rest = attrs.replace(/\s+(fill|stroke)="(#[0-9A-Fa-f]{3,8})"/g, (_, kind, colour) => {
      const name = NAME.get(colour.toUpperCase());
      if (!name) throw new Error(`${where}: ${colour} is not in the list of tools/lessons/paint.mjs`);
      classes.push(`${KIND[kind]}-${name}`);
      return '';
    });
    if (!classes.length) return all;
    const had = /\s+class="([^"]*)"/.exec(rest);
    if (had) rest = rest.replace(had[0], '');
    return `<${tag} class="${[...(had ? had[1].split(/\s+/) : []), ...classes].filter(Boolean).join(' ')}"${rest}${end ? '/' : ''}>`;
  });
}

const SHAPES = 'path|circle|ellipse|rect|line|polyline|polygon';
/** What a shape is, apart from its colours and the width of its line: two shapes with the same answer lie on each other. */
const placeOf = (tag, attrs) => [tag, ...['d', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'width', 'height', 'points', 'transform'].map((name) => new RegExp(`\\s${name}="([^"]*)"`).exec(attrs)?.[1] ?? '')].join('|');
const classesOf = (attrs) => /\sclass="([^"]*)"/.exec(attrs)?.[1].split(/\s+/) ?? [];
const WIDER = { line: 3.5, shape: 2.5 };

/** The dark shape that lies under a green or red one: the same shape with a wider line. */
function under(tag, attrs) {
  const classes = classesOf(attrs);
  const [line, face] = [classes.some((one) => /^s-(good|bad)$/.test(one)), classes.some((one) => /^f-(good|bad)$/.test(one))];
  // A patch that lets the drawing shine through gets a ring round it and no dark face under it.
  const sheer = /\sfill-opacity="/.test(attrs);
  const width = Number(/\sstroke-width="([^"]*)"/.exec(attrs)?.[1] ?? (line ? 1 : 0));
  const wider = Math.round((width + (line && !face ? WIDER.line : WIDER.shape)) * 100) / 100;
  let rest = attrs.replace(/\s(class|stroke-width|fill-opacity|stroke)="[^"]*"/g, '');
  if (sheer && !/\sfill="none"/.test(rest)) rest += ' fill="none"';
  return `<${tag} class="${face && !sheer ? 'f-dark s-dark' : 's-dark'}"${rest} stroke-width="${wider}"/>`;
}

/**
 * Marks that get no edge, by drawing: the ring around the string that just touches the fret wire. The string must be seen
 * whole there, and the ring stands on felt, where it is clear without an edge.
 */
const BARE = { 'press-good': ['circle'] };

/**
 * The same drawing with a dark edge under every green or red mark that is not a word. Marks that follow each other get
 * their edges together, below the first of them, so that no edge lies on a mark. A mark that has its edge is left alone,
 * and so is one that BARE names.
 */
export function edged(svg, where = 'a drawing') {
  const parts = svg.split(/(<[^>]+>)/);
  const shape = (part) => new RegExp(`^<(${SHAPES})((?:\\s+[\\w:-]+="[^"]*")*)\\s*/>$`).exec(part);
  const has = new Set();
  let run = -1;
  let inWord = false;
  const added = new Map();
  parts.forEach((part, i) => {
    if (!part.startsWith('<')) { if (part.trim() && !inWord) run = -1; return; }
    if (/^<text\b/.test(part)) { inWord = true; if (!/\sclass="[^"]*\bf-(good|bad)\b/.test(part)) run = -1; else if (run < 0) run = i; return; }
    if (part === '</text>') { inWord = false; return; }
    const found = shape(part);
    const classes = found ? classesOf(found[2]) : [];
    if (found && classes.length && classes.every((one) => /^[fs]-(dark|mark-edge)$/.test(one))) { has.add(placeOf(found[1], found[2])); if (run < 0) run = i; return; }
    if (!found || !classes.some((one) => /^[fs]-(good|bad)$/.test(one))) { run = -1; return; }
    if (BARE[where.replace(/\.svg$/, '')]?.includes(found[1])) { if (run < 0) run = i; return; }
    if (classes.some((one) => !/^[fs]-(good|bad)$/.test(one))) throw new Error(`${where}: a green or red mark has another colour too (${classes.join(' ')})`);
    if (run < 0) run = i;
    const place = placeOf(found[1], found[2]);
    if (has.has(place)) return;
    has.add(place);
    added.set(run, [...(added.get(run) ?? []), under(found[1], found[2])]);
  });
  return parts.map((part, i) => (added.has(i) ? added.get(i).join('') + part : part)).join('');
}

/** The rules between the classes and the names of the look. */
export function rules() {
  const names = [...new Set(PAINTS.map(([name]) => name))];
  return `/* The colours of the drawings. Written by tools/lessons/paint.mjs: change its list, not this file.
   What each colour is in the dark and in the light look is said in theme.css. */
${names.map((name) => `.art .f-${name} { fill: var(--art-${name}); } .art .s-${name} { stroke: var(--art-${name}); }`).join('\n')}
`;
}

/** The names with the colours the drawings were written in, as lines for theme.css. */
export const written = () => PAINTS.filter(([, , what]) => what).map(([name, colour, what]) => `  --art-${name}: ${colour.toLowerCase()}; /* ${what} */`).join('\n');

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let changed = 0;
  for (const file of readdirSync(ART).filter((f) => f.endsWith('.svg'))) {
    const before = readFileSync(join(ART, file), 'utf8');
    const after = edged(classed(before, file), file);
    if (after !== before) { writeFileSync(join(ART, file), after); changed++; }
  }
  writeFileSync(RULES, rules());
  console.log(`${changed} drawings changed, rules written`);
  if (process.argv.includes('--names')) console.log(written());
}
