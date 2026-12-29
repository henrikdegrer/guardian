// Works out every page of tab without a browser: each song with a tune, on all levels, at four sizes of the iPad, on the stand,
// with the neck below it, one step smaller, and in the full screen without the neck and with it. The numbers and words are large
// enough to read; a rest at the start of a bar can be seen; the name of a second chord stands over its beat and ends inside its
// bar; and a word or a count keeps clear of a number on the lowest string. Songs of one's own with odd bars are drawn as well.
//   node tools/tests/tab.mjs
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const nothing = () => {};
globalThis.FontFace = class { load() { return Promise.resolve(this); } };
globalThis.document = { hidden: false, addEventListener: nothing, fonts: { add: nothing, ready: Promise.resolve() } };
globalThis.window = { localStorage: { getItem: () => null, setItem: nothing, removeItem: nothing }, addEventListener: nothing, dispatchEvent: nothing, setInterval, clearInterval };
const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../app');
const need = createRequire(path.join(app, 'package.json'));
const { runnerImport } = await import(pathToFileURL(need.resolve('vite')).href);
/** Styles, letters and the library that draws staves are of no use here. */
const without = {
  name: 'without', enforce: 'pre',
  resolveId: (id) => (/\.(css|woff2)(\?.*)?$/.test(id) ? '\0empty' : undefined),
  load: (id) => (id === '\0empty' ? 'export default "";' : undefined),
  transform: (code) => code.replace(/^import .* from 'abcjs';$/m, 'const [abcjs, renderAbc] = [{}, () => {}];'),
};
const load = async (file) => (await runnerImport(path.join(app, 'src', file), { configFile: false, root: app, logLevel: 'error', plugins: [without] })).module;
const [{ guitarPiece, guitarPieces }, { TabRow, tabHeight }, { fitMusic, fitSmaller, fitWhole }] = await Promise.all(['music/piece.ts', 'music/Tab.tsx', 'stand/fit.ts'].map(load));
const [{ createElement }, { renderToStaticMarkup }] = [need('react'), need('react-dom/server')];

/** The room for the music: at the sides 32 pixels, above and below it what each page has there. */
const pages = [[1376, 1032], [1376, 894], [1032, 1376], [1032, 1238]].flatMap(([w, h]) => {
  const [width, height] = [w - 64, h - 68];
  const neck = Math.max(240, Math.min(290, height * 0.34)) + 24;
  return [['stand', { width, height }], ['neck', { width, height: height - neck }], ['smaller', { width, height }], ['full screen', { width, height: h - 56 }], ['full screen, neck', { width, height: h - 56 - 264 }]].map(([kind, box]) => ({ name: `${kind} ${w}x${h}`, kind, box }));
});
/** What can be read: from the stand, and in the full screen, where a whole song on one page is worth smaller letters. */
const LEAST = { stand: [18, 17], neck: [18, 17], smaller: [15, 15], 'full screen': [14.8, 13], 'full screen, neck': [14.8, 13] };

/** The bars of a row as they are drawn: how wide each is, its notes, its words and the names of its chords. */
function drawn(svg) {
  const texts = (part, name) => [...part.matchAll(/<text class="([a-z ]+)" x="([-\d.]+)" y="([-\d.]+)"(?: font-size="([-\d.]+)")?(?: style="--size:([\d.]+)px")?>([^<]*)</g)].filter(([, kind]) => kind.split(' ')[0] === name).map(([, , x, y, size, own, text]) => ({ x: Number(x), y: Number(y), size: Number(size ?? own), text }));
  return svg.split('<g transform="translate(').slice(1).map((part) => ({
    bar: Number(/aria-label="Bar (\d+)"/.exec(part)?.[1] ?? 0), width: Number(/class="paper" x="0" y="[-\d.]+" width="([-\d.]+)"/.exec(part)[1]),
    names: texts(part, 'chordname'), frets: texts(part, 'fret'), words: texts(part, 'word'),
  }));
}

