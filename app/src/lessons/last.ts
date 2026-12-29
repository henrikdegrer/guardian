// What the last page of a session says: what has grown, the parts of today, and the end of a stage. Only what the player
// counted, tapped or said, and never more than five lines.
import { bestOf, endedWhole, isFinished, lastOf, pairName, partOf, playedWhole, type Progress, type Score } from '../lib/progress';
import type { Course, Day } from './day';
import { HABIT, STAGES, drillKey, partName, road, type Block, type Part } from './plan';
import { songAt } from './songs';
import type { Step } from './types';

/** One line: what it is about, what happened, and at the right the number of the time before and the very first one. */
export interface Line {
  what: string;
  now?: string;
  before?: string;
  first?: string;
  /** A part of today: gone through, passed over, or not known. */
  went?: 'done' | 'skipped' | 'unknown';
}

/** A line of news also knows which song, pair or exercise it is about, so that the parts of today do not say it again. */
interface News extends Line { about: string }

const MOST = 5;
const DAY = 86_400_000;
/** So old has a first number to be before it says something about the way. */
const LONG_AGO = 21 * DAY;

/** The name of a pair of chords for the player: "C and G7", and at the piano how many notes and which hand. */
export function pairText(name: string): string {
  // Only the last word can be a hand. On the guitar a chord itself can have two words, such as "G wide".
  const [, pair, how] = /^(.*?)(?: ([lr][23]))?$/.exec(name)!;
  return pair.replace('–', ' and ') + (how ? `, ${how[1] === '2' ? 'two' : 'three'} notes, ${how[0] === 'l' ? 'left' : 'right'} hand` : '');
}

/** The first number with its month, "12 in September", when it is some weeks old and today's is higher. Not when the words `beside` it say the same number. */
export function firstWords(first: Score | undefined, today: number, now: number, beside = ''): string | undefined {
  if (!first || now - first.at < LONG_AGO || today <= first.n || beside.startsWith(`${first.n} `)) return undefined;
  const [day, year] = [new Date(first.at), new Date(now).getFullYear()];
  return `${first.n} in ${day.toLocaleDateString('en-GB', { month: 'long' })}${day.getFullYear() === year ? '' : ` ${day.getFullYear()}`}`;
}

/** What has grown since the start of the session, the best news first. */
export function grown(before: Progress, after: Progress, { instrument, steps, songs: all }: Course, now: number): News[] {
  const piano = instrument === 'piano';
  const news: News[] = [];
  // A step that was left out is no news, but one that was left out and has now passed its check is.
  for (const id of Object.keys(after.done)) if (isFinished(after, id) && !isFinished(before, id)) news.push({ about: `step ${id}`, what: steps.find((s) => s.id === id)?.title ?? id, now: after.done[id].how === 'check' ? 'You know this step already' : 'This step is finished' });
  // The speed of a song says more than how often it was played. It grows with the same strum only.
  const songs: News[] = [];
  for (const [id, song] of Object.entries(after.songs)) {
    const old = before.songs[id];
    if (old && song.at === old.at) continue;
    const speeds = Object.entries(after.tempos).filter(([key, list]) => key.startsWith(`song ${id} `) && list.at(-1)?.at !== before.tempos[key]?.at(-1)?.at);
    const [key, list] = speeds.sort(([, a], [, b]) => b[b.length - 1].at - a[a.length - 1].at)[0] ?? [];
    const last = key ? lastOf(before.tempos[key]) : null;
    // Last time it may have been played with another strum or another hand, at a speed that is not comparable.
    const other = Object.entries(before.tempos).some(([name, speeds]) => name.startsWith(`song ${id} `) && (speeds.at(-1)?.at ?? 0) > (before.tempos[key]?.at(-1)?.at ?? 0));
    const tempo = lastOf(list);
    // A step may have asked for a few bars only, and then the whole song still has its first time. The page of the song counts the
    // bars of such a part from 1. So one that begins later is told by how many bars it has.
    const [from, to] = / bars (\d+)-(\d+)/.exec(key ?? '')?.slice(1).map(Number) ?? [];
    const bars = from && (from === 1 ? `Bars 1 to ${to}` : `${to - from + 1} bars of it`);
    const part = partOf(key ?? '');
    const again = piano ? playedWhole(before).has(id) : endedWhole(before, 'guitar').has(id);
    const line: News = {
      about: `song ${id}`, what: all.find((s) => s.id === id)?.title ?? id,
      now: `${bars ? `${bars} without a stop` : piano && / hand l/.test(key ?? '') ? 'The left hand to the end' : part ? `The ${part.toLowerCase()} to the end` : again ? 'To the end' : 'To the end for the first time'}${tempo ? `, at ${tempo}` : ''}`,
      before: last === null ? undefined : `${last} ${other ? 'before' : 'last time'}`,
      first: key && tempo !== null ? firstWords(after.firsts.tempos[key], tempo, now, `${last} last time`) : undefined,
    };
    if (old) songs.push(line); else news.push(line);
  }
  for (const [pair, list] of Object.entries(after.changes)) {
    const old = before.changes[pair] ?? [];
    const fresh = list.filter((s) => !old.some((o) => o.at === s.at));
    if (!fresh.length) continue;
    const today = Math.max(...fresh.map((s) => s.n));
    const last = lastOf(old);
    const beside = last === null ? 'your first number' : today > (bestOf(old) ?? 0) ? 'your best so far' : `${last} last time`;
    news.push({ about: `pair ${pair}`, what: pairText(pair), now: `${today} changes in a minute`, before: beside, first: firstWords(after.firsts.changes[pair], today, now, beside) });
  }
  // At the piano some evenings have no song that went through. What worked in the exercise is good news then.
  const exercises = !piano ? [] : steps.flatMap((step) => step.drills.flatMap((drill, form): News[] => {
    const list = after.tempos[drillKey(step, form)];
    const old = before.tempos[drillKey(step, form)];
    const n = lastOf(list);
    if (n === null || n === 0 || list!.at(-1)!.at === old?.at(-1)?.at) return [];
    const last = lastOf(old);
    const words = drill.kind === 'copy' ? `${n} of ${drill.bits.length} bits by ear` : drill.kind === 'loop' ? `Five clean rounds at ${n}` : drill.kind === 'find' ? `${n} of 10 keys found`
      : drill.kind === 'echo' ? `${n} of ${drill.rhythms.length} rhythms sounded the same` : drill.kind === 'click' ? 'Together with the click' : drill.kind !== 'tries' ? '' : n === 5 ? 'All five tries worked' : n === 4 ? '3 or 4 of five tries worked' : '';
    return words ? [{ about: drillKey(step, form), what: drill.name, now: words, before: last === null || drill.kind === 'tries' || drill.kind === 'click' ? undefined : `${last} last time`, first: drill.kind === 'loop' ? firstWords(after.firsts.tempos[drillKey(step, form)], n, now, `${last} last time`) : undefined }] : [];
  }));
  return [...news, ...exercises, ...songs];
}

