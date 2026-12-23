// The help for the fingers, always at the same place in the column: one chord shape, a piece of the neck with four frets,
// or five keys for each hand. It shows what is due now and gets the fingers ready for what comes.
import { useMemo } from 'react';
import { useSize } from '../kit/Sheet';
import { chordsNow } from '../kit/Helper';
import { ChordBox } from '../kit/Pictures';
import type { GuitarPiece, Sound } from '../kit/piece';
import type { Music } from '../kit/useMusic';
import { isBlack, midiOf, noteName, whiteOf } from './keys';

type Hand = 'r' | 'l';

/** `only`: the hand this part is about. */
export function Help({ music, only }: { music: Music; only?: Hand }) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const what = music.piece.instrument === 'piano' ? 'keys' : music.view === 'chords' ? 'chord' : 'neck';
  return (
    <div className="help" ref={ref}>
      {height > 60 && (what === 'chord' ? <ChordHelp music={music} height={height} /> : what === 'neck' ? <NeckHelp music={music} width={width} height={Math.min(236, height)} /> : <HandsHelp music={music} width={width} height={height} only={only} />)}
    </div>
  );
}

/** The chord that is due. In the last half of its last bar the next one is there already, so the fingers can leave in time. */
function ChordHelp({ music, height }: { music: Music; height: number }) {
  const { now, next, beatsLeft } = chordsNow(music);
  const short = (music.piece.harmony[music.bar]?.length ?? 1) > 1;
  const early = music.now && !music.now.counting && next && beatsLeft <= (short ? 1 : Math.floor(music.piece.beats / 2));
  const name = early ? next : now;
  return (
    <div className={`help-chord${early ? ' next' : ''}`}>
      <p><small>{early ? 'Next' : 'Now'}</small><b>{name}</b></p>
      <ChordBox name={name} title={false} size={Math.min(206, (height - 54) * 0.985)} />
    </div>
  );
}

/** Sounds of now and of what follows. When nothing plays, "now" is where the music starts. */
function due(music: Music, sounds: Sound[]): { now: Sound[]; next: Sound[]; beats: number } {
  const { piece, bar, now, loop } = music;
  const waiting = !now || now.counting;
  const at = waiting ? (bar === 0 && !loop ? -piece.lead : bar * piece.beats) : bar * piece.beats + now.count - 1;
  const first = music.sounds.find((s) => s.at >= at - 0.01);
  const current = waiting ? sounds.filter((s) => first && Math.abs(s.at - first.at) < 0.01) : sounds.filter((s) => now.lit.has(s.id));
  const last = current.length ? Math.max(...current.map((s) => s.at)) : at - 0.01;
  const end = loop ? (loop.b + 1) * piece.beats : Infinity;
  const follow = sounds.find((s) => s.at > last + 0.01 && s.at < end) ?? (loop ? sounds.find((s) => s.bar >= loop.a) : undefined);
  return { now: current, next: follow ? sounds.filter((s) => Math.abs(s.at - follow.at) < 0.01) : [], beats: follow ? follow.at - at : 99 };
}

// ---------- the neck, four frets of it ----------

