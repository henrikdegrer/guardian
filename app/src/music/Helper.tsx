// The instrument next to the music: what sounds now and what comes next, on the neck, as chord boxes or on the keys.
import { useMemo } from 'react';
import { secondChordAt } from '../lib/strum';
import { ChordBox, Keys, Neck, type Dot, type Lit } from './Pictures';
import { chordKeys, type GuitarPiece, type PianoPiece, type Sound } from './piece';
import type { Music } from './useMusic';

/** What sounds at this moment and what follows. When nothing plays, "now" is the start of the chosen bar. */
export function nowAndNext(music: Music): { now: Sound[]; next: Sound[] } {
  const { piece, bar, now } = music;
  const sounds = music.sounds.filter((s) => !s.hidden);
  const counting = !now || now.counting;
  const from = counting ? (bar === 0 && !music.loop ? -piece.lead : bar * piece.beats) : null;
  let current: Sound[];
  if (from !== null) {
    const first = sounds.find((s) => s.at >= from - 0.01);
    current = first ? sounds.filter((s) => Math.abs(s.at - first.at) < 0.01) : [];
  } else current = sounds.filter((s) => now!.lit.has(s.id));
  const last = current.length ? Math.max(...current.map((s) => s.at)) : (now?.bar ?? bar) * piece.beats + (now?.count ?? 1) - 1;
  const end = music.loop ? (music.loop.b + 1) * piece.beats : Infinity;
  const follow = sounds.find((s) => s.at > last + 0.01 && s.at < end) ?? (music.loop ? sounds.find((s) => s.bar >= music.loop!.a) : undefined);
  return { now: current, next: follow ? sounds.filter((s) => Math.abs(s.at - follow.at) < 0.01) : [] };
}

/** The chord that is due and the next different one, with the beats left until it comes. */
export function chordsNow(music: Music): { now: string; next: string | null; beatsLeft: number } {
  const { piece, bar, now, loop } = music;
  const beat = now && !now.counting ? now.count - 1 : 0;
  const list = piece.harmony.flatMap((chords, b) => chords.map((name, i) => ({ name, at: b * piece.beats + (i === 0 ? 0 : chords.length === 2 ? secondChordAt(piece.beats) : (i * piece.beats) / chords.length) })));
  const at = bar * piece.beats + beat;
  let i = 0;
  while (i + 1 < list.length && list[i + 1].at <= at) i++;
  const end = loop ? (loop.b + 1) * piece.beats : piece.bars * piece.beats;
  let k = i + 1;
  while (k < list.length && list[k].at < end && list[k].name === list[i].name) k++;
  if (k >= list.length || list[k].at >= end) {
    const back = loop ? list.find((c) => c.at >= loop.a * piece.beats) : undefined;
    return { now: list[i]?.name ?? '', next: back && back.name !== list[i]?.name ? back.name : null, beatsLeft: end - at };
  }
  return { now: list[i]?.name ?? '', next: list[k].name, beatsLeft: list[k].at - at };
}

/** All chords of a song in the order they come, with the one that is due lit and the next one marked. */
export function Shapes({ music, size = 104, className = '' }: { music: Music; size?: number; className?: string }) {
  const { piece } = music;
  const names = useMemo(() => [...new Set(piece.harmony.flat().filter(Boolean))], [piece]);
  const due = chordsNow(music);
  return (
    <div className={`shapes ${className}`}>
      {names.map((name) => <div key={name} className={`shape${name === due.now ? ' now' : ''}${name === due.next ? ' next' : ''}`}><ChordBox name={name} size={size} /></div>)}
    </div>
  );
}

/** Two large chord boxes: this one, and the one to get ready for. */
export function NowNext({ music, size = 150 }: { music: Music; size?: number }) {
  const due = chordsNow(music);
  return (
    <div className="nownext">
      <div className="shape now"><small>Now</small><ChordBox name={due.now} size={size} /></div>
      {due.next && <div className="shape next"><small>Next, in {due.beatsLeft} {due.beatsLeft === 1 ? 'beat' : 'beats'}</small><ChordBox name={due.next} size={size} /></div>}
    </div>
  );
}