// ---------- the parts of today ----------

/**
 * What a part of the day is named by: the first kind of these that it has. The minutes beside it are not named. Beside a
 * mistake under "New today" that is the card of a rare chord, which comes just before its song.
 */
const NAMED: Record<Part, Block['kind'][]> = {
  ready: ['ready'], new: ['watch', 'card', 'check', 'enough', 'cold'], drill: ['drill', 'cold'], read: ['line'], hard: ['spot'], song: ['song', 'old'], other: ['other'], fun: ['liked', 'again'], end: [],
};
/** When there are more parts than lines, these give way first. */
const GIVE_WAY: Part[] = ['hard', 'read', 'other', 'ready', 'fun', 'new', 'drill', 'song'];

/** The name of a mistake inside a sentence. Without the words before it, it would read as if the app had seen the player do it. */
const inside = (name: string): string => (/^(?!A )[A-G](?:m|sus|add)?\d*\b/.test(name) ? name : name.charAt(0).toLowerCase() + name.slice(1)).replace(/[.]$/, '');

const listed = (names: string[]): string => { const [a, b, ...more] = [...new Set(names)]; return more.length ? `${a} and ${more.length + 1} more` : b ? `${a} and ${b}` : a ?? ''; };

/** What the parts of the day were, one line for each, by the names of the start page. `about` is what a line of news may have said already. */
function partsOf({ blocks, went }: Day, { instrument, steps, songs }: Course): (Line & { part: Part; about: string[] })[] {
  const title = (id: string | undefined) => songs.find((s) => s.id === id)?.title;
  const one = (block: Block, played: string[], what: string): { names: (string | undefined)[]; about: string[] } => {
    const step = 'step' in block ? steps.find((s) => s.id === block.step) : undefined;
    const drill = 'form' in block ? step?.drills[block.form] : undefined;
    switch (block.kind) {
      case 'ready': return { names: [instrument === 'piano' ? 'Sit well, and play one good sound' : 'Tune the six strings'], about: [] };
      case 'card': return { names: block.points.map((i) => step?.points[i]?.title), about: [] };
      case 'watch': { const { mistake = '' } = step?.mistakes[block.mistake] ?? {}; return { names: [what === HABIT ? mistake.replace(/[.]$/, '') : `${block.old ? HABIT : 'A common mistake'}: ${inside(mistake)}`], about: [] }; }
      case 'check': return { names: [block.leftOut ? 'A step you left out' : block.items ? 'One question' : 'Quick check'], about: [`step ${block.step}`] };
      case 'enough': return { names: ['Good enough to go on?'], about: [`step ${block.step}`] };
      case 'cold': case 'drill': case 'again': return { names: [drill?.name], about: [`drill ${block.step} ${block.form}`, ...(drill?.kind === 'changes' ? drill.pairs.map((pair) => `pair ${pairName(...pair, drill)}`) : [])] };
      case 'line': return { names: ['One line to read'], about: [] };
      case 'spot': case 'song': case 'other': { const id = step && songAt(step, block.nth)?.id; return { names: [title(id)], about: [`song ${id}`] }; }
      // Here the player chose. Without a song the page was there, and what was played on it nobody knows.
      case 'liked': case 'old': return { names: played.length ? played.map(title) : [block.kind === 'old' ? 'Songs you can play' : 'Play for yourself'], about: played.map((id) => `song ${id}`) };
      default: return { names: [], about: [] };
    }
  };
  return [...new Set(blocks.map(({ part }) => part))].flatMap((part) => {
    const mine = blocks.flatMap((block, i) => (block.part === part ? [{ block, how: went?.[i] }] : []));
    const kind = NAMED[part].find((k) => mine.some(({ block }) => block.kind === k));
    const named = mine.filter(({ block }) => block.kind === kind);
    const what = partName(part, mine.map(({ block }) => block));
    if (!named.length) return [];
    // One thing done is enough for the tick, and then the line names what was done.
    const done = named.filter(({ how }) => how?.done);
    const all = (done.length ? done : named).map(({ block, how }) => one(block, how?.songs ?? [], what));
    return [{ part, what, now: listed(all.flatMap(({ names }) => names.filter((name) => name !== undefined))), about: all.flatMap(({ about }) => about), went: done.length ? 'done' as const : named.some(({ how }) => !how) ? 'unknown' as const : 'skipped' as const }];
  });
}

