// What the new sentences of the piano steps 7 to 21 say about the notes, held against what the app plays, in the manner of
// piano-words.mjs: every sentence is quoted here with the notes it speaks of. The pictures are compared with their bars: notes,
// lengths, fingers, words. A new sentence that names a bar and is not quoted here is only noticed with the second line below.
//   node tools/tests/piano-words-spring.mjs
//   node tools/tests/piano-words-spring.mjs app <app of an older version>   (then also: which new sentence that names a bar is not quoted here)
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

globalThis.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const app = path.resolve(process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '../../app'));
const loader = async (root) => { const { runnerImport } = await import(pathToFileURL(createRequire(path.join(root, 'package.json')).resolve('vite')).href); return async (file) => (await runnerImport(path.join(root, 'src', file), { configFile: false, root, logLevel: 'error' })).module; };
const load = await loader(app);
const [{ steps }, { pianoLibrary, excerpt }, { arrange }, { steps: guitar }] = await Promise.all(['lessons/piano/road.ts', 'lessons/piano/songs.ts', 'piano/music/arrange.ts', 'lessons/guitar.ts'].map(load));

const problems = [];
let count = 0;
const plain = (text) => text.replaceAll('\u00a0', ' ').replaceAll('\u2011', '-');

// ---------- the notes ----------

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
const nameOf = (key) => `${NAMES[key % 12]}${Math.floor(key / 12) - 1}`;
const whiteOf = (name) => 'CDEFGAB'.indexOf(name[0]) + 7 * Number(name.at(-1));
const made = new Map();
function piece(id, level, view = 'tune') {
  const name = `${id} ${level} ${view}`;
  if (!made.has(name)) made.set(name, arrange(excerpt(pianoLibrary.find((song) => song.id === id).piano, { view }), level));
  return made.get(name);
}
const barOf = (id, bar, level, view) => (bar ? piece(id, level, view).bars[bar - 1] : piece(id, level, view).pickup);
/** The notes of one hand in a bar. Bars and beats count from 1, bar 0 is the upbeat. */
const notes = (hand, id, bar, level, view) => (barOf(id, bar, level, view)?.[hand] ?? []).filter(({ keys }) => keys.length)
  .map(({ keys, at, beats, fingers, word }) => ({ key: keys.map(nameOf).join('+'), at: Math.round((at + 1) * 1000) / 1000, beats, finger: fingers.join('-'), word: word ?? '' }));
const right = (id, bar, level = 1, view) => notes('right', id, bar, level, view);
const left = (id, bar, level = 2, view) => notes('left', id, bar, level, view);
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const all = (id) => range(1, piece(id, 1).bars.length);
const keys = (list) => list.map(({ key }) => key).join(' ');
const fingers = (list) => list.map(({ finger }) => finger).join(' ');
const beats = (list) => list.map((note) => note.beats).join(' ');
const starts = (list) => list.map(({ at }) => at).join(' ');
const sung = (list) => list.map(({ word }) => word).join(' ');
const chords = (id, bar) => barOf(id, bar, 1).chords.map(({ name, at }) => name + (at ? `@${at + 1}` : '')).join(' ');
const row = (id, from, to) => range(from, to).map((bar) => chords(id, bar)).join(', ');
const barsWith = (id, chord, from, to) => range(from, to).filter((bar) => chords(id, bar).split(' ').some((one) => one.split('@')[0] === chord));
const changesOn3 = (id, from, to) => range(from, to).filter((bar) => chords(id, bar).includes('@3'));
const same = (id, bars, others) => bars.every((bar, i) => { const a = right(id, bar); const b = right(id, others[i]); return keys(a) === keys(b) && beats(a) === beats(b); });
const sameFingers = (id, bars, others) => bars.every((bar, i) => fingers(right(id, bar)) === fingers(right(id, others[i])));
/** All notes of the tune in order, each with its bar. */
const line = (id, from = 0, to = all(id).length) => range(from, to).flatMap((bar) => right(id, bar).map((note) => ({ ...note, bar })));
const place = ({ key, finger }) => whiteOf(key) - Number(finger);
const jumps = (id, from, to) => line(id, from, to).slice(1).map((note, i) => ({ to: note, from: line(id, from, to)[i], wide: Math.abs(whiteOf(note.key) - whiteOf(line(id, from, to)[i].key)) }));
const first = (list) => list[0];
const last = (list) => list.at(-1);
const kf = ({ key, finger }) => `${key} ${finger}`;
const uniq = (list) => [...new Set(list)];
/** The bars in which the hand moves: a key comes with another finger than before, or a finger with another key. */
const newPlaces = (id) => {
  let has = new Map();
  return line(id).flatMap(({ key, finger, bar }) => {
    const moves = [...has].some(([other, its]) => (other === key) !== (its === finger));
    if (moves) has = new Map();
    has.set(key, finger);
    return moves ? [bar] : [];
  });
};

// ---------- the sentences ----------

const quoted = new Map();
function says(text, words, is, should = true) {
  count += 1;
  if (!plain(text).includes(words)) { problems.push(`these words are gone: "${words}", from "${plain(text).slice(0, 80)}…"`); return; }
  quoted.set(text, [...(quoted.get(text) ?? []), words]);
  if (JSON.stringify(is) !== JSON.stringify(should)) problems.push(`"${words}" is not so: it is ${JSON.stringify(is)}, not ${JSON.stringify(should)}`);
}
const step = (id) => steps.find((one) => one.id === id);
/** The words beside a song. When the step does not have it any more, what is said here about it has to go as well. */
const song = (at, id, which = () => true) => {
  const entry = step(at).songs.find((one) => one.id === id && which(one));
  if (!entry) problems.push(`${at} does not have the song "${id}" like this any more`);
  return entry?.how ?? '';
};

/** A picture of notes, bar by bar: `bars` names the bars of the song, 0 is the upbeat. */
const drawn = (text) => text.split('|').map((bar) => { let at = 1; return bar.trim().split(/\s+/).map((one) => { const [key, long, finger] = one.split(/[:,]/); const note = { key, at, beats: Number(long), finger: finger ?? '' }; at += note.beats; return note; }); });
function shows({ staff }, id, bars, level, view) {
  for (const [hand, name] of [['r', 'right'], ['l', 'left']]) { if (!staff[hand]) continue;
    drawn(staff[hand]).forEach((list, i) => {
      count += 1;
      const seen = list.filter(({ key }) => key !== '-');
      const real = bars[i] === null ? [] : notes(name, id, bars[i], level, view);
      const what = `the picture of bar ${bars[i]} of ${id}, ${name} hand`;
      const shift = bars[i] === 0 ? seen[0]?.at - real[0]?.at || 0 : 0;
      if (seen.map(({ key, at }) => `${key}@${Math.round(at * 1000) / 1000}`).join(' ') !== real.map(({ key, at }) => `${key}@${at + shift}`).join(' ')) problems.push(`${what} shows ${keys(seen)} on ${starts(seen)}, and the tune has ${keys(real)} on ${starts(real)}`);
      else if (beats(seen) !== beats(real)) problems.push(`${what} shows the lengths ${beats(seen)}, and the tune has ${beats(real)}`);
      else seen.forEach(({ finger, key }, n) => { if (finger && finger !== real[n].finger) problems.push(`${what} has finger ${finger} on ${key}, and the tune has ${real[n].finger}`); });
    });
  }
}
/** The words under a picture are the words that are sung there. An empty one stands for a note without its own syllable. */
function sings({ staff }, id, bars) {
  count += 1;
  const real = bars.flatMap((bar) => right(id, bar).map(({ word }) => word));
  if (staff.words.some((word, i) => word && real[i] !== word)) problems.push(`the picture of ${id} has the words ${staff.words}, and the tune has ${real}`);
}
/** Keys in a picture against the keys and fingers that the left hand has in a bar. */
const inKeys = (show, hand) => (show.keys[hand] ?? []).map(([key, finger]) => `${nameOf(key)} ${finger}`).join(', ');
const heldBy = (note) => note.key.split('+').map((key, i) => `${key} ${note.finger.split('-')[i]}`).join(', ');
/** Every rhythm of the echo stands in two bars of a song of the step, one after the other. */
function fromSongs(id) {
  const at = step(id);
  const inBars = (name, hand, level, view) => all(name).slice(1).map((bar) => range(bar - 1, bar).map((one) => (barOf(name, one, level, view)?.[hand] ?? []).map((note) => note.beats).join(' ')).join(' | '));
  // A page of chords counts with the tune that belongs to it and with its own changes.
  const bars = at.songs.flatMap(({ id: name, view }) => [...inBars(name, 'right', 1), ...(view === 'chords' ? inBars(name, 'right', 3, 'chords') : [])]);
  at.rhythms.forEach((rhythm) => { count += 1; if (!bars.includes(rhythm)) problems.push(`${id}: the rhythm "${rhythm}" is in no song of the step`); });
}

// ---------- 7 ----------
says(song('moving-hand', 'cc'), 'The second half. Step 11 brings the rest', [step('moving-hand').songs.find(({ id }) => id === 'cc').bars, right('cc', 9).length, all('cc').length], [[9, 16], 1, 16]);
says(song('moving-hand', 'cc'), 'G with 5, then 4, in bar 3, and D with 1, then 2, in bar 5', [keys(right('cc', 11)), fingers(right('cc', 11)), keys(right('cc', 13)), fingers(right('cc', 13))], ['G4 G4', '5 4', 'D4 D4', '1 2']);

