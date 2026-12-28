// What the sentences of the first five steps of the piano say about the notes, held against what the app plays: which finger,
// which bar, which low note, on which beat. No rule can test this, because every sentence says something else. So each one is
// quoted here, with the notes it speaks of. Whoever changes a sentence finds its old words missing here: then look at the notes
// and write the new words down. A sentence that names a bar and is not quoted at all is a problem too. The pictures of a few
// bars are compared with these bars as well: their notes, their fingers, and the beats that stand under them.
// What can be said as a rule for every step is in piano-road.mjs.
//   node tools/tests/piano-words.mjs
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

globalThis.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../app');
const { runnerImport } = await import(pathToFileURL(createRequire(path.join(app, 'package.json')).resolve('vite')).href);
const load = async (file) => (await runnerImport(path.join(app, 'src', file), { configFile: false, root: app, logLevel: 'error' })).module;
const [{ steps }, { pianoLibrary }, { arrange }] = await Promise.all(['lessons/piano/road.ts', 'lessons/piano/songs.ts', 'piano/music/arrange.ts'].map(load));

const problems = [];
let count = 0;
const plain = (text) => text.replaceAll('\u00a0', ' ').replaceAll('\u2011', '-');

// ---------- the notes ----------

const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const nameOf = (key) => `${NAMES[key % 12]}${Math.floor(key / 12) - 1}`;
const arranged = new Map();
function piece(id, level) {
  const name = `${id} ${level}`;
  if (!arranged.has(name)) arranged.set(name, arrange(pianoLibrary.find((song) => song.id === id).piano, level));
  return arranged.get(name);
}
/** The notes of one hand in a bar. Bars and beats are counted from 1, as on the page; bar 0 is what comes before the first bar. */
const notes = (hand, id, bar, level) => ((bar ? piece(id, level).bars[bar - 1] : piece(id, level).pickup)?.[hand] ?? []).filter(({ keys }) => keys.length)
  .map(({ keys, at, beats, fingers, word }) => ({ key: keys.map(nameOf).join('+'), at: at + 1, beats, finger: fingers[0], word }));
/** Level 2 has the tune and one low note or two in a bar. That is how steps 4 and 5 play their songs. */
const right = (id, bar, level = 2) => notes('right', id, bar, level);
const left = (id, bar, level = 2) => notes('left', id, bar, level);
/** The tune alone, as steps 1 to 3 play it. A few of its notes are for the left thumb. */
const tune = (id, bar) => [...right(id, bar, 1), ...left(id, bar, 1)].sort((a, b) => a.at - b.at);
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const all = (id) => range(1, piece(id, 1).bars.length);
const keys = (list) => list.map(({ key }) => key).join(' ');
const fingers = (list) => list.map(({ finger }) => finger).join(' ');
const beats = (list) => list.map((note) => note.beats).join(' ');
const starts = (list) => list.map(({ at }) => at).join(' ');
const sung = (list) => list.map(({ word }) => word).join(' ');
/** Low notes by their letters: "C C G", or with their beats "G1 C3". */
const lows = (id, bars) => bars.map((bar) => left(id, bar).map(({ key }) => key[0]).join('')).join(' ');
const lowsOn = (id, bar) => left(id, bar).map(({ key, at }) => `${key[0]}${at}`).join(' ');
const same = (id, bars, others) => bars.every((bar, i) => JSON.stringify(tune(id, bar)) === JSON.stringify(tune(id, others[i]).map((note, n) => ({ ...note, word: tune(id, bar)[n]?.word }))));
/** Where a word is sung: every note with it. A bare word is found with its comma or its hyphen. */
const where = (id, word) => [0, ...all(id)].flatMap((bar) => tune(id, bar).map((note) => ({ ...note, bar }))).filter((note) => note.word?.toLowerCase().replace(/[^\p{L}]/gu, '') === word);
const white = (key) => 'CDEFGAB'.indexOf(key[0]) + 7 * Number(key.at(-1));

// ---------- the sentences ----------

const quoted = new Map();
/** The text says these words, and what they say is so. `words` can be a pattern where two wordings are fine. */
function says(text, words, is, should = true) {
  count += 1;
  const found = typeof words === 'string' ? (plain(text).includes(words) ? words : null) : words.exec(plain(text))?.[0] ?? null;
  if (found === null) { problems.push(`these words are gone: "${words}", from "${plain(text).slice(0, 80)}…"`); return; }
  quoted.set(text, [...(quoted.get(text) ?? []), found]);
  if (JSON.stringify(is) !== JSON.stringify(should)) problems.push(`"${found}" is not so: it is ${JSON.stringify(is)}, not ${JSON.stringify(should)}`);
}
const step = (number) => steps[number - 1];
const song = (number, id, which = () => true) => step(number).songs.find((entry) => entry.id === id && which(entry));
const both = (id, bar) => [right(id, bar).map(({ at }) => at), left(id, bar).map(({ at }) => at)];