/** The parts of today in so many lines, in their order. What a line of news has said already gives way before the others. */
export function partsToday(day: Day, course: Course, room = MOST, said: string[] = []): Line[] {
  let left = partsOf(day, course);
  const told = left.filter(({ about }) => about.length > 0 && about.every((one) => said.includes(one))).map(({ part }) => part);
  for (const part of [...GIVE_WAY.slice(0, 3), ...told, ...GIVE_WAY.slice(3)]) if (left.length > room) left = left.filter((one) => one.part !== part);
  return left.map(({ part: _, about: __, ...line }) => line);
}

// ---------- the end of a stage ----------

/**
 * The stage of the road that was finished in this session: all of its steps are finished now, none is left out, and the last
 * one was finished today. With it what the player can do now, taken from the steps that were worked through and not only
 * checked, and only where the player said so: a “Not yet” or an open question is not a “You can”.
 */
export function stageFinished(before: Progress, after: Progress, steps: Step[], now: number): { name: string; can: string[] } | null {
  const onRoad = road(steps, now, after);
  // A step that is worked on again was finished once before, and its first day says so.
  const was = (step: Step) => isFinished(before, step.id) || before.firsts.steps[step.id] !== undefined;
  return STAGES.flatMap(({ id, name }) => {
    const own = onRoad.filter((step) => step.stage === id);
    if (own.every(was) || !own.every((step) => isFinished(after, step.id))) return [];
    // A stage ends once. A winter step that came on the road only after its end does not end it a second time.
    const days = own.filter(was).map((step) => before.firsts.steps[step.id] ?? before.done[step.id].at);
    if (road(steps, Math.max(...days)).filter((step) => step.stage === id).every(was)) return [];
    const can = own.filter((step) => after.done[step.id].how === 'lesson' && !after.done[step.id].open && !after.gaps[step.id]);
    return [{ name, can: can.slice(-3).map((step) => step.goal) }];
  }).at(-1) ?? null;
}

// ---------- the page ----------

/** The title and the lines of the last page. */
export function lastPage(day: Day, after: Progress, course: Course, now: number): { title: string; lines: Line[] } {
  const stage = stageFinished(day.before, after, course.steps, now);
  const news = grown(day.before, after, course, now);
  const lines: Line[] = [...(stage?.can ?? []).map((what) => ({ what })), ...news.map(({ about: _, ...line }) => line)];
  const parts = lines.length < 2 ? partsToday(day, course, MOST - lines.length, news.map(({ about }) => about)) : [];
  return { title: stage ? `“${stage.name}” is finished` : 'That was today', lines: [...lines, ...parts].slice(0, MOST) };
}