// ---------- 8 ----------
{
  const how = song('c-and-g7', 'bd');
  says(how, 'on four keys with fingers 1 to 4: the B just below middle C, then C, D and E', uniq(line('bd', 0, 4).map(kf)).sort(), ['B3 1', 'C4 2', 'D4 3', 'E4 4']);
  says(how, 'C, G7, G7, C', row('bd', 1, 4), 'C, G7, G7, C');
  says(how, 'In bar 3 only the A lies between your thumbs', [kf(first(right('bd', 3))), left('bd', 3, 3)[0].key, left('bd', 3, 3)[0].finger, whiteOf('B3') - whiteOf('G3')], ['B3 1', 'F3+G3', '2-1', 2]);
  fromSongs('c-and-g7');
}

// ---------- 9 ----------
{
  const at = step('f-chord'); const { check, points, mistakes, drills } = at;
  says(check.task, 'bars 8 to 12 of Oh! Susanna with both hands', [check.tools[1].song.id, check.tools[1].song.level, check.tools[1].within], ['os', 3, [8, 12]]);
  says(check.items[2].ask, 'Did F come on the 1 of bar 9, together with “Oh”', [chords('os', 9), first(right('os', 9)).word, first(right('os', 9)).at, first(left('os', 9, 3)).key], ['F', 'Oh!', 1, 'F3+A3']);
  says(points[3].text, 'bars 8 and 9 of Oh! Susanna', [chords('os', 8), chords('os', 9)], ['C', 'F']);
  says(points[3].text, 'At “Oh! Susanna” it does not fit', [keys(right('os', 9)), sung([...right('os', 9), ...right('os', 10)]).startsWith('Oh! Su- san- na,')], ['F4 F4', true]);
  shows(points[3].show, 'os', [8, 9], 3);
  says(points[4].text, 'Twinkle, Oh! Susanna, When the Saints and Blott en dag are four of them, and all four come in this step', ['tw', 'os', 'sa', 'bd'].map((id) => [uniq(all(id).flatMap((bar) => chords(id, bar).split(' ').map((one) => one.split('@')[0])).filter(Boolean)).sort().join(' '), at.songs.some((entry) => entry.id === id)]), Array(4).fill(['C F G7', true]));
  says(mistakes[1].fix, 'hold the long note in bar 8 and lay the left hand on F during beats 3 and 4', [beats(right('os', 8)), chords('os', 9)], ['4', 'F']);
  says(mistakes[1].fix, 'play both hands on the 1 of bar 9 and stop', [first(right('os', 9)).at, first(left('os', 9, 3)).at], [1, 1]);
  says(mistakes[2].notice, 'In bar 11 of Oh! Susanna it plays G7, because the tune begins with a G', [first(right('os', 11)).key, chords('os', 11)], ['G4', 'C']);
  says(mistakes[2].fix, 'bars 9 to 12 without playing: F, F, C, G7', row('os', 9, 12), 'F, F, C, G7');
  says(drills[1].how, 'F in bars 9 and 10, C in bar 11, G7 in bar 12', row('os', 9, 12), 'F, F, C, G7');
  says(drills[1].how, 'You begin with bars 8 and 9', [drills[1].within[0], drills[1].bars, drills[1].start ?? 8], [8, 2, 8]);
  says(drills[1].how, 'In bar 11 the tune begins with a G, but the left hand is on C already', [first(right('os', 11)).key, first(left('os', 11, 3)).key], ['G4', 'C3+G3']);
  says(drills[2].how, 'Bars 9 to 12 with both hands: C, F, G7, C', [row('bd', 9, 12), drills[2].within], ['C, F, G7, C', [9, 12]]);
  says(drills[2].how, 'At the end of bar 10, after a long note, your right thumb goes down to D', right('bd', 10).slice(1, 3).map((note) => [kf(note), note.beats]), [['A4 3', 2], ['D4 1', 0.5]]);
  says(drills[2].how, 'From F to G7 finger 2 of the left hand stays, and only the thumb moves', [10, 11].map((bar) => heldBy(left('bd', bar, 3)[0])), ['F3 2, A3 1', 'F3 2, G3 1']);
  says(song('f-chord', 'sa'), 'In bars 2, 4, 8 and 12 the tune is silent on 1, and the left hand plays there alone', range(1, 15).filter((bar) => right('sa', bar)[0]?.at > 1 && left('sa', bar, 3)[0].at === 1), [2, 4, 8, 12]);
  says(song('f-chord', 'sa'), 'F comes once, for two bars: 11 and 12', barsWith('sa', 'F', 1, 16), [11, 12]);
  const bd = song('f-chord', 'bd');
  says(bd, 'Bars 5 to 7 and 13 to 15 repeat 1 to 3', [same('bd', [5, 6, 7], [1, 2, 3]), same('bd', [13, 14, 15], [1, 2, 3])], [true, true]);
  says(bd, 'The hand moves after the long notes in bars 8, 10 and 12', jumps('bd').filter(({ from, to }) => Math.abs(place(from) - place(to)) > 1).map(({ from, to }) => [to.bar, to.at >= 4, from.beats >= 2]), [[8, true, true], [10, true, true], [12, true, true]]);
  says(bd, 'In bar 9 it opens for high C', right('bd', 9).slice(3, 5).map(kf), ['G4 3', 'C5 5']);
  says(bd, 'In bar 12 finger 4 takes over the E from finger 2', right('bd', 12).slice(0, 2).map((note) => [kf(note), note.beats]), [['E4 2', 3], ['E4 4', 0.5]]);
  fromSongs('f-chord');
}

// ---------- 10 ----------
{
  const at = step('three-beats'); const { check, points, mistakes, drills } = at;
  says(check.task, 'bars 1 to 8 of My Bonnie with both hands, with one low note in each bar', [check.tools[0].song.id, check.tools[0].song.level, check.tools[0].within, range(1, 8).every((bar) => left('bon', bar).length === 1 && left('bon', bar)[0].beats === 3)], ['bon', 2, [1, 8], true]);
  says(check.items[2].ask, '“My”, the last note of bar 4', last(right('bon', 4)).word, 'My');
  says(check.items[3].ask, 'the first low note with “Bon-”', [left('bon', 0).length, first(right('bon', 1)).word, first(left('bon', 1)).at], [0, 'Bon-', 1]);
  shows(points[0].show, 'bon', [1, 2], 2);
  says(points[1].text, 'So “My” comes on 3, before the first full bar', [sung(right('bon', 0)), right('bon', 0)[0].beats], ['My', 1]);
  says(points[1].text, 'Amazing Grace begins in the same way', [right('ag', 0).length, right('ag', 0)[0].beats], [1, 1]);
  shows(points[1].show, 'bon', [0, 1], 2); sings(points[1].show, 'bon', [0, 1]);
  says(points[2].text, 'In bar 3 of My Bonnie the thumb plays G and then E, two keys down', [right('bon', 3).map(kf), whiteOf('G4') - whiteOf('E4')], [['G4 1', 'E4 1'], 2]);
  says(points[2].text, 'In bar 4 the tune is silent for two beats', [right('bon', 4)[0].at, kf(right('bon', 4)[0])], [3, 'G4 1']);
  shows(points[2].show, 'bon', [3, 4], 1);
  says(points[4].text, 'In bar 2 of Amazing Grace, “grace” lasts two beats', [right('ag', 2)[0].word, right('ag', 2)[0].beats], ['grace', 2]);
  shows(points[4].show, 'ag', [2, 3], 1); sings(points[4].show, 'ag', [2, 3]);
  says(mistakes[0].notice, 'In My Bonnie the “My” at the end of bar 4 comes late, and so does the “Bon-” after it', [last(right('bon', 4)).word, first(right('bon', 5)).word], ['My', 'Bon-']);
  says(mistakes[0].fix, 'the last note of bar 4 and the first one of bar 5: G with the thumb, E with finger 5', [kf(last(right('bon', 4))), kf(first(right('bon', 5)))], ['G4 1', 'E5 5']);
  says(mistakes[0].fix, 'then bars 4 and 5, then bars 3 to 5', true);
  says(drills[0].how, 'The left hand plays C, F, C, C, one in each bar', range(1, 4).map((bar) => keys(left('bon', bar))), ['C3', 'F3', 'C3', 'C3']);
  says(drills[0].how, 'Bar 3 is the hard one: the left hand comes back from F to C, and right after it the right thumb goes down to E', [keys(left('bon', 2)), keys(left('bon', 3)), kf(right('bon', 3)[1]), right('bon', 3)[1].at], ['F3', 'C3', 'E4 1', 2]);
  says(drills[2].how, 'The beginning of the chorus of My Bonnie: C, C, F, G7, two notes on each 1', [row('bon', 17, 20), drills[2].within, left('bon', 17, 3)[0].key], ['C, C, F, G7', [17, 20], 'C3+G3']);
  says(drills[2].how, 'In bar 18 the right hand moves one key up, and finger 3 takes high C', [place(first(right('bon', 18))) - place(first(right('bon', 17))), kf(first(right('bon', 18)))], [1, 'C5 3']);
  says(drills[2].how, 'From F to G7 only the left thumb moves, from A to G', [19, 20].map((bar) => heldBy(left('bon', bar, 3)[0])), ['F3 2, A3 1', 'F3 2, G3 1']);
  const verse = song('three-beats', 'bon', ({ level }) => level === 2); const chorus = song('three-beats', 'bon', ({ level }) => level === 3);
  says(verse, 'F comes in bars 2, 10 and 13, G in bars 7, 8 and 14', [barsWith('bon', 'F', 1, 16), barsWith('bon', 'G7', 1, 16)], [[2, 10, 13], [7, 8, 14]]);
  says(verse, 'begins with the thumb on the G above middle C, and finger 5 takes the high E', [kf(first(right('bon', 0))), kf(first(right('bon', 1)))], ['G4 1', 'E5 5']);
  says(chorus, 'Half of the bars have one long note in the right hand', range(17, 32).filter((bar) => beats(right('bon', bar)) === '3').length, 8);
  says(chorus, 'with two low notes on each 1, as soft as the single note was', [starts(left('bon', 17, 3)), first(left('bon', 17, 3)).key.split('+').length, at.songs.findIndex(({ id, level }) => id === 'bon' && level === 2) < at.songs.findIndex(({ id, level }) => id === 'bon' && level === 3)], ['1', 2, true]);
  says(chorus, 'F comes twice, with the second “bring” of a line', [barsWith('bon', 'F', 17, 32), ...[[17, 24], [25, 32]].map(([a, b]) => line('bon', a, b).filter(({ word }) => word.toLowerCase() === 'bring').map(({ bar }) => bar)[1])], [[19, 27], 19, 27]);
  const grace = song('three-beats', 'ag');
  says(grace, 'The hand moves in bars 5, 6, 10 and 13', newPlaces('ag'), [5, 6, 10, 13]);
  says(grace, 'In bar 8 the left hand plays the 1 alone, and “I” comes on 3', [first(left('ag', 8)).at, right('ag', 8).map(({ at: beat, word }) => [beat, word])], [1, [[3, 'I']]]);
  says(grace, 'Bars 5 to 8 are a good place to begin', at.songs.find(({ id }) => id === 'ag')?.loop, [5, 8]);
  const bra = song('three-beats', 'bra');
  says(bra, 'thumb on E, finger 5 on high C', [kf(first(right('bra', 0))), kf(first(right('bra', 3)))], ['E4 1', 'C5 5']);
  says(bra, 'In bars 8 and 12 the thumb plays middle C twice, and then finger 5 takes high C', [8, 12].map((bar) => [...right('bra', bar).slice(-2), first(right('bra', bar + 1))].map(kf)), Array(2).fill(['C4 1', 'C4 1', 'C5 5']));
  fromSongs('three-beats');
  drills[1].rhythms.forEach((rhythm) => { count += 1; const has = ['bon', 'ag', 'bra'].some((id) => all(id).slice(1).some((bar) => [bar - 1, bar].map((one) => barOf(id, one, 1).right.map((note) => note.beats).join(' ')).join(' | ') === rhythm)); if (!has) problems.push(`the echo "${rhythm}" is in no song of step 10`); });
}