// Step 1: three first lines.
says(song(1, 'gn').how, 'Fingers: 1 1 1 3, then 2 2 2 4, then 3 3 2 2, and a long 1', [...range(1, 4).map((bar) => fingers(tune('gn', bar))), beats(tune('gn', 4))], ['1 1 1 3', '2 2 2 4', '3 3 2 2', '1', '4']);
says(song(1, 'oj').how, '3 3 4 5, then 5 4 3 2, then 1 1 2 3, and last 3 2 2', range(1, 4).map((bar) => fingers(tune('oj', bar))), ['3 3 4 5', '5 4 3 2', '1 1 2 3', '3 2 2']);
says(song(1, 'jb').how, 'finger 3 on E. Bars 1 and 2 are all E: short, short, long', [1, 2].map((bar) => [keys(tune('jb', bar)), fingers(tune('jb', bar)), beats(tune('jb', bar))]), Array(2).fill(['E4 E4 E4', '3 3 3', '1 1 2']));
says(song(1, 'jb').how, 'Bar 3 jumps up and then far down: 3 5 1 2', [keys(tune('jb', 3)), fingers(tune('jb', 3))], ['E4 G4 C4 D4', '3 5 1 2']);
says(song(1, 'jb').how, 'Bar 4 is one long 3', [fingers(tune('jb', 4)), beats(tune('jb', 4))], ['3', '4']);

