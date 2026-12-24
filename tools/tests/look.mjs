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
  const found = (text.match(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?=['"`;, )])|\b(?:rgba?|hsla?)\(/g) ?? []).filter((value) => !(CODE_ALLOWED[file] ?? []).includes(value));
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
  '.bp-hands .count.lit': 'now', '.bp-thread > .here': 'now', '.bp-shapes .due': 'now', '.strings .on': 'now', '.strings .on i': 'now', '.ls-beats .on': 'now', '.ls-strum > .here': 'now', '.ls-cover .here': 'now',
  // now: where the fingers are, and where they go next
  '.neck .dot circle': 'now', '.neck .dot text': 'now', '.neck .dot.next circle': 'now', '.bp-fingers .neck .dot.next circle': 'now',
  // now: the step and the part of the road the player is on
  '.bp-stages .now i': 'now', '.ls-road .here': 'now', '.ls-road .here i': 'now', '.ls-five .now': 'now',
  // the one exception: the "AI" of the name
  '.wordmark b': 'name',
};
const used = new Set();
for (const file of sheets) {
  for (const rule of rulesOf(read(file))) {
    if (!/var\(\s*--(accent|on-accent|brass)/.test(rule.text) || (file === THEME && LISTS.includes(rule.selector))) continue;
    used.add(rule.selector);
    need(rule.selector in BRASS, `${file}:${rule.line}: "${rule.selector}" uses brass. Brass only means "start" and "now"; if this is one of them, add it to the list in tools/tests/look.mjs.`);
  }
}
for (const selector of Object.keys(BRASS)) need(used.has(selector), `The list of brass names "${selector}", which no stylesheet has any more`);
// The ring of the keyboard borrows no colour that has a meaning.
for (const file of sheets) for (const rule of rulesOf(read(file))) if (/:focus/.test(rule.selector) && /outline\s*:/.test(rule.text)) need(/var\(--(focus|p-ink)\)/.test(rule.text) && !/--(right|left|accent|good|bad)/.test(rule.text), `${file}:${rule.line}: the ring of "${rule.selector}" takes --focus, not the colour of a hand or brass`);

// ---------- 4. every colour can be read ----------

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
/** What must be read or seen: a colour, its ground (a name, or one name laid over another), and the least contrast. */
const PAIRS = [
  ...['ink', 'soft', 'muted', 'faint', 'accent-text', 'good', 'bad'].flatMap((name) => [[name, 'bg', 4.5], [name, 'panel', 4.5]]),
  ['ink', 'raised', 4.5], ['muted', 'raised', 4.5], ['bg', 'ink', 4.5], ['on-accent', 'accent', 4.5], ['on-accent', 'accent-face', 4.5], ['on-right', 'right', 4.5], ['on-left', 'left', 4.5], ['key-ink', 'on-wood', 4.5], ['key-ink', 'board-key', 4.5],
  ['accent', 'bg', 3], ['accent', 'panel', 3], ['right', 'bg', 3], ['right', 'panel', 3], ['left', 'bg', 3], ['left', 'panel', 3], ['staff', 'bg', 3], ['focus', 'bg', 3], ['focus', 'panel', 3], ['on-wood', 'wood', 3],
  ['string', 'bg', 2], ['line2', 'bg', 1.6], ['key-edge', 'key', 1.3], ['key-black', 'key', 7], ['board-black', 'board-key', 7],
  // a note that sounds, in the colour of its hand, on the bar that is played
  ['right', 'here over bg', 4.5], ['left', 'here over bg', 4.5], ['ink', 'here over bg', 4.5], ['ink', 'accent-soft over bg', 4.5],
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
need(active.some((rule) => /\.bp-main, \.bp-go, \.piano-go/.test(rule.selector) && /transform:\s*translateY\(2px\)/.test(rule.text) && !rule.around.length), 'A plate of brass goes down by two pixels');
need(active.some((rule) => /^:is\(button, select, a, label/.test(rule.selector) && /var\(--press\)/.test(rule.text)), 'Every other button, link and file label takes the quiet fill --press');
need(active.some((rule) => rule.around.some((a) => /prefers-reduced-motion:\s*reduce/.test(a)) && /transform:\s*none/.test(rule.text)), 'With "Reduce Motion" a plate does not move');
need(active.every((rule) => !/(^|[;\s])(width|height|margin|padding|border(-width)?|top|left|right|bottom|font(-size)?|line-height)\s*:/.test(rule.text)), 'A pressed button changes nothing that could move its neighbours');
need(dark['--down'] === '80ms' && dark['--up'] === '120ms', 'A button goes down in 80 ms and comes back in 120 ms');
need(/addEventListener\('touchstart', \(\) => \{\}, \{ passive: true \}\)/.test(read('src/main.tsx')), 'main.tsx listens for touches, so that Safari shows a button as pressed');

// ---------- 8. words that name a colour ----------

// The look has changed its colours before. A text may only name a colour that is true in the dark and in the light look.
const GONE = /\b(amber|violet|orange|purple|gr[ae]y|yellow|golden?)\b/i;
for (const file of [...walk('src').filter((f) => /\.(ts|tsx|css|json)$/.test(f)), 'index.html']) {
  read(file).split('\n').forEach((line, i) => { const word = GONE.exec(line)?.[0]; need(!word, `${file}:${i + 1} names the colour "${word}", which the look does not have`); });
}

console.log(problems.length ? `PROBLEMS:\n${problems.join('\n')}` : 'no problems');
process.exit(problems.length ? 1 : 0);