// ---------- 11 ----------
{
  const { points, drills } = step('thumb-under');
  const run = [...right('cc', 7), ...right('cc', 8), ...right('cc', 9)];
  says(points[4].text, 'the tune jumps up to high C and runs down a whole scale to middle C: 5 4 3 2 1, and then finger 3 goes over the thumb to E', [keys(run), fingers(run)], ['C4 C5 B4 A4 G4 F4 E4 D4 C4', '1 5 4 3 2 1 3 2 1']);
  shows(points[4].show, 'cc', [7, 8, 9], 1);
  shows(points[6].show, 'mou', [2], 1);
  count += 1; if (points[6].show.staff.words.join() !== right('mou', 2).map(({ key }) => key[0] + (key[1] === '#' ? ' sharp' : key[1] === 'b' ? ' flat' : '')).join()) problems.push('the names under the picture of the three signs are not the notes');
  says(drills[2].how, 'First only bars 8 and 9 of the Can-can. F with the thumb, then finger 3 goes over it to E', [drills[2].start, right('cc', 8).slice(1, 3).map(kf)], [8, ['F4 1', 'E4 3']]);
  says(drills[2].how, 'bar 7 joins in, and you have the way from middle C up to high C and all the way down', [drills[2].within, keys(run)], [[7, 9], 'C4 C5 B4 A4 G4 F4 E4 D4 C4']);
  says(song('thumb-under', 'cc'), 'The whole dance. The second half is from step 7', ['thumb-under', 'moving-hand'].map((id) => step(id).songs.find((entry) => entry.id === 'cc').bars ?? 'all'), ['all', [9, 16]]);
  says(song('thumb-under', 'cc'), 'In bar 7 the thumb plays middle C, finger 5 takes high C, and the tune runs down all eight keys', [right('cc', 7).slice(0, 2).map(kf), run.slice(1).length], [['C4 1', 'C5 5'], 8]);
  const mou = song('thumb-under', 'mou');
  says(mou, 'Four bars, twice', [same('mou', range(5, 8), range(1, 4)), sameFingers('mou', range(5, 8), range(1, 4)), all('mou').length], [true, true, 8]);
  says(mou, 'In bar 2 fingers 4, 2 and 4 slide one key down and play the same again', right('mou', 2).map(kf), ['D#5 4', 'B4 2', 'D#5 4', 'D5 4', 'Bb4 2', 'D5 4']);
  says(mou, 'In bar 3 the thumb takes C right after the E, so finger 5 reaches the high A', right('mou', 3).slice(4).map(kf), ['E5 5', 'C5 1', 'E5 2', 'A5 5']);
  const can = song('thumb-under', 'can');
  says(can, 'two beats for each note', uniq(line('can', 1, 8).map((note) => note.beats)), [2]);
  says(can, 'Nearly all of it moves from key to key', [jumps('can', 1, 9).filter(({ wide }) => wide > 1).length, jumps('can', 1, 9).length], [1, 16]);
  says(can, 'In bar 3 finger 2 goes over the thumb to G, in bar 7 finger 3 to E', [right('can', 3).map(kf), right('can', 7).map(kf)], [['A4 1', 'G4 2'], ['F4 1', 'E4 3']]);
  fromSongs('thumb-under');
}

