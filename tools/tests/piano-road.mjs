// Checks the road for the piano without a browser: the words are short enough for their pages, every song, bar, key,
// drawing and rhythm it names exists, no step asks for a chord before it was taught, and the speeds and sessions add up.
//   node tools/tests/piano-road.mjs [id of a step …]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

globalThis.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../app');
const { runnerImport } = await import(pathToFileURL(createRequire(path.join(app, 'package.json')).resolve('vite')).href);
const load = async (file) => (await runnerImport(path.join(app, 'src', file), { configFile: false, root: app, logLevel: 'error' })).module;
const [{ steps }, { pianoLibrary, excerpt }, { arrange, isChart }] = await Promise.all(['lessons/piano/road.ts', 'lessons/piano/songs.ts', 'piano/music/arrange.ts'].map(load));
const songs = new Map(pianoLibrary.map((song) => [song.id, song]));
const art = new Set(fs.readdirSync(path.join(app, 'src/art')).filter((file) => file.endsWith('.svg')).map((file) => file.slice(0, -4)));
/** Drawings that are being made: a name with "-good" and "-bad" is a pair. */
const planned = new Set((process.env.ART ?? '').split(/[\s,]+/).filter(Boolean));

const problems = [];
let where = '';
const need = (fine, text) => { if (!fine) problems.push(`${where}: ${text}`); return Boolean(fine); };
const words = (text) => text.trim().split(/\s+/).length;
const short = (what, text, most) => need(words(text) <= most, `${what} has ${words(text)} words, at most ${most}`);

