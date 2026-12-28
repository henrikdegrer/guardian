// Checks the fingers below the music without a browser: at every moment of every song, on every level and on both instruments,
// the keys or the places on the neck are the ones of the notes that sound, with their fingers. A hand never lies wider than it
// is, no finger is in two places, and the hand sees where it goes before it has to be there. The same for sheets of one's own,
// which can have chords, no finger numbers and high frets. Run it with: node tools/tests/hands.mjs
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

globalThis.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../app');
const { runnerImport } = await import(pathToFileURL(createRequire(path.join(app, 'package.json')).resolve('vite')).href);
const load = async (file) => (await runnerImport(path.join(app, 'src', file), { configFile: false, root: app, logLevel: 'error' })).module;
const [{ guitarPiece, guitarPieces, pianoPiece, pianoPieces }, { dotsAt, fretsOf, keysAt, picksOf, pressesOf }, { repeatedIn }, { pianoSheetToSong }, { toSong }] = await Promise.all(['music/piece.ts', 'stand/places.ts', 'piano/stand.ts', 'piano/sheet.ts', 'lib/sheet.ts'].map(load));

const problems = [];
let where = '';
const need = (fine, text) => { if (!fine) problems.push(`${where}: ${text}`); return Boolean(fine); };

/**
 * What the page is told while a piece plays, as in music/band.ts: every beat, and every note that begins or ends. `at` is the
 * place in the music, in beats, and `passed` the time since the first one. Nothing plays before the first of them.
 */
function* moments(piece, sounds, { loop = null, start = loop?.a ?? 0, rounds = 1, mute = {} } = {}) {
  const { beats, lead } = piece;
  const [from, to] = [loop?.a ?? 0, loop?.b ?? piece.bars - 1];
  const [length, skipped, first] = [(to - from + 1) * beats, (start - from) * beats, from * beats];
  // The pickup comes again when the last bar has room for it.
  const room = !sounds.some((s) => s.bar === to && s.at + s.beats > (to + 1) * beats - lead + 0.01);
  const base = { piece, sounds, loop, rounds, mute, room };
  yield { ...base, now: null, bar: start, round: 0, position: () => (start === 0 && !loop ? -lead : start * beats), passed: null };
  const marks = Array.from({ length: beats }, (_, i) => ({ at: i - beats, count: i + 1, left: beats - i }));
  const again = repeatedIn(sounds);
  // A note of the hand that the player plays has no light, and still the page is told when it begins.
  const put = (sound, at) => marks.push(...(sound.hand && mute[sound.hand] ? [{ at }] : [{ at, on: sound.id }, { at: at + Math.max(0.12, sound.beats * (again.has(sound.id) ? 0.86 : 0.98)), off: sound.id }]));
  const pickup = from === 0 && lead > 0 ? sounds.filter((s) => s.bar === -1) : [];
  for (let round = 0; round < rounds; round++) {
    const shift = round * length - skipped;
    if (round ? room : start === 0) for (const s of pickup) put(s, shift + s.at);
    for (let bar = round ? from : start; bar <= to; bar++) for (let b = 0; b < beats; b++) marks.push({ at: shift + (bar - from) * beats + b, bar, round, count: b + 1 });
    for (const s of sounds) if (s.bar >= (round ? from : start) && s.bar <= to) put(s, shift + s.at - first);
  }
  marks.sort((a, b) => a.at - b.at);
  const end = rounds * length - skipped;
  const lit = new Set();
  let now = { counting: true, count: 1, left: beats, bar: start, round: 0 };
  for (let i = 0; i < marks.length && marks[i].at < end - 0.001;) {
    const at = marks[i].at;
    // What falls together is told together.
    for (; i < marks.length && marks[i].at < at + 0.005; i++) {
      const m = marks[i];
      if (m.off) lit.delete(m.off);
      if (m.on) lit.add(m.on);
      if (m.count) now = { counting: m.bar === undefined, count: m.count, left: m.left ?? 0, bar: m.bar ?? now.bar, round: m.round ?? now.round };
    }
    const place = at < 0 ? first + skipped + at : first + ((at + skipped) % length);
    yield { ...base, now: { ...now, lit: new Set(lit) }, bar: now.bar, round: now.round, position: () => place, passed: at };
  }
}