// ---------- 12 ----------
{
  const { check, points, mistakes, drills } = step('read-jumps');
  /** The jumps over an octave without a rest before them. In bar 8 there is one more, down to middle C, with a whole beat of rest. */
  const octave = jumps('bra').filter(({ wide, from, to }) => wide === 7 && !(from.bar === to.bar && from.at + from.beats < to.at));
  says(check.items[1].ask, 'the wide jumps into bar 9 and bar 13', octave.map(({ from, to }) => [from.key, to.key, to.bar]), [['C4', 'C5', 9], ['C4', 'C5', 13]]);
  says(check.items[2].ask, 'in one place from bar 4 to the rest in bar 6', [uniq([...line('bra', 4, 5), first(right('bra', 6))].map(place)).length, right('bra', 6)[1].at], [1, 3]);
  says(points[0].text, 'Brahms’ Lullaby begins with one, from E to G', [keys([...right('bra', 0), first(right('bra', 1))]), whiteOf('G4') - whiteOf('E4')], ['E4 E4 G4', 2]);
  shows(points[0].show, 'bra', [0, 1], 1);
  { count += 1; const said = ['start', ...jumps('bra', 0, 1).map(({ wide }) => (wide === 0 ? 'same' : wide === 1 ? 'step' : 'jump'))]; if (said.join() !== points[0].show.staff.words.join()) problems.push(`the words step, jump, same are ${points[0].show.staff.words}, and it is ${said}`); }
  says(points[3].text, 'In bar 2 of Drunken Sailor the tune climbs from D to F to A', right('ds', 2).slice(1).map(({ key }) => key), ['D4', 'F4', 'A4']);
  says(points[3].text, 'Each time a key is left out, and a finger with it: 1, 3, 5', fingers(right('ds', 2).slice(1)), '1 3 5');
  shows(points[3].show, 'ds', [2], 1); sings(points[3].show, 'ds', [2]);
  says(points[4].text, 'In bar 8 of Brahms’ Lullaby the thumb plays middle C, and the next note is high C', [kf(last(right('bra', 8))), kf(first(right('bra', 9)))], ['C4 1', 'C5 5']);
  says(points[4].text, 'Finger 5 played it just before the rest', [kf(right('bra', 8)[0]), right('bra', 8)[0].beats, right('bra', 8)[1].at], ['C5 5', 1, 3]);
  shows(points[4].show, 'bra', [8, 9], 1);
  says(points[5].text, 'In Brahms’ Lullaby bars 13 and 14 are bars 9 and 10 once more', [same('bra', [13, 14], [9, 10]), sameFingers('bra', [13, 14], [9, 10])], [true, true]);
  says(points[5].text, 'In My Bonnie the first four bars return as bars 9 to 12', same('bon', range(9, 12), range(1, 4)));
  shows(points[5].show, 'bra', [13, 14], 1); sings(points[5].show, 'bra', [13, 14]);
  says(mistakes[1].notice, 'In bars 4 and 5 of Brahms’ Lullaby your thumb does not stay above D', [4, 5].map((bar) => right('bra', bar).some((note) => kf(note) === 'D4 1')), [true, true]);
  says(mistakes[1].fix, 'Lay your fingers on D, E, F, G and A', [uniq(line('bra', 4, 5).map(kf)).sort((a, b) => a.at(-1) - b.at(-1)).join(', '), inKeys(mistakes[1].show, 'r')], Array(2).fill('D4 1, E4 2, F4 3, G4 4, A4 5'));
  says(mistakes[2].notice, '“Mit” in bar 4 of Brahms’ Lullaby sounds wrong, because you play E instead of D', right('bra', 4).find(({ word }) => word === 'mit').key, 'D4');
  says(mistakes[2].fix, 'From G with finger 4 down to D with the thumb, two keys are left out', [right('bra', 4).slice(1, 3).map(kf), whiteOf('G4') - whiteOf('D4') - 1], [['G4 4', 'D4 1'], 2]);
  shows(mistakes[2].show, 'bra', [4], 1); sings(mistakes[2].show, 'bra', [4]);
  const three = line('bra', 4, 6);
  says(drills[0].how, 'Bars 4 to 6 of Brahms’ Lullaby, first two of them. Lay your right hand on D, E, F, G, A and leave it there. Only the last F gets finger 2', [drills[0].within, drills[0].bars, uniq(three.slice(0, -1).map(kf)).sort((a, b) => a.at(-1) - b.at(-1)), kf(last(three))], [[4, 6], 2, ['D4 1', 'E4 2', 'F4 3', 'G4 4', 'A4 5'], 'F4 2']);
  says(drills[0].how, 'because the hand sets off for bar 7', place(first(right('bra', 7))) > place(right('bra', 6)[0]));
  says(drills[0].how, 'The left thumb plays G in every bar', range(4, 6).map((bar) => left('bra', bar).map(kf).join()), ['G3 1', 'G3 1', 'G3 1']);
  says(drills[1].how, 'Bars 5 to 8 of Tryggare kan ingen vara. The left hand plays F, C, G7, C', [drills[1].song.id, drills[1].within, drills[1].song.level, row('try', 5, 8)], ['try', [5, 8], 3, 'F, C, G7, C']);
  says(drills[1].how, 'The tune jumps up to high C, down to E and down to B', jumps('try', 5, 8).filter(({ wide, to, from }) => wide > 1 && !(to.key === 'A4') && !(to.key === 'G4') && from.bar === to.bar && to.key !== 'D4').map(({ to }) => `${to.key} in ${to.bar}`), ['C5 in 5', 'E4 in 6', 'B3 in 7']);
  says(drills[1].how, 'In bar 7 only the A lies between your thumbs', [kf(right('try', 7)[2]), heldBy(left('try', 7, 3)[0]), whiteOf('B3') - whiteOf('G3')], ['B3 1', 'F3 2, G3 1', 2]);
  const two = song('read-jumps', 'bra'); const bun = song('read-jumps', 'bun');
  says(two, 'The hardest jumps go into bars 9 and 13: the thumb plays middle C twice, and then finger 5 takes high C', [octave.map(({ to }) => to.bar), [8, 12].map((bar) => [...right('bra', bar).slice(-2), first(right('bra', bar + 1))].map(kf).join(', '))], [[9, 13], Array(2).fill('C4 1, C4 1, C5 5')]);
  says(two, 'during the rest in bar 8 and during the long G in bar 12', [right('bra', 8)[1].at - 1 - right('bra', 8)[0].beats, right('bra', 12)[0].key, right('bra', 12)[0].beats], [1, 'G4', 2]);
  says(song('read-jumps', 'try'), 'two notes for each chord', uniq(range(1, 8).map((bar) => left('try', bar, 3).map(({ key }) => key.split('+').length).join())), ['2']);
  says(bun, 'A famous song, here without its words', sung(line('bun')).trim(), '');
  says(bun, 'C, E, G and high C with 1, 2, 3 and 5', [...right('bun', 1), ...right('bun', 2)].map(kf), ['C4 1', 'E4 2', 'G4 3', 'C5 5']);
  says(bun, 'Three of these four you know by sight', [/Middle C and G you know/.test(points[2].text), /high C is in the third space/.test(points[2].text), /\bE\b/.test(points[2].text)], [true, true, false]);
  says(bun, 'In bar 12 the tune rests, and the left hand plays alone', range(1, 23).filter((bar) => !right('bun', bar).length && left('bun', bar).length), [12]);
  says(song('read-jumps', 'try'), 'Bars 1 to 7 all have the same rhythm', uniq(range(1, 7).map((bar) => beats(right('try', bar)))).length, 1);
  { const wide = jumps('try'); const top = wide.filter((one) => one.wide === Math.max(...wide.map((x) => x.wide))); says(song('read-jumps', 'try'), 'The widest one goes into bar 5: from middle C with the thumb up to A with finger 4', top.map(({ from, to }) => [kf(from), kf(to), to.bar]), [['C4 1', 'A4 4', 5]]); }
  says(song('read-jumps', 'ds'), 'D, D, C, C, D, D, A, D', range(1, 8).map((bar) => keys(left('ds', bar))[0]).join(', '), 'D, D, C, C, D, D, A, D');
  says(song('read-jumps', 'ds'), 'In bar 5 finger 2 takes over the A from finger 5, so that the hand can climb in bar 6', [uniq(right('ds', 5).map(kf)), right('ds', 6).map(kf)], [['A4 5', 'A4 2'], ['A4 2', 'B4 3', 'C5 4', 'D5 5']]);
  says(song('read-jumps', 'ds'), 'In bar 7 finger 2 goes over the thumb to E', right('ds', 7).slice(-2).map(kf), ['G4 1', 'E4 2']);
  fromSongs('read-jumps');
}

// ---------- 13 ----------
{
  const { points } = step('whole-chords');
  says(points[6].text, 'In Blott en dag you need this change from bar 10 to bar 11', row('bd', 10, 11), 'F, G7');
  says(points[6].text, 'Finger 2 stays on F. The little finger and the thumb both move one key down: C to B, and A to G', [heldBy(left('bd', 10, 4)[0]), heldBy(left('bd', 11, 4)[0]), inKeys(points[6].show, 'l')], ['C3 5, F3 2, A3 1', 'B2 5, F3 2, G3 1', 'B2 5, F3 2, G3 1']);
  says(song('whole-chords', 'sa'), 'Bars 1 to 6 are all C', row('sa', 1, 6), 'C, C, C, C, C, C');
  says(song('whole-chords', 'sa'), 'bars 12 to 15: F, C, C and G7, C', row('sa', 12, 15), 'F, C, C G7@3, C');
  says(song('whole-chords', 'bd'), 'Bars 9 to 12 have a new chord in every bar: C, F, G7, C', row('bd', 9, 12), 'C, F, G7, C');
  says(song('whole-chords', 'bd'), 'From F to G7 finger 2 stays', [10, 11].map((bar) => heldBy(left('bd', bar, 4)[0]).split(', ')[1]), ['F3 2', 'F3 2']);
  says(song('whole-chords', 'bd'), 'At the end of bar 8 pass the right thumb under finger 2 to E', right('bd', 8).slice(0, 2).map((note) => [kf(note), note.beats]), [['C4 2', 3], ['E4 1', 0.5]]);
  says(song('whole-chords', 'bra'), 'The first three bars are C and the next four G7', row('bra', 1, 7), 'C, C, C, G7, G7, G7, G7');
  says(song('whole-chords', 'bra'), 'From bar 8 on every bar has a new chord', range(8, 16).every((bar) => chords('bra', bar) !== chords('bra', bar - 1)));
  // A page of chords has no upbeat. The words say that the singing begins before it does.
  says(song('whole-chords', 'os'), 'Sing the tune: “Oh, I” comes before the 1', [sung(right('os', 0)), right('os', 0, 3, 'chords').length], ['Oh, I', 0]);
  const shape = (chord) => right('os', barsWith('os', chord, 1, 16)[0], 3, 'chords')[0];
  says(song('whole-chords', 'os'), 'C and F with fingers 1, 3, 5, and G7 with 1, 4, 5', ['C', 'F', 'G7'].map((chord) => shape(chord).finger), ['1-3-5', '1-3-5', '1-4-5']);
  const higher = (name) => name.split('+').map((key) => key.slice(0, -1) + (Number(key.at(-1)) + 1)).join('+');
  says(song('whole-chords', 'os'), 'one octave (eight keys) higher', ['C', 'F', 'G7'].map((chord) => shape(chord).key), ['C', 'F', 'G7'].map((chord) => higher(left('os', barsWith('os', chord, 1, 16)[0], 4)[0].key)));
  says(song('whole-chords', 'os'), 'The left hand plays one deep note under each chord', range(1, 16).every((bar) => { const [r, l] = [right('os', bar, 3, 'chords'), left('os', bar, 3, 'chords')]; return starts(r) === starts(l) && l.every(({ key }) => !key.includes('+')); }));
  fromSongs('whole-chords');
}