// Step 2, the cards and the mistakes.
{
  const { check, points, mistakes, drills, fun } = step(2);
  const five = ['C4', 'D4', 'E4', 'F4', 'G4'];
  const line = all('gn').flatMap((bar) => tune('gn', bar).map(({ key }) => key));
  const again = line.filter((key, i) => key === line[i - 1]).length;
  says(check.task, 'The thumb begins', [tune('gn', 1)[0].key, tune('gn', 1)[0].finger], ['C4', 1]);
  says(check.items[0].ask, 'from bar 1 to bar 12', all('gn').length, 12);
  says(check.items[2].ask, 'the long C in bar 4 last until the next 1', [keys(tune('gn', 4)), beats(tune('gn', 4))], ['C4', '4']);
  says(points[1].text, 'All tunes in this step lie on these five keys', [...new Set(step(2).songs.flatMap(({ id }) => all(id).flatMap((bar) => tune(id, bar).map(({ key }) => key))))].sort(), five);
  says(points[1].text, 'In bar 3 of Jingle Bells you jump from finger 5 to finger 1', fingers(tune('jb', 3)).includes('5 1'));
  says(points[2].text, 'In Gubben Noak the same key often comes again at once', again > line.length / 3);
  says(points[2].text, 'so does G in the slow Largo', keys(tune('nw', 1)), 'E4 G4 G4');
  const [every, the, way] = ['all', 'the', 'way'].map((word) => where('jb', word).map(({ at, beats: long }) => [at, long]));
  says(points[3].text, '“all” starts on 3 and lasts a little past 4', every, [[3, 1.5], [3, 1.5]]);
  says(points[3].text, '“The” is short and comes just before the next 1', the, [[4.5, 0.5], [4.5, 0.5]]);
  says(points[3].text, '“Way” fills a whole bar', way, [[1, 4], [1, 4]]);
  says(points[4].text, 'only bar 6 of Gubben Noak: 5 4 4', fingers(tune('gn', 6)), '5 4 4');
  says(points[4].text, /add (?:bar 7|the next bar): 2 2 2 2/, fingers(tune('gn', 7)), '2 2 2 2');
  says(mistakes[0].notice, 'Bar 1 is perfect, and you have hardly played bar 8', step(2).songs.every(({ id }) => all(id).length >= 8));
  says(mistakes[1].notice, 'After a long note in the Largo, or after “way” in Jingle Bells', beats(tune('nw', 4)), '4');
  says(mistakes[1].fix, 'bars 1 and 4 of the Largo: 3, 4 for the long G, and 1, 2, 3, 4 for the D', [tune('nw', 1).at(-1), tune('nw', 4)[0]].map(({ key, at, beats: long }) => [key, at, long]), [['G4', 3, 2], ['D4', 1, 4]]);
  says(fun, 'begins with the thumb: C C C D, then E', [keys([...tune('iv', 1), ...tune('iv', 2)].slice(0, 5)), tune('iv', 1)[0].finger], ['C4 C4 C4 D4 E4', 1]);

  // Its exercises. The bits by ear come in the order the words give.
  const [first, second, rhythm, noak] = drills;
  says(first.how, 'The beginning of Jingle Bells. Finger 3 begins on E', [first.song.id, tune('jb', 1)[0].key, tune('jb', 1)[0].finger], ['jb', 'E4', 3]);
  says(first.how, 'First comes bar 1. Bar 2 is the same, so bar 3 is next, then bars 3 and 4, then the whole line', [first.bits, same('jb', [2], [1])], [[[1, 1], [3, 3], [3, 4], [1, 4]], true]);
  says(first.how, 'In bar 3, listen for the jump up and the big jump down', keys(tune('jb', 3)), 'E4 G4 C4 D4');
  says(first.goal, 'Bars 1 to 4 right', first.bits.at(-1), [1, 4]);
  says(second.how, 'Jingle Bells goes on. Finger 4 begins on F and stays there for a while', [second.song.id, second.bits[0], keys(tune('jb', 5)), fingers(tune('jb', 5))], ['jb', [5, 6], 'F4 F4 F4 F4', '4 4 4 4']);
  says(second.how, 'Bars 9 to 14 are bars 1 to 6 again', same('jb', range(9, 14), range(1, 6)));
  says(second.how, 'So next comes the end, bars 15 and 16. It begins with finger 5', [second.bits[2], all('jb').length, tune('jb', 15)[0].finger], [[15, 16], 16, 5]);
  says(second.goal, 'Bars 5 to 8 and 13 to 16 right', second.bits, [[5, 6], [7, 8], [15, 16], [13, 16]]);
  says(rhythm.how, 'The first is “jingle all the way”', [sung([...tune('jb', 3), ...tune('jb', 4)]), rhythm.rhythms[0]], ['jin- gle all the way!', `${beats(tune('jb', 3))} | ${beats(tune('jb', 4))}`]);
  says(rhythm.how, 'The other two are the first half of a slow tune, the Largo', [rhythm.rhythms.slice(1), all('nw').length], [[[1, 2], [3, 4]].map((bars) => bars.map((bar) => beats(tune('nw', bar))).join(' | ')), 8]);
  says(noak.how, 'The middle of the tune, bars 5 to 8. Finger 3 begins on E and plays the same key four times', [noak.song.id, noak.bits, keys(tune('gn', 5)), fingers(tune('gn', 5))], ['gn', [[5, 6], [7, 8], [5, 8]], 'E4 E4 E4 E4', '3 3 3 3']);
  says(noak.how, 'the jump up to a long note', [keys(tune('gn', 6)), beats(tune('gn', 6))], ['G4 F4 F4', '2 1 1']);
  says(noak.how, 'After these bars the beginning comes again', same('gn', range(9, 12), range(1, 4)));
  says(noak.goal, 'Bars 5 to 8 right', noak.bits.at(-1), [5, 8]);

  // Its songs.
  const whole = song(2, 'gn', ({ hand }) => !hand).how;
  says(whole, 'The beginning is from step 1', step(1).songs.find(({ id }) => id === 'gn').bars, [1, 4]);
  says(whole, 'The middle goes 3 3 3 3, 5 4 4, 2 2 2 2, 4 3', range(5, 8).map((bar) => fingers(tune('gn', bar))), ['3 3 3 3', '5 4 4', '2 2 2 2', '4 3']);
  says(whole, 'Then the beginning comes back', [same('gn', range(9, 12), range(1, 4)), all('gn').length], [true, 12]);
  // The card about this comes two evenings later, with the Largo. This tune needs it more.
  says(whole, 'When you play the same key again, let it come up first', again > line.length / 3);
  const half = song(2, 'jb', ({ bars }) => bars).how;
  says(half, 'The first four bars are from step 1', step(1).songs.find(({ id }) => id === 'jb').bars, [1, 4]);
  says(half, 'From bar 5 finger 4 plays the same key five times, until “is” in bar 6: “Oh, what fun it is”', [keys([...tune('jb', 5), ...tune('jb', 6)].slice(0, 6)), sung([...tune('jb', 5), ...tune('jb', 6)].slice(0, 5)), fingers(tune('jb', 5))], ['F4 F4 F4 F4 F4 E4', 'Oh, what fun it is', '4 4 4 4']);
  says(half, 'Bar 7 goes 3 2 2 3', fingers(tune('jb', 7)), '3 2 2 3');
  const bells = song(2, 'jb', ({ bars }) => !bars).how;
  says(bells, 'Bars 9 to 14 are the same as 1 to 6. Only the end is different: bar 15 goes 5 5 4 2, and bar 16 is the thumb on C', [same('jb', range(9, 14), range(1, 6)), fingers(tune('jb', 15)), keys(tune('jb', 16)), fingers(tune('jb', 16))], [true, '5 5 4 2', 'C4', '1']);
  says(bells, 'Start with bars 13 to 16', song(2, 'jb', ({ bars }) => !bars).loop, [13, 16]);
  const largo = song(2, 'nw').how;
  says(largo, 'Fingers: 3 5 5, 3 2 1, 2 3 5 3, and a long 2', [...range(1, 4).map((bar) => fingers(tune('nw', bar))), beats(tune('nw', 4))], ['3 5 5', '3 2 1', '2 3 5 3', '2', '4']);
  says(largo, 'Bars 5 and 6 are like bars 1 and 2. The end is 2 3 2 1, and a long 1', [same('nw', [5, 6], [1, 2]), fingers(tune('nw', 7)), fingers(tune('nw', 8)), beats(tune('nw', 8))], [true, '2 3 2 1', '1', '4']);
  const over = song(2, 'gn', ({ hand }) => hand === 'r');
  const chords = (bar) => keys(left('gn', bar, over.level));
  says(over.how, 'You play the tune, and the app plays a left hand under it', all('gn').every((bar) => chords(bar).includes('+')));
  says(over.how, 'The left hand first changes in bar 2', [left('gn', 1, over.level).length, chords(1) === chords(2)], [1, false]);
  says(over.how, 'Hold the long C in bar 4 and in bar 12 for four beats', [4, 12].map((bar) => [keys(right('gn', bar, over.level)), beats(right('gn', bar, over.level))]), [['C4', '4'], ['C4', '4']]);
}

