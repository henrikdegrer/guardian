// The clock of this draft. The kit's band plays a piece from one bar to another in one tempo and has to start again for
// every change. Here the music is played bar by bar: which bar comes next, and how fast, is fixed only just before it
// begins. So the tempo can change and a part can go round while the music runs on. The tones are those of the kit's band.
import { Band, type Now } from '../kit/band';
import type { Instrument, Sound } from '../kit/piece';

/** What sounds, and the bar where this run of the music began for as long as nothing else has been played. */
export interface Moment extends Now { first: number | null }
/** What is played: the bars of a line from left to right. A sound without pitches only lights its sign. */
export interface Score { instrument: Instrument; beats: number; bars: number; sounds: Sound[] }
/** At the start of bar `from` the music goes on at bar `to`. */
export interface Turn { from: number; to: number }
export interface Begin { bar: number; /** Empty bars to count in. */ count: number; tempo: number; turn: Turn | null; mute: { l?: boolean; r?: boolean } }

/** One bar in time: when it begins on the clock of the sound, and how many seconds a beat lasts. */
interface Step { bar: number; at: number; beat: number; /** Bars left to count in; 0 in the music. */ left: number }
interface Send { at: number; beat: number; sound?: Sound; strong?: boolean }
interface Show { at: number; on?: string; off?: string; step?: Step; count?: number }

/** The first beat comes this long after the call. */
const LEAD_IN = 0.12;
/** Sounds are handed over this long before they are due. */
const AHEAD = 1.2;
/** A bar is fixed this long before it begins. */
const FIX = 0.45;
/** A strum is lit only while it passes the mark. */
const FLASH = 0.15;

export class Stage {
  onNow: (now: Moment | null) => void = () => {};
  private band = new Band();
  private ctx: AudioContext | null = null;
  private score: Score | null = null;
  private begin: Begin | null = null;
  private steps: Step[] = [];
  private sends: Send[] = [];
  private shows: Show[] = [];
  private lit = new Set<string>();
  private now: Moment | null = null;
  private ending = false;
  private timer = 0;
  private run = 0;
  /** The clock of the sound minus the clock of the page. The page's clock runs evenly, so the line does too. */
  private shift = 0;

  /** Starts the music. False when there is no sound. */
  async play(score: Score, begin: Begin): Promise<boolean> {
    this.stop();
    const mine = this.run;
    // The band says whether its tones are there. It plays nothing here.
    const ready = await this.band.play({ instrument: score.instrument, sounds: [], beats: 1, tempo: 60, from: 0, to: 0, lead: 0, countIn: false });
    if (mine !== this.run) return true; // stopped or started anew while the sound was loading
    this.band.stop();
    if (!ready) return false;
    await this.band.tap(score.instrument, []);
    if (mine !== this.run) return true;
    this.ctx = this.band['out']!.context as AudioContext;
    this.score = score;
    this.begin = begin;
    this.ending = false;
    this.shift = this.ctx.currentTime - performance.now() / 1000;
    const beat = 60 / begin.tempo;
    const zero = this.ctx.currentTime + LEAD_IN;
    for (let i = 0; i < begin.count; i++) this.put({ bar: begin.bar - begin.count + i, at: zero + i * score.beats * beat, beat, left: begin.count - i });
    if (!begin.count) this.put({ bar: begin.bar, at: zero, beat, left: 0 });
    this.now = { counting: begin.count > 0, count: 1, left: begin.count * score.beats, bar: begin.bar, round: 0, lit: new Set(), first: begin.bar };
    this.onNow(this.now);
    this.tick();
    this.timer = window.setInterval(() => this.tick(), 20);
    return true;
  }

  stop() {
    this.run++;
    this.clear();
    this.band.stop();
  }

  /** From the next bar on that is not fixed yet. */
  setTempo(tempo: number) { if (this.begin) this.begin.tempo = tempo; }

  /** The bar that is fixed as the last one, or the first bar of the music while it counts in. */
  heading(): number | null {
    const step = this.steps.at(-1);
    return !step ? null : step.left ? this.begin!.bar : step.bar;
  }

  /** The same music on another line: the bars that are fixed already get their new numbers. */
  change(score: Score, turn: Turn | null, renumber: (bar: number) => number) {
    if (!this.steps.length || !this.ctx || !this.begin) return;
    const was = this.begin.bar;
    const bar = renumber(was);
    this.score = score;
    this.begin = { ...this.begin, bar, turn };
    this.steps = this.steps.map((s) => ({ ...s, bar: s.left ? bar - (was - s.bar) : renumber(s.bar) }));
    const time = this.ctx.currentTime - this.late();
    if (this.ctx.currentTime < this.end() - 0.05) this.ending = false;
    // What is already on its way to the speaker is the same on both lines. Only the lights have other names.
    const lights = this.steps.flatMap((s) => this.lights(s)).sort((a, b) => a.at - b.at);
    this.shows = lights.filter((l) => l.at > time);
    this.lit.clear();
    for (const l of lights) if (l.at <= time) { if (l.on) this.lit.add(l.on); if (l.off) this.lit.delete(l.off); }
    const { counting, first, bar: sounding } = this.now!;
    this.now = { ...this.now!, bar: counting ? bar : renumber(sounding), first: first === null ? null : bar, lit: new Set(this.lit) };
    this.onNow(this.now);
  }