// ---------- 14 ----------
{
  const { points, drills } = step('pedal');
  says(points[3].text, 'begins with three bars of C, and then G7 comes four times', [row('bra', 1, 7), points[3].show.pedal.join(', ')], ['C, C, C, G7, G7, G7, G7', row('bra', 1, 4)]);
  says(drills[1].how, 'Bars 4 to 7 of Brahms’ Lullaby. You begin with bars 4 and 5. The left hand has only G7', [drills[1].within, drills[1].bars, row('bra', 4, 7)], [[4, 7], 2, 'G7, G7, G7, G7']);
  says(song('pedal', 'bra'), 'in bars 10, 12 and 14 the right hand may leave the long G early', range(1, 16).filter((bar) => right('bra', bar)[0]?.key === 'G4' && right('bra', bar)[0].beats === 2), [10, 12, 14]);
  says(song('pedal', 'can'), 'Every note lasts two beats and gets its own low note and its own pedal, on 1 and on 3', range(1, 8).every((bar) => starts(right('can', bar)) === '1 3' && starts(left('can', bar)) === '1 3'));
  says(song('pedal', 'can'), 'C, G, A, E, F, C, F, G, twice', [[1, 4], [5, 8]].map(([a, b]) => range(a, b).flatMap((bar) => left('can', bar).map(({ key }) => key[0])).join(', ')), Array(2).fill('C, G, A, E, F, C, F, G'));
  const nw = song('pedal', 'nw');
  says(nw, 'The tune from step 2 comes back with whole chords', [steps[1].songs.some(({ id }) => id === 'nw'), uniq(range(1, 8).map((bar) => left('nw', bar, 4)[0].key.split('+').length))], [true, [3]]);
  says(nw, 'The right hand stays on five keys', uniq(line('nw').map(kf)).sort((a, b) => a.at(-1) - b.at(-1)), ['C4 1', 'D4 2', 'E4 3', 'G4 5']);
  says(nw, 'a new pedal on every 1', range(1, 8).every((bar) => starts(left('nw', bar, 4)) === '1'));
  // Two neighbours sound together while the pedal is down, however well the foot does its work.
  says(nw, 'In bars 2, 3, 6 and 7 it blurs a little', uniq(jumps('nw').filter(({ from, to, wide }) => from.bar === to.bar && wide === 1).map(({ to }) => to.bar)), [2, 3, 6, 7]);
  fromSongs('pedal');
}

// ---------- 15 ----------
{
  const ds = song('songs-from-chords', 'ds'); const blo = song('songs-from-chords', 'blo');
  says(ds, 'The tune is from step 12: sing it over the chords', [steps[11].songs.some(({ id, view }) => id === 'ds' && view === 'tune'), right('ds', 0).length], [true, 0]);
  says(ds, 'Each chord lasts two bars, until Am in bar 7', row('ds', 1, 8), 'Dm, Dm, C, C, Dm, Dm, Am, Dm');
  says(ds, 'From Dm to C the whole right hand moves one key down, with the same fingers', [2, 3].map((bar) => heldBy(right('ds', bar, 3, 'chords')[0])), ['D4 1, F4 3, A4 5', 'C4 1, E4 3, G4 5']);
  says(blo, 'For Am, in bars 2, 6 and 13, it is A, with the thumb', [barsWith('blo', 'Am', 1, 16), range(1, 16).filter((bar) => left('blo', bar).some((note) => kf(note) === 'A3 1'))], Array(2).fill([2, 6, 13]));
  says(blo, 'The tune moves mostly by step, up to high A in bar 9', [jumps('blo').filter(({ wide }) => wide <= 1).length / jumps('blo').length > 0.8, line('blo').filter(({ key }) => whiteOf(key) === Math.max(...line('blo').map((note) => whiteOf(note.key)))).map(({ key, bar }) => `${key} in bar ${bar}`)], [true, ['A5 in bar 9']]);
  says(blo, 'Learn bars 9 to 12 first, right hand alone', step('songs-from-chords').songs.find(({ id }) => id === 'blo')?.loop, [9, 12]);
  fromSongs('songs-from-chords');
}

// ---------- 16 ----------
{
  const { check, points, drills } = step('dotted-notes');
  says(check.task, 'bars 1 to 4 of Vintern rasat with both hands, two notes in the left. Then play the first four bars of La donna è mobile', check.tools.map(({ song: { id, level }, within }) => [id, level, within]), [['vin', 3, [1, 4]], ['don', 3, [1, 4]]]);
  says(check.task, 'bars 1 to 4 of Vintern rasat with both hands', check.tools[0].within, [1, 4]);
  says(check.items[0].ask, 'In “ut bland”, was the second note much shorter than the first', right('vin', 2).slice(0, 2).map((note) => [note.word, note.beats]), [['ut', 0.75], ['bland', 0.25]]);
  says(check.items[1].ask, 'Did you hold “le”, the end of “mobile”, until bar 2 was over', [sung(right('don', 2)), last(right('don', 2)).at + last(right('don', 2)).beats], ['mo- bi- le', 4]);
  says(points[0].text, 'at the beginning of the Largo from the New World', beats(right('nw', 1)), '1.5 0.5 2');
  shows(points[0].show, 'nw', [1, 2], 1);
  says(points[2].text, 'the words “ut bland våra” are two pairs, and each pair fits into one single beat: long, then very short', right('vin', 2).slice(0, 4).map((note) => [note.word, note.at, note.beats]), [['ut', 1, 0.75], ['bland', 1.75, 0.25], ['vå-', 2, 0.75], ['ra', 2.75, 0.25]]);
  shows(points[2].show, 'vin', [2], 1); sings(points[2].show, 'vin', [2]);
  for (const show of [check.show, check.items[0].alone.show]) { shows(show, 'vin', [1, 2], 1); sings(show, 'vin', [1, 2]); }
  says(points[3].text, '“bi” leads on to “le”: “mo-bi-le”', right('don', 2).slice(1).map((note) => [note.word, note.beats]), [['bi-', 0.25], ['le', 2]]);
  shows(points[3].show, 'don', [1, 2], 1); sings(points[3].show, 'don', [1, 2]);
  says(points[4].text, 'Near the end of Vintern rasat, “och i lunden” has two of them', [sung(right('vin', 15)), beats(right('vin', 15))], ['och i lun- den', '1.5 0.5 1.5 0.5']);
  says(points[4].text, '“Lun-” starts on beat 3', right('vin', 15).find(({ word }) => word === 'lun-').at, 3);
  says(points[4].text, 'The short “den” comes on that “and”, not before', [last(right('vin', 15)).word, last(right('vin', 15)).at], ['den', 4.5]);
  shows(points[4].show, 'vin', [15], 3);
  says(drills[1].how, '“Ra-sat” is the large pair, over two beats', right('vin', 1).slice(2).map((note) => [note.word, note.beats]), [['ra-', 1.5], ['sat', 0.5]]);
  says(drills[1].how, 'two small pairs, each inside one beat', beats(right('vin', 2).slice(0, 4)), '0.75 0.25 0.75 0.25');
  says(drills[1].how, 'The left hand plays once in each bar and holds, and in bar 3 again on beat 3', range(1, 4).map((bar) => starts(left('vin', bar, 3))), ['1', '1', '1 3', '1']);
  says(drills[2].how, '“Mo-bi-” is the small pair, and it runs into the long “le”', beats(right('don', 2)), '0.75 0.25 2');
  says(drills[2].how, 'The right hand stays on C, D, E, F and G', uniq(line('don', 1, 4).map(kf)).sort((a, b) => a.at(-1) - b.at(-1)), ['C5 1', 'D5 2', 'E5 3', 'F5 4', 'G5 5']);
  says(drills[2].how, 'The left hand plays once in each bar and holds', range(1, 4).map((bar) => beats(left('don', bar, 3))), ['3', '3', '3', '3']);
  const [half, second, whole] = [song('dotted-notes', 'vin', ({ bars }) => bars?.[0] === 1), song('dotted-notes', 'vin', ({ bars }) => bars?.[0] === 9), song('dotted-notes', 'vin', ({ bars }) => !bars)];
  says(half, 'The right hand lies on B, C, D, E and F until bar 7, where the thumb goes down to G', [uniq(line('vin', 1, 7).slice(0, -2).map(kf)).sort((a, b) => a.at(-1) - b.at(-1)), kf(right('vin', 7).at(-2))], [['B4 1', 'C5 2', 'D5 3', 'E5 4', 'F5 5'], 'G4 1']);
  says(half, 'In bar 3 the F chord comes on beat 3, with “blom-”', [chords('vin', 3), right('vin', 3).find(({ at }) => at === 3).word], ['C F@3', 'blom-']);
  says(second, 'The hand jumps at the end of three bars: from G up to E, up to F, and up to E again', jumps('vin', 9, 16).filter(({ wide }) => wide > 3).map(({ from, to }) => [from.key, to.key, to.at]), [['G4', 'E5', 4], ['G4', 'F5', 4], ['G4', 'E5', 4]]);
  says(second, 'Each time you have one beat', jumps('vin', 9, 16).filter(({ wide }) => wide > 3).map(({ from }) => [from.beats, from.finger]), Array(3).fill([1, '1']));
  says(whole, 'They meet between bar 8 and bar 9: the last word, “sjö”, has a rest after it', [last(right('vin', 8)).word, last(right('vin', 8)).at + last(right('vin', 8)).beats], ['sjö.', 4]);
  says(whole, 'In bars 3, 7, 10, 12 and 14 the left hand changes on beat 3', changesOn3('vin', 1, 16), [3, 7, 10, 12, 14]);
  const don = song('dotted-notes', 'don');
  says(don, 'The small pair comes in every second bar and runs into a long note', range(1, 8).filter((bar) => beats(right('don', bar)) === '0.75 0.25 2'), [2, 4, 6, 8]);
  says(don, 'In bar 5 the thumb plays C, and in bar 6 finger 4 takes the same key, so that the hand can go down to G', [kf(last(right('don', 5))), kf(first(right('don', 6))), kf(last(right('don', 8)))], ['C5 1', 'C5 4', 'G4 1']);
  fromSongs('dotted-notes');
}

