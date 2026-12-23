// The sound of both instruments and the clock that the screen follows. The guitar is a plucked string made in the
// browser, the piano is recorded notes. `position()` gives the exact place in the music at any moment, in beats.
import type { Instrument, Sound } from './piece';

export interface Request {
  instrument: Instrument;
  sounds: Sound[];
  /** Beats in a bar. */
  beats: number;
  tempo: number;
  /** First and last bar, both from 0. */
  from: number;
  to: number;
  /** The bar the first round begins with, when that is not the first bar. The rounds after it are whole. */
  start?: number;
  /** The pickup is played when the music starts at bar 1. */
  lead: number;
  rounds?: number;
  countIn?: boolean;
  click?: boolean;
  /** A hand the app leaves to the player. */
  mute?: { l?: boolean; r?: boolean };
}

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

let ctx: AudioContext | null = null;
function wake(): AudioContext | null {
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
    if (session) session.type = 'playback'; // an iPad in silent mode mutes a page that does not say it plays music
  }
  if (ctx.state !== 'running') void ctx.resume().catch(() => {});
  return ctx;
}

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

// ---------- the recorded piano ----------

const RECORDED = [36, 39, 42, 45, 48, 51, 54, 57, 60, 63, 66, 69, 72, 75, 78, 81, 84];
const keys = new Map<number, AudioBuffer>();
let loading: Promise<void> | null = null;
function loadPiano(c: AudioContext): Promise<void> {
  loading ??= Promise.all(
    RECORDED.map(async (midi) => {
      const reply = await fetch(`sound/${midi}.mp3`);
      if (!reply.ok) throw new Error(`sound ${midi}`);
      const data = await reply.arrayBuffer();
      keys.set(midi, await new Promise<AudioBuffer>((done, fail) => void c.decodeAudioData(data, done, fail)));
    }),
  ).then(() => undefined, (error) => { loading = null; throw error; });
  return loading;
}

const LEAD_IN = 0.12;
const AHEAD = 1.2;

export class Band {
  onNow: (now: Now | null) => void = () => {};
  private out: GainNode | null = null;
  private live = new Set<AudioScheduledSourceNode>();
  private timer = 0;
  private run = 0;
  /** Where the music is. `zero`: seconds on the audio clock when the count-in is over. `skip`: beats the first round leaves out. */
  private clock: { zero: number; beat: number; first: number; length: number; rounds: number; bar: number; skip: number } | null = null;

  /** Beats from the start of bar 1, exact to the moment; null when nothing plays. During the last bar of the count-in it runs up to the first note. */
  position(): number | null {
    if (!this.clock || !ctx) return null;
    const { zero, beat, first, length, rounds, bar, skip } = this.clock;
    const delay = (ctx as AudioContext & { outputLatency?: number }).outputLatency ?? 0;
    const passed = (ctx.currentTime - delay - zero) / beat;
    if (passed <= 0) return first + skip + Math.max(-bar, passed);
    const round = Math.min(rounds - 1, Math.floor((passed + skip) / length));
    return first + Math.min(length, passed + skip - round * length);
  }

  stop() {
    this.run++;
    window.clearInterval(this.timer);
    this.clock = null;
    if (!ctx) return;
    this.out?.gain.setTargetAtTime(0, ctx.currentTime, 0.015);
    for (const source of this.live) {
      try { source.stop(ctx.currentTime + 0.1); } catch { /* it had already ended */ }
    }
    this.live.clear();
    this.out = null;
  }

  private start(source: AudioScheduledSourceNode, at: number, end?: number) {
    source.start(at);
    if (end) source.stop(end);
    this.live.add(source);
    source.onended = () => this.live.delete(source);
  }

