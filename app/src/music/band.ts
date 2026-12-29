// The sound of both instruments and the clock that the screen follows. The guitar is a plucked string made in the
// browser, the piano is recorded notes. `position()` gives the exact place in the music at any moment, in beats.
import { OPEN } from '../lib/engine';
import { repeatedIn } from '../piano/stand';
import { heldFor, loadRecordings, loudOf, moves, output, strike } from '../piano/voice';
import { roomForPickup, type Instrument, type Sound } from './piece';

export interface Request {
  instrument: Instrument;
  sounds: Sound[];
  /** Beats in a bar. */
  beats: number;
  tempo: number;
  /** First and last bar, both from 0. */
  from: number;
  to: number;
  /** Where the first round begins, if that is not the first bar. */
  start?: number;
  /** The pickup is played when the music starts at bar 1. */
  lead: number;
  /** How often the bars go round. Infinity goes on until it is stopped, or for a quarter of an hour. */
  rounds?: number;
  countIn?: boolean;
  /** A click on every beat, on every half beat, or one that falls silent in two bars out of four. */
  click?: Click;
  /** Only the click: the app leaves all the music to the player. */
  quiet?: boolean;
  /** Half steps above the written pitch, for a guitar with a capo. */
  capo?: number;
  /** A hand the app leaves to the player. */
  mute?: { l?: boolean; r?: boolean };
}

export type Click = 'beats' | 'double' | 'drop';

export interface Now {
  /** Counting in before the first note. */
  counting: boolean;
  /** 1, 2, 3 … while counting in, and the beat of the bar after that. */
  count: number;
  /** Beats until the first note while counting in, 0 after that. */
  left: number;
  bar: number;
  round: number;
  /** The signs on the page that sound at this moment. */
  lit: ReadonlySet<string>;
}

/** The longest time the music goes round, in seconds. */
const LONGEST = 900;

const lost = () => void window.dispatchEvent(new Event('soundlost'));

let ctx: AudioContext | null = null;
/** So many starts put a standing clock to sleep right now and wake it again. That is no loss. */
let waking = 0;
/** Wakes the sound. An iPad allows that only in a tap, so the tap that opens a screen with music calls it. */
export function wake(): AudioContext | null {
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
    if (session) session.type = 'playback'; // an iPad in silent mode mutes a page that does not say it plays music
    // A call or another app takes the sound away. Whoever shows music has to know.
    const c = ctx;
    c.onstatechange = () => { if (c === ctx && !waking && c.state !== 'running') lost(); };
  }
  if (ctx.state !== 'running') void ctx.resume().catch(() => {});
  return ctx;
}
// After a time in the background the sound of an iPad can stand still although it says that it runs. The next tap makes a new one.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden || !ctx) return;
  const old = ctx;
  ctx = null;
  void old.close?.().catch(() => {});
});

// ---------- the guitar string ----------

const strings = new Map<number, { buffer: AudioBuffer; speed: number }>();
function stringTone(c: AudioContext, midi: number) {
  const known = strings.get(midi);
  if (known) return known;
  const length = Math.floor(c.sampleRate * 2.2);
  const buffer = c.createBuffer(1, length, c.sampleRate);
  const out = buffer.getChannelData(0);
  const exact = c.sampleRate / (440 * 2 ** ((midi - 69) / 12));
  const period = Math.max(2, Math.round(exact + 0.5));
  const ring = new Float32Array(period);
  let last = 0;
  for (let i = 0; i < period; i++) ring[i] = last = 0.6 * last + 0.4 * (Math.random() * 2 - 1);
  let k = 0;
  for (let i = 0; i < length; i++) {
    out[i] = ring[k];
    ring[k] = 0.997 * 0.5 * (ring[k] + ring[(k + 1) % period]);
    k = (k + 1) % period;
  }
  const fade = Math.floor(c.sampleRate * 0.15);
  for (let i = 0; i < fade; i++) out[length - 1 - i] *= i / fade;
  const tone = { buffer, speed: (period - 0.5) / exact };
  strings.set(midi, tone);
  return tone;
}

