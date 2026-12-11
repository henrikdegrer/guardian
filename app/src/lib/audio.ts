// Sound: a plucked-string tone made in the browser, a count-in click, and a schedule that
// tells the screen which bar and note is sounding.
import type { PlayEvent } from './engine';

export interface Tick {
  /** True during the count-in, before the first note. */
  counting: boolean;
  /** The bar that sounds; -1 is the pickup before bar 1. */
  bar: number;
  note: number;
  round: number;
}

export interface PlayRequest {
  beats: number;
  tempo: number;
  events: PlayEvent[][];
  pickEvents: PlayEvent[];
  pickBeats: number;
  first: number;
  last: number;
  rounds: number;
}

type AudioContextClass = typeof AudioContext;

export class Player {
  /** Called when the sounding note changes, and with null when the music stops. */
  onTick: (tick: Tick | null) => void = () => {};

  private ctx: AudioContext | null = null;
  private tones = new Map<number, AudioBuffer>();
  private sources: AudioScheduledSourceNode[] = [];
  private timer: number | null = null;

  private audio(): AudioContext | null {
    if (!this.ctx) {
      const Ctor: AudioContextClass | undefined =
        window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioContextClass }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  /** A plucked-string tone (Karplus-Strong), made once per pitch. */
  private tone(ctx: AudioContext, midi: number): AudioBuffer {
    const cached = this.tones.get(midi);
    if (cached) return cached;
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * 2.2);
    const buffer = ctx.createBuffer(1, length, rate);
    const out = buffer.getChannelData(0);
    const period = Math.max(2, Math.round(rate / (440 * Math.pow(2, (midi - 69) / 12))));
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
    this.tones.set(midi, buffer);
    return buffer;
  }

  private pluck(ctx: AudioContext, midi: number, when: number, gain: number) {
    const source = ctx.createBufferSource();
    source.buffer = this.tone(ctx, midi);
    const volume = ctx.createGain();
    volume.gain.value = gain;
    source.connect(volume).connect(ctx.destination);
    source.start(when);
    this.sources.push(source);
  }

  private click(ctx: AudioContext, when: number, accent: boolean) {
    const osc = ctx.createOscillator();
    const volume = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = accent ? 1760 : 1175;
    volume.gain.setValueAtTime(0.0001, when);
    volume.gain.exponentialRampToValueAtTime(0.16, when + 0.003);
    volume.gain.exponentialRampToValueAtTime(0.0001, when + 0.06);
    osc.connect(volume).connect(ctx.destination);
    osc.start(when);
    osc.stop(when + 0.08);
    this.sources.push(osc);
  }

  stop() {
    for (const source of this.sources) {
      try {
        source.stop();
      } catch {
        // it had already stopped
      }
    }
    this.sources = [];
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  /** Plays bars first..last after a one-bar count-in, `rounds` times. Returns false if the browser has no sound. */
  play(request: PlayRequest): boolean {
    const ctx = this.audio();
    if (!ctx) return false;
    this.stop();
    const beat = 60 / request.tempo;
    const start = ctx.currentTime + 0.12;
    for (let i = 0; i < request.beats; i++) this.click(ctx, start + i * beat, i === 0);
    const timeline: { at: number; bar: number; note: number; round: number }[] = [];
    let t = start + request.beats * beat;
    // From the start, a pickup sounds during the last beats of the count-in.
    if (request.first === 0) {
      for (const event of request.pickEvents) {
        const at = t + (event.at - request.pickBeats) * beat;
        event.pitches.forEach((pitch) => this.pluck(ctx, pitch, at, 0.6));
        timeline.push({ at, bar: -1, note: event.note, round: 0 });
      }
    }
    for (let round = 0; round < request.rounds; round++) {
      for (let bar = request.first; bar <= request.last; bar++) {
        for (const event of request.events[bar] ?? []) {
          const at = t + event.at * beat;
          event.pitches.forEach((pitch, i) => {
            if (event.strum) this.pluck(ctx, pitch, at + i * 0.018, event.accent ? 0.32 : 0.22);
            else this.pluck(ctx, pitch, at, i === 0 ? 0.6 : 0.3);
          });
          timeline.push({ at, bar, note: event.note, round });
        }
        t += request.beats * beat;
      }
    }
    const end = t + 0.4;
    let lastKey = '';
    this.onTick({ counting: true, bar: request.first, note: -1, round: 0 });
    this.timer = window.setInterval(() => {
      const now = ctx.currentTime;
      if (now >= end) {
        this.stop();
        this.onTick(null);
        return;
      }
      let current: (typeof timeline)[number] | null = null;
      for (let i = 0; i < timeline.length && timeline[i].at <= now; i++) current = timeline[i];
      const key = current ? `${current.round}:${current.bar}:${current.note}` : 'count';
      if (key !== lastKey) {
        lastKey = key;
        if (current) this.onTick({ counting: false, bar: current.bar, note: current.note, round: current.round });
      }
    }, 30);
    return true;
  }
}
