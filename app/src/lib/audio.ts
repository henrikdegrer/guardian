// Sound: a plucked-string tone made in the browser, a click, and a clock that tells the screen which bar, beat
// and note is sounding. Sounds are handed to the device a moment before they are due, so a practice loop can go on
// for as long as the player likes.
import type { PlayEvent } from './engine';

export interface Tick {
  /** True during the count-in, before the first note. */
  counting: boolean;
  /** The bar that sounds; -1 is the pickup before bar 1. */
  bar: number;
  /** The beat of that bar, from 0. */
  beat: number;
  note: number;
  round: number;
}

/** What the click does after the count-in: nothing, every beat, or every beat with each fourth bar left empty. */
export type Click = 'none' | 'beat' | 'gaps';

export interface PlayRequest {
  beats: number;
  tempo: number;
  events: PlayEvent[][];
  pickEvents?: PlayEvent[];
  pickBeats?: number;
  first?: number;
  last?: number;
  /** How often the bars go round. Infinity goes on until stop() is called. */
  rounds?: number;
  click?: Click;
  /** Off only where nothing has to be prepared, as with a tone to tune to. */
  countIn?: boolean;
}

/** Something that happens at a set time: a sound, a beat on the screen, or both. */
interface Cue {
  /** Seconds from the start. */
  at: number;
  event?: PlayEvent;
  click?: 'first' | 'other';
  tick: Partial<Tick>;
}

interface Ringing {
  chord?: string;
  strings: Map<number, GainNode>;
}

type AudioContextClass = typeof AudioContext;

/** The browser allows only a few of these, so the whole app shares one. */
let shared: AudioContext | null = null;

/** The app's way to the speaker, woken up if it slept. Null if the browser has no sound. */
function audio(): AudioContext | null {
  if (!shared) {
    const Ctor: AudioContextClass | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioContextClass }).webkitAudioContext;
    if (!Ctor) return null;
    shared = new Ctor();
    // An iPad in silent mode mutes a web page unless the page says that it plays music.
    const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
    if (session) session.type = 'playback';
  }
  // Safari also has the state "interrupted", after a phone call or when the app was put away.
  if (shared.state !== 'running') void shared.resume().catch(() => {});
  return shared;
}

interface Tone {
  buffer: AudioBuffer;
  speed: number;
}

const tones = new Map<number, Tone>();

/**
 * A plucked-string tone (Karplus-Strong), made once per pitch. The string is a whole number of samples long and its
 * filter shortens it by half a sample, so the tone is played a little slower or faster to be in tune.
 */
function toneOf(ctx: AudioContext, midi: number): Tone {
  const cached = tones.get(midi);
  if (cached) return cached;
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * 2.2);
  const buffer = ctx.createBuffer(1, length, rate);
  const out = buffer.getChannelData(0);
  const exact = rate / (440 * Math.pow(2, (midi - 69) / 12));
  const period = Math.max(2, Math.round(exact + 0.5));
  const ring = new Float32Array(period);
  let last = 0;
  for (let i = 0; i < period; i++) {
    last = 0.6 * last + 0.4 * (Math.random() * 2 - 1);
    ring[i] = last;
  }
  let k = 0;
  for (let i = 0; i < length; i++) {
    const a = ring[k];
    const b = ring[(k + 1) % period];
    out[i] = a;
    ring[k] = 0.997 * 0.5 * (a + b);
    k = (k + 1) % period;
  }
  const fade = Math.floor(rate * 0.15);
  for (let i = 0; i < fade; i++) out[length - 1 - i] *= i / fade;
  const tone = { buffer, speed: (period - 0.5) / exact };
  tones.set(midi, tone);
  return tone;
}

/** A short tone. Used for the click and the bell. */
function beep(ctx: AudioContext, to: AudioNode, type: OscillatorType, pitch: number, when: number, gain: number, length: number): OscillatorNode {
  const osc = ctx.createOscillator();
  const volume = ctx.createGain();
  osc.type = type;
  osc.frequency.value = pitch;
  volume.gain.setValueAtTime(0.0001, when);
  volume.gain.exponentialRampToValueAtTime(gain, when + 0.004);
  volume.gain.exponentialRampToValueAtTime(0.0001, when + length);
  osc.connect(volume).connect(to);
  osc.start(when);
  osc.stop(when + length + 0.02);
  return osc;
}

/** Two soft tones that say the time is up. They do not stop what is playing. */
export function bell() {
  const ctx = audio();
  if (!ctx) return;
  beep(ctx, ctx.destination, 'sine', 880, ctx.currentTime + 0.05, 0.22, 0.9);
  beep(ctx, ctx.destination, 'sine', 1318.5, ctx.currentTime + 0.27, 0.2, 1.3);
}

/** How far ahead sounds are handed over, in seconds. A page in the background is only woken about once a second. */
const AHEAD = 1.5;

