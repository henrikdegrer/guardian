// Checks the road itself, without a browser. Every step may only ask for chords that were taught by then, every song,
// drawing and place it names must exist, every speed must be reachable, and the sessions must add up. Players that are
// made up then walk the whole road. Run it with: node tools/tests/lessons.mjs [--read] [--sessions] [--keep <folder>]
// With --keep the progress of the first player before every session goes into files, as starting points for the browser.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../app');
const { runnerImport } = await import(pathToFileURL(createRequire(path.join(app, 'package.json')).resolve('vite')).href);
const load = async (file) => (await runnerImport(path.join(app, 'src', file), { configFile: false, root: app, logLevel: 'error' })).module;
const [{ steps }, plan, days, pieces, strum, store] = await Promise.all(['lessons/guitar.ts', 'lessons/plan.ts', 'lessons/day.ts', 'lessons/songs.ts', 'lib/strum.ts', 'lib/progress.ts'].map(load));
const library = JSON.parse(fs.readFileSync(path.join(app, 'src/data/library.json'), 'utf8'));
const songs = new Map(library.songs.map((song) => [song.id, song]));
const course = { steps, songs: library.songs };
const art = new Set(fs.readdirSync(path.join(app, 'src/art')).filter((f) => f.endsWith('.svg')).map((f) => f.slice(0, -4)));
const SKETCHES = ['strings', 'first-tab', 'read-box', 'frets', 'blocks', 'loops', 'capo', 'angle', 'small', 'land', 'covered'];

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

function checkShow(show, taught) {
  if (!show) return;
  const shape = (name) => { need(library.shapes[name], `there is no chord box for ${name}`); need(taught.has(name.split(' ')[0]) || taught.has(name), `shows ${name}, which was not taught yet`); };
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
  const seen = pieces.simplified(song, { part: entry.part, wide: entry.wide });
  const missing = pieces.chordsNeeded(song, entry).filter((chord) => !taught.has(chord));
  need(!missing.length, `${name} needs ${missing.join(', ')}, not taught yet`);
  if (entry.view === 'tune') { need(song.tab?.length, `${name} has no tab`); need(entry.level >= 1 && entry.level <= 5, `${name}: level ${entry.level}`); need(!entry.strum, `${name} has a strum`); }
  else { need(song.chords?.length, `${name} has no chords`); if (entry.strum) { checkMarks(entry.strum, song.beats); need(strum.rungsTo(song.beats, entry.strum).at(-1) === entry.strum, `${name}: the strum has no way up to it`); } }
  for (const [chord, instead] of Object.entries(entry.swap ?? {})) { need(seen.chords.some((bar) => bar.split(' ').includes(chord)), `${name} has no ${chord} to replace`); need(library.shapes[instead], `there is no chord box for ${instead}`); }
  for (const chord of entry.mine ?? []) need(seen.chords.some((bar) => bar.split(' ').includes(chord)), `${name} has no ${chord}`);
  if (entry.first) need(seen.chords.some((bar) => bar.split(' ').length > 1), `${name}: every bar has one chord anyway`);
  const bars = entry.view === 'tune' ? song.tab?.length : seen.chords.length;
  if (entry.loop) need(entry.loop[0] >= 1 && entry.loop[0] <= entry.loop[1] && entry.loop[1] <= bars, `${name} has no bars ${entry.loop}`);
  need(entry.tempos.length > 0 && entry.tempos.every((t, i) => !i || t > entry.tempos[i - 1]), `${name}: the speeds do not rise`);
  if (entry.tempos.length) checkTempos(entry.tempos[0], entry.tempos.at(-1), name, song.beats);
}