const LEAD_IN = 0.12;
const AHEAD = 1.2;
/** Headphones without a cable play up to 0.3 seconds late. The eye follows the ear. */
const heardAt = (c: AudioContext) => c.currentTime - ((c as AudioContext & { outputLatency?: number }).outputLatency ?? 0);

export class Band {
  onNow: (now: Now | null) => void = () => {};
  private out: GainNode | null = null;
  /** What was set to sound: when it starts, and the round whose pickup it is. */
  private live = new Map<AudioScheduledSourceNode, { at: number; lead: number }>();
  /** The tones that still ring: a strum by its strings, a tune as 0 and what lies under it below 0. */
  private ringing = new Map<number, AudioParam>();
  private chord?: string;
  private lead = 0;
  private timer = 0;
  /** When the mark was due that was told last. */
  private told = -Infinity;
  private run = 0;
  /** The last round, when the music was told to end. */
  private last = Infinity;

  /** Where the music is: seconds on the audio clock when the first note is due. The first round may begin `skipped` beats late. */
  private clock: { zero: number; beat: number; first: number; length: number; rounds: number; bar: number; skipped: number } | null = null;

  /** Beats from the start of bar 1, exact to the moment; null when nothing plays. During the last bar of the count-in it runs up to the first note. */
  position(): number | null {
    if (!this.clock || !ctx) return null;
    const { zero, beat, first, length, rounds, bar, skipped } = this.clock;
    // A mark can be told a hair before it is due. The place in the music is never behind it.
    const passed = (Math.max(heardAt(ctx), this.told) - zero) / beat + 1e-6;
    if (passed <= 0) return first + skipped + Math.max(-bar, passed);
    const round = Math.min(rounds - 1, this.last, Math.floor((passed + skipped) / length));
    return first + Math.min(length, passed + skipped - round * length);
  }

  /** `fade` is short for a pause. At the end of a piece the last sound may die away. */
  stop(fade = 0.015) {
    this.run++;
    window.clearInterval(this.timer);
    this.clock = null;
    // Without a context the sound was dropped, and what was still to come ends at once.
    const now = ctx?.currentTime ?? 0;
    this.out?.gain.setTargetAtTime(0, now, fade);
    for (const source of this.live.keys()) {
      try { source.stop(now + fade * 6.5); } catch { /* it had already ended */ }
    }
    this.live.clear();
    this.ringing.clear();
    this.out = null;
  }

  private start(source: AudioScheduledSourceNode, at: number, end?: number) {
    source.start(at);
    if (end) source.stop(end);
    this.live.set(source, { at, lead: this.lead });
    source.onended = () => this.live.delete(source);
  }

  private beep(c: AudioContext, at: number, pitch: number, loud: number, long: number) {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'triangle';
    osc.frequency.value = pitch;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(loud, at + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + long);
    osc.connect(gain).connect(this.out!);
    this.start(osc, at, at + long + 0.03);
  }

  private click(c: AudioContext, at: number, kind: 'strong' | 'soft' | 'and') {
    this.beep(c, at, kind === 'strong' ? 1568 : 1046, kind === 'and' ? 0.16 : 0.4, 0.07);
  }

  /**
   * The signals of a clock: a tick for every second before it starts, a tone at the start and three at the end. All of them
   * are set at once, so they come in time even when the screen is busy. Call it from a tap.
   */
  signals(before: number, seconds: number) {
    const c = wake();
    if (!c) return;
    this.stop();
    this.out = c.createGain();
    this.out.connect(c.destination);
    const at = c.currentTime + 0.02;
    for (let i = 0; i < before; i++) this.beep(c, at + i, 660, 0.25, 0.09);
    this.beep(c, at + before, 880, 0.5, 0.4);
    [0, 0.22, 0.44].forEach((later, i) => this.beep(c, at + before + seconds + later, i === 2 ? 880 : 660, 0.5, 0.35));
  }