/** Where a key lies, counted in white keys. A black one lies between two of them. */
const along = (key) => 7 * Math.floor(key / 12) + [0, 0.5, 1, 1.5, 2, 3, 3.5, 4, 4.5, 5, 5.5, 6][key % 12];
/** Keys of one major, minor or seventh chord. */
const chordal = (keys) => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].some((root) => [[0, 4, 7, 10], [0, 3, 7]].some((notes) => keys.every((key) => notes.includes((key + 12 - root) % 12))));
const inOrder = (hand, keys) => keys.every(([key, finger], i) => !i || (key - keys[i - 1][0]) * (finger - keys[i - 1][1]) * (hand === 'r' ? 1 : -1) > 0);
/** The whole piece twice, one after the other. The pickup comes again in the last bar of the first round. */
const round = (piece) => ({ loop: { a: 0, b: piece.bars - 1 }, rounds: 2 });
/** The ways to play a piece: from the start, from a bar in the middle, and some bars round and round. With a pickup also the whole piece. */
const ways = (piece) => {
  const middle = Math.floor(piece.bars / 2);
  return [{}, { start: middle }, { loop: { a: 0, b: Math.min(3, piece.bars - 1) }, rounds: 3 }, ...(middle ? [{ loop: { a: middle, b: Math.min(piece.bars - 1, middle + 1) }, rounds: 2 }] : []), ...(piece.lead ? [round(piece)] : [])];
};
const sayKeys = (seen) => [...seen].map(([key, one]) => `${key}:${one.finger ?? '?'}${one.next ? ' next' : one.soft ? ' pale' : ''}`).join(', ');