// Step 3: the tunes from the page, two of them with the left thumb.
{
  const { check, points, mistakes, drills } = step(3);
  const thumb = left('oj', 12, 1);
  const low = [thumb.map(({ key }) => key), thumb.map(({ finger }) => finger), thumb.map(({ at }) => at)];
  const alone = check.items.map((item) => item.alone);
  for (const text of new Set([check.task, ...check.tools.map((tool) => tool.song?.how ?? ''), ...alone.map(({ task }) => task)])) if (text.includes('The left thumb takes')) says(text, 'The left thumb takes the low G in bar 12', low, [['G3'], [1], [3]]);
  says(check.items[3].ask, 'the low G in bar 12 come right on beat 3', low, [['G3'], [1], [3]]);
  says(alone[3].task, 'Play bars 9 to 12 of Ode to Joy, round and round. Listen to the low G in bar 12', [alone[3].tools[0].song.bars, ...low], [[9, 12], ['G3'], [1], [3]]);
  says(points[3].text, 'In bar 12 of Ode to Joy the tune goes down to the G below middle C, and the left thumb plays it', low, [['G3'], [1], [3]]);
  says(points[5].text, 'These are bars 2 and 12 of When the Saints, and a silent bar', [2, 12].map((bar) => starts(tune('sa', bar))), ['2 3 4', '3 4']);
  says(mistakes[1].mistake, 'late in bar 12', low[2], [3]);
  says(mistakes[1].fix, 'Look for the G before you start, not in bar 12', low[0], ['G3']);
  says(mistakes[1].fix, 'play only bar 12 a few times: right 1, right 2, left 1', [fingers(right('oj', 12, 1)), fingers(thumb)], ['1 2', '1']);
  says(mistakes[2].fix, 'Bar 4 of Ode to Joy ends with two beats on D. While it sounds, look at the start of bar 5', [tune('oj', 4).at(-1).key, tune('oj', 4).at(-1).beats], ['D4', 2]);
  says(drills[0].how, 'The first line of Ode to Joy. Finger 3 begins on E', [drills[0].song.id, drills[0].bits.at(-1), tune('oj', 1)[0].key, tune('oj', 1)[0].finger], ['oj', [1, 4], 'E4', 3]);
  says(drills[0].how, 'the tune goes up, down to C, and up again', range(1, 3).map((bar) => keys(tune('oj', bar))), ['E4 E4 F4 G4', 'G4 F4 E4 D4', 'C4 C4 D4 E4']);
  says(drills[0].goal, 'Bars 1 to 4 by ear', drills[0].bits.at(-1), [1, 4]);
  says(drills[2].how, 'Finger 2 begins on D. In bars 10 and 11 fingers 3 and 4 play two quick notes, which together last one beat', [keys(tune('oj', 9)).slice(0, 2), fingers(tune('oj', 9))[0], ...[10, 11].map((bar) => [fingers(tune('oj', bar)).slice(2, 5), beats(tune('oj', bar))])], ['D4', '2', ['3 4', '1 0.5 0.5 1 1'], ['3 4', '1 0.5 0.5 1 1']]);
  says(drills[2].how, 'Bar 12 ends with the left thumb on the low G', low, [['G3'], [1], [3]]);

  const ode = song(3, 'oj', ({ bars }) => !bars).how;
  says(ode, 'Only bars 9 to 12 are new, so begin with those', [song(3, 'oj', ({ bars }) => bars).bars, song(3, 'oj', ({ bars }) => !bars).loop], [[1, 8], [9, 12]]);
  says(ode, 'The last note of bar 12 is for the left thumb: the G below middle C', low, [['G3'], [1], [3]]);
  says(ode, 'Bars 13 to 16 are the same as 5 to 8', same('oj', range(13, 16), range(5, 8)));
  const lines = song(3, 'oj', ({ bars }) => bars).how;
  says(lines, 'Bars 5 to 7 are the same as 1 to 3', same('oj', range(5, 7), range(1, 3)));
  says(lines, 'Bars 4 and 8 have the same rhythm, but bar 8 is one step lower and ends on C', [beats(tune('oj', 4)) === beats(tune('oj', 8)), tune('oj', 4).map(({ key }, i) => white(key) - white(tune('oj', 8)[i].key)), keys(tune('oj', 8))], [true, [1, 1, 1], 'D4 C4 C4']);
  const mary = song(3, 'ml').how;
  const line = all('ml').flatMap((bar) => tune('ml', bar).map((note) => ({ ...note, bar })));
  const jumps = line.slice(1).filter(({ key }, i) => Math.abs(white(key) - white(line[i].key)) > 1).map(({ key, bar, finger }) => [key, bar, finger]);
  says(mary, 'Finger 3 begins on E', [line[0].key, line[0].finger], ['E4', 3]);
  says(mary, 'The tune jumps only twice: up to G in bar 4, finger 5, and back to E in bar 5', jumps, [['G4', 4, 5], ['E4', 5, 3]]);
  says(mary, 'Filled notes last one beat, hollow ones two, the last one four', [[...new Set(line.map((note) => note.beats))].sort(), line.at(-1).beats], [[1, 2, 4], 4]);
  const musicians = song(3, 'vm').how;
  says(musicians, 'Left thumb on the G below middle C, right thumb on C', [left('vm', 0, 1)[0].key, right('vm', 1, 1)[0].key, right('vm', 1, 1)[0].finger], ['G3', 'C4', 1]);
  says(musicians, 'The left thumb has the first note and the last of bar 4', [0, ...all('vm')].flatMap((bar) => left('vm', bar, 1).map(({ at }) => [bar, bar ? at : 1])), [[0, 1], [4, 4]]);
  says(musicians, /Bars 5 to 7 (?:are 1 to 3 again|repeat 1 to 3)/, same('vm', range(5, 7), range(1, 3)));
  const saints = song(3, 'sa').how;
  says(saints, 'In the last count say 1, then begin on beats 2, 3, 4 with fingers 1, 3, 4', [piece('sa', 1).pickup.beats, fingers(tune('sa', 0))], [3, '1 3 4']);
  says(saints, 'Count the rests aloud: one beat in bars 2, 4 and 8, two in bar 12', all('sa').flatMap((bar) => (tune('sa', bar)[0]?.at > 1 ? [[bar, tune('sa', bar)[0].at - 1]] : [])), [[2, 1], [4, 1], [8, 1], [12, 2]]);
}