  private end(string: number, when: number) {
    this.ringing.get(string)?.setTargetAtTime(0, when, 0.017);
    this.ringing.delete(string);
  }

  /** As on a guitar, a new chord ends the tones of the old one, also when it is the player who strums it and the app keeps still. */
  private change(chord: string | undefined, at: number) {
    if (chord !== this.chord) for (const string of [...this.ringing.keys()]) if (string > 0) this.end(string, at);
    this.chord = chord;
  }

  private guitar(c: AudioContext, sound: Sound, at: number, beat: number, capo = 0) {
    // A string that is struck again ends its old tone. A tune is one voice, and what lies under it another.
    if (sound.strum) this.change(sound.chord, at);
    else if (sound.pitches.length > 1 || sound.under) for (const string of [...this.ringing.keys()]) if (string < 0) this.end(string, at);
    /** The tune is voice 0. A chord that stands alone has none of it. */
    const low = sound.under ? 1 : 0;
    sound.pitches.forEach((midi, i) => {
      const tone = stringTone(c, midi + capo);
      const source = c.createBufferSource();
      const gain = c.createGain();
      source.buffer = tone.buffer;
      source.playbackRate.value = tone.speed;
      const when = at + (sound.strum ? i * (sound.soft ? 0.011 : 0.016) : 0);
      gain.gain.value = sound.strum ? (sound.soft ? 0.16 : sound.accent ? 0.3 : 0.24) : sound.hidden ? 0.22 : i + low === 0 ? 0.6 : 0.3;
      if (sound.muted) gain.gain.setTargetAtTime(0, when + 0.012, 0.014);
      else if (sound.strum) gain.gain.setTargetAtTime(0, when + Math.max(0.5, beat * 1.9), 0.08);
      const string = sound.strings?.[i] ?? -(i + low);
      this.end(string, when);
      this.ringing.set(string, gain.gain);
      source.connect(gain).connect(this.out!);
      this.start(source, when);
    });
  }

  /** `again`: one of these keys comes again right after this, so it has to be let go in time. */
  private piano(c: AudioContext, sound: Sound, at: number, beat: number, again = false) {
    for (const key of sound.pitches) {
      const struck = strike(c, this.out!, key, at, heldFor(sound.beats * beat, again), loudOf(sound.hand ?? 'r', sound.pitches.length));
      if (!struck) continue;
      this.live.set(struck.source, { at, lead: this.lead });
      struck.source.onended = () => this.live.delete(struck.source);
    }
  }

  /** One sound now, for tapping a key or a string. */
  async tap(instrument: Instrument, pitches: number[]) {
    const c = wake();
    if (!c) return;
    if (instrument === 'piano') {
      const tapped = performance.now();
      /** What sounds later than this is not heard as the sound of the tap. */
      const soon = () => c === ctx && performance.now() - tapped < 500;
      // A drawn key is struck when the finger comes down, but Safari wakes the sound only when it goes up again.
      if (c.state !== 'running') document.addEventListener('pointerup', () => { if (c === ctx) wake(); }, { capture: true, once: true });
      await loadRecordings(c).catch(() => {});
      if (c.state !== 'running') await moves(c, soon);
      if (!soon()) return;
    }
    if (this.out?.context !== c) { this.out = c.createGain(); this.out.connect(c.destination); }
    const sound: Sound = { id: 'tap', at: 0, beats: 2, bar: 0, pitches, strum: instrument === 'guitar' && pitches.length > 1 };
    if (instrument === 'piano') this.piano(c, sound, c.currentTime + 0.01, 0.5);
    else this.guitar(c, sound, c.currentTime + 0.01, 0.5);
  }

