// Checks the road for the piano without a browser: the words are short enough for their pages, every song, bar, key,
// drawing and rhythm it names exists, no step asks for a chord before it was taught, and the speeds and sessions add up.
// What the words beside a tune say about its fingers and about bars that come again is compared with its notes, and the bars
// and speeds they name with the ones the exercise, the button and the check have. What the sentences of the first five steps
// say about the notes is in piano-words.mjs. And every tune is whole on each of its five levels: no note is lost between the
// two hands.
//   node tools/tests/piano-road.mjs [id of a step …]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

globalThis.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../app');
const { runnerImport } = await import(pathToFileURL(createRequire(path.join(app, 'package.json')).resolve('vite')).href);
const load = async (file) => (await runnerImport(path.join(app, 'src', file), { configFile: false, root: app, logLevel: 'error' })).module;
const [{ steps }, { pianoLibrary, excerpt }, { arrange, isChart, plays, rightHandOnly }, { shapeFor, written }, { spell }] = await Promise.all(['lessons/piano/road.ts', 'lessons/piano/songs.ts', 'piano/music/arrange.ts', 'lessons/piano/made.ts', 'piano/music/keys.ts'].map(load));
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
  let [notes, silent] = [0, 0];
  bars.forEach((bar, i) => {
    let sum = 0;
    for (const note of bar) {
      const [, keys, long, fingers] = note.match(/^([A-Gb#0-9+-]+):(\d*\.?\d+)(?:,([\d-]+))?$/) ?? [];
      if (!need(keys, `${what}: cannot read "${note}"`)) return;
      if (keys !== '-') { notes++; for (const key of keys.split('+')) need(!Number.isNaN(numberOf(key)), `${what}: no key "${key}"`); } else silent++;
      if (fingers) need(fingers.split('-').length === keys.split('+').length && fingers.split('-').every((f) => /^[1-5]$/.test(f)), `${what}: fingers of "${note}"`);
      sum += Number(long);
    }
    need(Math.abs(sum - beats) < 1e-6, `${what}: bar ${i + 1} has ${sum} beats, not ${beats}`);
  });
  return { bars: bars.length, notes, silent };
}
/** A black key has two names. The page writes the one that stands here, and the names under the notes say the same. */
function checkNames(show) {
  const { r, l, key = 'C', words: under, rests } = show;
  const here = (r ?? l).split('|').flatMap((bar) => bar.trim().split(/\s+/)).map((note) => note.split(':')[0]).filter((keys) => keys !== '-').map((keys) => keys.split('+').map((name) => name.slice(0, -1)).join('+'));
  const drawn = written(show).music.bars.flatMap((bar) => bar.right).filter(({ keys }) => keys.length)
    .map(({ keys, signs }) => keys.map((one, i) => { const { letter, sign } = spell(one, key, signs?.[i]); return letter + ['b', '', '#'][sign + 1]; }).join('+'));
  need(here.join(' ') === drawn.join(' '), `the page writes ${drawn.join(' ')} for ${here.join(' ')}`);
  const said = !rests && under?.map((word) => /^(?:middle |low |high )?([A-G])(?: (sharp|flat))?$/.exec(word));
  if (said && said.every(Boolean)) need(said.map(([, letter, sign]) => letter + ({ sharp: '#', flat: 'b' }[sign] ?? '')).join(' ') === here.join(' '), `the names ${under.join(', ')} stand under ${here.join(' ')}`);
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
    const { r, l, beats = 4, words: under, rests, chords } = show.staff;
    need(r || l, 'an empty staff');
    const [right, left] = [r && checkHand(r, beats, 'the upper staff'), l && checkHand(l, beats, 'the lower staff')];
    if (right && left) need(right.bars === left.bars, 'the two staves have different numbers of bars');
    need(Math.max(right?.bars ?? 0, left?.bars ?? 0) <= 4, 'more than four bars in a picture');
    if (chords) need(chords.length === (right ?? left).bars, `the names of the chords are for ${chords.length} bars, and there are ${(right ?? left).bars}`);
    // A rest has a word only where the picture says so, and then every rest has one.
    const { notes, silent } = right ?? left;
    if (under) need(under.length === notes + (rests ? silent : 0), `${under.length} words for ${notes} notes${rests ? ` and ${silent} rests` : ''}`);
    if (rests) need(under && silent > 0, 'words for rests, and there is no rest or no word');
    checkNames(show.staff);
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
  const chart = isChart(excerpt(song.piano, entry));
  need(entry.view === (chart ? 'chords' : 'tune'), `${name}: view has to be '${chart ? 'chords' : 'tune'}'`);
  need(entry.level >= 1 && entry.level <= 5, `${name}: no such level`);
  if (entry.part) need(song.parts?.some((part) => part.name === entry.part), `${name} has no part "${entry.part}"`);
  if (entry.bars) need(entry.bars[0] >= 1 && entry.bars[0] <= entry.bars[1] && entry.bars[1] <= song.chords.length, `${name} has no bars ${entry.bars}`);
  if (entry.loop) need(entry.loop[0] >= 1 && entry.loop[1] <= excerpt(song.piano, entry).chords.length && entry.loop[1] - entry.loop[0] < 4, `${name}: hard bars ${entry.loop}`);
  for (const key of ['strum', 'swap', 'mine', 'wide', 'electric', 'full', 'both', 'first']) need(entry[key] === undefined, `${name}: "${key}" is only for the guitar`);
  need(entry.tempos.length > 0 && entry.tempos.every((tempo, i) => !i || tempo > entry.tempos[i - 1]), `${name}: the speeds do not rise`);
  need(entry.tempos.every((tempo) => tempo >= 40 && tempo <= (song.piano.unit === 8 ? 190 : 150)), `${name}: strange speeds`);
  need(entry.tempos.at(-1) <= song.tempo + 12, `${name}: faster than it is sung (${song.tempo})`);
  const missing = chordsIn(song, entry).filter((chord) => !taught.has(chord));
  need(!missing.length, `${name} needs ${missing.join(', ')}, not taught yet`);
  const cutOut = excerpt(song.piano, entry);
  const made = arrange(cutOut, entry.level);
  need(made.bars.length > 0, `${name} is empty`);
  need(![...(made.pickup ? [made.pickup] : []), ...made.bars].some(({ right, left }) => [...right, ...left].some(({ held }) => held?.length)), `${name}: two notes are tied, and no card explains that sign`);
  // Without a number on its first note nobody knows where the hand begins.
  const first = [...cutOut.pickup, ...cutOut.tune.flat()].find((note) => note.keys.length);
  need(chart || entry.hand === 'l' || first?.fingers?.[0], `${name}${entry.bars ? `, bars ${entry.bars}` : ''} begins without a finger`);
}
/** What the words beside a tune say about its notes: a row of finger numbers is one of its bars, and bars that are said to come again are the same. */
function checkWords(text, { id }, what) {
  const song = songs.get(id)?.piano;
  if (!song || isChart(song)) return;
  // The numbers of a row are held together by spaces that do not break. A row that could break would be cut at the end of a line.
  need(!/\b[1-5] [1-5]\b/.test(text), `${what}: a row of fingers that the end of a line can cut: ${text.match(/\b[1-5](?: [1-5])+\b/)?.[0]}`);
  const how = text.replaceAll('\u00a0', ' ');
  const bars = arrange(song, 1).bars.map(({ right, left }) => [...right, ...left].filter((step) => step.keys.length).sort((a, b) => a.at - b.at));
  for (const [row] of how.matchAll(/\b[1-5](?: [1-5]){2,}\b/g)) need(bars.some((bar) => bar.map((step) => step.fingers[0]).join(' ') === row), `${what}: no bar of ${song.title} has the fingers ${row}`);
  const notes = (n) => bars[n - 1]?.map(({ hand, keys, at, beats }) => `${hand}${keys}@${at}:${beats}`).join(' ');
  for (const [said, a, b, c, d] of how.matchAll(/Bars (\d+) (?:to|and) (\d+) are (?:the same as |like )?(?:bars )?(\d+) (?:to|and) (\d+)/g)) {
    const [from, to, first, last] = [a, b, c, d].map(Number);
    need(to - from === last - first && Array.from({ length: to - from + 1 }, (_, i) => notes(from + i) && notes(from + i) === notes(first + i)).every(Boolean), `${what}: it is not so in ${song.title}: "${said}"`);
  }
}
/** The numbers in the words are the ones the page has: the bars and the speed of a goal, the bars an exercise begins with, the ones on the button "Bars 12 to 15 first", and the speed of a check. */
function checkGoal({ how, goal, within, start, bars, target }, name) {
  if (!within) return;
  const [said, from, to] = /\bBars (\d+) to (\d+)/.exec(goal) ?? [];
  need(!said || `${from},${to}` === `${within}`, `${name}: the goal says "${said}", and the exercise has the bars ${within}`);
  const [, speed] = /\bat (?:speed )?(\d+)\b/.exec(goal) ?? [];
  need(!speed || Number(speed) === target, `${name}: the goal says ${speed}, and it ends at ${target}`);
  need(!start || new RegExp(`\\bbars ${start} and ${start + bars - 1}\\b`, 'i').test(how), `${name} begins with the bars ${start} to ${start + bars - 1}, and its words do not say so`);
}
/** What stands in quotes with a hyphen, like “mo-bi-le”, is said in one go. The road keeps it together with a hyphen that does not break. */
const checkSaid = (text, name) => need(!/“[^”]*\p{L}-\p{L}[^”]*”/u.test(text), `${name}: the end of a line can cut ${/“[^”]*\p{L}-\p{L}[^”]*”/u.exec(text)?.[0]}`);
const checkFirst = ({ how, loop }, name) => {
  for (const [said, a, b, c, d] of how.matchAll(/\b(?:begin|start) with bars (\d+) to (\d+)|\bBars (\d+) to (\d+) first/gi)) need(`${loop}` === `${a ?? c},${b ?? d}`, `${name}: "${said}", and the button has the bars ${loop}`);
};
function checkSpeeds(task, tools, name) {
  const played = tools.flatMap((tool) => (tool.kind === 'song' ? tool.song.tempos.slice(0, 1) : []));
  for (const text of [task, ...tools.map((tool) => tool.song?.how ?? '')]) for (const [, speed] of played.length ? text.matchAll(/\bat (\d+)\b/g) : []) need(played.includes(Number(speed)), `${name}: "${text}" says ${speed}, and it is played at ${played}`);
}
const known = (taught) => (chord) => need(taught.has(chord), `${chord} was not taught yet`);
function checkExercise(drill, taught, name) {
  const barsOf = (entry) => (entry.bars ? entry.bars[1] - entry.bars[0] + 1 : songs.get(entry.id)?.chords.length ?? 0);
  switch (drill.kind) {
    case 'tries': return checkShow(drill.show);
    case 'click': return need(drill.beats >= 2 && drill.beats <= 6 && drill.tempo >= 40 && drill.tempo <= 140, `${name}: strange click`);
    case 'changes': drill.pairs.flat().forEach(known(taught)); need(drill.hand && drill.notes, `${name}: say which hand and how many notes`); return need(drill.pairs.length > 0 && drill.pairs.length <= 3 && drill.target >= 12 && drill.target <= 40, `${name}: a strange goal`);
    case 'loop': checkSong(drill.song, taught, name); need(drill.within[0] >= 1 && drill.within[1] <= barsOf(drill.song) && drill.within[1] - drill.within[0] + 1 >= drill.bars && drill.bars >= 1, `${name}: bars ${drill.within} of ${barsOf(drill.song)}`); need(!drill.start || (drill.start >= drill.within[0] && drill.start + drill.bars - 1 <= drill.within[1]), `${name} cannot begin with bar ${drill.start}`); return need(drill.from < drill.target && drill.from >= 40, `${name}: speeds from ${drill.from} to ${drill.target}`);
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
  for (const text of [task, first ?? '', ...step.points.map((point) => point.text), ...step.mistakes.flatMap(({ notice, fix }) => [notice, fix]), ...step.drills.map(({ how }) => how), ...step.songs.map(({ how }) => how)]) checkSaid(text, 'a sentence of the step');
  short('the task of the check', task, 62); if (first) short('what to do first', first, 30); need(!read, 'a text to read out loud is only for the guitar'); checkShow(show);
  need(items.length >= 3 && items.length <= 4, `the check has ${items.length} questions`);
  tools.forEach((tool, i) => checkExercise(tool, taught, `tool ${i + 1} of the check`));
  checkSpeeds(task, tools, 'the check');
  need(tools.length <= 3, `${tools.length} tools in the check`);
  for (const { ask, card, fix, alone } of items) {
    need(ask.endsWith('?'), `not a question: ${ask}`); short(`"${ask}"`, ask, 26);
    need(card === undefined || step.points[card], `card ${card} of "${ask}"`); need(fix === undefined || step.mistakes[fix], `mistake ${fix} of "${ask}"`); need(card !== undefined || fix !== undefined, `"${ask}" leads nowhere`);
    if (alone) { short(`alone "${ask}"`, alone.task, 40); checkShow(alone.show); need(!alone.read, 'read'); alone.tools.forEach((tool) => checkExercise(tool, taught, `alone "${ask}"`)); checkSpeeds(alone.task, alone.tools, `alone "${ask}"`); } else need(tools.length > 0, `"${ask}" comes back alone and has nothing to do`);
    if (/or more changes/.test(ask)) need([...tools, ...(alone?.tools ?? [])].some((tool) => tool.kind === 'changes' && tool.pairs.some(([a, b]) => ask.includes(`${a} and ${b}`))), `no count belongs to "${ask}"`);
  }
  // Every exercise has its turn within the usual number of sessions.
  need((step.turn ?? 3) >= 1 && Math.ceil(step.sessions / (step.turn ?? 3)) >= step.drills.length || step.id === 'sit-and-sound', `with ${step.turn ?? 3} sessions for each exercise ${step.drills.length} exercises do not fit into ${step.sessions}`);
  need(step.drills.length >= 1 && (step.sessions <= 6 || step.drills.length > 1), `${step.drills.length} exercises for ${step.sessions} sessions`);
  for (const drill of step.drills) { need(words(drill.name) <= 6, `the name of "${drill.name}"`); short(`"${drill.name}"`, drill.how, 48); short(`the goal of "${drill.name}"`, drill.goal, 16); checkExercise(drill, taught, `"${drill.name}"`); checkGoal(drill, `"${drill.name}"`); if (drill.song) checkWords(drill.how, drill.song, `"${drill.name}"`); }
  need(step.songs.length >= 2 && step.songs.length <= 7, `${step.songs.length} songs`);
  for (const entry of step.songs) {
    checkSong(entry, taught); short(`"how" of ${entry.id}`, entry.how, 45); checkWords(entry.how, entry, `"how" of ${entry.id}`); checkFirst(entry, `"how" of ${entry.id}`);
    // The page itself says how often a song goes round.
    need(!/\bplay it (?:once|twice|\w+ times)\b/i.test(entry.how), `"how" of ${entry.id} says how often it is played, and the page says it too`);
    // A page of chords begins on the 1. When the tune begins before it, whoever sings along has to know.
    need(entry.view !== 'chords' || !songs.get(entry.id)?.piano.pickup.length || entry.how.includes('before the 1'), `"how" of ${entry.id} does not say that the singing begins before the 1`);
  }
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

// ---------- the questions of the first steps come back in every month, so none of them asks for a carol ----------
if (!wanted.length) for (const { id, check } of steps.slice(0, 5)) for (const { ask, alone } of check.items) for (const { song } of alone?.tools ?? []) {
  where = id;
  need(!song || songs.get(song.id)?.shelf !== 'xmas', `"${ask}" comes back alone in summer with ${songs.get(song?.id)?.title}`);
}

// ---------- only the first two steps have a carol, Jingle Bells, and the winter step ----------
if (!wanted.length) for (const step of steps.slice(2).filter(({ winter }) => !winter)) {
  where = step.id;
  const said = JSON.stringify(step).replaceAll('\u00a0', ' ');
  for (const { id, title, shelf } of songs.values()) need(shelf !== 'xmas' || !(said.includes(`"id":"${id}"`) || said.includes(title)), `it has ${title}, which is a carol`);
}

// ---------- the songs from step 8 on that wait for a card, and the card that says what is new in them ----------
const WAITS = {
  'f-chord': { bd: 'Three chords, very many songs' }, 'thumb-under': { mou: 'Sharp, flat and natural' }, 'whole-chords': { bd: 'From F to G7' },
  pedal: { bra: 'Same chord, new pedal', can: 'Songs without the pedal' }, 'songs-from-chords': { ds: 'Where is the tune?', blo: 'A chord on every beat' },
  'dotted-notes': { don: 'The short note leads on' }, 'broken-chords': { lb: 'Now add the pedal' }, 'play-through': { osg: 'For someone, if you like' },
  'song-of-your-own': { fe: 'Make your sheet easier', can: 'One new thing at a time' },
};
if (!wanted.length) for (const { id: step, songs: own, points } of steps.slice(7)) {
  where = step;
  for (const { id, after = 0 } of own) {
    const card = WAITS[step]?.[id];
    need(after === (card ? points.findIndex(({ title }) => title === card) + 1 : 0), `${id} waits for ${after} cards, and it needs ${card ? `“${card}”` : 'none'}`);
  }
}

// ---------- a chord that is new for the left hand was shown to it before the song: on a card, in an exercise, or in the words beside the song ----------
if (!wanted.length) {
  const [met, shown] = [new Set(), new Set()];
  const together = (keys) => [...keys].sort((a, b) => a - b).join();
  const showLeft = ({ keys, staff } = {}) => {
    if (keys?.l) shown.add(together(keys.l.map((one) => [one].flat()[0])));
    for (const note of staff?.l?.split(/[\s|]+/) ?? []) shown.add(together(note.split(':')[0].split('+').map(numberOf)));
  };
  for (const { id: step, points, mistakes, drills, songs: own } of steps) {
    where = step;
    for (const { show } of [...points, ...mistakes]) showLeft(show);
    for (const { kind, hand, pairs } of drills) if (kind === 'changes' && hand === 'l') pairs.flat().forEach((chord) => met.add(chord));
    for (const entry of own) if (entry.view === 'tune' && entry.level > 2 && entry.hand !== 'r') for (const chord of new Set(excerpt(songs.get(entry.id).piano, entry).chords.flatMap((bar) => bar.split(' ').filter(Boolean)))) {
      const keys = together(shapeFor(chord, 'l', entry.level === 3 ? 2 : 3).map(([key]) => key));
      need(met.has(chord) || shown.has(keys) || new RegExp(`\\b${chord}\\b`).test(entry.how), `${chord} is new for the left hand in ${entry.id}, and neither a card nor the words say how it goes`);
      met.add(chord);
    }
  }
}

// ---------- the bars of a part of a song add up as they stand on the page ----------
if (!wanted.length) for (const step of steps) for (const entry of step.songs.filter(({ bars }) => bars)) {
  where = `${step.id}, ${entry.id}, bars ${entry.bars.join(' to ')}`;
  const { pickup, tune, beats } = excerpt(songs.get(entry.id).piano, entry);
  const long = (notes) => notes.reduce((sum, note) => sum + note.beats, 0);
  const text = (notes) => notes.map((note) => `${note.keys}:${note.beats}`).join(' ');
  // Only the last bar can be shorter, by the upbeat that stands before the first one and comes again in it.
  tune.forEach((notes, i) => need(Math.abs(long(notes) - beats) < 1e-6 || (i === tune.length - 1 && Math.abs(long(notes) + long(pickup) - beats) < 1e-6), `bar ${i + 1} on the page has ${long(notes)} beats, and not ${beats}`));
  need(!pickup.length || !text(tune.at(-1)).endsWith(` ${text(pickup)}`), 'the last bar ends with the notes before bar 1, and they come before every round anyway');
}

// ---------- in the song list a tune in which a finger goes over the thumb, or the thumb under the hand, waits for the step about it ----------
if (!wanted.length) {
  const [{ pianoSkill, levelNow }, { pianoPieces }] = await Promise.all(['shell/pianoSongs.ts', 'music/piece.ts'].map(load));
  where = 'the song list without “The thumb passes under”';
  for (const piece of pianoPieces) {
    const notes = arrange(piece.song, 1).bars.flatMap(({ right }) => right);
    // After a long note the hand has time to go there without that.
    const crosses = notes.some(({ keys: [key], fingers: [finger] }, i) => { const { keys: [last], fingers: [from], beats } = notes[i - 1] ?? { keys: [], fingers: [] }; return beats < 3 && ((key < last && from === 1 && finger > 1) || (key > last && from > 1 && finger === 1)); });
    // A step that brings the whole song shows what is in it. So these are all other steps.
    const others = steps.filter(({ id, songs: own }) => id !== 'thumb-under' && !own.some((entry) => entry.id === piece.id && !entry.bars && !entry.part));
    need(!crosses || !levelNow(piece, pianoSkill(steps, others, steps, { cards: {} })), `${piece.title} can be played already, and a finger goes over the thumb in it, or the thumb under the hand`);
  }
}

// ---------- the signs for silence come before the first tune that begins its bars with one ----------
if (!wanted.length) {
  const step = steps.find(({ id }) => id === 'read-by-step');
  const saints = step.songs.find(({ id }) => id === 'sa');
  where = step.id;
  need(saints?.after === step.points.findIndex(({ show }) => show && 'staff' in show && show.staff.rests) + 1, 'When the Saints does not wait for the card that explains its rests');
}

// ---------- the first songs for both hands: people stop where the low note changes, so the bars that are offered as the hard ones have such a change ----------
if (!wanted.length) {
  const { hardBars } = await load('lessons/songs.ts');
  for (const step of steps.slice(3, 5)) for (const entry of step.songs.filter(({ level, hand }) => level === 2 && !hand)) {
    where = step.id;
    const song = songs.get(entry.id);
    const { a, b } = hardBars(song, entry);
    const low = arrange(excerpt(song.piano, entry), entry.level).bars.slice(a, b + 1).flatMap(({ left }) => left.flatMap(({ keys }) => keys));
    need(new Set(low).size > 1, `the hard bars of ${song.title} are ${a + 1} to ${b + 1}, and the left hand has the same key in all of them`);
  }
}

// ---------- the rhythms to echo in steps 2 to 5 are from two bars of a song of the same step ----------
if (!wanted.length) for (const step of steps.slice(1, 5)) {
  where = step.id;
  const sung = new Set(step.songs.flatMap(({ id }) => { const bars = songs.get(id).piano.tune.map((notes) => notes.map(({ beats }) => beats).join(' ')); return bars.slice(1).map((bar, i) => `${bars[i]} | ${bar}`); }));
  for (const rhythm of step.rhythms) need(sung.has(rhythm), `no song of the step has the rhythm ${rhythm}`);
}

// ---------- the tunes: on every level each note is struck, by the right hand or, where the song says so, by the left thumb ----------
if (!wanted.length) {
  const { standPiece } = await load('piano/stand.ts');
  for (const { piano: song } of pianoLibrary.filter(({ piano }) => !isChart(piano))) for (const level of [1, 2, 3, 4, 5]) {
    where = `${song.title}, level ${level}`;
    const sounds = standPiece(song).sounds('notes', level).filter((sound) => !sound.silent);
    let at = -song.pickup.reduce((sum, note) => sum + note.beats, 0);
    for (const { keys, beats, left } of [...song.pickup, ...song.tune.flat()]) {
      need(!keys.length || sounds.some((sound) => sound.hand === (left ? 'l' : 'r') && Math.abs(sound.at - at) < 1e-6 && keys.every((key) => sound.pitches.includes(key))), `the key ${keys} on beat ${at} of the tune is not struck`);
      at += beats;
    }
    const [right, low] = ['r', 'l'].map((hand) => sounds.filter((sound) => sound.hand === hand));
    need(!right.some((r) => low.some((l) => r.at < l.at + l.beats - 1e-6 && l.at < r.at + r.beats - 1e-6 && r.pitches.some((key) => l.pitches.includes(key)))), 'both hands want the same key at the same time');
    need(!plays(rightHandOnly(arrange(song, level)), 'l'), 'with the right hand alone the left hand still has a note');
    // In a bar where the left thumb takes a note of the tune, the left hand waits for it. Only where the song says so it has its low note or its chord before that.
    if (level > 1) arrange(song, level).bars.forEach((bar, i) => {
      const nth = song.tune[i]?.findIndex((note) => note.left) ?? -1;
      if (nth < 0) return;
      const from = song.tune[i].slice(0, nth).reduce((sum, note) => sum + note.beats, 0);
      const early = bar.left.filter((step) => step.keys.length && step.at < from);
      need(early.length > 0 === !!song.under?.includes(i + 1) && early.every((step) => step.at + step.beats <= from), `bar ${i + 1}: before the left thumb takes over on beat ${from + 1} the left hand has ${early.length} notes`);
    });
  }
}

// ---------- the chord songs: every note is written as its chord has it, so Fm has an A flat and no G sharp ----------
if (!wanted.length) {
  const { spell } = await load('piano/music/keys.ts');
  const LETTERS = 'CDEFGAB';
  for (const { piano: song } of pianoLibrary.filter(({ piano }) => isChart(piano))) for (const level of [2, 3, 4, 5]) {
    where = `${song.title}, level ${level}`;
    for (const { right, left, chords } of arrange(song, level).bars) for (const step of [...right, ...left]) step.keys.forEach((key, i) => {
      const { name } = chords.filter(({ at }) => at <= step.at).at(-1);
      const { letter, sign } = spell(key, song.key, step.signs?.[i]);
      // Counted from the letter of its name, the notes of a chord are two, four and six letters up. Only chords with a number like sus4 or 6 have others.
      const up = (LETTERS.indexOf(letter) - LETTERS.indexOf(name[0]) + 7) % 7;
      need(up % 2 === 0 || /sus|add|6|9|11|13/.test(name), `${name} is written with ${letter}${['b', '', '#'][sign + 1]}`);
    });
  }
}

// ---------- short notes are joined when they share a beat, and only then, also before bar 1 ----------
if (!wanted.length) {
  const { write } = await load('piano/music/written.ts');
  let looked = 0;
  for (const { piano: song } of pianoLibrary) for (const level of song.tune.length ? [1, 2, 3, 4, 5] : [2, 3, 4, 5]) {
    where = `${song.title}, level ${level}, as it is written`;
    const [beat, short] = song.unit === 8 ? [3, 2] : [1, 1];
    // The notes before bar 1 stand at the end of their bar.
    const lead = song.beats - song.pickup.reduce((sum, { beats }) => sum + beats, 0);
    const beatOf = ({ bar, at }) => `${bar}, ${Math.floor((at + (bar < 0 ? lead : 0)) / beat + 1e-6)}`;
    for (const { abc, right, left } of write(arrange(song, level), { fingers: false, chordNames: false, words: false })) for (const [voice, steps] of [['R', right], ['L', left]]) {
      const text = abc.split('\n').find((row) => row.startsWith(`[V:${voice}]`))?.slice(5).replace(/\(3:2:\d+/g, '');
      if (!text) continue;
      // Notes with nothing between them hang on one beam.
      const written = [];
      let end = 0;
      for (const { 0: sign, index } of text.matchAll(/(?:\[[^\]|]+\]|[_=^]*[A-Ga-gz][,']*)[\d/]*-?/g)) {
        written.push(index === end);
        end = index + sign.length;
      }
      if (!need(written.length === steps.length, `${written.length} notes and rests are written, and there are ${steps.length}`)) continue;
      steps.forEach((step, i) => {
        const before = steps[i - 1];
        if (!before) return;
        looked += 1;
        const share = [before, step].every(({ keys, beats }) => keys.length && beats < short) && beatOf(before) === beatOf(step);
        need(written[i] === share, `bar ${step.bar + 1}, beat ${step.at + 1}: the note is ${written[i] ? '' : 'not '}joined to the one before it`);
      });
    }
  }
  console.log(`${looked} neighbours are joined, or not, as their beats are`);
}

// ---------- leaving steps out on this road: the tiles of "Place me again", the carols, and the first step ----------
if (!wanted.length) {
  const [{ TILES }, plan, move, store] = await Promise.all(['lessons/tiles.ts', 'lessons/plan.ts', 'shell/move.ts', 'lib/progress.ts'].map(load));
  const course = { instrument: 'piano', steps };
  const place = (id) => steps.findIndex((step) => step.id === id);
  const number = (step) => steps.indexOf(step) + 1;
  const DAY = 86_400_000;
  const SPRING = new Date(2027, 2, 1, 18).getTime();
  const YULE = new Date(2026, 11, 24, 18).getTime();
  const tiles = TILES.piano;
  where = 'the tiles of the piano';
  need(tiles.length === 10, `${tiles.length} tiles`);
  for (const tile of tiles) {
    need(tile.steps.length > 0 && tile.steps.every((id) => place(id) >= 0), `"${tile.name}" names a step that does not exist`);
    need(tile.steps.every((id, i) => !i || place(id) > place(tile.steps[i - 1])), `"${tile.name}" has its steps not in the order of the road`);
    need(!tile.steps.some((id) => steps[place(id)]?.winter), `"${tile.name}" stands for the carols, which are only on the road in winter`);
    need(!GUITAR.test(`${tile.name} ${tile.say}`), `"${tile.name}" has a word of the guitar`);
    need(![...songs.values()].some(({ shelf, title }) => shelf === 'xmas' && tile.say.includes(title)), `"${tile.name}" names a carol, and the tiles stand there all year`);
    short(`"${tile.name}"`, tile.say, 34);
    // What a tile counts is what the checks of its steps count: the same number with the same two chords, and none left out.
    const counts = tile.steps.flatMap((id) => steps[place(id)]?.check.items ?? []).flatMap(({ ask }) => [...ask.matchAll(/(\d+) or more changes with (\S+) and ([^\s,?.]+)/g)].map(([, n, a, b]) => ({ n, pair: `${a} and ${b}` })));
    for (const [, n] of tile.say.matchAll(/(\d+) or more/g)) need(counts.some((count) => count.n === n), `"${tile.name}" says ${n} or more, and no check of its steps asks for that`);
    // A tile whose steps count changes carries every count. Without it, it would be the easiest tile to tick.
    for (const { n, pair } of counts) need(tile.say.includes(pair) && tile.say.includes(`${n} or more`), `"${tile.name}" stands for a check that counts ${n} or more changes with ${pair} and does not say so`);
  }
  const inTiles = tiles.flatMap((tile) => tile.steps);
  need(new Set(inTiles).size === inTiles.length, `a step stands in two tiles: ${inTiles.filter((id, i) => inTiles.indexOf(id) !== i)}`);
  need(steps.length - inTiles.length === 7, `${steps.length - inTiles.length} steps have no tile`);

  where = 'placed on the piano road';
  const ticks = (...on) => tiles.map((_, i) => on.includes(i + 1));
  const today = (progress, now = SPRING) => plan.currentStep(steps, progress, now);
  // Two notes for each chord are known, both hands together are not: the place is "both hands", and the road walks past the chords later.
  const some = move.placed(course, store.noProgress(), ticks(1, 2, 3, 6), SPRING);
  need(some.start === 'finding' && today(some)?.id === 'both-hands' && ['sit-and-sound', 'tune-by-ear', 'read-by-step', 'c-and-g7', 'f-chord'].every((id) => some.done[id]?.how === 'skipped') && Object.keys(some.done).length === 5, `the tiles 1, 2, 3 and 6 lead to step ${number(today(some))}`);
  const on = { ...some, done: { ...some.done, ...Object.fromEntries(['both-hands', 'two-whole-songs', 'connected-notes', 'moving-hand'].map((id) => [id, { at: SPRING, how: 'lesson' }])) } };
  need(today(on)?.id === 'three-beats', `after "The hand moves" the road goes to step ${number(today(on))}, not past the two chord steps`);
  // Steps without a tile are never touched. On this road one of them, "The thumb passes under", lies between two tiles.
  const without = steps.filter((step) => !inTiles.includes(step.id));
  need(place('thumb-under') > place('three-beats') && place('thumb-under') < place('read-jumps') && without.some((step) => step.id === 'thumb-under'), 'the step about the thumb does not lie between two tiles any more: choose another one for this check');
  const all = move.placed(course, store.noProgress(), ticks(1, 2, 3, 4, 5, 6, 7, 8, 9, 10), SPRING);
  need(Object.keys(all.done).sort().join() === [...inTiles].sort().join() && without.every((step) => !all.done[step.id]) && today(all)?.id === 'thumb-under', `with every tile ticked ${Object.keys(all.done).length} steps are left out, and the place is step ${number(today(all))}`);
  const jumps = move.placed(course, store.noProgress(), ticks(8), SPRING);
  need(Object.keys(jumps.done).join() === 'read-jumps' && today(jumps) === steps[0], `the tile "Reading jumps" alone leaves out: ${Object.keys(jumps.done)}`);
  const left = move.placed(course, { ...all, done: { ...all.done, 'thumb-under': { at: SPRING - DAY, how: 'skipped' }, pedal: { at: SPRING - DAY, how: 'skipped' } } }, ticks(1, 2, 3), SPRING + DAY);
  need(left.done['thumb-under']?.at === SPRING - DAY && left.done.pedal?.at === SPRING - DAY && !left.done['read-jumps'] && !left.done['both-hands'], 'a step without a tile that was left out is opened by the tiles');
  // A skip leaves out one of the two steps of a tile. Then the tile stands without a tick, and when the player leaves it
  // as it stands, nothing is opened: nobody asked for that.
  const four = { ...store.noProgress(), start: 'nothing', done: Object.fromEntries(steps.slice(0, 3).map((step) => [step.id, { at: SPRING - DAY, how: 'lesson' }])) };
  const [past] = move.skipsFrom(course, four, SPRING);
  const stood = move.ticksOf('piano', past.after);
  need(past.to.id === 'two-whole-songs' && past.out.map((step) => step.id).join() === 'both-hands' && move.tileState(tiles[3], past.after) === 'open' && !stood[3], `the first skip from step 4 leads to ${past.to.id}`);
  const untouched = move.placed(course, past.after, stood, SPRING + DAY);
  need(JSON.stringify(untouched.done) === JSON.stringify(past.after.done) && today(untouched)?.id === 'two-whole-songs', `the tiles as they stood open ${Object.keys(past.after.done).filter((id) => !untouched.done[id])} and lead to step ${number(today(untouched))}`);
  const further = move.placed(course, past.after, stood.map((tick, i) => tick || i === 7), SPRING + DAY);
  need(further.done['both-hands']?.at === SPRING && further.done['read-jumps']?.how === 'skipped' && today(further)?.id === 'two-whole-songs', 'a tick on a later tile opens a step that was skipped in another tile');
  // The tile ticked leaves the other step out as well. The tick taken away again opens both.
  const both = move.placed(course, past.after, stood.map((tick, i) => tick || i === 3), SPRING + DAY);
  need(both.done['both-hands']?.at === SPRING && both.done['two-whole-songs']?.at === SPRING + DAY && move.tileState(tiles[3], both) === 'ticked', 'a tick on a tile of which one step was skipped does not leave the other one out');
  const neither = move.placed(course, both, move.ticksOf('piano', both).map((tick, i) => tick && i !== 3), SPRING + 2 * DAY);
  need(!neither.done['both-hands'] && !neither.done['two-whole-songs'] && today(neither)?.id === 'both-hands', 'a tick that is taken away does not open the steps of its tile');
  // The first step never comes back with one question on this road. Left out, it comes back once with its whole check.
  const week = { ...some, cards: { 'both-hands': 1 }, checks: { 'both-hands': { at: SPRING + DAY, yes: [false, false, false, false] } }, sessions: [1, 3].map((days) => ({ at: SPRING + days * DAY, step: 'both-hands', minutes: 15, long: true })) };
  const first = plan.planSession(steps, pianoLibrary, week, SPRING + 7 * DAY, 'long', 'piano').find((block) => block.kind === 'check');
  need(first?.step === steps[0].id && first.leftOut && !first.items, `a week after the placement the session brings ${JSON.stringify(first)}`);
  need(!plan.planSession(steps, pianoLibrary, week, SPRING + 6 * DAY, 'long', 'piano').some((block) => block.leftOut), 'a step that was left out comes back before a week is over');

  where = 'the carols';
  const carols = steps.find((step) => step.winter);
  const before = steps.slice(0, place(carols.id));
  const far = { ...store.noProgress(), start: 'nothing', done: Object.fromEntries(before.slice(0, -1).map((step) => [step.id, { at: YULE - DAY, how: 'lesson' }])) };
  // In winter the carols are a step like any other: one can land on them and one can leave them out.
  const inWinter = move.skipsFrom(course, far, YULE);
  need(inWinter[0]?.to === carols && inWinter[1]?.to === steps.at(-1) && inWinter[1].out.includes(carols), `in winter the skips from step ${number(today(far, YULE))} lead to ${inWinter.map((skip) => number(skip.to))}`);
  need(inWinter.every((skip) => today(skip.after, YULE) === skip.to), 'a skip promises a step that Today does not show afterwards');
  const out = inWinter[1].after;
  need(out.done[carols.id]?.how === 'skipped' && plan.road(steps, YULE, out).includes(carols), 'the carols that were left out in winter are not on the road in winter');
  // In spring they are gone again: being left out is nothing the player did. A step that was really begun or finished stays.
  need(!plan.road(steps, SPRING, out).includes(carols) && plan.road(steps, SPRING, out).length === steps.length - 1, 'the carols stay on the road in spring only because they were left out');
  need(plan.road(steps, SPRING, { ...out, sessions: [{ at: YULE, step: carols.id, minutes: 15, long: true }] }).includes(carols) && plan.road(steps, SPRING, { ...out, done: { ...out.done, [carols.id]: { at: YULE, how: 'check' } } }).includes(carols), 'the carols that were begun or finished are gone in spring');
  // A skip in spring does not touch them, and they are no place to land on.
  const inSpring = move.skipsFrom(course, far, SPRING);
  need(inSpring.length === 1 && inSpring[0].to === steps.at(-1) && !inSpring[0].after.done[carols.id], `in spring the skips lead to ${inSpring.map((skip) => number(skip.to))}`);
  // Left out, they come back with their check in winter only.
  const later = (now) => ({ ...out, done: Object.fromEntries(Object.entries(out.done).map(([id, entry]) => [id, id === carols.id ? entry : { ...entry, at: now - DAY }])), cards: { [steps.at(-1).id]: 1 }, sessions: [3, 2].map((days) => ({ at: now - days * DAY, step: steps.at(-1).id, minutes: 15, long: true })) });
  const back = (now) => plan.planSession(steps, pianoLibrary, later(now), now, 'long', 'piano').find((block) => block.leftOut);
  need(back(YULE + 8 * DAY)?.step === carols.id && !back(SPRING + 90 * DAY), 'the carols that were left out come back in summer, or do not come back in winter');
}

const shown = steps.filter((step) => !wanted.length || wanted.includes(step.id));
console.log(`${shown.length} steps, chords ${[...taught].join(' ')}, ${new Set(shown.flatMap((step) => step.songs.map((song) => song.id))).size} songs, ${shown.reduce((sum, step) => sum + step.sessions, 0)} sessions`);
for (const problem of [...new Set(problems)]) console.log(`  ${problem}`);
console.log(problems.length ? `${new Set(problems).size} problems` : 'no problems');
process.exitCode = problems.length ? 1 : 0;