function checkExercise(drill, taught, name) {
  const known = (chord) => { need(library.shapes[chord], `there is no chord box for ${chord}`); need(taught.has(chord), `${name} uses ${chord}, which was not taught yet`); };
  if (drill.kind === 'changes') { drill.pairs.flat().forEach(known); need(drill.pairs.length > 0 && drill.target >= 20 && drill.target <= 40, `${name}: a strange goal`); need(new Set(drill.pairs.map((p) => store.pairName(...p))).size === drill.pairs.length, `${name} has a pair twice`); }
  if (drill.kind === 'strum') { checkMarks(drill.marks, drill.beats); (drill.chords ?? []).forEach(known); checkTempos(drill.from, drill.target, name); need(!(drill.chords && drill.string), `${name}: chords and one string`); }
  if (drill.kind === 'strings') drill.chords.forEach(known);
  if (drill.kind === 'tries') checkShow(drill.show, taught);
  if (drill.kind === 'click') checkTempos(drill.tempo, drill.tempo, name);
  if (drill.kind === 'song') { checkSong(drill.song, taught); need(drill.minutes >= 1 && drill.minutes <= 5, `${name} lasts ${drill.minutes} minutes`); }
  if (drill.kind === 'loop') {
    checkSong(drill.song, taught);
    const song = songs.get(drill.song.id);
    const bars = pieces.simplified(song, drill.song)[drill.song.view === 'tune' ? 'tab' : 'chords'].length;
    need(drill.within[0] >= 1 && drill.within[1] <= bars && drill.within[0] + drill.bars - 1 <= drill.within[1], `${name}: ${song.title} has no such bars`);
    checkTempos(drill.from, drill.target, name);
    need((drill.target - drill.from) % 4 === 0, `${name}: steps of 4 do not lead from ${drill.from} to ${drill.target}`);
  }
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
  need(words(task) <= 62, `the task of the check has ${words(task)} words`);
  checkShow(show, taught);
  tools.forEach((tool, i) => checkExercise(tool, taught, `tool ${i + 1} of the check`));
  need(items.length >= 3 && items.length <= 4, `the check has ${items.length} questions`);
  for (const [i, { ask, card, fix }] of items.entries()) {
    need(ask.includes('?'), `not a question: ${ask}`);
    // A question about a number has to find the two chords it asks about, so that the app can answer it from the count.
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

/** Does everything a block points to exist? */
function checkBlock(block) {
  if (!block.step) return;
  const step = steps.find((s) => s.id === block.step);
  if (!need(step, `a block without its step: ${JSON.stringify(block)}`)) return;
  if (block.kind === 'card') need(block.points.length && block.points.every((i) => step.points[i]), `no card ${block.points} in ${step.id}`);
  if (block.kind === 'watch') need(step.mistakes[block.mistake], `no mistake ${block.mistake} in ${step.id}`);
  if (['drill', 'again', 'cold'].includes(block.kind)) need(step.drills[block.form], `no exercise ${block.form} in ${step.id}`);
  if (block.kind === 'check') need(!block.items || block.items.every((i) => step.check.items[i]), `no question ${block.items} in ${step.id}`);
  if (block.nth !== undefined) need(step.songs[block.nth], `no song ${block.nth} in ${step.id}`);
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
    const song = songs.get(entry.id);
    const rungs = strum.rungsTo(song.beats, entry.strum);
    const marks = entry.view === 'chords' ? rungs[pieces.rungToday(song, entry, step.chords.length > 0, progress)] : undefined;
    need(entry.view === 'tune' || marks, `no strum for ${song.title}`);
    const tempo = pieces.tempoToday(song, entry, marks, progress);
    need(tempo >= 40 && tempo <= entry.tempos.at(-1), `${song.title} at ${tempo}`);
    const key = pieces.songKey(entry, marks);
    const times = (progress.songs[entry.id]?.times ?? 0) + 1;
    return { ...progress, tempos: { ...progress.tempos, [key]: store.addScore(progress.tempos[key], tempo, now) }, songs: { ...progress.songs, [entry.id]: { at: now, times } } };
  }
  if (block.kind === 'drill' || block.kind === 'cold') {
    const drill = step.drills[block.form];
    let next = progress;
    if (drill.kind === 'changes') for (const pair of block.pair ? [block.pair] : drill.pairs) next = { ...next, changes: { ...next.changes, [store.pairName(...pair)]: store.addScore(next.changes[store.pairName(...pair)], Math.min(45, best), now) } };
    else if (drill.kind === 'strum' || drill.kind === 'loop') next = plan.drilled(next, step, block.form, Math.min(drill.target, drill.from + 4 * sessions), now);
    else if (drill.kind === 'strings') next = plan.drilled(next, step, block.form, Math.min(5, 1 + sessions), now);
    return next;
  }
  return progress;
}

/** A player who is made up walks the road. `knows` says how many steps they can do already, `pace` how fast they learn. */
function walk(player) {
  where = player.name;
  let progress = { ...store.noProgress(), start: player.start };
  let now = player.from;
  let count = 0;
  const seen = { cards: {}, forms: new Set(), songs: {}, kinds: {}, taught: {} };
  for (; count < player.limit && plan.currentStep(steps, progress, now); count++) {
    if (player.pause?.at === count) now += player.pause.days * DAY;
    if (player.keep) { const step = plan.currentStep(steps, progress, now); fs.writeFileSync(path.join(player.keep, `${String(steps.indexOf(step) + 1).padStart(2, '0')}-${store.sessionsOn(progress, step.id) + 1}.json`), JSON.stringify({ now, progress })); }
    let day = days.begin(course, progress, now, 'long');
    const planned = day.blocks.reduce((sum, b) => sum + b.minutes, 0);
    where = `${player.name}, session ${count + 1}`;
    need(planned === 20, `planned for ${planned} minutes: ${day.blocks.map((b) => `${b.kind} ${b.minutes}`).join(', ')}`);
    let used = 0;
    while (true) {
      const block = days.blockOf(day);
      const step = steps.find((s) => s.id === block.step);
      checkBlock(block);
      need(block.minutes >= (block.kind === 'end' ? 0 : 1) && block.minutes <= 14, `${block.kind} for ${block.minutes} minutes`);
      used += block.minutes;
      day = { ...day, seconds: used * 60 };
      seen.kinds[block.kind] = (seen.kinds[block.kind] ?? 0) + 1;
      if (days.isOver(day)) break;
      if (block.kind === 'card') for (const point of block.points) (seen.cards[step.id] ??= new Set()).add(point);
      if (block.kind === 'drill') seen.forms.add(`${step.id} ${block.form}`);
      if (block.kind === 'song' || block.kind === 'other') (seen.songs[`${step.id} ${block.kind}`] ??= []).push(step.songs[block.nth]?.id);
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
    need(used === 20 && blocks.slice(0, -1).every((b) => b.kind !== 'end'), `lasted ${used} minutes: ${blocks.map((b) => `${b.kind} ${b.minutes}`).join(', ')}`);
    need(blocks.at(-1).kind === 'end', 'no end');
    need(progress.sessions.at(-1)?.minutes === 20, 'the session was not written down with its 20 minutes');
    const music = blocks.filter((b) => ['song', 'other', 'spot', 'liked', 'old'].includes(b.kind)).reduce((sum, b) => sum + b.minutes, 0);
    need(music >= 7, `only ${music} minutes of music: ${blocks.map((b) => `${b.kind} ${b.minutes}`).join(', ')}`);
    const five = plan.planSession(steps, library.songs, progress, now, 'short');
    five.forEach(checkBlock);
    need(five.reduce((sum, b) => sum + b.minutes, 0) === 5, 'a short session is not 5 minutes long');
    if (player.show === count + 1 || player.show === true) console.log(`   ${count + 1}: ${blocks.map((b) => `${b.kind}${b.step ? ` ${steps.findIndex((s) => s.id === b.step) + 1}` : ''}${b.points ? `.${b.points.map((n) => n + 1).join('+')}` : ''}${b.pair ? ` ${b.pair.join('-')}` : ''}${b.items ? (b.review ? ' (still there?)' : ' (the gap again)') : ''} ${b.minutes}'`).join(' · ')}`);
    const kept = store.toProgress(JSON.parse(JSON.stringify(progress)));
    need(JSON.stringify(Object.entries(kept).sort()) === JSON.stringify(Object.entries(progress).sort()), 'the progress changes when it is saved');
    progress = kept;
    now += player.every * DAY;
  }
  where = player.name;
  const left = plan.road(steps, now).filter((step) => !progress.done[step.id]);
  need(player.unfinished || !left.length, `not finished after ${count} sessions: ${left.map((s) => s.id)}`);
  need(!Object.values(progress.gaps).length || player.unfinished || left.length === 0, 'gaps are left');
  for (const [id, sessions] of Object.entries(seen.taught)) {
    const step = steps.find((s) => s.id === id);
    need((seen.cards[id]?.size ?? 0) === step.points.length, `only ${seen.cards[id]?.size ?? 0} of ${step.points.length} cards of ${id} came in ${sessions} sessions`);
  }
  console.log(`${player.name}: ${count} sessions, ${left.length ? `${left.length} steps left` : 'all steps done'}, ${Object.entries(seen.kinds).map(([kind, times]) => `${kind} ${times}`).join(', ')}`);
  if (player.show) console.log(`   sessions for each step: ${steps.map((s, n) => (seen.taught[s.id] ? `${n + 1}: ${seen.taught[s.id]} of ${s.sessions}` : '')).filter(Boolean).join(', ')}`);
  // Nothing is left to learn: the sessions go on with songs.
  if (!left.length) for (const length of ['long', 'short']) { const after = plan.planSession(steps, library.songs, progress, now + 2 * DAY, length); after.forEach(checkBlock); need(after.reduce((sum, b) => sum + b.minutes, 0) === (length === 'long' ? 20 : 5), `after the last step a ${length} session has a strange length`); }
  return { count, seen, progress };
}

const YULE = Date.UTC(2026, 11, 23, 18);
const SPRING = Date.UTC(2027, 2, 1, 18);
const show = process.argv.includes('--sessions');
const keep = process.argv.includes('--keep') ? process.argv[process.argv.indexOf('--keep') + 1] : '';
if (keep) fs.mkdirSync(keep, { recursive: true });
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
const player = walk({ name: 'plays a little, at Christmas', start: 'finding', knows: 7, pace: 2, from: YULE, every: 2.4, limit: 300, pause: { at: 6, days: 14 }, show });
need(player.count < fresh.count, 'someone who plays already needs as long as someone who does not');
walk({ name: 'knows everything', start: 'finding', knows: 16, pace: 9, from: YULE, every: 2.4, limit: 60, show });
walk({ name: 'learns very slowly', start: 'nothing', knows: 0, pace: 0.2, from: YULE, every: 5, limit: 400 });

console.log(`${steps.length} steps, ${taught.size} chords, ${new Set(steps.flatMap((s) => s.songs.map((x) => x.id))).size} songs, ${steps.reduce((sum, s) => sum + s.sessions, 0)} sessions`);
for (const problem of [...new Set(problems)]) console.log(`  ${problem}`);
console.log(problems.length ? `${new Set(problems).size} problems` : 'no problems');
process.exitCode = problems.length ? 1 : 0;
