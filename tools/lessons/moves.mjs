// Makes the movements of the drawings that come as a pair:  node tools/lessons/moves.mjs [names] [--tell]
//
// A pair is two drawings, <name>-bad.svg and <name>-good.svg. The app shows them as ONE drawing that moves from the wrong
// way to the right way (app/src/lessons/views/Moving.tsx). For that it needs to know of every pair
//   what stands still        the same in both drawings: it is never touched, so not a pixel of it flickers,
//   what belongs to a way    only in one of them: it dissolves, the right way over the wrong way; the words and arrows
//                            of the wrong way leave first and those of the right way come last, so they never lie on each other,
//   what glides              the same thing in both with other numbers: its numbers run from one to the other,
//   the pictures in between  only for drawings that a program makes (art.mjs): the same body in the poses between.
// This file finds that out by comparing the two drawings as trees, and writes it to app/src/art/moves/<name>.json.
// Nothing is invented here: a hand that was drawn twice is never bent from one drawing into the other.
//
// Run it after a pair was added or changed, by hand or by art.mjs. Running it again changes nothing.
// A drawing this tool cannot read stops only its own pair: the tool says in one sentence what it met and where, makes the
// other pairs, leaves the movement of that pair as it was, and ends with code 1. (ART=<folder> reads the drawings from
// another folder than app/src/art: the road test uses it to try a broken pair.)
// What may glide is decided by rules (see `glides`), and tools/lessons/moves.json can say otherwise for one pair after a
// look at its film strip (tools/lessons/strips.cjs). --tell prints what was found.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const ART = process.env.ART ? resolve(process.env.ART) : join(HERE, '../../app/src/art');
export const BETWEEN = join(ART, 'between');
export const MOVES = join(ART, 'moves');
/** What a look at the film strips decided, pair by pair. */
const CHOICES = JSON.parse(readFileSync(join(HERE, 'moves.json'), 'utf8'));

// ---- Reading a drawing ----

/** Something in a drawing that this tool does not understand. The sentence is for the one who made the drawing. */
export class Stop extends Error {}

const SHAPES = ['path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon', 'text'];
const TAGS = new Set(['svg', 'g', 'defs', 'clipPath', ...SHAPES]);
/** Attributes whose value is made of numbers, so that it can run from one value to another. */
const NUMBERS = new Set(['d', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'width', 'height', 'points', 'transform']);
const KNOWN = new Set([...NUMBERS, 'class', 'fill', 'stroke', 'opacity', 'fill-opacity', 'stroke-opacity', 'stroke-width', 'stroke-linecap', 'stroke-linejoin',
  'stroke-dasharray', 'stroke-dashoffset', 'stroke-miterlimit', 'fill-rule', 'clip-rule', 'font-family', 'font-size', 'font-weight', 'font-style', 'text-anchor',
  'letter-spacing', 'clip-path', 'id']);
const ROOT = new Set(['xmlns', 'viewBox', 'role', 'aria-label', 'font-family', 'stroke-linecap', 'stroke-linejoin', 'fill', 'stroke']);