let told = 0;
let notes = 0;
/** With two voices in one hand a key can be held while the others move. Then only the keys that sound are looked at. */
function checkKeys(piece, view, level, name = piece.id, voices = false) {
  const sounds = piece.sounds(view, level);
  const byId = new Map(sounds.map((s) => [s.id, s]));
  const hands = { r: pressesOf(sounds, 'r'), l: pressesOf(sounds, 'l') };
  where = `piano, ${name}, level ${level}`;
  notes += sounds.reduce((sum, s) => sum + s.pitches.length, 0);
  need(hands.r.length + hands.l.length > 0, 'no hand plays');
  for (const hand of ['r', 'l']) for (const { place, at } of hands[hand]) {
    const keys = [...place].sort(([a], [b]) => a - b);
    need(keys.length <= 5 && new Set(keys.map(([, finger]) => finger)).size === keys.length && inOrder(hand, keys), `beat ${at}: the ${hand} hand has ${keys.map(([k, f]) => `${f} on ${k}`)}`);
    need(keys.at(-1)?.[0] - keys[0]?.[0] <= 12 || !keys.length, `beat ${at}: the ${hand} hand reaches from ${keys[0]?.[0]} to ${keys.at(-1)?.[0]}`);
    // The thumb can lie far away from the others. Between two of these there is a third at most, and between 2 and 5 on a chord a sixth.
    const others = keys.filter(([, finger]) => finger > 1).sort(([, a], [, b]) => a - b);
    others.forEach(([key, finger], i) => {
      if (!i) return;
      const [other, its] = others[i - 1];
      const most = finger - its === 3 && chordal(keys.map(([one]) => one)) ? 2.5 : 1.5;
      need(Math.abs(along(key) - along(other)) - (finger - its) <= most, `beat ${at}: the ${hand} hand would have to reach from ${others[i - 1]} to ${[key, finger]}`);
    });
  }
  const alone = hands.l.length && hands.r.length ? [{ mute: { r: true } }, { mute: { l: true } }, { mute: { l: true }, loop: { a: 0, b: Math.min(3, piece.bars - 1) }, rounds: 2 }, ...(piece.lead ? [{ mute: { r: true }, ...round(piece) }] : [])] : [];
  for (const way of [...ways(piece), ...alone]) {
    where = `piano, ${name}, level ${level}, ${JSON.stringify(way)}`;
    const lead = way.start || way.loop?.a ? 0 : piece.lead;
    const length = ((way.loop?.b ?? piece.bars - 1) - (way.loop?.a ?? 0) + 1) * piece.beats;
    let before = null;
    const pickups = new Map();
    for (const music of moments(piece, sounds, way)) {
      told++;
      const seen = keysAt(hands, music);
      const { now, passed } = music;
      const moment = passed === null ? 'before it starts' : `beat ${Math.round(passed * 100) / 100}`;
      const sounding = now ? [...now.lit].map((id) => byId.get(id)) : [];
      const full = [...seen].filter(([, one]) => !one.soft && !one.next);
      if (sounding.length) {
        // Every key that sounds is full, in the colour and with the finger of its hand, and no other.
        for (const { hand, pitches, fingers } of sounding) pitches.forEach((key, i) => { const one = seen.get(key); need(one && !one.soft && !one.next && (one.hand !== hand || one.finger === (fingers?.[i] ?? null)), `${moment}: key ${key} of the ${hand} hand shows ${JSON.stringify(one)}`); });
        const mine = new Set(sounding.flatMap(({ pitches }) => pitches));
        need(full.every(([key]) => mine.has(key)), `${moment}: ${full.map(([key]) => key)} are full, and only ${[...mine]} sound`);
      } else if (!now || passed < -lead - 0.01) need(full.length > 0, `${moment}: nothing says where it begins`);
      else need(!full.length, `${moment}: ${full.map(([key]) => key)} are full while nothing sounds`);
      // Where the hand has to go is there half a beat before, or since the note before it.
      for (const [key, one] of full) if (before && passed > -lead + 0.01) need(before.some((old) => old.get(key)), `${moment}: key ${key} of the ${one.hand} hand comes without a warning`);
      const earlier = before ?? [];
      before = [...earlier.slice(-1), seen];
      if (!now || passed < -lead - 0.01) { need([...seen.values()].every((one) => !one.next), `${moment}: a ring says where the hand goes, and it has not begun: ${sayKeys(seen)}`); continue; }
      const beat = music.position();
      // The pickup looks the same in every round. In the second one it lies in the last bar, and still the hand is there, and not yet in the first bar.
      const early = passed < -0.01 ? passed : music.room && way.rounds > music.round + 1 && beat - length >= -lead - 0.01 ? beat - length : 0;
      const up = early < -0.01 && lead ? hands.r.findLast(({ at, bar }) => bar < 0 && at <= early + 0.005) : undefined;
      if (up && sounding.some(({ id }) => up.ids.includes(id))) {
        const looks = sayKeys(new Map([...seen].filter(([, one]) => one.hand === 'r').sort(([a], [b]) => a - b)));
        const mark = Math.round(early * 100);
        if (pickups.has(mark)) need(pickups.get(mark) === looks, `${moment}: the pickup comes again with ${looks}, and in the first round it was ${pickups.get(mark)}`);
        else pickups.set(mark, looks);
      }
      for (const hand of voices ? [] : ['r', 'l']) {
        const held = hands[hand].filter(({ at, until, bar }) => { const when = bar < 0 ? early : beat; return at <= when + 0.005 && until > when + 0.03 && bar <= (way.loop?.b ?? bar); });
        const mine = [...seen].filter(([, one]) => one.hand === hand);
        // A ring is where the hand goes within the next beat, while it still holds other keys. No finger is there already.
        for (const [key, one] of mine) if (one.next) {
          need(held.length > 0 && !held.some(({ place }) => one.finger !== null && place.get(key) === one.finger), `${moment}: the ${hand} hand is to go to ${key} with ${one.finger}, and is there or free`);
          // Before a chord only its own keys have rings, or it would look like another chord.
          need(hands[hand].some(({ at, place, keys }) => [at, at + length].some((when) => when > beat + 0.005 && when <= beat + 1.04) && (keys.some(([k]) => k === key) || (keys.length === 1 && place.has(key)))), `${moment}: a ring on ${key}, where the ${hand} hand does not go`);
        }
        // The hand that the player plays has no light. What it has to hold at this moment is there all the same, with its fingers,
        // and it is told apart from what comes next: only a finger that lies there now is pale.
        if (!way.mute?.[hand]) continue;
        need(mine.every(([, one]) => one.soft || one.next), `${moment}: the ${hand} hand is left to the player and lights up`);
        const due = passed > -lead + 0.01 ? hands[hand].filter(({ at }) => Math.abs(at - beat) < 0.005) : [];
        for (const { keys } of due) for (const [key] of keys) need(earlier.some((old) => old.get(key)), `${moment}: the player has to play key ${key}, and it comes without a warning`);
        for (const { keys } of held) for (const [key, finger] of keys) { const one = seen.get(key); need(one && (one.hand !== hand || (one.finger === finger && !one.next)), `${moment}: the player holds key ${key} with ${finger}, and there is ${JSON.stringify(one)}`); }
        if (held.length) for (const [key, one] of mine) if (one.soft) need(held.some(({ keys, place }) => keys.some(([k]) => k === key) || place.get(key) === one.finger), `${moment}: ${key} is pale, and the ${hand} hand is not there: ${sayKeys(seen)}`);
      }
    }
  }
}
function checkNeck(piece, level, name = piece.id) {
  const sounds = piece.sounds('notes', level);
  const picks = picksOf(piece, level, sounds);
  const byId = new Map(picks.map((pick) => [pick.ids[0], pick]));
  where = `guitar, ${name}, level ${level}`;
  notes += picks.length;
  const { bars, pick = [] } = piece.tab(level);
  const written = sounds.filter((s) => !s.hidden).length;
  need(picks.length === written && written <= bars.flat().length + pick.length, `the tab has ${written} notes and the neck ${picks.length}`);
  const highest = Math.max(...picks.flatMap(({ spots }) => spots.map(([, fret]) => fret)));
  need(fretsOf(picks) >= highest, `the neck ends at fret ${fretsOf(picks)}, and a note lies at ${highest}`);
  for (const way of ways(piece)) {
    where = `guitar, ${name}, level ${level}, ${JSON.stringify(way)}`;
    const lead = way.start || way.loop?.a ? 0 : piece.lead;
    const [from, to] = [way.loop?.a ?? 0, way.loop?.b ?? piece.bars - 1];
    let before = null;
    for (const music of moments(piece, sounds, way)) {
      told++;
      const dots = new Map(dotsAt(picks, music).map((dot) => [`${dot.string}-${dot.fret}`, dot.kind]));
      const { now, passed } = music;
      const moment = passed === null ? 'before it starts' : `beat ${Math.round(passed * 100) / 100}`;
      const said = `the neck has ${[...dots].map((d) => d.join(' '))}`;
      const spots = now ? [...now.lit].flatMap((id) => byId.get(id)?.spots ?? []).map(([string, fret]) => `${string}-${fret}`) : [];
      const full = [...dots].filter(([, kind]) => kind === 'now').map(([spot]) => spot);
      if (spots.length || (now && passed >= -lead - 0.01)) need(spots.length === full.length || new Set(spots).size === full.length, `${moment}: ${full} are filled and ${spots} sound`);
      else need(full.length > 0, `${moment}: nothing says where it begins`);
      need(spots.every((spot) => dots.get(spot) === 'now'), `${moment}: ${spots} sound, and ${said}`);
      if (before && passed > -lead + 0.01) for (const spot of spots) need(before.some((old) => old.has(spot)), `${moment}: ${spot} comes without a warning`);
      before = [...(before ?? []).slice(-1), dots];
      // The ring goes round the note that comes after the one of the moment, and round no other.
      if (!now || passed < 0 || (music.round + 1 < way.rounds && lead && now.bar === to)) continue;
      const beat = music.position();
      const inside = picks.filter(({ bar }) => bar >= from && bar <= to);
      const next = inside.find(({ at, ids }) => at > beat && !now.lit.has(ids[0])) ?? (music.round + 1 < (way.rounds ?? 1) ? inside[0] : undefined);
      const ringed = [...dots].filter(([, kind]) => kind === 'next').map(([spot]) => spot).sort();
      const due = [...new Set((next?.spots ?? []).map(([string, fret]) => `${string}-${fret}`))].filter((spot) => !spots.includes(spot)).sort();
      if (!(next && lead && next === inside[0] && beat > next.at)) need(String(ringed) === String(due), `${moment}: ${due} comes next, and ${said}`);
    }
  }
}
for (const piece of pianoPieces) for (const view of piece.views) for (const { n } of piece.levels[view]) checkKeys(piece, view, n);
for (const piece of guitarPieces) if (piece.views.includes('notes')) for (const { n } of piece.levels.notes) checkNeck(piece, n);