// Step 4: both hands, one low note in each bar.
{
  const { goal, cue, check, points, mistakes, drills, enough } = step(4);
  const eight = range(1, 8);
  says(cue, 'A low note on every 1', step(4).songs.every(({ id, level, bars = [1, all(id).length] }) => range(...bars).every((bar) => left(id, bar, level)[0]?.at === 1)));
  says(goal, 'one low note in each bar', eight.map((bar) => left('ml', bar).length), Array(8).fill(1));
  says(check.task, 'Right finger 3 begins on E. The left hand plays one note on each 1 and holds it: C, C, G, C, and then the same again', [right('ml', 1)[0].key, right('ml', 1)[0].finger, lows('ml', eight), eight.every((bar) => starts(left('ml', bar)) === '1' && beats(left('ml', bar)) === '4')], ['E4', 3, 'C C G C C C G C', true]);
  says(check.items[2].ask, 'the eight bars', all('ml').length, 8);
  const first = step(4).songs[0];
  says(points[0].text, 'For the first song you only need these two: finger 5 and the thumb', [first.id, [...new Set(all(first.id).flatMap((bar) => left(first.id, bar, first.level).map(({ finger }) => finger)))].sort()], ['ml', [1, 5]]);
  says(points[1].text, 'On 1 both hands fall at the same moment: right E, left C', [1, 2].map((bar) => [right('ml', bar)[0].key, right('ml', bar)[0].at, keys(left('ml', bar))]), Array(2).fill(['E4', 1, 'C3']));
  says(points[3].text, 'Tap bar 2 of When the Saints on your thighs. Start with the right hand down. On 1 it comes up while the left hand goes down and stays', [beats(right('sa', 1)), right('sa', 2)[0].at > 1, starts(left('sa', 2)), beats(left('sa', 2))], ['4', true, '1', '4']);
  says(points[3].text, 'Then the right hand taps 2, 3, 4: “go march-ing”', [starts(right('sa', 2)), sung(right('sa', 2))], ['2 3 4', 'go march- ing']);
  says(points[4].text, 'play bar 6 of When the Saints with both hands, then the first beat of bar 7, and stop there', [keys(left('sa', 6)), keys(left('sa', 7)), right('sa', 7)[0].at], ['C3', 'G3', 1]);
  says(mistakes[0].fix, 'stop on beat 3 and look at your left hand', beats(left('ml', 4)), '4');
  says(mistakes[0].fix, 'Try bar 4 of Mary Had a Little Lamb, where the right hand jumps', [keys(right('ml', 4)), right('ml', 4).some(({ at }) => at === 3)], ['E4 G4 G4', true]);
  says(mistakes[1].notice, 'In bar 1 of Mary Had a Little Lamb you hear the low C four times and not once', [right('ml', 1).length, keys(left('ml', 1))], [4, 'C3']);
  says(mistakes[1].fix, 'the first two notes of bar 1: both hands, then right alone', both('ml', 1), [[1, 2, 3, 4], [1]]);
  says(mistakes[1].fix, 'play the whole bar: both, right, right, right', both('ml', 1), [[1, 2, 3, 4], [1]]);

  const [line, lowF, touch] = drills;
  says(line.how, 'In bars 1 and 2 the left hand plays the same low C', [line.song.id, line.song.level, lows('ml', [1, 2])], ['ml', 2, 'C C']);
  says(line.how, 'In bar 3 the tune goes to D, and the left thumb plays G. In bar 4 it is C again', [right('ml', 3)[0].key, fingers(left('ml', 3)), lows('ml', [3, 4])], ['D4', '1', 'G C']);
  says(lowF.how, 'When the Saints, bars 9 to 12. The low note is C, then F with finger 2, which is new', [lowF.song.id, lowF.song.level, lowF.within, lows('sa', range(9, 12)), fingers(left('sa', 11)), all('ml').some((bar) => lows('ml', [bar]).includes('F'))], ['sa', 2, [9, 12], 'C C F F', '2', false]);
  says(lowF.how, 'You begin with bars 10 and 11', [lowF.start, lowF.bars], [10, 2]);
  says(lowF.how, 'On “num” the tune has G over this F. It sounds a little strange for one beat', where('sa', 'num').map(({ key, bar, at, beats: long }) => [key, bar, at, long, keys(left('sa', bar))]), [['G4', 11, 1, 1, 'F3']]);
  says(touch.how, 'Bars 1 to 4 of Mary Had a Little Lamb', touch.show.keys.l.map(([key, finger]) => `${nameOf(key)} ${finger}`), [...new Set(range(1, 4).map((bar) => `${keys(left('ml', bar))} ${fingers(left('ml', bar))}`))]);

  const mary = song(4, 'ml').how;
  says(mary, 'only two low notes: C with finger 5, G with the thumb. G comes in bars 3 and 7, when the tune goes to D', [lows('ml', eight), [...new Set(eight.map((bar) => `${keys(left('ml', bar))} ${fingers(left('ml', bar))}`))], [3, 7].map((bar) => right('ml', bar)[0].key)], ['C C G C C C G C', ['C3 5', 'G3 1'], ['D4', 'D4']]);
  const saints = song(4, 'sa');
  says(saints.how, 'In the last count say 1, then begin on 2, 3, 4', [piece('sa', 2).pickup.beats, starts(right('sa', 0))], [3, '1 2 3']);
  says(saints.how, 'The low note is C, then G on the second “in”, C again on “be”, F on “num-ber”', [saints.bars, lows('sa', range(...saints.bars)), where('sa', 'in')[1].bar, where('sa', 'be').map(({ bar }) => bar), where('sa', 'num').map(({ bar }) => bar)], [[1, 12], 'C C C C C C G G C C F F', 7, [9], [11]]);
  says(saints.how, 'After “when the” the tune goes back to “saints”', [sung(right('sa', saints.bars[1])), sung(right('sa', saints.bars[0]))], ['when the', 'saints']);
  says(saints.how, 'The end comes in step 5', !song(5, 'sa').bars);
  const noak = song(4, 'gn');
  says(noak.how, 'You play the tune, and the app plays the low notes', noak.hand, 'r');
  says(noak.how, 'In bars 3, 8 and 11 there are two of them, and the second one comes on beat 3', all('gn').flatMap((bar) => (left('gn', bar, noak.level).length > 1 ? [[bar, left('gn', bar, noak.level)[1].at]] : [])), [[3, 3], [8, 3], [11, 3]]);
  const ode = song(4, 'oj');
  says(ode.how, 'The low note changes in every bar: C, G, C, G. That is little finger, thumb, little finger, thumb', [ode.bars, lows('oj', range(1, 4)), range(1, 4).map((bar) => fingers(left('oj', bar))).join(' ')], [[1, 4], 'C G C G', '5 1 5 1']);
  says(ode.how, 'In bar 2 both hands play a G: right finger 5, left thumb', [right('oj', 2)[0].key, right('oj', 2)[0].finger, keys(left('oj', 2)), fingers(left('oj', 2))], ['G4', 5, 'G3', '1']);
  says(enough[0], 'the first part of When the Saints', saints.bars, [1, 12]);
}