/** A drawing as a tree of { tag, attrs: [[name, value]], kids } and, inside a text, { text }. Stops at what it does not know. */
export function parse(svg, where, more = []) {
  const stop = (text) => { throw new Stop(`${where}: ${text}`); };
  const top = { tag: '', attrs: [], kids: [] };
  const open = [top];
  let at = 0;
  for (const m of svg.matchAll(/<!--[\s\S]*?-->|<\/([\w:-]+)\s*>|<([\w:-]+)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>|[^<]+/g)) {
    if (m.index !== at) break;
    at += m[0].length;
    const [all, closes, tag, attrs, alone] = m;
    const inside = open.at(-1);
    if (all.startsWith('<!--')) continue;
    if (closes) {
      if (inside.tag !== closes) stop(`</${closes}> closes <${inside.tag}>`);
      open.pop();
    } else if (tag) {
      if (!TAGS.has(tag)) stop(`<${tag}> is a kind of element this tool does not know`);
      if (inside.tag === 'text') stop('an element inside a text is not understood');
      if (tag === 'svg' && inside !== top) stop(`an <svg> inside <${inside.tag}> is not understood: a drawing is one <svg> around everything`);
      const node = { tag, attrs: [...attrs.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, name, value]) => [name, value]), kids: [] };
      for (const [name, value] of node.attrs) {
        if (!(tag === 'svg' ? ROOT : KNOWN).has(name) && !more.includes(name)) stop(`<${tag}> has the attribute ${name}, which this tool does not know`);
        if ((name === 'fill' || name === 'stroke') && value !== 'none') stop(`${name}="${value}" is a colour of its own: run node tools/lessons/paint.mjs`);
        if (name === 'id' && tag !== 'clipPath') stop(`<${tag}> has an id, only a clipPath may have one`);
        if (name === 'clip-path' && !/^url\(#[\w-]+\)$/.test(value)) stop(`clip-path="${value}" is not understood`);
      }
      inside.kids.push(node);
      if (!alone) open.push(node);
    } else if (inside.tag === 'text') inside.kids.push({ text: all });
    else if (all.trim()) stop(`words outside a text: "${all.trim().slice(0, 30)}"`);
  }
  if (at !== svg.length) stop(`cannot read "${svg.slice(at, at + 40)}"`);
  if (open.length !== 1) stop(`<${open.at(-1).tag}> is never closed`);
  if (top.kids.length !== 1 || top.kids[0].tag !== 'svg') stop('a drawing is one <svg>');
  return top.kids[0];
}

const attrOf = (node, name) => node.attrs.find(([k]) => k === name)?.[1];
/** An element as it is written into a page. */
export const write = (node) => (node.text !== undefined ? node.text
  : `<${node.tag}${node.attrs.map(([k, v]) => ` ${k}="${v}"`).join('')}${node.kids.length ? `>${node.kids.map(write).join('')}</${node.tag}>` : '/>'}`);

/**
 * Takes the clip paths out of a drawing and gives every element a key: two elements with the same key look the same.
 * A clip path counts by its shape, not by its name, so the same cut in both drawings is the same.
 * Returns the root with its kids (without definitions) and the clip paths by name.
 */
function digest(root, where) {
  const clips = new Map();
  const take = (node) => {
    node.kids = node.kids.filter((kid) => {
      if (kid.tag === 'clipPath') {
        const id = attrOf(kid, 'id');
        if (!id) throw new Stop(`${where}: a clipPath without an id`);
        if (kid.kids.some((k) => !SHAPES.includes(k.tag))) throw new Stop(`${where}: the clipPath ${id} holds something else than shapes`);
        clips.set(id, kid);
        return false;
      }
      if (kid.tag === 'defs') { take(kid); if (kid.kids.length) throw new Stop(`${where}: <defs> holds <${kid.kids[0].tag}>, only clip paths are understood there`); return false; }
      if (kid.kids) take(kid);
      return true;
    });
  };
  take(root);
  const shape = (node) => (node.text !== undefined ? `"${node.text}"` : `<${node.tag} ${node.attrs.filter(([k]) => k !== 'id').map(([k, v]) => `${k}=${v}`).sort().join(' ')}>${node.kids.map(shape).join('')}`);
  const cut = new Map([...clips].map(([id, node]) => [id, shape(node)]));
  const sign = (node) => {
    if (node.text !== undefined) { node.key = `"${node.text}"`; node.size = 0; return; }
    node.kids.forEach(sign);
    const words = node.attrs.map(([k, v]) => {
      if (k !== 'clip-path') return `${k}=${v}`;
      const id = v.slice(5, -1);
      if (!cut.has(id)) throw new Stop(`${where}: there is no clip path ${id}`);
      return `clip-path=${cut.get(id)}`;
    }).sort().join(' ');
    node.shell = `<${node.tag} ${words}>`;
    node.key = node.shell + node.kids.map((k) => k.key).join('') + `</${node.tag}>`;
    node.size = 1 + node.kids.reduce((sum, k) => sum + k.size, 0);
  };
  root.kids.forEach(sign);
  return { root, clips };
}