  /** Lets the round that sounds come to its end and stops there. */
  finish() {
    if (!this.clock || !ctx) return;
    const { zero, beat, length, skipped } = this.clock;
    this.last = Math.max(0, Math.floor(((heardAt(ctx) - zero) / beat + skipped) / length));
    // The sound is set 1.2 seconds ahead. What belongs to the round that will not come is taken back.
    const end = zero + ((this.last + 1) * length - skipped) * beat;
    for (const [source, { at, lead }] of this.live) if (at > end - 0.02 || lead > this.last) { source.stop(); this.live.delete(source); }
  }

  /** The strings of a chord one after the other, from the thickest on. */
  async oneByOne(notes: { string: number; fret: number }[], each = 0.7) {
    const c = wake();
    if (!c) return;
    this.stop();
    this.out = c.createGain();
    this.out.connect(c.destination);
    notes.forEach(({ string, fret }, i) => this.guitar(c, { id: 'pick', at: 0, beats: 2, bar: 0, pitches: [OPEN[string] + fret], strings: [string] }, c.currentTime + 0.05 + i * each, 0.5));
  }

  /** Starts the music. False when the browser has no sound or the piano could not be loaded. Call it from a tap. */
  async play(request: Request): Promise<boolean> {
    const c = wake();
    if (!c) return false;
    this.stop();
    const mine = this.run;
    // After a phone call Safari can leave the clock standing, and the music would never begin. So the clock has to move first.
    // When it does not want to, the next tap gets a new one.
    const drop = () => { if (c === ctx) ctx = null; void c.close?.().catch(() => {}); };
    waking++;
    const [there] = await Promise.all([request.instrument === 'piano' ? loadRecordings(c).then(() => true, () => false) : true, moves(c, () => mine === this.run && c === ctx, drop)]).finally(() => { waking--; });
    if (mine !== this.run) return true; // stopped or started anew while the sound was loading
    if (c !== ctx) { lost(); return true; }
    if (!there) return false;
    const { sounds, beats, from, to, lead, rounds = 1, countIn = true, mute = {}, click, quiet = false, capo = 0 } = request;
    const start = Math.max(from, Math.min(to, request.start ?? from));
    const beat = 60 / request.tempo;
    this.out = c.createGain();
    this.out.connect(request.instrument === 'piano' ? output(c) : c.destination);

    const withLead = start === 0 && lead > 0;
    const first = from * beats;
    const length = (to - from + 1) * beats;
    // The hands need time to get from the screen to the instrument: whole bars, at least 3.6 seconds, and an even number
    // of bars when one is not enough. A pickup sounds during the last beats.
    const needed = Math.ceil(3.6 / (beats * beat) - 0.01);
    const counted = countIn ? beats * (needed > 1 ? needed + (needed % 2) : 1) : withLead ? Math.ceil(lead) : 0;
    const zero = c.currentTime + LEAD_IN + counted * beat;
    const times = Math.max(1, Math.min(rounds, Math.ceil(LONGEST / (length * beat))));
    const skipped = (start - from) * beats;
    this.clock = { zero, beat, first, length, rounds: times, bar: beats, skipped };
    this.told = -Infinity;
    const pickup = from === 0 && lead > 0 ? sounds.filter((s) => s.bar === -1) : [];
    const room = roomForPickup(sounds, to, beats, lead);

    /** What comes again at once is let go early enough to be heard twice, and its light goes out with it, or two notes look like one. */
    const again = repeatedIn(sounds);
    interface Mark { at: number; count?: number; left?: number; bar?: number; round?: number; sound?: Sound; off?: string; click?: 'strong' | 'soft' | 'and'; /** The round whose pickup it is. */ lead?: number }
    const marks: Mark[] = [];
    for (let i = 0; i < counted; i++) marks.push({ at: (i - counted) * beat, count: (i % beats) + 1, left: counted - i, click: countIn ? (i % beats === 0 ? 'strong' : 'soft') : undefined });
    const put = (sound: Sound, offset: number, lead = 0) => {
      const full = sound.beats * beat;
      marks.push({ at: offset, sound, lead }, { at: offset + Math.max(0.12, again.has(sound.id) ? heldFor(full, true) : full * 0.98), off: sound.id, lead });
    };
    if (withLead) for (const s of pickup) put(s, s.at * beat);
    for (let round = 0; round < times; round++) {
      const shift = (round * length - skipped) * beat;
      if (round > 0 && room) for (const s of pickup) put(s, shift + s.at * beat, round);
      for (let bar = round ? from : start; bar <= to; bar++) {
        // Bars are counted from the start of the music, so the click is away in the third and fourth bar of every four.
        const heard = click && !(click === 'drop' && (round * (to - from + 1) + bar - from) % 4 >= 2);
        for (let b = 0; b < beats; b++) {
          const at = shift + ((bar - from) * beats + b) * beat;
          marks.push({ at, bar, round, count: b + 1, click: heard ? (b === 0 ? 'strong' : 'soft') : undefined });
          if (click === 'double') marks.push({ at: at + beat / 2, click: 'and' });
        }
      }
      for (const s of sounds) if (s.bar >= (round ? from : start) && s.bar <= to) put(s, shift + (s.at - first) * beat);
    }
    marks.sort((a, b) => a.at - b.at);
    const total = () => (Math.min(times, this.last + 1) * length - skipped) * beat;
    this.last = Infinity;

    /** The hand that the player plays does not light up, so that the eyes read the notes and do not follow a light. */
    const lights = (sound: Sound) => !(sound.hand && mute[sound.hand]);
    const lit = new Set<string>();
    let now: Now = { counting: counted > 0, count: 1, left: counted, bar: start, round: 0, lit: new Set() };
    let sent = 0;
    let shown = 0;
    let moved = { to: -1, at: 0 };
    const tick = () => {
      if (mine !== this.run) return;
      const end = total();
      while (sent < marks.length && marks[sent].at < end - 0.001 && zero + marks[sent].at < c.currentTime + AHEAD) {
        const m = marks[sent++];
        const at = zero + m.at;
        if (at < c.currentTime - 0.05 || (m.lead ?? 0) > this.last) continue;
        this.lead = m.lead ?? 0;
        if (m.click) this.click(c, at, m.click);
        if (m.sound && !quiet && !m.sound.silent && !(m.sound.hand && mute[m.sound.hand])) {
          if (request.instrument === 'piano') this.piano(c, m.sound, at, beat, again.has(m.sound.id));
          else this.guitar(c, m.sound, at, beat, capo);
        } else if (m.sound?.silent && m.sound.strum) this.change(m.sound.chord, at);
      }
      let changed = false;
      const heard = heardAt(c);
      while (shown < marks.length && marks[shown].at < end - 0.001 && zero + marks[shown].at <= heard + 0.005) {
        const m = marks[shown++];
        this.told = zero + m.at;
        if ((m.lead ?? 0) > this.last) continue;
        if (m.off) changed = lit.delete(m.off) || changed;
        // A note of the player has no light. Still the page is told, because from here on it shows where the hand goes next.
        if (m.sound) { if (lights(m.sound)) lit.add(m.sound.id); changed = true; }
        if (m.count !== undefined) { now = { ...now, count: m.count, left: m.left ?? 0, counting: m.bar === undefined, bar: m.bar ?? now.bar, round: m.round ?? now.round }; changed = true; }
      }
      if (changed) { now = { ...now, lit: new Set(lit) }; this.onNow(now); }
      if (heard > zero + end + 0.35) { this.stop(0.12); this.onNow(null); return; }
      // The sound of an iPad can stand still although it says that it runs. Only a new one helps.
      if (c.currentTime !== moved.to) moved = { to: c.currentTime, at: performance.now() };
      else if (performance.now() - moved.at > 2500) { if (c === ctx) ctx = null; void c.close?.().catch(() => {}); lost(); }
    };
    this.onNow(now);
    tick();
    this.timer = window.setInterval(tick, 20);
    return true;
  }
}