// Step 5: whole songs, some bars with two low notes.
{
  const { check, points, mistakes, drills } = step(5);
  const twoIn = (id) => all(id).flatMap((bar) => (left(id, bar).length > 1 ? [`${bar} ${lowsOn(id, bar)}`] : []));
  const saintsTwo = ['14 C1 G3'];
  const odeTwo = [...range(8, 11), 16].map((bar) => `${bar} G1 C3`);
  const lowFingers = (...ids) => [...new Set(ids.flatMap((id) => all(id).flatMap((bar) => left(id, bar).map(({ key, finger }) => `${key[0]} ${finger}`))))].sort();
  const places = ['C 5', 'F 2', 'G 1'];
  const whole = 'In bars 8 to 11, and in the last bar, there are two low notes: G on 1, C on 3';
  says(check.task, 'The low notes are C with finger 5, F with 2, G with the thumb', lowFingers('sa', 'oj'), places);
  says(check.task, 'In bar 14 of When the Saints there are two: C on 1, G on 3', twoIn('sa'), saintsTwo);
  for (const text of [...check.tools.map(({ song: { how } }) => how), ...check.items.flatMap(({ alone }) => [alone.task, ...alone.tools.map(({ song: { how } }) => how)])].filter((one) => plain(one).includes('in the last bar'))) says(text, whole, twoIn('oj'), odeTwo);
  says(check.items[1].ask, 'the low note change on beat 3 in bars 8 to 11 of Ode to Joy', range(8, 11).map((bar) => left('oj', bar)[1].at), [3, 3, 3, 3]);
  says(check.items[1].alone.task, 'bars 8 to 11 of Ode to Joy with both hands, round and round. G on 1, C on 3', [check.items[1].alone.tools[0].song.bars, range(8, 11).map((bar) => lowsOn('oj', bar))], [[8, 11], Array(4).fill('G1 C3')]);
  says(check.items[3].alone.task, 'C with finger 5, F with 2, G with the thumb. In bar 14 there are two: C on 1, G on 3', [lowFingers('sa'), twoIn('sa')], [places, saintsTwo]);
  says(points[0].text, 'When the Saints and Ode to Joy need only three low notes: C with finger 5, F with 2, G with the thumb', lowFingers('sa', 'oj'), places);
  says(points[0].text, 'F comes only in bars 11 and 12 of When the Saints', ['sa', 'oj'].map((id) => all(id).filter((bar) => lows(id, [bar]).includes('F'))), [[11, 12], []]);
  says(points[1].text, 'In bar 10 of When the Saints, say “low F” on beat 4. Then the low F falls on the next 1', [lowsOn('sa', 10), lowsOn('sa', 11)], ['C1', 'F1']);
  says(points[2].text, 'In bars 8 to 11 of Ode to Joy, and in the last bar, the left hand plays G on 1 and C on 3', twoIn('oj'), odeTwo);
  says(points[2].text, 'Begin with bar 9, the easiest. On 3 the right hand goes up to E and the left hand down to C', [beats(right('oj', 9)), right('oj', 9)[2].key, left('oj', 9)[1].key], ['1 1 1 1', 'E4', 'C3']);
  says(mistakes[1].fix, 'Bars 10 and 11 of When the Saints are a good place', lows('sa', [10, 11]), 'C F');
  says(mistakes[2].notice, 'On beat 3 of bar 9 only the right hand moves', both('oj', 9), [[1, 2, 3, 4], [1, 3]]);
  says(mistakes[2].fix, 'Play bars 8 to 11 with the left hand alone and count out loud: G on 1, C on 3', range(8, 11).map((bar) => lowsOn('oj', bar)), Array(4).fill('G1 C3'));
  says(mistakes[2].fix, 'add the right hand, first only in bar 9', lowsOn('oj', 9), 'G1 C3');

  const [end, two, soft] = drills;
  says(end.how, 'The end of When the Saints, bars 12 to 15. You begin with bars 14 and 15', [end.song.id, end.song.level, end.within, end.start, end.bars, all('sa').filter((bar) => tune('sa', bar).length).at(-1)], ['sa', 2, [12, 15], 14, 2, 15]);
  says(end.how, 'Bar 14 has two low notes, C on 1 and G on 3. On 3 both hands move', [lowsOn('sa', 14), both('sa', 14)], ['C1 G3', [[1, 3], [1, 3]]]);
  says(end.how, 'Bars 12 and 13 have F and C', lows('sa', [12, 13]), 'F C');
  says(two.how, 'In bars 9 to 11 of Ode to Joy the left hand plays G on 1 and C on 3. In bar 12 it waits for two beats. Then the left thumb plays the last note', [two.song.id, two.within, ...range(9, 12).map((bar) => lowsOn('oj', bar)), fingers(left('oj', 12)), right('oj', 12).at(-1).at], ['oj', [9, 12], 'G1 C3', 'G1 C3', 'G1 C3', 'G3', '1', 2]);
  says(soft.how, 'The first line of Ode to Joy, without the app', soft.kind, 'tries');
  says(soft.how, 'The left hand plays C, G, C, G', lows('oj', range(1, 4)), 'C G C G');

  const ode = song(5, 'oj');
  says(ode.how, 'Bars 8 to 11 first: G on 1, C on 3. Bar 16 has the same two notes', [ode.loop, twoIn('oj')], [[8, 11], odeTwo]);
  says(ode.how, 'In bar 12 the left hand does not play on the 1. It waits for beat 3, where its G belongs to the tune', [lowsOn('oj', 12), keys(left('oj', 12, 1))], ['G3', 'G3']);
  const saints = song(5, 'sa');
  says(saints.how, 'Bar 14 is the only one with two low notes: C on 1, and G with the thumb on 3, together with the D of the right hand', [twoIn('sa'), fingers(left('sa', 14)), right('sa', 14).find(({ at }) => at === 3).key], [saintsTwo, '5 1', 'D4']);
  says(saints.how, 'So begin with bars 12 to 15', saints.loop, [12, 15]);
  const noak = song(5, 'gn');
  says(noak.how, 'Bars 1 to 4 come again at the end, so play them first', [same('gn', range(9, 12), range(1, 4)), lows('gn', range(9, 12)) === lows('gn', range(1, 4)), noak.loop], [true, true, [1, 4]]);
  says(noak.how, 'Bar 3 has two low notes, C on 1 and G on 3. In bar 8 it is G, then C, and both hands change on 3', [lowsOn('gn', 3), lowsOn('gn', 8), both('gn', 8)], ['C1 G3', 'G1 C3', [[1, 3], [1, 3]]]);
  const musicians = song(5, 'vm');
  says(musicians.how, 'The left thumb begins, and in bar 4 it comes in once more on beat 4', [left('vm', 0).map(({ key, finger }) => [key, finger]), left('vm', 4).at(-1).at, left('vm', 4).at(-1).finger], [[['G3', 1]], 4, 1]);
  says(musicians.how, 'The low notes on each 1 are soft: C, C, G, C, four times', all('vm').map((bar) => left('vm', bar).find(({ at }) => at === 1).key[0]).join(' '), Array(4).fill('C C G C').join(' '));
  const bass = song(5, 'lb');
  const deep = piece('lb', bass.level).bars.flatMap(({ chords }, i) => left('lb', i + 1, bass.level).map((note, n) => ({ ...note, chord: chords[n].name })));
  says(bass.how, 'Play the note with the same letter, on 1 and on 3', [deep.every(({ key, chord }) => key[0] === chord[0]), [...new Set(deep.map(({ at }) => at))]], [true, [1, 3]]);
  says(bass.how, 'Finger 5 plays the second C below middle C, 2 plays F, 1 plays G. For Am the thumb moves to A', [...new Set(deep.map(({ key, finger, chord }) => `${chord} ${key} ${finger}`))].sort(), ['Am A2 1', 'C C2 5', 'F F2 2', 'G G2 1']);
}

