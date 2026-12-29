// Checks the roads of both instruments, without a browser. For the guitar every step may only ask for chords that were
// taught by then, every song, drawing and place it names must exist, and every speed must be reachable (the steps of the
// piano have a test of their own for this, piano-road.mjs). Every chord a step puts on the screen has a box that can be
// drawn, no song that is played all year needs a chord of a winter step, every strum sounds as its marks say, and every
// exercise fits into the minutes the plan gives it. Players that are made up then walk both roads: the sessions must
// add up, none may ask them for something no card has shown, none may be held up by long pauses, and what an older version
// of the app has stored must do no harm. The first numbers that are kept for good, the sessions of a week and what the last
// page of a session says have their checks after that, and so have the numbers of the page "So far" and the pages of a step
// that is read on the Road. Run it with: node tools/tests/lessons.mjs [--read] [--sessions] [--guitar] [--evenings] [--keep <folder>]
// With --guitar the walks at the piano are left out, and two checks of what comes after the winter step, on both instruments. That takes half the time. With --keep the progress of the first player before every session goes into files, as starting points for the browser.
// Those of the piano go into a folder beside it, whose name ends with -piano.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const kept = new Map();
globalThis.window = { localStorage: { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, String(value)), removeItem: (key) => kept.delete(key) } };

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../app');
const { runnerImport } = await import(pathToFileURL(createRequire(path.join(app, 'package.json')).resolve('vite')).href);
const load = async (file) => (await runnerImport(path.join(app, 'src', file), { configFile: false, root: app, logLevel: 'error' })).module;
const [{ steps: written }, { steps: pianoSteps }, { pianoLibrary }, plan, days, pieces, strum, store, { TILES }, move, picks, shellSongs, made] = await Promise.all(['lessons/guitar.ts', 'lessons/piano/road.ts', 'lessons/piano/songs.ts', 'lessons/plan.ts', 'lessons/day.ts', 'lessons/songs.ts', 'lib/strum.ts', 'lib/progress.ts', 'lessons/tiles.ts', 'shell/move.ts', 'shell/road.ts', 'shell/songs.ts', 'lessons/made.ts'].map(load));
const [last, goals, week, sofar, { PIANO }] = await Promise.all(['lessons/last.ts', 'lib/goal.ts', 'shell/Week.tsx', 'lib/sofar.ts', 'lessons/things.ts'].map(load));
const library = JSON.parse(fs.readFileSync(path.join(app, 'src/data/library.json'), 'utf8'));
const songs = new Map(library.songs.map((song) => [song.id, song]));
// On the guitar a carol is in its step only in winter. For the rest of the year another song has its place. So this road has two
// forms, and what is about songs is checked in both. Where nothing else is said, `steps` is the one for most of the year.
const [steps, stepsInWinter] = [false, true].map((cold) => pieces.inItsTime(written, cold));
const art = new Set(fs.readdirSync(path.join(app, 'src/art')).filter((f) => f.endsWith('.svg')).map((f) => f.slice(0, -4)));
const SKETCHES = ['strings', 'first-tab', 'read-box', 'frets', 'blocks', 'loops', 'capo', 'angle', 'small', 'land', 'covered', 'swap', 'five'];

const problems = [];
let where = '';
const need = (fine, text) => { if (!fine) problems.push(`${where}: ${text}`); return Boolean(fine); };
const words = (text) => text.trim().split(/\s+/).length;
const STAGES = ['Foundations', 'Beginner', 'Improver'];

// ---------- the words, the pictures and the songs ----------

const checkMarks = (marks, beats) => {
  need(marks.length === beats * (beats === 6 ? 1 : 2), `the strum ${marks} does not fill ${beats} beats`);
  need(/^[DUduBX-]+$/.test(marks), `the strum ${marks} has a sign the app does not know`);
};
/** In 6/8 the beat is an eighth note, so the numbers are higher. */
const checkTempos = (from, to, what, beats = 4) => need(from >= 40 && to <= (beats === 6 ? 200 : 170) && from <= to, `${what}: strange speeds, ${from} to ${to}`);

/** `taught` is left out where the picture may show any chord. */
function checkShow(show, taught) {
  if (!show) return;
  const shape = (name) => { need(library.shapes[name], `there is no chord box for ${name}`); need(!taught || taught.has(name.split(' ')[0]) || taught.has(name), `shows ${name}, which was not taught yet`); };
  if ('art' in show) for (const name of [show.art].flat()) need(art.has(name) || (art.has(`${name}-good`) && art.has(`${name}-bad`)), `there is no drawing "${name}"`);
  else if ('chords' in show) show.chords.forEach(shape);
  else if ('either' in show) show.either.forEach(shape);
  else if ('halves' in show) { shape(show.halves); const fingers = Object.values(library.shapes[show.halves]).flatMap((v) => (v === 'x' || !v[1] ? [] : [v[1]])); need(show.first.every((f) => fingers.includes(f)), `${show.halves} has no finger ${show.first}`); }
  else if ('strum' in show) for (const bar of show.strum) { checkMarks(bar.marks, bar.beats); if (bar.chord) shape(bar.chord); for (const place of Object.keys(bar.notes ?? {})) need(bar.marks[place] !== undefined, `no mark ${place} in ${bar.marks}`); }
  else if ('tab' in show) { const song = songs.get(show.tab); if (need(song?.tab, `no tab for ${show.tab}`)) need(show.bars[0] >= 1 && show.bars[1] <= song.tab.length, `${song.title} has no bars ${show.bars}`); }
  else if ('note' in show) need(show.note[0] >= 1 && show.note[0] <= 6 && show.note[1] >= 0 && show.note[1] <= 12, `strange note ${show.note}`);
  else if ('sketch' in show) need(SKETCHES.includes(show.sketch), `there is no sketch "${show.sketch}"`);
  else need('say' in show || show.tune === true, `a picture of an unknown kind: ${Object.keys(show)}`);
}

function checkSong(entry, taught) {
  const song = songs.get(entry.id);
  if (!need(song, `there is no song "${entry.id}"`)) return;
  const name = `${song.title} (${entry.view})`;
  if (entry.part) need(song.parts?.some((part) => part.name === entry.part), `${name} has no part "${entry.part}"`);
  if (entry.wide) need(entry.view === 'chords' && !song.tab.length, `${name}: only a chord chart can be made wider`);
  // The bars the player sees, which is what every number of a bar means.
  const whole = pieces.simplified(song, { part: entry.part });
  if (entry.bars && !need(entry.bars[0] >= 1 && entry.bars[0] <= entry.bars[1] && entry.bars[1] <= whole.chords.length && !entry.wide, `${name} has no bars ${entry.bars}`)) return;
  const seen = pieces.simplified(song, { part: entry.part, bars: entry.bars, wide: entry.wide });
  const played = pieces.simplified(song, entry);
  need(!(entry.first && entry.swap && Object.keys(entry.swap).some((bar) => bar.includes(' '))), `${name}: only the first chord, and a whole bar replaced`);
  need(!(entry.full || entry.mine) || entry.view === 'chords', `${name}: a tune has no strum to begin with`);
  need(!entry.full || (entry.strum && played.chords.every((bar) => bar.split(' ').length === 1)), `${name} begins with the whole strum, but it has none, or bars with two chords`);
  const missing = pieces.chordsNeeded(song, entry).filter((chord) => !taught.has(chord));
  need(!missing.length, `${name} needs ${missing.join(', ')}, not taught yet`);
  if (entry.view === 'tune') { need(song.tab?.length, `${name} has no tab`); need(entry.level >= 1 && entry.level <= 5, `${name}: level ${entry.level}`); need(!entry.strum, `${name} has a strum`); }
  else { need(song.chords?.length, `${name} has no chords`); if (entry.strum) { checkMarks(entry.strum, song.beats); need(strum.rungsTo(song.beats, entry.strum).at(-1) === entry.strum, `${name}: the strum has no way up to it`); } }
  for (const [chord, instead] of Object.entries(entry.swap ?? {})) { need(seen.chords.some((bar) => bar.replace('*', '') === chord || bar.replace('*', '').split(' ').includes(chord)), `${name} has no ${chord} to replace`); for (const one of instead.split(' ')) need(library.shapes[one], `there is no chord box for ${one}`); }
  for (const chord of entry.mine ?? []) need(played.chords.some((bar) => bar.replace('*', '').split(' ').includes(chord)), `${name} has no ${chord}`);
  if (entry.first) need(seen.chords.some((bar) => bar.split(' ').length > 1), `${name}: every bar has one chord anyway`);
  const bars = entry.view === 'tune' ? seen.tab.length : seen.chords.length;
  if (entry.loop) need(entry.loop[0] >= 1 && entry.loop[0] <= entry.loop[1] && entry.loop[1] <= bars, `${name} has no bars ${entry.loop}`);
  need(entry.tempos.length > 0 && entry.tempos.every((t, i) => !i || t > entry.tempos[i - 1]), `${name}: the speeds do not rise`);
  if (entry.tempos.length) checkTempos(entry.tempos[0], entry.tempos.at(-1), name, song.beats);
}

function checkExercise(drill, taught, name) {
  const known = (chord) => { need(library.shapes[chord], `there is no chord box for ${chord}`); need(taught.has(chord), `${name} uses ${chord}, which was not taught yet`); };
  if (drill.kind === 'changes') { drill.pairs.flat().forEach(known); need(drill.pairs.length > 0 && drill.target >= 20 && drill.target <= 40, `${name}: a strange goal`); need(new Set(drill.pairs.map((p) => store.pairName(...p))).size === drill.pairs.length, `${name} has a pair twice`); }
  if (drill.kind === 'strum') { checkMarks(drill.marks, drill.beats); (drill.chords ?? []).forEach(known); checkTempos(drill.from, drill.target, name); need(!(drill.chords && drill.string), `${name}: chords and one string`); }
  if (drill.kind === 'changes' && drill.enough) need(drill.enough >= 15 && drill.enough < drill.target, `${name}: ${drill.enough} is enough for a goal of ${drill.target}`);
  if (drill.kind === 'strings') { need(drill.chords.length === 1, `${name}: the app picks one chord at a time`); drill.chords.forEach(known); }
  if (drill.kind === 'tries') checkShow(drill.show, taught);
  if (drill.kind === 'click') checkTempos(drill.tempo, drill.tempo, name);
  if (drill.kind === 'song') { checkSong(drill.song, taught); need(drill.minutes >= 1 && drill.minutes <= 5, `${name} lasts ${drill.minutes} minutes`); }
  if (drill.kind === 'loop') {
    checkSong(drill.song, taught);
    const song = songs.get(drill.song.id);
    const bars = pieces.simplified(song, drill.song)[drill.song.view === 'tune' ? 'tab' : 'chords'].length;
    need(drill.within[0] >= 1 && drill.within[1] <= bars && drill.within[0] + drill.bars - 1 <= drill.within[1], `${name}: ${song.title} has no such bars`);
    if (drill.start) need(drill.start >= drill.within[0] && drill.start + drill.bars - 1 <= drill.within[1], `${name} cannot begin at bar ${drill.start}`);
    checkTempos(drill.from, drill.target, name);
    need((drill.target - drill.from) % 4 === 0, `${name}: steps of 4 do not lead from ${drill.from} to ${drill.target}`);
  }
}

/** A question that comes back alone says what to do for it, and the exercise is one for this question. */
function checkAlone(step, i, taught) {
  const { ask } = step.check.items[i];
  const { task, read, tools } = plan.toTry(step, [i]);
  const all = JSON.stringify([tools, tools.flatMap((tool) => (tool.song ? pieces.chordsNeeded(songs.get(tool.song.id), tool.song) : []))]);
  const by = (test) => tools.some(test);
  need(task || by((tool) => tool.kind === 'changes'), `nothing tells what to do for "${ask}"`);
  need(words(task) <= 40, `what to do for "${ask}" has ${words(task)} words`);
  need(!/\bcards?\b/i.test(task), `what to do for "${ask}" sends the player to a card, and there is none on that page`);
  tools.forEach((tool, n) => checkExercise(tool, taught, `tool ${n + 1} for "${ask}"`));
  need(tools.length <= 2 && !by((tool) => tool.minutes > 1), `"${ask}" alone takes too long`);
  for (const chord of [...taught].filter((name) => new RegExp(`\\b${name}(?![\\w/’])`).test(name === 'A' ? ask.replace(/^A |\. A /g, '') : ask))) need(all.includes(`"${chord}"`) || new RegExp(`\\b${chord}\\b`).test(task), `"${ask}" asks for ${chord}, but its exercise has none`);
  if (/when the click came back/.test(ask)) need(by((tool) => tool.click === 'drop'), `the click never falls silent for "${ask}"`);
  if (/while you read/.test(ask)) need(read, `nothing to read for "${ask}"`);
  if (/tries|ring when you pick|one by one/.test(ask)) need(by((tool) => tool.kind === 'strings'), `no strings to pick for "${ask}"`);
  if (/the song|the tune of When the Saints/.test(ask)) need(by((tool) => tool.kind === 'song') || /song/.test(task), `no song for "${ask}"`);
  if (/blues/.test(ask)) need(by((tool) => tool.song?.id === 'bl'), `no blues for "${ask}"`);
}

// ---------- what the screen and the speaker need ----------

const toolsOf = (step) => [...step.drills, ...step.check.tools, ...step.check.items.flatMap((item) => item.alone?.tools ?? [])];
/** Every song a step names: its songs, and those of its exercises and of its check. */
const entriesOf = (step) => [...step.songs, ...toolsOf(step).flatMap((tool) => (tool.kind === 'song' || tool.kind === 'loop' ? [tool.song] : []))];
const chordsOfShow = (show) => (!show ? [] : [...(show.chords ?? []), ...(show.either ?? []), ...(show.halves ? [show.halves] : []), ...(show.strum ?? []).flatMap((bar) => bar.chord ?? [])]);
const chordsOfTool = (tool) => (tool.kind === 'changes' ? tool.pairs.flat() : tool.kind === 'strum' || tool.kind === 'strings' ? tool.chords ?? [] : tool.kind === 'tries' ? chordsOfShow(tool.show) : []);
/** The chords of a song as a step plays it, bar by bar. */
const chordsPlayed = (entry) => { const song = songs.get(entry.id); return !song || entry.view !== 'chords' ? [] : pieces.simplified(song, entry).chords.flatMap((bar) => bar.replace('*', '').split(' ').filter(Boolean)); };
/** Every chord a step can put on the screen: on its cards, in its exercises and its check, and in the charts of its songs. */
const chordsOnScreen = (step) => new Set([
  ...step.chords,
  ...[...step.points, ...step.mistakes].flatMap(({ show, other }) => [...chordsOfShow(show), ...Object.keys(other ?? {})]),
  ...toolsOf(step).flatMap(chordsOfTool),
  ...entriesOf(step).flatMap(chordsPlayed),
]);
const boxOf = (name) => library.shapes[name] ?? library.shapes[name.split('/')[0]];
const lowestString = (name) => Math.max(...Object.entries(boxOf(name)).filter(([, at]) => at !== 'x').map(([string]) => Number(string)));

/** A chord box that can be drawn and strummed: six strings, each one left out, open, or pressed at a fret by a finger. */
function checkBox(name) {
  const shape = boxOf(name);
  if (!need(shape, `there is no chord box for ${name}`)) return;
  const all = [1, 2, 3, 4, 5, 6].map((string) => shape[string]);
  need(all.every((at) => at === 'x' || (Array.isArray(at) && (at[0] === 0 ? at.length === 1 : at[0] >= 1 && at[0] <= 5 && at[1] >= 1 && at[1] <= 4))), `the box of ${name} has a string without a fret or without a finger`);
  need(all.filter((at) => at !== 'x').length >= 2, `the box of ${name} has fewer than two strings that sound`);
}

/** A strum sounds as its marks say on every chord it is played with: one sound for every stroke, the bass note alone on the lowest string, a muted stroke muted and no other. */
function checkSounds(marks, beats, chords, name) {
  const struck = [...marks].filter((mark) => mark !== '-');
  need(struck.length > 0, `${name}: the strum ${marks} has no stroke`);
  for (const chord of new Set(chords)) {
    if (!boxOf(chord)) continue;
    const events = strum.strumBar({ beats, marks }, [chord], library.shapes);
    if (!need(events.length === struck.length, `${name}: ${marks} on ${chord} gives ${events.length} sounds for ${struck.length} strokes`)) continue;
    events.forEach((event, i) => {
      need(event.at >= 0 && event.at < beats && (!i || event.at > events[i - 1].at), `${name}: a stroke of ${marks} is outside its bar`);
      need(event.pitches.length >= 1 && event.pitches.every(Number.isFinite), `${name}: a stroke of ${marks} on ${chord} has no sound`);
      need(struck[i] !== 'B' || (event.strings.length === 1 && event.strings[0] === lowestString(chord)), `${name}: the bass note of ${chord} is not its lowest string`);
      need(Boolean(event.muted) === (struck[i] === 'X'), `${name}: in ${marks} on ${chord} the wrong stroke is muted`);
    });
  }
}

/** The exercise as its page plays it: every bar has the strokes of its marks. */
function checkStrumExercise(tool, name) {
  if (tool.string) return;
  checkSounds(tool.marks, tool.beats, tool.chords ?? [], name);
  const piece = made.strumPiece(tool);
  const sounds = piece.sounds('chords', piece.levels.chords.length);
  const strokes = [...tool.marks].filter((mark) => mark !== '-').length;
  need(sounds.length === strokes * (tool.chords?.length ?? 1), `${name}: ${sounds.length} sounds for ${strokes} strokes in ${tool.chords?.length ?? 1} bars`);
  need(sounds.every((sound) => sound.pitches.length >= 1), `${name}: a stroke without a sound`);
  // Without chords the left hand lies on the strings, and every stroke is muted.
  need(tool.chords || sounds.every((sound) => sound.muted), `${name}: quiet strings that ring`);
}

/** A song as its page plays it: at every strum on the way up, or as a tune, there is something to hear in every bar that has music. */
function checkPlays(entry) {
  const song = songs.get(entry.id);
  if (!song) return;
  const name = `${song.title} (${entry.view})`;
  const piece = made.entryPiece(song, entry);
  if (entry.view === 'tune') {
    const sounds = piece.sounds('notes', entry.level);
    need(sounds.length > 0 && sounds.every((sound) => sound.pitches.length >= 1 && sound.pitches.every(Number.isFinite)), `${name}: level ${entry.level} has nothing to hear`);
    need(piece.levels.notes.some((level) => level.n === entry.level), `${name} has no level ${entry.level}`);
    return;
  }
  const bars = pieces.simplified(song, entry).chords.map((bar) => bar.replace('*', '').split(' ').filter(Boolean));
  if (entry.strum) checkSounds(entry.strum, song.beats, bars.flat(), name);
  piece.levels.chords.forEach(({ n }) => {
    const sounds = piece.sounds('chords', n);
    need(bars.every((chords, b) => !chords.length || sounds.some((sound) => sound.bar === b)), `${name}: a bar without a strum at strum ${n}`);
    need(sounds.every((sound) => sound.pitches.length >= 1 && sound.pitches.every(Number.isFinite)), `${name}: a strum without a sound at strum ${n}`);
  });
  if (entry.strum) need(piece.strum(piece.levels.chords.length, bars.findIndex((chords) => chords.length === 1)).marks === entry.strum || bars.every((chords) => chords.length !== 1), `${name}: the last strum is not ${entry.strum}`);
}

/** How long a song lasts once through, as a step plays it. */
const secondsOf = (entry, tempo) => { const song = songs.get(entry.id); const seen = pieces.simplified(song, entry); return ((entry.view === 'tune' ? seen.tab.length : seen.chords.length) * song.beats * 60) / tempo; };
/** An exercise has three minutes in a session, and as many sessions as its turn lasts. */
const DRILL_MINUTES = 3;

/** An exercise fits into its minutes. `turn` is set for the exercises of a step, which get faster from session to session. */
function checkMinutes(tool, name, turn) {
  if (tool.kind === 'strum' && turn) {
    need((tool.target - tool.from) % 4 === 0, `${name}: steps of 4 do not lead from ${tool.from} to ${tool.target}`);
    const minutes = (tool.target - tool.from) / 4 + 1;
    need(minutes <= DRILL_MINUTES * turn, `${name}: ${minutes} clean minutes lead from ${tool.from} to ${tool.target}, and its ${turn} sessions have ${DRILL_MINUTES * turn}`);
  }
  // A minute for each pair and one more for the slower one.
  if (tool.kind === 'changes') need(tool.pairs.length <= DRILL_MINUTES - 1, `${name}: ${tool.pairs.length} pairs do not fit into ${DRILL_MINUTES} minutes`);
  if (tool.kind === 'song' && songs.get(tool.song.id) && tool.song.tempos.length) { const seconds = secondsOf(tool.song, tool.song.tempos[0]); need(seconds <= tool.minutes * 60, `${name}: once through lasts ${Math.round(seconds)} seconds, and it has ${tool.minutes * 60}`); }
  if (tool.kind === 'loop' && songs.get(tool.song.id)) { const seconds = (5 * (tool.within[1] - tool.within[0] + 1) * songs.get(tool.song.id).beats * 60) / tool.from; need(seconds <= DRILL_MINUTES * 60, `${name}: a set of five rounds lasts ${Math.round(seconds)} seconds at ${tool.from}`); }
}

/** The chords that are on the road in every month. A winter step is only there in winter. */
const allYear = new Set();
const isCarol = ({ id }) => songs.get(id)?.shelf === 'xmas';

/** Everything above, for one step. `taught` are the chords of all steps up to this one. */
function checkScreenAndSound(step, taught) {
  for (const chord of chordsOnScreen(step)) checkBox(chord);
  if (!step.winter) step.chords.forEach((chord) => allYear.add(chord));
  for (const entry of entriesOf(step)) {
    const song = songs.get(entry.id);
    if (!song) continue;
    // A step that is on the road all year can also be reached in winter by somebody who has left the winter step out.
    const winterOnly = pieces.chordsNeeded(song, entry).filter((chord) => taught.has(chord) && !allYear.has(chord));
    need(step.winter || !winterOnly.length, `${song.title} (${entry.view}) is played in every month and needs ${winterOnly.join(', ')}, which only a winter step teaches: outside winter no card has shown it`);
    checkPlays(entry);
  }
  for (const [i, tool] of toolsOf(step).entries()) {
    const drill = step.drills[i];
    const name = drill ? `"${drill.name}"` : `a tool of the check`;
    if (tool.kind === 'strum') checkStrumExercise(tool, name);
    checkMinutes(tool, name, drill ? step.turn ?? 3 : 0);
  }
  for (const { show } of [...step.points, ...step.mistakes]) for (const bar of show?.strum ?? []) checkSounds(bar.marks, bar.beats, bar.chord ? [bar.chord] : ['E'], `the strum ${bar.marks} on a card`);
}

/** The app plays and counts. It must never say that it heard or saw the player. */
const PRETENDS = /\b(the app|it|we|i)\s+(hears?|heard|listens?|listened|sees?|saw|notices?|noticed|detects?|recogni[sz]es?)\b/i;
const everyText = (value) => (typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(everyText) : []);
/** What names a carol, by its title or by the short name that a sentence would use. */
const CAROLS = new RegExp(`\\b(carols?|christmas|winter|jingle|rudolph|staffan|we wish you|god rest|drummer boy|housetop|santa|lucia|frosty|${library.songs.filter(({ shelf }) => shelf === 'xmas').map(({ title }) => title.replace(/[^\p{L}\p{N}' ]/gu, '.')).join('|')})\\b`, 'iu');
/** The tone of every text on both roads: it hears nothing, and it has no dash as a pause and no exclamation mark. One song has a mark in its title. */
const checkTone = (step) => { for (const text of everyText(step)) { need(!PRETENDS.test(text), `sounds as if the app had heard something: ${text}`); need(!/[\u2013\u2014]| - |  /.test(text), `odd dash or space: ${text}`); need(!text.replaceAll('Oh! Susanna', '').includes('!'), `an exclamation mark: ${text}`); } };