  /** Beats from the start of bar 1, exact to the moment; null when nothing plays. It waits one bar before the music until
      the last bar of the count begins. */
  position(): number | null {
    if (!this.steps.length || !this.ctx || !this.score) return null;
    const page = performance.now() / 1000;
    const off = this.ctx.currentTime - page - this.shift;
    this.shift += Math.abs(off) > 0.06 ? off : off * 0.05;
    const time = page + this.shift - this.late();
    let step = this.steps[0];
    for (const s of this.steps) if (s.at <= time) step = s;
    const { beats } = this.score;
    const passed = Math.max(0, Math.min(beats, (time - step.at) / step.beat));
    return step.left > 1 ? (step.bar + step.left - 1) * beats : step.bar * beats + passed;
  }

  tap(instrument: Instrument, pitches: number[]) { void this.band.tap(instrument, pitches); }

  /** Seconds until the speaker is heard: much with headphones without a cable. The eye follows the ear. */
  private late() { return (this.ctx as AudioContext & { outputLatency?: number }).outputLatency ?? 0; }

  private clear() {
    window.clearInterval(this.timer);
    this.steps = [];
    this.sends = [];
    this.shows = [];
    this.lit.clear();
  }

  private end() { const last = this.steps.at(-1)!; return last.at + this.score!.beats * last.beat; }

  private after(bar: number): number | null {
    const { turn } = this.begin!;
    const next = bar + 1;
    if (turn && next === turn.from) return turn.to;
    return next < this.score!.bars ? next : null;
  }

  /** The sounds of a bar. A pickup sounds in the last bar of the count. */
  private inside(step: Step): Sound[] { return step.left && step.bar !== -1 ? [] : this.score!.sounds.filter((s) => s.bar === step.bar); }

  private lights(step: Step): Show[] {
    const { beats } = this.score!;
    const time = (at: number) => step.at + (at - step.bar * beats) * step.beat;
    return [
      ...Array.from({ length: beats }, (_, i): Show => ({ at: step.at + i * step.beat, step, count: i + 1 })),
      ...this.inside(step).flatMap((s): Show[] => [{ at: time(s.at), on: s.id }, { at: time(s.at) + (s.strum ? FLASH : Math.max(0.12, s.beats * step.beat * 0.98)), off: s.id }]),
    ];
  }

  private put(step: Step) {
    const { beats } = this.score!;
    this.steps = [...this.steps.slice(-3), step];
    if (step.left) for (let i = 0; i < beats; i++) this.sends.push({ at: step.at + i * step.beat, beat: step.beat, strong: i === 0 });
    for (const sound of this.inside(step)) this.sends.push({ at: step.at + (sound.at - step.bar * beats) * step.beat, beat: step.beat, sound });
    this.sends.sort((a, b) => a.at - b.at);
    this.shows = [...this.shows, ...this.lights(step)].sort((a, b) => a.at - b.at);
  }

  private tick() {
    const { ctx, score, begin, band } = this;
    if (!ctx || !score || !begin || !this.steps.length) return;
    const time = ctx.currentTime;
    if (!this.ending && this.end() - time < FIX) {
      const bar = this.after(this.steps.at(-1)!.bar);
      if (bar === null) this.ending = true;
      else this.put({ bar, at: this.end(), beat: 60 / begin.tempo, left: 0 });
    }
    while (this.sends.length && this.sends[0].at < time + AHEAD) {
      const { at, beat, sound, strong } = this.sends.shift()!;
      if (at < time - 0.05) continue;
      if (strong !== undefined) band['click'](ctx, at, strong);
      else if (sound && !(sound.hand && begin.mute[sound.hand])) {
        if (score.instrument === 'piano') band['piano'](ctx, sound, at, beat);
        else band['guitar'](ctx, sound, at, beat);
      }
    }
    let changed = false;
    while (this.shows.length && this.shows[0].at <= time - this.late() + 0.005) {
      const { on, off, step, count } = this.shows.shift()!;
      if (on) this.lit.add(on);
      if (off) this.lit.delete(off);
      if (step && count) {
        const bar = step.left ? begin.bar : step.bar;
        this.now = { ...this.now!, counting: step.left > 0, count, left: step.left ? step.left * score.beats - count + 1 : 0, bar, first: this.now!.first === bar ? bar : null };
      }
      changed = true;
    }
    if (changed) { this.now = { ...this.now!, lit: new Set(this.lit) }; this.onNow(this.now); }
    if (this.ending && time > this.end() + 0.35) this.finish();
  }

  /** The last tone rings out by itself. */
  private finish() {
    this.clear();
    this.band['out']?.gain.setTargetAtTime(0, this.ctx!.currentTime + 0.3, 0.3);
    this.band = new Band();
    this.onNow(null);
  }
}