const problems = new Map();
let looked = 0;
let rests = 0;
let pairs = 0;
function look(piece, level, { name, kind, box }) {
  const range = { first: 0, count: piece.bars };
  const music = { piece, view: 'notes', level, sounds: [] };
  const fit = kind.startsWith('full screen') ? fitWhole(music, box, range, kind !== 'full screen') : kind === 'smaller' ? fitSmaller(music, box, range, 16, 1).fit : fitMusic(music, box, range, 16, kind === 'neck');
  const wrong = (text) => { const key = `${piece.id}: ${text}`; problems.set(key, [...(problems.get(key) ?? []), `level ${level}, ${name}`]); };
  const { size: gap, word } = fit;
  const [frets, words] = LEAST[kind];
  looked += 1;
  if (gap * 0.93 < frets) wrong(`its numbers have ${(gap * 0.93).toFixed(1)} px`);
  if (word && word < words) wrong(`its words have ${word.toFixed(1)} px`);
  if (tabHeight(gap, word || false) * fit.rows > box.height + 1) wrong('its rows are higher than the page');
  const { bars } = piece.tab(level);
  for (let from = 0; from < piece.bars; from += fit.perRow) {
    const row = drawn(renderToStaticMarkup(createElement(TabRow, { piece, level, from, to: Math.min(piece.bars, from + fit.perRow) - 1, perRow: fit.perRow, width: box.width, gap, words: word, chordSize: fit.name, numbers: false, edge: String(from + 1).length * 15 + 10 })));
    for (const { bar, width, names, frets: numbers, words: below } of row) {
      if (!bar) continue;
      const first = bars[bar - 1].find((note) => note.shown);
      if (first?.at) { rests += 1; if (numbers[0].x < 1.5 * gap) wrong(`bar ${bar} begins with a rest, and its first note stands at the line`); }
      // The letters of a name are 0.8 of its size wide at most, on average.
      names.forEach((one, i) => {
        const end = one.x + 0.8 * one.text.length * one.size;
        if (i) pairs += 1;
        if (i && end > width + 1) wrong(`${one.text} in bar ${bar} runs over the line`);
        if (names[i + 1] && end > names[i + 1].x) wrong(`${one.text} and ${names[i + 1].text} in bar ${bar} touch`);
        if (one.size < 14) wrong(`${one.text} in bar ${bar} has ${one.size.toFixed(1)} px`);
      });
      const lowest = Math.max(0, ...numbers.map(({ y }) => y));
      if (below.some(({ y, size, text }) => text && y - 0.73 * size < lowest + 0.15 * gap)) wrong(`a word in bar ${bar} lies on the number above it`);
    }
  }
}
for (const piece of guitarPieces.filter(({ views }) => views.includes('notes'))) for (const { n } of piece.levels.notes) for (const page of pages) look(piece, n, page);

// ---- songs of one's own: one beat in a bar, three chords in a bar, and long names ----
const own = { id: 'own', title: 'Own', meta: 'Nobody', shelf: 'mine', tempo: 90, strum: 'D-DU-UDU', pick: [] };
const note = (long, text = '') => [2, 0, text, long];
for (const [id, song] of Object.entries({
  'one beat in a bar': { beats: 1, chords: ['G', 'C D', 'G'], tab: [[note(1)], [note(1)], [note(1)]] },
  'three chords in a bar': { beats: 4, chords: ['G', 'C D G', 'Am Em D7 G'], tab: [[note(4)], [note(2), note(2)], [note(1), note(1), note(1), note(1)]] },
  'long names': { beats: 4, chords: ['F#m7b5 B7sus4', 'Cmaj7/G Dadd9'], tab: [[note(1, 'Hal-'), note(1, 'le-'), note(1, 'lu-'), note(1, 'jah')], [note(4, 'Amen')]] },
})) for (const n of [1, 2, 3, 4, 5]) for (const page of pages) {
  try { look(guitarPiece({ ...own, ...song, id }), n, page); } catch (error) { problems.set(`${id}: ${error.message}`, [`level ${n}, ${page.name}`]); }
}

if (looked < 5000 || rests < 500 || pairs < 5000) problems.set('too little was looked at', [`${looked} pages, ${rests} rests, ${pairs} pairs of chords`]);
for (const [text, where] of problems) console.log(`  ${text} (${where[0]}${where.length > 1 ? ` and ${where.length - 1} more` : ''})`);
console.log(problems.size ? `${problems.size} problems` : `${looked} pages of tab, ${rests} rests at the start of a bar and ${pairs} second chords\nno problems`);
process.exit(problems.size ? 1 : 0);