// ---------- 17 ----------
{
  const { check, points, mistakes, drills } = step('broken-chords');
  says(check.items[1].ask, 'Was the little finger on B at the start of bar 4', kf(first(left('bra', 4, 5))), 'B2 5');
  says(points[0].text, 'Brahms’ Lullaby needs only these three', uniq(range(1, 16).map((bar) => chords('bra', bar))).sort(), ['C', 'F', 'G7']);
  says(points[2].text, 'In bar 17 of My Bonnie the G of the tune has to ring above all three', [right('bon', 17).map((note) => [note.key, note.beats]), keys(left('bon', 17, 5))], [[['G4', 3]], 'C3 E3 G3']);
  shows(points[2].show, 'bon', [17, 18], 5); sings(points[2].show, 'bon', [17, 18]);
  says(mistakes[1].notice, 'In bar 1 of Brahms’ Lullaby the left thumb comes late, after the short E', [right('bra', 1)[1].key, right('bra', 1)[1].beats, left('bra', 1, 5)[2].finger], ['E4', 0.5, '1']);
  says(mistakes[1].fix, 'The short E falls between beats 2 and 3', right('bra', 1)[1].at, 2.5);
  says(mistakes[1].fix, 'The left hand taps every beat. The right hand taps on “one”, “and” and “three”', [starts(left('bra', 1, 5)), starts(right('bra', 1))], ['1 2 3', '1 2.5 3']);
  shows(mistakes[1].show, 'bra', [1], 5);
  says(drills[0].how, 'also when the tune rests in bar 2', [right('bra', 2)[0].beats, right('bra', 2)[1].at, starts(left('bra', 2, 5))], [1, 3, '1 2 3']);
  says(drills[0].how, 'In bar 4 the little finger goes down to B', [kf(first(left('bra', 3, 5))), kf(first(left('bra', 4, 5)))], ['C3 5', 'B2 5']);
  says(song('broken-chords', 'bra'), 'In bar 16 the left hand plays the whole chord once', keys(left('bra', 16, 5)), 'C3+E3+G3');
  says(song('broken-chords', 'bra'), 'low, middle, high, the same in every bar', range(1, 15).every((bar) => starts(left('bra', bar, 5)) === '1 2 3' && left('bra', bar, 5).every((note, i, list) => !i || whiteOf(note.key) > whiteOf(list[i - 1].key))));
  const bon = song('broken-chords', 'bon');
  says(bon, 'From bar 12 to bar 15 every bar has a new chord: C, F, G7, C', row('bon', 12, 15), 'C, F, G7, C');
  says(bon, 'In bar 16 the left hand plays alone', [right('bon', 16).length, starts(left('bon', 16, 5))], [0, '1 2 3']);
  const [refrain, whole] = [song('broken-chords', 'osg', ({ bars }) => bars), song('broken-chords', 'osg', ({ bars }) => !bars)];
  /** The bars of a song in which the tune is silent on a beat and comes in on the “and” after it. */
  const late = (id, beat, from, to) => range(from, to).filter((bar) => right(id, bar).some(({ at }) => at === beat + 0.5) && !right(id, bar).some(({ at, beats: long }) => at <= beat && at + long > beat));
  says(refrain, 'The small hook on beat 3 is half a beat of silence: come in on “and”', late('osg', 3, 9, 16), [10, 11, 12, 14]);
  says(refrain, 'In bars 1 and 5 the left hand goes to F on beat 3', [9, 13].map((bar) => [chords('osg', bar), left('osg', bar, 3).map(heldBy)]), [9, 13].map(() => ['C F@3', ['C3 5, G3 1', 'F3 2, A3 1']]));
  says(refrain, 'After the first “O store” the right thumb goes far down to D', [sung(right('osg', 10).slice(-3)), kf(first(right('osg', 11)))], ['O sto- re', 'D4 1']);
  says(whole, 'the right hand lies on E, F, G and A with fingers 1 to 4, until the rest in bar 8', [uniq([...line('osg', 0, 7), first(right('osg', 8))].map(kf)).sort((a, b) => a.at(-1) - b.at(-1)), right('osg', 8)[1].at > 3], [['E4 1', 'F4 2', 'G4 3', 'A4 4'], true]);
  says(whole, 'Bars 5 to 7 are the same as 1 to 3', same('osg', [5, 6, 7], [1, 2, 3]));
  says(whole, 'Add the pedal last, on 1 and 3', uniq(all('osg').flatMap((bar) => barOf('osg', bar, 3).chords.map(({ at: beat }) => beat + 1))), [1, 3]);
  fromSongs('broken-chords');
}

