// Checks the look of the app, without a browser: where colours may stand, what brass may mean, that every colour can be
// read, that the cut of the display face is set, and which fonts are loaded. Run it with: node tools/tests/look.mjs
// What needs a browser (a button under a finger, long chord names, the bar round the page) is the part "look" of app.js.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../app');
const read = (file) => fs.readFileSync(path.join(app, file), 'utf8');
const walk = (folder) => fs.readdirSync(path.join(app, folder), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(folder, e.name)) : [path.join(folder, e.name)]));
const problems = [];
const need = (fine, text) => { if (!fine) problems.push(text); return Boolean(fine); };

// ---------- reading stylesheets ----------

/** A stylesheet without its comments. Lines keep their numbers. */
const bare = (css) => css.replace(/\/\*[\s\S]*?\*\//g, (all) => all.replace(/[^\n]/g, ' '));
/** Every rule: its selector (with the @-rules round it), its declarations and its line. */
function rulesOf(css) {
  const rules = [];
  const open = [];
  let text = '';
  let line = 1;
  for (const sign of bare(css)) {
    if (sign === '\n') line += 1;
    if (sign === '{') { open.push(text.trim()); text = ''; } else if (sign === '}') { const selector = open.pop() ?? ''; if (text.trim()) rules.push({ selector, around: [...open], text, line }); text = ''; } else text += sign;
  }
  return rules;
}
const THEME = 'src/music/theme.css';
const sheets = walk('src').filter((file) => file.endsWith('.css'));
const theme = read(THEME);
const LISTS = [':root', ":root[data-look='light']"];
const names = (selector) => Object.fromEntries([...(rulesOf(theme).find((rule) => rule.selector === selector && !rule.around.length)?.text ?? '').matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()]));
const dark = names(LISTS[0]);
const light = { ...dark, ...names(LISTS[1]) };
need(Object.keys(dark).length > 60 && Object.keys(names(LISTS[1])).length > 20, 'theme.css has its two lists of names, for the dark and for the light look');

// ---------- colours as numbers ----------

