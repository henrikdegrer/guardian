// What the songs of the guitar lessons say about bars, chords and the part of the app, held against the songs. Only what every
// sentence of a kind has to keep is tested here: a bar that is named is there, chords that are listed for some bars are the
// chords of these bars, "F comes in bars 4 and 7" names all of them, and the app plays what the words say it plays.
//   node tools/tests/guitar-words.mjs
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

globalThis.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../app');
const { runnerImport } = await import(pathToFileURL(createRequire(path.join(app, 'package.json')).resolve('vite')).href);
const load = async (file) => (await runnerImport(path.join(app, 'src', file), { configFile: false, root: app, logLevel: 'error' })).module;
const [{ steps }, { library }, pieces] = await Promise.all(['lessons/guitar.ts', 'lib/library.ts', 'lessons/songs.ts'].map(load));

const problems = [];
let count = 0;
const CHORD = /^[A-G][#b]?(?:m|maj|sus|add|dim|\d)*\d?$/;
const listed = (text) => text.split(/,\s*|\s+and\s+/).map((one) => one.trim()).filter(Boolean);
/** "4 and 8", "2, 6, 10 and 14", "9 to 12", "14". */
const barsIn = (text) => { const span = /^(\d+) to (\d+)$/.exec(text); return span ? Array.from({ length: span[2] - span[1] + 1 }, (_, i) => Number(span[1]) + i) : listed(text).map(Number); };

for (const step of steps) for (const { carol, ...own } of step.songs) for (const entry of [own, ...(carol ? [carol] : [])]) {
  const song = library.songs.find(({ id }) => id === entry.id);
  const where = `${step.id}, ${song.title} (${entry.view})`;
  const need = (fine, text) => { count += 1; if (!fine) problems.push(`${where}: ${text}: "${entry.how}"`); };
  const chords = pieces.simplified(song, entry).chords.map((bar) => bar.replaceAll('*', '').split(' ').filter(Boolean));
  const words = entry.how.replaceAll('\u00a0', ' ');
  for (const [, list] of words.matchAll(/\bbars? ((?:\d+(?:, | and | to )?)+)/gi)) for (const bar of barsIn(list.replace(/(?:, | and | to )$/, ''))) need(bar >= 1 && bar <= chords.length, `there is no bar ${bar}`);
  if (entry.view !== 'chords') { if (/app (?:strums|plays) the chords/.test(words)) need(entry.both, 'the app does not play the chords'); continue; }
  // "Bars 9 to 12 are the hardest: C, G, D7, G."
  for (const [, span, list] of words.matchAll(/\bBars (\d+ to \d+) are the hardest: ([^.]+?)(?:, a bar each)?\./g)) {
    const there = barsIn(span).flatMap((bar) => chords[bar - 1] ?? []);
    if (listed(list).every((one) => CHORD.test(one))) need(there.join() === listed(list).join(), `bars ${span} have ${there.join(', ')}`);
    if (entry.loop) need(barsIn(span).join() === barsIn(`${entry.loop[0]} to ${entry.loop[1]}`).join(), `the bars that are worked on first are ${entry.loop.join(' to ')}`);
  }
  // "Em all the way, with G in bars 4 and 8" and "B7 comes in bars 3 and 7."
  for (const [, chord, list] of words.matchAll(/\b([A-G][#b]?(?:m|maj|sus|add|\d)*)(?: comes)? in bars ((?:\d+(?:, | and )?)+)\s*[.:]/g)) {
    const is = chords.flatMap((bar, i) => (bar.includes(chord) ? [i + 1] : []));
    need(barsIn(list).every((bar) => is.includes(bar)) && (is.length === barsIn(list).length || is.length > 6), `${chord} is in bars ${is.join(', ')}`);
  }
  if (/app plays (?:the chords and )?the tune/.test(words)) need(entry.both, 'the app does not play the tune');
  if (entry.both) need(/app (?:plays|strums)/.test(words), 'the app plays the tune, and the words do not say so');
}
if (count < 60) problems.push(`only ${count} things were looked at`);
console.log(problems.length ? `${problems.map((one) => `  ${one}`).join('\n')}\n${problems.length} problems` : `${count} things the words say about the songs are so\nno problems`);
process.exit(problems.length ? 1 : 0);