// ---------- 18 ----------
{
  // On the page the bars of this part are counted from 1: bar 6 is bar 14 of the song.
  const gre = song('minor-songs', 'gre'); const part = step('minor-songs').songs.find(({ id }) => id === 'gre')?.bars ?? [];
  says(gre, 'from the middle: the verse ends, the refrain begins, bright, on C', [part, sung(right('gre', 9)), last(right('gre', 16)).word, sung(right('gre', 17)), chords('gre', 17)], [[9, 24], 'I have', 'ny.', 'Green-', 'C']);
  says(gre, 'G is new for the left hand: B and G, with 5 and 1', [barsWith('gre', 'G', 9, 24).length > 0, heldBy(left('gre', 11, 3)[0])], [true, 'B2 5, G3 1']);
  says(gre, 'Bar 6 has both black keys, with 3 and 2', right('gre', part[0] + 5).map(kf), ['G#4 3', 'F#4 2', 'G#4 3']);
  says(gre, 'E7 leaves the end open', chords('gre', part[1]), 'E7');
  const fe = song('minor-songs', 'fe');
  says(fe, 'The sign with two hooks is half a count of silence', range(1, 8).filter((bar) => right('fe', bar).some(({ at }) => at === 2.5) && !right('fe', bar).some(({ at, beats: long }) => at <= 2 && at + long > 2)), [2, 3, 4, 6, 7, 8]);
  says(fe, 'Fingers 5 and 4 take turns on E and D sharp', [...right('fe', 0), ...right('fe', 1)].slice(0, 5).map(kf), ['E5 5', 'D#5 4', 'E5 5', 'D#5 4', 'E5 5']);
  says(fe, 'Left hand: Am, E7, Am, one note each', [range(2, 4).map((bar) => keys(left('fe', bar))), row('fe', 2, 4), range(6, 8).map((bar) => keys(left('fe', bar)))], [['A3', 'E3', 'A3'], 'Am, E7, Am', ['A3', 'E3', 'A3']]);
  // Its count is an eighth note, and in all songs since step 6 it was a quarter note.
  const { piano: elise } = pianoLibrary.find(({ id }) => id === 'fe');
  says(fe, 'Count three in a bar, two quick notes to each count', [elise.beats, elise.unit, beats(right('fe', 1))], [3, 8, '0.5 0.5 0.5 0.5 0.5 0.5']);
  const pairs = range(1, 16).filter((bar) => beats(right('var', bar)).includes('0.75 0.25'));
  says(song('minor-songs', 'var'), 'Nearly every bar has small pairs, long and very short', pairs.length, 15);
  says(song('minor-songs', 'var'), 'In bars 9 and 11 finger 5 follows right after the thumb', jumps('var').filter(({ from, to }) => from.finger === '1' && to.finger === '5' && from.bar === to.bar).map(({ to }) => to.bar), [9, 11]);
  says(song('minor-songs', 'mou'), 'The tune is from step 11', steps[10].songs.filter(({ id }) => id === 'mou').map(({ level, bars }) => [level, bars]), [[1, null]]);
  says(song('minor-songs', 'mou'), 'The left hand has two notes now: Am for three bars, and in bar 4 only the thumb moves, from A to G: that is C', [row('mou', 1, 4), heldBy(left('mou', 3, 3)[0]), heldBy(left('mou', 4, 3)[0])], ['Am, Am, Am, C', 'C3 5, A3 1', 'C3 5, G3 1']);
  says(song('minor-songs', 'mou'), 'Bar 2 sounds strange, and that is right', right('mou', 2).filter(({ key }) => /[#b]/.test(key)).length, 3);
  fromSongs('minor-songs');
}

// ---------- 19 ----------
{
  const { check, points, mistakes, drills } = step('play-through');
  says(check.items[3].ask, 'Could you begin in bar 9 straight away', first(right('sa', 9)).at, 1);
  // The card comes on the evening of this exercise.
  says(points[1].text, 'In Blott en dag that may be bars 9 to 12, with a new chord in every bar', [drills[1].song.id, drills[1].song.loop, row('bd', 9, 12)], ['bd', [9, 12], 'C, F, G7, C']);
  shows(points[1].show, 'bd', [9, 10], drills[1].song.level);
  says(points[2].text, 'In When the Saints these are bars 5, 9 and 13', [5, 9, 13].map((bar) => [first(right('sa', bar)).at, first(left('sa', bar, 4)).at]), Array(3).fill([1, 1]));
  shows(points[2].show, 'sa', [5, 9, 13], 4);
  says(points[3].text, 'the way from bar 8 to bar 9: the thumb on middle C, finger 5 on high C, and a new chord below', [kf(last(right('bra', 8))), kf(first(right('bra', 9))), row('bra', 8, 9)], ['C4 1', 'C5 5', 'C, F']);
  shows(points[3].show, 'bra', [8, 9], 5);
  says(mistakes[1].notice, 'In bars 1 to 8 of When the Saints you are ahead of the app, and in bar 11 you have to wait', [chords('sa', 10), chords('sa', 11)], ['C', 'F']);
  says(mistakes[1].fix, 'In the long notes of bars 7 and 9 count all four beats', [beats(right('sa', 7)), beats(right('sa', 9))], ['4', '4']);
  says(mistakes[1].fix, 'Hum bars 11 to 14', row('sa', 11, 14), 'F, F, C, C G7@3');
  says(drills[0].how, 'Bars 8 and 9 of Brahms’ Lullaby, where the first half ends and the second begins', [drills[0].start, drills[0].within, sung(right('bra', 8))], [8, [7, 10], 'Deck’: Mor- gen']);
  says(drills[1].how, 'The last C lasts three beats: breathe out there', [drills[1].song.id, right('bd', 16).map((note) => [note.key, note.beats]), right('bd', 0).reduce((sum, note) => sum + note.beats, 0)], ['bd', [['C4', 3]], 1]);
  says(song('play-through', 'ag'), 'start once in bar 5, once in bar 9 and once in bar 13', [5, 9, 13].map((bar) => first(right('ag', bar)).at), [1, 1, 1]);
  says(song('play-through', 'sa'), 'come in again in bar 5, 9 or 13', true);
  says(song('play-through', 'vin'), 'Two notes in the left hand, as in step 16', steps[15].songs.filter(({ id }) => id === 'vin').map(({ level }) => level), [3, 3, 3]);
  says(song('play-through', 'osg'), 'Each chord has three notes', uniq(range(1, 16).flatMap((bar) => left('osg', bar, 4).map(({ key }) => key.split('+').length))), [3]);
  says(song('play-through', 'osg'), 'The refrain from bar 9 may be the fullest place', first(right('osg', 9)).word, 'sjä-');
  fromSongs('play-through');
}

// ---------- 20 ----------
{
  const { points, mistakes, drills, songs } = step('christmas-set');
  const carol = (id) => song('christmas-set', id);
  says(points[0].text, 'For example: Jingle Bells, Silent Night, Räven raskar över isen, Nu tändas tusen juleljus. All four come in this step', ['jb', 'sn', 'rr', 'nt'].filter((id) => !songs.some((entry) => entry.id === id)), []);
  says(points[2].text, 'Jingle Bells begins with finger 3 on E, and 5, 3, 1 on the C chord', [kf(first(right('jb', 1))), heldBy(left('jb', 1, 4)[0]), inKeys(points[2].show, 'r'), inKeys(points[2].show, 'l')], ['E4 3', 'C3 5, E3 3, G3 1', 'E4 3', 'C3 5, E3 3, G3 1']);
  says(points[3].text, 'For Joy to the World take bars 12 to 15, where the quickest notes are', all('jw').filter((bar) => beats(right('jw', bar)).includes('0.25 0.25')), [12, 13, 14, 15]);
  shows(points[3].show, 'jw', [12, 13], 3);
  says(mistakes[2].fix, 'For the first half of Jingle Bells: C, C, C, C, F, C, G7, G7', row('jb', 1, 8), 'C, C, C, C, F, C, G7, G7');
  shows(drills[0].show, 'jb', [1, 2, 3, 4], 4);
  // The whole of Silent Night comes as an exercise only after an evening with it as the song.
  says(drills[1].how, 'Play the first round softly, the second with a fuller tune, the third softly again', [songs.findIndex(({ id }) => id === 'sn') + 1 < drills[1].after, drills[1].song.tempos[0] > songs.find(({ id }) => id === 'sn')?.tempos[0]], [true, true]);
  says(drills[2].how, 'Joy to the World begins with a scale down', keys(line('jw', 1, 4).slice(0, 8)), 'C5 B4 A4 G4 F4 E4 D4 C4');
  says(drills[2].how, 'Then it climbs: G, A, B, C', [last(right('jw', 4)), ...range(5, 7).map((bar) => first(right('jw', bar)))].map(({ key }) => key), ['G4', 'A4', 'B4', 'C5']);
  says(drills[2].how, 'The left hand has a new pair in each bar: C and G, F and A, F and G, C and G', range(4, 7).map((bar) => keys(left('jw', bar, 3))), ['C3+G3', 'F3+A3', 'F3+G3', 'C3+G3']);
  says(drills[2].how, 'Hold each long note until the short one comes', range(4, 7).map((bar) => beats(right('jw', bar))), Array(4).fill('1.5 0.5'));
  says(carol('jb'), 'You learn its first four bars by heart in an exercise, so look at the page only from bar 5 on', [drills[0].name, drawn(drills[0].show.staff.r).length], ['First lines by heart', 4]);
  says(carol('jb'), 'Then come F, C, G7 and G7', row('jb', 5, 8), 'F, C, G7, G7');
  // The guitar has the same notes with the same lengths, and there 144 is called nearly as fast as people sing it. Twice 88 is a little more.
  const { tempos: quick } = guitar.flatMap((one) => one.songs).map((entry) => entry.carol ?? entry).find(({ id, how }) => id === 'jb' && how.includes('nearly as fast as people sing it'));
  says(carol('jb'), 'At 88 it goes half as fast as people sing it', [last(songs.find(({ id }) => id === 'jb')?.tempos ?? []), last(quick) < 2 * 88 && last(quick) > 1.6 * 88], [88, true]);
  const broken = (id, from, to) => uniq(range(from, to).map((bar) => `${chords(id, bar)}: ${left(id, bar, 5).map(kf).join(' ')}`)).sort();
  says(carol('sn'), 'The left hand rocks as in Brahms’ Lullaby', broken('sn', 1, 22), broken('bra', 1, 15));
  says(carol('sn'), 'During the long notes in bars 4 and 16 look for the high D', [4, 16].map((bar) => [beats(right('sn', bar)), first(right('sn', bar + 1)).key]), Array(2).fill(['3', 'D5']));
  says(carol('sn'), '“Sleep in heavenly peace” in bars 17 to 20 is the fullest place', sung(line('sn', 17, 20)), 'sleep in heav- en- ly peace, _');
  says(carol('jw'), 'Both hands begin together, with the little finger on high C', [kf(first(right('jw', 1))), first(right('jw', 1)).at, first(left('jw', 1, 3)).at], ['C5 5', 1, 1]);
  says(carol('jw'), 'In bar 3 finger 3 goes over the thumb to E, as in the Can-can', [[last(right('jw', 2)), first(right('jw', 3))].map(kf), right('cc', 8).slice(1, 3).map(kf)], Array(2).fill(['F4 1', 'E4 3']));
  says(carol('jw'), 'be softer again from bar 8 on', [last(right('jw', 7)).word, first(right('jw', 8)).word], ['Let', 'ev-']);
  says(carol('ot'), 'In bars 4, 5 and 12 the left hand changes on beat 2', all('ot').filter((bar) => chords('ot', bar).includes('@2')), [4, 5, 12]);
  says(carol('ot'), 'The last line is the first line again', [same('ot', [9, 10, 11], [1, 2, 3]), keys(right('ot', 12)), keys(right('ot', 4))], [true, 'D5 C5', 'D5 C5 G5']);
  says(carol('nt'), 'Both lines begin with fingers 1, 5 5 4 4, 3 2 1 1', [[...right('nt', 0), ...line('nt', 1, 2)], [last(right('nt', 4)), ...line('nt', 5, 6)]].map(fingers), Array(2).fill('1 5 5 4 4 3 2 1 1'));
  says(carol('nt'), 'During the rest in bar 4 look at the high G: your little finger jumps there', [starts(right('nt', 4)), beats(right('nt', 4)), kf(first(right('nt', 5)))], ['1 4', '2 1', 'G5 5']);
  says(carol('nt'), 'Bars 1, 3, 5 and 6 have two low notes', all('nt').filter((bar) => left('nt', bar).length === 2), [1, 3, 5, 6]);
  says(carol('rr'), 'In bar 5 finger 2 takes the G, so the little finger gets high C', [last(right('rr', 4)), right('rr', 5)[0], right('rr', 5)[2]].map(kf), ['G4 4', 'G4 2', 'C5 5']);
  // Bar 15 is one of those that repeat bars 5 to 7.
  says(carol('rr'), 'The left hand changes on beat 2 in bars 2, 4, 8 and 16, in bar 7 on 3', [2, 3].map((beat) => all('rr').filter((bar) => chords('rr', bar).includes(`@${beat}`))), [[2, 4, 8, 16], [7, 15]]);
  says(carol('rr'), 'Bars 13 to 15 repeat 5 to 7', [same('rr', [13, 14, 15], [5, 6, 7]), sameFingers('rr', [13, 14, 15], [5, 6, 7]), row('rr', 13, 15)], [true, true, row('rr', 5, 7)]);
  says(carol('fn'), 'although they come on every beat', uniq(all('fn').map((bar) => starts(right('fn', bar, 4, 'chords')))), ['1 2 3 4']);
  says(carol('fn'), 'F, G, C, C goes round, and only bar 12 has Am in place of the second C', all('fn').flatMap((bar) => (chords('fn', bar) === ['F', 'G', 'C', 'C'][(bar - 1) % 4] ? [] : [[bar, chords('fn', bar)]])), [[12, 'Am']]);
}

// ---------- 21 ----------
{
  const { points, drills } = step('song-of-your-own');
  says(points[5].text, 'In Pachelbel’s Canon it is one chord, Em: E and G, the upper two keys of C', [barsWith('can', 'Em', 1, 9), left('can', 2, 5).slice(2).map(kf).join(', '), inKeys(points[5].show, 'l'), left('can', 1, 4)[0].key.split('+').slice(1).join(' ')], [[2, 6], 'E3 2, G3 1', 'E3 2, G3 1', 'E3 G3']);
  says(drills[0].how, 'Your thumb begins on middle C', kf(first(right('vs', 0))), 'C4 1');
  says(drills[0].how, 'Bars 3 and 4 are the same as bars 1 and 2', [same('vs', [3, 4], [1, 2]), drills[0].bits], [true, [[1, 2], [3, 4], [1, 4]]]);
  says(drills[0].how, 'Bar 2 begins with one long G', [right('vs', 2)[0].key, right('vs', 2)[0].beats], ['G4', 3]);
  says(drills[2].how, 'Do not begin at bar 1 today', drills[2].within[0] > 1);
  says(drills[2].how, 'In bars 12 to 15 every bar has a new chord: G, Am, E7, Am', [drills[2].within, row('gre', 12, 15)], [[12, 15], 'G, Am, E7, Am']);
  says(drills[2].how, 'G is B, D and G here, with fingers 5, 3 and 1', heldBy(left('gre', 12, 4)[0]), 'B2 5, D3 3, G3 1');
  says(drills[2].how, 'In bar 14 finger 3 goes over the thumb to G sharp', [kf(last(right('gre', 13))), kf(first(right('gre', 14)))], ['A4 1', 'G#4 3']);
  const vs = song('song-of-your-own', 'vs');
  says(vs, 'Bars 3 and 4 are bars 1 and 2 again, and bars 9 and 10 are bars 7 and 8', [same('vs', [3, 4], [1, 2]), same('vs', [9, 10], [7, 8])], [true, true]);
  says(vs, 'In bars 5, 7, 9 and 12 the left hand changes on beat 3', changesOn3('vs', 1, 13), [5, 7, 9, 12]);
  const gre = song('song-of-your-own', 'gre');
  says(gre, 'bars 1 to 8, 9 to 16 and 17 to 32', all('gre').length, 32);
  says(gre, 'In bars 11 and 12, and in 27 and 28, the same notes have other fingers than before', [[11, 3], [12, 4], [27, 19], [28, 20]].map(([bar, before]) => [same('gre', [bar], [before]), sameFingers('gre', [bar], [before])]), Array(4).fill([true, false]));
  /** Bars whose keys and lengths stand in the part of step 18. The others have the same keys, with an upbeat or a longer end. */
  const met = step('minor-songs').songs.find(({ id }) => id === 'gre')?.bars ?? []; const strange = range(1, 32).filter((bar) => !range(...met).some((other) => same('gre', [bar], [other])));
  says(gre, 'Most of it is from step 18, now with whole chords', [strange, strange.map((bar) => keys(right('gre', bar)))], [[8, 32], ['E4 A4', 'A4']]);
  const fe = song('song-of-your-own', 'fe');
  says(fe, 'The beginning is from step 18, and bars 13 to 19 are bars 1 to 7 again', [step('minor-songs').songs.find(({ id }) => id === 'fe')?.bars, same('fe', range(13, 19), range(1, 7))], [[1, 8], true]);
  says(fe, 'Learn bars 9 to 12 first', range(9, 20).filter((bar) => !range(1, 8).some((other) => same('fe', [bar], [other]) || (bar === 20 && right('fe', bar)[0].key === right('fe', 8)[0].key))), [9, 10, 11, 12]);
  says(fe, 'In bars 9 to 11 the same figure comes three times, each time one key lower', [uniq(range(9, 11).map((bar) => beats(right('fe', bar)))).length, ...[10, 11].map((bar) => right('fe', bar).map(({ key }, i) => whiteOf(right('fe', bar - 1)[i].key) - whiteOf(key)).join())], [1, '1,1,1,1', '1,1,1,1']);
  const can = song('song-of-your-own', 'can');
  says(can, 'In this song it is E and G, with fingers 2 and 1', left('can', 2, 5).slice(2).map(kf), ['E3 2', 'G3 1']);
  says(can, 'The left hand plays one note on every beat, two for each chord', range(1, 8).every((bar) => starts(left('can', bar, 5)) === '1 2 3 4' && chords('can', bar).includes('@3')));
  fromSongs('song-of-your-own');
}

// ---------- where a no to a question of the check leads: to a card or a mistake, and to an exercise ----------
const LEADS = {
  'moving-hand': ['Move during the long note', 'Finger 5 plays every G.', 'The finger moves, but the hand does not.', 'The eyes go first'],
  'c-and-g7': ['G7: F and G', 'The two notes come one after the other.', 'With two notes the left hand gets louder. + A chord on every 1', 'Move on 4, play on 1 + A chord on every 1'],
  'f-chord': ['From C to F', 'From F to G7', 'The tune stops until the left hand is ready. + Oh! Susanna, both hands', 'The thumb stays on G when F comes.'],
  'three-beats': ['A fourth beat gets in.', 'The left hand lets go on 2.', 'Beat 3 is late, because the hand has to move.', 'It begins on 3'],
  'thumb-under': ['There is a gap before the thumb.', 'The elbow swings out to help the thumb.', 'Going down: over the thumb + From “birthday dear” to the end'],
  'read-jumps': ['From line to line + Find the key', 'Wide jumps: look where they land + Find the key', 'The hand moves although every key lies under a finger.'],
  'whole-chords': ['From C to G7', 'From C to F', 'Too loud? Leave one out + The first line with chords', 'The wrist gets stiff.'],
  pedal: ['There is a gap between the chords.', 'Two chords at once', 'The heel stays on the floor'],
  'songs-from-chords': ['C and G', 'C, Am, F: one note moves', 'The deep note and the chord do not come together. + Four bars of Let It Be', 'Dm'],
  'dotted-notes': ['The same pair, smaller + Two sizes of long and short', 'Slow, and still long + Into the long note', 'The short note pushes you forward. + Two sizes of long and short', 'The left hand joins in with the short note. + Two sizes of long and short'],
  'broken-chords': ['The three notes are not even.', 'Be there before the bar line', 'The thumb is too loud + Two hands, note for note', 'The left forearm gets stiff. + Left hand alone, in four'],
  'minor-songs': ['E7 has a black key', 'G sharp is missing in E7.', 'Two black keys in bar 14 + Over the black keys', 'Dm: the thumb stays + One easy pair, one hard'],
  'play-through': ['A wrong note is soon over + No stopping', 'You go back to correct a note. + No stopping', 'You get faster where it is easy. + When the click goes quiet', 'Three places to come back in'],
  'christmas-set': ['The first carol gets all the practice. + Soft, fuller, soft', 'The first line by heart', 'You start before you are ready.', 'Four songs, four speeds + Joy to the World climbs back'],
  'song-of-your-own': ['From paper to the app', 'The order that works + Hardest bars: Auld Lang Syne', 'Find the three hardest bars + Hardest bars: Auld Lang Syne', 'You always begin with bar 1. + Hardest bars: Auld Lang Syne'],
};
for (const [id, planned] of Object.entries(LEADS)) {
  const { check, points, mistakes, drills } = step(id);
  check.items.forEach(({ ask, card, fix, drill }, i) => {
    count += 1;
    const leads = [points[card]?.title ?? mistakes[fix]?.mistake, drills[drill]?.name].filter(Boolean).join(' + ');
    if (leads !== planned[i]) problems.push(`${id}: a no to "${ask}" leads to "${leads}", not to "${planned[i]}"`);
  });
}

// ---------- nothing that names a bar is left out ----------
if (process.argv[3]) {
  const old = (await (await loader(path.resolve(process.argv[3])))('lessons/piano/road.ts')).steps;
  const texts = (at) => [at.goal, at.check.task, ...at.check.items.map(({ ask }) => ask), ...at.points.map(({ text }) => text), ...at.mistakes.flatMap(({ notice, fix }) => [notice, fix]), ...at.drills.flatMap(({ how }) => [how]), ...at.songs.map(({ how }) => how)];
  const known = new Set(old.flatMap(texts).map(plain));
  for (const at of steps.slice(6)) for (const text of texts(at)) { if (known.has(plain(text))) continue;
    for (const sentence of plain(text).split(/(?<=[.?])\s+/)) if (/\bbars? \d/i.test(sentence) && !(quoted.get(text) ?? []).some((words) => plain(sentence).includes(words) || words.includes(plain(sentence).replace(/[.?]$/, '')))) problems.push(`${at.id}: nobody has checked "${sentence}"`); }
}
console.log(`${count} statements about the notes of steps 7 to 21`);
for (const problem of problems) console.log(`  ${problem}`);
console.log(problems.length ? `${problems.length} problems` : 'no problems');
process.exitCode = problems.length ? 1 : 0;
