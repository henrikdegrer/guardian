// Runs the real band of the app (app/src/music/band.ts) without a browser and without a sound, with a clock of its own, and
// looks at the fingers whenever the page is told something. It must not matter whether the page is drawn at once or a few
// milliseconds later. And a hand sees where it goes before it has to be there, in every round, also the one that the player
// plays, for which nothing lights up. What the fingers look like is checked in hands.mjs. On the guitar every chord that stands in
// a bar is strummed there, at every strum. Run it with: node tools/tests/band.mjs
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

// ---- a clock in milliseconds, and a speaker that makes no sound ----
let clock = 0;
/** When the clock of the sound began. After a while in the background the app gets a new one, and that begins at 0 again. */
let since = 0;
let ids = 0;
const timers = new Map();
const timer = (then, every, again) => { timers.set(++ids, { then, at: clock + every, every, again }); return ids; };
/** The clock goes on, and what is due by then is done. */
function pass(ms) {
  for (const end = clock + ms; clock < end;) {
    clock += 5;
    for (const [id, one] of [...timers]) if (one.at <= clock && timers.has(id)) { if (one.again) one.at += one.every; else timers.delete(id); one.then(); }
  }
}
const nothing = () => {};
const value = () => ({ value: 0, setValueAtTime: nothing, setTargetAtTime: nothing, linearRampToValueAtTime: nothing, exponentialRampToValueAtTime: nothing });
const part = () => ({ gain: value(), frequency: value(), playbackRate: value(), connect: (to) => to, start: nothing, stop: nothing });
class Speaker {
  state = 'running'; sampleRate = 8000; outputLatency = 0; destination = part();
  get currentTime() { return (clock - since) / 1000; }
  resume = async () => {}; suspend = async () => {}; close = async () => {};
  createGain = part; createOscillator = part; createBufferSource = part; createDynamicsCompressor = part;
  createBuffer = (_, length) => ({ length, sampleRate: 8000, getChannelData: () => new Float32Array(8).fill(0.1) });
  decodeAudioData = async () => this.createBuffer(1, 4000);
}
globalThis.document = { hidden: false, addEventListener: nothing };
globalThis.window = { localStorage: { getItem: () => null, setItem: nothing, removeItem: nothing }, AudioContext: Speaker, setInterval: (then, every) => timer(then, every, true), clearInterval: (id) => timers.delete(id), addEventListener: nothing, dispatchEvent: nothing };

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../app');
const { runnerImport } = await import(pathToFileURL(createRequire(path.join(app, 'package.json')).resolve('vite')).href);
const load = async (file) => (await runnerImport(path.join(app, 'src', file), { configFile: false, root: app, logLevel: 'error' })).module;
const [{ Band }, { guitarPieces, pianoPieces }, { dotsAt, keysAt, picksOf, pressesOf }] = await Promise.all(['music/band.ts', 'music/piece.ts', 'stand/places.ts'].map(load));

// From here on the app goes by the clock of the test.
globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) });
globalThis.setTimeout = (then, ms = 0) => timer(then, ms, false);
Object.defineProperty(performance, 'now', { value: () => clock });

/** Everything the page is told while a piece plays, when that is, in beats, and the page as it is drawn at that moment and six milliseconds later. */
async function played(piece, { sounds, loop = null, rounds = 1, mute = {} }, band = new Band()) {
  const told = [];
  band.onNow = (now) => {
    const place = band.position();
    clock += 6;
    const later = band.position();
    clock -= 6;
    if (now && place !== null) told.push({ when: (clock * piece.tempo) / 60_000, pages: [place, later].map((at) => ({ piece, sounds, loop, rounds, mute, now, bar: now.bar, round: now.round, position: () => at })) });
    else timers.clear();
  };
  const [from, to] = [loop?.a ?? 0, loop?.b ?? piece.bars - 1];
  let started = false;
  const going = band.play({ instrument: piece.instrument, sounds, beats: piece.beats, tempo: piece.tempo, lead: piece.lead, mute, from, to, rounds }).then(() => { started = true; });
  for (let i = 0; i < 50 && !started; i++) { await new Promise((done) => setImmediate(done)); pass(20); }
  await going;
  for (let most = 0; timers.size && most < 900; most++) pass(1000);
  return told;
}

