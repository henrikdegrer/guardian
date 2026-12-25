// Checks the roads of both instruments, without a browser. For the guitar every step may only ask for chords that were
// taught by then, every song, drawing and place it names must exist, and every speed must be reachable (the steps of the
// piano have a test of their own for this, piano-road.mjs). Every chord a step puts on the screen has a box that can be
// drawn, no song that is played all year needs a chord of a winter step, every strum sounds as its marks say, and every
// exercise fits into the minutes the plan gives it. Players that are made up then walk both roads: the sessions must
// add up, none may ask them for something no card has shown, none may be held up by long pauses, and what an older version
// of the app has stored must do no harm. Run it with: node tools/tests/lessons.mjs [--read] [--sessions] [--keep <folder>]
// With --keep the progress of the first player before every session goes into files, as starting points for the browser.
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
const [{ steps }, { steps: pianoSteps }, { pianoLibrary }, plan, days, pieces, strum, store, { TILES }, move, picks, shellSongs, made] = await Promise.all(['lessons/guitar.ts', 'lessons/piano/road.ts', 'lessons/piano/songs.ts', 'lessons/plan.ts', 'lessons/day.ts', 'lessons/songs.ts', 'lib/strum.ts', 'lib/progress.ts', 'lessons/tiles.ts', 'shell/move.ts', 'shell/road.ts', 'shell/songs.ts', 'lessons/made.ts'].map(load));
const library = JSON.parse(fs.readFileSync(path.join(app, 'src/data/library.json'), 'utf8'));
const songs = new Map(library.songs.map((song) => [song.id, song]));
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
  tools.forEach((tool, n) => checkExercise(tool, taught, `tool ${n + 1} for "${ask}"`));
  need(tools.length <= 2 && !by((tool) => tool.minutes > 1), `"${ask}" alone takes too long`);
  for (const chord of [...taught].filter((name) => new RegExp(`\\b${name}(?![\\w/’])`).test(name === 'A' ? ask.replace(/^A |\. A /g, '') : ask))) need(all.includes(`"${chord}"`) || new RegExp(`\\b${chord}\\b`).test(task), `"${ask}" asks for ${chord}, but its exercise has none`);
  if (/when the click came back/.test(ask)) need(by((tool) => tool.click === 'drop'), `the click never falls silent for "${ask}"`);
  if (/while you read/.test(ask)) need(read, `nothing to read for "${ask}"`);
  if (/tries|ring when you pick|one by one/.test(ask)) need(by((tool) => tool.kind === 'strings'), `no strings to pick for "${ask}"`);
  if (/the song|Jingle Bells/.test(ask)) need(by((tool) => tool.kind === 'song') || /song/.test(task), `no song for "${ask}"`);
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

