// Checks the quick questions without a browser. Every question belongs to a card that is there, its page has short and true
// words and one right answer, the answers are kept, the questions of a session are the ones that are due, and they stay
// away on the evenings that have no room for them. The answers change the session as they should: a card that is known is
// left out, one that was missed on two evenings comes back, the new line begins on a missed note, and no session gets
// longer or loses its music.
//   node tools/tests/quiz.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

globalThis.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../app');
const { runnerImport } = await import(pathToFileURL(createRequire(path.join(app, 'package.json')).resolve('vite')).href);
const load = async (file) => (await runnerImport(path.join(app, 'src', file), { configFile: false, root: app, logLevel: 'error' })).module;
const [{ steps }, guitar, { pianoLibrary }, plan, store, days, quiz, things, pages, made, { isBlack }, { shapeOf }, { library }, { TILES, tickToAsk, ticksKept }, { partsToday }, { picking }] = await Promise.all([
  'lessons/piano/road.ts', 'lessons/guitar.ts', 'lessons/piano/songs.ts', 'lessons/plan.ts', 'lib/progress.ts', 'lessons/day.ts', 'lessons/quiz.ts', 'lessons/things.ts', 'lessons/thingPages.ts', 'lessons/piano/made.ts',
  'piano/music/keys.ts', 'music/piece.ts', 'lib/library.ts', 'lessons/tiles.ts', 'lessons/last.ts', 'shell/road.ts',
].map(load));

const problems = [];
let where = '';
const need = (fine, text) => { if (!fine) problems.push(`${where}: ${text}`); return Boolean(fine); };
const words = (text) => text.trim().split(/\s+/).length;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const NOW = Date.UTC(2027, 1, 10, 18);

// ---------- the questions and their cards ----------

/**
 * Only what is read may be asked before its card, never a chord or what a hand does. Nor may a question that does not ask for
 * what the card teaches: everybody sees which of two notes stands higher, and the finger beside this one says nothing about a
 * hand that moves.
 */
const READ = ['note', 'beats', 'rest', 'jump'];
for (const [list, road] of [[things.PIANO, steps], [things.GUITAR, guitar.steps]]) {
  for (const { id, step: at, card, from, ahead } of list) {
    where = id;
    const step = road.find((one) => one.id === at);
    need(step?.points.filter(({ title }) => title === card).length === 1, `there is no card "${card}" in ${at}`);
    need(!from || road.findIndex((one) => one.id === from) > road.indexOf(step), `it is asked from ${from} on, and that is not later than ${at}`);
    if (ahead) {
      need(READ.includes(id.split(' ')[0]) && !from, 'only what is read can be asked before its card');
      need(list.filter((one) => one.card === card && one.step === at && one.ahead).length >= 2, 'two right answers leave a card out, and there is only one question for it');
    }
  }
}
where = 'all questions';
need(new Set(things.THINGS.map(({ id }) => id)).size === things.THINGS.length, 'a name is there twice, so two questions would share their answers');
// Two questions of one kind can come on one evening, and the last page has a row for each.
for (const list of [things.PIANO, things.GUITAR]) {
  const names = list.map(({ id }) => pages.pageOf(id).name);
  need(new Set(names).size === names.length, `two rows of the last page can have the same name: ${names.filter((name, i) => names.indexOf(name) !== i).join(', ')}`);
}

// ---------- the pages: their words and their answers ----------

const OTHER = { piano: /\b(guitar|strings?|frets?|strum\w*|pick|capo|neck|tab)\b/i, guitar: /\bpiano|\bkeys?\b|pedal|bench/i };
/** The app plays and counts. It must never say that it heard or saw the player. */
const PRETENDS = /\b(the app|it|we|i)\s+(hears?|heard|listens?|listened|sees?|saw|notices?|noticed|detects?|recogni[sz]es?)\b/i;
const rhythms = [...new Set(steps.flatMap((step) => step.rhythms ?? []))].map((one) => `rhythm ${one}`);
/** What "Place me again" asks about the ticks. */
const ticks = (instrument) => TILES[instrument].flatMap(({ ask }) => ask ?? []);
const pianoPages = [...things.PIANO.map(({ id }) => id), ...rhythms, ...ticks('piano')];
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** Everything a player can tap that is not right: a key, as many keys as the chord has, a button or a box. */
function wrongTaps({ keys, answers, right, boxes }) {
  if (answers) return answers.filter((text) => text !== right);
  if (boxes) return boxes.slice(1);
  if (!keys?.right) return [];
  const others = range(keys.from, keys.to).filter((key) => !keys.right.includes(key) && !keys.aside?.[key]);
  return others.map((key) => [...keys.right.slice(1), key].sort((a, b) => a - b));
}