/** The cues of a request in the order they are due. The last one says when the music is over. */
function* cuesOf(request: PlayRequest): Generator<Cue, number> {
  const { beats, events, click = 'none', rounds = 1, countIn = true, pickEvents = [], pickBeats = 0, first = 0 } = request;
  const last = request.last ?? events.length - 1;
  const beat = 60 / request.tempo;
  let t = 0;
  if (countIn) {
    // From the start of a song, a pickup sounds during the last beats of the count-in.
    const pickup = first === 0 ? pickEvents : [];
    const lead: Cue[] = [];
    t = Math.max(beats, pickup.length ? pickBeats : 0) * beat;
    for (let i = 0; i < beats; i++) lead.push({ at: t - (beats - i) * beat, click: i === 0 ? 'first' : 'other', tick: { beat: i } });
    for (const event of pickup) lead.push({ at: t + (event.at - pickBeats) * beat, event, tick: { counting: false, bar: -1, note: event.note } });
    yield* lead.sort((a, b) => a.at - b.at);
  }
  if (last < first) return t;
  let played = 0;
  for (let round = 0; round < rounds; round++) {
    for (let bar = first; bar <= last; bar++) {
      const cues: Cue[] = [];
      const clicking = click === 'beat' || (click === 'gaps' && played % 4 !== 3);
      for (let i = 0; i < beats; i++) {
        cues.push({ at: t + i * beat, click: clicking ? (i === 0 ? 'first' : 'other') : undefined, tick: { counting: false, bar, round, beat: i, ...(i === 0 && { note: -1 }) } });
      }
      for (const event of events[bar] ?? []) cues.push({ at: t + event.at * beat, event, tick: { note: event.note } });
      yield* cues.sort((a, b) => a.at - b.at);
      t += beats * beat;
      played += 1;
    }
  }
  return t;
}

export class Player {
  /** Called when the sounding beat or note changes, and with null when the music has come to its end. */
  onTick: (tick: Tick | null) => void = () => {};

  /** The way out for everything that plays now, so that a stop can fade it. */
  private out: GainNode | null = null;
  private sources: { node: AudioScheduledSourceNode; until: number }[] = [];
  private timer: number | null = null;

  private pluck(ctx: AudioContext, midi: number, when: number, gain: number): GainNode {
    const tone = toneOf(ctx, midi);
    const source = ctx.createBufferSource();
    source.buffer = tone.buffer;
    source.playbackRate.value = tone.speed;
    const volume = ctx.createGain();
    volume.gain.value = gain;
    source.connect(volume).connect(this.out ?? ctx.destination);
    source.start(when);
    this.sources.push({ node: source, until: when + 2.4 });
    return volume;
  }

  private quiet(volume: GainNode, at: number, speed: number) {
    volume.gain.setTargetAtTime(0, at, speed);
  }

  /** Strikes the strings of a chord one after another. A string that still rings from the strum before stops first, as on a guitar. */
  private strum(ctx: AudioContext, event: PlayEvent, when: number, ringing: Ringing) {
    const strings = event.strings ?? [];
    for (const [string, volume] of ringing.strings) {
      if (event.chord !== ringing.chord || strings.includes(string)) {
        this.quiet(volume, when, 0.012);
        ringing.strings.delete(string);
      }
    }
    ringing.chord = event.chord;
    const gain = event.soft ? 0.17 : event.accent ? 0.32 : 0.25;
    event.pitches.forEach((pitch, i) => {
      const at = when + i * (event.soft ? 0.011 : 0.016);
      const volume = this.pluck(ctx, pitch, at, event.muted ? 0.2 : gain);
      if (event.muted) this.quiet(volume, at + 0.012, 0.014);
      else if (strings[i]) ringing.strings.set(strings[i], volume);
    });
  }

  /** One or more notes at the same time, the first of them the loudest. */
  private notes(ctx: AudioContext, event: PlayEvent, when: number) {
    event.pitches.forEach((pitch, i) => {
      const volume = this.pluck(ctx, pitch, when, i === 0 ? 0.6 : 0.3);
      if (event.muted) this.quiet(volume, when + 0.015, 0.016);
    });
  }

  stop() {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    if (!shared) return;
    const now = shared.currentTime;
    this.out?.gain.setTargetAtTime(0, now, 0.012);
    for (const { node } of this.sources) {
      try {
        node.stop(now + 0.08);
      } catch {
        // it had already stopped
      }
    }
    this.sources = [];
    this.out = null;
  }

  /** Plays bars first..last after a one-bar count-in, `rounds` times. Returns false if the browser has no sound. */
  play(request: PlayRequest): boolean {
    const ctx = audio();
    if (!ctx) return false;
    this.stop();
    const out = ctx.createGain();
    out.connect(ctx.destination);
    this.out = out;
    const start = ctx.currentTime + 0.12;
    const ringing: Ringing = { strings: new Map() };
    const cues = cuesOf(request);
    let next = cues.next();
    const waiting: Cue[] = [];
    let tick: Tick = { counting: true, bar: request.first ?? 0, beat: 0, note: -1, round: 0 };

    const handOver = () => {
      while (!next.done && start + next.value.at < ctx.currentTime + AHEAD) {
        const cue = next.value;
        // After a pause of the page some cues are late. Their time has passed, so they make no sound.
        const when = start + cue.at;
        if (when >= ctx.currentTime - 0.05) {
          if (cue.click) this.sources.push({ node: beep(ctx, out, 'square', cue.click === 'first' ? 1760 : 1175, when, 0.16, 0.06), until: when + 0.1 });
          if (cue.event?.strum) this.strum(ctx, cue.event, when, ringing);
          else if (cue.event) this.notes(ctx, cue.event, when);
        }
        waiting.push(cue);
        next = cues.next();
      }
    };

    handOver();
    this.onTick(tick);
    this.timer = window.setInterval(() => {
      handOver();
      const now = ctx.currentTime;
      this.sources = this.sources.filter((source) => source.until > now);
      let changed = false;
      while (waiting.length && start + waiting[0].at <= now) {
        tick = { ...tick, ...waiting.shift()!.tick };
        changed = true;
      }
      if (next.done && !waiting.length && now >= start + next.value + 0.4) {
        this.stop();
        this.onTick(null);
      } else if (changed) {
        this.onTick(tick);
      }
    }, 30);
    return true;
  }
}