// ---------- what nobody has looked at ----------

/** The texts of a step that the player reads. The goal of an exercise with bars is compared by a rule. */
const textsOf = ({ goal, check, points, mistakes, drills, songs, enough, note, fun }) => [
  goal, check.task, check.first, ...check.tools.map((tool) => tool.song?.how), ...check.items.flatMap(({ ask, alone }) => [ask, alone?.task, ...(alone?.tools ?? []).map((tool) => tool.song?.how)]),
  ...points.map(({ text }) => text), ...mistakes.flatMap(({ mistake, notice, fix }) => [mistake, notice, fix]), ...drills.flatMap((drill) => [drill.how, drill.within ? '' : drill.goal]), ...songs.map(({ how }) => how), ...enough, note, fun,
].filter(Boolean);
for (const [i, one] of steps.slice(0, 5).entries()) for (const text of new Set(textsOf(one))) {
  const rest = (quoted.get(text) ?? []).reduce((left, words) => left.replace(words, ''), plain(text));
  // "A bar lies between upright lines" names none, and neither does "bar 1" in "You start again from bar 1".
  const [named] = /[^.?]*\bbars? \d+[^.?]*/i.exec(rest.replace('You start again from bar 1 after every slip', '')) ?? [];
  if (named) problems.push(`step ${i + 1}: nobody has held this against the notes: "${named.trim()}", from "${plain(text).slice(0, 60)}…"`);
}

