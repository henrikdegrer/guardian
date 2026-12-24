// Checks the roads of both instruments, without a browser. For the guitar every step may only ask for chords that were
// taught by then, every song, drawing and place it names must exist, and every speed must be reachable (the steps of the
// piano have a test of their own for this, piano-road.mjs). Players that are made up then walk both roads: the sessions must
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
const [{ steps }, { steps: pianoSteps }, { pianoLibrary }, plan, days, pieces, strum, store] = await Promise.all(['lessons/guitar.ts', 'lessons/piano/road.ts', 'lessons/piano/songs.ts', 'lessons/plan.ts', 'lessons/day.ts', 'lessons/songs.ts', 'lib/strum.ts', 'lib/progress.ts'].map(load));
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
  need(step.goal.length <= 160, `the goal has ${step.goal.length} letters`);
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

  /** The chords a picture teaches. */
  const taughtBy = (show) => (!show ? [] : show.sketch === 'read-box' ? ['Em', 'D6/9'] : [...(show.chords ?? []), ...(show.either ?? []), ...(show.halves ? [show.halves] : []), ...(show.strum ?? []).flatMap((bar) => bar.chord ?? [])]).map((name) => name.split(' ')[0]);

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
    const seen = { cards: {}, forms: new Set(), songs: {}, kinds: {}, taught: {}, strums: {} };
    const met = new Set();
    for (; count < player.limit && plan.currentStep(steps, progress, now); count++) {
      if (player.pause?.at === count) now += player.pause.days * DAY;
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
        if (block.kind === 'check') {
          const at = steps.indexOf(step);
          const yes = block.review ? [count % 5 > 0] : block.items ? block.items.map(() => count % 2 === 0) : step.check.items.map((_, q) => at < player.knows && !(at % 3 === 2 && q === 0));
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
      const metNow = new Set([...met, ...metBy(progress)]);
      for (const block of five) { cardsOf(block).forEach((chord) => metNow.add(chord)); checkMet(block, metNow, five.some((b) => b.kind === 'card' && b.step === block.step) ? { ...progress, cards: { ...progress.cards, [block.step]: 1 } } : progress); }
      need(five.reduce((sum, b) => sum + b.minutes, 0) === 5, 'a short session is not 5 minutes long');
      if (player.show === count + 1 || player.show === true) console.log(`   ${count + 1}: ${blocks.map((b) => `${b.kind}${b.step ? ` ${steps.findIndex((s) => s.id === b.step) + 1}` : ''}${b.points ? `.${b.points.map((n) => n + 1).join('+')}` : ''}${b.pair ? ` ${b.pair.join('-')}` : ''}${b.items ? (b.review ? ' (still there?)' : ' (the gap again)') : ''} ${b.minutes}'`).join(' · ')}`);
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
walk({ name: 'knows everything', start: 'finding', knows: 16, pace: 9, from: YULE, every: 2.4, limit: 60, show });
strums(walk({ name: 'learns very slowly', start: 'nothing', knows: 0, pace: 0.2, from: YULE, every: 5, limit: 400 }));
// Someone who always plays every other week is not away, and gets to the end like everybody else.
for (const every of [11, 14]) for (const start of ['nothing', 'finding']) {
  const slow = walk({ name: `every ${every} days, ${start}`, start, knows: start === 'nothing' ? 0 : 5, pace: 1.6, from: SPRING, every, limit: 300 });
  need(slow.count < fresh.count * 1.15, `${slow.count} sessions, ${fresh.count} without the long pauses`);
}

// The first evening of someone who plays: the song of the evening is not the one they have just played.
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
  const used = new Set();
  for (const name of art) {
    const svg = read(`src/art/${name}.svg`);
    need(!/(fill|stroke|stop-color)="#/.test(svg) && !/style="/.test(svg), `${name}.svg has a colour of its own: run node tools/lessons/paint.mjs`);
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
