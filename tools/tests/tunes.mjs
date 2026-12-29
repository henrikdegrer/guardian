// The songs stand in two files, the tab for the guitar and the notes for the piano, and each file is written from its own list. Here
// the two are held against each other: the same lengths and rests, the same distance between the keys through the whole song, the
// same words and the same chords. So what is wrong in one of them is noticed, also in a bar that no lesson speaks of. The fingers of
// the piano are only in its own file.
//   node tools/tests/tunes.mjs
import fs from 'node:fs';

const read = (file) => JSON.parse(fs.readFileSync(new URL(`../../app/src/${file}`, import.meta.url), 'utf8'));
const guitar = new Map(read('data/library.json').songs.map((song) => [song.id, song]));
const piano = read('piano/data/songs.json');
/** The six open strings, by their number, as keys. */
const OPEN = [0, 64, 59, 55, 50, 45, 40];
const LETTER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** Songs in which one of the two instruments has some simpler chords. */
const SIMPLER = ['sn', 'jb', 'oj', 'ag', 'ot', 'ww', 'dh', 'jw', 'oc', 'an', 'dd', 'dai'];
/** Older songs whose words are divided in another way, or that have the count in their place. */
const DIVIDED = ['oj', 'os', 'jw'];

/** How many beats a strum has, where its name says it. */
const STRUMS = { 'D-DU': 2, 'D-DU-DU': 3, 'D--': 3, 'D-D-D-D': 4, 'D-DU-UDU': 4, 'D-U-D-U': 4 };
const year = (text) => /\b1[4-9]\d\d\b/.exec(text)?.[0];

const problems = [];
let [tunes, chords] = [0, 0];
/** How far one key lies above another, without the octaves: the guitar plays a song in its own key, and some notes lower. */
const apart = (key, other) => (((key - other) % 12) + 12) % 12;
const root = (name) => LETTER[name[0]] + (name[1] === '#' ? 1 : name[1] === 'b' ? -1 : 0);
/** What stands behind the letter: minor, or a number. The bass note after a stroke is not compared. */
const kind = (name) => name.replace(/^[A-G][#b]?/, '').replace(/\/.*$/, '');
/** Notes and rests as [key or null, beats]. Rests after each other are one. */
const joined = (bar) => bar.reduce((all, [key, beats]) => {
  if (key === null && all.at(-1)?.[0] === null) all.at(-1)[1] += beats; else all.push([key, beats]);
  return all;
}, []);
const lengths = (bar) => bar.map(([key, beats]) => `${key === null ? 'rest ' : ''}${Math.round(beats * 100) / 100}`).join(' ');
/** The words of a bar by their letters: the signs between and behind them are not the same in the two files. */
const sung = (words) => words.map((word = '') => word.toLowerCase().replace(/[^\p{L}]/gu, '')).filter(Boolean).join(' ');
const namesIn = (bar = '') => bar.replace('*', '').split(' ').filter(Boolean);
/** The number that comes most often. */
const most = (list) => [...new Set(list)].sort((a, b) => list.filter((one) => one === b).length - list.filter((one) => one === a).length)[0];

for (const song of piano) {
  const other = guitar.get(song.id);
  if (!other) { problems.push(`${song.title} is only at the piano`); continue; }
  // The year stands in both lists as well. Where the piano names none, there is nothing to compare.
  if (year(song.by) && year(song.by) !== year(other.meta)) problems.push(`${song.title} is from ${year(song.by)} at the piano and from ${year(other.meta)} on the guitar`);
  if (song.learn > song.tempo) problems.push(`${song.title} opens at ${song.learn}, faster than it is played (${song.tempo})`);
  /** Every note and every chord with its place, and how far the piano has it above the guitar. */
  const far = [];
  if (song.tune.length && other.tab.length) {
    tunes += 1;
    // Bar 0 is what comes before bar 1. Of keys that sound together the highest one is the tune.
    const here = [song.pickup, ...song.tune].map((bar) => joined(bar.map(({ keys, beats }) => [keys.at(-1) ?? null, beats])));
    const there = [other.pick, ...other.tab].map((bar) => joined(bar.map(([string, fret, , beats]) => [string ? OPEN[string] + fret : null, beats])));
    if (here.length !== there.length) problems.push(`${song.title} has ${here.length - 1} bars at the piano and ${there.length - 1} on the guitar`);
    else here.forEach((bar, i) => {
      if (lengths(bar) !== lengths(there[i])) problems.push(`${song.title}, bar ${i}: the lengths are ${lengths(bar)} at the piano and ${lengths(there[i])} on the guitar`);
      else bar.forEach(([key], n) => { if (key !== null) far.push([`note ${n + 1} of bar ${i}`, apart(key, there[i][n][0])]); });
    });
    const [ours, theirs] = [[song.pickup, ...song.tune].map((bar) => sung(bar.map(({ word }) => word))), [other.pick, ...other.tab].map((bar) => sung(bar.map(([, , word]) => word)))];
    if (!DIVIDED.includes(song.id)) ours.forEach((words, i) => { if (words !== theirs[i]) problems.push(`${song.title}, bar ${i}: the words are "${words}" at the piano and "${theirs[i]}" on the guitar`); });
  }
  if (!SIMPLER.includes(song.id)) {
    chords += 1;
    song.chords.forEach((bar, i) => {
      const [a, b] = [bar, other.chords[i]].map(namesIn);
      if (a.length !== b.length || a.some((name, n) => kind(name) !== kind(b[n]))) problems.push(`${song.title}, bar ${i + 1}: ${bar} at the piano, ${other.chords[i]} on the guitar`);
      else a.forEach((name, n) => far.push([`the chord ${name} of bar ${i + 1}`, apart(root(name), root(b[n]))]));
    });
  }
  const right = most(far.map(([, keys]) => keys));
  for (const [place, keys] of far) if (keys !== right) problems.push(`${song.title}, ${place}: at the piano it is ${keys} keys higher than on the guitar, and everywhere else in this song it is ${right}`);
}
// The hyphen stands behind the part of a word that goes on. Only over a bar line may it stand in front of the next part, where the bar
// before is so full of words that one more sign would make the whole page smaller.
for (const { title, pick, tab } of guitar.values()) for (const bar of [pick, ...tab]) for (const [, , word = ''] of bar.slice(1)) if (/^-\p{L}/u.test(word)) problems.push(`${title}: "${word}" begins with a hyphen`);
// A strum has the beats of its bar, and the tunes lie in open position, only Scarborough Fair reaches fret 5.
for (const { id, title, meta, beats, strum, pick, tab } of guitar.values()) {
  if (STRUMS[strum] && STRUMS[strum] !== beats) problems.push(`${title} has ${beats} beats in a bar, and its strum ${strum} has ${STRUMS[strum]}`);
  if (/riff|picking pattern|exercise/i.test(meta)) continue;
  [pick, ...tab].forEach((bar, i) => bar.forEach(([string, fret]) => { if (string && fret > (id === 'sf' ? 5 : 4)) problems.push(`${title}, bar ${i}: fret ${fret} is not in open position`); }));
}
console.log(`${tunes} tunes and the chords of ${chords} songs are the same for both instruments`);
for (const problem of problems.slice(0, 30)) console.log(`  ${problem}`);
console.log(problems.length ? `${problems.length} problems` : 'no problems');
process.exitCode = problems.length ? 1 : 0;