// ---------- the pictures of a few bars ----------

/** A hand of a picture: "E4:1,3 -:1 | …" as notes with their bar and their beat. */
const drawn = (text) => text.split('|').map((bar) => { let at = 1; return bar.trim().split(/\s+/).map((one) => { const [key, long, finger] = one.split(/[:,]/); const note = { key, at, beats: Number(long), finger: finger && Number(finger) }; at += note.beats; return note; }); });
/** A picture shows these bars of a song. 0 is a bar of silence. In the bar `cut` the player stops early, so its notes are shorter than in the tune. */
function shows(show, id, bars, level, cut = 0) {
  const { staff } = show;
  const hands = { r: staff.r && drawn(staff.r), l: staff.l && drawn(staff.l) };
  for (const [hand, name] of [['r', 'right'], ['l', 'left']]) hands[hand]?.forEach((list, i) => {
    count += 1;
    const real = bars[i] ? notes(name, id, bars[i], level) : [];
    const seen = list.filter(({ key }) => key !== '-');
    const what = `the picture of bar ${bars[i]} of ${id}, ${name} hand,`;
    if (seen.map(({ key, at }) => `${key}@${at}`).join(' ') !== real.map(({ key, at }) => `${key}@${at}`).join(' ')) problems.push(`${what} shows ${keys(seen)} on ${starts(seen)}, and the tune has ${keys(real)} on ${starts(real)}`);
    else if (bars[i] !== cut && beats(seen) !== beats(real)) problems.push(`${what} shows the lengths ${beats(seen)}, and the tune has ${beats(real)}`);
    else seen.forEach(({ finger, key }, n) => { if (finger && finger !== real[n].finger) problems.push(`${what} has finger ${finger} on ${key}, and the tune has ${real[n].finger}`); });
  });
  // The numbers under a note are the beats on which it sounds. A word among them takes the place of one, like "low F" in "3, low F".
  const upper = (hands.r ?? hands.l).flat().filter(({ key }) => key !== '-' || staff.rests);
  staff.words?.forEach((words, i) => {
    const { at, beats: long } = upper[i];
    words.split(', ').forEach((one, n) => { count += 1; if (/^\d$/.test(one) && (Number(one) !== Math.floor(at) + n || Number(one) >= at + long)) problems.push(`the picture of ${id} has "${words}" under the note on beat ${at}`); });
  });
}
const [, two, three, four, five] = steps;
shows(two.points[3].show, 'jb', [3, 4], 1);
shows(two.points[4].show, 'gn', [6, 7], 1);
shows(two.mistakes[1].show, 'nw', [1, 4], 1);
shows(three.points[3].show, 'oj', [12], 1);
shows(three.points[5].show, 'sa', [2, 12, 0], 1);
shows(three.mistakes[2].show, 'oj', [4, 5], 1);
shows(four.points[1].show, 'ml', [1, 2], 2);
shows(four.points[3].show, 'sa', [2], 2);
shows(four.points[4].show, 'sa', [6, 7], 2, 7);
shows(four.mistakes[1].show, 'ml', [1], 2);
shows(five.points[1].show, 'sa', [10, 11], 2);
shows(five.points[2].show, 'oj', [9], 2);
shows(five.mistakes[2].show, 'oj', [9, 10], 2);
// The words of one picture name a low note, one beat before it is played, and those of another one the hands.
{
  count += 2;
  const [, said] = five.points[1].show.staff.words;
  if (said !== `3, low ${left('sa', 11)[0].key[0]}`) problems.push(`the picture with a low note in the head says "${said}", and the next low note is ${left('sa', 11)[0].key}`);
  const [together, alone] = both('ml', 1);
  const should = together.map((at) => (alone.includes(at) ? 'both' : 'right'));
  if (four.mistakes[1].show.staff.words.join() !== should.join()) problems.push(`the picture of both hands says ${four.mistakes[1].show.staff.words}, and it is ${should}`);
}

console.log(`${count} statements about the notes`);
for (const problem of problems) console.log(`  ${problem}`);
console.log(problems.length ? `${problems.length} problems` : 'no problems');
process.exitCode = problems.length ? 1 : 0;