export function NeckNow({ music, width, height }: { music: Music; width: number; height: number }) {
  const piece = music.piece as GuitarPiece;
  const { now, next } = nowAndNext(music);
  const arranged = piece.tab(music.level);
  const places = (list: Sound[], kind: Dot['kind']): Dot[] => list.flatMap((s) => {
    const [bar, index] = s.id.slice(1).split(/-(?=\d+$)/).map(Number);
    const note = (bar < 0 ? arranged.pick : arranged.bars[bar])?.find((n) => n.index === index);
    return (note?.pos ?? []).map(([string, fret]) => ({ string, fret, kind }));
  });
  const highest = Math.max(4, ...[...arranged.pick, ...arranged.bars.flat()].flatMap((n) => n.pos.map((p) => p[1])));
  const nowDots = places(now, 'now');
  const nextDots = places(next, 'next').filter((d) => !nowDots.some((n) => n.string === d.string && n.fret === d.fret));
  return <Neck width={width} height={height} frets={highest <= 5 ? 5 : highest <= 7 ? 7 : Math.min(12, highest)} dots={[...nextDots, ...nowDots]} />;
}

const WHITE = [0, 2, 4, 5, 7, 9, 11];
export function KeysNow({ music, width, height, octaves = 3 }: { music: Music; width: number; height: number; octaves?: number }) {
  const { sounds, view, piece } = music;
  const [from, to] = useMemo(() => {
    const all = sounds.flatMap((s) => s.pitches);
    let low = Math.min(...all);
    let high = Math.max(...all);
    // Whole octaves from a C or an F, so that the picture looks like the piano and does not move.
    while (![0, 5].includes(low % 12)) low--;
    high = Math.max(high, low + octaves * 12 - 1);
    while (!WHITE.includes(high % 12) || ![4, 11].includes(high % 12)) high++;
    return [low, high];
  }, [sounds, octaves]);
  const lit = new Map<number, Lit>();
  if (view === 'chords') {
    const chords = piece.harmony[music.bar] ?? [];
    const beat = music.now && !music.now.counting ? music.now.count - 1 : 0;
    const index = Math.min(chords.length - 1, Math.floor((beat * chords.length) / piece.beats));
    const keys = chords.length ? chordKeys(piece as PianoPiece, music.bar, index) : null;
    if (keys) { for (const m of keys.left) lit.set(m, { hand: 'l', soft: true }); if (music.level > 3) for (const m of keys.right) lit.set(m, { hand: 'r', soft: true }); }
    if (music.now) for (const s of sounds) if (music.now.lit.has(s.id)) for (const m of s.pitches) lit.set(m, { hand: s.hand ?? 'r' });
  } else {
    const { now, next } = nowAndNext(music);
    for (const s of next) for (const m of s.pitches) lit.set(m, { hand: s.hand ?? 'r', soft: true });
    for (const s of now) s.pitches.forEach((m, i) => lit.set(m, { hand: s.hand ?? 'r', finger: s.fingers?.[i] }));
  }
  return <Keys width={width} height={height} from={from} to={to} lit={lit} onKey={(m) => music.tapNotes([m])} />;
}

/** Whatever helps the hands for this music: the neck, two chord boxes or the keys. */
export function Helper({ music, width, height }: { music: Music; width: number; height: number }) {
  if (music.piece.instrument === 'piano') return <KeysNow music={music} width={width} height={height} />;
  if (music.view === 'chords') return <div className="helper-shapes" style={{ width, height }}><NowNext music={music} size={Math.min(190, height * 0.72)} /></div>;
  return <NeckNow music={music} width={width} height={height} />;
}