const rhythmOf = (text) => text.split('|').map((bar) => bar.trim().split(/\s+/).map(Number));
function checkRhythm(text, what) {
  const bars = rhythmOf(text);
  const sums = bars.map((bar) => bar.reduce((sum, beats) => sum + beats, 0));
  need(bars.flat().every((beats) => [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4].includes(beats)), `${what}: a length that cannot be written in "${text}"`);
  need(sums.every((sum) => sum === sums[0]) && [2, 3, 4].includes(sums[0]), `${what}: the bars of "${text}" are ${sums} beats long`);
  return bars.length;
}
const KEY = /^([A-G])(#|b)?([1-7])$/;
const numberOf = (name) => { const [, letter, sign, octave] = name.match(KEY) ?? []; return letter ? 12 * (Number(octave) + 1) + { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[letter] + (sign === '#' ? 1 : sign === 'b' ? -1 : 0) : NaN; };
function checkHand(text, beats, what) {
  const bars = text.split('|').map((bar) => bar.trim().split(/\s+/));
  let notes = 0;
  bars.forEach((bar, i) => {
    let sum = 0;
    for (const note of bar) {
      const [, keys, long, fingers] = note.match(/^([A-Gb#0-9+-]+):(\d*\.?\d+)(?:,([\d-]+))?$/) ?? [];
      if (!need(keys, `${what}: cannot read "${note}"`)) return;
      if (keys !== '-') { notes++; for (const key of keys.split('+')) need(!Number.isNaN(numberOf(key)), `${what}: no key "${key}"`); }
      if (fingers) need(fingers.split('-').length === keys.split('+').length && fingers.split('-').every((f) => /^[1-5]$/.test(f)), `${what}: fingers of "${note}"`);
      sum += Number(long);
    }
    need(Math.abs(sum - beats) < 1e-6, `${what}: bar ${i + 1} has ${sum} beats, not ${beats}`);
  });
  return { bars: bars.length, notes };
}
function checkShow(show) {
  if (!show) return;
  if ('art' in show) for (const name of [show.art].flat()) need(name.startsWith('piano-') && [art, planned].some((set) => set.has(name) || (set.has(`${name}-good`) && set.has(`${name}-bad`))), `there is no drawing "${name}"`);
  else if ('keys' in show) {
    const placed = [...(show.keys.r ?? []), ...(show.keys.l ?? [])].map((one) => [one].flat());
    need(placed.length > 0 || show.from, 'a keyboard without a key to show');
    for (const [key, finger] of placed) need(Number.isInteger(key) && key >= 21 && key <= 108 && (finger === undefined || (finger >= 1 && finger <= 5)), `strange key ${key} with finger ${finger}`);
    const keys = placed.map(([key]) => key);
    if (keys.length) need(Math.max(...keys, show.to ?? 0) - Math.min(...keys, show.from ?? 200) <= 41, 'the keyboard is too wide to read');
  } else if ('staff' in show) {
    const { r, l, beats = 4, words: under, chords } = show.staff;
    need(r || l, 'an empty staff');
    const [right, left] = [r && checkHand(r, beats, 'the upper staff'), l && checkHand(l, beats, 'the lower staff')];
    if (right && left) need(right.bars === left.bars, 'the two staves have different numbers of bars');
    need(Math.max(right?.bars ?? 0, left?.bars ?? 0) <= 4, 'more than four bars in a picture');
    if (chords) need(chords.length === (right ?? left).bars, `the names of the chords are for ${chords.length} bars, and there are ${(right ?? left).bars}`);
    if (under) need(under.length === (right ?? left).notes, `${under.length} words for ${(right ?? left).notes} notes`);
  } else if ('pedal' in show) need(show.pedal.length >= 2 && show.pedal.length <= 5, 'the pedal needs two to five chords');
  else need(show.hands === true || 'say' in show, `the piano has no picture of this kind: ${Object.keys(show)}`);
}

/** The chords that sound on this level, as far as the hands have to know them. */
const chordsIn = (song, entry) => {
  const piece = excerpt(song.piano, entry);
  const chart = isChart(piece);
  if (entry.hand === 'r' && !chart) return [];
  if (!chart && (entry.level ?? 1) < 3) return [];
  // The left hand alone only plays the note that names the chord.
  if (chart && ((entry.level ?? 1) < 2 || entry.hand === 'l')) return [];
  return [...new Set(piece.chords.flatMap((bar) => bar.split(' ').filter(Boolean)))];
};
function checkSong(entry, taught, what = entry.id) {
  const song = songs.get(entry.id);
  if (!need(song, `there is no song "${entry.id}"`)) return;
  const name = `${what} ${song.title}, level ${entry.level}`;
  const chart = isChart(song.piano);
  need(entry.view === (chart ? 'chords' : 'tune'), `${name}: view has to be '${chart ? 'chords' : 'tune'}'`);
  need(entry.level >= 1 && entry.level <= 5, `${name}: no such level`);
  if (entry.part) need(song.parts?.some((part) => part.name === entry.part), `${name} has no part "${entry.part}"`);
  if (entry.bars) need(entry.bars[0] >= 1 && entry.bars[0] <= entry.bars[1] && entry.bars[1] <= song.chords.length, `${name} has no bars ${entry.bars}`);
  if (entry.loop) need(entry.loop[0] >= 1 && entry.loop[1] <= song.chords.length && entry.loop[1] - entry.loop[0] < 4, `${name}: hard bars ${entry.loop}`);
  for (const key of ['strum', 'swap', 'mine', 'wide', 'electric', 'full', 'both', 'first']) need(entry[key] === undefined, `${name}: "${key}" is only for the guitar`);
  need(entry.tempos.length > 0 && entry.tempos.every((tempo, i) => !i || tempo > entry.tempos[i - 1]), `${name}: the speeds do not rise`);
  need(entry.tempos.every((tempo) => tempo >= 40 && tempo <= (song.piano.unit === 8 ? 190 : 150)), `${name}: strange speeds`);
  need(entry.tempos.at(-1) <= song.tempo + 12, `${name}: faster than it is sung (${song.tempo})`);
  const missing = chordsIn(song, entry).filter((chord) => !taught.has(chord));
  need(!missing.length, `${name} needs ${missing.join(', ')}, not taught yet`);
  const cutOut = excerpt(song.piano, entry);
  need(arrange(cutOut, entry.level).bars.length > 0, `${name} is empty`);
  // Without a number on its first note nobody knows where the hand begins.
  const first = [...cutOut.pickup, ...cutOut.tune.flat()].find((note) => note.keys.length);
  need(chart || entry.hand === 'l' || first?.fingers?.[0], `${name}${entry.bars ? `, bars ${entry.bars}` : ''} begins without a finger`);
}
const known = (taught) => (chord) => need(taught.has(chord), `${chord} was not taught yet`);
function checkExercise(drill, taught, name) {
  const barsOf = (entry) => (entry.bars ? entry.bars[1] - entry.bars[0] + 1 : songs.get(entry.id)?.chords.length ?? 0);
  switch (drill.kind) {
    case 'tries': return checkShow(drill.show);
    case 'click': return need(drill.beats >= 2 && drill.beats <= 6 && drill.tempo >= 40 && drill.tempo <= 140, `${name}: strange click`);
    case 'changes': drill.pairs.flat().forEach(known(taught)); need(drill.hand && drill.notes, `${name}: say which hand and how many notes`); return need(drill.pairs.length > 0 && drill.pairs.length <= 3 && drill.target >= 12 && drill.target <= 40, `${name}: a strange goal`);
    case 'loop': checkSong(drill.song, taught, name); need(drill.within[0] >= 1 && drill.within[1] <= barsOf(drill.song) && drill.within[1] - drill.within[0] + 1 >= drill.bars && drill.bars >= 1, `${name}: bars ${drill.within} of ${barsOf(drill.song)}`); return need(drill.from < drill.target && drill.from >= 40, `${name}: speeds from ${drill.from} to ${drill.target}`);
    case 'song': checkSong(drill.song, taught, name); return need(drill.minutes >= 1 && drill.minutes <= 4, `${name}: ${drill.minutes} minutes`);
    case 'copy': checkSong(drill.song, taught, name); need(drill.bits.length >= 2 && drill.bits.length <= 5, `${name}: ${drill.bits.length} bits`); return drill.bits.forEach(([a, b]) => need(a >= 1 && a <= b && b <= barsOf(drill.song) && b - a < 4, `${name}: a bit of the bars ${a} to ${b}`));
    case 'read': need(drill.starts.length > 0 && drill.starts.every((key) => (drill.hand === 'l' ? key >= 41 && key <= 60 : key >= 60 && key <= 77)), `${name}: strange first keys ${drill.starts}`); return need(checkRhythm(drill.rhythm, name) === 2, `${name}: the rhythm of a line has two bars`);
    case 'find': return need(drill.keys.length >= 3 && drill.keys.every((key) => key >= 41 && key <= 81 && ![1, 3, 6, 8, 10].includes(key % 12)), `${name}: keys to find`);
    case 'echo': need(drill.rhythms.length >= 2 && drill.tempo >= 50 && drill.tempo <= 110, `${name}: rhythms`); return drill.rhythms.forEach((rhythm) => need(checkRhythm(rhythm, name) <= 2, `${name}: an echo of more than two bars`));
    default: need(false, `${name}: the piano has no exercise of the kind ${drill.kind}`);
  }
}

const GUITAR = /\b(guitar|strings?|frets?|strum\w*|pick|capo|neck|tab)\b/i;
const taught = new Set();
const ids = new Set();
const wanted = process.argv.slice(2);
for (const step of steps) {
  where = step.id;
  if (wanted.length && !wanted.includes(step.id)) { step.chords.forEach((chord) => taught.add(chord)); ids.add(step.id); continue; }
  need(!ids.has(step.id), 'this id is there twice'); ids.add(step.id);
  need(['Foundations', 'Beginner', 'Improver'].includes(step.stage), `the stage ${step.stage}`);
  step.chords.forEach((chord) => { need(!taught.has(chord), `${chord} was taught before`); taught.add(chord); });
  need(words(step.title) <= 5, `the title is too long: ${step.title}`);
  short('the cue', step.cue, 6);
  need(step.goal.startsWith('You can ') && step.goal.length <= 160, `the goal has ${step.goal.length} letters, or does not begin with "You can"`);
  need(step.points.length >= 1 && step.points.length <= Math.max(5, step.sessions), `${step.points.length} cards`);
  for (const point of step.points) { need(words(point.title) <= 6, `the title of the card "${point.title}"`); short(`card "${point.title}"`, point.text, 47); checkShow(point.show); need(!point.other && !point.rare, 'other and rare are only for the guitar'); }
  need(step.mistakes.length >= 1 && step.mistakes.length <= 4, `${step.mistakes.length} mistakes`);
  for (const { mistake, notice, fix, show } of step.mistakes) { short(`mistake "${mistake}"`, mistake, 12); short(`the sign of "${mistake}"`, notice, 30); short(`the fix for "${mistake}"`, fix, 42); checkShow(show); }
  const { task, items, tools, show, first, read } = step.check;
  short('the task of the check', task, 62); if (first) short('what to do first', first, 30); need(!read, 'a text to read out loud is only for the guitar'); checkShow(show);
  need(items.length >= 3 && items.length <= 4, `the check has ${items.length} questions`);
  tools.forEach((tool, i) => checkExercise(tool, taught, `tool ${i + 1} of the check`));
  need(tools.length <= 3, `${tools.length} tools in the check`);
  for (const { ask, card, fix, alone } of items) {
    need(ask.endsWith('?'), `not a question: ${ask}`); short(`"${ask}"`, ask, 26);
    need(card === undefined || step.points[card], `card ${card} of "${ask}"`); need(fix === undefined || step.mistakes[fix], `mistake ${fix} of "${ask}"`); need(card !== undefined || fix !== undefined, `"${ask}" leads nowhere`);
    if (alone) { short(`alone "${ask}"`, alone.task, 40); checkShow(alone.show); need(!alone.read, 'read'); alone.tools.forEach((tool) => checkExercise(tool, taught, `alone "${ask}"`)); } else need(tools.length > 0, `"${ask}" comes back alone and has nothing to do`);
    if (/or more changes/.test(ask)) need([...tools, ...(alone?.tools ?? [])].some((tool) => tool.kind === 'changes' && tool.pairs.some(([a, b]) => ask.includes(`${a} and ${b}`))), `no count belongs to "${ask}"`);
  }
  // Every exercise has its turn within the usual number of sessions.
  need((step.turn ?? 3) >= 1 && Math.ceil(step.sessions / (step.turn ?? 3)) >= step.drills.length || step.id === 'sit-and-sound', `with ${step.turn ?? 3} sessions for each exercise ${step.drills.length} exercises do not fit into ${step.sessions}`);
  need(step.drills.length >= 1 && (step.sessions <= 6 || step.drills.length > 1), `${step.drills.length} exercises for ${step.sessions} sessions`);
  for (const drill of step.drills) { need(words(drill.name) <= 6, `the name of "${drill.name}"`); short(`"${drill.name}"`, drill.how, 48); short(`the goal of "${drill.name}"`, drill.goal, 16); checkExercise(drill, taught, `"${drill.name}"`); }
  need(step.songs.length >= 2 && step.songs.length <= 7, `${step.songs.length} songs`);
  for (const entry of step.songs) { checkSong(entry, taught); short(`"how" of ${entry.id}`, entry.how, 45); }
  need(new Set(step.songs.map((s) => `${s.id} ${s.level} ${s.bars} ${s.part} ${s.hand}`)).size === step.songs.length, 'the same song twice in the same way');
  need(step.enough.length >= 1 && step.enough.length <= 2 && step.enough.every((ask) => ask.endsWith('?')), 'the questions for going on');
  need(step.sessions >= 2 && step.sessions <= 15, `${step.sessions} sessions`);
  if (step.fun) short('fun', step.fun, 30);
  if (step.note) short('note', step.note, 24);
  step.rhythms?.forEach((rhythm) => need(checkRhythm(rhythm, 'an echo') <= 2, 'an echo of more than two bars'));
  need(step.rhythms?.length >= 2, 'at least two rhythms to echo');
  step.reads?.forEach((read, i) => checkExercise(read, taught, `line ${i + 1} to read`));
  need(step.from.length >= 2 && step.from.every(([name, page]) => name && /^https:\/\//.test(page)), 'the sources');
  need(!GUITAR.test(JSON.stringify([step.title, step.goal, step.cue, step.points, step.mistakes, step.drills.map((d) => [d.name, d.how, d.goal]), step.songs.map((s) => s.how), step.enough, step.fun, step.check.task, step.check.items])), `a word of the guitar: ${JSON.stringify(step).match(GUITAR)?.[0]}`);
}
const shown = steps.filter((step) => !wanted.length || wanted.includes(step.id));
console.log(`${shown.length} steps, chords ${[...taught].join(' ')}, ${new Set(shown.flatMap((step) => step.songs.map((song) => song.id))).size} songs, ${shown.reduce((sum, step) => sum + step.sessions, 0)} sessions`);
for (const problem of [...new Set(problems)]) console.log(`  ${problem}`);
console.log(problems.length ? `${new Set(problems).size} problems` : 'no problems');
process.exitCode = problems.length ? 1 : 0;