const problems = [];
let moments = 0;
let moves = 0;
for (const piece of [...pianoPieces, ...guitarPieces.filter(({ views }) => views.includes('notes'))]) {
  const piano = piece.instrument === 'piano';
  // The second level of a tune at the piano is the first one with both hands. On the guitar it has more than one note in a bar.
  const levels = piece.levels[piece.views[0]];
  const { n } = levels[1] ?? levels[0];
  const sounds = piece.sounds(piece.views[0], n);
  const both = piano ? { r: pressesOf(sounds, 'r'), l: pressesOf(sounds, 'l') } : null;
  const picks = piano ? null : picksOf(piece, n, sounds);
  const four = { loop: { a: 0, b: Math.min(3, piece.bars - 1) }, rounds: 3 };
  const whole = piece.lead ? [{ loop: { a: 0, b: piece.bars - 1 }, rounds: 2 }] : [];
  const ways = [{}, four, ...whole, ...(piano && both.r.length && both.l.length ? [{ mute: { r: true } }, { mute: { l: true } }, { ...four, mute: { r: true } }, ...whole.map((way) => ({ ...way, mute: { r: true } }))] : [])];
  for (const way of ways) {
    const need = (fine, text) => { if (!fine) problems.push(`${piece.instrument}, ${piece.id}, level ${n}, ${JSON.stringify(way)}: ${text}`); };
    // Who plays one hand sees that one only.
    const alone = way.mute?.r ? 'r' : way.mute?.l ? 'l' : null;
    const hands = piano && alone ? { [alone]: both[alone] } : both;
    const fingersIn = (music) => (piano ? keysAt(hands, music) : new Map(dotsAt(picks, music).map((dot) => [`${dot.string}-${dot.fret}`, dot])));
    const say = (seen) => JSON.stringify([...seen].sort(([a], [b]) => (a < b ? -1 : 1)));
    const pages = (await played(piece, { sounds, ...way })).map(({ when, pages: [once, later] }) => ({ when, round: once.round, beat: once.position(), seen: fingersIn(once), later: fingersIn(later) }));
    moments += pages.length;
    need(pages.length > piece.beats, 'nothing was told');
    // From the end of a note to the next one it is only a blink, and nobody sees what the page shows then.
    pages.forEach(({ when, beat, seen, later }, i) => need(pages[i + 1]?.when - when < 0.2 || say(seen) === say(later), `beat ${beat.toFixed(2)}: a few milliseconds later the page shows something else: ${say(seen)}, ${say(later)}`));
    if (!piano) continue;
    // Every round has the same presses once more. The pickup comes again when the last bar has room for it.
    const [last, rounds] = [way.loop?.b ?? piece.bars - 1, way.rounds ?? 1];
    const length = (last + 1) * piece.beats;
    const room = !sounds.some(({ bar, at, beats }) => bar === last && at + beats > length - piece.lead + 0.01);
    for (const [hand, presses] of Object.entries(hands)) {
      const all = Array.from({ length: rounds }, (_, round) => presses.filter(({ bar }) => bar <= last && (bar >= 0 || !round || room)).map((press) => ({ ...press, due: round * length + press.at }))).flat();
      all.forEach((press, i) => {
        const before = all[i - 1];
        if (!before || press.place === before.place) return;
        moves++;
        const page = pages.findLast(({ round, beat }) => round * length + beat < press.due - 0.2);
        // A key that sounds until then has its light, and no ring.
        for (const [key, finger] of press.keys) if (before.place.get(key) !== finger && !before.keys.some(([held]) => held === key)) need(page?.seen.get(key)?.finger === finger, `beat ${press.due}: the ${hand} hand goes to key ${key} with ${finger}, and nothing said so before`);
      });
    }
  }
}

// ---- the chords of the guitar: whoever sees the name and the shape of a chord in a bar also has a moment to play it ----
let strummed = 0;
for (const piece of guitarPieces) for (const { n, name, text } of piece.levels.chords) {
  const sounds = piece.sounds('chords', n);
  // The words beside the strum tell of the bars that have one more. At the first level they do so for every song.
  const strokes = (bar) => piece.strum(n, bar).marks.replaceAll('-', '').length;
  const more = piece.harmony.some((chords, bar) => chords.length > 1 && piece.harmony.some((others, other) => others.length === 1 && strokes(bar) > strokes(other)));
  if (n > 1 && more !== / has two chords, /.test(text)) problems.push(`guitar, ${piece.id}, strum ${n} (${name}): "${text}", and ${more ? 'a bar with two chords has a strum more' : 'no bar has a strum more'}`);
  piece.harmony.forEach((chords, bar) => {
    const played = sounds.filter((sound) => sound.bar === bar).map(({ chord }) => chord);
    strummed += chords.length;
    for (const chord of new Set(chords)) if (!played.includes(chord)) problems.push(`guitar, ${piece.id}, strum ${n} (${name}): bar ${bar + 1} has ${chord} in it, and no strum plays it`);
  });
}

// ---- the same band once more, with a clock that begins at 0 again ----
{
  const piece = pianoPieces.find(({ id }) => id === 'oj');
  const sounds = piece.sounds(piece.views[0], piece.levels[piece.views[0]][0].n);
  const band = new Band();
  const beats = async () => (await played(piece, { sounds }, band)).map(({ pages: [once] }) => once.position().toFixed(2)).join(' ');
  since = clock;
  const once = await beats();
  since = clock;
  const again = await beats();
  if (once !== again) problems.push(`piano, ${piece.id}: with a new clock the music is somewhere else: ${again.slice(0, 60)}, and before ${once.slice(0, 60)}`);
}
console.log(`The page was told something ${moments} times, the hands moved ${moves} times, and ${strummed} chords were strummed`);
console.log(problems.length ? `PROBLEMS\n  ${problems.slice(0, 40).join('\n  ')}\n${problems.length} problems` : 'no problems');
process.exit(problems.length ? 1 : 0);