/**
 * The elements that are painted, in their order, each with the groups it stands in. For comparing a state of a movement
 * with a drawing: `state` says that the text is what the player has on the page (see markup in app/src/lessons/moving.ts),
 * where a part that is not shown has display="none" and the parts that change carry the mark data-m.
 */
export function painted(svg, where, state = false) {
  const tree = parse(svg, where, state ? ['data-m', 'data-mix', 'display'] : []);
  const hidden = (node) => node.attrs?.some(([k, v]) => k === 'display' && v === 'none');
  const clean = (node) => {
    if (!node.attrs) return;
    node.attrs = node.attrs.filter(([k]) => k !== 'data-m' && k !== 'data-mix');
    node.kids = node.kids.filter((kid) => !hidden(kid));
    node.kids.forEach(clean);
  };
  if (state) clean(tree);
  const { root } = digest(tree, where);
  const out = [];
  const walk = (node, around) => {
    if (node.tag === 'g') { const here = node.shell === '<g >' ? around : [...around, node.shell]; node.kids.forEach((kid) => walk(kid, here)); } else out.push([...around, node.key].join(''));
  };
  root.kids.forEach((kid) => walk(kid, []));
  return out;
}

// ---- Comparing ----

/** The longest row of things that two lists share, with a weight for each match. Gives pairs of places. */
function shared(a, b, weight) {
  const [n, m] = [a.length, b.length];
  const w = a.map((x) => b.map((y) => weight(x, y)));
  const best = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) best[i][j] = Math.max(best[i + 1][j], best[i][j + 1], w[i][j] > 0 ? w[i][j] + best[i + 1][j + 1] : 0);
  const pairs = [];
  for (let i = 0, j = 0; i < n && j < m;) {
    if (w[i][j] > 0 && best[i][j] === w[i][j] + best[i + 1][j + 1]) pairs.push([i++, j++]);
    else if (best[i][j] === best[i + 1][j]) i++;
    else j++;
  }
  return { pairs, total: best[0][0] };
}

/**
 * A group that is cut out or made faint is one thing: its kids are painted together first, and then the whole is cut or
 * made faint. Taken apart it would look different where its kids lie over each other, so it stays whole: still, or changing.
 */
const WHOLE = ['opacity', 'clip-path'];
const opens = (node) => node.tag === 'g' && !node.attrs.some(([name]) => WHOLE.includes(name));

const alike = new Map();
/** How much two elements have in common: all of it, or as two groups of the same kind what is the same inside them. */
function common(a, b) {
  if (a.key === b.key) return a.size + 1;
  if (!opens(a) || !opens(b) || a.shell !== b.shell) return 0;
  const id = `${a.key}\n${b.key}`;
  if (!alike.has(id)) alike.set(id, 0.001 + shared(a.kids, b.kids, common).total);
  return alike.get(id);
}