for (const id of new Set([...pianoPages, ...things.GUITAR.map((one) => one.id), ...ticks('guitar')])) {
  where = id;
  const page = pages.pageOf(id);
  const { keys, answers, right, rhythms: three, boxes, title, told, help, yes, name } = page;
  need(words(title) <= 6 && title.length <= 40, `the question is too long: "${title}"`);
  need(words(told) <= 6 && words(name) <= 8, `too long: "${told}", "${name}"`);
  const play = keys?.right ? ` Now play ${keys.right.length > 1 ? 'them' : 'it'}.` : '';
  const answersNow = [`${help}${play}`, ...wrongTaps(page).map((tapped) => `${pages.instead(page, tapped)}${help}${play}`)];
  for (const text of answersNow) need(words(text) <= 26, `${words(text)} words after a wrong answer: "${text}"`);
  for (const text of [title, `${told}.`, `Yes, ${yes}.`, name, ...answersNow, ...Object.values(keys?.aside ?? {})]) {
    need(!OTHER[pianoPages.includes(id) ? 'piano' : 'guitar'].test(text), `a word of the other instrument: "${text}"`);
    need(!/[!–—]|\w['’](t|s|re|ll|ve|m)\b|undefined|NaN| {2}/.test(text), `an exclamation mark, a dash, a short form, or a hole: "${text}"`);
    need(!PRETENDS.test(text), `it sounds as if the app had heard something: "${text}"`);
    // Only the card "Two places to know" says what a staff is, and it is left out for whoever knows its notes.
    need(!/\bsta(ff|ves)\b/i.test(text), `a word that the player may never have read: "${text}"`);
  }
  // After "Not A." or "You tapped G7." nobody would know what "it" is. A chord to tap has its name in the title.
  need(!/^It /.test(help) && !(/^Its /.test(help) && answers), `it is not clear what the sentence is about: "${help}"`);
  // One answer is right, and it is there.
  need([answers, keys?.right, three, boxes].filter(Boolean).length === 1, 'the page needs one kind of answer');
  if (answers) need(answers.includes(right) && new Set(answers).size === answers.length && answers.length <= 6, `"${right}" is not one of ${answers}`);
  if (keys) need(!isBlack(keys.from) && !isBlack(keys.to), `the keyboard ends with a black key: ${keys.from} to ${keys.to}`);
  if (keys?.right) {
    const letters = range(keys.from, keys.to).map((key) => key % 12);
    need(keys.right.length > 0 && keys.right.every((key) => key >= keys.from && key <= keys.to), `the keys ${keys.right} are not on the keyboard`);
    // Where only a letter is given, a second key with the same letter would be right as well.
    if (!page.paper && !page.under?.includes('below') && !keys.lit) need(keys.right.every((key) => letters.filter((letter) => letter === key % 12).length === 1), 'a letter stands twice on the keyboard, so two answers are right');
    need(Object.keys(keys.aside ?? {}).every((key) => !keys.right.includes(Number(key))), 'a right key counts as no answer');
  }
  if (three) {
    const beats = three.map((one) => made.rhythmOf(one).flat().reduce((sum, long) => sum + long, 0));
    need(three.length === 3 && new Set(three.map(pages.strokesOf)).size === 3 && new Set(beats).size === 1, `three rhythms that differ and are equally long: ${three.join(' ; ')}`);
  }
  if (boxes) need(boxes.length === 3 && new Set(boxes).size === 3 && boxes.every((one) => shapeOf(one)), `three boxes: ${boxes}`);
}

// ---------- the pages: what is right ----------

// questions.json has every question with its card, its words and its right answer, as somebody has compared them with the plan
// and with the notes. The pages work out what is right by themselves, so nothing else would notice when all of it is wrong
// together. A question that changes on purpose changes its line there as well.
{
  const list = JSON.parse(fs.readFileSync(new URL('questions.json', import.meta.url), 'utf8'));
  const keyOf = (key) => `${made.nameOf(key)}${Math.floor(key / 12) - 1}`;
  const said = (id) => { const { title, right, boxes, keys, told, help } = pages.pageOf(id); return [title, right ?? boxes?.[0] ?? keys.right.map(keyOf).join(' '), told, help]; };
  where = 'the list of the questions';
  need(same(list.things.map(([id]) => id), things.THINGS.map(({ id }) => id)), 'questions.json has other questions than the app, or in another order');
  for (const [id, step, card, from, ahead, ...text] of list.things) {
    where = id;
    const thing = things.THINGS.find((one) => one.id === id);
    if (!thing) continue;
    need(same([thing.step, thing.card, thing.from ?? '', thing.ahead ? 'ahead' : ''], [step, card, from, ahead]), `it belongs to ${JSON.stringify(thing)}, and not to ${JSON.stringify([step, card, from, ahead])}`);
    need(same(said(id), text), `the page has ${JSON.stringify(said(id))}, and not ${JSON.stringify(text)}`);
  }
  for (const [id, ...text] of list.chords) { where = id; need(same(said(id), text), `the page has ${JSON.stringify(said(id))}, and not ${JSON.stringify(text)}`); }
  where = 'the questions of the ticks';
  const asked = Object.entries(TILES).flatMap(([instrument, tiles]) => tiles.map(({ name, ask }) => [instrument, name, ask ?? '']));
  need(same(asked, list.ticks), `they are ${JSON.stringify(asked)}`);
}

// ---------- the pages: is it true? ----------

// What is right is worked out from the app's own notes and chords. What the sentences say about them is compared here.
const cardIn = (road, step, title) => road.find(({ id }) => id === step).points.find((point) => point.title === title);
where = 'what the sentences say about the keys';
const black = (...keys) => keys.every(isBlack);
need(black(61, 63) && ![59, 60, 62, 64, 65].some(isBlack), 'C and D and the two black keys');
need(black(54, 56, 58) && ![52, 53, 55, 57, 59, 60].some(isBlack), 'G, A and B and the three black keys');
for (const [key, finger] of cardIn(steps, 'both-hands', 'Where the left hand lives').show.keys.l) {
  const id = `left ${made.nameOf(key)}`;
  if (things.PIANO.some((one) => one.id === id)) need(pages.pageOf(id).right === String(finger), `${id} is finger ${finger} on its card`);
}
where = 'what the sentences say about the notes';
// Whoever reads the clef of the right hand takes a low note for another one. So what can be asked before the card about the other clef says first that it is one.
for (const { id, ahead } of things.PIANO) if (ahead && pages.pageOf(id).keys?.hand === 'l') need(/^This is the clef of the left hand\. /.test(pages.pageOf(id).help), `${id} comes before its card, and it does not say that the clef is another one: "${pages.pageOf(id).help}"`);
/** The five lines of the upper staff, as keys. */
const LINES = [64, 67, 71, 74, 77];
for (const { id } of things.PIANO.filter(({ id }) => /^(way|jump) /.test(id))) {
  const { help, paper } = pages.pageOf(id);
  const [first, then] = paper.music.bars[0].right.map((step) => step.keys[0]);
  if (/^From a line to the space/.test(help)) need(LINES.includes(first) && !LINES.includes(then), `${id}: "${help}"`);
  if (/^From a line to the next line/.test(help)) need(LINES.includes(first) && LINES.includes(then), `${id}: "${help}"`);
  if (/the same space/.test(help)) need(first === then && !LINES.includes(first), `${id}: "${help}"`);
  if (/above/.test(help)) need(then > first, `${id}: "${help}"`);
  if (/below/.test(help)) need(then < first, `${id}: "${help}"`);
}
const { text: lengths } = cardIn(steps, 'read-by-step', 'How long a note lasts');
need(/filled note with a stem, .*: one beat\. Hollow, with a stem: two\. Hollow, without a stem: four\. With a flag, .*: half a beat\. A dot adds half/.test(lengths), `the card about the length of notes says something else now: ${lengths}`);
const { text: silence } = cardIn(steps, 'read-by-step', 'Signs for silence');
need(/wavy sign lasts one beat\. A block on a line: two\. A block that hangs from a line: the whole bar/.test(silence) && /block on a line is two beats.*hangs from a line is the whole bar/.test(pages.pageOf('rest 2').help), `the card about silence and the answer do not say the same: ${silence} ${pages.pageOf('rest 2').help}`);
{
  // The tune of this bar has a C of its own, on another beat than the chord.
  const { title, paper, right } = pages.pageOf('change oj 9');
  const chord = paper.music.bars[0].chords.at(-1);
  need(paper.music.bars[0].right.some(({ keys: [key], at }) => made.nameOf(key) === chord.name && at !== chord.at) && right === String(chord.at + 1) && title.includes(`chord ${chord.name}`), `the note ${chord.name} is on another beat than the chord, and the question does not say which one it means: "${title}"`);
}
need(pages.pageOf('time 3').right === '3' && pages.pageOf('begins bon').right === '3', 'the songs in three beats');
{
  // “In each bar” is said of every bar on the page. A note before bar 1 would be one with a single beat, and it is the picture of the other question.
  const [each, begins] = ['time 3', 'begins bon'].map((id) => pages.pageOf(id).paper.music);
  const { tune } = pianoLibrary.find(({ id }) => id === 'bon').piano;
  need(!each.pickup && begins.pickup && each.bars.length === 1 && each.bars[0].beats === 3 && same(each.bars[0].right.map(({ keys }) => keys), tune[1].map(({ keys }) => keys)), `the question about the beats in each bar does not show bar 2 of My Bonnie alone: ${each.pickup ? 'there is a note before it, and ' : ''}the keys are ${each.bars.map(({ right }) => right.map(({ keys }) => keys).join(' ')).join(' | ')}`);
}
where = 'what the sentences say about the chords of the left hand';
{
  /** The key under each finger, by its name. */
  const under = (chord) => Object.fromEntries(made.shapeFor(chord, 'l', 2).map(([key, finger]) => [finger, made.nameOf(key)]));
  need(same(under('F'), { 1: 'A', 2: 'F' }) && same(under('G7'), { 1: 'G', 2: 'F' }), `the fingers of F and G7: ${['F', 'G7'].map((one) => JSON.stringify(under(one)))}`);
  // "Which finger stays?" is asked only where one stays. The cards say of C and F that finger 2 lies over its key.
  for (const { id } of things.PIANO.filter(({ id }) => id.startsWith('stays '))) {
    const [first, then] = id.split(' ').slice(1);
    const { stay } = made.wayAtPiano(made.shapeFor(first, 'l', 2), made.shapeFor(then, 'l', 2));
    need(stay.length === 1 && pages.pageOf(id).right === `Finger ${stay[0]}`, `${id}: ${stay.length} fingers stay, and the question says that one does`);
  }
}
where = 'what the sentences say about the boxes';
/** The frets of a shape from the thickest string to the thinnest: "x" is silent. */
const fretsOf = (shape) => [6, 5, 4, 3, 2, 1].map((string) => (shape[string] === 'x' ? 'x' : shape[string][0]));
const box = (chord) => fretsOf(shapeOf(chord));
/** Are these the frets of the other chord, with only this string changed? */
const but = (frets, other, string, fret) => frets[6 - string] === fret && box(other)[6 - string] !== fret && box(other).every((n, i) => i === 6 - string || n === frets[i]);
const TRUE = {
  Em: (b) => same(b.filter((fret) => fret > 0), [2, 2]), E: (b) => but(b, 'Em', 3, 1), A: (b) => same(b.slice(2, 5), [2, 2, 2]), D: (b) => same(b.slice(3), [2, 3, 2]), D7: (b) => same(b.slice(3), [2, 1, 2]),
  G: (b) => same(b.slice(0, 2), [3, 2]), Am: (b) => same(b.slice(2, 5), box('E').slice(1, 4)), C: (b) => b[1] === 3, Fmaj7: (b) => same(b.slice(2, 5), [3, 2, 1]),
  E7: (b) => but(b, 'E', 4, 0), A7: (b) => same(b.slice(2, 5), [2, 0, 2]), Dm: (b) => but(b, 'D', 1, 1),
};
// Some chords can be fingered in more than one way, and the player sees the box of the chosen one. The sentence is true for all of them.
const ways = guitar.steps.flatMap((step) => step.points).flatMap(({ show }) => show?.either ?? []);
for (const { id } of things.GUITAR.filter(({ id }) => id.startsWith('box '))) {
  const chord = id.slice(4);
  for (const shape of [shapeOf(chord), ...ways.filter((name) => name.split(' ')[0] === chord).map((name) => library.shapes[name])]) need(TRUE[chord]?.(fretsOf(shape)), `"${pages.pageOf(id).help}", and the box has ${fretsOf(shape).join(' ')}`);
}

// ---------- the answers are kept ----------

where = 'the answers that are kept';
const none = store.noProgress();
need(same(none.quiz, {}) && same(store.toProgress({}).quiz, {}) && same(store.toProgress({ quiz: 7 }).quiz, {}), 'what an older version stored, or something damaged, gives no empty list');
const damaged = store.toProgress({ quiz: { a: 'x', b: [{ at: 'x', n: 1 }, { at: 5, n: 1 }], c: [null, { at: 7, n: -1 }] } }).quiz;
need(same(damaged, { b: [{ at: 5, n: 1 }], c: [{ at: 7, n: -1 }] }), `damaged answers stay: ${JSON.stringify(damaged)}`);
const one = store.told(none, 'note 65', 1, 5);
const two = store.told(one, 'note 65', 0, 9 * DAY);
need(same(two.quiz, { 'note 65': [{ at: 5, n: 1 }, { at: 9 * DAY, n: 0 }] }) && same(none.quiz, {}), 'an answer is not added to the ones before it');
need(same(store.mergeProgress(one, two).quiz, two.quiz) && same(store.mergeProgress(two, one).quiz, two.quiz), 'two copies put together lose an answer or have it twice');
need(store.told({ ...none, quiz: { a: Array.from({ length: 60 }, (_, at) => ({ at, n: 1 })) } }, 'a', 0, 99).quiz.a.length === 60, 'a list grows without an end');

// ---------- which questions are due ----------

/** A player at a step of the piano, with everything before it done by lessons and so many of its cards shown. The last session was two days ago. */
const at = (step, cards, more = {}) => {
  const before = steps.slice(0, steps.findIndex(({ id }) => id === step)).filter(({ winter }) => !winter);
  return {
    ...none, start: 'nothing', done: Object.fromEntries(before.map(({ id }) => [id, { at: NOW - 2 * DAY, how: 'lesson' }])), cards: { ...Object.fromEntries(before.map(({ id, points }) => [id, points.length])), [step]: cards },
    sessions: [5, 3, 2].map((days) => ({ at: NOW - days * DAY, step, minutes: 15, long: true })), ...more,
  };
};
/** Answers by the days since they were given: { 'note 64': [[3, 0], [1, 1]] } was missed three days ago and right yesterday. */
const given = (list) => Object.fromEntries(Object.entries(list).map(([id, all]) => [id, all.map(([days, n]) => ({ at: NOW - days * DAY, n }))]));
/** Everything was right three days ago but for these, so nothing else is due. About the things in `open` nothing was ever asked. */
const only = (list, open = []) => ({ ...given(Object.fromEntries(things.PIANO.filter(({ id }) => !open.includes(id)).map(({ id }) => [id, [[3, 1]]]))), ...given(list) });
const placeOf = (step, title) => steps.find(({ id }) => id === step).points.findIndex((point) => point.title === title);
const RHYTHM = '2 2 | 4';
const asks = (p, rhythm) => quiz.asksTonight(steps, steps.find(({ id }) => p.cards[id] !== undefined && !p.done[id]), p, NOW, rhythm);
const ids = (list) => list.map(({ id }) => id).join();
const STEP = 'both-hands';

where = 'which questions are due';
need(asks(at(STEP, 3)).length === 3, `after three evenings without a question ${asks(at(STEP, 3)).length} are due`);
need(!asks(at(STEP, 3, { quiz: only({}) })).length && !asks(at(STEP, 3, { quiz: only({ 'note 64': [[2, 0]] }) })).length, 'nothing is due, or only one thing, and questions come all the same');
{
  const asked = asks(at(STEP, 3, { quiz: only({ 'note 64': [[2, 0]], 'left F': [[1, 0]], 'way up': [[1.5, 0]], 'beats 4': [[3, 0]] }) }));
  need(ids(asked) === 'left F,way up,note 64' && asked.every(({ why }) => why === 'missed'), `what was missed last comes first, and two kinds before a second one: ${JSON.stringify(asked)}`);
  const mixed = asks(at(STEP, 3, { quiz: only({ 'note 64': [[2, 0]], 'left F': [[1, 0]], 'way up': [[1.5, 0]], 'finger 3': [[9, 1]] }, ['left C']) }));
  need(ids(mixed) === 'left F,way up,left C', `two that were missed, and then a new one: ${JSON.stringify(mixed)}`);
  const easy = asks(at(STEP, 3, { quiz: only({ 'note 64': [[2, 0]], 'finger 3': [[9, 1]] }, ['left C']) }));
  need(ids(easy) === 'finger 3,note 64,left C' && easy.map(({ why }) => why).join() === 'again,missed,new', `the easy one stands first: ${JSON.stringify(easy)}`);
  const rested = asks(at(STEP, 3, { quiz: only({ 'finger 3': [[8, 1]], 'way up': [[10, 1]], 'beats 4': [[9, 1]], 'note 62': [[12, 1]] }) }));
  need(ids(rested) === 'note 62,way up,beats 4' && rested.every(({ why }) => why === 'again'), `of what has rested the oldest comes first: ${JSON.stringify(rested)}`);
}
where = 'how long a thing rests';
const due = (list, id) => asks(at(STEP, 3, { quiz: only({ 'finger 2': [[2, 0]], ...list }) })).some((one) => one.id === id);
need(due({ 'note 64': [[1, 0]] }, 'note 64') && due({ 'note 64': [[0.6, 0]] }, 'note 64') && !due({ 'note 64': [[0.3, 0]] }, 'note 64'), 'what was missed comes the next evening, not on the same one');
need(!due({ 'key D': [[6, 1]] }, 'key D') && due({ 'key D': [[6.6, 1]] }, 'key D'), 'after one right answer it rests a week, and the hour of the day does not matter');
need(!due({ 'key D': [[30, 1], [20, 1]] }, 'key D') && due({ 'key D': [[30, 1], [21, 1]] }, 'key D'), 'after two it rests three weeks');
need(!due({ 'key D': [[90, 1], [80, 1], [55, 1]] }, 'key D') && due({ 'key D': [[90, 1], [80, 1], [56, 1]] }, 'key D'), 'after three it rests eight weeks');
need(!due({ 'key D': [[400, 1], [380, 1], [350, 1], [290, 1]] }, 'key D'), 'what was right four times in a row is asked again');
need(due({ 'key D': [[90, 1], [80, 0], [7, 1]] }, 'key D'), 'a miss does not begin the row anew');
need(!due({ 'note 64': [[7, 0], [5, 0], [2, 0]] }, 'note 64') && due({ 'note 64': [[20, 0], [18, 0], [14, 0]] }, 'note 64'), 'missed three times in a row it rests two weeks');
{
  const missed = (times, last) => Array.from({ length: times }, (_, i) => [last + 10 * (times - 1 - i), 0]);
  need(!due({ 'note 64': missed(6, 50) }, 'note 64') && due({ 'note 64': missed(6, 56) }, 'note 64'), 'missed six times in a row it rests eight weeks');
  need(!due({ 'note 64': missed(9, 300) }, 'note 64'), 'missed nine times in a row it is asked again');
  // The new line can begin on a note that rests. One more miss there is the fourth or the seventh, and the rest goes on from the third or the sixth.
  const line = (times, last) => [...missed(times, last), [1, 0]];
  need(!due({ 'note 64': line(3, 3) }, 'note 64') && !due({ 'note 64': line(3, 13) }, 'note 64') && due({ 'note 64': line(3, 14) }, 'note 64'), 'a miss at the new line ends the rest of two weeks');
  need(!due({ 'note 64': line(6, 50) }, 'note 64') && due({ 'note 64': line(6, 56) }, 'note 64'), 'a miss at the new line ends the rest of eight weeks');
}
need(!due({ 'note 64': [[2, 1], [2 - 1 / 24, 0]] }, 'note 64'), 'the second answer of an evening counts');
need(due({ 'key D': [[7, 1], [-3, 0]] }, 'key D') && !due({ 'key D': [[6, 1], [-3, 0]] }, 'key D'), 'an answer from a day that lies ahead counts');

where = 'a card about which nothing was asked';
{
  const lower = placeOf(STEP, 'The lower staff');
  const about = (...cards) => things.PIANO.filter(({ card }) => cards.includes(card)).map(({ id }) => id);
  const missed = { 'finger 2': [[2, 0]] };
  need(ids(asks(at(STEP, lower + 1, { quiz: only(missed, about('The lower staff', 'Where the left hand lives')) }))) === 'finger 2,note 48,left C', 'the newest card does not come first, or of the left hand not one of the two fingers that the first songs need');
  need(!asks(at(STEP, lower, { quiz: only(missed, about('The lower staff')) })).some(({ why }) => why === 'new'), 'a card that was not shown yet is asked as one that was');
  need(asks(at(STEP, lower + 1, { quiz: only({ ...missed, 'note 48': [[9, -1]] }) })).some(({ id, why }) => id === 'note 48' && why === 'new'), 'what was not known before its card is not asked again after it');
  // The notes of the higher place come with the step that needs them. And who is further on is not asked about old cards any more.
  const high = (step) => asks(at(step, 1, { quiz: only(missed, ['note 69']) })).some(({ id }) => id === 'note 69');
  need(!high('two-whole-songs') && high('connected-notes') && high('f-chord') && !high('three-beats'), 'a note is asked before the step that needs it, or more than three steps later');
}

where = 'a step that was left out';
{
  const p = at(STEP, 1, { quiz: only({ 'finger 2': [[2, 0]] }, ['way up', 'way same', 'way down']) });
  const { 'read-by-step': _, ...cards } = p.cards;
  need(ids(asks({ ...p, cards, done: { ...p.done, 'read-by-step': { at: NOW - 9 * DAY, how: 'skipped' } } })) === 'finger 2,way up,way same', 'nobody asks what it would have taught');
}

where = 'the very first question';
need(!quiz.wasAsked({ ...none, quiz: given({ [`card ${STEP} The lower staff`]: [[1, 1]], 'note 60': [[1, 0]], 'line r': [[1, 1]] }) }) && quiz.wasAsked({ ...none, quiz: given({ 'key C': [[1, 0]] }) }), 'a card that was shown or a line that was read counts as a quick question');

where = 'a look ahead';
{
  const next = (quizzes, cards = 1, asked) => quiz.nextAhead(steps, steps.find(({ id }) => id === 'read-by-step'), at('read-by-step', cards, { quiz: given(quizzes) }), NOW, asked);
  need(next({}) === 'beats 2' && next({}, 0) === 'note 60' && next({}, 1, ['beats 2']) === 'beats 1.5', 'it is not the first card of the road that is still to come');
  need(next({ 'beats 2': [[9, 1]] }) === 'beats 1.5' && next({ 'beats 2': [[9, 1]], 'beats 1.5': [[8, 1]] }) === 'rest 1', 'what was right is not passed over');
  need(next({ 'beats 2': [[7, -1]] }) === 'rest 1' && next({ 'beats 2': [[6, -1]] }) === undefined, 'after one that was not known the next look ahead waits a week, and its card is passed over');
  need(next({ 'beats 2': [[2, -1]], 'note 60': [[5, 1]], 'note 67': [[4, 1]] }) === 'rest 1', 'who knows most of it waits a week as well');
  need(next({ 'beats 2': [[2, -1]], 'note 60': [[5, 1]], 'note 67': [[4, 1]], 'card read-by-step Two places to know': [[6, 1]] }) === undefined, 'what was asked after its card counts as a look ahead');
  need(next(Object.fromEntries(things.PIANO.filter(({ step, ahead }) => ahead && step !== 'read-jumps').map(({ id }) => [id, [[5, 1]]]))) === undefined, 'it looks further ahead than two steps');
  const alone = asks(at('read-by-step', 1, { quiz: only({}, ['beats 2', 'beats 1.5']) }));
  need(ids(alone) === 'beats 2,beats 1.5' && alone.every(({ why }) => why === 'ahead'), `when nothing else is due there are two of them: ${JSON.stringify(alone)}`);
  // One that was known brings one more, up to five. One that was not known ends them for this evening, and no other question.
  const after = (asked, nth, yes) => { const p = at('read-by-step', 1, { quiz: given(Object.fromEntries(asked.slice(0, nth + 1).map(({ id }, i) => [id, [[0, i < nth || yes ? 1 : -1]]]))) }); return ids(quiz.asksAfter(steps, steps.find(({ id }) => id === 'read-by-step'), p, NOW, asked, nth, yes)); };
  need(after(alone, 0, false) === 'beats 2', `after a look ahead that was not known the questions are ${after(alone, 0, false)}`);
  need(after(alone, 0, true) === 'beats 2,beats 1.5' && after(alone, 1, true) === 'beats 2,beats 1.5,rest 1', `after one that was known they are ${after(alone, 0, true)}, and after two ${after(alone, 1, true)}`);
  const long = ['beats 2', 'beats 1.5', 'rest 1', 'rest 2', 'note 48'].map((id) => ({ id, why: 'ahead' }));
  need(after(long, 3, true) === ids(long) && after(long, 4, true) === ids(long) && long.length === quiz.LONGEST, 'there are more than five of them');
  need(after([{ id: 'finger 2', why: 'missed' }, ...alone], 0, false) === 'finger 2,beats 2,beats 1.5' && after([alone[0], { id: 'way up', why: 'new' }], 0, false) === 'beats 2,way up', 'something else that was missed ends the looks ahead, or one of these ends the other questions');
  const quizzes = only({ 'finger 2': [[2, 0]] }, ['jump E4 G4', 'jump C5 G4']);
  const [before, near] = [3, 2].map((far) => steps[steps.findIndex(({ id }) => id === 'read-jumps') - far]);
  need(!asks(at(before.id, before.points.length, { quiz: quizzes })).length, 'it looks further ahead than two steps');
  const both = at(near.id, near.points.length, { quiz: quizzes });
  need(ids(asks(both)) === 'finger 2,jump E4 G4', `a look ahead beside something that was missed: ${JSON.stringify(asks(both))}`);
  need(!asks({ ...both, sessions: [{ ...both.sessions[0], at: NOW - 9 * DAY }] }, RHYTHM).some(({ why }) => why === 'ahead'), 'a look ahead comes on an evening with the rhythm of the echo');
}

where = 'the rhythm of the echo';
{
  const beat = `rhythm ${RHYTHM}`;
  const heard = (quizzes, first = 20) => { const p = at(STEP, 3, { quiz: only({ 'finger 2': [[2, 0]], ...quizzes }) }); return asks({ ...p, sessions: [{ ...p.sessions[0], at: NOW - first * DAY }, ...p.sessions.slice(1)] }, RHYTHM); };
  need(ids(heard({})) === `finger 2,${beat}` && heard({}).at(-1).why === 'echo', `it stands last, right before the echo: ${JSON.stringify(heard({}))}`);
  need(!heard({}, 4).length && heard({}, 5).length === 2, 'it comes in the first five days');
  need(!heard({ 'rhythm 1 1 2 | 4': [[4, 1]] }).length && heard({ 'rhythm 1 1 2 | 4': [[5, 1]] }).length === 2, 'two rhythms come within five days');
  need(!heard({ [beat]: [[6, 1]] }).length && heard({ [beat]: [[7, 1]] }).length === 2 && !heard({ [beat]: [[40, 1], [20, 1]] }).length, 'the same rhythm does not rest like other things');
  need(heard({ [beat]: [[5, 0]] }).length === 2, 'a rhythm that was missed does not come again');
}

where = 'the guitar';
{
  const p = { ...none, done: { 'sit-and-tune': { at: NOW - 9 * DAY, how: 'lesson' } }, cards: { 'sit-and-tune': 9, 'two-chords-one-song': 3 }, sessions: [{ at: NOW - 9 * DAY, step: 'sit-and-tune', minutes: 20, long: true }] };
  const asked = quiz.asksTonight(guitar.steps, guitar.steps[1], p, NOW);
  need(asked.length === 3 && asked.every(({ id, why }) => why === 'new' && things.GUITAR.some((thing) => thing.id === id)), `its own things, and none before its card: ${JSON.stringify(asked)}`);
}

// ---------- on which evenings ----------

const course = { instrument: 'piano', steps, songs: pianoLibrary };
const evening = (p, length = 'long', on = course) => days.questionsOf(days.begin(on, p, NOW, length), on, p, NOW);
{
  where = 'on which evenings';
  const usual = at(STEP, 3);
  const early = (more) => evening({ ...usual, ...more });
  need(evening(usual).length === 3, `a usual session has ${evening(usual).length} questions`);
  need(!evening(none).length && !early({ sessions: [] }).length, 'the first session of all has questions');
  need(!evening(usual, 'short').length, 'five minutes have questions');
  need(!early({ sessions: [60, 40].map((ago) => ({ at: NOW - ago * DAY, step: STEP, minutes: 15, long: true })) }).length, 'the first evening after a long break has questions');
  need(!early({ quiz: given({ 'note 60': [[2 / 24, 1]] }) }).length && early({ quiz: given({ 'note 60': [[4 / 24, 1]] }) }).length > 1, 'questions come twice in one evening, or never again on that day');
  const kinds = (p) => days.begin(course, p, NOW, 'long').blocks.map(({ kind, review, leftOut, items }) => (review ? 'comes back' : leftOut ? 'left out' : items ? 'open question' : kind));
  const busy = {
    'enough': { ...usual, sessions: Array.from({ length: 9 }, (_, i) => ({ at: NOW - (12 - i) * DAY, step: STEP, minutes: 15, long: true })), cards: { ...usual.cards, [STEP]: 6 } },
    'check': { ...usual, start: 'found' },
    'comes back': { ...usual, done: { ...usual.done, 'read-by-step': { at: NOW - 8 * DAY, how: 'lesson' } } },
    'left out': { ...usual, done: { ...usual.done, 'read-by-step': { at: NOW - 8 * DAY, how: 'skipped' } } },
    'open question': { ...usual, gaps: { 'read-by-step': { items: [0], left: 0 } } },
  };
  for (const [kind, p] of Object.entries(busy)) need(kinds(p).includes(kind) && !evening(p).length, `an evening with "${kind}" has ${evening(p).length} questions more, or it is no such evening: ${kinds(p)}`);
  // Who picks a session up again is not at its start any more.
  const day = days.begin(course, usual, NOW, 'long');
  need(!days.questionsOf({ ...day, index: 1 }, course, usual, NOW).length, 'a session that goes on has questions');
  // At the piano the echo of today is asked about, at the guitar there is none.
  const rested = { ...usual, sessions: [20, 3, 2].map((ago) => ({ at: NOW - ago * DAY, step: STEP, minutes: 15, long: true })), quiz: only({ 'finger 2': [[2, 0]] }) };
  const { rhythms: all } = steps.find(({ id }) => id === STEP);
  need(evening(rested).at(-1)?.id === `rhythm ${all[3 % all.length]}` && days.echoToday(steps, rested, NOW) === all[3 % all.length], `the rhythm that is asked is not the one of the echo: ${JSON.stringify(evening(rested))}`);
  need(days.echoToday(guitar.steps, none, NOW) === undefined, 'the guitar has a rhythm to echo');
}

// ---------- a card that is known is left out ----------

const planned = (p, on = course) => days.begin(on, p, NOW, 'long').blocks;
const of = (blocks, kind) => blocks.filter((block) => block.kind === kind);
const cardsOf = (blocks) => of(blocks, 'card').map(({ step, points, back, part }) => `${back ? 'back' : 'new'} ${step} ${points} in ${part}`).join('; ');
const stepOf = (id) => steps.find((step) => step.id === id);
/** All songs of a step had their turn, but for this one. */
const sung = (step, but) => ({ turns: Object.fromEntries(stepOf(step).songs.filter((one) => one !== but).flatMap((one) => Object.entries(plan.turned(none, stepOf(step), one).turns))) });
/** Does this tune come today, when all the others of its step had their turn? */
const comes = (step, tune, p) => stepOf(step).songs[of(planned({ ...p, ...sung(step, tune) }), 'song')[0].nth] === tune;
const READING = 'read-by-step';
/** These were right some days ago. */
const right = (...names) => given(Object.fromEntries(names.map((id) => [id, [[4, 1]]])));

where = 'a card that is known';
{
  const [two, updown, long] = ['Two places to know', 'Up, down or the same', 'How long a note lasts'].map((title) => placeOf(READING, title));
  const { points } = stepOf(READING);
  const cards = (seen, quizzes) => cardsOf(planned(at(READING, seen, { quiz: quizzes })));
  const isNew = (...list) => `new ${READING} ${list} in new`;
  need(cards(long, {}) === isNew(long) && cards(long, right('beats 2', 'beats 1.5')) === isNew(long + 1), `it is not left out: ${cards(long, right('beats 2', 'beats 1.5'))}`);
  need(cards(long, right('beats 2')) === isNew(long) && cards(long, right('beats 2', 'beats 4')) === isNew(long), 'one right answer to a look ahead leaves it out');
  need(cards(long, { ...right('beats 1.5'), ...given({ 'beats 2': [[4, 1], [1, 0]] }) }) === isNew(long), 'it is left out, and one of its questions was missed later');
  need(!quiz.isKnown({ ...none, quiz: { ...right('beats 2', 'beats 1.5'), ...given({ 'beats 4': [[1, 0]] }) } }, stepOf(READING), long), 'it is known, and something else about it was missed');
  // The first session of a step has more than one card, and a known one is left out of them.
  const first = (quizzes) => cardsOf(planned({ ...at(READING, 0, { quiz: quizzes }), sessions: [{ at: NOW - 2 * DAY, step: 'tune-by-ear', minutes: 15, long: true }] }));
  need(first({}) === isNew(two, updown) && first(right('note 60', 'note 67')) === isNew(updown), `the first session of the step: ${first({})}; ${first(right('note 60', 'note 67'))}`);
  // Everybody sees which of two notes stands higher. Only the card says that a step is also the next finger.
  need(first(right('note 60', 'note 67', 'way up', 'way same', 'way down')) === isNew(updown), `“Up, down or the same” is left out: ${first(right('note 60', 'note 67', 'way up', 'way same', 'way down'))}`);
  // So whoever reads already still has the first half of Ode to Joy before the whole of it, which says that only its third line is new.
  const reader = { quiz: right(...things.PIANO.filter(({ ahead }) => ahead).map(({ id }) => id)), sessions: [{ at: NOW - 2 * DAY, step: 'tune-by-ear', minutes: 15, long: true }] };
  const opens = stepOf(READING).songs[of(planned(at(READING, 0, reader)), 'song')[0].nth];
  need(opens.id === 'oj' && opens.bars, `the first song for whoever reads already is ${JSON.stringify(opens).slice(0, 80)}`);
  // After the last card that is not known nothing is new, and nothing waits for a card that never comes.
  const silence = placeOf(READING, 'Signs for silence');
  const all = at(READING, silence, { quiz: right('rest 1', 'rest 2') });
  need(silence === points.length - 1 && cardsOf(planned(all)) === '' && plan.cardsBehind(stepOf(READING), all) === points.length, `the last card is known, and today has ${cardsOf(planned(all))}`);
  const tune = stepOf(READING).songs.find(({ after }) => after === points.length);
  const before = { ...all, cards: { ...all.cards, [READING]: silence - 1 } };
  need(tune && !comes(READING, tune, { ...before, quiz: {} }) && comes(READING, tune, all) && comes(READING, tune, before), 'a tune waits for a card that is left out');
  // The left hand reads as soon as the card about its staff is not needed any more.
  const line = (quizzes) => stepOf(STEP).reads[of(planned(at(STEP, 1, { quiz: quizzes })), 'line')[0].nth].hand;
  need(line({}) !== 'l' && line(right('note 48', 'note 53')) === 'l', 'the line of the left hand waits for a card that is left out');
  // "Good enough to go on?" does not wait for it either.
  const { target } = stepOf(STEP).drills[0];
  const good = (quizzes) => { const p = at(STEP, placeOf(STEP, 'The lower staff'), { quiz: quizzes, ...sung(STEP) }); return plan.enoughDue({ ...stepOf(STEP), points: stepOf(STEP).points.slice(0, 3) }, plan.drilled(p, stepOf(STEP), 0, target, NOW - 2 * DAY)); };
  need(!good({}) && good(right('note 48', 'note 53')), '"Good enough to go on?" waits for a card that is left out');
}

where = 'a card that speaks of the song of a later evening';
{
  // In step 4 two cards ask for bars of When the Saints with both hands. When the card in front of them is left out, they still come with this song and not before it.
  const evening = (n, list = {}) => cardsOf(planned(at(STEP, 2, { quiz: { ...right('note 48', 'note 53'), ...given(list) }, sessions: Array.from({ length: n }, (_, i) => ({ at: NOW - (n - i + 1) * DAY, step: STEP, minutes: 15, long: true })) })));
  const tap = placeOf(STEP, 'Tap it before you play it');
  need(evening(1) === '' && evening(2) === `new ${STEP} ${tap} in new`, `after "The lower staff" is left out the second evening has ${evening(1) || 'no card'}, and the third one ${evening(2)}`);
  need(evening(1, { 'card sit-and-sound The thumb is 1': [[9, 1]], 'finger 3': [[4, 0], [2, 0]] }) === 'back sit-and-sound 4 in new', 'an evening without a new card has no room for an older one');
  // Such a card names the evening on which it comes when nothing is left out. A later one would put it off for everybody.
  for (const step of steps) step.points.forEach(({ title, evening: named }, i) => need(!named || named === i + 2 - plan.cardsToday(step, none).length, `“${title}” waits for evening ${named} of its step, and it comes on evening ${i + 2 - plan.cardsToday(step, none).length}`));
}

where = 'a step that is worked on again';
{
  // "Work on it again" on the Road begins with the first card. Right answers from after a card do not mean that it is not needed.
  const again = (quizzes) => cardsOf(planned(picking({ steps }, at(STEP, 3, { quiz: quizzes }), null, stepOf(READING), NOW).progress));
  const [first, second] = ['Two places to know', 'Up, down or the same'].map((title) => placeOf(READING, title));
  const answers = right('note 60', 'note 67');
  need(again({ ...answers, ...given({ 'card read-by-step Two places to know': [[9, 1]] }) }) === `new ${READING} ${first},${second} in new`, `a card that was shown does not come again: ${again({ ...answers, ...given({ 'card read-by-step Two places to know': [[9, 1]] }) })}`);
  need(again(answers) === `new ${READING} ${second} in new`, `a card that was left out before comes now: ${again(answers)}`);
}

// ---------- a card that was missed on two evenings comes once more ----------

const TWO = 'card read-by-step Two places to know';
/** It was shown nine days ago, and something about it was missed four and two days ago. */
const missed = { [TWO]: [[9, 1]], 'note 64': [[4, 0], [2, 0]] };
/** At the piano a new card never waits. So an older one has its place only when all cards of the step were shown, here after five. */
const SPARE = 'moving-hand';
where = 'a card that comes back';
{
  const cards = (list, step = SPARE, seen = 5, more = {}) => cardsOf(planned(at(step, seen, { quiz: given(list), ...more })));
  const BACK = `back ${READING} 0 in new`;
  need(cards(missed) === BACK, `two evenings with a miss bring back: ${cards(missed)}`);
  need(cards({ ...missed, 'note 64': [[2, 0]] }) !== BACK && cards({ ...missed, 'note 64': [[4, 0], [2, 1]] }) !== BACK && cards({ ...missed, 'note 64': [[4, 0], [3.95, 0]] }) !== BACK, 'one evening is enough, or a right answer after it does not count');
  need(cards({ [TWO]: [[9, 1]], 'note 64': [[4, 0]], 'note 65': [[2, 0]] }) === BACK, 'two different things about the same card do not count together');
  need(cards({ [TWO]: [[9, 1]], 'note 64': [[4, 0], [2, 1]], 'note 65': [[2, 0]] }) === BACK && cards({ [TWO]: [[9, 1]], 'note 64': [[4, 0], [2, 0]], 'note 65': [[1.99, 1]] }) === BACK, 'one miss does not make a missed evening');
  need(cards({ [TWO]: [[9, 1]], 'note 64': [[6, 0], [2, 0]], 'note 65': [[4, 1]] }) !== BACK, 'an evening between them on which it went well does not count');
  need(cards({ ...missed, [TWO]: [[3, 1]] }) !== BACK && cards({ ...missed, [TWO]: [[4.05, 1]] }) !== BACK, 'a miss from before the card, or from its own evening, counts');
  need(cards({ 'note 64': [[4, 0], [2, 0]] }) === BACK, 'a card that an earlier version of the app has shown does not come back');
  need(cards({ 'note 60': [[4, -1], [2, 0]], [TWO]: [[3, 1]] }) !== BACK, 'a look ahead that was not known counts as a miss');
  need(cards({ 'rest 1': [[20, 1], [4, 0]], 'rest 2': [[20, 1], [2, 0]] }, READING, 2) === `new ${READING} 2 in new`, 'a card that is still to come comes back');
  need(cards({ ...missed, [TWO]: [[60, 1], [27, 2]] }) !== BACK && cards({ ...missed, [TWO]: [[60, 1], [27.6, 2]] }) === BACK, 'it comes back twice in four weeks, or never again');
  need(cards({ 'note 64': [[33, 0], [31, 0], [2, 0]], [TWO]: [[60, 1], [30, 2]] }) !== BACK, 'a miss from before it came back counts a second time');
  // The high notes come some steps later, and the card has only middle C and G.
  need(cards({ [TWO]: [[90, 1]], 'note 72': [[4, 0], [2, 0]] }, 'moving-hand', 5) !== BACK && cards({ [TWO]: [[90, 1]], 'note 72': [[4, 0]], 'note 64': [[2, 0]] }, 'moving-hand', 5) !== BACK, 'it comes back because of something that does not stand on it');
  need(cards({ ...missed, 'two C': [[5, 0], [1.5, 0]] }, 'f-chord', 5) === 'back c-and-g7 0 in new' && cards({ ...missed, 'note 64': [[4, 0], [1, 0]], 'two C': [[5, 0], [1.5, 0]] }, 'f-chord', 5) === BACK, 'of two cards the one that was missed last does not come first');

  // Where it stands, and what waits for it.
  const blocks = planned(at(SPARE, 5, { quiz: given(missed) }));
  need(blocks.reduce((sum, { minutes }) => sum + minutes, 0) === 15 && !of(blocks, 'watch').length, 'the evening is longer or shorter, or a mistake takes a minute as well');
  need(plan.partName('new', blocks.filter(({ part }) => part === 'new')) === 'Worth a look' && plan.partName('new', [...of(blocks, 'card'), { part: 'new', kind: 'card', step: SPARE, points: [3], minutes: 1 }]) === 'New today', 'what the part is called on Today');
  const played = (n) => ({ sessions: Array.from({ length: n }, (_, i) => ({ at: NOW - (n - i + 1) * DAY, step: SPARE, minutes: 15, long: true })) });
  need([1, 4, 5].every((n) => cards(missed, SPARE, 3, played(n)) === `new ${SPARE} 3 in new; back ${READING} 0 in drill`), 'at the piano a new card waits');
  // At the guitar it can wait while its step has an evening to spare: "down-and-up" has eight sessions, and three of its cards are still to come.
  const strings = { instrument: 'guitar', steps: guitar.steps, songs: library.songs };
  const behind = guitar.steps.slice(0, guitar.steps.findIndex(({ id }) => id === 'down-and-up'));
  const strummer = (n, list) => ({
    ...none, start: 'nothing', done: Object.fromEntries(behind.map(({ id }) => [id, { at: NOW - 2 * DAY, how: 'lesson' }])), cards: { ...Object.fromEntries(behind.map(({ id, points }) => [id, points.length])), 'down-and-up': 1 },
    sessions: Array.from({ length: n }, (_, i) => ({ at: NOW - (n - i + 1) * DAY, step: 'down-and-up', minutes: 20, long: true })), quiz: given(list),
  });
  const dots = { 'dot 2': [[4, 0], [2, 0]] };
  need(cardsOf(planned(strummer(4, dots), strings)) === 'back two-chords-one-song 1 in new' && cardsOf(planned(strummer(5, dots), strings)) === 'new down-and-up 1 in new; back two-chords-one-song 1 in drill', 'at the guitar the new card does not wait, or it waits although the step has no evening to spare');
  {
    const [p, missing] = [strummer(4, { 'dot 2': [[2, 0]] }), { id: 'dot 2', why: 'missed', right: false }];
    const was = days.begin(strings, p, NOW, 'long');
    const { day, progress } = days.answeredAll(was, strings, store.told(p, 'dot 2', 0, NOW), NOW);
    const { say } = days.followsFrom(was, day, strings, progress, [missing], NOW);
    need(say === '“Em and D6/9” comes once more today. The new card waits.', `at the guitar the last page says "${say}"`);
  }
  need(cards(missed, STEP, 6) === BACK, 'after the last new card it has no place');
  need(cards(missed, 'c-and-g7', 2) === `new c-and-g7 2 in new; back ${READING} 0 in drill` && cards(missed, 'c-and-g7', 5) === BACK && cards(missed, 'whole-chords', 4) === `new whole-chords 4 in new; back ${READING} 0 in drill`, 'in a step with new chords, or with changes between chords, a card waits');
  // At the piano the card, the exercise and the song of an evening are written for each other. So the new card stays in every step.
  const early = { 'card sit-and-sound The thumb is 1': [[9, 1]], 'finger 3': [[4, 0], [2, 0]] };
  for (const { id, points, begin = 1 } of steps.slice(1)) for (let seen = begin; seen < points.length; seen += 1) {
    need(cards(early, id, seen) === `new ${id} ${seen} in new; back sit-and-sound 4 in drill`, `${id}, card ${seen + 1}, waits: ${cards(early, id, seen)}`);
  }
  const beside = planned(at('c-and-g7', 2, { quiz: given(missed) }));
  need(!of(beside, 'watch').length && beside.reduce((sum, { minutes }) => sum + minutes, 0) === 15, 'beside a new card it does not take the minute of the mistake');
  need(cards(missed, STEP, 0, { sessions: [{ at: NOW - 2 * DAY, step: READING, minutes: 15, long: true }] }) === `new ${STEP} 0,1 in new`, 'it comes in the first session of a step');
  need(!cards(missed, STEP, 3, { gaps: { [READING]: { items: [0], left: 3 } } }).includes('back'), 'it comes on the evening of an open question');
  // At the guitar no step with new chords and an evening to spare is without such an exercise, so one gets more evenings here.
  const longer = { ...course, instrument: 'guitar', songs: library.songs, steps: guitar.steps.map((step) => (step.id === 'light-clean-touch' ? { ...step, sessions: 12 } : step)) };
  const guitarist = {
    ...none, start: 'nothing', done: Object.fromEntries(guitar.steps.slice(0, 2).map(({ id }) => [id, { at: NOW - 2 * DAY, how: 'lesson' }])), cards: { 'sit-and-tune': 4, 'two-chords-one-song': 4, 'light-clean-touch': 2 },
    sessions: [5, 3, 2].map((ago) => ({ at: NOW - ago * DAY, step: 'light-clean-touch', minutes: 20, long: true })), quiz: given({ 'dot 2': [[4, 0], [2, 0]] }),
  };
  need(cardsOf(planned(guitarist, longer)) === 'new light-clean-touch 2 in new; back two-chords-one-song 1 in drill', `with a new chord the new card waits: ${cardsOf(planned(guitarist, longer))}`);
  const tune = stepOf('two-whole-songs').songs.find(({ after }) => after);
  const waiting = (list) => comes('two-whole-songs', tune, at('two-whole-songs', tune.after - 1, { quiz: given(list) }));
  need(waiting({}) && waiting(missed), 'an older card puts off the tune that belongs to the new one');
  // Nor does it put off the exercise. That one waits only when the cards are behind the sessions, as when a step is taken again. Then the one before it comes once more.
  const onceMore = [];
  for (const step of steps) step.drills.forEach(({ name, after }, form) => {
    if (!after) return;
    const sessions = Array.from({ length: form * (step.turn ?? 3) }, (_, i) => ({ at: NOW - (form * (step.turn ?? 3) - i + 1) * DAY, step: step.id, minutes: 15, long: true }));
    const evening = (list, seen = after - 1) => of(planned(at(step.id, seen, { quiz: given(list), sessions })), 'drill')[0].form;
    need(evening({}) === form && evening(missed) === form && evening({}, after - 2) === form - 1, `"${name}" comes before its card, or not with it: ${evening({})}, ${evening(missed)} and ${evening({}, after - 2)}`);
    onceMore.push({ step, name, was: form - 1, before: at(step.id, after - 2, { sessions }) });
  });
  const waits = (step, name) => stepOf(step).drills.find((drill) => drill.name === name).after;
  need(waits(READING, 'The third line') === placeOf(READING, 'One note for the left thumb') + 1 && waits('read-jumps', 'Find the key') === placeOf('read-jumps', 'Four notes to know by sight') + 1
    && waits('two-whole-songs', 'Two low notes in a bar') === placeOf('two-whole-songs', 'Two low notes in one bar') + 1, 'an exercise does not wait for the card that explains its words');

  // Who left a step out never saw its cards. After the last step there is a minute for it too.
  const { [READING]: _, ...others } = at(SPARE, 5).cards;
  const out = at(SPARE, 5, { cards: others, quiz: given({ 'note 64': [[4, 0], [2, 0]] }) });
  need(cardsOf(planned({ ...out, done: { ...out.done, [READING]: { at: NOW - 2 * DAY, how: 'skipped' } } })) === BACK, 'a card of a step that was left out does not come');
  const end = at('song-of-your-own', 7, { quiz: given(missed) });
  const last = planned({ ...end, done: { ...end.done, 'song-of-your-own': { at: NOW - 2 * DAY, how: 'lesson' } } });
  need(cardsOf(last) === BACK && last.reduce((sum, { minutes }) => sum + minutes, 0) === 15, `after the last step: ${cardsOf(last)}`);

  // Its day is kept, and it is no new card.
  const through = (p) => { let [day, progress] = [days.begin(course, p, NOW, 'long'), p]; while (!days.isOver(day)) ({ day, progress } = days.onward({ ...day, seconds: 900 }, course, progress, NOW)); return { day, progress }; };
  const seen = (p) => through(p).progress;
  // Five minutes on the next day repeat the exercise that was practised, not the one that still waits for its card. So does the first try of the next session.
  for (const { step, name, was, before } of onceMore) {
    const after = plan.drilled(seen(before), step, was, 1, NOW);
    const [{ form }] = of(days.begin(course, after, NOW + DAY, 'short').blocks, 'drill');
    need(form === was, `"${name}" waits for its card, and five minutes bring exercise ${form + 1}, not ${was + 1}`);
    const [first] = of(days.begin(course, after, NOW + DAY, 'long').blocks, 'cold');
    // Tries and lines by heart are never tried cold. After one of them there is no first try, and above all not the exercise that waits.
    const cold = ['heart', 'tries'].includes(step.drills[was].kind) ? undefined : was;
    need(first?.form === cold, `"${name}" waits for its card, and the first try of the next session is ${JSON.stringify(first)}, not ${cold === undefined ? 'none' : `exercise ${was + 1}`}`);
  }
  const back = seen(at(SPARE, 5, { quiz: given(missed) }));
  need(seen({ ...out, done: { ...out.done, [READING]: { at: NOW - 2 * DAY, how: 'skipped' } } }).cards[READING] === undefined, 'a card that comes from a step that was left out counts as one of its first cards');
  need(back.cards[SPARE] === 5 && same(back.quiz[TWO], [...given(missed)[TWO], { at: NOW, n: 2 }]), `the day of the card that came back: ${JSON.stringify(back.quiz[TWO])}, and ${back.cards[SPARE]} cards were shown`);
  const page = partsToday(through(at(SPARE, 5, { quiz: given(missed) })).day, course);
  need(page.some(({ what, now }) => what === 'Worth a look' && now === 'Two places to know') && !page.some(({ what }) => what === 'New today'), `the last page of the session names it ${JSON.stringify(page)}`);
  const fresh = seen(at(STEP, 2));
  need(fresh.cards[STEP] === 3 && same(fresh.quiz, { 'card both-hands The lower staff': [{ at: NOW, n: 1 }] }) && same(seen(at(STEP, 3)).quiz, {}), `the day of a new card: ${JSON.stringify(fresh.quiz)}, and of one without questions: ${JSON.stringify(seen(at(STEP, 3)).quiz)}`);
}

// ---------- what follows from the answers ----------

where = 'the last page';
{
  /** Answers these questions, and gives back what the last page says and what the evening is now. */
  const answered = (p, list) => {
    const after = list.reduce((all, [id, why, yes]) => store.told(all, id, yes ? 1 : why === 'ahead' ? -1 : 0, NOW), p);
    const was = days.begin(course, p, NOW, 'long');
    const { day, progress } = days.answeredAll(was, course, after, NOW);
    need(progress === after && day.blocks.reduce((sum, { minutes }) => sum + minutes, 0) === 15 && day.blocks[0].kind === 'ready', 'the evening that is planned anew');
    return { ...days.followsFrom(was, day, course, progress, list.map(([id, why, yes]) => ({ id, why, right: yes })), NOW), cards: cardsOf(day.blocks) };
  };
  const said = (p, list, say, notes, cards) => { const all = answered(p, list); need(all.say === say && same(all.notes, notes) && (!cards || all.cards === cards), `it says ${JSON.stringify(all)}, and not "${say}" ${JSON.stringify(notes)} ${cards ?? ''}`); };
  const PLANNED = 'Today goes on as planned.';
  const usual = (list) => at(STEP, 3, { quiz: given(list) });
  said(usual({ 'note 64': [[3, 1]] }), [['key C', 'again', true], ['left C', 'new', true]], `You knew all of it. ${PLANNED}`, {});
  // The card about the left hand came back last week, so it does not come again so soon.
  said(usual({ 'left C': [[9, 0], [5, 0]], 'card both-hands Where the left hand lives': [[20, 1], [7, 2]] }), [['left C', 'missed', false], ['key C', 'new', false], [`rhythm ${RHYTHM}`, 'echo', false]], PLANNED, { 'left C': 'comes back in some weeks', 'key C': 'comes back soon', [`rhythm ${RHYTHM}`]: 'the echo goes slower' });
  // After the ninth miss in a row it is never asked again, so nothing is promised.
  const often = (times) => Array.from({ length: times }, (_, i) => [200 - 20 * i, 0]);
  for (const [times, note] of [[4, 'comes back soon'], [5, 'comes back in some weeks'], [7, 'comes back soon'], [8, '']]) said(usual({ 'left C': often(times), 'card both-hands Where the left hand lives': [[210, 1], [7, 2]] }), [['left C', 'missed', false], ['key C', 'again', true]], PLANNED, { 'left C': note });

  const long = placeOf(READING, 'How long a note lasts');
  const reads = (list, seen = long) => at(READING, seen, { quiz: given(list) });
  said(reads({ 'beats 2': [[1, 1]] }), [['beats 1.5', 'ahead', true]], 'You know “How long a note lasts” already, so that card is left out.', {}, `new ${READING} ${long + 1} in new`);
  said(reads({ 'beats 2': [[1, 1]], 'rest 1': [[1, 1]] }), [['key C', 'again', false], ['beats 1.5', 'ahead', true], ['rest 2', 'ahead', true]], 'You know “How long a note lasts” and “Signs for silence” already, so these cards are left out.', { 'key C': 'comes back soon' });
  said(reads({ 'beats 2': [[1, 1]], 'beats 1.5': [[1, 1]], 'note 65': [[1, 1]] }), [['note 65', 'again', true], ['rest 1', 'ahead', true]], `You knew all of it. ${PLANNED}`, {});
  // The card about middle C and G was shown. Knowing it now leaves nothing out.
  said(reads({ 'note 60': [[1, 1]] }), [['note 67', 'new', true]], `You knew all of it. ${PLANNED}`, {});
  said(reads({}), [['beats 2', 'ahead', false], ['rest 1', 'ahead', false]], PLANNED, { 'beats 2': 'its card comes today', 'rest 1': 'comes later' }, `new ${READING} ${long} in new`);
  said(reads({ 'rest 1': [[9, 1]], 'rest 2': [[9, 1]] }), [['rest 1', 'again', false]], PLANNED, { 'rest 1': 'comes later' });
  // It was left out already, and now it comes after all: as the last card of the step, or in the place of another one.
  said(reads({ 'rest 1': [[9, 1]], 'rest 2': [[9, 1]] }, 5), [['rest 1', 'again', false]], '“Signs for silence” is needed after all.', { 'rest 1': 'its card comes today' }, `new ${READING} 5 in new`);
  said(reads({ 'beats 2': [[9, 1]], 'beats 1.5': [[9, 1]] }), [['beats 2', 'again', false]], '“How long a note lasts” is needed after all.', { 'beats 2': 'its card comes today' }, `new ${READING} ${long} in new`);

  const again = { ...missed, 'note 64': [[2, 0]] };
  said(at(SPARE, 5, { quiz: given(again) }), [['note 64', 'missed', false], ['way up', 'new', true]], '“Two places to know” comes once more today.', { 'note 64': 'its card comes today' }, `back ${READING} 0 in new`);
  said(at(STEP, 3, { quiz: given(again) }), [['note 64', 'missed', false], ['way up', 'new', true]], '“Two places to know” comes once more today.', { 'note 64': 'its card comes today' }, `new ${STEP} 3 in new; back ${READING} 0 in drill`);
  said(at(STEP, 6, { quiz: given(again) }), [['note 65', 'missed', false]], '“Two places to know” comes once more today.', { 'note 65': 'its card comes today' });
  said(at('c-and-g7', 2, { quiz: given(again) }), [['note 65', 'missed', false], ['two C', 'missed', false]], '“Two places to know” comes once more today.', { 'note 65': 'its card comes today', 'two C': 'comes back soon' });
  // Today had it under "Worth a look", and now it does not come. In the first session of a step it had no place there anyway.
  said(at(STEP, 3, { quiz: given(missed) }), [['note 64', 'missed', true], ['key C', 'again', false]], '“Two places to know” is not needed today.', { 'key C': 'comes back soon' }, `new ${STEP} 3 in new`);
  said(at(SPARE, 5, { quiz: given({ ...missed, 'left C': [[6, 0], [5, 0]] }) }), [['note 64', 'missed', true]], '“Where the left hand lives” comes once more today.', {}, `back ${STEP} 0 in new`);
  said(at(STEP, 0, { quiz: given(missed), sessions: [{ at: NOW - 2 * DAY, step: READING, minutes: 15, long: true }] }), [['note 64', 'missed', true]], `You knew all of it. ${PLANNED}`, {}, `new ${STEP} 0,1 in new`);
  // Two right answers before the card came have left it out, so it is not "once more".
  const never = { 'note 60': [[30, 1], [2, 0]], 'note 67': [[30, 1]] };
  said(at(SPARE, 5, { quiz: given(never) }), [['note 60', 'missed', false]], '“Two places to know” comes today.', { 'note 60': 'its card comes today' });
  // The right answers can also be later ones: a new line of a later step has asked for the note before.
  said(at(SPARE, 5, { quiz: given({ ...never, 'note 60': [[40, 0], [30, 1], [2, 0]] }) }), [['note 60', 'missed', false]], '“Two places to know” comes today.', { 'note 60': 'its card comes today' });
  said(at(SPARE, 5, { quiz: given({ ...never, [TWO]: [[40, 1]] }) }), [['note 60', 'missed', false]], '“Two places to know” comes once more today.', { 'note 60': 'its card comes today' });
  const { [READING]: _, ...others } = at(SPARE, 5).cards;
  const out = at(SPARE, 5, { cards: others, quiz: given({ 'note 64': [[2, 0]] }) });
  said({ ...out, done: { ...out.done, [READING]: { at: NOW - 2 * DAY, how: 'skipped' } } }, [['note 64', 'missed', false]], '“Two places to know” comes today.', { 'note 64': 'its card comes today' });
  said(at(SPARE, 5, { quiz: given({ 'note 64': [[2, 0]] }) }), [['note 64', 'missed', false], ['note 48', 'new', true]], '“Two places to know” comes once more today.', { 'note 64': 'its card comes today' });
  const nearly = (how, list) => { const p = at(SPARE, 5, { quiz: given(list) }); return { ...p, cards: { ...p.cards, [READING]: 5 }, done: { ...p.done, [READING]: { at: NOW - 2 * DAY, how } } }; };
  for (const how of ['nearly', 'check', 'skipped']) said(nearly(how, { 'note 64': [[2, 0]] }), [['note 64', 'missed', false]], '“Two places to know” comes today.', { 'note 64': 'its card comes today' });
  said(nearly('nearly', { 'note 64': [[2, 0]], [TWO]: [[40, 2]] }), [['note 64', 'missed', false]], '“Two places to know” comes once more today.', { 'note 64': 'its card comes today' });
  // The high C does not stand on the card with middle C and G, so that card is no answer to it.
  said(at('moving-hand', 5, { quiz: given({ [TWO]: [[90, 1]], 'note 60': [[2, 0]] }) }), [['note 60', 'missed', false], ['note 72', 'new', false]], '“Two places to know” comes once more today.', { 'note 60': 'its card comes today', 'note 72': 'comes back soon' });
  const waited = at('two-whole-songs', 0, { sessions: [{ at: NOW - 2 * DAY, step: STEP, minutes: 15, long: true }], quiz: given({ 'card read-by-step Up, down or the same': [[9, 1]], 'way up': [[2, 0]] }) });
  said(waited, [['way up', 'missed', false]], PLANNED, { 'way up': 'comes back soon' }, 'new two-whole-songs 0 in new');
  // Today the right hand reads, tomorrow the left one. Of two notes that were missed the line begins on the last one.
  const [today, tomorrow] = [2, 3].map((n) => at(STEP, 6, { quiz: given({ 'way up': [[1, 1]] }), sessions: Array.from({ length: n }, (_, i) => ({ at: NOW - (n - i + 1) * DAY, step: STEP, minutes: 15, long: true })) }));
  said(today, [['note 64', 'new', false], ['note 48', 'new', false]], PLANNED, { 'note 64': 'today’s line begins on it', 'note 48': 'comes back soon' });
  said(tomorrow, [['note 64', 'new', false], ['note 48', 'new', false]], PLANNED, { 'note 64': 'comes back soon', 'note 48': 'today’s line begins on it' });
  said({ ...today, quiz: given({ 'note 65': [[2, 0]] }) }, [['note 64', 'new', false]], '“Two places to know” comes once more today.', { 'note 64': 'today’s line begins on it' });
  said(today, [['note 79', 'new', false]], PLANNED, { 'note 79': 'comes back soon' });
  // Both notes of this line were missed three times in a row. So it begins on one of them, but nobody promises that it is a new try.
  const tired = { [TWO]: [[20, 1], [6, 2]], 'note 60': [[5, 0], [3, 0]], 'note 67': [[5, 0], [3, 0]] };
  said({ ...reads(tired, 4), sessions: [4, 2].map((ago) => ({ at: NOW - ago * DAY, step: READING, minutes: 15, long: true })) }, [['note 60', 'missed', false], ['note 67', 'missed', false]], PLANNED, { 'note 60': 'comes back in some weeks', 'note 67': 'comes back in some weeks' });
  // Left out, and one that comes back, on the same evening.
  said(at(STEP, 2, { quiz: given({ ...again, 'note 48': [[1, 1]] }) }), [['note 64', 'missed', false], ['note 53', 'ahead', true]], 'You know “The lower staff” already, so that card is left out. “Two places to know” comes once more today.', { 'note 64': 'its card comes today' });

  // The last card of the step is left out, and its exercise has reached its goal. "Good enough to go on?" comes next time, not on the same evening.
  const { bits } = stepOf(READING).drills[0];
  const almost = plan.drilled({ ...reads({ 'rest 1': [[1, 1]] }, 5), ...sung(READING) }, stepOf(READING), 0, bits.length, NOW - 2 * DAY);
  const [before, after] = [almost, store.told(almost, 'rest 2', 1, NOW)].map((p) => days.answeredAll(days.begin(course, almost, NOW, 'long'), course, p, NOW).day.blocks);
  const music = (blocks) => blocks.filter(({ kind }) => ['song', 'liked', 'line'].includes(kind)).reduce((sum, { minutes }) => sum + minutes, 0);
  need(cardsOf(before) === `new ${READING} 5 in new` && !cardsOf(after) && !of(after, 'enough').length && music(after) >= music(before), `the answers bring "Good enough to go on?" on the same evening, or take minutes of music: ${JSON.stringify(after)}`);
  need(of(planned(store.told(almost, 'rest 2', 1, NOW)), 'enough').length === 1, 'and next time it does not come');

  // A finished step comes back after a week, and a long break begins after ten days. The hour for it can strike while the player
  // answers. This evening has had its questions, so it stays as it was planned.
  const later = NOW + 3 * 60_000;
  const ago = (days) => NOW - days * DAY + 60_000;
  const evening = at(STEP, 3);
  const strikes = {
    'a step that comes back': { ...evening, done: { ...evening.done, [READING]: { at: ago(7), how: 'lesson' } } },
    'a step that was left out': { ...evening, done: { ...evening.done, [READING]: { at: ago(7), how: 'skipped' } } },
    'a long break': { ...evening, sessions: [12, 10].map((days) => ({ ...evening.sessions[0], at: ago(days) })) },
  };
  for (const [what, p] of Object.entries(strikes)) {
    const was = days.begin(course, p, NOW, 'long');
    const list = (blocks) => blocks.map(({ kind, minutes }) => `${kind} ${minutes}`).join(', ');
    need(list(plan.planSession(steps, pianoLibrary, p, later, 'long', 'piano')) !== list(was.blocks), `${what}: its hour does not strike in these minutes`);
    const now = list(days.answeredAll(was, course, store.told(p, 'left C', 1, later), later).day.blocks);
    need(now === list(was.blocks), `${what}: the evening was ${list(was.blocks)}, and after the answers it is ${now}`);
  }

  // ---------- whoever is far ahead ----------
  where = 'whoever is far ahead';
  const PLACE = ' If the playing feels easy too, “Place me again” on the Road looks for a later step.';
  const two = [['rest 1', 'ahead', true], ['rest 2', 'ahead', true]];
  const SILENCE = 'You know “Signs for silence” already, so that card is left out.';
  said(reads({}), two, `${SILENCE}${PLACE}`, {});
  said(reads({}), [['key C', 'again', true], ['beats 2', 'ahead', true], ['rest 1', 'ahead', true]], `You knew all of it. ${PLANNED}${PLACE}`, {});
  said(reads({}), [['key C', 'again', true], ['way same', 'again', true], ['rest 1', 'ahead', true]], `You knew all of it. ${PLANNED}`, {});
  said(reads({}), [['key C', 'again', false], ...two], SILENCE, { 'key C': 'comes back soon' });
  said(reads({}), [...two, ['note 48', 'ahead', false]], SILENCE, { 'note 48': 'comes later' });
  // Once in four weeks, and not in the first two sessions.
  said(reads({ [quiz.FAR]: [[60, 1], [27, 1]] }), two, SILENCE, {});
  said(reads({ [quiz.FAR]: [[60, 1], [27.6, 1]] }), two, `${SILENCE}${PLACE}`, {});
  const met = (n) => { const p = reads({}); return { ...p, sessions: p.sessions.slice(0, n) }; };
  said(met(1), two, SILENCE, {});
  said(met(2), two, `${SILENCE}${PLACE}`, {});
  // Not beside a card that comes back.
  said(at(SPARE, 5, { quiz: given(missed) }), [['beats 2', 'ahead', true], ['rest 1', 'ahead', true]], '“Two places to know” comes once more today.', {});
  need(answered(reads({}), two).far && !answered(reads({}), two.slice(0, 1)).far, 'the page does not know that its day has to be kept');
  need(!things.THINGS.some(({ id }) => id === quiz.FAR), 'its name is the one of a question');
}

// ---------- the new line to read ----------

const white = (from, to) => range(from, to).filter((key) => !isBlack(key));
where = 'the line of today';
{
  const upper = { kind: 'read', starts: [60, 64, 67], rhythm: '1 1 2 | 1 1 2' };
  const lower = { kind: 'read', starts: [48, 53], rhythm: '2 2 | 4', hand: 'l' };
  const line = (list, read = upper) => quiz.lineToday(read, { ...none, quiz: given(list) }, NOW);
  need(same(line({}), { first: 60, missed: false, jumps: false }), `without any answers: ${JSON.stringify(line({}))}`);
  need(same(line({ 'note 65': [[1, 0]] }), { first: 65, missed: true, jumps: false }), 'it does not begin on the note that was missed');
  need(line({ 'note 62': [[3, 0]], 'note 65': [[1, 0]], 'note 64': [[2, 0]] }).first === 65, 'of three missed notes the one that was missed last does not come first');
  need(line({ 'note 65': [[5, 0], [3, 0]] }).missed && !line({ 'note 65': [[5, 0], [3, 0], [1, 0]] }).missed && !line({ 'note 65': [[5, 0], [1, 1]] }).missed && !line({ 'note 65': [[1, -1]] }).missed, 'a note that was right since then, that rests, or that was only looked ahead to counts as missed');
  need([48, 59, 66, 70, 79].every((key) => !line({ [`note ${key}`]: [[1, 0]] }).missed) && [60, 77].every((key) => line({ [`note ${key}`]: [[1, 0]] }).first === key), 'it begins on a note of the other hand, on a black key, or too high to read');
  need([50, 59, 41].every((key) => line({ [`note ${key}`]: [[1, 0]] }, lower).first === key) && [40, 60, 64].every((key) => line({ [`note ${key}`]: [[1, 0]] }, lower).first === 48), 'the line of the left hand begins on a note of the right one');
  need(line({ 'note 60': [[1, 1]] }).first === 64 && line({ 'note 60': [[3, 1]], 'note 64': [[1, 1]], 'note 67': [[2, 1]] }).first === 60, 'its own notes do not take turns');
  const clean = [[6, 1], [4, 1], [2, 1]];
  need(line({ 'line r': clean }).jumps && line({ 'line l': clean }, lower).jumps && line({ 'line r': [[8, 0], ...clean] }).jumps, 'three clean lines bring no jumps');
  need(!line({ 'line r': clean.slice(1) }).jumps && !line({ 'line r': [[6, 1], [4, 0], [2, 1]] }).jumps && !line({ 'line r': [...clean, [1, 0]] }).jumps && !line({ 'line l': clean }).jumps, 'jumps come too early, or from the lines of the other hand');
  need(!line({ 'line r': [[4, 1], [2, 1], [1.95, 1]] }).jumps, 'two lines of one evening count as two');
  need(line({ 'line r': [[2, 0]] }, { ...upper, skips: true }).jumps, 'a step with jumps loses them');
  // One small new thing is enough.
  need(!line({ 'line r': clean, 'note 65': [[1, 0]] }).jumps && line({ 'line r': clean, 'note 65': [[1, 1]] }).jumps && line({ 'note 65': [[1, 0]] }, { ...upper, skips: true }).jumps, 'the first jumps come together with a note that was missed');
}
where = 'a line that begins on a missed note';
for (const read of steps.flatMap(({ reads }) => reads ?? [])) for (const key of read.hand === 'l' ? white(41, 59) : white(60, 77)) for (const skips of [false, true]) for (let seed = 1; seed <= 10; seed += 1) {
  const line = made.newLine({ ...read, skips }, NOW + seed * 86_400_123, key);
  const keys = white(21, 108);
  const places = line.keys.map((one) => keys.indexOf(one));
  const moves = places.slice(1).map((place, i) => Math.abs(place - places[i]));
  const names = made.namesFor(line, read.starts);
  const about = `${read.starts} ${read.rhythm}, begins on ${key}: ${line.keys}`;
  need(line.keys[0] === key && line.words[0] === made.nameOf(key), `it begins somewhere else (${about})`);
  need(line.finger >= 1 && line.finger <= 5 && Math.max(...places) - Math.min(...places) <= 4, `it does not lie under one hand (${about})`);
  need(line.keys.every((one) => (read.hand === 'l' ? one >= 41 && one <= 60 : one >= 60 && one <= 79)), `it leaves its staff (${about})`);
  // "A jump leaves one key out."
  need(Math.max(...moves) === (skips ? 2 : 1), `its widest move is ${Math.max(...moves)} (${about})`);
  need(names.length >= 3 && names.length <= 4 && names.includes(made.nameOf(key)), `the names to choose from are ${names} (${about})`);
}

// ---------- the ticks of "Place me again" ----------

{
  /** Ticks these tiles and answers their questions: `knows` says whether the answer about a tile is right. */
  const run = (tiles, on, knows, before = []) => {
    const ticked = tiles.map((_, i) => on.includes(i + 1) || before.includes(i + 1));
    const open = ticked.map((yes, i) => yes && !before.includes(i + 1));
    const asked = [];
    for (let i = tickToAsk(tiles, open, asked); i >= 0 && asked.length <= tiles.length; i = tickToAsk(tiles, open, asked)) asked.push([i, knows(i + 1)]);
    return `${asked.map(([i]) => i + 1)} asked, ${ticksKept(tiles, ticked, open, asked).flatMap((yes, i) => (yes ? [i + 1] : []))} stay`;
  };
  const is = (tiles, on, knows, want, before) => { const got = run(tiles, on, knows, before); need(got === want, `${on}${before ? ` after ${before}` : ''}: ${got}, and not ${want}`); };
  const { piano, guitar: strings } = TILES;
  where = 'the ticks of the piano';
  is(piano, [1, 2, 3, 4, 5, 6], () => true, '6,5 asked, 1,2,3,4,5,6 stay');
  is(piano, [1, 2, 3, 4, 5, 6], (n) => n <= 4, '6,5,4,3 asked, 1,2,3,4 stay');
  is(piano, [1, 2, 3, 4, 5, 6], () => false, '6,5,4,3,1 asked,  stay');
  // One right answer with a wrong one below it was luck, or a slip of the finger. Only what lies below both stays.
  is(piano, [1, 2, 3, 4, 5, 6], (n) => n !== 4 && n !== 6, '6,5,4,3,1 asked, 1,2,3 stay');
  is(piano, [3], () => true, '3 asked, 3 stay');
  is(piano, [2], () => false, ' asked, 2 stay');
  is(piano, [4, 5, 6], () => false, '6,5,4 asked, 1,2,3 stay', [1, 2, 3]);
  is(piano, [2, 4], () => false, '4 asked, 8 stay', [8]);
  where = 'the ticks of the guitar';
  is(strings, [1, 2, 3, 4, 5, 6, 7, 8], () => true, '7,5 asked, 1,2,3,4,5,6,7 stay');
  is(strings, [1, 2, 3, 4], () => false, '4,3,2 asked, 1 stay');
  is(strings, [1, 6, 8, 10], () => false, ' asked, 1,6,8,10 stay');
  where = 'the chords of the ticks';
  // The page shows the keys and asks for the name, so the name stands for these keys alone among its answers.
  for (const id of ticks('piano').filter((ask) => ask.startsWith('chord '))) {
    const { keys, answers, right } = pages.pageOf(id);
    const hand = id.split(' ')[1];
    const names = answers.filter((name) => same(made.shapeFor(name, hand[0], Number(hand[1])), keys.lit));
    need(keys.lit.length === Number(hand[1]) && names.join() === right && keys.lit.every(([key]) => key >= keys.from && key <= keys.to), `${id} shows ${JSON.stringify(keys.lit)}, and that is ${names}`);
  }
}

// ---------- the left hand reads after the card about its staff ----------

where = 'the first line of the left hand';
{
  const step = steps.find(({ id }) => id === STEP);
  const lower = placeOf(STEP, 'The lower staff');
  let lefts = 0;
  for (const cards of [1, 2, 3, 4, 5]) for (const sessions of [1, 2, 3, 4]) {
    const p = at(STEP, cards, { sessions: Array.from({ length: sessions }, (_, i) => ({ at: NOW - (sessions - i) * DAY, step: STEP, minutes: 15, long: true })) });
    const blocks = plan.planSession(steps, pianoLibrary, p, NOW, 'long', 'piano');
    const seen = Math.max(cards, ...blocks.flatMap((block) => (block.kind === 'card' ? block.points.map((i) => i + 1) : [])));
    for (const { nth } of blocks.filter(({ kind }) => kind === 'line')) if (step.reads[nth].hand === 'l') { lefts += 1; need(seen > lower, `with ${cards} cards in session ${sessions + 1} it comes before its card`); }
  }
  need(lefts > 3, 'the left hand never reads');
}

// ---------- whole roads with answers ----------

/** Numbers by chance, the same ones in every run. */
const dice = (seed) => { let n = seed * 7919 + 1; return () => { n = (n * 48271) % 2147483647; return n / 2147483647; }; };
const music = (blocks) => blocks.filter(({ kind }) => ['song', 'other', 'spot', 'liked', 'old', 'line'].includes(kind)).reduce((sum, { minutes }) => sum + minutes, 0);
const seen = { roads: 0, evenings: 0, quizzes: 0, backs: 0, hints: 0 };
/** One player goes the whole road. `knows`: how often an answer is right. */
function walk(on, who, knows, seed) {
  const { instrument, steps: way } = on;
  const roll = dice(seed);
  const came = {};
  const times = {};
  let hinted = -Infinity;
  let p = { ...none, start: 'nothing' };
  let now = NOW;
  seen.roads += 1;
  for (let n = 1; n < 230 && plan.currentStep(way, p, now); n += 1, now += (n % 2 ? 1 : 2) * DAY) {
    where = `${instrument}, ${who} ${seed}, session ${n}`;
    seen.evenings += 1;
    let day = days.begin(on, p, now, 'long');
    const asked = days.questionsOf(day, on, p, now);
    if (asked.length) {
      seen.quizzes += 1;
      need(asked.length > 1 && asked.length <= quiz.MOST && new Set(asked.map(({ id }) => id)).size === asked.length, `the questions are ${ids(asked)}`);
      const [before, answers] = [day, []];
      for (let [i, all] = [0, asked]; i < all.length; i += 1) {
        const [ask, yes] = [all[i], roll() < knows];
        answers.push({ ...ask, right: yes });
        times[ask.id] = (times[ask.id] ?? 0) + 1;
        p = store.told(p, ask.id, yes ? 1 : ask.why === 'ahead' ? -1 : 0, now);
        all = quiz.asksAfter(way, plan.currentStep(way, p, now), p, now, all, i, yes);
      }
      ({ day, progress: p } = days.answeredAll(day, on, p, now));
      const { say, notes, far } = days.followsFrom(before, day, on, p, answers, now);
      need(words(say) <= 40 && !/undefined|“”|[!–—]/.test(say) && answers.every(({ id, right: yes }) => (yes ? !notes[id] : /^[^!–—]{5,30}$/.test(notes[id]) || (notes[id] === '' && quiz.missesOf(p, id, now) >= quiz.NEVER))), `what follows: "${say}" ${JSON.stringify(notes)}`);
      need(/comes (once more )?today/.test(say) === day.blocks.some(({ back }) => back), `it says "${say}", and today has ${cardsOf(day.blocks)}`);
      need(!/goes on as planned/.test(say) || cardsOf(day.blocks) === cardsOf(before.blocks), `it says "${say}", and instead of ${cardsOf(before.blocks)} today has ${cardsOf(day.blocks)}`);
      need(far === say.includes('“Place me again”') && !(far && now - hinted < 27 * DAY), `it points to “Place me again” after ${Math.round((now - hinted) / DAY)} days: "${say}"`);
      if (far) { seen.hints += 1; hinted = now; p = store.told(p, quiz.FAR, 1, now); }
      need(music(day.blocks) >= music(before.blocks), `the answers take ${music(before.blocks) - music(day.blocks)} minutes of music`);
    }
    need(day.blocks.reduce((sum, { minutes }) => sum + minutes, 0) === plan.MINUTES[instrument], `it has ${day.blocks.reduce((sum, { minutes }) => sum + minutes, 0)} minutes`);
    const shown = of(day.blocks, 'card').flatMap(({ step, points }) => points.map((card) => `${step} ${card}`));
    need(new Set(shown).size === shown.length && of(day.blocks, 'card').filter(({ back }) => back).length <= 1, `a card comes twice, or two come back: ${cardsOf(day.blocks)}`);
    for (let guard = 0; guard < 40 && !days.isOver(day); guard += 1) {
      const block = days.blockOf(day);
      const step = way.find(({ id }) => id === block.step);
      if (block.back) {
        seen.backs += 1;
        const name = `${step.id} ${block.points}`;
        need(!(now - came[name] < 27 * DAY), `"${step.points[block.points[0]].title}" comes back after ${Math.round((now - came[name]) / DAY)} days`);
        came[name] = now;
      }
      // What is practised or read at the piano was explained before.
      const behind = step && Math.max(plan.cardsBehind(step, p), p.done[step.id] ? step.points.length : 0);
      if (block.kind === 'drill') need((step.drills[block.form].after ?? 0) <= behind, `"${step.drills[block.form].name}" is practised before its card`);
      if (block.kind === 'drill' && instrument === 'piano') for (const [a, b] of step.drills[block.form].pairs ?? []) need(step.points.findIndex(({ title }) => title === `From ${a} to ${b}`) < behind, `${a} and ${b} are practised before their card`);
      if (block.kind === 'line') {
        const read = step.reads[block.nth];
        if (read.hand === 'l' && step.id === STEP) need(behind > placeOf(STEP, 'The lower staff'), 'the left hand reads before the card about its staff');
        const known = roll() < knows;
        p = store.told(p, quiz.noteId(quiz.lineToday(read, p, now).first), known ? 1 : 0, now + 8 * HOUR / 60);
        p = store.told(p, quiz.lineId(read), known && roll() < 0.8 ? 1 : 0, now + 9 * HOUR / 60);
      }
      let next = { day: { ...day, seconds: 900 }, progress: p };
      if (block.kind === 'check') next = days.checked(next.day, on, p, (block.items ?? step.check.items).map(() => false), now, true);
      if (block.kind === 'enough') next = days.decided(next.day, on, p, true, now);
      ({ day, progress: p } = days.onward(next.day, on, next.progress, now));
    }
  }
  where = `${instrument}, ${who} ${seed}, the whole road`;
  for (const step of way) if (p.done[step.id]?.how === 'lesson') need(plan.cardsBehind(step, p) === step.points.length, `${step.id} ends after ${plan.cardsBehind(step, p)} of ${step.points.length} cards`);
  need(way.every((step) => step.winter || p.done[step.id]), `not finished: ${way.filter((step) => !p.done[step.id]).map(({ id }) => id).join(', ')}`);
  // The guitar has fewer things to ask about, so each of them comes more often.
  need(Math.max(...Object.values(times)) <= (instrument === 'piano' ? 18 : 20), `one thing is asked ${Math.max(...Object.values(times))} times`);
}
for (const [who, knows] of [['knows most of it', 0.9], ['knows half of it', 0.5], ['guesses', 0.15], ['knows nothing', 0]]) {
  for (const seed of [1, 2, 3]) walk(course, who, knows, seed);
  walk({ instrument: 'guitar', steps: guitar.steps, songs: library.songs }, who, knows, 1);
}

console.log(`${things.PIANO.length} things of the piano and ${things.GUITAR.length} of the guitar`);
console.log(`${seen.evenings} sessions on ${seen.roads} roads, ${seen.quizzes} of them with questions, ${seen.backs} cards came back, ${seen.hints} times a word about "Place me again"`);
for (const problem of new Set(problems)) console.log(`  ${problem}`);
console.log(problems.length ? `${new Set(problems).size} problems` : 'no problems');
process.exitCode = problems.length ? 1 : 0;