// ---- the hand moves where the lessons say so ----
const played = (id, level, hand) => { const piece = pianoPieces.find((p) => p.id === id); return pressesOf(piece.sounds(piece.views[0], level), hand); };
/** The bars in which the right hand takes a new place, counted from 1. */
const moves = (id, level = 1) => played(id, level, 'r').flatMap(({ place, bar }, i, all) => (i && place !== all[i - 1].place ? [bar + 1] : []));
where = 'the lesson about the hand that moves';
need(String(moves('tw')) === '1,3,9,11', `Twinkle has moves in bars 1, 3, 9 and 11, and the keys show ${moves('tw')}`);
need(String(moves('cc')) === '3,5', `Can-can moves in bars 3 and 5, and the keys show ${moves('cc')}`);
const onG = played('tw', 1, 'r').find(({ keys }) => keys.some(([key]) => key === 67));
need(onG.place.get(67) === 4 && onG.place.get(69) === 5 && !onG.place.has(60), `When 4 plays G in Twinkle the thumb is no longer on C, and the keys show ${[...onG.place].map(([k, f]) => `${f} on ${k}`)}`);

where = 'the lessons with Silent Night';
// "While that long note sounds, look at the D that comes next: finger 5 in bar 5, finger 3 in bar 17." "Lay your right hand on B, C, D,
// E, F and leave it there." "Bar 21 jumps down with 5, 3, 1. Then the hand moves down."
need(String(moves('sn')) === '5,9,17,21,22', `Silent Night has moves in bars 5, 9, 17, 21 and 22, and the keys show ${moves('sn')}`);
where = 'the lesson with the bass of Let It Be';
// "Finger 5 plays the second C below middle C, 2 plays F, 1 plays G. For Am the thumb moves to A."
need(played('lb', 3, 'l').filter(({ bar }) => bar < 8).every(({ place }) => place.get(36) === 5 && (place.get(43) === 1 || place.get(45) === 1)), 'Finger 5 stays on C, and only the thumb moves');
where = 'the lesson about broken chords';
// "Every bar has a new chord: C, G7, F. The little finger and the thumb never move more than one key: C, B, C and G, G, A." A chord is
// one shape, also when its keys come one after the other.
const shapes = [5, 6, 7].map((bar) => new Set(played('am', 5, 'l').filter((press) => press.bar === bar - 1).map(({ place }) => place)));
need(shapes.every(({ size }) => size === 1) && String(shapes.map(([place]) => [...place].filter(([, finger]) => finger === 5 || finger === 1).map(([key]) => key).sort((a, b) => a - b).join(' '))) === '48 55,47 55,48 57', `Away in a Manger has one shape in each of the bars 5, 6 and 7, and the keys show ${shapes.map((all) => [...all].map((place) => [...place].join(' ')).join(' then '))}`);