function NeckHelp({ music, width, height }: { music: Music; width: number; height: number }) {
  const piece = music.piece as GuitarPiece;
  const arranged = piece.tab(music.level);
  const places = (list: Sound[]) => list.flatMap((s) => {
    const [bar, index] = s.id.slice(1).split(/-(?=\d+$)/).map(Number);
    return (bar < 0 ? arranged.pick : arranged.bars[bar])?.find((n) => n.index === index)?.pos ?? [];
  });
  /** The first of the four frets for every note, so that the picture moves as seldom as the hand. */
  const starts = useMemo(() => {
    const all = [arranged.pick, ...arranged.bars].flatMap((notes, i) => notes.map((n) => ({ key: `n${i - 1}-${n.index}`, frets: n.pos.map((p) => p[1]).filter((f) => f > 0) })));
    const open = all.every((n) => n.frets.every((f) => f <= 4));
    const out = new Map<string, number>();
    let start = 1;
    all.forEach((n, i) => {
      if (!open && n.frets.length && (Math.min(...n.frets) < start || Math.max(...n.frets) > start + 3)) {
        let [low, high] = [Math.min(...n.frets), Math.max(...n.frets)];
        for (const later of all.slice(i + 1)) {
          if (!later.frets.length) continue;
          const [l, h] = [Math.min(low, ...later.frets), Math.max(high, ...later.frets)];
          if (h - l > 3) break;
          [low, high] = [l, h];
        }
        start = low;
      }
      out.set(n.key, start);
    });
    return out;
  }, [arranged]);

  const { now, next } = due(music, music.sounds);
  const start = starts.get((now[0] ?? next[0])?.id ?? '') ?? 1;
  const nowAt = places(now);
  const nextAt = places(next).filter(([s, f]) => !nowAt.some(([t, g]) => s === t && f === g));
  const left = 38;
  const each = (width - left - 2) / 4;
  const gap = (height - 56) / 5;
  const y = (s: number) => 16 + (s - 1) * gap;
  const r = Math.min(17, gap * 0.48);
  const x = (fret: number) => (fret === 0 ? left - 21 : left + (fret - start + 0.5) * each);
  const shown = (list: number[][]) => list.filter(([, f]) => f === 0 || (f >= start && f < start + 4));
  return (
    <svg className="neck" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Where the fingers go on the neck">
      <rect className="wood" x={left} y={y(1) - 12} width={each * 4} height={gap * 5 + 24} rx="6" />
      {[1, 2, 3, 4].map((i) => <line key={i} className="wire" x1={left + i * each - 1} x2={left + i * each - 1} y1={y(1) - 11} y2={y(6) + 11} />)}
      {start === 1 && <rect className="nutbar" x={left - 5} y={y(1) - 12} width="7" height={gap * 5 + 24} rx="2" />}
      {[3, 5, 7, 9, 15].filter((f) => f >= start && f < start + 4).map((f) => <circle key={f} className="inlay" cx={x(f)} cy={(y(3) + y(4)) / 2} r="7" />)}
      {[1, 2, 3, 4, 5, 6].map((s) => <line key={s} className="wirestring" x1={left - 4} x2={width - 2} y1={y(s)} y2={y(s)} strokeWidth={0.9 + s * 0.42} />)}
      {[0, 1, 2, 3].map((i) => <text key={i} className="fretnum" x={left + (i + 0.5) * each} y={height - 2}>{start + i}</text>)}
      {[...shown(nextAt).map((p) => [...p, 0]), ...shown(nowAt).map((p) => [...p, 1])].map(([s, f, on]) => (
        <g key={`${s}-${f}-${on}`} className={on ? 'dot' : 'dot next'}><circle cx={x(f)} cy={y(s)} r={r} /><text x={x(f)} y={y(s) + r * 0.37} fontSize={r * 1.08}>{f}</text></g>
      ))}
    </svg>
  );
}

// ---------- five keys for each hand ----------

interface Lie { at: number; start: number }

/** Where a hand lies through the piece: the number of the lowest white key under it, from finger numbers where there are any. */
function liesOf(sounds: Sound[], hand: Hand): { lies: Lie[]; keys: number; numbered: boolean } {
  const list = sounds.filter((s) => s.hand === hand).map((s) => ({ at: s.at, low: whiteOf(Math.min(...s.pitches)), high: whiteOf(Math.max(...s.pitches)), finger: s.fingers?.[s.pitches.indexOf(Math.min(...s.pitches))] }));
  const keys = Math.max(5, ...list.map((n) => n.high - n.low + 1));
  const lies: Lie[] = [];
  let start: number | null = null;
  list.forEach((n, i) => {
    if (n.finger) start = hand === 'r' ? n.low - n.finger + 1 : n.low - (5 - n.finger);
    if (start === null || n.low < start || n.high >= start + keys) {
      let { low, high } = n;
      for (const later of list.slice(i + 1)) {
        const [l, h]: number[] = [Math.min(low, later.low), Math.max(high, later.high)];
        if (h - l >= keys) break;
        [low, high] = [l, h];
      }
      start = low;
    }
    lies.push({ at: n.at, start });
  });
  return { lies, keys, numbered: list.some((n) => n.finger) };
}