const rgb = (value) => {
  const hex = /^#([0-9a-f]{3,8})$/i.exec(value ?? '')?.[1];
  if (hex) { const full = hex.length <= 4 ? [...hex].map((c) => c + c).join('') : hex; return [0, 2, 4, 6].map((i) => (i < full.length ? parseInt(full.slice(i, i + 2), 16) : 255)).map((n, i) => (i === 3 ? n / 255 : n)); }
  const parts = /^rgba?\(([^)]+)\)$/.exec(value ?? '')?.[1].split(/[\s,/]+/).map(Number);
  return parts ? [parts[0], parts[1], parts[2], parts[3] ?? 1] : null;
};
const over = (top, ground) => [0, 1, 2].map((i) => top[i] * top[3] + ground[i] * (1 - top[3])).concat(1);
const lin = (c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
const lum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const ratio = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

// ---------- 1. colours stand only in the two lists of theme.css ----------

const WORDS = 'black|white|red|green|blue|yellow|orange|purple|violet|pink|brown|gr[ae]y|silver|gold|beige|ivory|maroon|navy|teal|olive|aqua|cyan|magenta|crimson|coral|salmon|khaki|tan|wheat|linen|snow|tomato|orchid|plum|indigo|turquoise|lime|peru|sienna|chocolate';
const VALUE = new RegExp(`#[0-9a-fA-F]{3,8}\\b|\\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|light-dark)\\(|(?<![\\w-])(?:${WORDS})(?![\\w-])`, 'g');
/** The colour values in the declarations of a rule. A mix of two names is no value of its own. */
const valuesIn = (text) => [...text.replace(/url\([^)]*\)/g, '').matchAll(/:\s*([^;]+)/g)].flatMap(([, value]) => value.match(VALUE) ?? []);
/** Colours that may stand outside the lists, each with its reason. */
const ALLOWED = [
  { file: 'src/components/pages.css', selector: 'dialog::backdrop', why: 'on an older iPad what lies behind a window cannot read the names of the look' },
];
for (const file of sheets) {
  for (const rule of rulesOf(read(file))) {
    if (file === THEME && LISTS.includes(rule.selector) && !rule.around.length) continue;
    const found = valuesIn(rule.text);
    if (!found.length || ALLOWED.some((a) => a.file === file && a.selector === rule.selector)) continue;
    need(false, `${file}:${rule.line}: "${rule.selector}" holds a colour of its own (${found.join(', ')}). Give it a name in the two lists of theme.css.`);
  }
}
for (const allowed of ALLOWED) need(rulesOf(read(allowed.file)).some((rule) => rule.selector === allowed.selector && valuesIn(rule.text).length), `The exception for "${allowed.selector}" in ${allowed.file} is still needed`);
// Code and drawings hold no colour either. A drawing is painted by classes (tools/lessons/paint.mjs).
const CODE_ALLOWED = { 'src/lib/files.ts': ['#FFFFFF'] }; // the white ground under a photographed page that is saved as a JPEG
for (const file of walk('src').filter((f) => /\.(ts|tsx|svg)$/.test(f))) {
  const text = read(file).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  // A value with six or eight signs, or a short one where a value ends; a colour that is built; and a colour by its
  // name where a colour is expected (fill="red", color: 'red', stroke: "navy").
  const found = [
    ...(text.match(/#[0-9a-fA-F]{8}\b|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3,4}\b(?=['"`;, )])|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color-mix)\(/g) ?? []),
    ...[...text.matchAll(new RegExp(`(?:fill|stroke|colou?r|background|stop-color|flood-color)["']?\\s*[:=]\\s*["'\`{\\s]*(${WORDS})(?![\\w-])`, 'gi'))].map(([, word]) => word),
  ].filter((value) => !(CODE_ALLOWED[file] ?? []).includes(value));
  need(!found.length, `${file} holds a colour of its own (${[...new Set(found)].join(', ')}). Colours belong to theme.css.`);
}

// ---------- 2. every name that is used exists ----------

const set = new Set(sheets.flatMap((file) => [...bare(read(file)).matchAll(/(--[a-zA-Z0-9-]+)\s*:/g)].map((m) => m[1])));
const code = walk('src').filter((f) => /\.tsx?$/.test(f)).map(read).join('\n');
/** Names of the chord chart of the earlier piano app (.piano-chart in piano.css). No page draws that chart any more. */
const LEFT_OVER = ['--rows', '--long'];
need(!code.includes('piano-chart'), 'No page draws .piano-chart. If one does again, --rows and --long must be set for it.');
for (const file of sheets) {
  for (const [, name, rest] of bare(read(file)).matchAll(/var\(\s*(--[a-zA-Z0-9-]+)\s*([,)])/g)) {
    if (rest === ',' || set.has(name) || LEFT_OVER.includes(name) || code.includes(`'${name}'`) || code.includes(`"${name}"`)) continue;
    need(false, `${file} uses ${name}, which no stylesheet and no code sets`);
  }
}
for (const name of Object.keys(names(LISTS[1]))) need(name in dark, `${name} stands only in the list of the light look`);

// ---------- 3. brass is "start" and "now", nothing else ----------

/** Every rule that may use brass, and what it shows. A new one has to be added here on purpose. */
const BRASS = {
  // start: the one large button of a page, and the count before the music
  '.bp-main': 'start', '.app .bp-main, .app .bp-go': 'start', '.bp-go': 'start', '.p-stand .piano-foot button.piano-go': 'start',
  '.count-in.last b.on': 'start', '.ls-under .count-in.last b.on': 'start', '.bp-count .count-in.last b.on': 'start', '.ls-clock.soon b': 'start',
  // now: the place in the music that sounds
  '.tab .disc': 'now', '.tab .lit .fret': 'now', '.tab .lit .extra .fret': 'now', '.tab .lit .word': 'now', '.bar.here > .paper': 'now', '.bar.here > .topline': 'now', '.bar.looped.here > .paper': 'now',
  '.chart .bar.here > .paper.box': 'now', '.arrow.lit path': 'now', '.arrow.lit .bass': 'now', '.arrow.lit .count': 'now', '.staffbar.here': 'now', '.barmap .here i': 'now', '.bp-chords .bar.here': 'now',
  '.bp-hands .count.lit': 'now', '.bp-thread > .here': 'now', '.strings .on': 'now', '.strings .on i': 'now', '.ls-beats .on': 'now', '.ls-strum > .here': 'now', '.ls-cover .here': 'now',
  // now: where the fingers are
  '.neck .dot circle': 'now', '.neck .dot text': 'now',
  // now: the step and the part of the road the player is on
  '.bp-stages .now i': 'now', '.weeks .now i': 'now', '.ls-road .here': 'now', '.ls-road .here i': 'now', '.ls-five .now': 'now',
  // the one exception: the "AI" of the name
  '.wordmark b': 'name',
};
/** A name of the lists that is brass without saying so: it takes its value from a brass name, or it has the colour of one. */
const brassName = (name) => /^--(accent|on-accent|brass)/.test(name);
const sameColour = (a, b) => { const [x, y] = [rgb(a), rgb(b)]; return Boolean(x && y) && [0, 1, 2].every((i) => x[i] === y[i]); };
/** Names that have the colour of brass and mean something else, each with its reason. */
const BRASS_BY_ANOTHER_NAME = {
  '--here': 'the ground of the bar that is played: "now"',
  '--art-pick': 'in a drawing the pick has the colour of a pick. It is a thing, not a sign',
};
const hidden = new Set();
for (const list of LISTS.map(names)) {
  const brassValues = Object.entries(list).filter(([name, value]) => brassName(name) && rgb(value)).map(([, value]) => value);
  for (const [name, value] of Object.entries(list)) {
    if (brassName(name)) continue;
    if (/var\(\s*--(accent|on-accent|brass)/.test(value) || brassValues.some((brass) => sameColour(brass, value))) hidden.add(name);
  }
}
for (const name of hidden) need(name in BRASS_BY_ANOTHER_NAME, `theme.css: ${name} is brass under another name. Brass only means "start" and "now"; use a brass name, or add this one to the list in tools/tests/look.mjs with its reason.`);
for (const name of Object.keys(BRASS_BY_ANOTHER_NAME)) need(hidden.has(name), `The list of names that have the colour of brass holds ${name}, which is no longer brass`);
const used = new Set();
for (const file of sheets) {
  for (const rule of rulesOf(read(file))) {
    if (!/var\(\s*--(accent|on-accent|brass)/.test(rule.text) || (file === THEME && LISTS.includes(rule.selector))) continue;
    used.add(rule.selector);
    need(rule.selector in BRASS, `${file}:${rule.line}: "${rule.selector}" uses brass. Brass only means "start" and "now"; if this is one of them, add it to the list in tools/tests/look.mjs.`);
  }
}
for (const selector of Object.keys(BRASS)) need(used.has(selector), `The list of brass names "${selector}", which no stylesheet has any more`);
// Blue and rose are the two hands. Outside the piano's own stylesheets only these rules take them. "Repeat" does not:
// its bars and its chosen plate are ink.
const HANDS = {
  '.staves .lit': 'right', '.staves .lit path, .staves .lit ellipse': 'right', '.staves .lit .abcjs-lyric, .staves .lit .abcjs-lyric tspan': 'right',
  '.staves .lit.left path, .staves .lit.left text, .staves .lit.left tspan': 'left', '.staves .lit.left path, .staves .lit.left ellipse': 'left',
  '.keys .white.next.r .ring': 'right', '.keys .white.next.l .ring': 'left', '.keys .black.next.r .ring': 'right', '.keys .black.next.l .ring': 'left',
  '.keys .white.on.r.soft rect': 'right', '.keys .white.on.l.soft rect': 'left', '.keys .black.on.r.soft rect': 'right', '.keys .black.on.l.soft rect': 'left',
  '.keys .on.r text': 'right', '.keys .on.l text': 'left', '.keys .on.r rect': 'right', '.keys .on.l rect': 'left', '.bp-hands .r': 'right', '.bp-hands .l': 'left',
  // The one second meaning, and only at the guitar, which has no colours of hands: in a tune with its chords the numbers
  // of the chord are blue, the tune is ink. They have the same size, so only a colour can tell them apart from the stand.
  '.tab .extra .fret': 'the chord under a tune at the guitar',
};
const handed = new Set();
for (const file of sheets) {
  const piano = /^src\/(piano|lessons\/piano)\//.test(file.split(path.sep).join('/'));
  for (const rule of rulesOf(read(file))) {
    if (!/var\(\s*--(p-)?(on-)?(right|left)\b/.test(rule.text)) continue;
    need(!/loop|repeat/i.test(rule.selector), `${file}:${rule.line}: "${rule.selector}" shows "Repeat" in the colour of a hand. Blue and rose mean the hands only.`);
    if (piano) continue;
    handed.add(rule.selector);
    need(rule.selector in HANDS, `${file}:${rule.line}: "${rule.selector}" uses the colour of a hand. Blue and rose mean the hands only; if this is a hand, add it to the list in tools/tests/look.mjs.`);
  }
}
for (const selector of Object.keys(HANDS)) need(handed.has(selector), `The list of hand colours names "${selector}", which no stylesheet has any more`);
need(!/className="blue"/.test(read('src/stand/Stage.tsx')), 'Stage.tsx: a chosen range of "Repeat" is a plate of ink like every other choice, not a blue one');
// The ring of the keyboard borrows no colour that has a meaning: not through a name and not through its value.
for (const [look, list] of [['dark', dark], ['light', light]]) for (const meaning of ['right', 'left', 'accent', 'accent-text', 'good', 'bad']) need(!sameColour(list['--focus'], list[`--${meaning}`]), `${look}: --focus has the colour of --${meaning}. The ring of the keyboard is ink.`);
for (const file of sheets) for (const rule of rulesOf(read(file))) if (/:focus/.test(rule.selector) && /outline\s*:/.test(rule.text)) need(/var\(--(focus|p-ink)\)/.test(rule.text) && !/--(right|left|accent|good|bad)/.test(rule.text), `${file}:${rule.line}: the ring of "${rule.selector}" takes --focus, not the colour of a hand or brass`);

// ---------- 4. every colour can be read ----------

/** What must be read or seen: a colour, its ground (a name, or one name laid over another), and the least contrast. */
const PAIRS = [
  ...['ink', 'soft', 'muted', 'faint', 'accent-text', 'good', 'bad'].flatMap((name) => [[name, 'bg', 4.5], [name, 'panel', 4.5]]),
  ['ink', 'raised', 4.5], ['muted', 'raised', 4.5], ['bg', 'ink', 4.5], ['on-accent', 'accent', 4.5], ['on-accent', 'accent-face', 4.5], ['on-right', 'right', 4.5], ['on-left', 'left', 4.5], ['key-ink', 'on-wood', 4.5], ['key-ink', 'board-key', 4.5],
  ['accent', 'bg', 3], ['accent', 'panel', 3], ['right', 'bg', 3], ['right', 'panel', 3], ['left', 'bg', 3], ['left', 'panel', 3], ['staff', 'bg', 3], ['focus', 'bg', 3], ['focus', 'panel', 3], ['on-wood', 'wood', 4.5], ['on-wood-faint', 'wood', 4.5],
  ['string', 'bg', 2], ['line2', 'bg', 1.6], ['key-edge', 'key', 1.3], ['key-black', 'key', 7], ['board-black', 'board-key', 7],
  // a note that sounds, in the colour of its hand, on the bar that is played
  ['right', 'here over bg', 4.5], ['left', 'here over bg', 4.5], ['ink', 'here over bg', 4.5], ['ink', 'accent-soft over bg', 4.5],
  // and that bar against the page: "now" is seen on the staff as well, not only by the brass line on top of it
  ['here over bg', 'bg', 1.2],
  // the blocks of a rhythm to choose, in their row
  ['staff', 'panel', 3],
  // the same on the bars that "Repeat" goes round, and those bars against the page
  ['right', 'loop over bg', 4.5], ['left', 'loop over bg', 4.5], ['ink', 'loop over bg', 4.5], ['loop over bg', 'bg', 1.12], ['loop over panel', 'panel', 1.1],
  // a drawing: its green and red words on the felt, and the edge of felt under a green or red mark on everything pale
  // a mark may lie on (the top of a guitar, skin, a shirt)
  ['art-good', 'art-bg', 4.5], ['art-bad', 'art-bg', 4.5], ['art-good', 'art-dark', 4.5], ['art-bad', 'art-dark', 4.5],
  ['art-wood-pale', 'art-dark', 3], ['art-skin', 'art-dark', 3], ['art-skin-shade', 'art-dark', 3], ['art-shirt', 'art-dark', 3],
];
/** The one pair that is known to be weak: a white key on the pale page is held by its edge (--key-edge), not by its face. */
const WEAK = { light: [['key', 'bg', 3]] };
for (const [look, list] of [['dark', dark], ['light', light]]) {
  const colour = (name) => { const [top, ground] = name.split(' over '); const c = rgb(list[`--${top}`]); return c && ground ? over(c, rgb(list[`--${ground}`])) : c; };
  for (const [a, b, least] of [...PAIRS, ['key', 'bg', 3]]) {
    const [ca, cb] = [colour(a), colour(b)];
    if (!need(ca && cb, `${look}: --${a} and --${b} are colours of the look`)) continue;
    const known = (WEAK[look] ?? []).some(([x, y]) => x === a && y === b);
    const is = ratio(ca, cb);
    if (known) need(is < least, `${look}: --${a} on --${b} is no longer weak (${is.toFixed(2)}). Take it out of the list of known weak pairs.`);
    else need(is >= least, `${look}: --${a} on --${b} is ${is.toFixed(2)} to 1 and needs ${least}`);
  }
  // A finger on a button must show: on paper, on a card and on a button of ink.
  for (const ground of ['bg', 'panel', 'raised', 'ink']) { const g = rgb(list[`--${ground}`]); const is = ratio(over(rgb(list['--press']), g), g); need(is >= 1.12, `${look}: a pressed button on --${ground} differs by ${is.toFixed(2)} to 1 and needs 1.12`); }
}

// The ring round a key that comes next is a mix of the hand and the ink of the keys. It is seen on a white key and on a black one.
for (const [kind, ground, ink] of [['white', 'key', 'key-ink'], ['black', 'key-black', 'key']]) for (const [hand, name] of [['r', 'right'], ['l', 'left']]) {
  const rule = rulesOf(theme).find(({ selector }) => selector === `.keys .${kind}.next.${hand} .ring`);
  const share = Number(new RegExp(`color-mix\\(in srgb, var\\(--${name}\\) (\\d+)%, var\\(--${ink}\\)\\)`).exec(rule?.text ?? '')?.[1]) / 100;
  for (const [look, list] of [['dark', dark], ['light', light]]) {
    const [a, b, g] = [name, ink, ground].map((x) => rgb(list[`--${x}`]));
    const is = ratio([0, 1, 2].map((i) => a[i] * share + b[i] * (1 - share)), g);
    need(is >= 3, `${look}: the ring of the ${name} hand on a ${kind} key is ${is.toFixed(2)} to 1 and needs 3`);
  }
}

// A stroke that passes the strings is fainter than one that is played softly, and still seen from the stand.
{
  const opacityOf = (selector) => Number(/opacity:\s*([\d.]+)/.exec(rulesOf(theme).find((rule) => rule.selector === selector)?.text ?? '')?.[1]);
  const [miss, soft] = [opacityOf('.arrow.miss path'), opacityOf('.arrow.soft path')];
  need(miss > 0 && miss < soft, `A stroke that passes the strings (.arrow.miss path, opacity ${miss}) is fainter than a soft one (${soft})`);
  for (const [look, list] of [['dark', dark], ['light', light]]) {
    const bg = rgb(list['--bg']);
    const is = ratio(over([...rgb(list['--soft']).slice(0, 3), miss], bg), bg);
    need(is >= 1.9, `${look}: a stroke that passes the strings stands ${is.toFixed(2)} to 1 on the page and needs 1.9`);
  }
  // The strip of felt over the keys is drawn outside their box. Under a chord name it gets that room.
  const strip = Number(/box-shadow:\s*0 -(\d+)px 0 var\(--felt\)/.exec(rulesOf(theme).find((rule) => rule.selector === '.keys')?.text ?? '')?.[1]);
  const room = Number(/margin-top:\s*(\d+)px/.exec(rulesOf(theme).find((rule) => rule.selector === '.bp-chords:not(.beside) .bp-chord > .keys')?.text ?? '')?.[1]);
  need(strip > 0 && room >= strip, `The strip of felt over the keys of a chord chart is ${strip} px high and has ${room} px of room under the chord name`);
}

// Colours with a meaning stay apart, also for eyes that see red or green weakly (Machado, Oliveira and Fernandes 2009,
// full strength; the distance is measured in Lab, and 20 is the aim).
const SIM = {
  'green-weak': [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]],
  'red-weak': [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
};
const seenBy = (c, eyes) => { const l = c.slice(0, 3).map(lin); return SIM[eyes].map((row) => Math.max(0, Math.min(1, row[0] * l[0] + row[1] * l[1] + row[2] * l[2]))).map((x) => 255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)); };
const lab = (c) => {
  const [r, g, b] = c.slice(0, 3).map(lin);
  const [x, y, z] = [(0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047, 0.2126 * r + 0.7152 * g + 0.0722 * b, (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883];
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
};
const distance = (a, b) => Math.hypot(...lab(a).map((value, i) => value - lab(b)[i]));
const apart = (a, b) => ({ usual: distance(a, b), 'green-weak': distance(seenBy(a, 'green-weak'), seenBy(b, 'green-weak')), 'red-weak': distance(seenBy(a, 'red-weak'), seenBy(b, 'red-weak')) });
const APART = [
  // the two hands, brass, and plain ink
  ['right', 'left', 20], ['right', 'accent', 20], ['left', 'accent', 20], ['right', 'ink', 20], ['left', 'ink', 20], ['accent', 'ink', 20],
  // right and wrong, in the app and in the drawings
  ['good', 'bad', 20], ['art-good', 'art-bad', 20],
  // a key that is lit in the colour of a hand, beside a plain key
  ['right', 'key', 20], ['left', 'key', 20], ['right', 'board-key', 20], ['left', 'board-key', 20],
  // the block of a rhythm that sounds, beside the others
  ['right', 'staff', 20],
];
/** Known to be weak, with the least it may be. In the dark look the rose of the left hand on the cream key of the large
 * keyboard is 16 apart for green-weak eyes. The key is also darker than its neighbours and carries the number of the
 * finger. The colour is the one the look was chosen with; it must not get weaker. */
const WEAK_APART = { dark: [['left', 'board-key', 15.5]] };
for (const [look, list] of [['dark', dark], ['light', light]]) {
  for (const [a, b, least] of APART) {
    const [ca, cb] = [rgb(list[`--${a}`]), rgb(list[`--${b}`])];
    if (!need(ca && cb, `${look}: --${a} and --${b} are colours of the look`)) continue;
    const all = apart(ca, cb);
    const [eyes, is] = Object.entries(all).sort((x, y) => x[1] - y[1])[0];
    const known = (WEAK_APART[look] ?? []).find(([x, y]) => x === a && y === b);
    if (known) need(is < least && is >= known[2], is >= least ? `${look}: --${a} and --${b} are no longer weak (${is.toFixed(1)}). Take them out of the list of known weak pairs.` : `${look}: --${a} and --${b} are ${is.toFixed(1)} apart for ${eyes} eyes. That pair is known to be weak, but ${known[2]} is the least.`);
    else need(is >= least, `${look}: --${a} and --${b} are only ${is.toFixed(1)} apart for ${eyes} eyes and need ${least}`);
  }
  // The edge under a green or red mark of a drawing is the felt itself, so that it is seen only where it is needed.
  need(list['--art-dark'] === list['--art-bg'], `${look}: --art-dark (${list['--art-dark']}) is the colour of the felt, --art-bg (${list['--art-bg']})`);
}

// ---------- 5. the grounds outside the stylesheet ----------

const html = read('index.html');
const manifest = JSON.parse(read('public/manifest.webmanifest'));
need(new RegExp(`<meta name="theme-color" content="${dark['--bg']}">`).test(html), `index.html: theme-color is the dark ground ${dark['--bg']}`);
need(html.includes(`html { background: ${dark['--bg']}; } html[data-look='light'] { background: ${light['--bg']}; }`), 'index.html: the ground before the stylesheet is --bg of both looks');
need(read('public/look.js').includes(`.content = '${light['--bg']}'`), `look.js: in the light look theme-color is the light ground ${light['--bg']}`);
need(manifest.background_color === dark['--bg'] && manifest.theme_color === dark['--bg'], `manifest: both colours are the dark ground ${dark['--bg']}`);

// ---------- 6. the display face: its cut, its file, its licence ----------

const starRule = rulesOf(theme).find((rule) => rule.selector === '*' && /font-variation-settings/.test(rule.text));
need(starRule && /font-variation-settings:\s*var\(--cut\)\s*!important/.test(starRule.text), 'theme.css sets the cut of the display face for every sign');
need((bare(sheets.map(read).join('\n')).match(/!important/g) ?? []).length === 2, 'Only two rules are "!important": the cut of the display face and [hidden]');
need(dark['--cut-title'] === "'opsz' 24" && dark['--cut-music'] === "'opsz' 12", 'Headlines take the cut for 24 points, chord names the sturdy cut for 12');
const fit = read('src/stand/fit.ts');
need(/const PEN = 12;/.test(fit) && /pen\.font = `700 \$\{PEN\}px "Literata"`/.test(fit), 'fit.ts measures chord names at 12 pixels, where a canvas takes the cut they are drawn in');
const pkg = JSON.parse(read('package.json'));
const lock = JSON.parse(read('package-lock.json'));
const faces = [...bare(sheets.map(read).join('\n')).matchAll(/url\('(@fontsource[^/]*\/[^/]+)\/files\/([^']+)'\)/g)].map(([, name, file]) => ({ name, file }));
const fontPackages = Object.keys(pkg.dependencies).filter((name) => name.startsWith('@fontsource'));
for (const { name, file } of faces) {
  need(name in pkg.dependencies, `${name} is loaded by a stylesheet and is a dependency`);
  need(lock.packages[`node_modules/${name}`]?.version && lock.packages[''].dependencies?.[name] === pkg.dependencies[name], `${name} stands in package-lock.json as in package.json`);
  need(fs.existsSync(path.join(app, 'node_modules', name, 'files', file)), `${name} has the file ${file}`);
}
for (const name of fontPackages) need(faces.some((face) => face.name === name), `${name} is a dependency, so the app loads it (a font only the drafts use belongs to devDependencies)`);
need(new Set(faces.map((f) => f.file)).size === faces.length, 'No font file is loaded twice');

// ---------- 7. a button under a finger ----------

const active = sheets.flatMap((file) => rulesOf(read(file)).filter((rule) => /:active/.test(rule.selector)).map((rule) => ({ file, ...rule })));
need(active.length >= 3 && active.every((rule) => rule.file === THEME), `Pressed buttons are described once, at the end of theme.css${active.filter((r) => r.file !== THEME).map((r) => ` (not in ${r.file}:${r.line})`).join('')}`);
const PLATES = '.bp-main, .bp-go, .piano-go';
const isPlateRule = (rule) => rule.selector.startsWith(`:is(${PLATES}):active:not(`) && !/::after|:focus-visible\)?:active|^:is\([^)]*\):focus-visible/.test(rule.selector);
const plate = active.find((rule) => isPlateRule(rule) && !rule.around.length);
const fill = active.find((rule) => /^:is\(button, select, a, label/.test(rule.selector) && /var\(--press\)/.test(rule.text));
need(plate && /transform:\s*translateY\(2px\)/.test(plate.text), 'A plate of brass goes down by two pixels');
// Under a finger most of a plate is covered, so it must turn clearly darker too.
need(plate && Number(/filter:\s*brightness\(([\d.]+)\)/.exec(plate.text)?.[1]) <= 0.92, 'A plate of brass that is held turns at least 8 % darker');
need(fill, 'Every other button, link and file label takes the quiet fill --press');
need(active.some((rule) => rule.around.some((a) => /prefers-reduced-motion:\s*reduce/.test(a)) && isPlateRule(rule) && /transform:\s*none/.test(rule.text) && /clip-path:\s*none/.test(rule.text)), 'With "Reduce Motion" a plate does not move and is not cut');
// The foot of a plate stays where it is. It is cut with the corner of that plate, which each plate names once.
need(plate && /clip-path:\s*inset\(-2px 0 2px round var\(--plate\)\)/.test(plate.text), 'The foot of a pressed plate is cut off with the corner of that plate, --plate');
const cornered = sheets.flatMap((file) => rulesOf(read(file)).filter((rule) => /--plate\s*:/.test(rule.text)).map((rule) => ({ file, ...rule })));
need(cornered.length === 3 && cornered.every((rule) => /border-radius:\s*var\(--plate\)/.test(rule.text)) && ['.bp-main', '.bp-go', '.p-stand .piano-foot button.piano-go'].every((selector) => cornered.some((rule) => rule.selector === selector)), `Each of the three plates names its corner once (--plate) and takes its corner from that name (${cornered.map((rule) => rule.selector).join(' | ')})`);
// The two pixels a pressed plate leaves at its top stay part of the button, or a tap on its very edge would be lost.
const strip = active.find((rule) => /::after$/.test(rule.selector));
need(strip && strip.selector.startsWith(`:is(${PLATES}):active:not(`) && /position:\s*absolute/.test(strip.text) && /bottom:\s*100%/.test(strip.text) && /height:\s*2px/.test(strip.text) && /left:\s*0/.test(strip.text) && /right:\s*0/.test(strip.text), 'The two pixels a pressed plate leaves at its top stay part of the button (::after)');
need(plate && /clip-path:\s*inset\(-2px /.test(plate.text), 'The cut of a pressed plate leaves those two pixels in');
// The strip is the one rule that may name a place and a size: it is taken out of the flow and moves nothing.
const LAYOUT = /(^|[;\s])(width|height|margin|padding|border(-width)?|top|left|right|bottom|font(-size)?|line-height|inset|display|position|content)\s*:/;
need(active.every((rule) => rule === strip || !LAYOUT.test(rule.text)), 'A pressed button changes nothing that could move its neighbours');
need(!strip || [...strip.text.matchAll(/([a-z-]+)\s*:/g)].every(([, name]) => ['content', 'position', 'left', 'right', 'bottom', 'height'].includes(name)), 'The strip over a pressed plate holds nothing but its place');
need(active.every((rule) => !/scale|rotate|translateX|translate\(/.test(rule.text)), 'A pressed button does not grow or turn');
// What answers, answers in time. Both resting rules weigh nothing, so the later one decides: the plate's has to be the later.
need(dark['--down'] === '80ms' && dark['--up'] === '120ms', 'A button goes down in 80 ms and comes back in 120 ms');
const resting = rulesOf(theme).filter((rule) => /^:where\(/.test(rule.selector) && /transition\s*:/.test(rule.text));
const everyButton = resting.findIndex((rule) => rule.selector === ':where(:is(button, select, a, label):not(.staffbar, .piano-bar))' && /transition:\s*box-shadow var\(--up\) ease-out\s*;/.test(rule.text));
const everyPlate = resting.findIndex((rule) => rule.selector === `:where(${PLATES})` && ['transform', 'clip-path', 'filter', 'box-shadow'].every((what) => new RegExp(`${what} var\\(--up\\) ease-out`).test(rule.text)));
need(everyButton >= 0, 'At rest every button but the music itself lets its fill go in 120 ms. A bar of the music is left out: its brass line jumps from bar to bar');
need(everyPlate > everyButton, 'The resting rule of the plate names transform, clip-path, filter and box-shadow and stands below the rule for every button, or its 80 and 120 ms never run');
need(rulesOf(theme).some((rule) => rule.selector === `:where(${PLATES}):not(:focus-visible)` && /clip-path:\s*inset\(-1px round calc\(var\(--plate\) \+ 1px\)\)/.test(rule.text) && rule.around.some((a) => /prefers-reduced-motion:\s*no-preference/.test(a))), 'At rest a plate is cut one pixel outside its edge, so that the cut can slide with the plate and its foot does not hop');
need(plate && /transition-duration:\s*var\(--down\)/.test(plate.text) && fill && /transition:\s*box-shadow var\(--down\) ease-out\s*;/.test(fill.text), 'A pressed plate and a pressed button go down in --down');
// Nothing waits: a transition names one time only, and no rule sets a delay.
const press = bare(theme).slice(bare(theme).indexOf(':where(:is(button, select, a, label)'));
need(press.length > 500 && !/transition-delay/.test(bare(sheets.map(read).join('\n'))) && [...press.matchAll(/transition:\s*([^;]+);/g)].every(([, value]) => value.split(',').every((one) => /^\s*[a-z-]+ var\(--(up|down)\) ease-out\s*$/.test(one))), 'No answer to the finger waits: every transition there has one time, --up or --down, and no delay');
// A button that still ignores the second tap of a double tap does not look pressed either.
need(plate?.selector.includes('[data-wait] *') && fill?.selector.includes('[data-wait] *') && strip?.selector.includes('[data-wait] *'), 'A button inside [data-wait] does not answer the finger');
need(/data-wait=\{wait \? '' : undefined\}/.test(read('src/shell/Road.tsx')) && /data-wait=\{settled === scene \? undefined : ''\}/.test(read('src/piano/FixBar.tsx')), 'The Road and "Fix bar" mark their buttons with data-wait while a second quick tap is ignored');
// The music, and the buttons that answer in their own way, stay out of the fill.
need(fill && ['.bp-main:not(.done)', '.bp-go', '.piano-go', '.staffbar', '.piano-bar', '.bp-pause', '.page-picture', '.rv-pages button', ':disabled'].every((one) => fill.selector.slice(fill.selector.indexOf(':not(')).includes(one)) && fill.selector.slice(fill.selector.indexOf(':not(')).split(',').length === 10, 'The fill leaves out what is switched off, the plates, the music, "Pause" and the pictures of a page, and nothing else');
need(active.some((rule) => rule.selector === ':is(button.page-picture, .rv-pages button):active' && /filter:\s*brightness\(0\.9\)/.test(rule.text)), 'A button that is a picture of a page turns darker: on "Your pages" and on "Check the song"');
need(/addEventListener\('touchstart', \(\) => \{\}, \{ passive: true \}\)/.test(read('src/main.tsx')), 'main.tsx listens for touches, so that Safari shows a button as pressed');

// A switched-off plate has one rule, not two that must be kept alike. Play is never switched off and has none.
const off = sheets.flatMap((file) => rulesOf(read(file)).filter((rule) => /\.bp-(main|go)\b[^,]*:disabled|:is\([^)]*\.bp-(main|go)[^)]*\):disabled/.test(rule.selector) && !/:active/.test(rule.selector)).map((rule) => `${file}: ${rule.selector}`));
need(off.length === 1 && off[0].endsWith(': .app .bp-main:disabled'), `One rule shows a switched-off main button (.app .bp-main:disabled in pages.css). Found: ${off.join(' | ') || 'none'}`);
need(!/className=[^>]*bp-go[^>]*disabled/.test(read('src/stand/Stage.tsx')), 'Play (.bp-go) can now be switched off: give it the look of a switched-off plate in pages.css');

// ---------- 8. words that name a colour ----------

// The look has changed its colours before. A text may only name a colour that is true in the dark and in the light look.
const GONE = /\b(amber|violet|orange|purple|gr[ae]y|yellow|golden?)\b/i;
for (const file of [...walk('src').filter((f) => /\.(ts|tsx|css|json)$/.test(f)), 'index.html']) {
  read(file).split('\n').forEach((line, i) => { const word = GONE.exec(line)?.[0]; need(!word, `${file}:${i + 1} names the colour "${word}", which the look does not have`); });
}

// The count before the music is named by its order ("the last count"), never by how light it is: the last count is
// brass, which is darker than ink in the dark look and lighter than ink in the light look. And at a slow speed there
// is only one count.
const BY_ITS_LOOK = /\b(bright|brighter|pale|dark|light)\s+count\b|\bcounts?\b[^.]*\b(the bright one|time bright)\b/i;
// "Red" means wrong. The colour of the left hand is "rose" and nothing else.
const RED_HAND = /\brose-red\b|\bred hand\b/i;
for (const file of walk('src').filter((f) => /\.(ts|tsx|json)$/.test(f))) {
  read(file).split('\n').forEach((line, i) => {
    need(!BY_ITS_LOOK.test(line), `${file}:${i + 1} names a count by its look ("${BY_ITS_LOOK.exec(line)?.[0]}"). Say which count it is: "the last count".`);
    need(!RED_HAND.test(line), `${file}:${i + 1} calls the colour of the left hand "${RED_HAND.exec(line)?.[0]}". It is "rose": red means wrong.`);
  });
}

// ---------- a page with a stylesheet of its own ----------

// All stylesheets are loaded on every page. So a rule in the sheet of one page begins with a class that no other page has:
// a plain ".weeks" of "So far" once drew its line through the settings, and a ".bp-way button" took the bar off a session.
/** Every word that a file gives to className, also inside a condition. */
const classesIn = (file) => {
  const text = read(file);
  const words = new Set();
  for (const { index } of text.matchAll(/className=["{]/g)) {
    let at = index + 'className='.length;
    if (text[at] === '"') { for (const word of text.slice(at + 1, text.indexOf('"', at + 1)).split(/\s+/)) words.add(word); continue; }
    const start = at;
    for (let depth = 0; at < text.length; at += 1) { if (text[at] === '{') depth += 1; if (text[at] === '}') { depth -= 1; if (!depth) break; } }
    for (const [word] of text.slice(start, at).matchAll(/[A-Za-z][\w-]*/g)) words.add(word);
  }
  return words;
};
const OWN = { 'src/shell/read.css': ['src/shell/Read.tsx'], 'src/shell/sofar.css': ['src/shell/SoFar.tsx'], 'src/lessons/views/quiz.css': ['src/lessons/views/Quiz.tsx', 'src/shell/Ticks.tsx'] };
const pages = walk('src').filter((file) => file.endsWith('.tsx'));
for (const [sheet, own] of Object.entries(OWN)) {
  need(own.every((file) => pages.includes(file)), `${sheet} belongs to a page that is not there`);
  const others = pages.filter((file) => !own.includes(file)).map((file) => [file, classesIn(file)]);
  for (const { selector, line } of rulesOf(read(sheet))) {
    for (const one of selector.split(/,(?![^(]*\))/).map((s) => s.trim())) {
      const first = [...one.split(/[\s>+~]/)[0].matchAll(/\.([\w-]+)/g)].map(([, name]) => name);
      const strange = others.find(([, words]) => first.every((name) => words.has(name)))?.[0];
      need(!strange, `${sheet}:${line} "${one}" also reaches ${strange}`);
    }
  }
}

console.log(problems.length ? `PROBLEMS:\n${problems.join('\n')}` : 'no problems');
process.exit(problems.length ? 1 : 0);