// ---- sheets of one's own ----
const note = (keys, beats = 1, fingers = '', held = '', text = '') => ({ keys, beats, fingers, held, text });
const own = (bars, more = {}) => pianoPiece(pianoSheetToSong({ found: true, title: 'My own', composer: '', key: 'C major', beats_per_bar: 4, beat_unit: 'quarter', tempo: 80, pickup_right: [], pickup_left: [], remarks: '', ...more, bars: bars.map((bar) => ({ chords: 'C', right: [], left: [], why: '', unsure: false, ...bar })) }, 'my-1').song);
const mine = {
  'a sheet with chords and no fingers': own([{ right: [note('C4 E4'), note('D4 F4'), note('E4 G4'), note('G4 C5')], left: [note('C3 G3', 2), note('B2 G3', 2)] }, { right: [note('A4 C5', 2), note('F4 A4', 2)], left: [note('F2 C3', 4)] }]),
  'a sheet for two hands': own([{ right: [note('C4'), note('D4'), note('E4'), note('G4')], left: [note('C3', 2), note('G3', 2)] }, { right: [note('A4', 2), note('F4', 2)], left: [note('F3'), note('E3'), note('D3'), note('C3')] }, { right: [note('G4', 4)], left: [note('A2', 2), note('B2', 2)] }]),
  'a sheet for the left hand': own([{ left: [note('C3', 2), note('D3', 2)] }, { left: [note('E3', 4)] }]),
  // The lower note goes on while the upper one moves.
  'a sheet with two voices in a hand': own([{ right: [note('E4 C5', 1, '1 5'), note('F4 C5', 1, '', 'C5'), note('G4 C5', 2, '', 'C5')], left: [note('C3 G3', 1, '5 1'), note('C3 A3', 1, '', 'C3'), note('C3 G3', 2, '', 'C3')] }]),
  'a sheet with a chord after single notes': own([{ right: [note('C4', 4)], left: [note('C3', 2, '5'), note('G3', 2)] }, { right: [note('C4', 4)], left: [note('F3 A3 C4', 4)] }, { right: [note('C4', 4)], left: [note('C3', 2), note('G3', 2)] }]),
  // Fingers 5, 2 and 1 lie wider than five white keys. The numbers are printed once.
  'a sheet with a wide chord that comes again': own([{ right: [note('C4', 4)], left: [note('C3 F3 A3', 1, '5 2 1'), note('C3 F3 A3'), note('C3 F3 A3'), note('F3')] }, { right: [note('C4', 4)], left: [note('C3 F3 A3', 4)] }]),
  'a sheet with a wide chord that is held on': own([{ right: [note('C4 E4 C5', 4, '1 2 5')], left: [note('C3', 4)] }, { right: [note('C4 E4 C5', 4, '', 'C4 E4 C5')], left: [note('C3', 4)] }]),
  'a sheet with a wide chord, one key after the other': own([{ right: [note('C4', 1, '1'), note('E4', 1, '2'), note('C5', 1, '5'), note('E4', 1, '2')], left: [note('C3', 4)] }]),
  // The A lies one key beside the hand. It comes back, and its fingers with it.
  'a sheet with one number and a key beside the hand': own([{ right: [note('C4', 1, '1'), note('C4'), note('G4'), note('G4')], left: [note('C3', 4)] }, { right: [note('A4'), note('A4'), note('G4', 2)], left: [note('C3', 4)] }, { right: [note('F4'), note('F4'), note('E4'), note('E4')], left: [note('C3', 4)] }]),
  // From the A on nobody knows where the hand is, until the next number.
  'a sheet in which the hand jumps': own([{ right: [note('C4', 1, '1'), note('A5'), note('B5'), note('G4', 1, '5')], left: [note('C3', 4)] }]),
  'a sheet with a hand that begins later': own([{ right: [note('C5'), note('D5'), note('E5'), note('C5')], left: [note('C3 E3 G3', 4)] }, { right: [note('G4', 4)], left: [note('B2 F3 G3', 4)] }], { pickup_right: [note('G4')] }),
  'a sheet with broken chords and one number': own([{ right: [note('C4', 4)], left: [note('C3', 1, '5'), note('G3'), note('E3'), note('G3')] }, { right: [note('C4', 4)], left: [note('G2'), note('D3'), note('B2'), note('D3')] }]),
};
// Without a right hand there is no tune, so the easy levels of such a sheet are empty.
for (const [name, piece] of Object.entries(mine)) for (const { n } of piece.levels[piece.views[0]]) if (piece.sounds(piece.views[0], n).length) checkKeys(piece, piece.views[0], n, name, /two voices/.test(name));
// Between two printed numbers the left hand stays where it is, so its keys have fingers too. The page still prints only the two.
where = 'a sheet for two hands, level 5';
const both = mine['a sheet for two hands'].sounds(mine['a sheet for two hands'].views[0], 5);
need(both.filter(({ hand }) => hand === 'l').every(({ fingers }) => fingers?.every(Boolean)), `The left hand has the fingers ${both.filter(({ hand }) => hand === 'l').map(({ fingers }) => fingers)}`);
// Only the player knows how a chord without numbers is taken. A number that no hand can do is worse than none.
const fingersOf = (name, its) => { const piece = mine[name]; return piece.sounds(piece.views[0], 5).filter(({ hand }) => hand === its).map(({ fingers, pitches }) => pitches.map((_, i) => fingers?.[i] ?? '-').join('')).join(' '); };
for (const [name, hand, right] of [
  ['a sheet with a chord after single notes', 'l', '5 1 --- 5 1'],
  ['a sheet with broken chords and one number', 'l', '5 1 3 1 - - - -'],
  ['a sheet with two voices in a hand', 'r', '1 5 2 3'],
  ['a sheet with two voices in a hand', 'l', '5 1 - 1'],
  ['a sheet with a wide chord that comes again', 'l', '521 521 521 2 521'],
  ['a sheet with a wide chord that is held on', 'r', '125 125'],
  ['a sheet with one number and a key beside the hand', 'r', '1 1 5 5 - - 5 4 4 3 3'],
  ['a sheet in which the hand jumps', 'r', '1 - - 5'],
]) { where = `${name}, level 5`; const has = fingersOf(name, hand); need(has === right, `The ${hand} hand has the fingers ${has}, and not ${right}`); }
/** The places of a hand on a sheet of one's own, each with the keys under its fingers. */
const placesOf = (name, hand) => { const piece = mine[name]; return [...new Set(pressesOf(piece.sounds(piece.views[0], 5), hand).map(({ place }) => place))].map((place) => [...place.values()].sort().join('') || '-').join(' '); };
for (const [name, right] of [['a sheet with a wide chord, one key after the other', '125'], ['a sheet in which the hand jumps', '1 - - 5']]) { where = `${name}, level 5`; const has = placesOf(name, 'r'); need(has === right, `The right hand has the places ${has}, and not ${right}`); }
const high = guitarPiece(toSong({ id: 'my-2', title: 'High up', beats: 4, tempo: 80, chords: ['C', 'C'], pick: [], tab: [[[1, 12, '', 1], [1, 15, '', 1], [1, 17, '', 1], [2, 15, '', 1]], [[1, 24, '', 2], [1, 0, '', 2]]] }));
for (const { n } of high.levels.notes) checkNeck(high, n, 'a tab with high frets');

console.log(`${notes} notes, looked at in ${told} moments`);
console.log(problems.length ? `PROBLEMS\n  ${problems.slice(0, 60).join('\n  ')}\n${problems.length} problems` : 'no problems');
process.exit(problems.length ? 1 : 0);