/** Everything above, for one step. `taught` are the chords of all steps up to this one. */
function checkScreenAndSound(step, taught) {
  for (const chord of chordsOnScreen(step)) checkBox(chord);
  if (!step.winter) step.chords.forEach((chord) => allYear.add(chord));
  for (const entry of entriesOf(step)) {
    const song = songs.get(entry.id);
    if (!song) continue;
    // Every song of a step that is on the road all year can come in any month, a carol too: it only waits behind the others.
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

const taught = new Set();
const ids = new Set();
let stage = 0;
steps.forEach((step, n) => {
  where = `step ${n + 1} (${step.id})`;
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
  const outside = (list) => list.filter((entry) => songs.get(entry.id)?.shelf !== 'xmas').length;
  need(step.winter || n === 0 || (outside(plan.mainSongs(step)) > 0 && outside(plan.otherSongs(step)) > 0), 'nothing to play but carols');
  need(step.enough.length >= 1 && step.enough.length <= 2 && step.enough.every((ask) => ask.endsWith('?')), 'the questions for going on');
  // The number that lets the player go on is the same in the question, in the exercise and in a review.
  const go = Number(/(\d+) or more changes/.exec(step.enough[0])?.[1]);
  if (go) { const tool = tools.find((t) => t.kind === 'changes'); const drill = step.drills.find((d) => d.kind === 'changes'); need(drill.target === go && (!tool || (tool.enough ?? tool.target) === go), `${go} changes are enough to go on, but the exercise asks for ${drill.target} and a review for ${tool?.enough ?? tool?.target}`); }
  need(step.sessions >= 2 && step.sessions <= 15, `${step.sessions} sessions`);
  need(step.from.length >= 2 && step.from.every(([, page]) => /^https:\/\//.test(page)), 'the sources');
  for (const text of everyText(step)) { need(!PRETENDS.test(text), `sounds as if the app had heard something: ${text}`); need(!text.includes(' \u2014 ') && !text.includes('  '), `odd dash or space: ${text}`); }
  checkScreenAndSound(step, taught);
});

if (process.argv.includes('--read')) {
  for (const [n, step] of steps.entries()) {
    console.log(`\n${n + 1}. ${step.title} (${step.sessions}) ${step.chords.join(' ')}`);
    for (const entry of step.songs) { const song = songs.get(entry.id); console.log(`   ${entry.view.padEnd(6)} ${song.title}, ${entry.view === 'tune' ? `level ${entry.level}` : pieces.simplified(song, entry).chords.join(' | ')}  ${entry.tempos.join(' ')}`); }
  }
  console.log('');
}

// ---------- the sessions ----------

const DAY = 86_400_000;
const PRACTISED = ['drill', 'again', 'cold', 'line', 'spot', 'song', 'other'];

/** Everything that walks one of the two roads. */
function walkerOf(course) {
  const { instrument, steps, songs: list } = course;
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
    else if (block.nth !== undefined) need(step.songs[block.nth], `no song ${block.nth} in ${step.id}`);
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

  /** Does what the player would do in one block, and gives back the progress. `player` says how it goes. */
  function play(block, progress, now, player) {
    const step = steps.find((s) => s.id === block.step);
    const at = steps.indexOf(step);
    const sessions = step ? store.sessionsOn(progress, step.id) : 0;
    const best = Math.round(8 + player.pace * (sessions + 1) + (at < player.knows ? 30 : 0));
    if (block.kind === 'song' || block.kind === 'other') {
      const entry = step.songs[block.nth];
      if (!need(entry, `no song for ${step.id}`)) return progress;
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
    const seen = { cards: {}, forms: new Set(), songs: {}, kinds: {}, taught: {}, strums: {}, out: [] };
    const met = new Set();
    // A player who ticks tiles before the first session begins where the tiles say.
    if (player.ticks) progress = move.placed(course, progress, player.ticks, now);
    let cameBack = -9;
    for (; count < player.limit && plan.currentStep(steps, progress, now); count++) {
      if (player.pause?.at === count) now += player.pause.days * DAY;
      // A skip in the middle of the road: over the step of today, as "Skip ahead" does it.
      if (player.skips?.includes(count)) { const [skip] = move.skipsFrom(course, progress, now); if (skip) progress = skip.after; }
      const earned = Object.keys(progress.done).filter((id) => store.isFinished(progress, id));
      if (player.keep) { const step = plan.currentStep(steps, progress, now); fs.writeFileSync(path.join(player.keep, `${String(steps.indexOf(step) + 1).padStart(2, '0')}-${store.sessionsOn(progress, step.id) + 1}.json`), JSON.stringify({ now, progress })); }
      let day = days.begin(course, progress, now, 'long');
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
        if (!piano && block.kind === 'cold') need(block.pair || progress.tempos[plan.drillKey(step, block.form)], `the first try is an exercise that was never played: ${step.drills[block.form].name}`);
        checkMet(block, met, progress);
        need(block.minutes >= (block.kind === 'end' ? 0 : 1) && block.minutes <= 14, `${block.kind} for ${block.minutes} minutes`);
        used += block.minutes;
        day = { ...day, seconds: used * 60 };
        seen.kinds[block.kind] = (seen.kinds[block.kind] ?? 0) + 1;
        if (days.isOver(day)) break;
        if (block.kind === 'card') for (const point of block.points) (seen.cards[step.id] ??= new Set()).add(point);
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
          const goesOn = count % 4 !== 3 || plan.longEnough(step, progress);
          next = days.decided(day, course, progress, goesOn, now);
          if (goesOn) seen.taught[step.id] = store.sessionsOn(progress, step.id);
        }
        ({ day, progress } = days.onward(next.day, course, next.progress, now));
        if (!need(day.blocks.length < 40, 'the session does not end')) break;
      }
      const { blocks } = day;
      // What was earned with the instrument never turns into "left out", and one session brings back one thing at most.
      need(earned.every((id) => !store.isLeftOut(progress, id)), `a finished step is left out after the session: ${earned.filter((id) => store.isLeftOut(progress, id))}`);
      need(blocks.filter((b) => b.kind === 'check' && (b.items || b.leftOut)).length <= 1, `two things come back in one session: ${blocks.filter((b) => b.kind === 'check').map((b) => `${b.step} ${b.items ?? 'all'}`).join(', ')}`);
      need(used === LONG && blocks.slice(0, -1).every((b) => b.kind !== 'end'), `lasted ${used} minutes: ${blocks.map((b) => `${b.kind} ${b.minutes}`).join(', ')}`);
      need(blocks.at(-1).kind === 'end', 'no end');
      // The exercise and the hard bars are never the same bars, and the pair of a rare chord does not come back.
      const loop = blocks.flatMap((b) => (b.kind === 'drill' ? steps.find((s) => s.id === b.step).drills[b.form] : [])).find((d) => d.kind === 'loop');
      const spot = blocks.find((b) => b.kind === 'spot');
      if (loop && spot) { const entry = steps.find((s) => s.id === spot.step).songs[spot.nth]; const { a, b } = pieces.hardBars(songs.get(entry.id), entry); need(entry.id !== loop.song.id || entry.view !== loop.song.view || loop.within[0] > b + 1 || loop.within[1] < a + 1, `the exercise and the hard bars are the same bars of ${entry.id}`); }
      need(progress.sessions.at(-1)?.minutes === LONG, 'the session was not written down with its minutes');
      const music = blocks.filter((b) => ['song', 'other', 'spot', 'liked', 'old', 'line'].includes(b.kind)).reduce((sum, b) => sum + b.minutes, 0);
      // The session at the piano is shorter. Questions about two steps leave less, and so do two or three cards on the first evening of a step.
      const questions = blocks.filter((b) => b.kind === 'check' || b.kind === 'enough').length;
      need(music >= (!piano ? 7 : questions > 1 ? 5 : questions && blocks.some((b) => b.kind === 'card' && b.points.length > 1) ? 6 : 7), `only ${music} minutes of music: ${blocks.map((b) => `${b.kind} ${b.minutes}`).join(', ')}`);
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
    const left = plan.road(steps, now).filter((step) => !progress.done[step.id]);
    need(player.unfinished || !left.length, `not finished after ${count} sessions: ${left.map((s) => s.id)}`);
    need(!Object.values(progress.gaps).length || player.unfinished || left.length === 0, 'gaps are left');
    for (const [id, sessions] of Object.entries(seen.taught)) {
      const step = steps.find((s) => s.id === id);
      need((seen.cards[id]?.size ?? 0) === step.points.length, `only ${seen.cards[id]?.size ?? 0} of ${step.points.length} cards of ${id} came in ${sessions} sessions`);
    }
    console.log(`${called}: ${count} sessions, ${left.length ? `${left.length} steps left` : 'all steps done'}, ${Object.entries(seen.kinds).map(([kind, times]) => `${kind} ${times}`).join(', ')}`);
    if (player.show) console.log(`   sessions for each step: ${steps.map((s, n) => (seen.taught[s.id] ? `${n + 1}: ${seen.taught[s.id]} of ${s.sessions}` : '')).filter(Boolean).join(', ')}`);
    // Nothing is left to learn: the sessions go on with songs.
    if (!left.length) for (const length of ['long', 'short']) { const after = plan.planSession(steps, list, progress, now + 2 * DAY, length, instrument); after.forEach(checkBlock); need(after.reduce((sum, b) => sum + b.minutes, 0) === (length === 'long' ? LONG : 5), `after the last step a ${length} session has a strange length`); }
    return { count, seen, progress };
  }

  return { checkBlock, walk };
}

const guitar = { instrument: 'guitar', steps, songs: library.songs };
const piano = { instrument: 'piano', steps: pianoSteps, songs: pianoLibrary };

const YULE = Date.UTC(2026, 11, 23, 18);
const SPRING = Date.UTC(2027, 2, 1, 18);
const show = process.argv.includes('--sessions');
const keep = process.argv.includes('--keep') ? process.argv[process.argv.indexOf('--keep') + 1] : '';
if (keep) fs.mkdirSync(keep, { recursive: true });
const { walk } = walkerOf(guitar);
const fresh = walk({ name: 'from nothing, in spring', start: 'nothing', knows: 0, pace: 1.6, from: SPRING, every: 2.4, limit: 300, show, keep });
for (const step of steps.filter((s) => fresh.seen.taught[s.id])) step.drills.forEach((drill, i) => need(step.sessions < 7 || fresh.seen.forms.has(`${step.id} ${i}`), `the exercise "${drill.name}" of ${step.id} never came`));
// A step is played with different songs: nobody should hear the same one every evening.
for (const step of steps.filter((s) => fresh.seen.taught[s.id])) {
  for (const [kind, list] of [['song', plan.mainSongs(step)], ['other', plan.otherSongs(step)]]) {
    const played = fresh.seen.songs[`${step.id} ${kind}`] ?? [];
    const stuck = played.some((id, i) => i >= 3 && played.slice(i - 3, i).every((other) => other === id));
    const finished = (entry) => (store.lastOf(fresh.progress.tempos[pieces.goalKey(songs.get(entry.id), entry)]) ?? 0) >= entry.tempos.at(-1);
    need(!stuck || list.filter((entry) => !finished(entry)).length < 2, `${step.id}: the same song came more than three times in a row: ${played.join(' ')}`);
  }
}
// The song a step is built around comes in it, and a step about a strum has the strum in its songs, also for slow hands.
const STRUMS = steps.filter((step) => !step.chords.length && step.drills[0].kind === 'strum' && step.songs[0].view === 'chords');
need(STRUMS.length >= 3, 'the steps about a strum');
const twenty = { ...store.noProgress(), changes: Object.fromEntries([...taught].flatMap((a) => [...taught].map((b) => [store.pairName(a, b), [{ n: 20, at: 1 }]]))) };
for (const step of STRUMS) for (const now of [YULE, SPRING]) {
  const entry = plan.songToday(step, plan.mainSongs(step), library.songs, twenty, now);
  const song = songs.get(entry.id);
  where = `step ${steps.indexOf(step) + 1} (${step.id})`;
  need(pieces.rungToday(song, entry, false, twenty) === strum.rungsTo(song.beats, entry.strum).length - 1, `with 20 changes ${song.title} does not begin with the strum of the step`);
  need(pieces.tempoToday(song, entry, entry.strum, twenty) <= 66, `with 20 changes ${song.title} begins too fast`);
}
const strums = (walked) => { for (const step of STRUMS.filter((s) => walked.seen.taught[s.id])) { const list = walked.seen.strums[step.id] ?? []; need(list.filter(Boolean).length * 2 >= list.length, `${step.id}: only ${list.filter(Boolean).length} of ${list.length} songs had the strum of the step`); } };
where = 'from nothing, in spring';
strums(fresh);
for (const step of steps.filter((s) => fresh.seen.taught[s.id])) for (const [kind, list] of [['song', plan.mainSongs(step)], ['other', plan.otherSongs(step)]]) need(!fresh.seen.songs[`${step.id} ${kind}`] || fresh.seen.songs[`${step.id} ${kind}`].includes(list[0].id), `${songs.get(list[0].id).title} never came in ${step.id}`);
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

// The first evening of someone who plays: the song of the evening is not the one they have just played.
where = 'the chord boxes';
{
  // The notes of every box are the notes of its name, with the root at the bottom. Two easy ones have another note there.
  const LOWEST = { 'D6/9': 4, 'G small': 7 };
  const LETTERS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const KINDS = { '': [0, 4, 7], m: [0, 3, 7], 5: [0, 7], 6: [0, 4, 7, 9], '6/9': [0, 2, 4, 7, 9], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], sus2: [0, 2, 7], sus4: [0, 5, 7], '7sus4': [0, 5, 7, 10], add9: [0, 2, 4, 7] };
  const OPEN = [0, 4, 11, 7, 2, 9, 4];
  for (const [name, shape] of Object.entries(library.shapes)) {
    const [, letter, sign, kind] = name.split(' ')[0].match(/^([A-G])([#b]?)(.*)$/);
    if (!need(KINDS[kind], `${name}: the test does not know "${kind}"`)) continue;
    const root = LETTERS[letter] + (sign === '#' ? 1 : sign === 'b' ? -1 : 0);
    const sounding = [6, 5, 4, 3, 2, 1].filter((string) => shape[string] && shape[string] !== 'x').map((string) => (OPEN[string] + shape[string][0] - root + 24) % 12);
    need(sounding.every((note) => KINDS[kind].includes(note)), `${name} holds a note that is not in the chord: ${sounding}`);
    // Only the fifth may be left out.
    need(KINDS[kind].every((note) => note === 7 || sounding.includes(note)), `${name} has a note too few: ${sounding}`);
    need(sounding[0] === (LOWEST[name] ?? 0), `the lowest string of ${name} is not its root`);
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
  need([4, 5, 6, 7, 9, 12].map(strum.secondChordAt).join(' ') === '2 3 3 4 6 6', 'the second chord of a bar begins in the middle of a group');
  need(plan.stillFinding(steps[3], progress) && !plan.stillFinding(steps[3], { ...progress, start: 'found' }), 'the checks that look for the place go on, or they do not');
}

// ---------- the same at the piano ----------

if (keep) fs.mkdirSync(`${keep}-piano`, { recursive: true });
if (piano.steps.length) {
  const { walk: play } = walkerOf(piano);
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
  for (const start of ['nothing', 'finding']) {
    const slow = play({ name: `every 14 days, ${start}`, start, knows: start === 'nothing' ? 0 : 5, pace: 1.6, from: SPRING, every: 14, limit: 400 });
    need(slow.count < begun.count * 1.15, `${slow.count} sessions, ${begun.count} without the long pauses`);
  }
  // The first evening of someone who plays already: Jingle Bells to warm up and in the check, so the song after it is another one, or at least not its first bars.
  where = 'piano, the first evening of someone who plays';
  const [one, two] = piano.steps;
  const tonight = { ...store.noProgress(), start: 'found', songs: { jb: { at: SPRING, times: 1 } }, checks: { [one.id]: { at: SPRING, yes: [true, true, true, true] }, [two.id]: { at: SPRING, yes: [true, true, false, true] } },
    done: { [one.id]: { at: SPRING, how: 'check' }, [two.id]: { at: SPRING, how: 'nearly' } }, gaps: { [two.id]: { items: [2], left: 3 } } };
  const after = plan.afterAnswers(piano.steps, piano.songs, tonight, SPRING, 9, 2, 'piano').find((b) => b.kind === 'song');
  const chosen = piano.steps.find((s) => s.id === after.step).songs[after.nth];
  need(chosen.id !== 'jb', `after a check with Jingle Bells comes ${chosen.id}, bars ${chosen.bars ?? 'all'}, once more`);
  const both = plan.afterAnswers(piano.steps, piano.songs, { ...tonight, songs: { jb: { at: SPRING, times: 1 }, oj: { at: SPRING, times: 1 } } }, SPRING, 9, 2, 'piano').find((b) => b.kind === 'song');
  const whole = piano.steps.find((s) => s.id === both.step).songs[both.nth];
  need(!whole.bars, `a song that was just played comes back as its bars ${whole.bars}`);
  // The evening after it, with one question of an earlier step still open: again not the first bars of its song.
  const next = plan.planSession(piano.steps, piano.songs, { ...tonight, sessions: [{ at: SPRING, step: '', minutes: 15, long: true }], checks: { ...tonight.checks, [piano.steps[2].id]: { at: SPRING, yes: [] } } }, SPRING + 2 * DAY, 'long', 'piano').find((b) => b.kind === 'song');
  const later = piano.steps.find((s) => s.id === next.step).songs[next.nth];
  need(next.step !== two.id || !later.bars, `an open question of ${next.step} brings back the bars ${later.bars} of ${later.id}`);
  // Once a whole song went through, some bars of it are no song of the day any more.
  const well = { ...store.noProgress(), tempos: Object.fromEntries(two.songs.map((entry) => [pieces.songKey(entry), [{ at: SPRING, n: entry.tempos.at(-1) }]])) };
  for (let i = 0, p = well; i < 8; i++) { const entry = plan.songToday(two, two.songs, piano.songs, p, SPRING + i * DAY); need(!entry.bars, `${entry.id} comes back as the bars ${entry.bars} after the whole of it`); p = plan.turned(p, two, entry); }
} else console.log('piano: there are no steps yet');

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
  for (const broken of ['{', 'null', '{"blocks":[]}', '{"at":1,"index":3,"seconds":null,"blocks":[{"kind":"end"}]}']) { window.localStorage.setItem(key, broken); need(!days.keptDay(course, now) && days.settle(course, clean, now) === clean, `a damaged session does harm: ${broken}`); }
  kept.clear();
}
where = 'a backup';
{
  // A backup: a gap that was closed since stays closed, and no song loses its rounds.
  const step = steps[4].id;
  const now2 = { ...store.noProgress(), done: { [step]: { at: 200, how: 'check' } }, songs: { hn: { at: 200, times: 1 } } };
  const before = { ...store.noProgress(), done: { [step]: { at: 100, how: 'nearly' } }, gaps: { [step]: { items: [0], left: 2 } }, songs: { hn: { at: 100, times: 9 } } };
  for (const both of [store.mergeProgress(now2, before), store.mergeProgress(before, now2)]) need(!both.gaps[step] && both.songs.hn.times === 9 && both.songs.hn.at === 200, 'a backup brings back a closed gap, or a song loses its rounds');
  // Two pairs in one question: both count. In a review the lower number is enough.
  const { items: [{ ask }], tools } = steps[4].check;
  const counted = (ad, de, review) => plan.counted(ask, tools, { changes: { [store.pairName('A', 'D')]: [{ n: ad, at: 5 }], ...(de ? { [store.pairName('D', 'E')]: [{ n: de, at: 5 }] } : {}) } }, 1, review);
  need(counted(40, 31) === true && counted(40, 9) === false && counted(40) === null && counted(24, 21) === false && counted(24, 21, true) === true && counted(24, 19, true) === false, 'the count of two pairs answers the question wrongly');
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
    // A body with bones moves through pictures made by art.mjs; a guitar pair has none and never an invented hand.
    const between = fs.existsSync(tool.BETWEEN) ? fs.readdirSync(tool.BETWEEN).filter((one) => one.replace(/-\d+\.svg$/, '') === name) : [];
    need(move.frames === between.length, `it has ${move.frames} pictures, and ${between.length} are in src/art/between`);
    if (name.startsWith('piano-')) need(move.frames >= 8 && move.frames <= 12, `a piano pair moves through about 8 pictures between its two ends, not ${move.frames - 2}`);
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

console.log(`guitar: ${steps.length} steps, ${taught.size} chords, ${new Set(steps.flatMap((s) => s.songs.map((x) => x.id))).size} songs, ${steps.reduce((sum, s) => sum + s.sessions, 0)} sessions`);
for (const problem of [...new Set(problems)]) console.log(`  ${problem}`);
console.log(problems.length ? `${new Set(problems).size} problems` : 'no problems');
process.exitCode = problems.length ? 1 : 0;