const HANDS = { r: 'Right hand', l: 'Left hand' };

function HandsHelp({ music, width, height, only }: { music: Music; width: number; height: number; only?: Hand }) {
  const { sounds, mute } = music;
  const lies = useMemo(() => ({ r: liesOf(sounds, 'r'), l: liesOf(sounds, 'l') }), [sounds]);
  const hands = (['r', 'l'] as const).filter((h) => lies[h].lies.length && (!only || h === only) && !mute[h]);
  const tall = Math.min(hands.length > 1 ? 118 : 150, (height - hands.length * 28 - (hands.length - 1) * 10) / Math.max(1, hands.length));
  return (
    <div className="help-hands">
      {hands.map((hand) => {
        const { now, next, beats } = due(music, sounds.filter((s) => s.hand === hand));
        const { keys, numbered } = lies[hand];
        const lieOf = (s?: Sound) => (s ? lies[hand].lies.filter((l) => l.at <= s.at + 0.01).at(-1)?.start : undefined);
        // A hand that has to move sees its new place one beat before.
        const start = (beats <= 1 && music.now && !music.now.counting ? lieOf(next[0]) : undefined) ?? lieOf(now[0]) ?? lieOf(next[0]) ?? lies[hand].lies[0].start;
        // What comes is shown when it is near, not many bars before.
        const soon = beats <= music.piece.beats + 0.01 ? next : [];
        const lit = new Map([...soon.flatMap((s) => s.pitches.map((m) => [m, 'soft'] as const)), ...now.flatMap((s) => s.pitches.map((m) => [m, 'on'] as const))]);
        return (
          <section key={hand}>
            <p className={hand}><b>{HANDS[hand]}</b><small>{noteName(midiOf(start))} to {noteName(midiOf(start + keys - 1))}</small></p>
            <HandKeys hand={hand} start={start} keys={keys} lit={lit} numbered={numbered && keys === 5} width={width} height={tall} />
          </section>
        );
      })}
    </div>
  );
}

function HandKeys({ hand, start, keys, lit, numbered, width, height }: { hand: Hand; start: number; keys: number; lit: ReadonlyMap<number, 'on' | 'soft'>; numbered: boolean; width: number; height: number }) {
  const w = width / keys;
  const whites = Array.from({ length: keys }, (_, i) => midiOf(start + i));
  const cls = (m: number) => (lit.has(m) ? ` on ${hand}${lit.get(m) === 'soft' ? ' soft' : ''}` : '');
  return (
    <svg className="keys" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Keys under the ${HANDS[hand].toLowerCase()}`}>
      {whites.map((m, i) => (
        <g key={m} className={`white${cls(m)}`}>
          <rect x={i * w + 1} y="0" width={w - 2} height={height - 1} rx="7" />
          <text className="finger" x={(i + 0.5) * w} y={height - 13} fontSize={Math.min(25, w * 0.56)}>{numbered ? (hand === 'r' ? i + 1 : 5 - i) : noteName(m)}</text>
        </g>
      ))}
      {whites.slice(1).map((m, i) => isBlack(m - 1) && <g key={m} className={`black${cls(m - 1)}`}><rect x={(i + 1) * w - w * 0.29} y="0" width={w * 0.58} height={height * 0.56} rx="4" /></g>)}
    </svg>
  );
}