const taught = new Set();
const ids = new Set();
let stage = 0;
/** Everything that one step of the guitar has to keep. `cold`: in the form for the winter. */
const checkStep = (cold) => (step, n) => {
  where = `step ${n + 1} (${step.id})${cold ? ' in winter' : ''}`;
  need(!ids.has(step.id), 'the id is used twice');
  ids.add(step.id);
  need(STAGES.indexOf(step.stage) >= stage, `the stage ${step.stage} comes too late`);
  stage = Math.max(stage, STAGES.indexOf(step.stage));
  for (const chord of step.chords) { need(library.shapes[chord], `there is no chord box for ${chord}`); need(!taught.has(chord), `${chord} was already new in an earlier step`); taught.add(chord); }
  need(words(step.title) <= 5, `the title is too long: ${step.title}`);
  need(words(step.cue) <= 6, `the cue is too long: ${step.cue}`);
  need(step.goal.length <= 120, `the goal has ${step.goal.length} letters`);
  need(step.points.length >= 1 && step.points.length <= Math.max(5, step.sessions), `${step.points.length} cards`);
  for (const point of step.points) { need(words(point.text) <= 47, `card "${point.title}" has ${words(point.text)} words`); checkShow(point.show, taught); for (const [name, text] of Object.entries(point.other ?? {})) { need(library.shapes[name], `there is no chord box for ${name}`); need(words(text) <= 50, `card "${point.title}" for ${name} has ${words(text)} words`); } }
  need(step.points.some((point) => point.show), 'no card has a picture');
  need(step.mistakes.length >= 1 && step.mistakes.length <= 4, `${step.mistakes.length} mistakes`);
  for (const { mistake, notice, fix, show } of step.mistakes) { need(words(fix) <= 42, `the fix for "${mistake}" has ${words(fix)} words`); need(words(notice) <= 30, `"${mistake}": the sign has ${words(notice)} words`); checkShow(show, taught); }
  const { task, tools, items, show } = step.check;
  need(words(step.check.first ?? '') <= 30, `what to do before the first answer has ${words(step.check.first ?? '')} words`);
  need(!step.begin || (step.begin >= 1 && step.begin <= step.points.length), `${step.begin} cards in the first session`);
  for (const point of step.points) need(!point.rare || (step.chords.includes(point.rare) && point.show?.chords?.includes(point.rare)), `card "${point.title}" does not show ${point.rare}`);
  need(words(task) <= 62, `the task of the check has ${words(task)} words`);
  checkShow(show);
  tools.forEach((tool, i) => checkExercise(tool, taught, `tool ${i + 1} of the check`));
  need(items.length >= 3 && items.length <= 4, `the check has ${items.length} questions`);
  for (const [i, { ask, card, fix }] of items.entries()) {
    need(ask.includes('?'), `not a question: ${ask}`);
    // A question about a number has to find the two chords it asks about, so that the app can answer it from the count.
    checkAlone(step, i, taught);
    if (/or more changes/.test(ask)) { const alone = plan.toTry(step, [i]).tools; const pairs = alone.flatMap((tool) => tool.pairs ?? []); for (const list of [tools, alone]) need(pairs.length > 0 && plan.counted(ask, list, { changes: Object.fromEntries(pairs.map((pair) => [store.pairName(...pair), [{ n: 99, at: 5 }]])) }, 1) === true, `no count belongs to "${ask}"`); }
    need((card === undefined) !== (fix === undefined), `"${ask}" has to lead to one card or one mistake`);
    need(card === undefined || step.points[card], `"${ask}" leads to a card that is not there`);
    need(fix === undefined || step.mistakes[fix], `"${ask}" leads to a mistake that is not there`);
  }
  need(step.drills.length >= 1, 'no exercise');
  need(step.sessions <= 6 || step.drills.length > 1, `${step.sessions} sessions with the same exercise`);
  for (const drill of step.drills) { need(words(drill.how) <= 48, `"${drill.name}" has ${words(drill.how)} words`); checkExercise(drill, taught, `"${drill.name}"`); }
  need(step.songs.length >= 2 && step.songs.length <= 7, `${step.songs.length} songs`);
  for (const entry of step.songs) { checkSong(entry, taught); need(words(entry.how) <= 45, `${entry.id}: "how" has ${words(entry.how)} words`); }
  const kinds = new Set(step.songs.map((entry) => entry.view));
  need(kinds.size === 2 || n === 0, 'only one kind of song');
  const outside = (list) => list.filter((entry) => !isCarol(entry)).length;
  need(step.winter || n === 0 || (outside(plan.mainSongs(step)) > 0 && outside(plan.otherSongs(step)) > 0), 'nothing to play but carols');
  // No carol outside winter: not as a song, and not on a card, in an exercise or in the check, which are the same all year.
  if (!step.winter) {
    need(cold || !step.songs.some(isCarol), `outside winter it has ${step.songs.filter(isCarol).map(({ id }) => songs.get(id).title).join(', ')}`);
    const { songs: own, resting: _, from: __, ...rest } = step;
    need(!entriesOf({ ...step, songs: [] }).some(isCarol), `a carol in an exercise or in the check: ${entriesOf({ ...step, songs: [] }).filter(isCarol).map(({ id }) => id)}`);
    const named = everyText([rest, cold ? [] : own]).filter((text) => CAROLS.test(text) || isCarol({ id: text }));
    need(!named.length, `a carol outside winter: ${named.join(' | ')}`);
  }
  need(step.enough.length >= 1 && step.enough.length <= 2 && step.enough.every((ask) => ask.endsWith('?')), 'the questions for going on');
  // The number that lets the player go on is the same in the question, in the exercise and in a review.
  const go = Number(/(\d+) or more changes/.exec(step.enough[0])?.[1]);
  if (go) { const tool = tools.find((t) => t.kind === 'changes'); const drill = step.drills.find((d) => d.kind === 'changes'); need(drill.target === go && (!tool || (tool.enough ?? tool.target) === go), `${go} changes are enough to go on, but the exercise asks for ${drill.target} and a review for ${tool?.enough ?? tool?.target}`); }
  need(step.sessions >= 2 && step.sessions <= 15, `${step.sessions} sessions`);
  need(step.from.length >= 2 && step.from.every(([, page]) => /^https:\/\//.test(page)), 'the sources');
  checkTone(step);
  checkScreenAndSound(step, taught);
};
for (const cold of [true, false]) {
  for (const set of [taught, ids, allYear]) set.clear();
  stage = 0;
  (cold ? stepsInWinter : steps).forEach(checkStep(cold));
}

// A carol and the song that has its place in the other months are played in the same way, so the step is the same step.
for (const [n, step] of written.entries()) {
  where = `step ${n + 1} (${step.id})`;
  const [year, winter] = [steps[n], stepsInWinter[n]];
  need(!step.winter || !step.resting, 'a winter step has no other season');
  need(step.songs.every((entry) => !entry.carol?.carol), 'a carol with a carol');
  for (const [i, { carol, ...song }] of step.songs.entries()) {
    if (!carol) { need(step.winter || !isCarol(song), `${song.id} is a carol, and nothing has its place outside winter`); continue; }
    const name = `${songs.get(song.id)?.title} in the place of ${songs.get(carol.id)?.title}`;
    need(isCarol(carol) && !isCarol(song), `${name}: which of them is the carol?`);
    need(carol.view === song.view && !carol.last === !song.last && (carol.level ?? 0) === (song.level ?? 0), `${name}: one is a tune and one has chords, or one stands at the end`);
    // The strum may also be the one that the step has in its other songs.
    const strums = [carol, ...step.songs.filter((other) => !other.carol)].map((other) => other.strum);
    need(strums.includes(song.strum) || songs.get(carol.id).beats !== songs.get(song.id).beats, `${name}: another strum, ${song.strum} and not ${carol.strum}`);
    need(year.songs[i].id === song.id && !year.songs[i].carol && winter.songs[i].id === carol.id && winter.songs[i].how === carol.how, `${name}: the place in the two seasons`);
    need(pieces.inAnyTime(year).some((entry) => entry.how === carol.how) && pieces.inAnyTime(winter).some((entry) => entry.how === song.how), `${name}: the one that waits is lost`);
  }
  need(['mainSongs', 'otherSongs'].every((list) => plan[list](year).map((entry) => year.songs.indexOf(entry)).join() === plan[list](winter).map((entry) => winter.songs.indexOf(entry)).join()), 'the songs with the main thing are not the same ones in winter');
  need(new Set(year.songs.map((entry) => pieces.songKey(entry))).size === year.songs.length && new Set(winter.songs.map((entry) => pieces.songKey(entry))).size === winter.songs.length, 'two songs that cannot be told apart');
}

if (process.argv.includes('--read')) {
  for (const [n, step] of steps.entries()) {
    console.log(`\n${n + 1}. ${step.title} (${step.sessions}) ${step.chords.join(' ')}`);
    for (const entry of [...step.songs, ...(step.resting ?? [])]) { const song = songs.get(entry.id); console.log(`   ${entry.view.padEnd(6)} ${song.title}, ${entry.view === 'tune' ? `level ${entry.level}` : pieces.simplified(song, entry).chords.join(' | ')}  ${entry.tempos.join(' ')}`); }
  }
  console.log('');
}

// ---------- the sessions ----------

const DAY = 86_400_000;
const PRACTISED = ['drill', 'again', 'cold', 'line', 'spot', 'song', 'other'];

/** Everything that walks one of the two roads. A course that has another form in winter gives it with `at`. */
function walkerOf(given) {
  const { instrument, songs: list } = given;
  let course = given;
  let { steps } = given;
  const turnTo = (now) => { course = given.at?.(now) ?? given; ({ steps } = course); };
  const songs = new Map(list.map((song) => [song.id, song]));
  const piano = instrument === 'piano';
  const LONG = plan.MINUTES[instrument];

  /** Does everything a block points to exist? */
  function checkBlock(block) {
    if (!block.step) return;
    const step = steps.find((s) => s.id === block.step);
    if (!need(step, `a block without its step: ${JSON.stringify(block)}`)) return;
    if (block.kind === 'card') need(block.points.length && block.points.every((i) => step.points[i]), `no card ${block.points} in ${step.id}`);
    if (block.kind === 'watch') need(step.mistakes[block.mistake], `no mistake ${block.mistake} in ${step.id}`);
    if (['drill', 'again', 'cold'].includes(block.kind)) need(step.drills[block.form], `no exercise ${block.form} in ${step.id}`);
    if (block.kind === 'check') need(!block.items || block.items.every((i) => step.check.items[i]), `no question ${block.items} in ${step.id}`);
    if (block.kind === 'line') need(step.reads?.[block.nth], `no line ${block.nth} in ${step.id}`);
    else if (block.nth !== undefined) need(step.songs[block.nth] && block.song === pieces.songKey(step.songs[block.nth]), `song ${block.nth} of ${step.id} is not "${block.song}"`);
  }

  /** The chords a picture teaches. A shape with a name of its own, like "G 1-2-3-4", shows its chord and itself. */
  const taughtBy = (show) => (!show ? [] : show.sketch === 'read-box' ? ['Em', 'D6/9'] : [...(show.chords ?? []), ...(show.either ?? []), ...(show.halves ? [show.halves] : []), ...(show.strum ?? []).flatMap((bar) => bar.chord ?? [])]).flatMap((name) => [...new Set([name.split(' ')[0], name])]);

  /** At the piano a card explains more than a chord, so nothing of a step may come before its first card, or before it was finished by its check. */
  const hasMet = (step, progress) => (progress.cards[step.id] ?? 0) > 0 || !!progress.done[step.id];

  /**
   * The chords the player has met: all of a step that was finished by its check, except a rare one, and those on the cards that were shown.
   */
  const metBy = (progress) => new Set(steps.flatMap((step) => piano ? (hasMet(step, progress) ? step.chords : []) : [
    ...(progress.done[step.id] ? step.chords.filter((chord) => !step.points.some((point) => point.rare === chord)) : []),
    ...step.points.slice(0, progress.cards[step.id] ?? 0).flatMap((point) => taughtBy(point.show)),
  ]));

  const cardsOf = (block) => (block.kind === 'card' ? block.points.flatMap((i) => taughtBy(steps.find((s) => s.id === block.step).points[i].show)) : []);

  /** The chords a block asks for. A quick check may ask for new ones, because that is what it is for. */
  function asksFor(block) {
    const step = steps.find((s) => s.id === block.step);
    // At the piano the first levels need no chord: a tune with one low note, or only one of the hands.
    const of = (entry) => (piano && (entry.hand || entry.level < 3) ? [] : pieces.chordsNeeded(songs.get(entry.id), piano ? { ...entry, view: 'chords' } : entry));
    const inTool = (tool) => [...(tool.pairs?.flat() ?? []), ...(tool.chords ?? []), ...(tool.song ? of(tool.song) : [])];
    if (['spot', 'song', 'other'].includes(block.kind)) return of(step.songs[block.nth]);
    if (['drill', 'again', 'cold'].includes(block.kind)) return inTool(step.drills[block.form]);
    return block.kind === 'check' && block.items ? plan.toTry(step, block.items).tools.flatMap(inTool) : [];
  }
  const checkMet = (block, met, progress) => {
    if (piano && PRACTISED.includes(block.kind)) need(hasMet(steps.find((s) => s.id === block.step), progress), `${block.kind} of ${block.step} comes before its first card`);
    const strange = [...new Set(asksFor(block))].filter((chord) => !met.has(chord)); need(!strange.length, `${block.kind} of ${block.step} needs ${strange.join(', ')}, and no card has shown it`);
  };

  /** The mistakes of the body: the ones with a pair of drawings, a wrong way and a right way. */
  const bodyOf = (step) => step.mistakes.flatMap(({ show }, i) => ([show?.art].flat().some((name) => art.has(`${name}-good`) && art.has(`${name}-bad`)) ? [`${step.id}:${i}`] : []));

  /**
   * The page of a mistake, against the pages before it (`log`): is it the right one? First the mistake of a no in the check,
   * then every mistake of the step once, then an old habit and a mistake of the step in turns.
   */
  function checkPage(block, log, progress, now, count) {
    const step = plan.currentStep(steps, progress, now);
    const key = `${block.step}:${block.mistake}`;
    const at = (one) => log.findLast((page) => page.key === one)?.now;
    const page = { key, now, count, old: !!block.old, own: block.step === step?.id && !block.old };
    // The page of a question that is still open belongs to an earlier step, and has rules of its own.
    if (!page.own && !page.old) { need(progress.gaps[block.step], `the page of ${key} belongs neither to ${step?.id} nor to an old habit`); log.push(page); return; }
    const own = step.mistakes.map((_, i) => `${step.id}:${i}`);
    const check = progress.checks[step.id];
    const missed = step.check.items.flatMap(({ fix }, i) => (check?.yes[i] === false && fix !== undefined && !(at(`${step.id}:${fix}`) >= check.at) ? [`${step.id}:${fix}`] : []));
    const unseen = own.filter((one) => at(one) === undefined);
    const way = plan.road(steps, now, progress);
    const body = way.slice(0, way.indexOf(step)).filter(({ id }) => progress.done[id]).flatMap(bodyOf);
    const oldest = Math.min(...body.map((one) => at(one) ?? -Infinity));
    const last = log.at(-1);
    if (page.old) {
      need(!missed.length && !unseen.length, `the old habit ${key} comes before ${missed[0] ?? unseen[0]} of the step itself`);
      need(!log.some((one) => one.old && count - one.count < 2), `two old habits in two sessions: ${log.findLast((one) => one.old)?.key} and ${key}`);
      need(body.includes(key), `the old habit ${key} is of no step before ${step.id}, or has no pair of drawings`);
      need(at(key) === undefined || now - at(key) >= 28 * DAY, `the old habit ${key} comes again after ${Math.round((now - at(key)) / DAY)} days`);
      need((at(key) ?? -Infinity) === oldest, `the old habit ${key} comes before others that were never shown, or longer ago`);
      if (at(key) === undefined) need(key === body.find((one) => at(one) === undefined), `the old habit ${key} is not the first of the road`);
    } else {
      need(!missed.length || key === missed[0], `${key} comes before ${missed[0]}, which belongs to a no in the check`);
      need(missed.length || !unseen.length || key === unseen[0], `${key} comes again before ${unseen[0]} was shown once`);
      if (!missed.length && !unseen.length) {
        need(own.every((one) => at(one) >= at(key)), `${key} comes again, and another one of the step was shown longer ago`);
        need(!last?.own || !body.length || now - oldest < 28 * DAY, `no old habit comes with ${key}, although one is due`);
      }
    }
    log.push(page);
  }

  /** Does what the player would do in one block, and gives back the progress. `player` says how it goes. */
  function play(block, progress, now, player) {
    const step = steps.find((s) => s.id === block.step);
    const at = steps.indexOf(step);
    const sessions = step ? store.sessionsOn(progress, step.id) : 0;
    const best = Math.round(8 + player.pace * (sessions + 1) + (at < player.knows ? 30 : 0));
    if (block.kind === 'song' || block.kind === 'other') {
      const entry = step.songs[block.nth];
      if (!need(entry, `no song for ${step.id}`)) return progress;
      // A winter step that was begun is finished, also when January is over.
      need(piano || !isCarol(entry) || pieces.isWinter(now) || (step.winter && !progress.done[step.id]), `${songs.get(entry.id).title} of ${step.id} on ${new Date(now).toDateString()}`);
      const song = songs.get(entry.id);
      const rungs = strum.rungsTo(song.beats, entry.strum);
      const marks = entry.view === 'chords' && !piano ? rungs[pieces.rungToday(song, entry, step.chords.length > 0, progress)] : undefined;
      need(entry.view === 'tune' || piano || marks, `no strum for ${song.title}`);
      const tempo = pieces.tempoToday(song, entry, marks, progress);
      need(tempo >= 40 && tempo <= entry.tempos.at(-1), `${song.title} at ${tempo}`);
      const key = pieces.songKey(entry, marks);
      const times = (progress.songs[entry.id]?.times ?? 0) + 1;
      return { ...progress, tempos: { ...progress.tempos, [key]: store.addScore(progress.tempos[key], tempo, now) }, songs: { ...progress.songs, [entry.id]: { at: now, times } } };
    }
    if (block.kind === 'drill' || block.kind === 'cold') {
      const drill = step.drills[block.form];
      let next = progress;
      if (drill.kind === 'changes') for (const pair of block.pair ? [block.pair] : drill.pairs) next = { ...next, changes: { ...next.changes, [store.pairName(...pair, drill)]: store.addScore(next.changes[store.pairName(...pair, drill)], Math.min(45, best), now) } };
      else if (drill.kind === 'strum' || drill.kind === 'loop') next = plan.drilled(next, step, block.form, Math.min(drill.target, drill.from + 4 * sessions), now);
      else if (drill.kind === 'copy') next = plan.drilled(next, step, block.form, Math.min(drill.bits.length, 1 + sessions), now);
      else if (drill.kind === 'find') next = plan.drilled(next, step, block.form, Math.min(10, 4 + sessions), now);
      else if (drill.kind === 'strings') next = plan.drilled(next, step, block.form, Math.min(5, 1 + sessions), now);
      return next;
    }
    return progress;
  }

  /** A player who is made up walks the road. `knows` says how many steps they can do already, `pace` how fast they learn. */
  function walk(player) {
    const called = piano ? `piano, ${player.name}` : player.name;
    where = called;
    let progress = { ...store.noProgress(), start: player.start };
    let now = player.from;
    let count = 0;
    turnTo(now);
    const seen = { cards: {}, forms: new Set(), songs: {}, kinds: {}, taught: {}, strums: {}, out: [], pages: [], swapped: new Set() };
    const met = new Set();
    // A player who ticks tiles before the first session begins where the tiles say.
    if (player.ticks) progress = move.placed(course, progress, player.ticks, now);
    // One whose quick checks went well up to here, and who has seen no page of these steps.
    if (player.behind) progress = { ...progress, start: 'found', ...Object.fromEntries(['done', 'checks'].map((list) => [list, Object.fromEntries(steps.slice(0, player.behind).map(({ id, check }) => [id, list === 'done' ? { at: now, how: 'check' } : { at: now, yes: check.items.map(() => true) }]))])), sessions: [{ at: now - DAY, step: '', minutes: LONG, long: true }] };
    let cameBack = -9;
    for (; count < player.limit && plan.currentStep(steps, progress, now); count++) {
      if (player.pause?.at === count) now += player.pause.days * DAY;
      turnTo(now);
      // A skip in the middle of the road: over the step of today, as "Skip ahead" does it.
      if (player.skips?.includes(count)) { const [skip] = move.skipsFrom(course, progress, now); if (skip) progress = skip.after; }
      const earned = Object.keys(progress.done).filter((id) => store.isFinished(progress, id));
      if (player.keep) { const step = plan.currentStep(steps, progress, now); fs.writeFileSync(path.join(player.keep, `${String(steps.indexOf(step) + 1).padStart(2, '0')}-${store.sessionsOn(progress, step.id) + 1}.json`), JSON.stringify({ now, progress })); }
      let day = days.begin(course, progress, now, 'long');
      need(JSON.stringify(days.begin(course, store.toProgress(JSON.parse(JSON.stringify(progress))), now, 'long').blocks) === JSON.stringify(day.blocks), 'the same state planned twice gives two sessions');
      const planned = day.blocks.reduce((sum, b) => sum + b.minutes, 0);
      where = `${called}, session ${count + 1}`;
      need(planned === LONG, `planned for ${planned} minutes: ${day.blocks.map((b) => `${b.kind} ${b.minutes}`).join(', ')}`);
      let used = 0;
      while (true) {
        const block = days.blockOf(day);
        const step = steps.find((s) => s.id === block.step);
        checkBlock(block);
        metBy(progress).forEach((chord) => met.add(chord));
        cardsOf(block).forEach((chord) => met.add(chord));
        if (!piano) need(!(block.kind === 'cold' && block.pair?.includes('D6/9') && progress.done[steps[1].id]), 'the first try is a pair with a rare chord');
        // The page says that it shows what has stayed since last time.
        if (block.kind === 'cold') need(block.pair || (piano ? seen.forms.has(`${step.id} ${block.form}`) : progress.tempos[plan.drillKey(step, block.form)]), `the first try is an exercise that was never played: ${step.drills[block.form].name}`);
        checkMet(block, met, progress);
        need(block.minutes >= (block.kind === 'end' ? 0 : 1) && block.minutes <= 14, `${block.kind} for ${block.minutes} minutes`);
        used += block.minutes;
        day = { ...day, seconds: used * 60 };
        seen.kinds[block.kind] = (seen.kinds[block.kind] ?? 0) + 1;
        if (days.isOver(day)) break;
        if (block.kind === 'card') for (const point of block.points) (seen.cards[step.id] ??= new Set()).add(point);
        if (block.kind === 'watch') { checkPage(block, seen.pages, progress, now, count); need(day.blocks.filter(({ kind }) => kind === 'watch').length === 1, 'two mistakes in one session'); }
        if (block.kind === 'drill') seen.forms.add(`${step.id} ${block.form}`);
        if (block.kind === 'song' || block.kind === 'other') (seen.songs[`${step.id} ${block.kind}`] ??= []).push(step.songs[block.nth]?.id);
        if (!piano && block.kind === 'song' && step.songs[block.nth].view === 'chords') { const entry = step.songs[block.nth]; (seen.strums[step.id] ??= []).push(pieces.rungToday(songs.get(entry.id), entry, step.chords.length > 0, progress) === strum.rungsTo(songs.get(entry.id).beats, entry.strum).length - 1); }
        progress = play(block, progress, now, player);
        let next = { day, progress };
        if (block.kind === 'check' && block.leftOut) {
          // The whole check of a step that was left out, and all four ways it can end, one after the other.
          const want = ['known', 'nearly', 'back', 'out'][seen.out.length % 4];
          need(!block.items && !block.review && store.isLeftOut(progress, step.id) && progress.done[step.id].seen === undefined, `the whole check of ${step.id} comes, and it was not left out or has come before`);
          need(now - progress.done[step.id].at >= 7 * DAY, `${step.id} comes back ${(now - progress.done[step.id].at) / DAY} days after it was left out`);
          need(count - cameBack >= 2, `two sessions in a row begin with something that comes back: ${count - 1} and ${count}`);
          const some = step.check.items.map((_, q) => want === 'known' || (want === 'nearly' ? q > 0 : q >= Math.ceil(step.check.items.length / 2)));
          // A check of two questions has no "nearly".
          const yes = want === 'nearly' && plan.judge(some) !== 'nearly' ? some.map(() => true) : some;
          const verdict = plan.judge(yes);
          next = days.checked(day, course, progress, yes, now, want === 'back');
          const entry = next.progress.done[step.id];
          need(verdict === 'known' ? entry?.how === 'check' : verdict === 'nearly' ? entry?.how === 'nearly' && next.progress.gaps[step.id]?.left === 3 : want === 'back' ? !entry : entry?.how === 'skipped' && entry.seen === 0, `${step.id} after its whole check, ${verdict}: ${JSON.stringify(entry)}`);
          need(next.day.blocks.reduce((sum, b) => sum + b.minutes, 0) === LONG, `after the whole check of ${step.id} (${want}) the session is ${next.day.blocks.reduce((sum, b) => sum + b.minutes, 0)} minutes long`);
          seen.out.push(step.id);
          cameBack = count;
        } else if (block.kind === 'check') {
          const at = steps.indexOf(step);
          const yes = block.review ? [count % 5 > 0] : block.items ? block.items.map(() => count % 2 === 0) : step.check.items.map((_, q) => at < player.knows && !(at % 3 === 2 && q === 0));
          if (block.review) { need(count - cameBack >= 2, `two sessions in a row begin with something that comes back: ${count - 1} and ${count}`); cameBack = count; }
          next = days.checked(day, course, progress, yes, now);
        }
        if (block.kind === 'enough') {
          const goesOn = (count + (player.luck ?? 0)) % 4 !== 3 || plan.longEnough(step, progress);
          next = days.decided(day, course, progress, goesOn, now);
          if (goesOn) seen.taught[step.id] = store.sessionsOn(progress, step.id);
        }
        const { watched } = next.progress;
        ({ day, progress } = days.onward(next.day, course, next.progress, now));
        need(JSON.stringify(progress.watched) === JSON.stringify(block.kind === 'watch' ? { ...watched, [`${block.step}:${block.mistake}`]: now } : watched), `after ${block.kind} the pages that were shown are ${JSON.stringify(progress.watched)}`);
        if (!need(day.blocks.length < 40, 'the session does not end')) break;
      }
      const { blocks } = day;
      const [first, second] = ['song', 'other'].map((kind) => { const b = blocks.find((one) => one.kind === kind); return b && `${b.step} ${steps.find((s) => s.id === b.step).songs[b.nth]?.id}`; });
      if (first && first === second) seen.swapped.add(first);
      // What was earned with the instrument never turns into "left out", and one session brings back one thing at most.
      need(earned.every((id) => !store.isLeftOut(progress, id)), `a finished step is left out after the session: ${earned.filter((id) => store.isLeftOut(progress, id))}`);
      need(blocks.filter((b) => b.kind === 'check' && (b.items || b.leftOut)).length <= 1, `two things come back in one session: ${blocks.filter((b) => b.kind === 'check').map((b) => `${b.step} ${b.items ?? 'all'}`).join(', ')}`);
      need(used === LONG && blocks.slice(0, -1).every((b) => b.kind !== 'end'), `lasted ${used} minutes: ${blocks.map((b) => `${b.kind} ${b.minutes}`).join(', ')}`);
      need(blocks.at(-1).kind === 'end', 'no end');
      const cards = blocks.flatMap((b) => (b.kind === 'card' ? b.points.map((i) => `${b.step} ${i}`) : []));
      need(new Set(cards).size === cards.length, `a card comes twice in one session: ${cards.join(', ')}`);
      // The exercise and the hard bars are never the same bars, and the pair of a rare chord does not come back.
      const loop = blocks.flatMap((b) => (b.kind === 'drill' ? steps.find((s) => s.id === b.step).drills[b.form] : [])).find((d) => d.kind === 'loop');
      const spot = blocks.find((b) => b.kind === 'spot');
      if (loop && spot) { const entry = steps.find((s) => s.id === spot.step).songs[spot.nth]; const { a, b } = pieces.hardBars(songs.get(entry.id), entry); need(entry.id !== loop.song.id || entry.view !== loop.song.view || loop.within[0] > b + 1 || loop.within[1] < a + 1, `the exercise and the hard bars are the same bars of ${entry.id}`); }
      need(progress.sessions.at(-1)?.minutes === LONG, 'the session was not written down with its minutes');
      const music = blocks.filter((b) => ['song', 'other', 'spot', 'liked', 'old', 'line'].includes(b.kind)).reduce((sum, b) => sum + b.minutes, 0);
      // The session at the piano is shorter. Questions leave less, and so do two or three cards on the first evening of a step.
      const questions = blocks.filter((b) => b.kind === 'check' || b.kind === 'enough').length;
      need(music >= (!piano ? 7 : questions > 1 ? 5 : questions || blocks.some((b) => b.kind === 'card' && b.points.length > 1) ? 6 : 7), `only ${music} minutes of music: ${blocks.map((b) => `${b.kind} ${b.minutes}`).join(', ')}`);
      const five = plan.planSession(steps, list, progress, now, 'short', instrument);
      five.forEach(checkBlock);
      // Five minutes repeat. A step that was only left out has nothing to repeat.
      need(five.every((b) => !['drill', 'song'].includes(b.kind) || !store.isLeftOut(progress, b.step)), `five minutes repeat ${five.find((b) => ['drill', 'song'].includes(b.kind) && store.isLeftOut(progress, b.step))?.step}, which was left out`);
      const metNow = new Set([...met, ...metBy(progress)]);
      for (const block of five) { cardsOf(block).forEach((chord) => metNow.add(chord)); checkMet(block, metNow, five.some((b) => b.kind === 'card' && b.step === block.step) ? { ...progress, cards: { ...progress.cards, [block.step]: 1 } } : progress); }
      need(five.reduce((sum, b) => sum + b.minutes, 0) === 5, 'a short session is not 5 minutes long');
      if (player.show === count + 1 || player.show === true) console.log(`   ${count + 1}: ${blocks.map((b) => `${b.kind}${b.step ? ` ${steps.findIndex((s) => s.id === b.step) + 1}` : ''}${b.points ? `.${b.points.map((n) => n + 1).join('+')}` : ''}${b.pair ? ` ${b.pair.join('-')}` : ''}${b.leftOut ? ' (left out)' : b.items ? (b.review ? ' (still there?)' : ' (the gap again)') : ''} ${b.minutes}'`).join(' · ')}`);
      const kept = store.toProgress(JSON.parse(JSON.stringify(progress)));
      need(JSON.stringify(Object.entries(kept).sort()) === JSON.stringify(Object.entries(progress).sort()), 'the progress changes when it is saved');
      progress = kept;
      now += player.every * DAY;
    }
    where = called;
    turnTo(now);
    const left = plan.road(steps, now).filter((step) => !progress.done[step.id]);
    need(player.unfinished || !left.length, `not finished after ${count} sessions: ${left.map((s) => s.id)}`);
    need(!Object.values(progress.gaps).length || player.unfinished || left.length === 0, 'gaps are left');
    for (const [id, sessions] of Object.entries(seen.taught)) {
      const step = steps.find((s) => s.id === id);
      need((seen.cards[id]?.size ?? 0) === step.points.length, `only ${seen.cards[id]?.size ?? 0} of ${step.points.length} cards of ${id} came in ${sessions} sessions`);
    }
    if (!player.quiet) console.log(`${called}: ${count} sessions, ${left.length ? `${left.length} steps left` : 'all steps done'}, ${Object.entries(seen.kinds).map(([kind, times]) => `${kind} ${times}`).join(', ')}`);
    if (player.show) console.log(`   sessions for each step: ${steps.map((s, n) => (seen.taught[s.id] ? `${n + 1}: ${seen.taught[s.id]} of ${s.sessions}` : '')).filter(Boolean).join(', ')}`);
    // Nothing is left to learn: the sessions go on with songs.
    if (!left.length) for (const length of ['long', 'short']) { const after = plan.planSession(steps, list, progress, now + 2 * DAY, length, instrument); after.forEach(checkBlock); need(after.reduce((sum, b) => sum + b.minutes, 0) === (length === 'long' ? LONG : 5), `after the last step a ${length} session has a strange length`); }
    return { count, seen, progress };
  }

  /**
   * Many players who were placed by the tiles, with and without a mistake about themselves, on three days of a winter. Each
   * has only some weeks of sessions: what goes wrong for them goes wrong soon after they were placed.
   */
  function winter() {
    let count = 0;
    for (const from of [Date.UTC(2026, 10, 28, 18), Date.UTC(2026, 11, 25, 18), Date.UTC(2027, 0, 20, 18)]) for (let ticks = 0; ticks <= 10; ticks += 1) for (const more of [0, 1, 3, 20]) {
      const every = (ticks + more) % 2 ? 1 : 2.4;
      const { count: sessions } = walk({ name: `placed by ${ticks} tiles, knows ${ticks + more} steps, from ${new Date(from).toISOString().slice(0, 10)}, every ${every} days`, start: 'finding', ticks: Array.from({ length: 10 }, (_, i) => i < ticks), knows: ticks + more, pace: 2, from, every, limit: 24, unfinished: true, quiet: true });
      count += sessions;
    }
    where = `${instrument}, placed in winter`;
    need(count > 2500, `only ${count} sessions`);
  }

  /**
   * Every step after every number of its cards, while a question of an earlier step was just found: the question takes the
   * place of today's card, once or a few times. Nothing is played before its card, no card comes twice, and five minutes
   * keep to it as well. Each song of the step gets its turn, for one who had the lessons before and for one who only passed
   * the checks.
   */
  function open() {
    let count = 0;
    for (const now of [SPRING, YULE]) for (const at of steps.keys()) for (const nth of steps.slice(0, at).keys()) for (const item of steps[nth].check.items.keys()) {
      turnTo(now);
      const [step, other] = [steps[at], steps[nth]];
      const cold = step.winter || other.winter;
      // In winter only the winter step comes, and the steps that are other ones then.
      if (now === YULE ? !(cold || step.resting) : cold) continue;
      const way = plan.road(steps, now);
      const before = steps.slice(0, at).filter((one) => way.includes(one));
      const first = plan.cardsToday(step, store.noProgress()).length;
      for (const learned of [true, false]) for (let cards = first; cards <= step.points.length; cards += 1) for (const late of [0, 1, 2]) for (const wanted of item ? step.songs.slice(0, 1) : step.songs) {
        const n = cards - first + 1 + late;
        const progress = {
          ...store.noProgress(), start: 'found', done: Object.fromEntries(before.map(({ id }) => [id, { at: now - 5 * DAY, how: learned ? 'lesson' : 'check' }])), checks: { [step.id]: { at: now - 30 * DAY, yes: [] } },
          cards: { ...(learned ? Object.fromEntries(before.map(({ id, points }) => [id, points.length])) : {}), [step.id]: cards }, gaps: { [other.id]: { items: [item], left: 3 } },
          turns: Object.fromEntries(step.songs.map((entry) => [`${step.id} ${pieces.songKey(entry)}`, entry === wanted ? 0 : 3])),
          sessions: Array.from({ length: n }, (_, i) => ({ at: now - (n - i) * 2 * DAY, step: step.id, minutes: LONG, long: true })),
        };
        where = `${instrument}, ${cards} cards of ${step.id} after ${n} sessions, and question ${item + 1} of ${other.id} is open`;
        for (const length of ['long', 'short']) {
          const [met, shown] = [new Set(metBy(progress)), []];
          for (const block of plan.planSession(steps, list, progress, now, length, instrument)) {
            cardsOf(block).forEach((chord) => met.add(chord));
            if (block.kind === 'card') shown.push(...block.points.map((i) => `${block.step} ${i}`));
            checkMet(block, met, progress);
          }
          need(new Set(shown).size === shown.length, `a card comes twice in one session: ${shown.join(', ')}`);
          count += 1;
        }
      }
    }
    where = `${instrument}, open questions`;
    need(count > 10_000, `only ${count} sessions`);
    return count;
  }

  return { checkBlock, bodyOf, walk, winter, open };
}

const guitar = { instrument: 'guitar', steps, songs: library.songs, at: (now) => ({ instrument: 'guitar', steps: pieces.isWinter(now) ? stepsInWinter : steps, songs: library.songs }) };
const piano = { instrument: 'piano', steps: pianoSteps, songs: pianoLibrary };

const YULE = Date.UTC(2026, 11, 23, 18);
const SPRING = Date.UTC(2027, 2, 1, 18);
const show = process.argv.includes('--sessions');
const keep = process.argv.includes('--keep') ? process.argv[process.argv.indexOf('--keep') + 1] : '';
if (keep) fs.mkdirSync(keep, { recursive: true });
const { walk, winter, open } = walkerOf(guitar);
const fresh = walk({ name: 'from nothing, in spring', start: 'nothing', knows: 0, pace: 1.6, from: SPRING, every: 2.4, limit: 300, show, keep });
for (const step of steps.filter((s) => fresh.seen.taught[s.id])) step.drills.forEach((drill, i) => need(step.sessions < 7 || fresh.seen.forms.has(`${step.id} ${i}`), `the exercise "${drill.name}" of ${step.id} never came`));
// A song that stands in a step as a tune and as chords is there to swap parts with the app, so both come on one evening.
for (const step of steps) for (const { id, view } of step.songs.filter((entry) => entry.both && entry.view === 'tune')) {
  if (step.songs.some((other) => other.id === id && other.view !== view && other.both)) need(fresh.seen.swapped.has(`${step.id} ${id}`), `${step.id}: the tune and the chords of ${songs.get(id).title} never come on the same evening`);
}
// A step is played with different songs: nobody should hear the same one every evening.
/** The songs of a step in the order they take turns, for most of the year and for the winter. */
const listsOf = ({ id }) => [['song', plan.mainSongs], ['other', plan.otherSongs]].map(([kind, of]) => ({ kind, lists: [steps, stepsInWinter].map((road) => of(road.find((one) => one.id === id))) }));
for (const step of steps.filter((s) => fresh.seen.taught[s.id])) {
  for (const { kind, lists } of listsOf(step)) {
    const played = fresh.seen.songs[`${step.id} ${kind}`] ?? [];
    const stuck = played.some((id, i) => i >= 3 && played.slice(i - 3, i).every((other) => other === id));
    const finished = (entry) => (store.lastOf(fresh.progress.tempos[pieces.goalKey(songs.get(entry.id), entry)]) ?? 0) >= entry.tempos.at(-1);
    need(!stuck || lists.some((list) => list.filter((entry) => !finished(entry)).length < 2), `${step.id}: the same song came more than three times in a row: ${played.join(' ')}`);
  }
}
// The song a step is built around comes in it, and a step about a strum has the strum in its songs, also for slow hands.
const STRUMS = steps.filter((step) => !step.chords.length && step.drills[0].kind === 'strum' && step.songs[0].view === 'chords');
need(STRUMS.length >= 3, 'the steps about a strum');
const twenty = { ...store.noProgress(), changes: Object.fromEntries([...taught].flatMap((a) => [...taught].map((b) => [store.pairName(a, b), [{ n: 20, at: 1 }]]))) };
for (const { id } of STRUMS) for (const now of [YULE, SPRING]) {
  const step = guitar.at(now).steps.find((one) => one.id === id);
  const entry = plan.songToday(step, plan.mainSongs(step), library.songs, twenty, now);
  const song = songs.get(entry.id);
  where = `step ${steps.findIndex((one) => one.id === id) + 1} (${id})`;
  need(pieces.rungToday(song, entry, false, twenty) === strum.rungsTo(song.beats, entry.strum).length - 1, `with 20 changes ${song.title} does not begin with the strum of the step`);
  need(pieces.tempoToday(song, entry, entry.strum, twenty) <= 66, `with 20 changes ${song.title} begins too fast`);
}
const strums = (walked) => { for (const step of STRUMS.filter((s) => walked.seen.taught[s.id])) { const list = walked.seen.strums[step.id] ?? []; need(list.filter(Boolean).length * 2 >= list.length, `${step.id}: only ${list.filter(Boolean).length} of ${list.length} songs had the strum of the step`); } };
where = 'from nothing, in spring';
strums(fresh);
for (const step of steps.filter((s) => fresh.seen.taught[s.id])) for (const { kind, lists } of listsOf(step)) {
  const played = fresh.seen.songs[`${step.id} ${kind}`];
  need(!played || lists.some(([first]) => played.includes(first.id)), `${lists.map(([first]) => songs.get(first.id).title)} never came in ${step.id}`);
}
const player = walk({ name: 'plays a little, at Christmas', start: 'finding', knows: 7, pace: 2, from: YULE, every: 2.4, limit: 300, pause: { at: 6, days: 14 }, show });
need(player.count < fresh.count, 'someone who plays already needs as long as someone who does not');
walk({ name: 'knows everything', start: 'finding', knows: 20, pace: 9, from: YULE, every: 2.4, limit: 60, show });
strums(walk({ name: 'learns very slowly', start: 'nothing', knows: 0, pace: 0.2, from: YULE, every: 5, limit: 400 }));
// Someone who always plays every other week is not away, and gets to the end like everybody else.
for (const every of [11, 14]) for (const start of ['nothing', 'finding']) {
  const slow = walk({ name: `every ${every} days, ${start}`, start, knows: start === 'nothing' ? 0 : 5, pace: 1.6, from: SPRING, every, limit: 300 });
  need(slow.count < fresh.count * 1.15, `${slow.count} sessions, ${fresh.count} without the long pauses`);
}

// Someone who ticks tiles before the first session, and someone who skips ahead in the middle of the road. Every step they
// left out comes back once with its whole check, and the sessions add up as for everybody else.
{
  const ticked = walk({ name: 'placed by six tiles, at Christmas', start: 'finding', ticks: [1, 1, 1, 1, 1, 1, 0, 0, 0, 0].map(Boolean), knows: 7, pace: 2, from: YULE, every: 2.4, limit: 300, show });
  where = 'placed by six tiles, at Christmas';
  need(new Set(ticked.seen.out).size === 7 && ticked.seen.out.length === 7, `7 steps were left out, and ${ticked.seen.out.length} came back with their whole check: ${ticked.seen.out}`);
  need(ticked.seen.out[0] === steps[0].id, `the first step that comes back is ${ticked.seen.out[0]}, not the first of the road`);
  need(ticked.count < fresh.count, 'someone who ticked six tiles needs as long as someone who starts from nothing');
  const skipped = walk({ name: 'skips ahead three times', start: 'nothing', skips: [4, 30, 31], knows: 0, pace: 1.6, from: SPRING, every: 2.4, limit: 300, show });
  where = 'skips ahead three times';
  need(skipped.seen.out.length === 3 && new Set(skipped.seen.out).size === 3, `three steps were skipped, and ${skipped.seen.out.length} came back with their whole check: ${skipped.seen.out}`);
}

winter();
{ const began = performance.now(); console.log(`guitar: ${open()} sessions with an open question, ${Math.round(performance.now() - began)} ms`); }

// The first evening of someone who plays: the song of the evening is not the one they have just played.
where = 'the chord boxes';
{
  // The notes of every box are the notes of its name, with the root at the bottom. Two easy ones have another note there, and
  // G/B says itself that it is a G with B at the bottom.
  const LOWEST = { 'D6/9': 4, 'G small': 7 };
  const LETTERS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const KINDS = { '': [0, 4, 7], m: [0, 3, 7], 5: [0, 7], 6: [0, 4, 7, 9], '6/9': [0, 2, 4, 7, 9], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], sus2: [0, 2, 7], sus4: [0, 5, 7], '7sus4': [0, 5, 7, 10], add9: [0, 2, 4, 7] };
  const OPEN = [0, 4, 11, 7, 2, 9, 4];
  for (const [name, shape] of Object.entries(library.shapes)) {
    const [, letter, sign, kind, low, lower] = name.split(' ')[0].match(/^([A-G])([#b]?)(.*?)(?:\/([A-G])([#b]?))?$/);
    if (!need(KINDS[kind], `${name}: the test does not know "${kind}"`)) continue;
    const note = (of, how) => LETTERS[of] + (how === '#' ? 1 : how === 'b' ? -1 : 0);
    const root = note(letter, sign);
    const bottom = low ? (note(low, lower) - root + 12) % 12 : LOWEST[name] ?? 0;
    const sounding = [6, 5, 4, 3, 2, 1].filter((string) => shape[string] && shape[string] !== 'x').map((string) => (OPEN[string] + shape[string][0] - root + 24) % 12);
    need(sounding.every((one, i) => KINDS[kind].includes(one) || (low && i === 0)), `${name} holds a note that is not in the chord: ${sounding}`);
    // Only the fifth may be left out.
    need(KINDS[kind].every((one) => one === 7 || sounding.includes(one)), `${name} has a note too few: ${sounding}`);
    need(sounding[0] === bottom, `the lowest string of ${name} is not ${low ? `${low}${lower}` : 'its root'}`);
    const strings = [6, 5, 4, 3, 2, 1].map((string) => !!shape[string] && shape[string] !== 'x');
    need(strings.slice(strings.indexOf(true)).every((on) => on) || /^[EA]5$/.test(name), `${name} has a silent string between the others`);
  }
}

where = 'the steps after the F chord';
{
  const step = (id) => steps.find((one) => one.id === id);
  const strumsIn = (id) => [...new Set([...entriesOf(step(id)), ...toolsOf(step(id))].flatMap(({ kind, strum: goal, marks }) => (kind === 'strum' ? [marks] : goal ?? [])))].sort().join(' ');
  need(strumsIn('the-muted-stroke') === '-D-D-D-D D-X-D-X- D-XU-UXU', `the strums with a muted stroke: ${strumsIn('the-muted-stroke')}`);
  need(strumsIn('bass-note-then-strum') === 'B-D-B-D- B-D-D-', `the strums with a bass note: ${strumsIn('bass-note-then-strum')}`);
  // A song about bass and strum begins with the bass notes. Outside the steps it still begins with one strum in a bar.
  need(strum.rungsTo(4, 'B-D-B-D-')[0] === 'B---B---' && strum.rungsTo(3, 'B-D-D-')[0] === 'B-----', 'the first strum of a song with bass and strum');
  need(strum.strumsOf(songs.get('os'))[0].pattern.marks === 'D-------', 'the first strum of Oh! Susanna on the stand');
  for (const one of steps) for (const { strum: goal, id: song } of entriesOf(one)) if (goal) for (const { text } of strum.strumsOf(songs.get(song), goal)) need(!/B-|-B/.test(text), `the player reads "${text}"`);
  // Every chord of these steps is played in one of their songs, in the shape that the step teaches.
  for (const id of ['one-finger-more-or-less', 'fingers-that-stay', 'bass-note-then-strum']) {
    const played = new Set(step(id).songs.flatMap((entry) => (entry.view === 'chords' ? chordsPlayed(entry).map((name) => entry.shapes?.[name] ?? name) : songs.get(entry.id).chords.flatMap((bar) => bar.split(' ')))));
    for (const chord of step(id).chords) need(played.has(chord), `${chord} is in no song of the step ${id}`);
  }
  for (const entry of entriesOf(step('fingers-that-stay')).filter(({ view }) => view === 'chords')) {
    need(entry.shapes?.G === 'G 1-2-3-4', `${entry.id} draws the usual G`);
    need(!chordsPlayed(entry).some((name) => name === 'C' || name === 'Em'), `${entry.id} still has a C or an Em`);
  }
  // A song waits for the card that explains it, and the exercise of a question is about the question.
  for (const one of [...steps, ...pianoSteps]) {
    for (const { id, after = 0 } of one.songs) need(after <= one.points.length, `${id} waits for a card that is not there`);
    for (const { ask, drill = 0 } of one.check.items) need(one.drills[drill], `"${ask}" has no exercise`);
  }
  // After a "not yet" the week goes to the exercise that trains what was missing, not to the first one of the step.
  for (const [ask, name] of [
    ['Did at most two chords in each round come late?', 'Two hard pairs'], ['Did your hand keep swinging when the chord changed?', 'Through the change'], ['From bar 4 to bar 5 of the blues', 'The hop'], ['In the last four bars, did you find', 'The end of the blues'],
    ['Did the strum go on while you read?', 'Talk over it'], ['Did the low G in bar 12 come right on beat 3?', 'The third line'], ['Was the tune louder than the low notes', 'As soft as you can'],
    ['Did you get from bar 1 to bar 12', 'Gubben Noak by ear'], ['Were at most three notes wrong?', 'Gubben Noak by ear'], ['Did the long C in bar 4 last', 'Only the rhythm'], ['Did the left hand find C, F and G', 'From low note to low note'],
    ['Did F come on the 1 of bar 9', 'Oh! Susanna, both hands'], ['Did you hold “le”', 'Into the long note'], ['Did you find Dm without looking it up?', 'One easy pair, one hard'], ['Were you as fast in the last line', 'When the click goes quiet'],
  ]) {
    const found = [...steps, ...pianoSteps].flatMap((one) => one.check.items.flatMap((item, i) => (item.ask.startsWith(ask) ? [one.drills[plan.gapForm(one, i)].name] : [])));
    need(found.length === 1 && found[0] === name, `"${ask}" leads to ${found.join(' and ') || 'nothing'}, not to "${name}"`);
  }
  const names = (id) => step(id).check.items.map((_, item) => step(id).drills[plan.gapForm(step(id), item)].name).join(', ');
  need(names('the-muted-stroke') === 'Ring, mute, Muted inside the strum, Only the “and”', `the exercises for the questions of the muted stroke: ${names('the-muted-stroke')}`);
  need(names('bass-note-then-strum') === 'Bass, strum, Bass, strum, The walk, round and round, To the 7th and home', `the exercises for the questions of bass and strum: ${names('bass-note-then-strum')}`);
  // "Nearly" on the last check: the open question gets its week, although no step is left.
  const last = steps.at(-1);
  let progress = { ...store.noProgress(), start: 'finding', done: Object.fromEntries(steps.slice(0, -1).map(({ id }) => [id, { at: SPRING, how: 'check', seen: 3 }])), sessions: [{ at: SPRING - 3 * DAY, step: '', minutes: 20, long: true }] };
  progress = plan.answered(progress, last, last.check.items.map((_, i) => i !== 2), SPRING);
  need(!plan.currentStep(steps, progress, SPRING) && progress.gaps[last.id]?.left === 3, 'the last step is not over after "nearly"');
  for (let i = 0; i < 3; i++) {
    const now = SPRING + (2 + i * 2) * DAY;
    const blocks = plan.planSession(steps, library.songs, progress, now, 'long', 'guitar');
    need(blocks.some((b) => b.kind === 'drill' && b.step === last.id && last.drills[b.form].name === 'The walk, round and round'), `session ${i + 1} after the last check: ${blocks.map((b) => b.kind)}`);
    need(blocks.reduce((sum, b) => sum + b.minutes, 0) === 20, `session ${i + 1} after the last check is not 20 minutes long`);
    progress = plan.closed(progress, blocks, undefined, now, 20, 'long');
  }
  const again = plan.planSession(steps, library.songs, progress, SPRING + 9 * DAY, 'long', 'guitar').find((b) => b.kind === 'check');
  need(again?.step === last.id && again.items?.join() === '2', 'the open question of the last check does not come back');
  // On an evening full of checks the open question waits, so that songs keep their minutes.
  for (const [instrument, road, list] of [['guitar', steps, library.songs], ['piano', piano.steps, piano.songs]]) {
    const end = road.at(-1);
    const full = plan.answered({ ...store.noProgress(), start: 'finding', done: Object.fromEntries(road.slice(0, -1).map(({ id }) => [id, { at: SPRING, how: 'check' }])) }, end, end.check.items.map((_, i) => i !== 0), SPRING);
    for (let used = 0; used <= plan.MINUTES[instrument] - 6; used++) {
      const blocks = plan.afterAnswers(road, list, full, SPRING, used, 3, instrument);
      need(blocks.every(({ kind, minutes }) => kind === 'end' || minutes >= 1) && used + blocks.reduce((sum, b) => sum + b.minutes, 0) === plan.MINUTES[instrument], `${instrument}, ${used} minutes of checks before the last answer: ${blocks.map((b) => `${b.kind}${b.minutes}`).join(' ')}`);
    }
  }
  // Bass walk in C waits for its card, also when a question that was just found takes the place of the card.
  {
    const { turns } = last.songs.filter(({ id }) => id !== 'bw').reduce((progress, entry) => plan.turned(plan.turned(progress, last, entry), last, entry), store.noProgress());
    const at = (gaps) => ({ ...store.noProgress(), start: 'nothing', done: Object.fromEntries(steps.slice(0, -1).map(({ id }) => [id, { at: SPRING - 40 * DAY, how: 'lesson', seen: 3 }])), cards: { ...Object.fromEntries(steps.map(({ id }) => [id, 9])), [last.id]: 5 }, songs: turns, sessions: [1, 2, 3, 4, 5].map((ago) => ({ at: SPRING - (12 - 2 * ago) * DAY, step: last.id, minutes: 20, long: true })), gaps, turns });
    const has = (progress) => plan.planSession(steps, library.songs, progress, SPRING, 'long', 'guitar').some((b) => ['song', 'other'].includes(b.kind) && b.step === last.id && last.songs[b.nth].id === 'bw');
    need(has(at({})), 'Bass walk in C does not come with its card');
    need(!has(at({ 'c-and-am': { items: [0], left: 3 } })), 'Bass walk in C comes before its card');
  }
  // The names of new chords, and a piece that Today only offers when its step has begun.
  need(picks.chordsOf(steps, step('fingers-that-stay')).join() === 'G 1-2-3-4,Em7,A7sus4,Cadd9' && picks.chordsOf(steps, steps.find(({ chords }) => chords.includes('G small'))).join() === 'G', 'the names of the new chords');
  const offered = (cards) => { const at = { ...store.noProgress(), start: 'nothing', done: Object.fromEntries(steps.slice(0, -1).map(({ id }) => [id, { at: SPRING, how: 'lesson' }])), cards }; const course = { instrument: 'guitar', steps, songs: library.songs }; return Array.from({ length: 40 }, (_, day) => shellSongs.threeSongs(library.songs, shellSongs.skillOf(course, at, SPRING + day * DAY), at, {}, SPRING + day * DAY)).flat().some(({ piece }) => piece.id === 'bw'); };
  need(!offered({}) && offered({ [last.id]: 1 }), 'Today offers Bass walk in C before its step, or never');
}

where = 'an A that is fingered 1-2-3';
{
  // Every load reads the storage anew, so these three know the choice and the ones above do not.
  kept.set('guitair.fingers', JSON.stringify({ A: 'A 1-2-3' }));
  const [{ fingering, chooseFingering, chosenShapes }, { wayBetween }, { shapeOf }] = await Promise.all(['lib/fingers.ts', 'music/Figures.tsx', 'music/piece.ts'].map(load));
  for (const chord of ['Asus4', 'Asus2']) {
    const way = wayBetween(shapeOf('A'), shapeOf(chord));
    need(way?.kind === 'stay' && way.fingers.join() === '1,2', `from A to ${chord} the box says ${JSON.stringify(way)}`);
  }
  need(chosenShapes().join() === 'A 1-2-3', `into the backup go ${chosenShapes().join(', ')}`);
  chooseFingering('A');
  need(fingering('Asus4') === 'Asus4' && fingering('Asus2') === 'Asus2' && !chosenShapes().length, 'after the usual A is chosen again, its colours keep the other fingers');
  kept.delete('guitair.fingers');
}

where = 'the first evening';
{
  const known = { at: SPRING, how: 'check' };
  const progress = { ...store.noProgress(), start: 'finding', done: Object.fromEntries(steps.slice(0, 3).map(({ id }) => [id, known])) };
  const gap = { ...progress, done: { ...progress.done, [steps[0].id]: { at: SPRING, how: 'nearly' } }, gaps: { [steps[0].id]: { items: [0], left: 2 } } };
  const songOf = (state, played) => { const block = plan.afterAnswers(steps, library.songs, { ...state, songs: played }, SPRING, 13, 3, 'guitar').find((b) => b.kind === 'song'); return steps.find((s) => s.id === block.step).songs[block.nth].id; };
  // Also with a question of step 1 left open, and when the first step is the player's own: that step has only one song with its main thing.
  for (const state of [progress, gap, { ...progress, done: {} }]) {
    const first = songOf(state, {});
    need(songOf(state, { [first]: { at: SPRING, times: 1 } }) !== first, `${first} comes twice`);
  }
  // Its three songs are there, and what went well in this form is found again.
  for (const now of [YULE, SPRING]) {
    const list = pieces.firstSongs(now);
    need(list.length === 3, `${list.length} songs to begin with`);
    for (const entry of list) {
      const song = songs.get(entry.id);
      if (!need(song && pieces.fits(song, entry), `${entry.id} cannot be played like this`)) continue;
      const after = { ...store.noProgress(), tempos: { [pieces.goalKey(song, entry)]: [{ n: 74, at: now }] } };
      need(!pieces.playedFirst(song, store.noProgress()) && pieces.playedFirst(song, after) === entry, `${song.title} is not found again`);
    }
  }
  need([[2026, 9, 31, 23, 30], [2026, 10, 1, 0, 30], [2027, 0, 6, 23, 30], [2027, 0, 7, 0, 30]].map((day) => pieces.isWinter(+new Date(...day))).join() === 'false,true,true,false', 'winter does not go from 1 November to 6 January');
  need([3, 4, 5, 6, 7, 9, 12].map(strum.secondChordAt).join(' ') === '2 2 3 3 4 6 6', 'the second chord of a bar begins in the middle of a group');
  need(plan.stillFinding(steps[3], progress) && !plan.stillFinding(steps[3], { ...progress, start: 'found' }), 'the checks that look for the place go on, or they do not');
}

// ---------- the same at the piano ----------

if (keep) fs.mkdirSync(`${keep}-piano`, { recursive: true });
if (!process.argv.includes('--guitar')) {
  for (const step of piano.steps) { where = `piano, ${step.id}`; checkTone(step); }
  const { walk: play, winter: placed, open: asked } = walkerOf(piano);
  placed();
  asked();
  const begun = play({ name: 'from nothing, in spring', start: 'nothing', knows: 0, pace: 1.6, from: SPRING, every: 1.6, limit: 400, show, keep: keep && `${keep}-piano` });
  for (const step of piano.steps.filter((s) => begun.seen.taught[s.id])) {
    where = `piano, ${step.id}`;
    step.drills.forEach((drill, i) => need(step.sessions < 7 || begun.seen.forms.has(`${step.id} ${i}`), `the exercise "${drill.name}" never came`));
    // There is one song in a session, so all songs of the step have to take turns for it.
    const played = begun.seen.songs[`${step.id} song`] ?? [];
    for (const { id } of step.songs) need(played.length < step.sessions || played.includes(id), `${id} never came in ${played.length} sessions: ${played.join(' ')}`);
    need(!played.some((id, i) => i >= 3 && played.slice(i - 3, i).every((other) => other === id)) || new Set(step.songs.map(({ id }) => id)).size < 3, `the same song came more than three times in a row: ${played.join(' ')}`);
  }
  const reads = play({ name: 'reads some notes, at Christmas', start: 'finding', knows: 5, pace: 2, from: YULE, every: 1.6, limit: 400, pause: { at: 6, days: 14 }, show });
  need(reads.count < begun.count, 'someone who plays already needs as long as someone who does not');
  play({ name: 'knows everything', start: 'finding', knows: 21, pace: 9, from: YULE, every: 1.6, limit: 60, show });
  play({ name: 'learns very slowly', start: 'nothing', knows: 0, pace: 0.2, from: YULE, every: 5, limit: 500 });
  const ticked = play({ name: 'placed by four tiles', start: 'finding', ticks: [1, 1, 1, 1, 0, 0, 0, 0, 0, 0].map(Boolean), knows: 5, pace: 2, from: SPRING, every: 1.6, limit: 400, show });
  where = 'piano, placed by four tiles';
  need(ticked.seen.out.length === 5 && new Set(ticked.seen.out).size === 5, `5 steps were left out, and ${ticked.seen.out.length} came back with their whole check: ${ticked.seen.out}`);
  const skipped = play({ name: 'skips ahead in winter', start: 'nothing', skips: [3, 40], knows: 0, pace: 1.6, from: YULE, every: 1.6, limit: 400, show });
  where = 'piano, skips ahead in winter';
  need(skipped.seen.out.length === 2, `two steps were skipped, and ${skipped.seen.out.length} came back with their whole check: ${skipped.seen.out}`);
  // Someone who always plays every other week gets to the end as soon as everybody else. "Good enough to go on?" gets a "not
  // yet" on every fourth evening, and which evenings of the road those are is luck: that alone moves the end by up to 25
  // sessions. So whoever starts from nothing walks four times, and the middle of the four counts.
  const middle = (every) => [0, 1, 2, 3].map((luck) => play({ name: `every ${every} days, the ${luck + 1}. of four`, start: 'nothing', knows: 0, pace: 1.6, from: SPRING, every, limit: 400, luck, quiet: true }).count).reduce((sum, n) => sum + n / 4, 0);
  const [often, seldom] = [1.6, 14].map(middle);
  where = 'piano, every 14 days';
  need(seldom < often * 1.05, `${seldom} sessions, ${often} without the long pauses`);
  for (const start of ['nothing', 'finding']) {
    const slow = play({ name: `every 14 days, ${start}`, start, knows: start === 'nothing' ? 0 : 5, pace: 1.6, from: SPRING, every: 14, limit: 400 });
    need(slow.count < often * 1.15, `${slow.count} sessions, ${often} without the long pauses`);
  }
  // The first evening of someone who plays already: a tune to warm up and once more in the check, so the song after it is another one, or at least not its first bars.
  where = 'piano, the first evening of someone who plays';
  const [one, two, three] = piano.steps;
  const [first, second] = [two, three].map(({ check }) => check.tools.find(({ kind }) => kind === 'song').song.id);
  const tonight = { ...store.noProgress(), start: 'found', songs: { [first]: { at: SPRING, times: 1 } }, checks: { [one.id]: { at: SPRING, yes: [true, true, true, true] }, [two.id]: { at: SPRING, yes: [true, true, false, true] } },
    done: { [one.id]: { at: SPRING, how: 'check' }, [two.id]: { at: SPRING, how: 'nearly' } }, gaps: { [two.id]: { items: [2], left: 3 } } };
  const after = plan.afterAnswers(piano.steps, piano.songs, tonight, SPRING, 9, 2, 'piano').find((b) => b.kind === 'song');
  const chosen = piano.steps.find((s) => s.id === after.step).songs[after.nth];
  need(chosen.id !== first, `after a check with ${first} it comes once more, bars ${chosen.bars ?? 'all'}`);
  const both = plan.afterAnswers(piano.steps, piano.songs, { ...tonight, songs: { [first]: { at: SPRING, times: 1 }, [second]: { at: SPRING, times: 1 } } }, SPRING, 9, 2, 'piano').find((b) => b.kind === 'song');
  const whole = piano.steps.find((s) => s.id === both.step).songs[both.nth];
  need(!whole.bars, `a song that was just played comes back as its bars ${whole.bars}`);
  // The evening after it, with one question of an earlier step still open: again not the first bars of its song.
  const next = plan.planSession(piano.steps, piano.songs, { ...tonight, sessions: [{ at: SPRING, step: '', minutes: 15, long: true }], checks: { ...tonight.checks, [piano.steps[2].id]: { at: SPRING, yes: [] } } }, SPRING + 2 * DAY, 'long', 'piano').find((b) => b.kind === 'song');
  const later = piano.steps.find((s) => s.id === next.step).songs[next.nth];
  need(next.step !== two.id || !later.bars, `an open question of ${next.step} brings back the bars ${later.bars} of ${later.id}`);
  // Once a whole song went through, some bars of it are no song of the day any more.
  const well = { ...store.noProgress(), tempos: Object.fromEntries(two.songs.map((entry) => [pieces.songKey(entry), [{ at: SPRING, n: entry.tempos.at(-1) }]])) };
  for (let i = 0, p = well; i < 8; i++) { const entry = plan.songToday(two, two.songs, piano.songs, p, SPRING + i * DAY); need(!entry.bars, `${entry.id} comes back as the bars ${entry.bars} after the whole of it`); p = plan.turned(p, two, entry); }

  // --- the songs of a step, from one evening to the next ---
  /** In the middle of a step, after an evening for each of these songs. None has its goal yet, and the last one was yesterday. */
  const inStep = (step, played, sessions = played.length, cards = step.points.length) => played.reduce(
    (progress, entry, i) => plan.turned({ ...progress, tempos: { ...progress.tempos, [pieces.songKey(entry)]: [{ at: SPRING - (played.length - i) * DAY, n: 40 }] } }, step, entry),
    { ...store.noProgress(), start: 'nothing', done: Object.fromEntries(piano.steps.slice(0, piano.steps.indexOf(step)).map(({ id }) => [id, { at: SPRING - 9 * DAY, how: 'lesson', seen: 3 }])), cards: { [step.id]: cards }, sessions: Array.from({ length: sessions }, (_, i) => ({ at: SPRING - (sessions - i) * DAY, step: step.id, minutes: 15, long: true })) },
  );
  /**
   * Goes through a session to its end and says no to every question about going on. Every song sounds, without its goal. Or
   * else it breaks off (`through` is false): then no speed of it is kept, only that it had its turn. `passed` says which songs
   * are passed over.
   */
  const evening = (progress, now, length, through = true, passed = () => false) => {
    let next = { day: days.begin(piano, progress, now, length), progress };
    const played = [];
    while (!days.isOver(next.day)) {
      const block = days.blockOf(next.day);
      if (block.kind === 'enough') next = days.decided(next.day, piano, next.progress, false, now);
      if (block.kind === 'song') {
        const entry = piano.steps.find(({ id }) => id === block.step).songs[block.nth];
        played.push(entry);
        if (through) next.progress = { ...next.progress, tempos: { ...next.progress.tempos, [pieces.songKey(entry)]: store.addScore(next.progress.tempos[pieces.songKey(entry)], 40, now) } };
      }
      next = days.onward({ ...next.day, seconds: length === 'short' ? 300 : 900 }, piano, next.progress, now, block.kind === 'song' && passed(played.at(-1)));
    }
    return { progress: next.progress, played };
  };
  const named = (entry) => `${entry?.id}${entry?.bars ? ` ${entry.bars.join('-')}` : ''}, level ${entry?.level}${entry?.hand ? `, hand ${entry.hand}` : ''}`;
  for (const step of piano.steps) {
    where = `piano, ${step.id}, its songs`;
    const [goal, other] = step.songs;
    // Five minutes repeat the song of last time. They take no turn from it, so the next long session is the one that was due.
    const middle = inStep(step, [goal, other]);
    const five = evening(middle, SPRING, 'short');
    need(five.played.length === 1 && five.played[0] === other, `five minutes after ${named(other)} bring ${five.played.map(named)}`);
    need(JSON.stringify(five.progress.turns) === JSON.stringify(middle.turns), `five minutes count as the evening of ${named(other)}`);
    const repeated = days.begin(piano, middle, SPRING, 'short').blocks.find(({ kind }) => kind === 'drill')?.form;
    const practised = plan.formToday(step, { ...middle, sessions: middle.sessions.slice(0, -1) });
    need(repeated === practised, `five minutes bring "${step.drills[repeated]?.name}", and the exercise of last time was "${step.drills[practised].name}"`);
    // A song that is passed over has its turn, but it was not played. So five minutes still repeat the one before it, also when the
    // player ends the session on its page and it never began. Once it has begun it is the song of last time.
    const over = evening(middle, SPRING, 'long', false, () => true);
    const turnsOf = ({ turns }, entry) => turns[`${step.id} ${pieces.songKey(entry)}`] ?? 0;
    const [skipped] = over.played;
    const nextFive = (progress) => evening(progress, SPRING + DAY / 2, 'short').played[0];
    need(turnsOf(over.progress, skipped) === turnsOf(middle, skipped) + 1, `${named(skipped)} was passed over and had no turn`);
    need(nextFive(over.progress) === other, `${named(skipped)} was passed over, and five minutes bring ${named(nextFive(over.progress))}, not ${named(other)}`);
    const fresh = days.begin(piano, middle, SPRING, 'long');
    const onItsPage = { ...fresh, index: fresh.blocks.findIndex(({ kind }) => kind === 'song'), seconds: 600 };
    for (const [day, last] of [[onItsPage, other], [days.sounded(onItsPage, skipped.id), skipped]]) {
      days.keepDay(day, 'piano');
      const closed = days.settle(piano, middle, SPRING, true);
      need(turnsOf(closed, skipped) === turnsOf(middle, skipped) + 1 && nextFive(closed) === last, `the session ends on the page of ${named(skipped)}, which ${last === other ? 'never began' : 'has begun'}, and five minutes bring ${named(nextFive(closed))}`);
    }
    // When every song has reached its last speed they go on taking turns, also after a "Not yet". One in which the app plays a hand
    // asks for less than the others, and it has fewer speeds and so fewer evenings: without a rule for it a step for both hands
    // would end with one hand.
    for (const asked of [{}, { [step.id]: 0 }]) {
      let done = { ...inStep(step, []), asked, tempos: Object.fromEntries(step.songs.map((entry) => [pieces.songKey(entry), [{ at: SPRING - DAY, n: entry.tempos.at(-1) }]])) };
      for (let i = 0; i < 2 * step.songs.length; i++) {
        const entry = plan.songToday(step, step.songs, piano.songs, done, SPRING);
        need(!entry.hand, `when all songs went through${asked[step.id] === 0 ? ', after a "Not yet"' : ''}, ${named(entry)} comes before the ones with nothing left out`);
        done = plan.turned(done, step, entry);
      }
    }
    // After a "Not yet" the song comes that the questions are about, also when it was the song of last time and has had more
    // evenings than the others, and then another one. After that the app asks again.
    const asked = evening(inStep(step, [...step.songs, goal], step.sessions), SPRING, 'long');
    need(asked.played[0] === goal, `after a "Not yet" comes ${named(asked.played[0])}, not ${named(goal)}`);
    const then = evening(asked.progress, SPRING + DAY, 'long');
    need(then.played[0].id !== goal.id, `on the two evenings after a "Not yet" there is only ${named(goal)}`);
    if (step.id === 'tune-by-ear') need(!then.played[0].bars, `the second evening after a "Not yet" goes back to ${named(then.played[0])}`);
    need(!plan.enoughDue(step, asked.progress) && plan.enoughDue(step, then.progress), 'two sessions after a "Not yet" the app does not ask again');
    // For someone who finds the step hard no song goes through. The song of the questions comes on every second evening, the
    // others take turns between, and five minutes still repeat what was played last.
    let hard = inStep(step, step.songs, step.sessions);
    const evenings = Array.from({ length: 2 * step.songs.length }, (_, i) => {
      const { progress, played: [entry] } = evening(hard, SPRING + i * DAY, 'long', false);
      hard = progress;
      const [again] = evening(hard, SPRING + (i + 0.2) * DAY, 'short', false).played;
      need(again === entry, `five minutes after ${named(entry)}, which broke off, bring ${named(again)}`);
      return entry;
    });
    need(evenings.every((entry, i) => i % 2 || entry === goal), `after each "Not yet" comes ${evenings.filter((_, i) => i % 2 === 0).map(named).join(' / ')}`);
    need(evenings.every((entry, i) => !i || entry.id !== evenings[i - 1].id), `the same song on two evenings in a row: ${evenings.map(named).join(' / ')}`);
    need(step.songs.every((entry) => entry.id === goal.id || evenings.includes(entry)), `with "Not yet" after "Not yet" some songs never come: ${evenings.map(named).join(' / ')}`);
    // Also when only the song of the questions is left and all others have reached their last speed.
    let left = inStep(step, step.songs, step.sessions);
    for (const entry of step.songs) if (entry.id !== goal.id) left = { ...left, tempos: { ...left.tempos, [pieces.songKey(entry)]: store.addScore(undefined, entry.tempos.at(-1), SPRING - DAY) } };
    const between = Array.from({ length: 6 }, (_, i) => { const { progress, played: [entry] } = evening(left, SPRING + i * DAY, 'long', false); left = progress; return entry; });
    need(between.every((entry, i) => (i % 2 ? entry.id !== goal.id : entry === goal)), `with one song left the evenings are ${between.map(named).join(' / ')}`);
    // Once the song of the questions has reached its last speed, no other song takes its place: none comes on two evenings in
    // a row, whichever is the last one left, and also when it was the song of the evening before.
    const ripe = (state, entry) => ({ ...state, tempos: { ...state.tempos, [pieces.songKey(entry)]: store.addScore(undefined, entry.tempos.at(-1), SPRING - DAY) } });
    const twice = (list) => list.some((entry, i) => i > 0 && entry.id === list[i - 1].id);
    const weeks = (state, never, length = 6) => Array.from({ length }, (_, i) => { const { progress, played: [entry] } = evening(state, SPRING + i * DAY, 'long', false, (song) => song === never); state = progress; return entry; });
    const first = weeks(step.songs.filter(({ id }) => id === goal.id).reduce(ripe, inStep(step, step.songs, step.sessions)));
    need(!twice(first), `without the first song the evenings are ${first.map(named).join(' / ')}`);
    for (const last of step.songs) {
      const list = weeks(step.songs.filter(({ id }) => id !== last.id).reduce(ripe, inStep(step, [...step.songs.filter((entry) => entry !== last), last], step.sessions)));
      // The first song may come again on the evening of the question itself.
      need(!twice(last.id === goal.id ? list.slice(1) : [last, ...list]), `with only ${named(last)} left the evenings are ${list.map(named).join(' / ')}`);
    }
    // Somebody who does not like a song passes it over each time. That was not played, but it does not come again on the next
    // evening because of that, and the others still have their turns: when the song of the questions went through, and when all
    // others did.
    for (const never of step.songs) for (const through of [[goal], step.songs.filter(({ id }) => id !== never.id)]) {
      const list = weeks(through.reduce(ripe, inStep(step, [...step.songs.filter((entry) => entry !== never), never], step.sessions)), never, 12);
      const says = `${named(never)} is passed over each time, ${through.map(named).join(', ')} went through, and the evenings are ${list.map(named).join(' / ')}`;
      need(!twice(list), says);
      need(step.songs.every((entry) => entry.id === never.id || through.some(({ id }) => id === entry.id) || list.includes(entry)), says);
    }
    // Several short sessions in a row go back from song to song. Each of them was played before, and none waits for a card.
    let rest = inStep(step, [...step.songs.slice(1), goal], step.sessions);
    const short = Array.from({ length: 2 * new Set(step.songs.map(({ id }) => id)).size }, (_, i) => { const { progress, played: [entry] } = evening(rest, SPRING + i * DAY, 'short'); rest = progress; return entry.id; });
    need(short[0] === goal.id && new Set(short).size === short.length / 2, `short sessions in a row bring ${short}`);
    // A song that waits for its card needs an evening as well. So the ones before it stay as long as if it were there already.
    const waiting = step.songs.filter(({ after }) => !after);
    const once = inStep(step, waiting.slice(0, 1), 1, 1);
    if (waiting.length > 1 && waiting.length < step.songs.length && step.sessions - 1 < 2 * (step.songs.length - 1)) need(plan.songToday(step, waiting, piano.songs, once, SPRING, step.songs) !== waiting[0], `${named(waiting[0])} has two evenings, and then the time is short for the songs that wait`);
  }

  // --- the evenings of steps 2, 4 and 5 ---
  // There the card, the exercise and the song of an evening are written for each other. This is how they come to somebody who
  // begins from nothing and for whom all goes well. Whoever changes these steps reads their evenings anew and writes them here.
  const EVENINGS = {
    'tune-by-ear': [
      'Ears first | Gubben Noak by ear | gn, level 1', 'Five fingers, five keys | The first line by ear | jb 1-8, level 1', 'Let the key come up | Only the rhythm | nw, level 1',
      'Count to four | The second line and the end | jb, level 1', 'Two misses? Make it smaller | Gubben Noak by ear | gn, level 4, hand r',
    ],
    'both-hands': [
      'Where the left hand lives, Together on the 1 | First line, both hands | ml, level 2', 'The lower staff | First line, both hands | ml, level 2',
      'Tap it before you play it | The low F, both hands | sa 1-12, level 2', 'Stop on the next 1 | The low F, both hands | sa 1-12, level 2',
      'A left hand without a sound | Touch, then sound | gn, level 2, hand r', '| Touch, then sound | oj 1-4, level 2',
      '| First line, both hands | oj 1-4, level 2', '| First line, both hands | ml, level 2',
    ],
    'two-whole-songs': [
      'Three low notes, one place | From low note to low note | sa, level 2', 'Think of it on 4 | From low note to low note | sa, level 2',
      'Two low notes in one bar | Two low notes in a bar | oj, level 2', 'One line, not the whole song | Two low notes in a bar | oj, level 2',
      'The tune sings | As soft as you can | gn, level 2', 'Sleep on it | As soft as you can | gn, level 2',
      '| From low note to low note | vm, level 2', '| From low note to low note | vm, level 2', '| Two low notes in a bar | lb, level 3, hand l',
    ],
  };
  /** The songs of the same evenings for somebody who does all speeds of a song at once. Each has one evening, and then they come again. */
  const AT_ONCE = {
    'both-hands': ['ml, level 2', 'gn, level 2, hand r', 'sa 1-12, level 2', 'oj 1-4, level 2', 'ml, level 2', 'sa 1-12, level 2', 'oj 1-4, level 2', 'ml, level 2'],
    'two-whole-songs': ['sa, level 2', 'vm, level 2', 'oj, level 2', 'gn, level 2', 'oj, level 2', 'lb, level 3, hand l', 'sa, level 2', 'gn, level 2', 'vm, level 2'],
  };
  /** Two songs are called by less than their title. */
  const CALLED = { sa: 'When the Saints', nw: 'Largo' };
  const speaksOf = (text, { songs: own }) => new Set(own.map(({ id }) => id).filter((id) => text.includes(CALLED[id] ?? piano.songs.find((song) => song.id === id).title)));
  /**
   * The evenings of every step up to the fifth, or `until` another one, by the step of their song. So many speeds of the song go
   * through in each, and so many days lie between two of them. With `goals` the exercises about some bars reach their goal on their
   * first evening. `quiz` are answers to quick questions from before, and `from` is the first evening of somebody who has `done` some
   * steps already. `own` says whether the echo at the start is from the song of the evening, and `at` is the speed it ends with.
   */
  const walked = (speeds, every = 1.6, goals = false, quiz = {}, { until = 'two-whole-songs', from = SPRING, done = {} } = {}) => {
    const evenings = {};
    let progress = { ...store.noProgress(), start: 'nothing', quiz, done };
    for (let now = from; !progress.done[until] && now < from + 300 * DAY; now += every * DAY) {
      let next = { day: days.begin(piano, progress, now, 'long'), progress };
      const [cards, exercises, mistakes, sung] = [[], [], [], []];
      let of;
      while (!days.isOver(next.day)) {
        const block = days.blockOf(next.day);
        const step = piano.steps.find(({ id }) => id === block.step);
        if (block.kind === 'enough') next = days.decided(next.day, piano, next.progress, true, now);
        if (block.kind === 'check') next = days.checked(next.day, piano, next.progress, block.items.map(() => true), now);
        if (block.kind === 'card') cards.push(...block.points.map((n) => step.points[n].title));
        if (block.kind === 'drill') {
          const { name, bits, target } = step.drills[block.form];
          exercises.push(name);
          if (goals && target) next.progress = plan.drilled(next.progress, step, block.form, target, now);
          // By ear two bits work on the first evening of an exercise and all of them on its second. So step 3 is over after five sessions.
          if (bits) next.progress = plan.drilled(next.progress, step, block.form, next.progress.tempos[plan.drillKey(step, block.form)] ? bits.length : 2, now);
        }
        if (block.kind === 'watch' && !block.old) mistakes.push({ step, ...step.mistakes[block.mistake] });
        if (block.kind === 'song') {
          const entry = step.songs[block.nth];
          const key = pieces.songKey(entry);
          for (let i = 0; i < speeds; i++) next.progress = { ...next.progress, tempos: { ...next.progress.tempos, [key]: store.addScore(next.progress.tempos[key], pieces.nextTempo(entry, store.lastOf(next.progress.tempos[key])), now) } };
          sung.push(entry);
          of = step;
        }
        next = days.onward({ ...next.day, seconds: 900 }, piano, next.progress, now);
      }
      // After the last step the player chooses the songs.
      if (!sung.length) { progress = next.progress; continue; }
      // The warm-up comes before "Good enough to go on?", so on the first evening of a step its echo is from the step before.
      const before = plan.currentStep(piano.steps, progress, now);
      const bars = piano.songs.find(({ id }) => id === sung[0].id).piano.tune.map((notes) => notes.map(({ beats }) => beats).join(' '));
      const echo = before.rhythms[progress.sessions.length % before.rhythms.length];
      const own = of === before ? bars.some((bar, i) => `${bar} | ${bars[i + 1]}` === echo) : undefined;
      (evenings[of.id] ??= []).push({ is: [cards, exercises, sung.map(named)].map((list) => list.join(', ')).join(' | ').trim(), sung, own, cards, exercises, at: store.lastOf(next.progress.tempos[pieces.songKey(sung[0])]) });
      // A mistake that sends the player to some bars of a song waits for that song: before it came in this step, its low notes are unknown.
      for (const { step, mistake, notice, fix } of mistakes) for (const id of speaksOf(`${notice} ${fix}`, step)) need(evenings[step.id]?.some(({ sung: list }) => list.some((entry) => entry.id === id)), `"${mistake}" speaks of ${id}, which has not come in ${step.id} yet`);
      progress = next.progress;
    }
    return evenings;
  };
  for (const [speeds, who] of [[1, 'one speed'], [2, 'two speeds'], [9, 'all speeds']]) {
    where = `piano, the evenings of someone who plays ${who} of a song in an evening`;
    const came = walked(speeds);
    for (const [id, planned] of Object.entries(EVENINGS)) {
      where = `piano, ${id}, the evenings of someone who plays ${who} of a song in an evening`;
      const list = speeds === 9 && AT_ONCE[id] ? planned.map((evening, i) => evening.replace(/[^|]+$/, ` ${AT_ONCE[id][i]}`)) : planned;
      need(came[id]?.length === list.length, `there are ${came[id]?.length}, not ${list.length}`);
      list.forEach((evening, i) => need(came[id]?.[i]?.is === evening, `evening ${i + 1} is "${came[id]?.[i]?.is}", not "${evening}"`));
      // The echo prepares the song: in step 2 on every evening, and in steps 4 and 5, where a song stays for two evenings, on about half of them.
      const without = (came[id] ?? []).filter(({ own }) => own === false);
      need(speeds === 9 || without.length <= (id === 'tune-by-ear' ? 0 : list.length / 2), `the echo is not from the song on these evenings: ${without.map(({ is }) => is).join(' / ')}`);
      // In the first weeks with both hands a new piece has two evenings, one after the other. After a week without it, it is new again.
      if (speeds < 9 && id !== 'tune-by-ear') for (const entry of piano.steps.find((step) => step.id === id).songs.filter(({ hand }) => !hand)) {
        const first = (came[id] ?? []).findIndex(({ sung }) => sung.includes(entry));
        need(first >= 0 && came[id][first + 1]?.sung.includes(entry), `${named(entry)} comes on evening ${first + 1} for the first time, and not again on the next one`);
      }
    }
  }
  // Whoever reaches the goals early goes on early, but not past a song: the last one of step 5 comes only on its ninth evening. The
  // same for whoever knows what the cards about reading say. These are left out, and nothing else changes: the evening of such a
  // card in step 4 has none, because the next one speaks of a song that comes later.
  const known = Object.fromEntries(PIANO.filter(({ ahead }) => ahead).map(({ id }) => [id, [{ at: SPRING - 2 * DAY, n: 1 }]]));
  for (const [who, quiz] of [['', {}], [' and reads notes already', known]]) {
    where = `piano, the evenings of someone who reaches every goal at once${who}`;
    const came = walked(1, 1.6, true, quiz);
    for (const { id, songs: own } of piano.steps.slice(0, 5)) {
      const planned = EVENINGS[id]?.map((evening) => (quiz === known ? evening.replace('The lower staff', '').trim() : evening));
      for (const entry of own) need(came[id].some(({ sung }) => sung.includes(entry)), `${named(entry)} never comes in ${id}, which is over after ${came[id].length} evenings`);
      came[id].forEach(({ is }, i) => need(!planned || is === planned[i], `${id}, evening ${i + 1} is "${is}", not "${planned?.[i]}"`));
    }
    need(came['both-hands'].length < EVENINGS['both-hands'].length, `the goal of its exercise does not end step 4 early: it has ${came['both-hands'].length} evenings`);
  }
  // From step 8 on as well the card, the exercise and the song of an evening are written for each other. evenings.json has them for
  // somebody who plays one speed of a song in an evening, with this speed and with the hard bars that the page offers. With
  // --evenings the file is written anew: read what has changed in it.
  {
    const file = new URL('./evenings.json', import.meta.url);
    const cold = piano.steps.findIndex((step) => step.winter);
    const inWinter = { until: piano.steps[cold].id, from: Date.UTC(2027, 10, 3, 18), done: Object.fromEntries(piano.steps.slice(0, cold).map(({ id }) => [id, { at: Date.UTC(2027, 10, 2, 18), how: 'lesson' }])) };
    const { [piano.steps[cold].id]: carols } = walked(1, 1.6, false, {}, inWinter);
    const came = { ...walked(1, 1.6, false, {}, { until: piano.steps.at(-1).id }), [piano.steps[cold].id]: carols };
    const lines = Object.fromEntries(piano.steps.slice(7).map(({ id }) => [id, came[id].map(({ cards, exercises, sung: [entry], at }) => `${cards.join(', ')} | ${exercises.join(', ')} | ${pieces.songKey(entry).replace('song ', '')} at ${at}${entry.loop ? `, hard ${entry.loop.join('-')}` : ''}`.trim())]));
    if (process.argv.includes('--evenings')) fs.writeFileSync(file, `${JSON.stringify(lines, null, 1)}\n`);
    const planned = JSON.parse(fs.readFileSync(file, 'utf8'));
    for (const { id } of piano.steps.slice(7)) {
      where = `piano, ${id}, its evenings`;
      need(planned[id]?.length === lines[id].length, `there are ${lines[id].length}, not ${planned[id]?.length}`);
      lines[id].forEach((evening, i) => need(evening === planned[id]?.[i], `evening ${i + 1} is "${evening}", not "${planned[id]?.[i]}"`));
    }
    where = 'evenings.json';
    need(JSON.stringify(planned) === JSON.stringify(lines), 'it has other evenings than the steps. When the new ones are as you want them, node tools/tests/lessons.mjs --evenings writes them down');
    // Whoever does everything at once goes on earlier. A song that waits for a card has the evening of this card all the same.
    const atOnce = walked(9, 1.6, true, {}, { until: piano.steps.at(-1).id });
    for (const { id, songs: own, points } of piano.steps.slice(7)) for (const entry of own.filter(({ after }) => after)) {
      where = `piano, ${id}, the evenings of someone who does everything at once`;
      const evening = atOnce[id].findIndex(({ sung }) => sung.includes(entry));
      need(atOnce[id][evening]?.cards.includes(points[entry.after - 1].title), `${named(entry)} comes on evening ${evening + 1}, and “${points[entry.after - 1].title}” on evening ${atOnce[id].findIndex(({ cards }) => cards.includes(points[entry.after - 1].title)) + 1}`);
    }
  }
  // A card of step 12 speaks of Drunken Sailor. It comes on the evening of this song also when a card before it is left out.
  {
    where = 'piano, read-jumps, the evenings of someone who sees jumps already';
    const jumps = walked(1, 1.6, false, known, { until: 'read-jumps' })['read-jumps'];
    const evening = jumps.findIndex(({ cards }) => cards.includes('Leave a finger out too'));
    need(evening === 3 && jumps[evening].sung[0].id === 'ds' && jumps[0].cards[0] !== 'From line to line', `they are ${jumps.slice(0, 5).map(({ is }) => is).join(' / ')}`);
  }
  // Who taps "I feel ready for the next step" after the first evening of a step has had one of its songs, and later steps play the
  // others again. What the words beside a song say about earlier evenings has to be true for this player as well, on every page of
  // whatever step they stay in.
  {
    let ready = { ...store.noProgress(), start: 'nothing' };
    const had = new Set();
    let now = SPRING;
    for (const step of piano.steps.filter(({ winter }) => !winter)) {
      where = `piano, ${step.id}, someone who had only the first evening of every step before`;
      const heard = new Set(had);
      let stays = ready;
      for (let i = 0; i < 2 * step.sessions; i += 1) {
        const { progress, played: [entry] } = evening(stays, now + i * 1.6 * DAY, 'long');
        stays = progress;
        const says = entry.how.split(/(?<=[.:?])\s+/).find((sentence) => !sentence.endsWith('?') && /\b(?:you|hands) know\b(?! by sight)|, as before\b|\bnew is only\b|\bonly .* new\b/i.test(sentence));
        need(!says || heard.has(entry.id), `beside ${named(entry)} stands “${says}”, and this player never had it`);
        heard.add(entry.id);
      }
      const first = evening(ready, now, 'long');
      first.played.forEach(({ id }) => had.add(id));
      ready = { ...first.progress, done: { ...first.progress.done, [step.id]: { at: now, how: 'lesson' } } };
      now += 1.6 * DAY;
    }
  }
  // The start page waits for its three songs. For a song that has to wait the app goes through all later steps to find the one that
  // brings it. It does so for the list of songs and once more for these three, and not at every comparison when it sorts them.
  {
    where = 'piano, the three songs of the start page';
    const progress = { ...store.noProgress(), start: 'nothing', done: Object.fromEntries(piano.steps.slice(0, 3).map(({ id }) => [id, { at: SPRING - DAY, how: 'lesson' }])) };
    const skill = shellSongs.skillOf(piano, progress, SPRING);
    let looked = 0;
    const later = new Proxy(skill.later, { get: (list, name) => { looked += name === 'find' ? 1 : 0; return Reflect.get(list, name); } });
    const offers = shellSongs.threeSongs(piano.songs, { ...skill, later }, progress, {}, SPRING);
    need(offers.length === 3 && looked >= piano.songs.length && looked <= 2 * piano.songs.length + 3, `the step of a song is looked up ${looked} times for ${piano.songs.length} songs`);
  }
  // A question of an earlier step pushes a mistake back by an evening. Here none comes in between, so every mistake comes as early as it can.
  where = 'piano, the evenings of someone who plays very often';
  walked(1, 0.2);
  // A tune that comes back whole has new bars for both hands. So it begins no faster than its first part did.
  const [hands, wholes] = ['both-hands', 'two-whole-songs'].map((id) => piano.steps.find((step) => step.id === id));
  where = `piano, ${wholes.id}, its speeds`;
  for (const part of hands.songs.filter(({ bars }) => bars)) {
    const whole = wholes.songs.find(({ id, hand }) => id === part.id && !hand);
    need(whole?.tempos[0] <= part.tempos[0], `${named(whole)} begins at ${whole?.tempos[0]}, and ${named(part)} began at ${part.tempos[0]}`);
  }
  // When a question of step 1 takes the place of a card in step 2, the song that goes with this card waits as well.
  where = 'piano, tune-by-ear, a card that is put off';
  for (const cards of [3, 4]) {
    const before = EVENINGS['tune-by-ear'].slice(0, cards).map((evening) => two.songs.find((entry) => evening.endsWith(`| ${named(entry)}`)));
    const late = { ...inStep(two, before, cards, cards), gaps: { [one.id]: { items: [0], left: 3 } } };
    const { nth } = plan.planSession(piano.steps, piano.songs, late, SPRING, 'long', 'piano').find(({ kind }) => kind === 'song');
    need(before.includes(two.songs[nth]), `without card ${cards + 1} comes ${named(two.songs[nth])}`);
  }

  // --- a winter step that is finished ---
  // Its songs are carols, so until the next winter five minutes do not go back to it. At the piano the question about it waits as
  // well. With the guitar it comes back all year: it is about the changes to a chord, and not about a song.
  const JANUARY = Date.UTC(2027, 0, 3, 18);
  /** Every step up to this one was finished, the winter step on 3 January. Its songs were the last ones that were played. */
  const endedWith = ({ steps: all }, until) => {
    const cold = all.find((step) => step.winter);
    const before = all[all.indexOf(cold) - 1];
    return {
      ...[before, cold].reduce((progress, step) => step.songs.reduce((now, entry) => plan.turned(now, step, entry), progress), store.noProgress()),
      start: 'nothing', done: Object.fromEntries(all.slice(0, until).map(({ id }, i) => [id, { at: JANUARY - (id === cold.id ? 0 : all.length - i) * DAY, how: 'lesson' }])),
      cards: { [before.id]: before.points.length, [cold.id]: cold.points.length }, sessions: Array.from({ length: 10 }, (_, i) => ({ at: JANUARY - (9 - i) * DAY, step: cold.id, minutes: 15, long: true })),
    };
  };
  /** A session from its first part to the last one, every question answered with a yes. `each` gets every part. */
  const through = (course, progress, now, length, each) => {
    let next = { day: days.begin(course, progress, now, length), progress };
    while (!days.isOver(next.day)) {
      const block = days.blockOf(next.day);
      each(block);
      if (block.kind === 'check') next = days.checked(next.day, course, next.progress, block.items.map(() => true), now);
      next = days.onward({ ...next.day, seconds: length === 'long' ? 60 * plan.MINUTES[course.instrument] : 300 }, course, next.progress, now);
    }
    return next.progress;
  };
  for (const course of [piano, guitar]) {
    where = `${course.instrument}, a winter step that was begun and then left out`;
    const cold = course.steps.find((step) => step.winter);
    const next = course.steps[course.steps.indexOf(cold) + 1];
    const ended = endedWith(course, course.steps.indexOf(cold));
    const asked = (now) => days.begin(course.at?.(now) ?? course, {
      ...ended, done: { ...ended.done, [cold.id]: { at: JANUARY + 5 * DAY, how: 'skipped' } }, cards: { ...ended.cards, [next.id]: 1 },
      sessions: [...ended.sessions, ...[4, 2].map((ago) => ({ at: now - ago * DAY, step: next.id, minutes: 15, long: true }))],
    }, now, 'long').blocks.some(({ kind, step }) => kind === 'check' && step === cold.id);
    need(!asked(JANUARY + 13 * DAY), 'in the middle of January its check asks for a carol');
    need(asked(Date.UTC(2027, 10, 5, 18)), 'its check does not come in the next winter either');
  }
  {
    // The step is over, so no session counts for it any more. Its exercises take turns all the same.
    where = 'piano, five minutes after the last step';
    const last = piano.steps.at(-1);
    for (const lengths of [['long', 'short'], ['short', 'short']]) {
      const forms = [];
      let progress = endedWith(piano, piano.steps.length);
      for (let i = 0; i < 24; i++) progress = through(piano, progress, JANUARY + (3 + i) * DAY, lengths[i % 2], ({ kind, form }) => { if (lengths[i % 2] === 'short' && kind === 'drill') forms.push(form); });
      need(last.drills.every((_, form) => forms.includes(form)), `with ${lengths.join(' and ')} evenings in turn they bring only ${[...new Set(forms)].map((form) => last.drills[form].name).join(', ')}`);
    }
  }
  for (const course of [piano, guitar]) {
    where = `${course.instrument}, five minutes after the winter step`;
    const at = course.steps.findIndex((step) => step.winter);
    for (const [now, nth] of [[JANUARY + DAY, at], [JANUARY + 10 * DAY, at - 1]]) {
      const then = course.at?.(now) ?? course;
      const from = then.steps[nth];
      const five = days.begin(then, endedWith(then, at + 1), now, 'short').blocks.filter(({ step }) => step);
      need(five.at(-1).kind === 'song' && five.at(-1).step === from.id, `on ${new Date(now).toDateString()} their song is from ${five.map(({ kind, step }) => `${step} (${kind})`).join(' and ')}, not from ${from.id}`);
      if (course === piano) need(five.map(({ kind, step }) => `${kind} ${step}`).join() === `drill ${from.id},song ${from.id}`, `on ${new Date(now).toDateString()} they are from ${five.map(({ kind, step }) => `${step} (${kind})`).join(' and ')}`);
      need(pieces.isWinter(now) || !isCarol(from.songs[five.at(-1).nth]), `a carol on ${new Date(now).toDateString()}`);
    }
  }
  for (const course of [piano, guitar]) {
    where = `${course.instrument}, a year after the winter step`;
    const cold = course.steps.find((step) => step.winter);
    const came = [];
    let progress = endedWith(course, course.steps.length);
    for (let now = JANUARY + 3 * DAY; now < JANUARY + 360 * DAY; now += 3 * DAY) {
      progress = through(course.at?.(now) ?? course, progress, now, 'long', ({ step }) => { if (step) came.push({ step, now }); });
    }
    const back = came.filter(({ step }) => step === cold.id).map(({ now }) => now);
    need(back.some(pieces.isWinter), 'it does not come back in the next winter');
    need(back.every(pieces.isWinter) === (course === piano), `it comes back on ${back.map((now) => new Date(now).toDateString()).join(', ')}`);
    need(new Set(came.map(({ step }) => step)).size >= course.steps.length - 2, `only ${new Set(came.map(({ step }) => step)).size} steps come back in a year`);
  }
} else console.log('piano: its walks were left out');

// ---------- what is stored by its place ----------

// How many cards of a step were shown is stored as a number, and a mistake or an exercise by its place in the list of the
// step. places.json has the cards, mistakes and exercises of every step in their order. A new one goes to the end of its list.
// In the middle a new card would never come and an old one twice, and a new exercise would get the numbers of an old one. When
// one only gets another name, change its name in places.json as well. An exercise about a song stands there with this song, its
// level and its bars, or its bits by ear. It can keep its name and get another tune, and then the speeds of the old tune count
// for the new one: whoever wants that writes the new song into places.json.
{
  const places = JSON.parse(fs.readFileSync(new URL('places.json', import.meta.url), 'utf8'));
  const written = ({ name, song, within, bits }) => {
    const bars = within ?? bits ?? song?.bars;
    return song ? [name, [song.id, song.part, song.level && `level ${song.level}`].filter(Boolean).join(' '), ...(bars ? [bars] : [])] : name;
  };
  for (const { instrument, steps: all } of [guitar, piano]) for (const [id, lists] of Object.entries(places[instrument])) {
    where = `${instrument}, ${id}`;
    const step = all.find((one) => one.id === id);
    if (!need(step, 'this step is gone')) continue;
    const now = [step.points.map(({ title }) => title), step.mistakes.map(({ mistake }) => mistake), step.drills.map(written)].map((list) => list.map((one) => JSON.stringify(one)));
    lists.forEach((list, i) => list.forEach((was, n) => need(now[i][n] === JSON.stringify(was), `${['card', 'mistake', 'exercise'][i]} ${n + 1} was ${JSON.stringify(was)} and is ${now[i][n]}`)));
  }
}

// A step can give its exercises another order than the list has. It names each place once, and they come in this order.
for (const { instrument, steps: all } of [guitar, piano]) for (const step of all.filter(({ order }) => order)) {
  where = `${instrument}, ${step.id}, the order of its exercises`;
  need([...step.order].sort((a, b) => a - b).join() === [...step.drills.keys()].join(), `it is ${step.order} for ${step.drills.length} exercises`);
  const after = (sessions) => ({ ...store.noProgress(), sessions: Array.from({ length: sessions }, () => ({ at: SPRING, step: step.id, minutes: 15, long: true })) });
  const came = step.order.map((_, turn) => plan.formToday(step, after(turn * (step.turn ?? 3))));
  need(came.join() === step.order.join(), `it is ${step.order}, and they come as ${came}`);
  // An exercise that is ahead of its card gives way to the one before it in the list, not to the one before it in this order.
  need(!step.drills.some(({ kind, after }) => after || ['changes', 'strum', 'strings'].includes(kind)), 'an exercise with chords, or one that waits for its card, needs the order of the list');
}

// ---------- leaving steps out: skip ahead, place me again, and the way back ----------

/** The tiles of an instrument: every step exists, stands in the order of the road, and belongs to one tile only. */
function checkTiles({ instrument, steps: all }) {
  where = `the tiles of the ${instrument}`;
  const tiles = TILES[instrument];
  const place = (id) => all.findIndex((s) => s.id === id);
  need(tiles.length === 10, `${tiles.length} tiles`);
  for (const tile of tiles) {
    need(tile.steps.length > 0 && tile.steps.every((id) => place(id) >= 0), `"${tile.name}" names a step that does not exist: ${tile.steps.filter((id) => place(id) < 0)}`);
    need(tile.steps.every((id, i) => !i || place(id) > place(tile.steps[i - 1])), `"${tile.name}" has its steps not in the order of the road`);
    need(!tile.steps.some((id) => all[place(id)]?.winter), `"${tile.name}" stands for a winter step`);
    need(words(tile.name) <= 5 && words(tile.say) <= 34 && tile.say.endsWith('.'), `"${tile.name}" is too long, or its sentence has no end`);
    // A number of changes in a tile is the number its check asks for, and when a tile counts, it names every pair its checks count.
    const asks = tile.steps.flatMap((id) => all[place(id)]?.check.items.map((item) => item.ask) ?? []).join(' ');
    const counts = [...asks.matchAll(/(\d+) or more(?: changes)? with (\S+) and ([^\s,?.]+)/g)].map(([, n, a, b]) => ({ n, pair: `${a} and ${b}` }));
    for (const [, n] of tile.say.matchAll(/(\d+) or more/g)) need(counts.some((count) => count.n === n), `"${tile.name}" says ${n} or more, and no check of its steps asks for that`);
    // A tile whose steps count changes carries every count. Without it, it would be the easiest tile to tick.
    for (const { n, pair } of counts) need(tile.say.includes(pair) && tile.say.includes(`${n} or more`), `"${tile.name}" stands for a check that counts ${n} or more changes with ${pair} and does not say so`);
  }
  const ids = tiles.flatMap((tile) => tile.steps);
  need(new Set(ids).size === ids.length, `a step stands in two tiles: ${ids.filter((id, i) => ids.indexOf(id) !== i)}`);
  need(new Set(tiles.map((tile) => tile.name)).size === tiles.length, 'two tiles have the same name');
  const other = instrument === 'piano' ? /guitar|string|strum|fret|\btab\b|pick/i : /piano|\bkeys?\b|pedal|bench/i;
  for (const tile of tiles) need(!other.test(`${tile.name} ${tile.say}`), `"${tile.name}" has a word of the other instrument`);
}
[guitar, piano].forEach(checkTiles);
need(/the whole time/.test(TILES.guitar[7].say) && !/once at most/.test(TILES.guitar[7].say) && /keep going the whole time/.test(steps.find((s) => s.id === TILES.guitar[7].steps[0]).check.items[0].ask), 'the tile about a whole song allows a stop, and its check does not');

where = 'left out';
{
  kept.clear();
  const id = (n) => steps[n - 1].id;
  const ids = (list) => list.map((s) => s.id).join(' ');
  /** Two lots of progress are the same when they hold the same things, in whatever order they were written. */
  const sorted = (thing) => JSON.stringify(thing, (_, value) => (value && typeof value === 'object' && !Array.isArray(value) ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1))) : value));
  const today = (progress, now = SPRING) => plan.currentStep(steps, progress, now)?.id;
  const { checkBlock } = walkerOf(guitar);
  const lengthOf = (blocks) => blocks.reduce((sum, b) => sum + b.minutes, 0);
  const OUT = { at: SPRING, how: 'skipped' };
  /** Steps 1 to 7 are finished by lessons, and step 8 has had one session. */
  const eight = { ...store.noProgress(), start: 'nothing', done: Object.fromEntries(steps.slice(0, 7).map((s, i) => [s.id, { at: SPRING - (9 - i) * DAY, how: 'lesson' }])), cards: { [id(8)]: 2 }, sessions: [{ at: SPRING - DAY, step: id(8), minutes: 20, long: true }] };

  // --- what is stored ---
  const read = store.toProgress(JSON.parse(JSON.stringify({ done: { a: OUT, b: { ...OUT, seen: 0 }, c: { at: 7, how: 'strange' } }, back: 9 })));
  need(read.done.a.how === 'skipped' && read.done.a.seen === undefined && read.done.b.seen === 0 && read.done.c.how === 'lesson' && read.back === 9, `a step that was left out is read as ${JSON.stringify(read.done)}, back ${read.back}`);
  need(store.isLeftOut(read, 'a') && !store.isFinished(read, 'a') && store.isFinished(read, 'c') && !store.isLeftOut(read, 'none') && !store.isFinished(read, 'none'), 'left out and finished are mixed up');
  for (const how of ['check', 'nearly', 'lesson']) for (const [earned, left] of [[100, 200], [200, 100]]) {
    const a = { ...store.noProgress(), done: { x: { at: earned, how } }, ...(how === 'nearly' ? { gaps: { x: { items: [0], left: 2 } } } : {}) };
    const b = { ...store.noProgress(), done: { x: { at: left, how: 'skipped' } }, back: 7 };
    for (const both of [store.mergeProgress(a, b), store.mergeProgress(b, a)]) need(both.done.x.how === how && both.done.x.at === earned && !!both.gaps.x === (how === 'nearly') && both.back === 7, `"${how}" of ${earned} joined with "left out" of ${left} gives ${JSON.stringify(both.done.x)}`);
  }
  const twice = store.mergeProgress({ ...store.noProgress(), done: { x: { at: 100, how: 'skipped' } }, back: 3 }, { ...store.noProgress(), done: { x: { at: 200, how: 'skipped', seen: 0 } }, back: 9 });
  need(twice.done.x.at === 200 && twice.done.x.seen === 0 && twice.back === 9, 'of two times a step was left out, the later one is not kept');

  // --- the road walks past, and the songs can be played ---
  const past = { ...eight, done: { ...eight.done, [id(8)]: OUT } };
  need(today(past) === id(9) && plan.road(steps, SPRING, past).includes(steps[7]), 'the road does not walk past a step that was left out, or it loses it');
  need(shellSongs.skillOf(guitar, { ...past, done: { ...past.done, [id(9)]: OUT } }, SPRING).chords.has('Am') && !shellSongs.skillOf(guitar, past, SPRING).chords.has('Am'), 'the songs of a step that was left out can not be played');
  // The song pages may lean on a step that was left out, but they say "you know" only of what was finished or shown on a card.
  {
    const { chordsOf } = await load('music/piece.ts');
    const pieces = library.songs.map(shellSongs.pieceOf);
    const pages = (progress) => {
      const skill = shellSongs.skillOf(guitar, progress, SPRING);
      const leftOut = (piece) => chordsOf(piece).filter((name) => skill.out.has(name));
      return { skill, leftOut, groups: shellSongs.groupsOf(pieces, skill), offers: shellSongs.threeSongs(library.songs, skill, { ...progress, songs: {} }, {}, SPRING) };
    };
    const honest = (progress, what) => {
      const { skill, leftOut, groups, offers } = pages(progress);
      for (const group of groups) {
        const leans = group.songs.some((piece) => leftOut(piece).length > 0);
        if (group.id === 'now' || group.id === 'near') need(leans ? /left out/.test(group.why) && !/know/i.test(group.why) : /know/.test(group.why), `${what}: "${group.name}" says "${group.why}"${leans ? ' about chords from steps that were left out' : ''}`);
      }
      for (const { label, piece } of offers) need(leftOut(piece).length ? /left out/.test(label) && !/know|One new chord/.test(label) : !/left out/.test(label), `${what}: "${label}" stands beside ${piece.title}, which has ${leftOut(piece).join(', ') || 'no chord'} from steps that were left out`);
      return { skill, said: [...groups.map((group) => group.why), ...offers.map((offer) => offer.label)].join(' | ') };
    };
    const plain = honest(eight, 'nothing left out');
    need(plain.skill.out.size === 0 && /You know every chord\./.test(plain.said) && /You know its chords|One new chord, /.test(plain.said), `with nothing left out the song pages say: ${plain.said}`);
    // Step 9 brings C and Am. Left out, with no card shown, nobody has seen the player play them. G was on a card of step 8.
    const two = { ...eight, done: { ...eight.done, [id(8)]: OUT, [id(9)]: OUT } };
    const leaning = honest(two, 'steps 8 and 9 left out');
    need(eight.cards[id(8)] > 0 && !eight.cards[id(9)] && ['C', 'Am'].every((name) => leaning.skill.out.has(name) && leaning.skill.chords.has(name)) && !leaning.skill.out.has('A') && !leaning.skill.out.has('G') && /Every chord is behind you, some in steps you left out\./.test(leaning.said) && /You left out |is new\. You left out /.test(leaning.said), `with steps 8 and 9 left out the song pages say: ${leaning.said}`);
    // What a card has shown is known, also when the step was left out afterwards. A step that is taken after all is not known yet.
    const shown = honest({ ...two, cards: { ...two.cards, [id(8)]: steps[7].points.length, [id(9)]: steps[8].points.length } }, 'left out after all cards');
    need(shown.skill.out.size === 0, `chords that were shown on a card count as never seen: ${[...shown.skill.out]}`);
    const taken = picks.pick(guitar, two, steps[8], SPRING);
    need(today(taken) === id(9) && !taken.done[id(9)] && honest(taken, 'taken after all').skill.out.has('Am'), 'a step that was left out and is taken after all counts as known before it is finished');
    kept.clear();
    // The same for reading tab: with its step only left out, nobody has shown how tab is read.
    const noTab = { ...eight, cards: { ...eight.cards, [id(6)]: 0 }, done: { ...eight.done, [id(6)]: OUT } };
    const tabbed = pages(noTab);
    const tune = tabbed.groups.find((group) => group.id === 'tune');
    need(tabbed.skill.tab && tabbed.skill.tabOut && !pages(eight).skill.tabOut && /left out/.test(tune?.why ?? '') && !pages({ ...noTab, cards: { ...noTab.cards, [id(6)]: 2 } }).skill.tabOut, `with the step about tab left out the list says "${tune?.why}"`);
    need(pages(eight).groups.find((group) => group.id === 'tune')?.why === 'From tab. These chords are still new.', 'with tab learned the list says something else about tunes');
    // Finished by a check or by lessons it is known, and the words say so again.
    const earnedNow = honest({ ...two, done: { ...two.done, [id(8)]: { at: SPRING, how: 'check' }, [id(9)]: { at: SPRING, how: 'lesson' } } }, 'both finished');
    need(earnedNow.skill.out.size === 0 && /You know every chord\./.test(earnedNow.said), 'chords of finished steps count as left out');
  }
  const winter = steps.find((s) => s.winter);
  const far = { ...eight, done: Object.fromEntries(steps.filter((s) => s !== winter).slice(0, 13).map((s) => [s.id, { at: YULE - DAY, how: 'lesson' }])) };
  const leftAt = (how, more = {}) => ({ ...far, ...more, done: how ? { ...far.done, [winter.id]: { at: YULE, how } } : far.done });
  need(plan.road(steps, YULE, leftAt('skipped')).includes(winter), 'in winter a winter step that was left out is not on the road');
  need(!plan.road(steps, SPRING, leftAt('skipped')).includes(winter), 'a winter step stays on the road in spring only because it was left out');
  {
    // The winter step is the step of today, and an earlier step is worked on again. After Christmas the Road has no way back
    // to it: it is not on the road any more.
    const again = picks.picking(guitar, far, null, steps[10], YULE);
    need(again.picked?.from === winter.id && picks.stepBefore(guitar, again.progress, again.picked, YULE)?.step === winter, 'in winter the Road does not lead back to the winter step');
    need(!picks.stepBefore(guitar, again.progress, again.picked, SPRING), 'after Christmas the Road still offers the way back to the winter step');
  }
  need(plan.road(steps, SPRING, leftAt('check')).includes(winter) && plan.road(steps, SPRING, leftAt('', { chosen: winter.id })).includes(winter) && plan.road(steps, SPRING, leftAt('skipped', { sessions: [{ at: YULE, step: winter.id, minutes: 20, long: true }] })).includes(winter), 'a winter step that was finished, picked or begun is gone in spring');

  // --- skip ahead ---
  /** The steps from one to the end of the road, the winter step only when it is asked for. */
  const onFrom = (n, cold = false) => steps.slice(n - 1).filter((s) => cold || !s.winter).map((s) => s.id).join(' ');
  const skips = move.skipsFrom(guitar, eight, SPRING);
  need(ids(skips.map((skip) => skip.to)) === onFrom(9), `from step 8 in spring one can skip to: ${ids(skips.map((skip) => skip.to))}`);
  need(skips.every((skip) => today(skip.after) === skip.to.id), 'a skip promises a step that Today does not show afterwards');
  need(ids(skips[0].out) === id(8) && ids(skips[2].out) === [8, 9, 10].map(id).join(' '), `a skip to the third step ahead leaves out: ${ids(skips[2].out)}`);
  const one = skips[2].after;
  need([8, 9, 10].every((n) => one.done[id(n)].how === 'skipped' && one.done[id(n)].at === SPRING && one.done[id(n)].seen === undefined), 'the steps of one skip are not all left out at the same moment');
  need(Object.keys(one.done).length === 10 && one.cards[id(8)] === 2 && one.sessions.length === 1 && one.start === 'nothing' && sorted({ ...one, done: eight.done }) === sorted(eight), 'a skip changes more than the steps it leaves out');
  need(move.skipsFrom(guitar, { ...eight, start: undefined }, SPRING)[0].after.start === 'found', 'who skips before the first session has no place');
  need(ids(move.skipsFrom(guitar, eight, YULE).map((skip) => skip.to)) === onFrom(9, true), 'in winter the winter step is no place to skip to');
  // Only one open step is left, or none: there is nowhere to skip to.
  const last = { ...eight, done: Object.fromEntries(steps.slice(0, -1).map((s) => [s.id, { at: 5, how: 'lesson' }])) };
  need(move.skipsFrom(guitar, last, YULE).length === 0 && move.skipsFrom(guitar, { ...last, done: { ...last.done, [steps.at(-1).id]: OUT } }, YULE).length === 0, 'with one open step left there is still a skip');
  // In spring the winter step is not on the road: a skip does not touch it, and it is no place to land on.
  const noWinter = { ...eight, done: Object.fromEntries(steps.slice(0, 12).map((s) => [s.id, { at: 5, how: 'lesson' }])) };
  need(ids(move.skipsFrom(guitar, noWinter, SPRING).map((skip) => skip.to)) === onFrom(14) && !move.skipsFrom(guitar, noWinter, SPRING)[1].after.done[winter.id], 'a skip in spring touches the winter step');
  // The week of a gap goes on after a skip.
  const gap = { ...eight, done: { ...eight.done, [id(5)]: { at: SPRING - 3 * DAY, how: 'nearly' } }, gaps: { [id(5)]: { items: [0], left: 2 } } };
  const afterGap = move.skipsFrom(guitar, gap, SPRING)[0].after;
  const planned = plan.planSession(steps, library.songs, afterGap, SPRING, 'long', 'guitar');
  planned.forEach(checkBlock);
  need(sorted(afterGap.gaps) === sorted(gap.gaps) && planned.some((b) => b.kind === 'again' && b.step === id(5)) && planned.some((b) => b.kind === 'card' && b.step === id(9)) && lengthOf(planned) === 20, `after a skip in the week of a gap: ${planned.map((b) => `${b.kind} ${b.step ?? ''}`).join(', ')}`);
  // Five minutes repeat what the player really had, not the step that was just left out.
  const five = plan.planSession(steps, library.songs, skips[0].after, SPRING, 'short', 'guitar');
  five.forEach(checkBlock);
  need(five.filter((b) => b.step).every((b) => b.step === id(7)) && lengthOf(five) === 5, `five minutes after a skip repeat ${five.map((b) => b.step).filter(Boolean)}`);
  const nothing = move.placed(guitar, store.noProgress(), TILES.guitar.map((_, i) => i < 4), SPRING);
  need(plan.planSession(steps, library.songs, nothing, SPRING, 'short', 'guitar').filter((b) => b.step).every((b) => b.step === today(nothing)), 'with no step really finished, five minutes are not about the step of today');

  // The step of today was picked on the road, and open steps wait before it: skipping ahead leaves all of them out, and says so.
  const picked = picks.pick(guitar, eight, steps[11], SPRING);
  need(today(picked) === id(12) && picks.pickedStep(picked, 'guitar')?.from === id(8), 'a later step can not be picked');
  const [ahead, ...more] = move.skipsFrom(guitar, picked, SPRING);
  need(ahead.to.id === id(13) && ids(ahead.out) === [8, 9, 10, 11, 12].map(id).join(' ') && !ahead.after.chosen && today(ahead.after) === id(13), `from a picked step 12 the first skip leads to ${ahead.to.id} and leaves out ${ids(ahead.out)}`);
  need(more.every((skip) => today(skip.after) === skip.to.id) && !picks.pickedStep(ahead.after, 'guitar'), 'after a skip from a picked step the road still offers to take the pick back');
  // The way back puts the pick back as it was.
  move.keepMove(guitar, picked, ahead.after, SPRING);
  const repicked = move.wayBack(guitar, ahead.after, SPRING);
  need(!kept.get('guitair.picked'), 'after a skip from a picked step the note of the Road still lies around');
  need(repicked?.step?.id === id(12) && repicked.number === 12 && sorted(repicked.progress) === sorted(picked) && repicked.picked?.from === id(8), 'the way back after a skip from a picked step does not lead to the picked step');
  // Taken back, the Road knows the pick again, and nothing of the move is kept.
  const repickedNow = move.takenBack(guitar, ahead.after, move.lastMove(ahead.after, 'guitar'), SPRING);
  need(sorted(repickedNow) === sorted(picked) && picks.pickedStep(repickedNow, 'guitar')?.from === id(8) && !kept.get('guitair.moved') && picks.stepBefore(guitar, repickedNow, picks.pickedStep(repickedNow, 'guitar'), SPRING)?.number === 8, 'taking a skip from a picked step back does not give the Road its "Back to step 8" again');
  kept.clear();

  // A later step was begun earlier: it comes first, as always, and the page must say so.
  const begun = { ...eight, sessions: [{ at: SPRING - 9 * DAY, step: id(11), minutes: 20, long: true }, ...eight.sessions] };
  const early = move.skipsFrom(guitar, begun, SPRING);
  need(today(begun) === id(8) && early[0].to.id === id(11) && ids(early[0].out) === id(8) && early[1].to.id === id(12) && ids(early[1].out) === [8, 9, 10, 11].map(id).join(' '), `with step 11 begun earlier, the skips from step 8 lead to ${ids(early.map((skip) => skip.to))}`);
  need(early.every((skip) => today(skip.after) === skip.to.id) && !early.some((skip) => [id(9), id(10)].includes(skip.to.id)), 'a skip promises a step that waits behind one that was begun');

  // A finished step that is worked on again was earned: a skip gives it back as it was, and never makes it "left out".
  const again = picks.pick(guitar, eight, steps[2], SPRING);
  need(today(again) === id(3) && !again.done[id(3)], 'a finished step can not be worked on again');
  const [home, next] = move.skipsFrom(guitar, again, SPRING);
  need(home.to.id === id(8) && sorted(home.after.done) === sorted(eight.done) && next.to.id === id(9) && next.after.done[id(8)].how === 'skipped' && next.after.done[id(3)].how === 'lesson', `a skip from a step that is worked on again leaves it as ${JSON.stringify(home.after.done[id(3)])}`);
  // The page names as left out what is left out afterwards, and nothing else: the step that is worked on again is given back.
  need(ids(home.out) === '' && ids(home.given) === id(3) && ids(next.out) === id(8) && ids(next.given) === id(3), `a skip from a step that is worked on again says it leaves out "${ids(home.out)}" and "${ids(next.out)}", and gives back "${ids(home.given)}"`);
  kept.clear();
  /** What a skip says it leaves out is exactly what is left out after it and was not before. */
  const honest = (before, what) => {
    const all = move.skipsFrom(guitar, before, SPRING);
    need(all.length > 0, `${what}: there is no skip to look at`);
    for (const skip of all) need(ids(skip.out) === ids(steps.filter((s) => store.isLeftOut(skip.after, s.id) && !store.isLeftOut(before, s.id))) && skip.given.every((s) => store.isFinished(skip.after, s.id) && !before.done[s.id]) && skip.out.every((s) => !skip.given.includes(s)), `${what}: the skip to ${skip.to.id} says it leaves out "${ids(skip.out)}"`);
  };
  honest(eight, 'from step 8');
  honest(begun, 'with a step begun earlier');
  honest(picks.pick(guitar, eight, steps[11], SPRING), 'from a picked step');
  honest(picks.pick(guitar, eight, steps[2], SPRING), 'from a step that is worked on again');
  honest(picks.pick(guitar, one, steps[7], SPRING), 'from a step that was left out and is taken after all');
  need(ids(move.skipsFrom(guitar, picks.pick(guitar, one, steps[7], SPRING), SPRING)[0].out) === id(8), 'a step that was taken after all and is skipped again is not named as left out');
  kept.clear();

  // --- the way back ---
  move.keepMove(guitar, eight, one, SPRING);
  need(kept.has('guitair.moved') && kept.size === 1, `the move is kept as ${[...kept.keys()]}`);
  const back = move.wayBack(guitar, one, SPRING + 5);
  need(back?.step?.id === id(8) && back.number === 8 && !back.same && sorted(back.progress) === sorted(eight), 'the way back does not put back exactly what the skip changed');
  // One of the steps was taken after all and finished since, and a song was played: both stay.
  const since = { ...one, done: { ...one.done, [id(9)]: { at: SPRING + 5, how: 'check' } }, songs: { hn: { at: SPRING + 9, times: 1 } }, checks: { [id(9)]: { at: SPRING + 5, yes: [true] } } };
  const partly = move.wayBack(guitar, since, SPRING + 10);
  need(partly?.progress.done[id(9)]?.how === 'check' && !partly.progress.done[id(8)] && !partly.progress.done[id(10)] && partly.progress.songs.hn && partly.progress.checks[id(9)] && partly.step.id === id(8), 'the way back takes away what was earned since');
  // A step that was left out and has come back with its check since stays as the check left it.
  const seenSince = { ...one, done: { ...one.done, [id(8)]: { at: SPRING + 8 * DAY, how: 'skipped', seen: 0 } } };
  need(move.wayBack(guitar, seenSince, SPRING + 9 * DAY)?.progress.done[id(8)]?.seen === 0, 'the way back opens a step again that the player has decided to leave out since');
  // A step that was left out is tried on the Road and given back. That leaves the place of the skip behind as the chosen
  // step, and the way back still leads to the step of before. A step that is still picked stays picked.
  const tried = picks.pick(guitar, one, steps[7], SPRING + 6);
  const given = picks.unpick(tried, 'guitar');
  need(today(tried) === id(8) && given.chosen === id(11) && sorted({ ...given, chosen: undefined }) === sorted(one), 'a step that was left out can not be tried and given back');
  const afterTry = move.wayBack(guitar, given, SPRING + 7);
  need(afterTry?.step?.id === id(8) && !afterTry.same && sorted(afterTry.progress) === sorted(eight), `after a step was tried and given back the way back leads to ${afterTry?.step?.id}`);
  const stillPicked = picks.pick(guitar, one, steps[12], SPRING + 6);
  const withPick = move.wayBack(guitar, stillPicked, SPRING + 7);
  need(withPick?.progress.chosen === id(13) && withPick.step.id === id(13) && withPick.same && !withPick.progress.done[id(8)], 'the way back takes away a step the player has picked since');
  // What the Road keeps of that pick goes back with the move: "Back to step N" leads to the step of before the skip,
  // not to the place the skip had made, with open steps before it.
  need(picks.pickedStep(stillPicked, 'guitar')?.from === id(11) && withPick.picked?.from === id(8), `after the way back the Road would go back to ${withPick?.picked?.from}`);
  const stillBack = move.takenBack(guitar, stillPicked, move.lastMove(stillPicked, 'guitar'), SPRING + 7);
  need(picks.stepBefore(guitar, stillBack, picks.pickedStep(stillBack, 'guitar'), SPRING + 7)?.number === 8 && sorted(picks.unpick(stillBack, 'guitar')) === sorted({ ...eight, chosen: id(8) }), 'after the way back with a step still picked, "Back to step N" does not lead to the step of before the skip');
  kept.clear();
  // A step the skip left out is taken after all, and then the skip is taken back. The Road must not keep the note that
  // says "left out", or its "Back to step N" would leave the step out again, with the date of a skip that is undone.
  move.keepMove(guitar, eight, one, SPRING);
  const after = picks.pick(guitar, one, steps[7], SPRING + 6);
  need(picks.pickedStep(after, 'guitar')?.done?.how === 'skipped' && today(after) === id(8), 'a step that was left out can not be taken after all');
  const undo = move.wayBack(guitar, after, SPRING + 7);
  need(undo && sorted(undo.progress) === sorted(eight) && undo.picked === null && undo.same, `the way back after "Take this step after all" leaves ${JSON.stringify(undo?.picked)} for the Road`);
  const undone = move.takenBack(guitar, after, move.lastMove(after, 'guitar'), SPRING + 7);
  need(sorted(undone) === sorted(eight) && !kept.get('guitair.picked') && !kept.get('guitair.moved') && !picks.pickedStep(undone, 'guitar') && !picks.stepBefore(guitar, undone, picks.pickedStep(undone, 'guitar'), SPRING + 7), `after that way back the Road still keeps ${kept.get('guitair.picked')}`);
  kept.clear();
  move.keepMove(guitar, eight, one, SPRING);
  // The first session after the move is over: the offer is gone.
  const later = { ...one, sessions: [...one.sessions, { at: SPRING + 100, step: id(11), minutes: 20, long: true }] };
  need(!move.lastMove(later, 'guitar') && !move.wayBack(guitar, later, SPRING + 200) && move.isStaleMove(later, 'guitar') && !move.isStaleMove(one, 'guitar'), 'after a session the way back is still offered');
  // A session that was closed before the move does not end it.
  need(move.wayBack(guitar, { ...one, sessions: [...one.sessions, { at: SPRING - 5, step: id(8), minutes: 9, long: true }] }, SPRING + 5), 'a session from before the move ends the way back');
  move.forgetMove('guitar');
  need(!kept.size && !move.wayBack(guitar, one, SPRING), 'a move that was forgotten is still there');
  // Who had no place before has none after the way back, and the piano keeps its own move.
  const placeless = { ...eight, start: undefined };
  const moved = move.skipsFrom(guitar, placeless, SPRING)[0].after;
  move.keepMove(guitar, placeless, moved, SPRING);
  need(move.wayBack(guitar, moved, SPRING)?.progress.start === undefined, 'the way back leaves a place that the skip has made');
  move.keepMove(guitar, eight, eight, SPRING + 1);
  need(move.lastMove(moved, 'guitar')?.at === SPRING, 'a move that changes nothing overwrites the one before it');
  kept.clear();
  move.keepMove(piano, store.noProgress(), move.placed(piano, store.noProgress(), TILES.piano.map((_, i) => i < 2), SPRING), SPRING);
  need(kept.has('guitair.moved.piano') && kept.size === 1 && !move.lastMove(store.noProgress(), 'guitar'), `the move of the piano is kept as ${[...kept.keys()]}`);
  for (const broken of ['{', 'null', '[]', '{"at":"x","done":{}}', '{"at":5}']) { window.localStorage.setItem('guitair.moved', broken); need(!move.lastMove(one, 'guitar') && !move.wayBack(guitar, one, SPRING), `a damaged move does harm: ${broken}`); }
  kept.clear();

  // --- a move while a step is picked on the Road, and its way back ---
  const ticks = (...on) => TILES.guitar.map((_, i) => on.includes(i + 1));
  /** A move as the app makes it: the note of the Road is kept in step with it. */
  const place = (before, on, now) => { const stand = move.placing(guitar, before, picks.pickedStep(before, 'guitar'), on, now); move.keepMove(guitar, before, stand.progress, now, stand.picked); return stand.progress; };
  const skipTo = (before, n, now) => { const skip = move.skipsFrom(guitar, before, now).find(({ to }) => to.id === id(n)); move.keepMove(guitar, before, skip.after, now); return skip.after; };
  const takeBack = (progress, now) => move.takenBack(guitar, progress, move.lastMove(progress, 'guitar'), now);
  const note = (progress) => picks.pickedStep(progress, 'guitar');
  const backTo = (progress) => picks.stepBefore(guitar, progress, note(progress), SPRING)?.number;
  /** Step 3 has cards and was asked about, so that working on it again changes both. */
  const shown = { ...eight, cards: { ...eight.cards, [id(3)]: 5 }, asked: { [id(3)]: 2 }, sessions: [...[4, 5, 6].map((days) => ({ at: SPRING - days * DAY, step: id(3), minutes: 20, long: true })), ...eight.sessions] };
  {
    // "Try this step" on step 11, then the tiles with no answer changed: the move did not touch the pick, so its way back
    // must not either. It says that the step stays, and the Road still offers "Back to step 8".
    const tried = picks.pick(guitar, eight, steps[10], SPRING);
    const pickNote = sorted(note(tried));
    const same = place(tried, move.ticksOf('guitar', tried), SPRING + 1);
    need(today(same) === id(11) && same.start === 'finding' && sorted(note(same)) === pickNote, 'a placement that changes no answer drops the step that was picked');
    const way = move.wayBack(guitar, same, SPRING + 2);
    need(way?.same && way.step.id === id(11) && sorted(way.progress) === sorted(tried) && sorted(way.picked) === pickNote, `after a placement on a picked step the way back leads to ${way?.step?.id} and leaves ${JSON.stringify(way?.picked)} for the Road`);
    const back = takeBack(same, SPRING + 2);
    need(sorted(back) === sorted(tried) && sorted(note(back)) === pickNote && backTo(back) === 8, 'taking a placement on a picked step back drops the pick');
    kept.clear();
    // The same with a finished step that is worked on again: taken back, it is still worked on again, and the Road can
    // still give it back as finished. It never ends up open without that, or left out.
    const again = picks.pick(guitar, shown, steps[2], SPRING);
    const againNote = sorted(note(again));
    need(!again.done[id(3)] && !again.cards[id(3)] && again.asked[id(3)] === 3 && note(again).done.how === 'lesson' && note(again).cards === 5, 'a finished step that is worked on again does not begin anew');
    const placedAgain = place(again, move.ticksOf('guitar', again), SPRING + 1);
    const backAgain = takeBack(placedAgain, SPRING + 2);
    need(sorted(backAgain) === sorted(again) && sorted(note(backAgain)) === againNote && sorted(picks.unpick(backAgain, 'guitar')) === sorted({ ...shown, chosen: id(8) }), 'after a placement and its way back a step that is worked on again can not be given back as finished');
    kept.clear();

    // A skip from a step that is worked on again gives it back as finished. Its way back puts all of it back: the step is
    // open, its cards and the count of its sessions are as they were while it was worked on, and the Road has its note.
    picks.pick(guitar, shown, steps[2], SPRING);
    const skipped = skipTo(again, 9, SPRING + 1);
    need(sorted(skipped.done[id(3)]) === sorted(shown.done[id(3)]) && skipped.cards[id(3)] === 5 && skipped.asked[id(3)] === 2 && store.isLeftOut(skipped, id(8)) && !skipped.chosen && !note(skipped) && !kept.get('guitair.picked'), 'a skip from a step that is worked on again does not give it back as it was');
    const wayAgain = move.wayBack(guitar, skipped, SPRING + 2);
    need(wayAgain?.step.id === id(3) && wayAgain.number === 3 && !wayAgain.same && sorted(wayAgain.progress) === sorted(again) && sorted(wayAgain.picked) === againNote, `the way back after a skip from a step that is worked on again: cards ${wayAgain?.progress.cards[id(3)]}, asked ${wayAgain?.progress.asked[id(3)]}, note ${JSON.stringify(wayAgain?.picked)}`);
    // Tried on the Road and given back in between, which overwrites and then drops what the Road kept: the way back is the same.
    const between = picks.unpick(picks.pick(guitar, skipped, steps[10], SPRING + 2), 'guitar');
    need(between.chosen === id(9) && !kept.get('guitair.picked'), 'a step that is tried and given back leaves something else behind than the chosen step');
    const backBetween = takeBack(between, SPRING + 3);
    need(sorted(backBetween) === sorted(again) && sorted(note(backBetween)) === againNote, 'after a step was tried and given back, the way back loses the step that was worked on again');
    kept.clear();
    // Another step is still picked when the skip is taken back. It stays picked, and the step that was worked on again
    // is finished, as every pick on the Road leaves it. It is never simply open, where the next skip would leave it out.
    picks.pick(guitar, shown, steps[2], SPRING);
    const skippedAgain = skipTo(again, 9, SPRING + 1);
    const other = picks.pick(guitar, skippedAgain, steps[10], SPRING + 2);
    const wayOther = move.wayBack(guitar, other, SPRING + 3);
    need(wayOther?.same && wayOther.step.id === id(11) && sorted(wayOther.progress.done) === sorted(shown.done) && wayOther.progress.cards[id(3)] === 5 && wayOther.picked?.step === id(11) && wayOther.picked.from === id(8), `the way back with another step picked leaves step 3 as ${JSON.stringify(wayOther?.progress.done[id(3)])}, and the Road would go back to ${wayOther?.picked?.from}`);
    const backOther = takeBack(other, SPRING + 3);
    need(store.isFinished(backOther, id(3)) && today(backOther) === id(11) && backTo(backOther) === 8 && move.skipsFrom(guitar, backOther, SPRING + 4).every((skip) => store.isFinished(skip.after, id(3))) && store.isFinished(move.placed(guitar, backOther, ticks(1, 2, 3, 4, 5, 6, 7, 8, 9, 10), SPRING + 4), id(3)), 'after that way back a later skip or placement leaves out a step that was finished');
    kept.clear();

    // The tiles leave out the step that "Back to step N" on the Road names. The button must lead to a step that is there.
    picks.pick(guitar, eight, steps[10], SPRING);
    const past = place(tried, ticks(1, 2, 3, 4, 5, 6, 7), SPRING + 1);
    need(today(past) === id(11) && store.isLeftOut(past, id(8)) && store.isLeftOut(past, id(9)) && note(past)?.from === id(10) && backTo(past) === 10, `after the tiles left steps 8 and 9 out, the Road would go back to ${note(past)?.from}`);
    const given = picks.unpick(past, 'guitar');
    need(today(given) === id(10) && !given.done[given.chosen], `"Back to step 10" leads to ${today(given)}, with ${given.chosen} as the chosen step`);
    kept.clear();
    // Its way back gives the Road the step of before again.
    picks.pick(guitar, eight, steps[10], SPRING);
    const backPast = takeBack(place(tried, ticks(1, 2, 3, 4, 5, 6, 7), SPRING + 1), SPRING + 2);
    need(sorted(backPast) === sorted(tried) && backTo(backPast) === 8, 'the way back after such a placement does not give the Road its step of before again');
    kept.clear();
    // The tiles leave out every step before the picked one. Then it is the next step of the road anyway, and nothing is picked.
    picks.pick(guitar, eight, steps[10], SPRING);
    const next = place(tried, ticks(1, 2, 3, 4, 5, 6, 7, 8), SPRING + 1);
    need(today(next) === id(11) && !next.chosen && !note(next) && !kept.get('guitair.picked') && backTo(next) === undefined, 'a picked step that has become the next step of the road is still picked');
    need(sorted(takeBack(next, SPRING + 2)) === sorted(tried) && backTo(tried) === 8, 'and its way back does not pick it again');
    kept.clear();
    // The picked step itself stands in a ticked tile: it is left out, and nothing is picked. Taken back, it is picked again.
    picks.pick(guitar, eight, steps[10], SPRING);
    const gone = place(tried, ticks(1, 2, 3, 4, 5, 6, 9), SPRING + 1);
    need(today(gone) === id(8) && store.isLeftOut(gone, id(11)) && !gone.chosen && !note(gone), 'a picked step in a ticked tile is not left out');
    need(sorted(takeBack(gone, SPRING + 2)) === sorted(tried) && backTo(tried) === 8, 'and its way back does not pick it again');
    kept.clear();
    // A note that names a step behind the player, as an older version or a backup may leave it: the button names the step
    // it really leads to.
    const stale = { ...eight, chosen: id(11), done: { ...eight.done, [id(8)]: OUT } };
    const before = picks.stepBefore(guitar, stale, { step: id(11), from: id(8) }, SPRING);
    need(before?.step.id === id(9) && before.number === 9 && today(picks.unpicked(stale, { step: id(11), from: id(8) })) === id(9), `with a note that names a step that is left out, "Back to step N" names step ${before?.number}`);
    need(!picks.stepBefore(guitar, eight, { step: id(11), from: id(8) }, SPRING) && !picks.stepBefore(guitar, stale, null, SPRING), 'a note that does not count gives the Road a way back');

    // What was shown of a step that was left out stays shown when it is taken after all and given back.
    move.keepMove(guitar, eight, one, SPRING);
    const taken = picks.pick(guitar, one, steps[7], SPRING + 6);
    const givenBack = picks.unpick({ ...taken, cards: { ...taken.cards, [id(8)]: 3 } }, 'guitar');
    need(givenBack.cards[id(8)] === 3 && store.isLeftOut(givenBack, id(8)), 'a step that was left out loses the cards that were shown while it was taken after all');
    kept.clear();

    // The way back only puts back what is still as the move left it. A place the checks have found since stays found.
    const placedNew = place(eight, ticks(1, 2, 3, 4, 5, 6, 7), SPRING);
    need(placedNew.start === 'finding' && move.wayBack(guitar, placedNew, SPRING + 1)?.progress.start === 'nothing', 'the way back after a placement does not put the way of beginning back');
    const foundSince = move.wayBack(guitar, { ...placedNew, start: 'found' }, SPRING + 1);
    need(foundSince?.progress.start === 'found' && !foundSince.progress.done[id(8)], `the way back puts "${foundSince?.progress.start}" back although a check has found the place since`);
    kept.clear();
    // Everything the move changed has changed again since: there is nothing to put back, so no way back is offered.
    const short = skipTo(eight, 9, SPRING);
    need(move.wayBack(guitar, short, SPRING + 1)?.number === 8, 'a skip of one step can not be taken back');
    need(move.wayBack(guitar, { ...short, done: { ...short.done, [id(8)]: { at: SPRING + 5, how: 'check' } } }, SPRING + 6) === null, 'a way back is offered that would change nothing');
    kept.clear();
  }

  // --- place me again ---
  // From nothing: "G, C and Am" is known, but no tune from tab was ever read. The place is the tab step, and the road walks past G and C afterwards.
  const placed = move.placed(guitar, store.noProgress(), ticks(1, 2, 3, 4, 7), SPRING);
  need(placed.start === 'finding' && today(placed) === id(6) && ids(steps.filter((s) => placed.done[s.id])) === [1, 2, 3, 4, 5, 8, 9].map(id).join(' ') && Object.values(placed.done).every((entry) => entry.how === 'skipped' && entry.at === SPRING), `the tiles 1, 2, 3, 4 and 7 lead to ${today(placed)}`);
  const walked = { ...placed, done: { ...placed.done, [id(6)]: { at: SPRING, how: 'lesson' }, [id(7)]: { at: SPRING, how: 'lesson' } } };
  need(today(walked) === id(10) && plan.stillFinding(steps[9], walked), 'after the tab step the road does not walk past G and C, or the next step does not begin with its check');
  // In the middle of the road: finished steps are never touched, steps without a tile are never touched, and a tile without a tick opens what was left out.
  const mid = { ...eight, done: { ...Object.fromEntries(steps.slice(0, 5).map((s, i) => [s.id, { at: 10 + i, how: i % 2 ? 'check' : 'lesson' }])), [id(8)]: { at: 50, how: 'skipped' }, [id(9)]: { at: 50, how: 'skipped', seen: 0 }, [id(13)]: { at: 60, how: 'skipped' } }, sessions: [] };
  need(TILES.guitar.map((tile) => move.tileState(tile, mid)).join(' ') === 'done done done done open open ticked open open open' && move.ticksOf('guitar', mid).join(' ') === ticks(1, 2, 3, 4, 7).join(' '), `the tiles stand as ${TILES.guitar.map((tile) => move.tileState(tile, mid)).join(' ')}`);
  const anew = move.placed(guitar, mid, ticks(5), SPRING);
  need(steps.slice(0, 5).every((s) => anew.done[s.id] === mid.done[s.id]) && anew.done[id(6)].how === 'skipped' && anew.done[id(6)].at === SPRING && !anew.done[id(8)] && !anew.done[id(9)] && anew.done[id(13)] === mid.done[id(13)] && Object.keys(anew.done).length === 7 && today(anew) === id(7), `placed again with only the tab tile: ${JSON.stringify(anew.done)}`);
  need(sorted(move.placed(guitar, mid, ticks(1, 2, 3, 4, 7), SPRING)) === sorted({ ...mid, start: 'finding' }), 'the same answers change more than the way the next steps begin');
  need(sorted(move.placed(guitar, mid, ticks(7), SPRING).done) === sorted(mid.done), 'a tile of finished steps without its tick opens them');
  // A skip has left out one of the two steps of a tile. The tile stands without a tick, and when the player leaves it as
  // it stands, the step stays left out: nobody asked to open it. A tick on another tile changes nothing about it either.
  const short = move.skipsFrom(guitar, eight, SPRING)[0].after;
  const stood = move.ticksOf('guitar', short);
  need(move.tileState(TILES.guitar[6], short) === 'open' && stood.join(' ') === ticks(1, 2, 3, 4, 5, 6).join(' '), `after a skip of step 8 the tiles stand as ${stood.map(Number).join('')}`);
  const untouched = move.placed(guitar, short, stood, SPRING + DAY);
  need(sorted(untouched.done) === sorted(short.done) && today(untouched) === id(9), `the tiles as they stood open ${ids(steps.filter((s) => short.done[s.id] && !untouched.done[s.id]))} and lead to ${today(untouched)}`);
  const further = move.placed(guitar, short, ticks(1, 2, 3, 4, 5, 6, 8), SPRING + DAY);
  need(further.done[id(8)]?.at === SPRING && further.done[id(10)]?.at === SPRING + DAY && today(further) === id(9), `a tick on "A whole song" alone leads to ${today(further)}, with step 8 ${further.done[id(8)] ? 'left out' : 'open'}`);
  // The tile ticked leaves the other step out as well, and keeps the day of the first. The tick taken away again opens both.
  const both = move.placed(guitar, short, ticks(1, 2, 3, 4, 5, 6, 7), SPRING + DAY);
  need(both.done[id(8)]?.at === SPRING && both.done[id(9)]?.at === SPRING + DAY && move.tileState(TILES.guitar[6], both) === 'ticked' && today(both) === id(10), 'a tick on a tile of which one step was skipped does not leave the other one out');
  const neither = move.placed(guitar, both, ticks(1, 2, 3, 4, 5, 6), SPRING + 2 * DAY);
  need(!neither.done[id(8)] && !neither.done[id(9)] && today(neither) === id(8), 'a tick that is taken away does not open the steps of its tile');
  // A step that is worked on again and stands in a ticked tile is finished as before.
  const reworked = picks.pick(guitar, { ...mid, sessions: eight.sessions }, steps[2], SPRING);
  const kind = move.placed(guitar, reworked, ticks(2), SPRING);
  need(kind.done[id(3)]?.how === mid.done[id(3)].how && kind.done[id(3)].at === mid.done[id(3)].at, `a step that is worked on again is ${JSON.stringify(kind.done[id(3)])} after its tile was ticked`);
  kept.clear();
  // The way back after a placement: the steps it opened are left out again, and the place is as it was.
  move.keepMove(guitar, mid, anew, SPRING);
  const unplaced = move.wayBack(guitar, anew, SPRING + 1);
  need(sorted(unplaced?.progress ?? {}) === sorted(mid) && unplaced.step.id === today(mid), 'the way back after a placement does not put back what it changed');
  // Only the way the next steps begin has changed: the way back is still there, and it says that the step stays.
  const only = move.placed(guitar, mid, ticks(1, 2, 3, 4, 7), SPRING);
  move.keepMove(guitar, mid, only, SPRING);
  need(move.wayBack(guitar, only, SPRING)?.same === true && move.wayBack(guitar, only, SPRING).progress.start === 'nothing', 'a placement that only brings the quick checks can not be taken back');
  kept.clear();

  // --- a step that was left out comes back once, with its whole check ---
  const cold = (progress, now) => plan.planSession(steps, library.songs, progress, now, 'long', 'guitar').find((b) => b.kind === 'check');
  /** Step 8 was left out, and step 9 has had two sessions since. Nothing else is due. */
  const nine = { ...store.noProgress(), start: 'nothing', done: { ...Object.fromEntries(steps.slice(0, 7).map((s) => [s.id, { at: SPRING + DAY / 2, how: 'lesson' }])), [id(8)]: OUT }, cards: { [id(9)]: 1 }, sessions: [1, 3].map((days) => ({ at: SPRING + days * DAY, step: id(9), minutes: 20, long: true })) };
  const DUE = SPRING + 7 * DAY;
  need(!cold(nine, DUE - 1000), 'a step that was left out comes back before seven days are over');
  const first = cold(nine, DUE);
  need(first?.step === id(8) && first.leftOut && !first.items && !first.review && first.minutes === 2, `seven days after a skip the session begins with ${JSON.stringify(first)}`);
  const session = plan.planSession(steps, library.songs, nine, DUE, 'long', 'guitar');
  session.forEach(checkBlock);
  need(lengthOf(session) === 20 && session.filter((b) => b.kind === 'check' || b.kind === 'cold').length === 1 && session[1].leftOut, `a session with a step that was left out: ${session.map((b) => `${b.kind} ${b.minutes}`).join(', ')}`);
  // Of two steps that were left out, the one that is earlier on the road is looked at first. The page says that it comes after a week, so a finished step has to wait, also when it has waited longer.
  const two = { ...nine, done: { ...nine.done, [id(3)]: { at: SPRING + 3600_000, how: 'skipped' } } };
  need(cold(two, DUE).step === id(8) && cold(two, DUE + DAY).step === id(3) && cold(two, DUE + DAY).leftOut, 'of two steps that were left out, the later one on the road comes back first');
  const older = cold({ ...nine, done: { ...nine.done, [id(5)]: { at: SPRING - 30 * DAY, how: 'lesson' } } }, DUE);
  need(older.step === id(8) && older.leftOut && !older.review, 'a finished step comes before one that was left out and has had its week');
  // A winter step that was left out does not come back in summer, when it is not on the road.
  const carol = { ...leftAt('skipped'), sessions: [1, 3].map((days) => ({ at: YULE + days * DAY, step: id(15), minutes: 20, long: true })), cards: { [id(15)]: 1 }, done: { ...Object.fromEntries(Object.keys(far.done).map((key) => [key, { at: YULE + 200 * DAY, how: 'lesson' }])), [winter.id]: { at: YULE, how: 'skipped' } } };
  need(cold({ ...carol, sessions: [198, 199].map((days) => ({ at: YULE + days * DAY, step: id(15), minutes: 20, long: true })) }, YULE + 201 * DAY) === undefined && cold({ ...carol, done: { ...carol.done, ...Object.fromEntries(Object.keys(far.done).map((key) => [key, { at: YULE + 6 * DAY, how: 'lesson' }])) } }, YULE + 8 * DAY)?.step === winter.id, 'a winter step that was left out comes back in summer, or not in winter');

  const at = (blocks) => blocks.findIndex((b) => b.leftOut);
  const day = { ...days.begin(guitar, nine, DUE, 'long'), index: at(session) };
  const asked = steps[7].check.items.length;
  const answers = (missed) => steps[7].check.items.map((_, q) => q >= missed);
  // All of it works: finished, known from its check. Nothing else of the session changes.
  const known = days.checked(day, guitar, nine, answers(0), DUE);
  need(sorted(known.progress.done[id(8)]) === sorted({ at: DUE, how: 'check' }) && known.progress.back === DUE && known.progress.checks[id(8)].yes.length === asked && !known.progress.gaps[id(8)] && known.day === day, `all yes for a step that was left out: ${JSON.stringify(known.progress.done[id(8)])}`);
  // One thing is missing: finished with a gap, exactly as after a first check, and the rest of this session is about it.
  const nearly = days.checked(day, guitar, nine, answers(1), DUE);
  const rest = nearly.day.blocks.slice(day.index + 1);
  nearly.day.blocks.forEach(checkBlock);
  need(nearly.progress.done[id(8)].how === 'nearly' && sorted(nearly.progress.gaps[id(8)]) === sorted({ items: [0], left: 3 }) && lengthOf(nearly.day.blocks) === 20 && rest.some((b) => ['card', 'watch'].includes(b.kind) && b.step === id(8)) && rest.some((b) => b.kind === 'drill' && b.step === id(8)), `one thing missing in a step that was left out: ${rest.map((b) => `${b.kind} ${b.step ?? ''}`).join(', ')}`);
  need(sorted(nearly.progress.gaps) === sorted(plan.answered({ ...nine, done: eight.done }, steps[7], answers(1), DUE).gaps), 'the gap of a step that was left out is not the gap of a first check');
  // Half or more is missing. Back on the road: open again, and it comes after the step that was begun. Its check is not asked again.
  const missing = answers(Math.ceil(asked / 2));
  const backOn = days.checked(day, guitar, nine, missing, DUE, true);
  backOn.day.blocks.forEach(checkBlock);
  need(!backOn.progress.done[id(8)] && backOn.progress.checks[id(8)] && backOn.progress.back === DUE && today(backOn.progress, DUE) === id(9) && ids(plan.stepsBefore(steps, backOn.progress, steps[7], DUE)) === id(9) && lengthOf(backOn.day.blocks) === 20, `back on the road, step 8 comes after ${ids(plan.stepsBefore(steps, backOn.progress, steps[7], DUE) ?? [])}`);
  need(today({ ...backOn.progress, done: { ...backOn.progress.done, [id(9)]: { at: DUE, how: 'lesson' } } }, DUE) === id(8), 'a step that is back on the road does not come after the one of today');
  // The same when the step itself was begun before it was left out: then it is the step of today at once, and this session goes on with it.
  const begunOut = { ...nine, sessions: [{ at: SPRING - DAY, step: id(8), minutes: 20, long: true }, ...nine.sessions] };
  const atOnce = days.checked({ ...days.begin(guitar, begunOut, DUE, 'long'), index: at(plan.planSession(steps, library.songs, begunOut, DUE, 'long', 'guitar')) }, guitar, begunOut, missing, DUE, true);
  atOnce.day.blocks.forEach(checkBlock);
  need(today(atOnce.progress, DUE) === id(8) && plan.stepsBefore(steps, atOnce.progress, steps[7], DUE).length === 0 && atOnce.day.blocks.slice(day.index + 1).some((b) => b.kind === 'card' && b.step === id(8)) && lengthOf(atOnce.day.blocks) === 20, 'a step that was begun and is back on the road is not the step of today');
  need(plan.stepsBefore(steps, { ...leftAt(''), sessions: [] }, winter, SPRING) === null && plan.stepsBefore(steps, leftAt(''), winter, YULE)?.length === 0, 'when a winter step that is back on the road comes is not known');
  // Left out for good: it stays left out, and from now on it comes back like every finished step, with one question.
  const stays = days.checked(day, guitar, nine, missing, DUE);
  need(sorted(stays.progress.done[id(8)]) === sorted({ at: DUE, how: 'skipped', seen: 0, out: nine.done[id(8)].at }) && stays.progress.back === DUE && stays.day === day && today(stays.progress, DUE) === id(9), `left out for good: ${JSON.stringify(stays.progress.done[id(8)])}`);
  // The day it was left out stays that day: the answers and every later look move `at` on, and the Road must not show that.
  const outDay = nine.done[id(8)].at;
  need(outDay < DUE && store.leftOutAt(nine, id(8)) === outDay && store.leftOutAt(stays.progress, id(8)) === outDay, `after "Leave it out" the step counts as left out on ${new Date(store.leftOutAt(stays.progress, id(8))).toDateString()}`);
  for (const good of [true, false]) {
    const looked = plan.reviewed(plan.reviewed(stays.progress, steps[7], good, DUE + 7 * DAY), steps[7], !good, DUE + 30 * DAY);
    need(store.leftOutAt(looked, id(8)) === outDay && looked.done[id(8)].at === DUE + 30 * DAY && looked.done[id(8)].how === 'skipped', `after two more looks the step counts as left out on ${new Date(store.leftOutAt(looked, id(8))).toDateString()}`);
    need(store.leftOutAt(store.toProgress(JSON.parse(JSON.stringify(looked))), id(8)) === outDay && store.leftOutAt(store.mergeProgress(looked, nine), id(8)) === outDay && store.leftOutAt(store.mergeProgress(nine, looked), id(8)) === outDay, 'the day a step was left out is lost when the progress is stored or joined with a backup');
  }
  need(store.leftOutAt(eight, id(7)) === undefined && store.leftOutAt(eight, id(8)) === undefined && !('out' in plan.reviewed(eight, steps[6], true, DUE).done[id(7)]) && !('out' in store.toProgress({ done: { x: { at: 5, how: 'lesson', out: 3 } } }).done.x), 'a step that was not left out has a day on which it was');
  const weekOn = { ...stays.progress, sessions: [...nine.sessions, ...[7, 9, 12].map((days) => ({ at: SPRING + days * DAY + 1, step: id(9), minutes: 20, long: true }))], done: { ...stays.progress.done, ...Object.fromEntries(steps.slice(0, 7).map((s) => [s.id, { at: DUE + 6 * DAY, how: 'lesson' }])) } };
  const again2 = cold(weekOn, DUE + 7 * DAY);
  need(again2?.step === id(8) && again2.review && !again2.leftOut && again2.items?.join() === '0', `a week after "Leave it out" the step comes back as ${JSON.stringify(again2)}`);
  need(plan.reviewed(weekOn, steps[7], true, DUE + 7 * DAY).done[id(8)].how === 'skipped' && plan.reviewed(weekOn, steps[7], true, DUE + 7 * DAY).done[id(8)].seen === 1, 'a step that was left out is called finished after its question came back');
  // Not today: it is put off to the next time something may come back, which is the session after the next one.
  const off = days.notToday(day, guitar, nine, DUE);
  need(off.progress.back === DUE && sorted({ ...off.progress, back: undefined }) === sorted({ ...nine, back: undefined }) && off.day === day, '"Not today" changes more than the day the step comes back');
  const nextDay = { ...off.progress, sessions: [...nine.sessions, { at: DUE + 1200_000, step: id(9), minutes: 20, long: true }] };
  need(!cold(nextDay, DUE + 2 * DAY), 'after "Not today" the step comes back in the very next session');
  const dayAfter = { ...nextDay, sessions: [...nextDay.sessions, { at: DUE + 2 * DAY, step: id(9), minutes: 20, long: true }] };
  need(cold(dayAfter, DUE + 4 * DAY)?.step === id(8) && cold(dayAfter, DUE + 4 * DAY).leftOut, 'after "Not today" the step does not come back in the session after the next one');
  // One in two sessions: right after the whole check of one step, the next one that was left out has to wait.
  const three = { ...two, done: { ...two.done, [id(8)]: { at: DUE, how: 'check' } }, back: DUE, checks: { [id(8)]: { at: DUE, yes: answers(0) } }, sessions: [...two.sessions, { at: DUE + 1200_000, step: id(9), minutes: 20, long: true }] };
  need(!cold(three, DUE + 2 * DAY) && cold({ ...three, sessions: [...three.sessions, { at: DUE + 2 * DAY, step: id(9), minutes: 20, long: true }] }, DUE + 4 * DAY)?.step === id(3), 'two steps that were left out come back in two sessions in a row');
  // A kept session whose step is no longer left out does no harm.
  need(days.checked(day, guitar, { ...nine, done: { ...nine.done, [id(8)]: { at: DUE - 5, how: 'lesson' } } }, missing, DUE, true).progress.done[id(8)].how === 'lesson', 'the check of a step that is no longer left out takes it away');
}

// ---------- a chord that only the winter step shows ----------

// Who finishes the winter step by its check, or is placed behind it, has seen no card of it. The card of its chord comes
// once, before the first song that needs it, and not again when it was shown.
{
  where = 'the chord of the winter step';
  for (const step of steps.filter((one) => one.winter && one.chords.length)) {
    const card = step.points.findIndex((point) => point.rare && step.chords.includes(point.rare));
    if (!need(card >= 0, `${step.id}: no card is marked as the one of its rare chord`)) continue;
    const chord = step.points[card].rare;
    const before = steps.slice(0, steps.indexOf(step) + 1);
    const skipped = { ...store.noProgress(), start: 'found', done: Object.fromEntries(before.map(({ id }) => [id, { at: YULE - DAY, how: 'check' }])), sessions: [{ at: YULE - DAY, step: '', minutes: 20, long: true }] };
    const needs = (block) => block.kind === 'song' && pieces.chordsNeeded(songs.get(steps.find((s) => s.id === block.step).songs[block.nth].id), steps.find((s) => s.id === block.step).songs[block.nth]).includes(chord);
    const shown = (block) => block.kind === 'card' && block.step === step.id && block.points.includes(card);
    // Five minutes before the next step has begun repeat the songs of the last finished one: the carols with this chord.
    const five = plan.planSession(steps, library.songs, skipped, YULE, 'short', 'guitar');
    const song = five.findIndex(needs);
    need(song >= 0, `${step.id}: five minutes after its check bring no song with ${chord}, so nothing is tested here`);
    need(song < 0 || five.slice(0, song).some(shown), `${step.id}: a song with ${chord} comes after the check, and the card "${step.points[card].title}" was not shown before it`);
    need(five.reduce((sum, block) => sum + block.minutes, 0) === 5, `${step.id}: with the card five minutes last ${five.reduce((sum, block) => sum + block.minutes, 0)}`);
    const seen = plan.planSession(steps, library.songs, { ...skipped, cards: { [step.id]: card + 1 } }, YULE, 'short', 'guitar');
    need(seen.some(needs) && !seen.some(shown), `${step.id}: the card "${step.points[card].title}" comes again after it was shown`);
  }
}

// ---------- old habits ----------

// Every player above has met the pages of the mistakes in their order: see checkPage. Here is somebody who came to step 9 by
// quick checks alone. How long does it take until the mistakes of the body of steps 1 to 8 were all shown?
for (const [course, every] of [[guitar, 2.4], [piano, 1.6]]) {
  const { walk, bodyOf } = walkerOf(course);
  const { seen } = walk({ name: 'placed at step 9 by the checks', start: 'found', behind: 8, knows: 8, pace: 1.6, from: SPRING, every, limit: 300, show });
  where = `${course.instrument}, placed at step 9`;
  const body = course.steps.slice(0, 8).flatMap(bodyOf);
  const first = body.map((key) => seen.pages.find((page) => page.key === key)?.count);
  console.log(`${where}: ${body.length} old mistakes of the body, the first in session ${Math.min(...first) + 1}, all shown after ${Math.max(...first) + 1} sessions (${first.map((n) => n + 1).join(' ')}); ${seen.pages.filter(({ old }) => old).length} of ${seen.pages.length} pages were old habits`);
  // The first ones, how one sits and holds the instrument, come soon. All of them take about three months, because the mistakes of
  // today's step go first. These are days, not sessions: the piano has more mistakes of the body, and more sessions in a week.
  need(Math.min(...first) < 8 && Math.max(...first) * every < 96, 'the old mistakes of the body take too long to come');

  // A step taken up again in the middle of the road: a mistake of a later step, or of one still open, is no old habit.
  const { instrument, steps } = course;
  where = `${instrument}, an old habit`;
  const now = SPRING;
  const step = steps[3];
  const own = Object.fromEntries(step.mistakes.map((_, i) => [plan.mistakeKey(step.id, i), now - DAY - i]));
  const at = { ...store.noProgress(), start: 'found', chosen: step.id, checks: { [step.id]: { at: now - 9 * DAY, yes: [] } }, cards: { [step.id]: step.points.length }, sessions: [{ at: now, step: step.id, minutes: 20, long: true }],
    done: Object.fromEntries([1, 5, 6, 7].map((n, i) => [steps[n].id, { at: now - i, how: i % 2 ? 'skipped' : 'lesson' }])), watched: own };
  const pick = (progress, when = now) => plan.mistakeToWatch(steps, step, progress, when);
  const mine = bodyOf(steps[1]);
  const told = ({ step: id, mistake, old }) => `${id}:${mistake}${old ? ' old' : ''}`;
  const oldest = `${step.id}:${step.mistakes.length - 1}`;
  need(told(pick(at)) === (mine.length ? `${mine[0]} old` : oldest), `step 4 with only step 2 behind it shows ${told(pick(at))}`);
  // Everything behind the player was shown: again after four weeks and not before, the one shown longest ago first.
  const all = { ...at, done: Object.fromEntries(steps.slice(0, 3).map(({ id }) => [id, { at: now, how: 'check' }])) };
  const keys = steps.slice(0, 3).flatMap(bodyOf);
  const since = (days) => ({ ...all, watched: { ...own, ...Object.fromEntries(keys.map((key, i) => [key, now - (days + i) * DAY])) } });
  need(told(pick(since(27 - keys.length))) === oldest, `an old habit comes again within four weeks: ${told(pick(since(27 - keys.length)))}`);
  need(told(pick(since(28))) === `${keys.at(-1)} old`, `after four weeks comes ${told(pick(since(28)))}, not ${keys.at(-1)}`);
  // A no in the check goes before everything, also when its page was shown before the check.
  const item = step.check.items.findIndex(({ fix }) => fix !== undefined);
  if (item >= 0) need(told(pick({ ...all, checks: { [step.id]: { at: now, yes: step.check.items.map((_, i) => i !== item) } } })) === `${step.id}:${step.check.items[item].fix}`, 'a no in the check does not bring its mistake');

  // Today's list, the session and its last page name the same mistake, also after a reload.
  const planned = days.begin(course, all, now, 'long');
  const nth = planned.blocks.findIndex(({ kind }) => kind === 'watch');
  const habit = planned.blocks[nth];
  if (need(habit?.old && `${habit.step}:${habit.mistake}` === keys[0], `the session has ${JSON.stringify(habit)}`)) {
    days.keepDay({ ...planned, index: nth }, instrument);
    need(JSON.stringify(days.blockOf(days.keptDay(course, now) ?? planned)) === JSON.stringify(habit) && days.keptDay(course, now), 'after a reload the old habit is another page');
    const shown = days.onward({ ...planned, index: nth }, course, all, now + 60_000);
    need(shown.progress.watched[keys[0]] === now + 60_000, 'going on from an old habit does not store its day');
    // An old habit is nothing new. Only when a card came in the same part, that part is called new.
    const name = steps.find(({ id }) => id === habit.step).mistakes[habit.mistake].mistake.replace(/[.]$/, '');
    const calls = (blocks) => last.partsToday({ ...shown.day, blocks, went: undefined }, course, 9).filter(({ what }) => ['An old habit', plan.PARTS.new].includes(what)).map(({ what, now: words }) => `${what} | ${words}`.toLowerCase()).join(' + ');
    const alone = planned.blocks.filter(({ kind }) => kind !== 'card');
    const card = { part: 'new', kind: 'card', step: steps[2].id, points: [0], minutes: 1 };
    need(calls(alone) === `an old habit | ${name}`.toLowerCase(), `the last page calls it ${calls(alone)}`);
    need(calls([...alone, card]) === `new today | an old habit: ${name}`.toLowerCase(), `with a card the last page calls it ${calls([...alone, card])}`);
    need(plan.partName('new', alone) === 'An old habit' && plan.partName('new', [...alone, card]) === plan.PARTS.new && plan.partName('song', alone) === plan.PARTS.song, 'Today calls an old habit something else than the last page');
    // Neither is a question about an earlier step, or a first try, when nothing else comes with it.
    const asks = { part: 'new', kind: 'check', step: steps[2].id, items: [0], review: true, minutes: 2 };
    const whole = { part: 'new', kind: 'check', step: steps[2].id, minutes: 2 };
    const tries = { part: 'new', kind: 'cold', step: steps[2].id, form: 0, minutes: 1 };
    const called = (...blocks) => plan.partName('new', blocks);
    need([called(asks), called({ ...whole, leftOut: true }), called(tries), called(whole), called(asks, card), called(tries, card), called(asks, habit)].join() === 'Quick check,Quick check,First try,New today,New today,New today,An old habit', 'a question or a first try alone is called new');
    const line = (block) => last.partsToday({ ...shown.day, blocks: [block], went: undefined }, course, 9).map(({ what, now: words }) => `${what} | ${words}`).join();
    need(line(asks) === 'Quick check | One question' && line({ ...whole, leftOut: true }) === 'Quick check | A step you left out' && line(whole) === 'New today | Quick check', `the last page calls a question ${line(asks)}, ${line({ ...whole, leftOut: true })}`);
    kept.clear();
  }

  // A day that lies ahead comes from a clock that was wrong once. It counts as never, so the turns go on as if it was not there.
  const ahead = (key) => ({ ...all, watched: { ...own, [key]: now + 365 * DAY } });
  need(told(pick(ahead(oldest))) === oldest, `with a day ahead on an own mistake comes ${told(pick(ahead(oldest)))}`);
  need(told(pick(ahead(keys[0]))) === `${keys[0]} old`, `with a day ahead on an old habit comes ${told(pick(ahead(keys[0])))}`);

  // After the last step an old habit takes one of the minutes for fun in every second session, until all were shown within four weeks.
  where = `${instrument}, old habits after the last step`;
  const drawn = steps.flatMap(bodyOf);
  let after = { ...store.noProgress(), start: 'found', done: Object.fromEntries(steps.map(({ id }) => [id, { at: now - 60 * DAY, how: 'check' }])), sessions: [1, 2].map((n) => ({ at: now - n * DAY, step: steps.at(-1).id, minutes: 20, long: true })) };
  const pages = [];
  for (let n = 0; n < drawn.length * 2 + 4; n++) {
    const time = now + n * 2.5 * DAY;
    const blocks = plan.planSession(steps, course.songs, after, time, 'long', instrument);
    blocks.forEach(walkerOf(course).checkBlock);
    need(blocks.reduce((sum, { minutes }) => sum + minutes, 0) === plan.MINUTES[instrument], `session ${n + 1} has another length`);
    const page = blocks.find(({ kind }) => kind === 'watch');
    if (page) {
      need(page.old && page.minutes === 1 && drawn.includes(`${page.step}:${page.mistake}`), `session ${n + 1} shows ${JSON.stringify(page)}`);
      after = { ...after, watched: { ...after.watched, [plan.mistakeKey(page.step, page.mistake)]: time + 60_000 } };
    }
    pages.push(page ? `${page.step}:${page.mistake}` : '');
    after = { ...after, sessions: [...after.sessions, { at: time + 20 * 60_000, step: steps.at(-1).id, minutes: 20, long: true }] };
  }
  need(drawn.every((key) => pages.includes(key)), `never shown after the last step: ${drawn.filter((key) => !pages.includes(key))}`);
  need(!pages.some((page, i) => page && pages[i + 1]), 'after the last step an old habit comes in two sessions in a row');
  need(pages.every((page, i) => !page || !pages.slice(0, i).some((other, k) => other === page && (i - k) * 2.5 < 28)), 'after the last step an old habit comes again within four weeks');
  need(plan.planSession(steps, course.songs, after, now + 999 * DAY, 'short', instrument).every(({ kind }) => kind !== 'watch'), 'five minutes have an old habit');
}
where = 'the pages that were shown';
{
  // Nothing stored reads as never shown, what is damaged goes, and a backup takes the later day.
  need(JSON.stringify(store.toProgress({ done: {} }).watched) === '{}' && JSON.stringify(store.toProgress({ watched: [1] }).watched) === '{}', 'an old state without the pages');
  need(JSON.stringify(store.toProgress({ watched: { 'a:0': 5, 'a:1': 'x', 'a:2': null } }).watched) === '{"a:0":5}', 'a damaged day stays');
  const [a, b] = [{ 'a:0': 5, 'a:1': 9 }, { 'a:0': 7, 'b:0': 1 }].map((watched) => ({ ...store.noProgress(), watched }));
  for (const both of [store.mergeProgress(a, b), store.mergeProgress(b, a)]) need(both.watched['a:0'] === 7 && both.watched['a:1'] === 9 && both.watched['b:0'] === 1, `a backup gives ${JSON.stringify(both.watched)}`);
}

// ---------- what an older version has stored ----------

for (const course of [guitar, piano].filter((one) => one.steps.length)) {
  where = `an older version, ${course.instrument}`;
  const { instrument, steps, songs: list } = course;
  const { checkBlock } = walkerOf(course);
  const key = instrument === 'piano' ? 'guitair.session.piano' : 'guitair.session';
  const now = SPRING;
  const old = { ...store.noProgress(), start: 'found', chosen: 'gone', done: { gone: { at: now - DAY, how: 'lesson' }, [steps[0].id]: { at: now - 9 * DAY, how: 'nearly' }, [steps[1].id]: { at: now - 9 * DAY, how: 'nearly' } },
    gaps: { gone: { items: [0], left: 0 }, [steps[0].id]: { items: [9], left: 0 }, [steps[1].id]: { items: [1], left: 2 } }, cards: { [steps[2].id]: 99, gone: 2 }, ready: { gone: now }, asked: { [steps[2].id]: 40 }, turns: { 'hn chords': 7, 'jb tune': 3 },
    tempos: { 'song gone chords': [{ at: 1, n: 60 }], 'drill gone 9': [{ at: 1, n: 60 }], 'song hn chords D-------': [{ at: 1, n: 82 }] }, songs: { gone: { at: 1, times: 4 } }, sessions: [{ at: now - 3 * DAY, step: 'gone', minutes: 20, long: true }] };
  const clean = days.cleaned(steps, store.toProgress(JSON.parse(JSON.stringify(old))));
  need(!clean.gaps.gone && !clean.gaps[steps[0].id] && clean.gaps[steps[1].id], 'a gap without its question stays');
  for (const length of ['long', 'short']) { const blocks = plan.planSession(steps, list, clean, now, length, instrument); blocks.forEach(checkBlock); need(blocks.reduce((sum, b) => sum + b.minutes, 0) === (length === 'long' ? plan.MINUTES[instrument] : 5), `a ${length} session has a strange length`); }
  const day = { ...days.begin(course, clean, now, 'long'), index: 2, seconds: 600 };
  days.keepDay(day, instrument);
  need(kept.has(key) && kept.size === 1, `the session is kept as ${[...kept.keys()]}`);
  need(days.keptDay(course, now)?.index === 2, 'a session of a moment ago is not picked up');
  need(!days.keptDay(course, now + DAY), 'a session of yesterday is picked up');
  need(days.isStale(course, now + DAY) && !days.isStale(course, now), 'a session of yesterday stays on the screen, or one of a moment ago does not');
  const id = steps[2].id;
  for (const lost of [{ kind: 'card', step: id, points: [9] }, { kind: 'watch', step: id, mistake: 9 }, { kind: 'song', step: id, nth: 9 }, { kind: 'drill', step: id, form: 9 }, { kind: 'check', step: id, items: [9] }, { kind: 'check', step: 'gone' }, { kind: 'line', step: id, nth: 9 }, { kind: 'duet' }, { kind: 'duet', step: id }]) {
    days.keepDay({ ...day, blocks: day.blocks.map((block, i) => (i === 3 ? { part: 'new', minutes: 2, ...lost } : block)) }, instrument);
    need(!days.keptDay(course, now), `a kept session with ${JSON.stringify(lost)} goes on`);
    days.settle(course, clean, now + DAY);
  }
  // Another version of the app can have the songs of a step in another order, and one of them can be gone. A session that was left in
  // the middle goes on with the song it had, and no other song gets a turn for it, also when the session is only closed.
  {
    const upTo = (step) => ({ ...store.noProgress(), start: 'nothing', done: Object.fromEntries(steps.slice(0, steps.indexOf(step)).map(({ id }) => [id, { at: now - 2 * DAY, how: 'lesson' }])), cards: { [step.id]: step.points.length }, sessions: [2, 1].map((days) => ({ at: now - days * DAY, step: step.id, minutes: 15, long: true })) });
    const songsOf = ({ blocks }) => blocks.filter(({ kind }) => ['spot', 'song', 'other'].includes(kind));
    const step = steps.find((one) => one.songs.length > 3 && songsOf(days.begin(course, upTo(one), now, 'long')).length === (instrument === 'piano' ? 1 : 3));
    where = `an older version, ${instrument}, the songs of ${step.id}`;
    const progress = upTo(step);
    const planned = days.begin(course, progress, now, 'long');
    const nth = planned.blocks.findIndex(({ kind }) => kind === 'song');
    const { minutes } = planned.blocks[nth];
    const [song, played] = [pieces.songKey, ({ id }) => id].map((of) => of(step.songs[planned.blocks[nth].nth]));
    /** The road of the other version: this step has these songs. */
    const having = (own) => ({ ...course, steps: steps.map((one) => (one === step ? { ...step, songs: own } : one)) });
    const names = (version, { blocks }) => blocks.map((block) => (['spot', 'song', 'other'].includes(block.kind) ? pieces.songKey(version.steps.find(({ id }) => id === block.step).songs[block.nth]) : block.kind)).join(' | ');
    /** The session was left at this part, and the app opens again in the other version. */
    const opened = (day, version) => { kept.clear(); days.keepDay(day, instrument); return days.keptDay(version, now); };
    const closedLater = (day, version) => { kept.clear(); days.keepDay(day, instrument); return days.settle(version, progress, now + DAY); };
    const atSong = { ...planned, index: nth, seconds: 600, went: { [nth]: { done: true, songs: [played] } } };
    const turn = JSON.stringify({ [`${step.id} ${song}`]: 1 });
    for (const [how, own] of [['turned round', [...step.songs].reverse()], ['with another song in front', [{ ...step.songs[0], bars: [1, 2] }, ...step.songs]]]) {
      const version = having(own);
      const day = opened(atSong, version);
      need(day && names(version, day) === names(course, planned), `with the list ${how} the session goes on with ${day && names(version, day)}, not with ${names(course, planned)}`);
      for (const [end, after] of [['goes on', day && days.onward(day, version, progress, now).progress], ['is closed', closedLater(atSong, version)]]) need(after && JSON.stringify(after.turns) === turn, `with the list ${how} the session ${end}, and the turns are ${JSON.stringify(after?.turns)}, not ${turn}`);
      // A session of an older version has no names. There the place counts as before, while no song was begun.
      const older = { ...atSong, went: {}, blocks: atSong.blocks.map(({ song: _, ...block }) => block) };
      const nameless = opened(older, version);
      need(nameless?.blocks[nth].nth === planned.blocks[nth].nth, `without a name the session goes on with song ${nameless?.blocks[nth].nth}, not with the one in place ${planned.blocks[nth].nth}`);
      // Which song was begun is stored. When another one has its place now, the player chooses a song, and none gets a turn for it.
      const [there, begun] = [own[planned.blocks[nth].nth], { ...older, went: atSong.went }];
      const [kind, turns] = there.id === played ? ['song', { [`${step.id} ${pieces.songKey(there)}`]: 1 }] : ['old', {}];
      const on = opened(begun, version);
      const left = closedLater(begun, version).turns;
      need(on && days.blockOf(on).kind === kind && JSON.stringify(left) === JSON.stringify(turns), `without a name ${played} was begun and ${there.id} has its place now, and the part is "${on && days.blockOf(on).kind}" and leaves the turns ${JSON.stringify(left)}`);
    }
    // The song is not in the step any more. Its part is there, the player chooses a song, and the session counts without a turn.
    const without = having(step.songs.filter((entry) => pieces.songKey(entry) !== song));
    const gone = opened(atSong, without);
    need(gone && JSON.stringify(days.blockOf(gone)) === JSON.stringify({ part: 'song', kind: 'old', minutes }), `without the song its part is ${JSON.stringify(gone && days.blockOf(gone))}`);
    if (gone) {
      let next = days.onward({ ...gone, seconds: 900 }, without, progress, now);
      need(next.progress === progress && next.day.index === nth + 1, `the part of a song that is gone leaves ${JSON.stringify(next.progress.turns)} behind`);
      while (!days.isOver(next.day)) next = days.onward(next.day, without, next.progress, now);
      need(!Object.keys(next.progress.turns).includes(`${step.id} ${song}`) && next.progress.sessions.length === progress.sessions.length + 1, `at its end the session has the turns ${JSON.stringify(next.progress.turns)} and ${next.progress.sessions.length - progress.sessions.length} sessions more`);
      // What was played before the update is on the last page.
      need(last.partsToday(next.day, without).some(({ now: what }) => what === course.songs.find(({ id }) => id === played).title), `the last page does not know that ${played} was played: ${JSON.stringify(last.partsToday(next.day, without))}`);
    }
    const shut = closedLater(atSong, without);
    need(JSON.stringify(shut.turns) === '{}' && shut.sessions.length === progress.sessions.length + 1, `a session with a song that is gone is closed with the turns ${JSON.stringify(shut.turns)} and ${shut.sessions.length - progress.sessions.length} sessions more`);
    // Its hard bars go with it when they lie ahead. Behind the player nothing moves, or the parts would get wrong ticks.
    const early = opened({ ...planned, index: 1 }, without);
    need(early && !early.blocks.some(({ part }) => part === 'hard') && early.blocks.some(({ part, kind }) => part === 'song' && kind === 'old'), `before the song that is gone the parts are ${early?.blocks.map(({ part, kind }) => `${part} (${kind})`)}`);
    // Whoever is at the hard bars themselves stays at this part, and what comes after it keeps its place.
    const hard = planned.blocks.findIndex(({ kind }) => kind === 'spot');
    if (hard > 0) { const at = opened({ ...planned, index: hard }, without); need(at?.blocks.length === planned.blocks.length && days.blockOf(at).kind === 'old', `at the hard bars of the song that is gone the part is ${JSON.stringify(at && days.blockOf(at))}`); }
    const late = opened({ ...planned, index: planned.blocks.length - 2 }, without);
    need(late?.blocks.length === planned.blocks.length, `behind the player ${planned.blocks.length - (late?.blocks.length ?? 0)} parts are gone`);
  }
  for (const broken of ['{', 'null', '{"blocks":[]}', '{"at":1,"index":3,"seconds":null,"blocks":[{"kind":"end"}]}']) { window.localStorage.setItem(key, broken); need(!days.keptDay(course, now) && days.settle(course, clean, now) === clean, `a damaged session does harm: ${broken}`); }
  kept.clear();
}
// On the guitar the songs of a step change with the season, at midnight. A session that was begun before goes on with its own songs.
for (const [before, after, what] of [[stepsInWinter, steps, 'the end of winter'], [steps, stepsInWinter, 'the beginning of winter']]) {
  where = `a session over ${what}`;
  const [was, is] = [before, after].map((road) => ({ ...guitar, steps: road }));
  for (const [i, step] of before.entries()) for (const [nth, entry] of step.songs.entries()) {
    if (after[i].songs.some((one) => pieces.songKey(one) === pieces.songKey(entry))) continue;
    const [song, name] = [pieces.songKey(entry), library.songs.find(({ id }) => id === entry.id).title];
    const part = (kind, minutes) => ({ part: kind === 'spot' ? 'hard' : 'song', kind, step: step.id, nth, minutes, song });
    const day = { ...days.begin(was, store.noProgress(), SPRING, 'long'), blocks: [{ part: 'ready', kind: 'ready', minutes: 2 }, part('spot', 2), part('song', 4), { part: 'song', kind: 'end', minutes: 0 }], index: 1, seconds: 300, at: SPRING };
    const open = () => { kept.clear(); days.keepDay(day, 'guitar'); };
    open();
    const on = days.keptDay(is, SPRING);
    if (!need(on?.blocks.map(({ kind }) => kind).join() === 'ready,spot,song,end', `${song} in ${step.id}: the parts are ${on?.blocks.map(({ kind }) => kind)}`)) continue;
    const next = days.onward(on, is, store.noProgress(), SPRING);
    const end = days.onward(days.sounded(next.day, entry.id), is, next.progress, SPRING);
    need(end.progress.turns[`${step.id} ${song}`] === 1, `${song} in ${step.id} was played and got no turn: ${JSON.stringify(end.progress.turns)}`);
    need(last.partsToday(end.day, is).some(({ now: said }) => said === name), `${song} in ${step.id} was played and is not on the last page`);
    kept.clear(); days.keepDay({ ...day, index: 2, went: { 2: { done: true, songs: [entry.id] } } }, 'guitar');
    need(days.settle(is, store.noProgress(), SPRING + 5 * DAY).turns[`${step.id} ${song}`] === 1, `${song} in ${step.id} was played in a session that was closed later, and got no turn`);
  }
  kept.clear();
}
where = 'a backup';
{
  // A backup: a gap that was closed since stays closed, and no song loses its rounds.
  const step = steps[4].id;
  const now2 = { ...store.noProgress(), done: { [step]: { at: 200, how: 'check' } }, songs: { hn: { at: 200, times: 1 } } };
  const before = { ...store.noProgress(), done: { [step]: { at: 100, how: 'nearly' } }, gaps: { [step]: { items: [0], left: 2 } }, songs: { hn: { at: 100, times: 9 } } };
  for (const both of [store.mergeProgress(now2, before), store.mergeProgress(before, now2)]) need(!both.gaps[step] && both.songs.hn.times === 9 && both.songs.hn.at === 200, 'a backup brings back a closed gap, or a song loses its rounds');
  // The turns of the songs stand in the order in which these were played. The side that was used later knows it.
  const [old, late] = [[100, { 'a x': 3, 'a z': 1, 'a y': 1 }], [200, { 'a y': 2, 'a x': 1 }]].map(([at, turns]) => ({ ...store.noProgress(), sessions: [{ at, step: 'a', minutes: 15, long: true }], turns }));
  for (const both of [store.mergeProgress(old, late), store.mergeProgress(late, old)]) need(JSON.stringify(both.turns) === '{"a z":1,"a y":2,"a x":3}', `a backup changes which song was played last: ${JSON.stringify(both.turns)}`);
  // The song that was passed over last time goes with them. In the middle of a session the side with more turns is the later one.
  const [begun, on] = [{ turns: { 'a x': 1 }, passed: 'a x' }, { turns: { 'a x': 1, 'a y': 1 } }].map((more) => ({ ...store.noProgress(), sessions: [{ at: 100, step: 'a', minutes: 15, long: true }], ...more }));
  for (const both of [store.mergeProgress(begun, on), store.mergeProgress(on, begun)]) need(!('passed' in both) && Object.keys(both.turns).join() === 'a x,a y', `a backup from the middle of a session: ${JSON.stringify([both.turns, both.passed])}`);
  const skips = { ...on, turns: { 'a y': 1, 'a x': 1 }, passed: 'a y' };
  for (const both of [store.mergeProgress(begun, skips), store.mergeProgress(skips, begun)]) need(both.passed === 'a y' && Object.keys(both.turns).join() === 'a y,a x', `a backup forgets the song that was passed over: ${JSON.stringify([both.turns, both.passed])}`);
  need(store.toProgress(JSON.parse(JSON.stringify(skips))).passed === 'a y' && !('passed' in store.toProgress({ ...on, passed: 7 })), 'the song that was passed over is read wrong');
  // Two pairs in one question: both count. In a review the lower number is enough.
  const { items: [{ ask }], tools } = steps[4].check;
  const counted = (ad, de, review) => plan.counted(ask, tools, { changes: { [store.pairName('A', 'D')]: [{ n: ad, at: 5 }], ...(de ? { [store.pairName('D', 'E')]: [{ n: de, at: 5 }] } : {}) } }, 1, review);
  need(counted(40, 31) === true && counted(40, 9) === false && counted(40) === null && counted(24, 21) === false && counted(24, 21, true) === true && counted(24, 19, true) === false, 'the count of two pairs answers the question wrongly');
}

// ---------- the page "So far" ----------

/** The player's own numbers over the weeks. The clocks of this part are those of Stockholm, which change in March and October. */
{
  const zone = process.env.TZ;
  process.env.TZ = 'Europe/Stockholm';
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const no = store.noProgress();
  const on = (year, month, day, hour = 18) => +new Date(year, month - 1, day, hour);
  const evening = (at) => ({ at, step: 'x', minutes: 20, long: true });
  const player = (more, sessions = []) => store.withFirsts({ ...no, sessions: sessions.map(evening), ...more });
  const plain = (text) => text?.replaceAll('\u00a0', ' ');
  const top = (progress, now, course = guitar) => { const { large, small } = sofar.headline(course, progress, now); return [plain(large), small]; };
  const NOW = on(2027, 11, 17); // a Wednesday
  const many = (n, now = NOW) => Array.from({ length: n }, (_, i) => now - (n - 1 - i) * 2 * DAY);
  const list = (...pairs) => pairs.map(([at, n]) => ({ at, n }));

  where = 'So far, the weeks';
  const weeks = (sessions, goal, now) => sofar.weeksOf(player({}, sessions), goal, now);
  need(same(weeks([], 3, NOW), { columns: [{ at: on(2027, 11, 15, 0), sessions: 0 }], full: 0, any: 0 }), `without a session: ${JSON.stringify(weeks([], 3, NOW))}`);
  need(same(weeks([NOW], 3, NOW).columns.map(({ sessions }) => sessions), [1]), 'one session is not one dot in one week');
  need(same(weeks([NOW - DAY, NOW - DAY + 3_600_000, NOW], 3, NOW), { columns: [{ at: on(2027, 11, 15, 0), sessions: 3 }], full: 1, any: 1 }), 'two sessions on one day are not two');
  const yearlong = Array.from({ length: 53 }, (_, w) => [0, 2, 4].map((d) => +new Date(2026, 10, 16 + 7 * w + d, 18))).flat().filter((at) => at <= NOW);
  const long = weeks(yearlong, 3, NOW);
  need(long.columns.length === 12 && long.columns.slice(0, -1).every(({ sessions }) => sessions === 3) && long.columns.at(-1).sessions === 2 && long.full === 52, `a year with three sessions a week: ${JSON.stringify(long)}`);
  need(long.columns.every(({ at }) => new Date(at).getDay() === 1 && new Date(at).getHours() === 0), 'a week does not begin on Monday at midnight, also when the clocks change');
  need(weeks(yearlong, 2, NOW).full === 53 && weeks(yearlong, 4, NOW).full === 0, 'with another number the full weeks are not counted anew');
  need(same(long.columns.flatMap(({ month }, i) => (month ? [[i, month]] : [])), [[1, 'September'], [5, 'October']]), `the names of the months: ${JSON.stringify(long.columns.map(({ month }) => month))}`);
  // New Year lies within a week, and the clocks change on the night to a Sunday.
  need(same(weeks([on(2026, 12, 28), on(2027, 1, 2), on(2027, 1, 3, 23), on(2027, 1, 4, 0)], 3, on(2027, 1, 5)).columns.map(({ sessions }) => sessions), [3, 1]), 'a week with New Year in it falls apart');
  for (const [sunday, now] of [[on(2027, 3, 28, 23), on(2027, 3, 31)], [on(2027, 10, 31, 23), on(2027, 11, 3)]]) need(same(weeks([sunday, sunday + 3_600_000], 1, now).columns.map(({ sessions }) => sessions), [1, 1]), `the end of a week in which the clocks change: ${new Date(sunday)}`);
  need(same(weeks([on(2027, 9, 6), NOW + 40 * DAY], 1, NOW).columns.map(({ sessions }) => sessions), [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1]), 'a session from a clock that ran ahead is lost or makes a week of its own');
  need(week.fullWords(9, 3) === '9 weeks with three sessions or more' && week.fullWords(1, 4) === '1 week with four sessions or more' && !/0|no /i.test(week.fullWords(0, 3)), 'the words under the weeks');
  need(week.awayWords(9, 20, 3) === '9 weeks with three sessions or more' && week.awayWords(0, 20, 4) === '20 weeks with a session' && week.awayWords(0, 1, 4) === '1 week with a session' && long.any === 53, 'the words after a long break');

  where = 'So far, the sentence on top';
  need(same(top(no, NOW), ['Your numbers appear here after a few sessions.', undefined]), 'without a session');
  need(same(top(player({ changes: { 'A–D': list([NOW - 20 * DAY, 10], [NOW, 14]) } }, [NOW]), NOW), ['1 session since 17 November.', undefined]), 'with one session, whose numbers stand on the page already');
  need(same(top(player({}, many(31)), NOW), ['31 sessions since 18 September.', undefined]), 'without a gain the sessions are the sentence, and stand there once');
  const gains = { 'A–D': list([on(2027, 9, 20), 14], [on(2027, 10, 2), 31], [on(2027, 11, 15), 27]), 'D–E': list([on(2027, 11, 5), 10], [on(2027, 11, 15), 40]), 'A–E': list([on(2027, 9, 20), 10], [on(2027, 11, 15), 21]) };
  need(same(top(player({ changes: gains }, many(31)), NOW), ['A and D: 14 changes in a minute in September, 27 now.', '31 sessions since 18 September.']), `the pair with the largest gain from the first to the newest number, two weeks apart: ${top(player({ changes: gains }, many(31)), NOW)}`);
  need(top(player({ changes: { 'A–D': list([on(2026, 9, 20), 14], [on(2027, 3, 2), 27]) } }, many(3)), NOW)[0] === 'A and D: 14 changes in a minute in September 2026, 27 in March.', 'the year when it is another one, and no "now" for an old number');
  need(top(player({ changes: { 'C–G7 l3': list([on(2027, 9, 20), 1], [on(2027, 11, 15), 27]) } }, many(3)), NOW, piano)[0] === 'C and G7, three notes, left hand: 1 change in a minute in September, 27 now.', 'a pair of the piano');
  const fast = { songs: { hn: { at: NOW, times: 2 } }, tempos: { 'song hn chords D-------': list([on(2027, 9, 20), 40], [on(2027, 11, 15), 72]), 'song hn chords D-D-D---': list([on(2027, 9, 2), 200]) } };
  need(top(player({ ...fast, changes: { 'A–D': list([on(2027, 9, 20), 27], [NOW, 14]) } }, many(3)), NOW)[0] === `${songs.get('hn').title}: 40 beats a minute in September, 72 now.`, `a song that got faster, when no pair has grown: ${top(player(fast, many(3)), NOW)}`);

  need(same(top(player({ songs: fast.songs, tempos: { ...fast.tempos, 'song hn chords D-D-D---': list([NOW, 44]) } }, many(3)), NOW), ['3 sessions since 13 November.', undefined]), 'the speed of a strum that is not the last one is called the one of now');
  // The piece was faster on another level, and later slower on this one: the sentence says what the list of the songs says.
  const levels = { songs: { oj: { at: NOW, times: 4 } }, tempos: { 'song oj tune 1': list([on(2027, 9, 1), 60], [on(2027, 10, 1), 72]), 'song oj tune 2': list([on(2027, 10, 20), 48], [on(2027, 11, 15), 56]) } };
  need(top(player(levels, many(3)), NOW, piano)[0] === `${piano.songs.find(({ id }) => id === 'oj').title}: 48 beats a minute in October, 56 now.`, `the sentence and the list have two newest numbers: ${top(player(levels, many(3)), NOW, piano)}`);

  where = 'So far, then and now';
  const span = (a, b, now = NOW) => sofar.thenAndNow({ at: a, n: 1 }, { at: b, n: 2 }, now).join(' | ');
  need(span(on(2027, 9, 3), NOW) === 'in September | now' && span(on(2027, 11, 3), NOW) === 'on 3 November | now' && span(NOW - 7_200_000, NOW) === 'at first | now', 'the words of a newest number');
  need(span(on(2027, 5, 3), on(2027, 5, 20)) === 'on 3 May | on 20 May' && span(on(2026, 9, 3), on(2026, 12, 3)) === 'in September | in December 2026' && span(on(2026, 9, 3), on(2027, 5, 3)) === 'in September 2026 | in May', 'the words of an old number');
  need(sofar.dayWords(on(2026, 12, 10), NOW, true) === '10 Dec 2026' && sofar.dayWords(on(2027, 9, 10), NOW, true) === '10 September' && sofar.thenAndNow({ at: on(2026, 12, 1) }, { at: on(2026, 12, 20) }, NOW, true).join(' | ') === 'on 1 December | on 20 Dec 2026' && sofar.thenAndNow({ at: on(2026, 10, 1) }, { at: NOW }, NOW, true)[0] === 'in Oct 2026', 'a day of last year is too long for a list');

  where = 'So far, what was counted';
  const counted = (changes, course = guitar, tempos = {}) => sofar.countsOf(course, player({ changes, tempos }));
  need(same(counted(gains).map(({ name, first, last, line }) => [name, first.n, last.n, line.length]), [['A and D', 14, 27, 3], ['D and E', 10, 40, 2], ['A and E', 10, 21, 2]]) && counted(gains).every(({ from, to }) => from === 10 && to === 40), `the pairs, on one scale: ${JSON.stringify(counted(gains))}`);
  need(same(counted({ 'A–D': list([5, 14]), 'D–E': list([9, 11]) }).map(({ name, line }) => [name, line]), [['D and E', []], ['A and D', []]]), 'the newest does not come first, or one count has a line');
  let drilled = no;
  for (let i = 0; i < 90; i += 1) drilled = store.withFirsts(store.addCount(drilled, 'A–D', 10 + i, on(2027, 1, 1) + i * DAY));
  const [row] = sofar.countsOf(guitar, drilled);
  need(row.first.n === 10 && row.last.n === 99 && row.line.length === 61, 'after more than 60 counts the first one is gone');
  need(counted({ 'Em7–G 1-2-3-4': list([5, 14]) })[0].name === 'Em7 and G 1-2-3-4' && counted({ 'Em7–G 1-2-3-4': list([5, 14]) })[0].how === undefined, 'a chord of two words is taken for a hand');
  const [loop, find] = ['loop', 'find'].map((kind) => piano.steps.flatMap((step) => step.drills.flatMap((drill, form) => (drill.kind === kind ? [[plan.drillKey(step, form), drill.name]] : [])))[0]);
  const tries = piano.steps.flatMap((step) => step.drills.flatMap((drill, form) => (drill.kind === 'tries' ? [plan.drillKey(step, form)] : [])))[0];
  const exercises = { [loop[0]]: list([1, 52], [8, 60]), [find[0]]: list([2, 6], [7, 9]), [tries]: list([1, 5]), [`${loop[0]} bars`]: list([1, 4]) };
  need(same(counted({ 'C–G7 l3': list([3, 10], [9, 12]) }, piano, exercises).map(({ name, how, of, from, to }) => [name, how, of, from, to]), [['C and G7', 'changes, three notes, left hand', undefined, 10, 12], [loop[1], 'beats a minute', undefined, 52, 60], [find[1], 'keys found', 10, 0, 10]]), `the piano: ${JSON.stringify(counted({ 'C–G7 l3': list([3, 10], [9, 12]) }, piano, exercises))}`);
  need(counted({}, guitar, exercises).length === 0, 'the guitar shows exercises');

  where = 'So far, songs to the end';
  const ended = (more, course = guitar) => sofar.songsOf(course, player(more)).map(({ id, title, first, last }) => [id, title, first?.n, last?.n]);
  need(same(ended({ songs: { hn: { at: 9, times: 2 }, gone: { at: 5, times: 1 } }, tempos: { 'song hn chords D-------': list([1, 40], [5, 60]), 'song hn chords D-D-D---': list([7, 44], [9, 48]) } }), [['hn', songs.get('hn').title, 44, 48], ['gone', undefined, undefined, undefined]]), 'the speeds are not those of the last way it was played, or a deleted song is not counted');
  const parts = { songs: { jb: { at: 9, times: 2 }, oj: { at: 8, times: 2 } }, tempos: { 'song jb tune 1 bars 1-4': list([1, 60]), 'song jb tune 1 hand l': list([9, 60]), 'song oj tune 1': list([8, 60]), 'song oj tune 1 bars 1-4': list([9, 90]) } };
  need(same(ended(parts, piano).map(([id, , a, b]) => [id, a, b]), [['oj', 60, 60]]) && same(ended(parts).map(([id]) => id), ['oj']), 'some bars, or one hand, count as the song');
  // Every way a song is asked for on the two roads, in a session, an exercise or a check.
  let asked = 0;
  const entriesIn = (value) => (!value || typeof value !== 'object' ? [] : typeof value.id === 'string' && value.view ? [value] : Object.values(value).flatMap(entriesIn));
  // "First try today" and "Once more" take the pair of one exercise with the goal of another, so a step has one goal for its changes.
  for (const course of [guitar, piano]) for (const step of course.steps) {
    const goals = [...new Set(step.drills.flatMap((drill) => (drill.kind === 'changes' ? [drill.target] : [])))];
    need(goals.length < 2, `${step.id}: its chord changes have the goals ${goals.join(' and ')}`);
  }
  for (const course of [guitar, piano]) for (const step of course.steps) for (const entry of entriesIn([step.songs, step.drills, step.check])) {
    const key = pieces.songKey(entry, entry.view === 'tune' || entry.level ? undefined : strum.rungsTo((course.songs.find(({ id }) => id === entry.id)).beats, entry.strum).at(-1));
    need(store.isWhole(key) === !(entry.part || entry.bars || entry.hand === 'l'), `${step.id}: "${key}" is ${store.isWhole(key) ? '' : 'not '}taken for the whole song`);
    need(store.partOf(key) === entry.part, `${step.id}: the part of "${key}" is ${store.partOf(key)}`);
    asked += 1;
  }
  need(asked > 150, `only ${asked} songs were looked at`);
  const verse = { songs: { ru: { at: 9 * DAY, times: 2 }, cr: { at: 8 * DAY, times: 2 } }, tempos: { 'song ru chords D-DU-UDU Verse': list([2 * DAY, 60], [9 * DAY, 80]), 'song cr chords DUDUDUDU Chorus': list([DAY, 60]), 'song cr chords DUDUDUDU': list([8 * DAY, 60]) } };
  need(same(ended(verse).map(([id]) => id), ['cr']) && same(player(verse).firsts.songs, { cr: 8 * DAY }), `a verse counts as the song: ${JSON.stringify([ended(verse), player(verse).firsts.songs])}`);
  const news = (id, key) => last.grown(no, { ...no, songs: { [id]: { at: 9, times: 1 } }, tempos: { [key]: list([9, 74]) } }, { ...guitar, stage: undefined }, 9)[0].now;
  need(news('cr', 'song cr chords DUDUDUDU Chorus') === 'The chorus to the end, at 74' && news('cr', 'song cr chords DUDUDUDU') === 'To the end for the first time, at 74', `the last page calls a chorus the song: ${news('cr', 'song cr chords DUDUDUDU Chorus')}`);

  where = 'So far, the Road';
  const done = (hows) => Object.fromEntries(hows.map((how, i) => [guitar.steps.filter(({ winter }) => !winter)[i].id, { at: on(2027, 9, 1) + i * DAY, how }]));
  const SUMMER = on(2027, 10, 1);
  const said = (hows) => sofar.roadWords(guitar.steps, { ...no, done: done(hows) }, SUMMER);
  need(said(['check', 'check', 'nearly', 'check', 'check', 'lesson', 'lesson', 'lesson', 'skipped', 'skipped']) === '10 of 19 steps: 5 known from the quick check, 3 worked through, 2 left out', said(['check', 'nearly']));
  need(said(['lesson', 'lesson']) === '2 of 19 steps worked through' && said([]) === `You are on step 1 of 19, “${guitar.steps[0].title}”.`, `a road with one part, or none: ${said(['lesson'])} ${said([])}`);
  const firsts = (more, now) => sofar.firstsOf(guitar, player(more, now)).map(({ what, which, at }) => [what, which, at]);
  const library12 = library.songs.slice(0, 12).map(({ id, title }) => [id, title]);
  const twelve = { songs: Object.fromEntries(library12.map(([id], i) => [id, { at: 100 + i, times: 1 }])) };
  need(same(firsts(twelve), [['Tenth song to the end', library12[9][1], 109], ['Fifth song to the end', library12[4][1], 104], ['First song to the end', library12[0][1], 100]]), `the songs: ${JSON.stringify(firsts(twelve))}`);
  need(firsts({ songs: { ...twelve.songs, hn: { at: 50, times: 7 } } }).length === 0, 'although the day of one song is not known, another one is called the first');
  need(same(firsts({ changes: { 'A–D': list([1, 20], [7, 30], [9, 31]), 'D–E': list([8, 40]) } }), [['30 changes in a minute', 'A and D', 7]]), 'the first 30 changes');
  const lost = store.withFirsts(store.toProgress({ changes: { 'A–D': Array.from({ length: 60 }, (_, i) => ({ at: 50 + i, n: 33 })), 'D–E': list([70, 40]) } }));
  need(lost.firsts.many['A–D'] === 0 && lost.firsts.many['D–E'] === 70 && sofar.firstsOf(guitar, lost).length === 0, 'a day that a full list may have dropped is guessed');
  // The day stays what it was, however often the pair is counted after it, and also when only later numbers are left.
  let counting = no;
  const seen = new Set();
  for (let i = 0; i < 200; i += 1) { counting = store.withFirsts(store.addCount(counting, 'A–D', i < 40 ? 20 : i === 40 ? 31 : 27 + (i % 5), 1000 + i)); if (i >= 40) seen.add(sofar.firstsOf(guitar, counting).map(({ at }) => at).join()); }
  need(same([...seen], ['1040']), `the day of the first 30 changes moves: ${[...seen]}`);
  // A pair that had them on a day nobody knows any more leaves the day open, also after a backup, on both devices.
  const knows = player({ changes: { 'A–D': list([500, 31]) } });
  for (const both of [store.mergeProgress(knows, lost), store.mergeProgress(lost, knows)]) need(sofar.firstsOf(guitar, store.withFirsts(both)).length === 0, 'after a backup another day is called the first');
  // A count that was tapped by mistake and corrected leaves no day behind.
  const slip = store.withFirsts(store.addCount(no, 'A–D', 71, 5));
  need(slip.firsts.many['A–D'] === 5 && !Object.keys(store.withFirsts(store.addCount(slip, 'A–D', 17, 6, true)).firsts.many).length, 'a count that was tapped by mistake is the first one of 30');
  const stage = guitar.steps.filter((step) => step.stage === 'Foundations').length;
  const [ready, open] = [stage, stage - 1].map((n) => firsts({ done: done(Array(n).fill('lesson')) }));
  need(same(ready, [['“First sounds” finished', `${stage} steps`, on(2027, 9, 1) + (stage - 1) * DAY]]) && open.length === 0, `a stage: ${JSON.stringify(ready)}`);
  need(firsts({ done: { ...done(Array(stage).fill('lesson')), [guitar.steps[1].id]: { at: 5, how: 'skipped' } } }).length === 0, 'a stage with a step that was left out is called finished');
  // A step of it that is worked on again takes nothing away.
  const again = player({ done: done(Array(stage).fill('lesson')) });
  const { [guitar.steps[1].id]: _, ...others } = again.done;
  need(same(sofar.firstsOf(guitar, { ...again, done: others, chosen: guitar.steps[1].id }).map(({ what }) => what), ['“First sounds” finished']), 'a finished stage is gone while one of its steps is worked on again');

  where = 'So far, damaged and joined states';
  const everything = (progress) => [guitar, piano].map((course) => [sofar.weeksOf(progress, 3, NOW), sofar.countsOf(course, progress), sofar.songsOf(course, progress), sofar.firstsOf(course, progress), sofar.headline(course, progress, NOW), sofar.roadWords(course.steps, progress, NOW)]);
  for (const damaged of [undefined, 7, [], { changes: { x: [], 'A–D': [{ at: 1 }], '': [{ at: 1, n: 2 }] }, songs: { hn: { at: 'x' }, zz: { at: 1, times: 1 } }, sessions: [null, { at: 5 }, evening(9)], done: { gone: { at: 1 } }, tempos: { 'song ': [{ at: 1, n: 5 }], drill: [{ at: 1, n: 1 }] }, firsts: { changes: { 'D–E': { at: 4, n: 9 } }, songs: { a: 1 } } }]) {
    try { need(!/undefined|NaN|Invalid/.test(JSON.stringify(everything(store.withFirsts(store.toProgress(damaged))))), `strange words from ${JSON.stringify(damaged)}`); } catch (error) { need(false, `${error} from ${JSON.stringify(damaged)}`); }
  }
  const [here, there] = [player({ changes: { 'A–D': gains['A–D'].slice(1) } }, many(4)), player({ changes: { 'A–D': gains['A–D'].slice(0, 1) } }, [on(2027, 9, 1), ...many(4)])];
  need(same(top(store.mergeProgress(here, there), NOW), ['A and D: 14 changes in a minute in September, 27 now.', '5 sessions since 1 September.']) && same(everything(store.mergeProgress(here, there)), everything(store.mergeProgress(there, here))), `two devices joined: ${top(store.mergeProgress(here, there), NOW)}`);
  // No page of numbers says what is missing, and none has a number that nobody counted.
  need([...kept.keys()].length === 0, 'the sums have stored something');
  if (zone === undefined) delete process.env.TZ; else process.env.TZ = zone;
}

// ---------- first numbers, the sessions of a week, and the last page ----------

/** The first numbers that are kept, and the days that are left open because nobody can know them. */
{
  const no = store.noProgress();
  const session = (step, at) => ({ at, step, minutes: 20, long: true });
  const of = (progress) => store.withFirsts({ ...no, ...progress }).firsts;
  const list = (length, from = 1) => Array.from({ length }, (_, i) => ({ at: from + i, n: 20 + i }));
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  where = 'the first count of a pair and the first speed';
  const lists = of({ changes: { 'A–D': list(3), 'D–E': list(60), 'A–E': [] }, tempos: { 'song hn chords': list(59), 'drill x 1': list(60) } });
  need(same(lists.changes, { 'A–D': { at: 1, n: 20 } }) && same(lists.tempos, { 'song hn chords': { at: 1, n: 20 } }), `they are not the first of a list, or a full list, which may have lost its first, was used: ${JSON.stringify(lists)}`);
  let going = store.withFirsts({ ...no, changes: { 'A–D': list(1) } });
  for (let at = 2; at < 200; at += 1) going = store.withFirsts(store.addCount(going, 'A–D', at, at));
  need(going.changes['A–D'].length === 60 && going.changes['A–D'][0].at === 140 && going.firsts.changes['A–D'].at === 1, 'the first count is lost when the list has dropped it');
  need(store.withFirsts(going) === going, 'when nothing is new it is not the same progress');
  const typed = store.withFirsts(store.addCount(no, 'A–D', 77, 5));
  const right = store.withFirsts(store.addCount(typed, 'A–D', 17, 6, true));
  need(same(right.changes['A–D'], [{ at: 6, n: 17 }]) && right.firsts.changes['A–D'].n === 17, 'a first count that was tapped by mistake stays the first one');
  const later = store.withFirsts(store.addCount(store.withFirsts(store.addCount(typed, 'A–D', 20, 7)), 'A–D', 21, 8, true));
  need(later.firsts.changes['A–D'].n === 77 && later.changes['A–D'].length === 2, 'correcting a later count changes the first one');

  where = 'the day a song first went to the end';
  const song = (at, times, tempos = {}) => of({ songs: { hn: { at, times } }, tempos }).songs.hn;
  need(song(50, 1) === 50, 'a song that was played once has no day');
  need(song(50, 3) === undefined, 'the day of a song that was played three times, without an older trace, is guessed');
  need(song(9 * DAY, 3, { 'song hn chords': [{ at: 2 * DAY, n: 60 }, { at: 9 * DAY, n: 66 }] }) === 2 * DAY, 'its oldest speed does not tell the day');
  need(song(9 * DAY, 3, { 'song hn chords': [{ at: 9 * DAY, n: 60 }] }) === undefined, 'a song that went through before it left a speed gets the day of the speed');
  need(song(9 * DAY, 2, { 'song hn tune bars 1-4': [{ at: DAY, n: 60 }], 'song hn tune': [{ at: 9 * DAY, n: 66 }] }) === 9 * DAY, 'some bars of it count as the whole song');
  need(song(9 * DAY, 1, { 'song hn tune hand l': [{ at: 9 * DAY, n: 60 }] }) === undefined, 'the low notes alone count as the whole song');
  need(song(90 * DAY, 80, { 'song hn chords': list(60, 30 * DAY) }) === undefined, 'the day comes from a full list, which may have lost the first time');

  where = 'the day a step was first finished';
  const step = (done, more = {}) => of({ done: { x: done }, ...more }).steps.x;
  need(step({ at: 5, how: 'lesson' }) === 5 && step({ at: 5, how: 'nearly' }) === 5 && step({ at: 5, how: 'check' }) === 5, 'a step that was finished has no day');
  need(step({ at: 5, how: 'skipped' }) === undefined, 'a step that was left out has a day');
  need(step({ at: 5, how: 'lesson', seen: 1 }) === undefined, 'the day of a step that was looked at again since is guessed');
  need(step({ at: 9, how: 'check', seen: 2 }, { checks: { x: { at: 5, yes: [true] } } }) === 5, 'a quick check that went well does not tell the day');
  need(step({ at: 9, how: 'lesson' }, { asked: { x: 1 }, sessions: [session('x', 1), session('y', 2), session('x', 8)] }) === undefined, 'the day of a step that was taken up again on the Road is guessed');
  need(step({ at: 9, how: 'lesson' }, { asked: { x: 1 }, sessions: [session('y', 1), session('x', 2), session('x', 8)] }) === 9, 'a step with several sessions has no day');
  const once = store.withFirsts({ ...no, done: { x: { at: 5, how: 'lesson' } } });
  need(store.withFirsts({ ...once, done: { x: { at: 90, how: 'lesson', seen: 1 } } }).firsts.steps.x === 5, 'the day moves on when the step is looked at again');

  where = 'first numbers in the storage and in a backup';
  const broken = store.toProgress({ firsts: { changes: { a: { at: 1, n: 2, more: 3 }, b: { at: '1', n: 2 }, c: null }, tempos: [1], songs: { hn: 5, x: 'y' }, steps: null } }).firsts;
  need(same(broken, { changes: { a: { at: 1, n: 2 } }, tempos: {}, songs: { hn: 5 }, steps: {}, many: {} }), `damaged entries are not dropped: ${JSON.stringify(broken)}`);
  for (const value of [undefined, null, 7, 'x', []]) need(same(store.toProgress({ firsts: value }).firsts, no.firsts), `first numbers that are ${JSON.stringify(value)} do harm`);
  window.localStorage.setItem('guitair.lessons', JSON.stringify({ done: { x: { at: 5, how: 'lesson' } }, changes: { 'A–D': list(2) } }));
  const loaded = store.loadProgress('guitar');
  need(loaded.firsts.steps.x === 5 && loaded.firsts.changes['A–D'].at === 1, 'what the app of before has stored gets no first numbers');
  const saved = store.saveProgress(store.addCount(loaded, 'D–E', 12, 9), 'guitar');
  need(saved.firsts.changes['D–E'].n === 12 && same(store.loadProgress('guitar'), saved), 'a change is not stored with its first number, or not given back as it is stored');
  kept.clear();
  const [here, old] = [store.withFirsts({ ...no, changes: { 'A–D': [{ at: 100, n: 30 }] }, done: { x: { at: 100, how: 'lesson' } } }), { ...no, firsts: undefined, changes: { 'A–D': [{ at: 10, n: 8 }] }, songs: { hn: { at: 20, times: 1 } }, done: { x: { at: 40, how: 'lesson' } } }];
  const backup = store.toProgress(JSON.parse(JSON.stringify(old)));
  for (const both of [store.mergeProgress(here, backup), store.mergeProgress(backup, here)]) need(both.firsts.changes['A–D'].n === 8 && both.firsts.songs.hn === 20 && both.firsts.steps.x === 40, `of two devices the older first number does not win, or a backup without them is not read: ${JSON.stringify(both.firsts)}`);
  // One device knows that something came before, but not what: then the later first number of the other one is not the first.
  {
    const full = store.withFirsts({ ...no, changes: { 'A–D': Array.from({ length: 60 }, (_, k) => ({ at: 100 + k, n: 20 + k })) }, songs: { hn: { at: 150, times: 9 } }, done: { x: { at: 150, how: 'lesson', seen: 2 } } });
    const fresh = store.withFirsts({ ...no, changes: { 'A–D': [{ at: 900, n: 41 }] }, songs: { hn: { at: 900, times: 1 } }, done: { x: { at: 900, how: 'lesson' } } });
    need(!full.firsts.changes['A–D'] && !full.firsts.songs.hn && !full.firsts.steps.x && fresh.firsts.changes['A–D'] && fresh.firsts.songs.hn && fresh.firsts.steps.x, 'the two devices are not what this rule needs');
    for (const both of [store.mergeProgress(full, fresh), store.mergeProgress(fresh, full)]) for (const last of [both, store.withFirsts(both)]) need(!last.firsts.changes['A–D'] && !last.firsts.songs.hn && !last.firsts.steps.x, `a number of yesterday becomes the first one: ${JSON.stringify(last.firsts)}`);
  }
  // A step that was begun, then left out, and passes its check today: today is its first day, and stays so.
  {
    const [step] = steps;
    const out = { ...no, done: { [step.id]: { at: 50, how: 'skipped' } }, sessions: [session(step.id, 10)] };
    const known = store.withFirsts(plan.leftOutAnswered(out, step, step.check.items.map(() => true), false, 700));
    need(known.firsts.steps[step.id] === 700 && store.withFirsts(plan.reviewed(known, step, true, 900)).firsts.steps[step.id] === 700, 'the day a left-out step was finished is not kept');
  }
  // What was counted, answered or played in a part is not taken back by "Skip", also when the app was closed in between.
  {
    const open = { length: 'long', blocks: [{ kind: 'drill', part: 'drill', step: steps[0].id, form: 0, minutes: 5 }, { kind: 'liked', part: 'fun', minutes: 3 }, { kind: 'end', part: 'end', minutes: 0 }], index: 0, seconds: 0, before: no, at: 0, went: {} };
    const course = { instrument: 'guitar', steps, songs: library.songs };
    const go = (day) => days.onward(day, course, no, 1, true).day.went[0];
    need(go(open).done === false && go(days.sounded(open)).done === true && same(go(days.sounded(days.sounded(open, 'hn'))), { done: true, songs: ['hn'] }) && same(go(days.sounded(days.sounded(open), 'hn')), { done: true, songs: ['hn'] }), 'a part in which something was counted is passed over');
    need(days.sounded({ ...open, went: undefined }).went === undefined, 'a session of the app of before is known from the middle on');
  }

  where = 'the sessions of a week';
  need(goals.goalFor('guitar') === 3 && goals.goalFor('piano') === 4, 'without a choice they are not three and four');
  goals.saveGoal(5, 'guitar');
  need(kept.get('guitair.goal') === '5' && goals.goalFor('guitar') === 5 && goals.goalFor('piano') === 4, 'the choice for the guitar is not kept, or counts for the piano');
  for (const damaged of ['', '1', '6', '3.5', ' 3', 'null', '{']) { kept.set('guitair.goal.piano', damaged); need(goals.goalFor('piano') === 4, `the damaged number ${JSON.stringify(damaged)} counts`); }
  goals.restoreGoal(2, 'guitar'); goals.restoreGoal(2, 'piano');
  need(goals.goalFor('guitar') === 5 && goals.goalFor('piano') === 2, 'a backup changes a number that was chosen here, or does not bring one that was not');
  kept.clear();
  for (const damaged of [undefined, null, '2', 1, 6, 2.5, [2]]) goals.restoreGoal(damaged, 'guitar');
  goals.restoreGoal(4, 'piano');
  need(kept.size === 0, 'a damaged number of a backup, or the usual one, counts as a choice');
  const said = [[0, 4], [2, 4], [3, 3], [5, 3]].map(([done, goal]) => week.weekWords(done, goal));
  need(same(said, ['No session yet this week', 'Two of four sessions this week', 'This week is full: three sessions', 'This week is full: five sessions']), `the words are ${JSON.stringify(said)}`);

  where = 'the first number on the last page';
  const NOW = Date.UTC(2027, 0, 20, 17);
  const first = (n, days, today) => last.firstWords({ at: NOW - days * DAY, n }, today, NOW);
  need(first(12, 21, 13) !== undefined && first(12, 20.9, 13) === undefined, 'it is not shown from 21 days on');
  need(first(12, 30, 12) === undefined && first(12, 30, 9) === undefined, 'it is shown although today is not higher');
  need(last.firstWords({ at: Date.UTC(2026, 8, 5, 12), n: 12 }, 20, Date.UTC(2026, 11, 5, 12)) === '12 in September' && last.firstWords({ at: Date.UTC(2026, 8, 5, 12), n: 12 }, 20, NOW) === '12 in September 2026', 'its words are not the number with its month, and with the year when it is another one');
  need(last.firstWords(undefined, 20, NOW) === undefined, 'a first number that is not known is shown');
  const beside = (words) => last.firstWords({ at: NOW - 40 * DAY, n: 6 }, 20, NOW, words);
  need(beside('6 last time') === undefined && beside('60 last time') && beside('your best so far') && beside('null last time'), 'the number of last time stands there twice');

  for (const course of [guitar, piano]) {
    const own = course.steps.filter((one) => !one.winter);
    const words = (page) => page.lines.map((line) => [line.what, line.now, line.before, line.first, line.went].filter(Boolean).join(' | '));
    where = `the last page, ${course.instrument}`;
    // A session of the third step, walked to its end. Every second part is passed over.
    const before = store.withFirsts({ ...no, done: Object.fromEntries(own.slice(0, 2).map(({ id }) => [id, { at: NOW - 60 * DAY, how: 'lesson' }])), cards: { [own[2].id]: 1 }, sessions: [session(own[2].id, NOW - 2 * DAY)], start: 'nothing' });
    let [day, progress, i] = [days.begin(course, before, NOW, 'long'), before, 0];
    for (; !days.isOver(day); i += 1) ({ day, progress } = days.onward({ ...day, seconds: day.seconds + 200 }, course, progress, NOW, i % 2 === 1));
    need(Object.keys(day.went).length === i && Object.values(day.went).every(({ done }, at) => done === (at % 2 === 0)), 'the session does not know which parts were passed over');
    const plain = last.lastPage(day, progress, course, NOW);
    need(plain.title === 'That was today' && plain.lines.length >= 3 && plain.lines.length <= 5 && plain.lines.every((line) => line.what && line.now && line.went), `without news it does not list the parts of today: ${JSON.stringify(words(plain))}`);
    need(plain.lines.every((line) => Object.values(plan.PARTS).includes(line.what)), 'a part has another name than on Today');
    need(plain.lines.some(({ went }) => went === 'done') && plain.lines.some(({ went }) => went === 'skipped'), 'no part has a tick, or none is skipped');
    const { went: _, ...older } = day;
    need(last.lastPage(older, progress, course, NOW).lines.every(({ went }) => went === 'unknown'), 'of a session that the app of before began it says more than it knows');
    const goneOn = days.onward({ ...older, index: 1 }, course, progress, NOW, true).day;
    need(goneOn.went === undefined, 'a session of the app of before is known from the middle on');
    // One line of news stays on top, and the part that it tells already gives way first when there is no room.
    const pair = store.pairName('A', 'D');
    const counted = store.withFirsts({ ...progress, changes: { [pair]: [{ at: NOW - 2, n: 30 }] } });
    const one = last.lastPage({ ...day, before: { ...before, changes: {} } }, counted, course, NOW);
    need(one.lines[0].now === '30 changes in a minute' && one.lines.length >= 3 && one.lines.length <= 5 && one.lines.slice(1).every(({ went }) => went), `one line of news does not stand above the parts of today: ${JSON.stringify(words(one))}`);
    const many = store.withFirsts({ ...progress, changes: Object.fromEntries([['A', 'D'], ['A', 'E'], ['D', 'E'], ['C', 'G'], ['C', 'F'], ['Am', 'C'], ['Em', 'G']].map(([a, b]) => [store.pairName(a, b), [{ at: NOW - 2, n: 30 }]])) });
    const full = last.lastPage({ ...day, before: { ...before, changes: {} } }, many, course, NOW);
    need(full.lines.length === 5 && full.lines.every(({ went }) => !went), 'with much news there are not exactly five lines of it');
    // A song: its own first speed, and only the one of the same strum.
    const id = course.steps.flatMap((one) => one.songs)[0].id;
    const began = store.withFirsts({ ...before, songs: { [id]: { at: NOW - 40 * DAY, times: 2 } }, tempos: { [`song ${id} chords`]: [{ at: NOW - 40 * DAY, n: 60 }, { at: NOW - 3 * DAY, n: 66 }] } });
    const sung = (tempo) => last.grown(began, store.withFirsts({ ...began, songs: { [id]: { at: NOW, times: 3 } }, tempos: { [`song ${id} chords`]: [...began.tempos[`song ${id} chords`], { at: NOW, n: tempo }] } }), course, NOW)[0];
    need(sung(72).before === '66 last time' && sung(72).first === '60 in December 2026' && sung(60).first === undefined, `a song does not show the last and the first speed: ${JSON.stringify(sung(72))}`);
    const other = store.withFirsts({ ...began, tempos: { ...began.tempos, [`song ${id} other`]: [{ at: NOW - 2 * DAY, n: 50 }] } });
    need(last.grown(other, { ...other, songs: { [id]: { at: NOW, times: 4 } }, tempos: { ...other.tempos, [`song ${id} chords`]: [...began.tempos[`song ${id} chords`], { at: NOW, n: 72 }] } }, course, NOW)[0].before === '66 before', 'a speed that is older than last time is called "last time"');
    // A few bars of a song are not the song: not the first evening, not later, and not for one who knows the whole song.
    for (const one of course.steps) for (const entry of one.songs.filter(({ bars }) => bars)) for (const knows of [false, true]) {
      const [key, whole] = [entry, { ...entry, bars: undefined }].map((entry) => pieces.songKey(entry));
      const old = knows ? { songs: { [entry.id]: { at: NOW - 30 * DAY, times: 1 } }, tempos: { [whole]: [{ at: NOW - 30 * DAY, n: 50 }] } } : {};
      let at = store.withFirsts({ ...before, start: 'found', ...old });
      for (const [evening, tempo] of [60, 64, 68].entries()) {
        const now = NOW + 2 * evening * DAY;
        const then = store.withFirsts({ ...at, songs: { ...at.songs, [entry.id]: { at: now, times: (at.songs[entry.id]?.times ?? 0) + 1 } }, tempos: { ...at.tempos, [key]: [...(at.tempos[key] ?? []), { at: now, n: tempo }] } });
        const [line] = last.grown(at, then, course, now);
        // The page of the song counts these bars from 1, so a part that begins later does not name other numbers here.
        const [from, to] = entry.bars;
        need(line.now === `${from === 1 ? `Bars 1 to ${to}` : `${to - from + 1} bars of it`} without a stop, at ${tempo}` && (!evening || line.before === `${tempo - 4} last time`), `evening ${evening + 1} of bars ${entry.bars.join(' to ')} of ${entry.id}, ${knows ? 'known as a whole' : 'new'}: "${line.now}", ${line.before}`);
        at = then;
      }
    }
    // The name of a mistake alone would read as if the app had seen the player do it.
    for (const one of course.steps) for (const mistake of one.mistakes.keys()) {
      const [line] = last.partsToday({ blocks: [{ kind: 'watch', part: 'new', step: one.id, mistake, minutes: 1 }], went: { 0: { done: true } } }, course);
      need(/^A common mistake: (?:[a-z“]|[B-G]\b)/.test(line.now) && !line.now.endsWith('.'), `the last page says "${line.now}"`);
    }

    // The end of a stage.
    where = `the end of a stage, ${course.instrument}`;
    for (const [at, { id: stage, name }] of plan.STAGES.entries()) {
      const mine = own.filter((one) => one.stage === stage);
      const done = (list, how = 'lesson') => Object.fromEntries(list.map((one) => [one.id, { at: NOW, how }]));
      const but = { ...before, done: done([...own.filter((one) => plan.STAGES.findIndex((s) => s.id === one.stage) < at), ...mine.slice(0, -1)]) };
      const now = { ...but, done: { ...but.done, ...done(mine.slice(-1)) } };
      const page = last.lastPage({ ...day, before: but }, now, course, NOW);
      need(page.title === `“${name}” is finished` && same(page.lines.slice(0, 3).map(({ what }) => what), mine.slice(-3).map(({ goal }) => goal)) && page.lines.length <= 5, `the page of ${name} is "${page.title}" ${JSON.stringify(words(page))}`);
      need(page.lines.slice(0, 3).every(({ what }) => /^You can .+[.]$/.test(what)), 'a sentence is not one that says what the player can do');
      need(last.lastPage({ ...day, before: now }, now, course, NOW).title === 'That was today', 'a stage that was finished before is finished once more');
      need(last.lastPage({ ...day, before: but }, but, course, NOW).title === 'That was today', 'a stage with an open step is finished');
      const out = { ...now, done: { ...now.done, [mine[0].id]: { at: 1, how: 'skipped' } } };
      need(last.lastPage({ ...day, before: { ...but, done: { ...but.done, [mine[0].id]: { at: 1, how: 'skipped' } } } }, out, course, NOW).title === 'That was today', 'a stage with a step that was left out is finished');
      need(same(last.stageFinished(no, { ...no, done: done(mine, 'check') }, course.steps, NOW), { name, can: [] }), 'steps that were only checked are said to be worked through');
      // "Can you ...?" got a "Not yet" or a question is open: then the page does not say "You can ..." of that step.
      const [end, goal] = [mine.at(-1), mine.at(-1).goal];
      const asked = { ...day, blocks: [{ kind: 'enough', part: 'new', step: end.id, minutes: 1 }], index: 0 };
      for (const all of [true, false]) {
        const { progress: gone } = days.decided(asked, course, but, true, NOW, all);
        need(Boolean(gone.done[end.id].open) !== all && same(store.toProgress(JSON.parse(JSON.stringify(gone))).done, gone.done), 'the app does not keep that a question got a "Not yet"');
        need(last.stageFinished(but, gone, course.steps, NOW).can.includes(goal) === all, all ? 'a step whose questions got a yes is not named' : 'after a "Not yet" the page says "You can"');
      }
      need(!last.stageFinished(but, { ...now, gaps: { [end.id]: { items: [0], left: 2 } } }, course.steps, NOW).can.includes(goal), 'a step with an open question is something the player can do');
      // A step that is worked on again was finished before, and with it its stage.
      for (const one of mine) {
        const whole = store.withFirsts({ ...no, done: done(own.slice(0, own.indexOf(mine.at(-1)) + 1)) });
        const { progress: open } = picks.picking(course, whole, null, one, NOW + DAY);
        need(!open.done[one.id] && !last.stageFinished(open, store.withFirsts({ ...open, done: { ...open.done, [one.id]: { at: NOW + 9 * DAY, how: 'lesson' } } }), course.steps, NOW + 9 * DAY), `${name} is finished once more after ${one.id} was worked on again`);
      }
      // A winter step ends its stage when it is the last one, but never a stage that was finished before the winter came.
      const cold = course.steps.find((one) => one.winter && one.stage === stage);
      if (cold) {
        const [autumn, winter] = [Date.UTC(2027, 9, 10, 17), Date.UTC(2027, 11, 5, 17)];
        const upTo = (at) => store.withFirsts({ ...no, done: Object.fromEntries(mine.map(({ id: one }) => [one, { at, how: 'lesson' }])) });
        const add = (state, at) => ({ ...state, done: { ...state.done, [cold.id]: { at, how: 'lesson' } } });
        need(last.stageFinished(store.withFirsts({ ...no, done: done(mine.slice(0, -1)) }), upTo(autumn), course.steps, autumn), 'in autumn a stage waits for its winter step');
        need(!last.stageFinished(upTo(autumn), add(upTo(autumn), winter), course.steps, winter), 'a winter step finishes its stage a second time');
        need(last.stageFinished(upTo(winter - DAY), add(upTo(winter - DAY), winter), course.steps, winter), 'in winter a stage does not end with its winter step');
      }
    }
  }
}

// The drawings take their colours from the look: none has a colour of its own, and every class they use has a rule and a name
// in both looks.
{
  where = 'the colours of the drawings';
  const read = (file) => fs.readFileSync(path.join(app, file), 'utf8');
  const [theme, rules] = [read('src/music/theme.css'), read('src/music/art.css')];
  const paint = await import(pathToFileURL(path.resolve(app, '../tools/lessons/paint.mjs')).href);
  // The edge is found by the check below: a ring without it, and a ring with it.
  const ring = '<svg><circle class="s-bad" cx="5" cy="5" r="3" fill="none" stroke-width="2"/></svg>';
  need(paint.edged(ring) === '<svg><circle class="s-dark" cx="5" cy="5" r="3" fill="none" stroke-width="5.5"/><circle class="s-bad" cx="5" cy="5" r="3" fill="none" stroke-width="2"/></svg>' && paint.edged(paint.edged(ring)) === paint.edged(ring), 'paint.mjs no longer lays a dark edge under a red ring, or lays it twice');
  // One ring has none: the string it goes around just touches the fret wire and must be seen whole.
  need(paint.edged(ring, 'press-good') === ring && !/<circle class="s-dark"/.test(read('src/art/press-good.svg')), 'the ring in press-good.svg cuts the string again');
  need(/\.art text:is\(\.f-good, \.f-bad\) \{ paint-order: stroke; stroke: var\(--art-dark\);/.test(theme), 'green and red words in a drawing have lost their dark edge (theme.css)');
  const used = new Set();
  for (const name of art) {
    const svg = read(`src/art/${name}.svg`);
    need(!/(fill|stroke|stop-color)="#/.test(svg) && !/style="/.test(svg), `${name}.svg has a colour of its own: run node tools/lessons/paint.mjs`);
    // Green and red vanish on the pale top of a guitar, on skin and on a shirt: every such mark lies on a dark edge.
    need(paint.edged(svg, name) === svg, `${name}.svg has a green or red mark without a dark edge under it: run node tools/lessons/paint.mjs`);
    for (const [, list] of svg.matchAll(/class="([^"]*)"/g)) for (const one of list.split(' ')) used.add(one);
  }
  for (const one of used) {
    need(/^[fs]-[a-z-]+$/.test(one) && rules.includes(`.art .${one} {`), `the class ${one} has no rule in art.css`);
    need(new RegExp(`--art-${one.slice(2)}:\\s*#[0-9a-f]{6};`).test(theme), `--art-${one.slice(2)} has no colour in theme.css`);
  }
  need(/--art-bg:\s*#[0-9a-f]{6};/.test(theme), 'the ground of a drawing has no colour');
}

// The drawings that move. Every pair (the wrong way and the right way of one thing) has a movement in src/art/moves, made by
// tools/lessons/moves.mjs. It must be the one the tool makes today, begin as the wrong drawing and end as the right one,
// element for element, keep still what stands still, and take all its colours from the look.
{
  const read = (file) => fs.readFileSync(path.join(app, file), 'utf8');
  const tool = await import(pathToFileURL(path.resolve(app, '../tools/lessons/moves.mjs')).href);
  const moving = await load('lessons/moving.ts');
  const rules = read('src/music/art.css');
  const names = tool.pairs();
  where = 'the drawings that move';
  need(names.length >= 23, `only ${names.length} pairs of drawings were found`);
  const files = fs.existsSync(tool.MOVES) ? fs.readdirSync(tool.MOVES) : [];
  for (const file of files) need(names.includes(file.replace(/\.json$/, '')), `${file} is the movement of no pair: run node tools/lessons/moves.mjs`);
  // Every pair a card or a mistake of either road shows is one of them.
  const shown = new Set();
  const look = (thing) => {
    if (Array.isArray(thing)) thing.forEach(look);
    else if (thing && typeof thing === 'object') { if ('art' in thing) for (const name of [thing.art].flat()) if (typeof name === 'string' && !art.has(name)) shown.add(name); Object.values(thing).forEach(look); }
  };
  look(steps); look(pianoSteps);
  for (const name of shown) need(names.includes(name), `the road shows the pair "${name}", which has no two drawings`);
  // Does a page speak of what its pair shows? No program can see that, but two things can be told by words alone. What the
  // wrong drawing shows and the right one does not is said in the words of its description that the other lacks. (1) A page
  // shows a pair and has none of those words, while another page of the same step has two or more and does not show it:
  // the drawing stands at the wrong page. (2) A page has three more of the words of another pair of its instrument than
  // of its own: the other pair is the one it speaks of. A page somebody has looked at and wants as it is goes into AGREED.
  {
    const AGREED = [];
    const SMALL = new Set('the a an and or of to in on at is are it its that this with while so as by for from but not same seen right left one two both there then than they their has have which who into over under up down out off be was were will can may no all also only very too'.split(' '));
    const wordsOf = (text) => new Set(text.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((word) => word.length > 2 && !SMALL.has(word)).map((word) => word.replace(/(ing|ed|es|s)$/, '')));
    const own = Object.fromEntries(names.filter((name) => files.includes(`${name}.json`)).map((name) => {
      const [bad, good] = JSON.parse(read(`src/art/moves/${name}.json`)).says.map(wordsOf);
      return [name, [...bad].filter((word) => !good.has(word))];
    }));
    for (const [instrument, road] of [['guitar', steps], ['piano', pianoSteps]]) for (const step of road) {
      const pages = [...step.points.map((point) => [point.show, `the card "${point.title}"`, `${point.title} ${point.text}`]), ...step.mistakes.map((mistake) => [mistake.show, `the mistake "${mistake.mistake}"`, `${mistake.mistake} ${mistake.notice} ${mistake.fix}`])]
        .map(([show, name, text]) => ({ name, words: wordsOf(text), art: show && 'art' in show ? [show.art].flat() : [] }));
      const said = (page, pair) => own[pair].filter((word) => page.words.has(word));
      for (const page of pages) {
        const [pair] = page.art;
        if (page.art.length !== 1 || !own[pair] || AGREED.includes(`${step.id}: ${page.name}`)) continue;
        where = `${instrument}, ${step.id}: ${page.name}`;
        for (const other of pages) need(other === page || other.art.includes(pair) || said(page, pair).length || said(other, pair).length < 2,
          `shows the pair "${pair}" and says nothing of what its wrong drawing shows, while ${other.name} speaks of it (${said(other, pair).join(', ')}) and does not show it`);
        for (const other of Object.keys(own)) need(other === pair || other.startsWith('piano-') !== (instrument === 'piano') || said(page, other).length < said(page, pair).length + 3,
          `shows the pair "${pair}", but its words are those of the pair "${other}" (${said(page, other).join(', ')})`);
      }
    }
    where = 'the drawings that move';
  }
  for (const name of names) {
    where = `the movement of ${name}`;
    const file = `src/art/moves/${name}.json`;
    if (!need(files.includes(`${name}.json`), 'there is none: run node tools/lessons/moves.mjs')) continue;
    const text = read(file);
    let made;
    try { made = tool.movement(name).text; } catch (error) { need(false, `the tool cannot make it: ${error.message}`); continue; }
    need(made === text, 'it is not the one the tool makes from the two drawings today: run node tools/lessons/moves.mjs');
    const move = JSON.parse(text);
    need(move.name === name && move.says.every((say) => say.length > 20), 'it lacks its name or what the two drawings say');
    // No colour and no style of its own, anywhere in it; every class has a rule (and through the check above a colour in both looks).
    need(!/(fill|stroke|stop-color|color)=\\"#/.test(text) && !/style=|<style|"style"/.test(text) && !/"(fill|stroke|stop-color|color)":"#/.test(text), 'it has a colour or a style of its own');
    for (const [, list] of text.matchAll(/class=\\"([^"\\]*)\\"|"class":"([^"]*)"/g).map(([, a, b]) => [0, a ?? b])) for (const one of list.split(' ')) need(rules.includes(`.art .${one} {`), `the class ${one} has no rule in art.css`);
    // Its first state is the wrong drawing and its last the right one, element for element and in the order they are painted.
    const states = [0, 0.25, 0.5, 0.75, 1].map((at) => moving.sheets(move, at));
    for (const [at, way] of [[0, 'bad'], [1, 'good']]) {
      const want = tool.painted(read(`src/art/${name}-${way}.svg`), `${name}-${way}`);
      let got = [];
      try { got = tool.painted(`<svg>${states[at * 4].join('')}</svg>`, `${name} at ${at}`, true); } catch (error) { need(false, `its ${at ? 'last' : 'first'} state cannot be read: ${error.message}`); continue; }
      const first = want.findIndex((one, i) => one !== got[i]);
      need(first < 0 && want.length === got.length, `its ${at ? 'last' : 'first'} state is not the ${at ? 'right' : 'wrong'} drawing: ${want.length} and ${got.length} elements, the first that differs is number ${first + 1}`);
    }
    // The sheets take turns between what stands still and what changes, and what stands still is the same markup at every
    // moment: nothing still shares a sheet with anything that changes.
    const changes = (sheet) => /data-m="/.test(sheet);
    need(states.every((sheets) => sheets.length === states[0].length && sheets.every((sheet, i) => changes(sheet) === changes(states[0][i]))), 'it has not the same sheets at every moment');
    need(states[0].every((sheet, i) => !i || changes(sheet) !== changes(states[0][i - 1])), 'its sheets do not take turns between what stands still and what changes');
    need(states.every((sheets) => sheets.every((sheet, i) => changes(sheet) || sheet === states[0][i])), 'something that should stand still changes on the way');
    need(states[0].some((sheet) => !changes(sheet)) && states[0].some(changes), 'nothing in it stands still, or nothing changes');
    // The change is a true dissolve. The page adds the two ways up, so at every moment they must be together exactly one:
    // then every point goes straight from one drawing to the other, the ground never shows through where both have
    // something, and the two ways are never both there in full (two hands, two players at once). The strengths go in
    // steps of 255, which a browser keeps exactly. The words and arrows of the wrong way are gone before the dissolve
    // begins, and those of the right way come when it is over.
    const moments = Array.from({ length: 201 }, (_, i) => i / 200);
    const course = moments.map((at) => moving.seenAt(move, at));
    const whole = (value) => Math.abs(value * 255 - Math.round(value * 255)) < 1e-9;
    need(course.every((seen) => Math.abs(seen.bad + seen.good - 1) < 1e-12 && whole(seen.bad) && whole(seen.good)), 'on the way the two ways are not together exactly one: both there in full, or the ground showing through');
    need(course.every((seen, i) => !i || (seen.good >= course[i - 1].good && seen.bad <= course[i - 1].bad)), 'on the way the right way does not only come, or the wrong way does not only go');
    need(course[0].bad === 1 && course[0].badMark === 1 && course[0].good === 0 && course[0].goodMark === 0 && course[200].bad === 0 && course[200].badMark === 0 && course[200].good === 1 && course[200].goodMark === 1, 'it does not begin as the wrong way alone and end as the right way alone');
    need(Math.abs(course[100].good - 0.5) < 0.003 && course[100].badMark === 0 && course[100].goodMark === 0, 'in the middle of the change the two ways are not each there by half, or a mark of one way is');
    need(course.every((seen) => (seen.badMark === 0 || seen.good === 0) && (seen.goodMark === 0 || seen.good === 1)), 'words or arrows are on the page while the two ways dissolve');
    const dissolving = moments.filter((_, i) => course[i].good > 0 && course[i].good < 1);
    need(dissolving.length && dissolving.at(-1) - dissolving[0] <= 0.45 && dissolving.at(-1) - dissolving[0] >= 0.3, `the dissolve is not short and soft: it takes ${dissolving.length ? Math.round((dissolving.at(-1) - dissolving[0]) * 100) : 0} hundredths of the change`);
    // While both ways are there the page must add them up (data-mix on their group), and at the two ends nothing stands
    // between a way and the page: there it is painted like the drawing itself.
    const crosses = (sheets) => sheets.join('').match(/<g data-m="cross"[^>]*>/g) ?? [];
    need(!crosses(states[0]).some((g) => g.includes('data-mix')) && !crosses(states[4]).some((g) => g.includes('data-mix')), 'at an end the two ways are still being added up');
    need(crosses(states[2]).every((g) => g.includes('data-mix')), 'in the middle of the change the two ways are not added up');
    // What dissolves one thing after the other, with nothing still or gliding between, is ONE group: only then is the
    // dissolve of a hand on a guitar the dissolve of the whole place and not two that show through each other.
    const row = [];
    const flat = (parts) => { for (const part of parts) if ('g' in part) flat(part.parts); else row.push(moving.WAYS.some((way) => way in part)); };
    flat(move.parts);
    need(crosses(states[0]).length === row.filter((changes, i) => changes && !row[i - 1]).length, 'things that dissolve one after the other are not one group');
    // A browser that cannot add two pictures up gets the right way over the wrong way, and then the wrong way taken away:
    // there one of them is always there in full, so the ground stays covered.
    const plain = moments.map((at) => moving.seenAt(move, at, false));
    need(plain.every((seen) => Math.max(seen.bad, seen.good) === 1) && plain[0].good === 0 && plain[200].bad === 0, 'without adding up, the ground shows through on the way');
    need([0, 1].every((at) => moving.sheets(move, at, false).join('') === moving.sheets(move, at).join('')), 'without adding up, an end is another drawing');
    // What stands on the <svg> of the two drawings (round line ends, the font of the words) stands on every sheet.
    for (const way of ['bad', 'good']) {
      const tag = read(`src/art/${name}-${way}.svg`).match(/<svg\b[^>]*>/)[0];
      const own = [...tag.matchAll(/([\w:-]+)="([^"]*)"/g)].filter(([, k]) => !['xmlns', 'viewBox', 'role', 'aria-label'].includes(k));
      for (const at of [0, 0.5, 1]) {
        const page = moving.drawn(move, at);
        const sheetsOf = page.match(/<svg\b[^>]*>/g) ?? [];
        need(sheetsOf.length === states[0].length && sheetsOf.every((sheet) => sheet.includes('viewBox="0 0 400 300"') && own.every(([, k, v]) => sheet.includes(` ${k}="${v}"`))), `a sheet lacks what stands on the <svg> of the ${way === 'bad' ? 'wrong' : 'right'} drawing (${own.map(([, k, v]) => `${k}="${v}"`).join(' ') || 'nothing'})`);
        // And nothing on the page is styled in the markup: the content policy is meant to forbid that.
        need(!/\sstyle=|<style/.test(page), 'the markup of the page has a style of its own');
      }
    }
    // A body with bones moves through pictures made by art.mjs: every piano pair, and of the guitar the pair close. The other
    // guitar pairs are drawn by hand: they have none, and never an invented hand.
    const between = fs.existsSync(tool.BETWEEN) ? fs.readdirSync(tool.BETWEEN).filter((one) => one.replace(/-\d+\.svg$/, '') === name) : [];
    need(move.frames === between.length, `it has ${move.frames} pictures, and ${between.length} are in src/art/between`);
    if (name.startsWith('piano-') || name === 'close') need(move.frames >= 8 && move.frames <= 12, `a pair made by art.mjs moves through about 8 pictures between its two ends, not ${move.frames - 2}`);
    else need(move.frames === 0, 'a pair drawn by hand has pictures in between: nobody may invent those');
    for (const one of between) { const svg = read(`src/art/between/${one}`); need(!/(fill|stroke|stop-color)="#/.test(svg) && !/style="/.test(svg), `between/${one} has a colour of its own`); }
  }
  // The tool with a drawing it cannot read: it says so in one sentence each, makes the other pairs, leaves the movement of
  // the broken pair as it was, and ends with code 1. Tried on a copy of the drawings.
  where = 'the tool that makes the movements';
  {
    const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'musicai-moves-'));
    fs.cpSync(tool.ART, copy, { recursive: true });
    const [first, second, later] = [names[0], names[1], names.at(-1)];
    const drawing = (name) => path.join(copy, `${name}-bad.svg`);
    fs.writeFileSync(drawing(first), fs.readFileSync(drawing(first), 'utf8').replace('</svg>', '<image/></svg>'));
    const whole = fs.readFileSync(drawing(second), 'utf8');
    fs.writeFileSync(drawing(second), `${whole.slice(0, whole.indexOf('>') + 1)}<svg>${whole.slice(whole.indexOf('>') + 1, whole.lastIndexOf('</svg>'))}</svg></svg>`);
    fs.rmSync(path.join(copy, 'moves', `${later}.json`));
    const ran = spawnSync(process.execPath, [path.resolve(app, '../tools/lessons/moves.mjs')], { env: { ...process.env, ART: copy }, encoding: 'utf8' });
    const said = ran.stderr.trim().split('\n');
    need(ran.status === 1, `with two drawings it cannot read it ends with code ${ran.status}, not 1`);
    need(said.length === 3 && said[1] === `${first}-bad: <image> is a kind of element this tool does not know` && said[2].startsWith(`${second}-bad: an <svg> inside <svg> is not understood`), `it does not say in one sentence each what it cannot read: ${JSON.stringify(ran.stderr.slice(0, 300))}`);
    need(!/\n\s+at |file:\/\/|node:internal|throw /.test(ran.stderr), 'what it says sits in a crash dump');
    const made = (name) => fs.existsSync(path.join(copy, 'moves', `${name}.json`)) && fs.readFileSync(path.join(copy, 'moves', `${name}.json`), 'utf8');
    need(made(later) === read(`src/art/moves/${later}.json`), `after a drawing it cannot read it does not make the other pairs: ${later} is missing`);
    need(made(first) === read(`src/art/moves/${first}.json`) && made(second) === read(`src/art/moves/${second}.json`), 'it touches the movement of a pair it cannot read');
    need(ran.stdout.includes(`1 movements changed, ${names.length} pairs`), `it does not say what it made: ${JSON.stringify(ran.stdout.slice(0, 120))}`);
    fs.rmSync(copy, { recursive: true });
  }

  // The times of the movement, as the player is told them.
  where = 'the times of a movement';
  const { TIMES, ROUNDS, END, momentAt } = moving;
  need(TIMES.wrong === 1800 && TIMES.change === 700 && TIMES.right === 2400 && TIMES.back === 300 && ROUNDS === 3, 'they are not 1.8 s wrong, 0.7 s change, 2.4 s right, 0.3 s back, three rounds');
  const round = TIMES.wrong + TIMES.change + TIMES.right + TIMES.back;
  const phases = [[0, 'wrong'], [1799, 'wrong'], [1801, 'change'], [2499, 'change'], [2501, 'right'], [4899, 'right'], [4901, 'change'], [round - 1, 'change'], [round + 1, 'wrong'], [2 * round + 1801, 'change']];
  need(phases.every(([ms, phase]) => momentAt(ms).phase === phase && !momentAt(ms).done), 'the wrong way, the change, the right way and the way back do not follow each other at their times');
  const far = (ms) => momentAt(ms).at;
  need(far(0) === 0 && far(1799) === 0 && Math.abs(far(1800 + 350) - 0.5) < 0.01 && far(2500) === 1 && far(4899) === 1 && Math.abs(far(4900 + 150) - 0.5) < 0.01 && far(round) === 0, 'the change does not run from the wrong way (0) to the right way (1) and back');
  need(END === 2 * round + TIMES.wrong + TIMES.change && !momentAt(END - 1).done && [END, END + 1, 9e6].every((ms) => momentAt(ms).done && momentAt(ms).at === 1 && momentAt(ms).phase === 'right'), 'after three rounds it does not rest on the right way');
}

// ---------- a step that is read on the Road ----------

{
  const { pagesOf, readChips } = await load('shell/pages.ts');
  for (const [name, list] of [['guitar', steps], ['piano', pianoSteps]]) {
    for (const step of list) {
      where = `reading ${name} ${step.id}`;
      const pages = pagesOf(step);
      need(pages.length === step.points.length + step.mistakes.length && pages.every(({ kind, nth }, i) => (i < step.points.length ? kind === 'card' && nth === i : kind === 'mistake' && nth === i - step.points.length)), 'not every card and then every mistake has its page');
      need(pages.every(({ title }) => title && !title.endsWith('.')), 'a page has no title, or a title with a full stop');
      need(readChips(step).length === 2, 'the box does not have two chips');
    }
  }
  where = 'the words of a step that is read';
  const made = (cards, mistakes) => ({ points: Array.from({ length: cards }, () => ({ title: 'A', text: 'a' })), mistakes: Array.from({ length: mistakes }, () => ({ mistake: 'B.', notice: 'b', fix: 'b' })) });
  const chips = (...how) => readChips(made(...how)).map(({ text }) => text).join('|');
  const small = (...how) => pagesOf(made(...how)).map((page) => page.small).join('|');
  need(chips(5, 4) === 'The 5 cards|4 common mistakes' && chips(1, 1) === 'The card|1 common mistake' && chips(2, 0) === 'The 2 cards', `the chips say ${chips(5, 4)}, ${chips(1, 1)}, ${chips(2, 0)}`);
  need(small(2, 2) === 'card 1 of 2|card 2 of 2|a common mistake, 1 of 2|a common mistake, 2 of 2' && small(1, 1) === 'the card|a common mistake', `the small lines say ${small(2, 2)}, ${small(1, 1)}`);
}

console.log(`guitar: ${steps.length} steps, ${taught.size} chords, ${new Set(steps.flatMap((s) => s.songs.map((x) => x.id))).size} songs, ${steps.reduce((sum, s) => sum + s.sessions, 0)} sessions`);
for (const problem of [...new Set(problems)]) console.log(`  ${problem}`);
console.log(problems.length ? `${new Set(problems).size} problems` : 'no problems');
process.exitCode = problems.length ? 1 : 0;