// A number as it stands in a path, and what is between the numbers.
const NUMBER = /[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi;
const numbersOf = (text) => (text.match(NUMBER) ?? []).map(Number);
const frameOf = (text) => text.replace(NUMBER, '#').replace(/\s+/g, ' ').replace(/ ?# ?/g, '#');

/** What two elements must share to be the same thing with other numbers: the kind, everything that is not a number, and for a path its commands. */
function skeleton(node) {
  if (node.text !== undefined) return node.key;
  if (node.tag === 'g') return `<g ${node.attrs.map(([k, v]) => (k === 'transform' ? `${k}=${frameOf(v)}` : `${k}=${v}`)).sort().join(' ')}>${node.kids.map((k) => k.key).join('')}`;
  return `<${node.tag} ${node.attrs.map(([k, v]) => (NUMBERS.has(k) ? `${k}=${frameOf(v)}` : `${k}=${v}`)).sort().join(' ')}>${node.kids.map((k) => k.key).join('')}`;
}

/** The points a path runs through and steers by, as places in the drawing. Nothing for a path with an arc. */
function pointsOf(d) {
  const out = [];
  let [x, y, sx, sy] = [0, 0, 0, 0];
  for (const [, c, rest] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    const n = numbersOf(rest);
    const rel = c === c.toLowerCase();
    const C = c.toUpperCase();
    const per = { M: 2, L: 2, T: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, Z: 0 }[C];
    if (per === undefined || (per ? n.length % per || !n.length : n.length)) return null;
    if (C === 'Z') { [x, y] = [sx, sy]; continue; }
    for (let i = 0; i < n.length; i += per) {
      if (C === 'H') x = rel ? x + n[i] : n[i];
      else if (C === 'V') y = rel ? y + n[i] : n[i];
      else {
        // All points of one step are counted from where it begins.
        const [bx, by] = rel ? [x, y] : [0, 0];
        for (let k = 0; k < per; k += 2) out.push([bx + n[i + k], by + n[i + k + 1]]);
        [x, y] = [bx + n[i + per - 2], by + n[i + per - 1]];
        if (C === 'M' && i === 0) [sx, sy] = [x, y];
        continue;
      }
      out.push([x, y]);
    }
  }
  return out;
}

/** Is the second path the first one moved as a whole? Then by how much, [dx, dy]. Numbers are written to a tenth, so a little slack. */
function shift(a, b) {
  const [pa, pb] = [pointsOf(a), pointsOf(b)];
  if (!pa || !pb || pa.length !== pb.length || !pa.length) return null;
  const by = [0, 1].map((k) => pa.reduce((sum, p, i) => sum + pb[i][k] - p[k], 0) / pa.length);
  return pa.every((p, i) => Math.hypot(pb[i][0] - p[0] - by[0], pb[i][1] - p[1] - by[1]) < 0.75) ? by : null;
}

/** How far the second path is from the first one moved as a whole, as a share of its size: 0 is the same shape, 1 another one. */
function strain(a, b) {
  const [pa, pb] = [pointsOf(a), pointsOf(b)];
  if (!pa || !pb || pa.length !== pb.length || !pa.length) return 1;
  const by = [0, 1].map((k) => pa.reduce((sum, p, i) => sum + pb[i][k] - p[k], 0) / pa.length);
  const [xs, ys] = [pa.map((p) => p[0]), pa.map((p) => p[1])];
  const size = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) || 1;
  return Math.max(...pa.map((p, i) => Math.hypot(pb[i][0] - p[0] - by[0], pb[i][1] - p[1] - by[1]))) / size;
}

// ---- What may glide ----

const classesOf = (node) => (node.attrs ? (attrOf(node, 'class') ?? '').split(' ').filter(Boolean) : []);
/**
 * Arrows, rings and words that belong to one way, the dark rim round them, and dashed lines that show a level or where
 * something should be. They come and go with their way and never glide.
 */
const isMark = (node) => node.tag === 'text' || classesOf(node).some((c) => /^[fs]-(good|bad|dark|mark|mark-edge)$/.test(c))
  || (classesOf(node).includes('s-metal-dark') && attrOf(node, 'stroke-dasharray') !== undefined)
  || (node.tag === 'g' && node.kids.length > 0 && node.kids.every(isMark));

/**
 * Is the second element the first one with other numbers? Returns how: 'moved' (the same shape in another place), 'turned'
 * (the same group, placed otherwise), 'shape' (the same commands, and still mostly the same form), or nothing.
 * Words and marks never glide. A path with an arc does not either: an arc has flags between its numbers.
 */
function same(a, b) {
  if (a.text !== undefined || b.text !== undefined || isMark(a) || skeleton(a) !== skeleton(b)) return '';
  if (a.tag === 'g') return 'turned';
  const moving = a.attrs.filter(([k, v]) => NUMBERS.has(k) && v !== attrOf(b, k)).map(([k, v]) => [k, v, attrOf(b, k)]);
  if (moving.some(([k, v]) => k === 'd' && !pointsOf(v))) return '';
  if (moving.every(([k, v, w]) => (k === 'd' ? shift(v, w) : ['cx', 'cy', 'x', 'y'].includes(k)))) return 'moved';
  // A hand or a finger that was drawn anew is another drawing: it is never bent from one into the other.
  if (classesOf(a).some((c) => /^[fs]-(skin|nail)/.test(c))) return '';
  return moving.every(([k, v, w]) => k !== 'd' || strain(v, w) <= 0.3) ? 'shape' : '';
}

/**
 * Which things glide in a row of elements that differ: pairs of places. The rule: every element that is not a mark must
 * have its partner, or nothing glides there. So a finger that was drawn anew is never moved by half, with its nail
 * sliding and its outline dissolving. `choice` is what tools/lessons/moves.json says about this pair:
 *   "never": ["f-pick"] or true    these classes, or everything, dissolve,
 *   "also": ["f-pick"]             these classes glide on their own, whatever is around them.
 */
function gliding(bad, good, choice) {
  const named = (list, node) => list === true || classesOf(node).some((c) => (list ?? []).includes(c));
  const may = (a, b) => (same(a, b) && !named(choice.never, a) ? 1 : 0);
  const all = shared(bad, good, may).pairs;
  const whole = bad.every((node, i) => isMark(node) || all.some(([x]) => x === i)) && good.every((node, j) => isMark(node) || all.some(([, y]) => y === j));
  return whole ? all : all.filter(([i]) => named(choice.also, bad[i]) && choice.also !== true);
}

/**
 * Joins the kids of two elements into parts, in the order in which they are painted.
 * A part is { still: node }, { bad: node }, { good: node }, { badMark: node }, { goodMark: node }, { glide: [node, node] }
 * or { g: attrs, parts }.
 */
function joined(bad, good, choice) {
  const parts = [];
  const between = (b, g) => {
    let [i, j] = [0, 0];
    for (const [pi, pj] of [...gliding(b, g, choice), [b.length, g.length]]) {
      for (const node of b.slice(i, pi)) parts.push(isMark(node) ? { badMark: node } : { bad: node });
      for (const node of g.slice(j, pj)) parts.push(isMark(node) ? { goodMark: node } : { good: node });
      if (pi < b.length) parts.push({ glide: [b[pi], g[pj]], how: same(b[pi], g[pj]) });
      [i, j] = [pi + 1, pj + 1];
    }
  };
  const { pairs } = shared(bad, good, common);
  let [i, j] = [0, 0];
  for (const [pi, pj] of [...pairs, [bad.length, good.length]]) {
    between(bad.slice(i, pi), good.slice(j, pj));
    if (pi < bad.length) parts.push(bad[pi].key === good[pj].key ? { still: bad[pi] } : { g: bad[pi].attrs, parts: joined(bad[pi].kids, good[pj].kids, choice) });
    [i, j] = [pi + 1, pj + 1];
  }
  return parts;
}

// ---- A body that moves: the pictures in between ----

/** What a drawing has more than the bare pose of its body: its marks. The pose must be in the drawing, piece by piece. */
function marksOf(drawing, bare, where) {
  const { pairs } = shared(drawing, bare, (a, b) => (a.key === b.key ? 1 : 0));
  if (pairs.length !== bare.length) throw new Stop(`${where}: the pictures in between do not belong to this drawing: run node tools/lessons/art.mjs ${where.replace(/-(good|bad)$/, '')}`);
  return new Set(drawing.filter((_, i) => !pairs.some(([x]) => x === i)));
}

/**
 * Joins many pictures of the same thing, [wrong, between ..., right]. What is the same in all of them stands still; between
 * that, every picture has its own row of elements: { frames: [nodes of the first, of the second, ...] }.
 * marks: elements of the first and of the last picture that are no part of the body. They become { badMark } and { goodMark }.
 */
function framed(lists, marks, where) {
  let rows = lists[0].map((node, i) => ({ nodes: [node], at: [i] }));
  for (let k = 1; k < lists.length; k++) {
    const { pairs } = shared(rows.map((row) => row.nodes[0]), lists[k], common);
    rows = pairs.map(([i, j]) => ({ nodes: [...rows[i].nodes, lists[k][j]], at: [...rows[i].at, j] }));
  }
  const parts = [];
  const from = lists.map(() => 0);
  for (const row of [...rows, { at: lists.map((list) => list.length) }]) {
    const runs = lists.map((list, k) => list.slice(from[k], row.at[k]));
    // Marks stand before or after the body, never inside it.
    const split = (run) => {
      const first = run.findIndex((node) => !marks.has(node));
      const last = run.findLastIndex((node) => !marks.has(node));
      if (first < 0) return [run, [], []];
      if (run.slice(first, last + 1).some((node) => marks.has(node))) throw new Stop(`${where}: a mark is painted in the middle of what moves; paint it before or after`);
      return [run.slice(0, first), run.slice(first, last + 1), run.slice(last + 1)];
    };
    const [b, g] = [split(runs[0]), split(runs.at(-1))];
    for (const node of b[0]) parts.push({ badMark: node });
    for (const node of g[0]) parts.push({ goodMark: node });
    const frames = [b[1], ...runs.slice(1, -1), g[1]];
    if (frames.some((run) => run.length)) parts.push({ frames });
    for (const node of b[2]) parts.push({ badMark: node });
    for (const node of g[2]) parts.push({ goodMark: node });
    if (!row.nodes) break;
    if (row.nodes.every((node) => node.key === row.nodes[0].key)) parts.push({ still: row.nodes[0] });
    else parts.push({ g: row.nodes[0].attrs, parts: framed(row.nodes.map((node) => node.kids), marks, where) });
    row.at.forEach((at, k) => { from[k] = at + 1; });
  }
  return parts;
}

// ---- Writing ----

const KINDS = ['still', 'bad', 'good', 'badMark', 'goodMark'];
/** The parts as they stand in the file: rows of the same kind become one, and elements become markup. */
function written(parts) {
  const out = [];
  for (const part of parts) {
    const last = out.at(-1);
    const kind = KINDS.find((k) => part[k]);
    if (kind && last?.[kind] !== undefined && Object.keys(last).length === 1) last[kind] += write(part[kind]);
    else if (kind) out.push({ [kind]: write(part[kind]) });
    else if (part.frames) out.push({ frames: part.frames.map((run) => run.map(write).join('')) });
    else if (part.g) out.push({ g: Object.fromEntries(part.g), parts: written(part.parts) });
    else {
      const [a, b] = part.glide;
      out.push({ glide: { tag: a.tag, attrs: Object.fromEntries(a.attrs), to: Object.fromEntries(b.attrs.filter(([k, v]) => attrOf(a, k) !== v && k !== 'clip-path')), ...(a.kids.length ? { inner: a.kids.map(write).join('') } : {}) } });
    }
  }
  return out;
}

const counted = (parts, sums = { still: 0, bad: 0, good: 0, badMark: 0, goodMark: 0, glide: [], frames: 0 }) => {
  for (const part of parts) {
    if (part.g) counted(part.parts, sums);
    else if (part.glide) sums.glide.push(`${part.how} ${part.glide[0].tag === 'g' ? 'group' : classesOf(part.glide[0]).join('.') || part.glide[0].tag}`);
    else if (part.frames) sums.frames += Math.max(...part.frames.map((run) => run.length));
    else for (const kind of KINDS) if (part[kind]) sums[kind] += part[kind].size;
  }
  return sums;
};

/** The names of the pairs, in the order of the alphabet. */
export const pairs = () => readdirSync(ART).filter((file) => file.endsWith('-bad.svg')).map((file) => file.slice(0, -8)).filter((name) => existsSync(join(ART, `${name}-good.svg`))).sort();

/** The movement of one pair: { text: what the file holds, tell: what was found, in a line }. */
export function movement(name) {
  const read = (file) => readFileSync(join(ART, file), 'utf8');
  const [bad, good] = ['bad', 'good'].map((way) => digest(parse(read(`${name}-${way}.svg`), `${name}-${way}`), `${name}-${way}`));
  const rootOf = ({ root }) => Object.fromEntries(root.attrs.filter(([k]) => !['xmlns', 'aria-label', 'role', 'viewBox'].includes(k)));
  if (JSON.stringify(rootOf(bad)) !== JSON.stringify(rootOf(good))) throw new Stop(`${name}: the two drawings differ in what stands on their <svg>: ${JSON.stringify(rootOf(bad))} and ${JSON.stringify(rootOf(good))}`);
  for (const { root } of [bad, good]) if (attrOf(root, 'viewBox') !== '0 0 400 300') throw new Stop(`${name}: a drawing is made in a field of 400 x 300, not ${attrOf(root, 'viewBox')}`);
  for (const [id, clip] of bad.clips) if (good.clips.has(id) && write(good.clips.get(id)) !== write(clip)) throw new Stop(`${name}: the clip path ${id} is in both drawings with another shape; give one of them another name`);

  const between = [];
  for (let i = 0; existsSync(join(BETWEEN, `${name}-${i}.svg`)); i++) between.push(digest(parse(read(`between/${name}-${i}.svg`), `between/${name}-${i}`), `between/${name}-${i}`));
  let parts;
  if (between.length) {
    if (between.length < 3) throw new Stop(`${name}: ${between.length} pictures in between are too few: the first and the last are the two ends without their marks`);
    if (between.some(({ clips }) => clips.size)) throw new Stop(`${name}: a picture in between has a clip path, which is not understood there`);
    const marks = new Set([...marksOf(bad.root.kids, between[0].root.kids, `${name}-bad`), ...marksOf(good.root.kids, between.at(-1).root.kids, `${name}-good`)]);
    parts = framed([bad.root.kids, ...between.slice(1, -1).map(({ root }) => root.kids), good.root.kids], marks, name);
  } else parts = joined(bad.root.kids, good.root.kids, CHOICES[name] ?? {});

  const lines = written(parts);
  const text = JSON.stringify(lines);
  const clips = [...new Map([...bad.clips, ...good.clips])].filter(([id]) => text.includes(`url(#${id})`)).map(([, node]) => write(node)).join('');
  const move = {
    name,
    says: [attrOf(bad.root, 'aria-label') ?? '', attrOf(good.root, 'aria-label') ?? ''],
    root: rootOf(bad),
    frames: between.length,
    ...(clips ? { defs: clips } : {}),
    parts: lines,
  };
  const sums = counted(parts);
  const tell = `${name}: ${sums.still} still, ${sums.bad} of the wrong way and ${sums.good} of the right way dissolve, ${sums.badMark} marks go and ${sums.goodMark} come, `
    + `${sums.glide.length ? `${sums.glide.length} glide (${[...new Set(sums.glide)].join(', ')})` : 'nothing glides'}${between.length ? `, ${between.length - 2} pictures in between of up to ${sums.frames} elements` : ''}`;
  return { text: `${JSON.stringify(move)}\n`, tell };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const wanted = process.argv.slice(2).filter((word) => !word.startsWith('--'));
  const all = pairs();
  const unknown = wanted.filter((name) => !all.includes(name));
  if (unknown.length) { console.error(`There is no pair called ${unknown.join(', ')}.`); process.exit(1); }
  mkdirSync(MOVES, { recursive: true });
  let changed = 0;
  const stopped = [];
  for (const name of wanted.length ? wanted : all) {
    let made;
    // What the tool does not understand in a drawing stops that pair alone. Anything else is a fault of the tool itself.
    try { made = movement(name); } catch (error) { if (!(error instanceof Stop)) throw error; stopped.push(error.message); continue; }
    const file = join(MOVES, `${name}.json`);
    if (!existsSync(file) || readFileSync(file, 'utf8') !== made.text) { writeFileSync(file, made.text); changed++; }
    if (process.argv.includes('--tell')) console.log(made.tell);
  }
  // A movement without its pair is cleared away.
  for (const file of readdirSync(MOVES)) if (!all.includes(file.replace(/\.json$/, ''))) { rmSync(join(MOVES, file)); changed++; }
  console.log(`${changed} movements changed, ${all.length} pairs`);
  if (stopped.length) {
    console.error(`NOT MADE, ${stopped.length} of them. Each movement was left as it was:\n${stopped.join('\n')}`);
    process.exit(1);
  }
}
