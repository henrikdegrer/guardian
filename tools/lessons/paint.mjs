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
  ['mark', '#F6F4EF', 'arrows and lines at the piano'],
  ['mark-edge', '#171C22', 'the dark edge round those arrows'],
  ['dark', '#14171C', 'the dark edge round arrows at the guitar'],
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
    const after = classed(before, file);
    if (after !== before) { writeFileSync(join(ART, file), after); changed++; }
  }
  writeFileSync(RULES, rules());
  console.log(`${changed} drawings changed, rules written`);
  if (process.argv.includes('--names')) console.log(written());
}