  private click(c: AudioContext, at: number, strong: boolean) {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'triangle';
    osc.frequency.value = strong ? 1568 : 1046;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.4, at + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.07);
    osc.connect(gain).connect(this.out!);
    this.start(osc, at, at + 0.1);
  }

  private guitar(c: AudioContext, sound: Sound, at: number, beat: number) {
    sound.pitches.forEach((midi, i) => {
      const tone = stringTone(c, midi);
      const source = c.createBufferSource();
      const gain = c.createGain();
      source.buffer = tone.buffer;
      source.playbackRate.value = tone.speed;
      const when = at + (sound.strum ? i * (sound.soft ? 0.011 : 0.016) : 0);
      gain.gain.value = sound.strum ? (sound.soft ? 0.16 : sound.accent ? 0.3 : 0.24) : i === 0 ? 0.6 : 0.3;
      if (sound.muted) gain.gain.setTargetAtTime(0, when + 0.012, 0.014);
      else if (sound.strum) gain.gain.setTargetAtTime(0, when + Math.max(0.5, beat * 1.9), 0.08);
      source.connect(gain).connect(this.out!);
      this.start(source, when);
    });
  }

  private piano(c: AudioContext, sound: Sound, at: number, beat: number) {
    for (const midi of sound.pitches) {
      const from = RECORDED.reduce((a, b) => (Math.abs(b - midi) < Math.abs(a - midi) ? b : a));
      const buffer = keys.get(from);
      if (!buffer) continue;
      const source = c.createBufferSource();
      const gain = c.createGain();
      source.buffer = buffer;
      source.playbackRate.value = 2 ** ((midi - from) / 12);
      const end = at + Math.max(0.14, sound.beats * beat * 0.96);
      const loud = sound.hand === 'l' ? 0.4 : 0.85;
      gain.gain.setValueAtTime(loud, at);
      gain.gain.setValueAtTime(loud, end);
      gain.gain.exponentialRampToValueAtTime(0.001, end + 0.25);
      source.connect(gain).connect(this.out!);
      this.start(source, at, end + 0.5);
    }
  }

  /** One sound now, for tapping a key or a string. */
  async tap(instrument: Instrument, pitches: number[]) {
    const c = wake();
    if (!c) return;
    if (instrument === 'piano') await loadPiano(c).catch(() => {});
    if (!this.out) { this.out = c.createGain(); this.out.connect(c.destination); }
    const sound: Sound = { id: 'tap', at: 0, beats: 2, bar: 0, pitches, strum: instrument === 'guitar' && pitches.length > 1 };
    if (instrument === 'piano') this.piano(c, sound, c.currentTime + 0.01, 0.5);
    else this.guitar(c, sound, c.currentTime + 0.01, 0.5);
  }

  /** Starts the music. False when the browser has no sound or the piano could not be loaded. Call it from a tap. */
  async play(request: Request): Promise<boolean> {
    const c = wake();
    if (!c) return false;
    this.stop();
    const mine = this.run;
    if (request.instrument === 'piano') {
      try { await loadPiano(c); } catch { return false; }
      if (mine !== this.run) return true; // stopped or started anew while the sound was loading
    }
    const { sounds, beats, from, to, lead, rounds = 1, countIn = true, mute = {} } = request;
    const beat = 60 / request.tempo;
    this.out = c.createGain();
    this.out.connect(c.destination);

    const start = Math.max(from, Math.min(to, request.start ?? from));
    const withLead = start === 0 && lead > 0;
    const first = from * beats;
    const skip = (start - from) * beats;
    const length = (to - from + 1) * beats;
    // The hands need time to get from the screen to the instrument: whole bars, at least 3.6 seconds, and an even number
    // of bars when one is not enough. A pickup sounds during the last beats.
    const needed = Math.ceil(3.6 / (beats * beat) - 0.01);
    const counted = countIn ? beats * (needed > 1 ? needed + (needed % 2) : 1) : withLead ? Math.ceil(lead) : 0;
    const zero = c.currentTime + LEAD_IN + counted * beat;
    this.clock = { zero, beat, first, length, rounds, bar: beats, skip };

    interface Mark { at: number; count?: number; left?: number; bar?: number; round?: number; sound?: Sound; off?: string; click?: 'strong' | 'soft' }
    const marks: Mark[] = [];
    for (let i = 0; i < counted; i++) marks.push({ at: (i - counted) * beat, count: (i % beats) + 1, left: counted - i, click: countIn ? (i % beats === 0 ? 'strong' : 'soft') : undefined });
    const put = (sound: Sound, offset: number) => {
      marks.push({ at: offset, sound }, { at: offset + Math.max(0.12, sound.beats * beat * 0.98), off: sound.id });
    };
    if (withLead) for (const s of sounds) if (s.bar === -1) put(s, s.at * beat);
    for (let round = 0; round < Math.min(rounds, 40); round++) {
      const shift = (round * length - skip) * beat;
      const since = round ? from : start;
      for (let bar = since; bar <= to; bar++) {
        for (let b = 0; b < beats; b++) marks.push({ at: shift + ((bar - from) * beats + b) * beat, bar, round, count: b + 1, click: request.click ? (b === 0 ? 'strong' : 'soft') : undefined });
      }
      for (const s of sounds) if (s.bar >= since && s.bar <= to) put(s, shift + (s.at - first) * beat);
    }
    marks.sort((a, b) => a.at - b.at);
    const total = (Math.min(rounds, 40) * length - skip) * beat;

    const lit = new Set<string>();
    let now: Now = { counting: counted > 0, count: 1, left: counted, bar: start, round: 0, lit: new Set() };
    let sent = 0;
    let shown = 0;
    const tick = () => {
      if (mine !== this.run) return;
      while (sent < marks.length && zero + marks[sent].at < c.currentTime + AHEAD) {
        const m = marks[sent++];
        const at = zero + m.at;
        if (at < c.currentTime - 0.05) continue;
        if (m.click) this.click(c, at, m.click === 'strong');
        if (m.sound && !(m.sound.hand && mute[m.sound.hand])) {
          if (request.instrument === 'piano') this.piano(c, m.sound, at, beat);
          else this.guitar(c, m.sound, at, beat);
        }
      }
      let changed = false;
      while (shown < marks.length && zero + marks[shown].at <= c.currentTime + 0.005) {
        const m = marks[shown++];
        if (m.off) changed = lit.delete(m.off) || changed;
        if (m.sound) { lit.add(m.sound.id); changed = true; }
        if (m.count !== undefined) { now = { ...now, count: m.count, left: m.left ?? 0, counting: m.bar === undefined, bar: m.bar ?? now.bar, round: m.round ?? now.round }; changed = true; }
      }
      if (changed) { now = { ...now, lit: new Set(lit) }; this.onNow(now); }
      if (c.currentTime > zero + total + 0.35) { this.stop(); this.onNow(null); }
    };
    this.onNow(now);
    tick();
    this.timer = window.setInterval(tick, 20);
    return true;
  }
}
