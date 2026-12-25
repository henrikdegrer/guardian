// Makes the drawings of the piano road, and one of the guitar (close): node tools/lessons/art.mjs [names]
//
// A pair (the right way and the wrong way of the same thing) is drawn by ONE description that takes a number: 0 is the
// wrong way, 1 the right way, and every number between them is the same body on its way from one to the other. From that
// come the two drawings and, in app/src/art/between, the pictures between them, with which the app shows the pair as one
// drawing that moves (tools/lessons/moves.mjs puts them together: run it after this).
//
// Hands are not drawn line by line. They have bones (in millimetres), stand on a keyboard with real measures and are seen
// through a camera, so a hand has the right number of fingers in the right places from every side. The people are drawn
// flat, with their joints as numbers.
//
// Directions: x runs along the keyboard to the player's right, y from the player into the piano, z up. The top of a white
// key at rest is z = 0 and its front edge y = 0. Seen from the player's right side the piano is on the RIGHT of the picture.
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { classed, edged } from './paint.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '../../app/src/art');

const LINE = '#8F98A3';
const SKIN = '#E7E2DB';
const SHADE = '#CFC8BE';
const FAR = '#D6D0C7';
const FAR_SHADE = '#BDB6AB';
const NAIL = '#F4F1EC';
const SHIRT = '#3A4352';
const SHIRT_DARK = '#323A47';
const TROUSERS = '#2A3039';
const HAIR = '#5E3B20';
const WOOD = '#6B4526';
const WOOD_LIGHT = '#8A5A33';
const WOOD_DARK = '#4A2F1B';
const MARK = '#F6F4EF';
const DEG = Math.PI / 180;

// ---- Paths ----

const r1 = (v) => Math.round(v * 10) / 10 || 0;
const num = (v) => String(r1(v)).replace(/^(-?)0\./, '$1.');
/** Numbers side by side, without the spaces that are not needed. */
const nums = (list) => list.map(num).reduce((a, b) => a + (a && !b.startsWith('-') ? ' ' : '') + b, '');

/** A soft line through points. A point with a third value is a corner. */
function soft(points, closed = false) {
  const n = points.length;
  const at = (i) => (closed ? points[(i + n) % n] : points[Math.max(0, Math.min(n - 1, i))]);
  let [x, y] = [r1(points[0][0]), r1(points[0][1])];
  let d = `M${nums([x, y])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    // The handles are as long as their own piece allows, so that near points do not make loops.
    const len = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const handle = (p, q, s) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [((q[0] - p[0]) / l) * len * s, ((q[1] - p[1]) / l) * len * s]; };
    const h1 = b[2] ? [0, 0] : handle(a, c, 0.34);
    const h2 = c[2] ? [0, 0] : handle(b, e, 0.34);
    const [nx, ny] = [r1(c[0]), r1(c[1])];
    d += b[2] && c[2] ? `l${nums([nx - x, ny - y])}` : `c${nums([b[0] + h1[0] - x, b[1] + h1[1] - y, c[0] - h2[0] - x, c[1] - h2[1] - y, nx - x, ny - y])}`;
    [x, y] = [nx, ny];
  }
  return d + (closed ? 'Z' : '');
}
const poly = (points) => soft(points.map(([x, y]) => [x, y, 1]), true);

const fill = (d, color, more = '') => `<path d="${d}" fill="${color}"${more}/>`;
const line = (d, width = 1.8, color = LINE, more = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}"${more}/>`;
const guide = (d) => line(d, 2, MARK, ' stroke-dasharray="7 7" opacity=".75"');

/** A ring round what matters. A dark rim lets it be seen on skin too. */
const ring = ([x, y], r) => [[3.9, '#171C22'], [2.4, MARK]].map(([width, color]) => `<circle cx="${num(x)}" cy="${num(y)}" r="${r}" fill="none" stroke="${color}" stroke-width="${width}" stroke-dasharray="7 7"/>`).join('');

/** An arrow along a soft line, with its head at the end. A dark rim keeps it clear of what lies behind. */
function arrow(points, width = 5) {
  const [x, y] = points.at(-1);
  const [px, py] = points.at(-2);
  const a = Math.atan2(y - py, x - px);
  const s = width * 2.1;
  const head = [[x + Math.cos(a) * s * 1.1, y + Math.sin(a) * s * 1.1], ...[1, -1].map((k) => [x - Math.cos(a) * s * 0.35 + Math.sin(a) * s * k * 0.9, y - Math.sin(a) * s * 0.35 - Math.cos(a) * s * k * 0.9])];
  const [stem, tip] = [soft(points), poly(head)];
  return line(stem, width + 5, '#171C22') + line(tip, 5, '#171C22') + line(stem, width, MARK) + `<path d="${tip}" fill="${MARK}" stroke="${MARK}" stroke-width="2"/>`;
}

// ---- From points to few curves ----

const minus = (a, b) => [a[0] - b[0], a[1] - b[1]];
const norm = (a) => { const l = Math.hypot(a[0], a[1]) || 1; return [a[0] / l, a[1] / l]; };
const dot2 = (a, b) => a[0] * b[0] + a[1] * b[1];
const bezier = (c, t) => { const u = 1 - t; const w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; return [0, 1].map((i) => w[0] * c[0][i] + w[1] * c[1][i] + w[2] * c[2][i] + w[3] * c[3][i]); };

/** Lays cubic curves along points, no further from them than `slack` (Schneider's way: fit, and split where it is worst). */
function curvesAlong(pts, t1, t2, slack) {
  const [first, last] = [pts[0], pts.at(-1)];
  const whole = Math.hypot(...minus(last, first));
  const k = whole / 3;
  const plain = [first, [first[0] + t1[0] * k, first[1] + t1[1] * k], [last[0] + t2[0] * k, last[1] + t2[1] * k], last];
  if (pts.length === 2) return [plain];
  let u = [0];
  for (let i = 1; i < pts.length; i++) u.push(u[i - 1] + Math.hypot(...minus(pts[i], pts[i - 1])));
  const length = u.at(-1);
  u = u.map((v) => v / length);
  let worst = 0;
  let split = 0;
  for (let round = 0; round < 6; round++) {
    let [c00, c01, c11, x0, x1] = [0, 0, 0, 0, 0];
    pts.forEach((p, i) => {
      const [t, v] = [u[i], 1 - u[i]];
      const [b0, b1, b2, b3] = [v * v * v, 3 * v * v * t, 3 * v * t * t, t * t * t];
      const [a0, a1] = [[t1[0] * b1, t1[1] * b1], [t2[0] * b2, t2[1] * b2]];
      const rest = [0, 1].map((k) => p[k] - first[k] * (b0 + b1) - last[k] * (b2 + b3));
      c00 += dot2(a0, a0); c01 += dot2(a0, a1); c11 += dot2(a1, a1); x0 += dot2(a0, rest); x1 += dot2(a1, rest);
    });
    const det = c00 * c11 - c01 * c01;
    let [k1, k2] = Math.abs(det) > 1e-9 ? [(x0 * c11 - x1 * c01) / det, (c00 * x1 - c01 * x0) / det] : [0, 0];
    if (k1 < length * 0.02 || k2 < length * 0.02 || k1 > length * 1.2 || k2 > length * 1.2) k1 = k2 = length / 3;
    const c = [first, [first[0] + t1[0] * k1, first[1] + t1[1] * k1], [last[0] + t2[0] * k2, last[1] + t2[1] * k2], last];
    worst = 0;
    pts.forEach((p, i) => { const e = Math.hypot(...minus(bezier(c, u[i]), p)); if (e > worst) { worst = e; split = i; } });
    if (worst < slack) return [c];
    // Move the places along the curve a little nearer to the points and try again.
    u = u.map((t, i) => {
      let best = t;
      let far = Infinity;
      for (let k = -3; k <= 3; k++) { const q = Math.max(0, Math.min(1, t + k * 0.012)); const e = Math.hypot(...minus(bezier(c, q), pts[i])); if (e < far) { far = e; best = q; } }
      return best;
    });
  }
  split = Math.max(1, Math.min(pts.length - 2, split));
  const middle = norm(minus(pts[Math.max(0, split - 2)], pts[Math.min(pts.length - 1, split + 2)]));
  return [...curvesAlong(pts.slice(0, split + 1), t1, middle, slack), ...curvesAlong(pts.slice(split), [-middle[0], -middle[1]], t2, slack)];
}

/** A path along many points. Sharp turns stay sharp. */
function fit(points, closed = false, slack = 0.4) {
  let pts = points.filter((p, i) => !i || Math.hypot(...minus(p, points[i - 1])) > 0.25).map(([x, y]) => [x, y]);
  if (closed && Math.hypot(...minus(pts[0], pts.at(-1))) < 0.25) pts.pop();
  const n = pts.length;
  if (n < 3) return '';
  const near = (i, step) => { let k = i; let l = 0; while (l < 2.6 && Math.abs(k - i) < n / 3) { const q = closed ? (k + step + n) % n : k + step; if (q < 0 || q >= n) break; l += Math.hypot(...minus(pts[q], pts[((k % n) + n) % n])); k += step; if (closed) k = ((k % n) + n) % n; } return pts[k]; };
  const turnAt = (i) => { const [a, b] = [norm(minus(pts[i], near(i, -1))), norm(minus(near(i, 1), pts[i]))]; return Math.acos(Math.max(-1, Math.min(1, dot2(a, b)))) / DEG; };
  let corners = pts.map((_, i) => i).filter((i) => (closed || (i && i < n - 1)) && turnAt(i) > 58);
  corners = corners.filter((i) => corners.every((k) => k === i || Math.abs(k - i) > 3 || turnAt(k) < turnAt(i) || (turnAt(k) === turnAt(i) && k > i)));
  let smoothStart = null;
  if (closed) {
    const s = corners[0] ?? 0;
    pts = [...pts.slice(s), ...pts.slice(0, s + 1)];
    if (!corners.length) smoothStart = norm(minus(pts[1], pts.at(-2)));
    corners = corners.slice(1).map((i) => i - s);
  }
  const cuts = [0, ...corners, pts.length - 1];
  let [x, y] = pts[0].map(r1);
  let d = `M${nums([x, y])}`;
  for (let i = 0; i < cuts.length - 1; i++) {
    const part = pts.slice(cuts[i], cuts[i + 1] + 1);
    const t1 = smoothStart ?? norm(minus(part[Math.min(2, part.length - 1)], part[0]));
    const t2 = smoothStart ? [-smoothStart[0], -smoothStart[1]] : norm(minus(part.at(-Math.min(3, part.length)), part.at(-1)));
    for (const [, b, c, e] of curvesAlong(part, t1, t2, slack)) {
      const [nx, ny] = e.map(r1);
      d += `c${nums([b[0] - x, b[1] - y, c[0] - x, c[1] - y, nx - x, ny - y])}`;
      [x, y] = [nx, ny];
    }
  }
  return d + (closed ? 'Z' : '');
}

// ---- Fields: how far a place is from the edge of a shape (inside is below zero). Shapes melt together softly in them. ----

function polygonField(points) {
  const n = points.length;
  return ([x, y]) => {
    let d = Infinity;
    let turns = 0;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const [ax, ay] = points[i];
      const [bx, by] = points[j];
      const [ex, ey, wx, wy] = [bx - ax, by - ay, x - ax, y - ay];
      const t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey || 1)));
      d = Math.min(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2);
      if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) turns += by > ay ? 1 : -1;
    }
    // Counting turns, not crossings: a limb that folds over itself has no hole.
    return (turns ? -1 : 1) * Math.sqrt(d);
  };
}
const boxOf = (points) => [Math.min(...points.map((p) => p[0])), Math.min(...points.map((p) => p[1])), Math.max(...points.map((p) => p[0])), Math.max(...points.map((p) => p[1]))];

/** Several outlines as one body. melt: how softly they flow into each other, in drawing units. */
function melted(outlines, melt = 5) {
  const parts = outlines.map((o) => ({ field: polygonField(o), box: boxOf(o) }));
  const all = boxOf(outlines.flat());
  const field = (p) => {
    let d = 99;
    for (const { field: f, box } of parts) {
      if (p[0] < box[0] - melt || p[1] < box[1] - melt || p[0] > box[2] + melt || p[1] > box[3] + melt) continue;
      const e = f(p);
      const h = Math.max(melt - Math.abs(d - e), 0) / melt;
      d = Math.min(d, e) - (h * h * melt) / 4;
    }
    return d;
  };
  return { field, box: all };
}

/** The lines where a field is zero. Nothing is drawn outside the picture. */
function edges(field, [x0, y0, x1, y1], step = 1.6) {
  [x0, y0, x1, y1] = [Math.max(-14, x0 - 6), Math.max(-14, y0 - 6), Math.min(414, x1 + 6), Math.min(314, y1 + 6)];
  const [w, h] = [Math.ceil((x1 - x0) / step) + 1, Math.ceil((y1 - y0) / step) + 1];
  if (w < 2 || h < 2) return [];
  const v = [];
  // The rim counts as outside, so that every line closes.
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) v.push(!i || !j || i === w - 1 || j === h - 1 ? Math.max(0.5, field([x0 + i * step, y0 + j * step])) : field([x0 + i * step, y0 + j * step]) || 1e-6);
  const next = new Map();
  const spot = new Map();
  const cross2 = (a, b) => {
    const id = a < b ? `${a}|${b}` : `${b}|${a}`;
    if (!spot.has(id)) { const t = v[a] / (v[a] - v[b]); const [ax, ay, bx, by] = [a % w, Math.floor(a / w), b % w, Math.floor(b / w)]; spot.set(id, [x0 + (ax + (bx - ax) * t) * step, y0 + (ay + (by - ay) * t) * step]); }
    return id;
  };
  for (let j = 0; j < h - 1; j++) {
    for (let i = 0; i < w - 1; i++) {
      const c = [j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i];
      const starts = [];
      const ends = [];
      c.forEach((a, k) => { const b = c[(k + 1) % 4]; if (v[a] < 0 && v[b] >= 0) starts.push(cross2(a, b)); if (v[a] >= 0 && v[b] < 0) ends.push(cross2(a, b)); });
      starts.forEach((s, k) => next.set(s, ends[k]));
    }
  }
  const loops = [];
  while (next.size) {
    const [start] = next.keys();
    const loop = [];
    for (let id = start; next.has(id);) { loop.push(spot.get(id)); const n = next.get(id); next.delete(id); id = n; }
    if (loop.length > 6) loops.push(loop);
  }
  return loops;
}

/** Pieces of closed lines, without the points for which `hide` holds. */
function open(loops, hide) {
  const out = [];
  for (const loop of loops) {
    const start = loop.findIndex((p) => hide(p));
    if (start < 0) { out.push([...loop, loop[0]]); continue; }
    let piece = [];
    for (let i = 0; i <= loop.length; i++) {
      const p = loop[(start + i) % loop.length];
      if (hide(p)) { if (piece.length > 4) out.push(piece); piece = []; } else piece.push(p);
    }
  }
  return out;
}

const areaOf = (loop) => Math.abs(loop.reduce((s, p, i) => { const q = loop[(i + 1) % loop.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;

/** A body in flat colour with its shade and its line. light: how far the light part is moved, [x, y];
 * least: the smallest patch of shade; beside: outlines that it grows out of or into, so that no shade falls there; hide: where no line is drawn. */
function solid(outlines, { color = SKIN, shade = SHADE, light = [-2, -7], melt = 5, beside = [], hide, stroke = LINE, width = 1.8, step = 1.6, slack = 0.5, least = 45 } = {}) {
  const { field, box } = melted(outlines, melt);
  const loops = edges(field, box, step);
  const lit = beside.length ? melted([...outlines, ...beside], melt).field : field;
  const all = loops.map((l) => fit(l, true, slack)).join('');
  const dark = shade ? edges((p) => Math.max(field(p), -lit([p[0] - light[0], p[1] - light[1]])), box, step).filter((l) => areaOf(l) > least).map((l) => fit(l, true, slack * 1.3)).join('') : '';
  const lines = hide ? open(loops, hide).map((l) => fit(l, false, slack)).join('') : all;
  if (!hide) return fill(all, color, dark ? '' : ` stroke="${stroke}" stroke-width="${width}"`) + (dark ? fill(dark, shade) + line(all, width, stroke) : '');
  return fill(all, color) + (dark ? fill(dark, shade) : '') + line(lines, width, stroke);
}

// ---- Space ----

const add = (...v) => v.reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]);
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const sub = (a, b) => add(a, mul(b, -1));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const size = (a) => Math.hypot(...a);
const unit = (a) => mul(a, 1 / (size(a) || 1));
const mix = (a, b, t) => add(mul(a, 1 - t), mul(b, t));

// ---- On the way from the wrong way to the right way ----

/**
 * A number, a point or a thing made of them, on its way from one end to the other: k = 0 gives the first, k = 1 the
 * second, untouched, so that the two drawings of a pair come out as they always did. What is no number (a word, yes or
 * no) cannot be in between and switches in the middle.
 */
function tween(from, to, k) {
  if (k <= 0) return from;
  if (k >= 1) return to;
  if (typeof from === 'number') return from + (to - from) * k;
  if (Array.isArray(from)) return from.map((v, i) => tween(v, to[i], k));
  if (from && typeof from === 'object') return Object.fromEntries(Object.keys(from).map((key) => [key, tween(from[key], to[key], k)]));
  return k < 0.5 ? from : to;
}
/**
 * An arrow in space on its way from one direction and length to another: the direction turns evenly and the length
 * changes evenly. A limb that swings from one place to another goes this way: on a straight line between the two places
 * it would get shorter in the middle.
 */
function swing(from, to, k) {
  if (k <= 0) return from;
  if (k >= 1) return to;
  const [a, b] = [size(from), size(to)];
  const angle = Math.acos(Math.max(-1, Math.min(1, dot(from, to) / (a * b))));
  const dir = angle < 1e-6 ? unit(from) : add(mul(unit(from), Math.sin((1 - k) * angle) / Math.sin(angle)), mul(unit(to), Math.sin(k * angle) / Math.sin(angle)));
  return mul(dir, a + (b - a) * k);
}
/**
 * What a body keeps on its way: every drawing says here how long its limbs are (in mm) and how far a fingertip is off
 * the place it reaches for. The pictures between the two drawings of a pair are held against the two ends.
 */
let sizes = null;
const long = (what, a, b) => { sizes?.push({ what, mm: size(sub(a, b)), off: false }); };
const off = (what, a, b) => { sizes?.push({ what, mm: size(sub(a, b)), off: true }); };

/** turn: 0 = from the player's right, 90 = from inside the piano, -90 = from behind the player. rise: how far from above. */
function camera({ turn = 0, rise = 10, scale = 1, at = [0, 0, 0], to = [200, 150] }) {
  const [t, e] = [turn * DEG, rise * DEG];
  const eye = [Math.cos(e) * Math.cos(t), Math.cos(e) * Math.sin(t), Math.sin(e)];
  const right = unit(cross([0, 0, 1], eye));
  const up = cross(eye, right);
  const project = (p) => { const v = sub(p, at); return [to[0] + dot(v, right) * scale, to[1] - dot(v, up) * scale]; };
  return { project, eye, right, up, scale, depth: (p) => dot(sub(p, at), eye) };
}

/**
 * A rounded limb: a chain of { p, r } or { p, a, b, s, n } (half as wide as a along s, half as thick as b along n).
 * Gives the two edges as seen by the camera, the left one as you look along the limb.
 */
function limb(cam, chain, per = 3) {
  const at = (i) => chain[Math.max(0, Math.min(chain.length - 1, i))];
  const line2 = [];
  const cat = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  const radius = (k, w) => (k.r !== undefined ? k.r : Math.hypot(k.a * dot(k.s, w), k.b * dot(k.n, w)));
  for (let i = 0; i < chain.length - 1; i++) {
    for (let j = 0; j < per || (i === chain.length - 2 && j === per); j++) {
      const t = j / per;
      const p = [0, 1, 2].map((c) => cat(at(i - 1).p[c], at(i).p[c], at(i + 1).p[c], at(i + 2).p[c], t));
      line2.push({ q: cam.project(p), i, t, k: i + t });
    }
  }
  const [left, right] = [[], []];
  line2.forEach((o, i) => {
    const a = line2[Math.max(0, i - 1)].q;
    const b = line2[Math.min(line2.length - 1, i + 1)].q;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = (b[1] - a[1]) / l;
    const ny = -(b[0] - a[0]) / l;
    const w = add(mul(cam.right, nx), mul(cam.up, -ny));
    const rr = [at(o.i - 1), at(o.i), at(o.i + 1), at(o.i + 2)].map((k) => radius(k, w));
    const h = Math.max(0.5, cat(...rr, o.t)) * cam.scale;
    left.push([o.q[0] + nx * h, o.q[1] + ny * h, 0, o.k]);
    right.push([o.q[0] - nx * h, o.q[1] - ny * h, 0, o.k]);
    o.h = h;
    o.dir = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  });
  return { left, right, mid: line2 };
}

/** The points round the end of a limb. */
function cap({ mid }, start = false) {
  const o = start ? mid[0] : mid.at(-1);
  const s = start ? -1 : 1;
  const [dx, dy] = [o.dir[0] * s, o.dir[1] * s];
  return [22, 45, 68, 90, 112, 135, 158].map((g) => { const [c, k] = [Math.cos(g * DEG), Math.sin(g * DEG)]; return [o.q[0] + (dy * c + dx * k) * o.h, o.q[1] + (-dx * c + dy * k) * o.h]; });
}
const around = (l) => [...l.left, ...cap(l), ...[...l.right].reverse(), ...cap(l, true)];
// ---- The hand ----

// Bones of fingers 2 to 5: where the knuckle is in the hand (towards the little finger, forward, up), three lengths, thickness.
const FINGERS = {
  2: { knuckle: [-24, 92, 1], bones: [43, 25, 18], thick: 1 },
  3: { knuckle: [-3, 95, 4], bones: [47, 29, 19], thick: 1.02 },
  4: { knuckle: [17, 88, 1.5], bones: [43, 27, 19], thick: 0.96 },
  5: { knuckle: [35, 77, -4], bones: [34, 20, 17], thick: 0.84 },
};
const THUMB = { root: [-21, 20, -10], bones: [45, 32, 24] };

/** Bends a chain of three bones so that its end lands on a point. `last` is how the last joint bends: a share of the middle one, or fixed degrees. */
function reach(from, bones, target, pole, last = { share: 0.6 }) {
  const away = sub(target, from);
  const want = size(away);
  const tail = (p) => (last.fixed !== undefined ? last.fixed * DEG : p * last.share);
  const flat = (p) => { const q = p + tail(p); return [bones[0] + bones[1] * Math.cos(p) + bones[2] * Math.cos(q), -bones[1] * Math.sin(p) - bones[2] * Math.sin(q)]; };
  if (want > bones[0] + bones[1] + bones[2] + 1 && last.fixed === undefined) console.warn(`${now}: a finger is ${Math.round(want - bones[0] - bones[1] - bones[2])} mm too short`);
  let [lo, hi] = [0, 125 * DEG];
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (Math.hypot(...flat(m)) > want) lo = m; else hi = m; }
  const p = (lo + hi) / 2;
  const e = flat(p);
  const e1 = unit(away);
  const e2 = unit(sub(pole, mul(e1, dot(pole, e1))));
  const turn = -Math.atan2(e[1], e[0]);
  const dir = (a) => add(mul(e1, Math.cos(a)), mul(e2, Math.sin(a)));
  const [d1, d2, d3] = [dir(turn), dir(turn - p), dir(turn - p - tail(p))];
  const j1 = add(from, mul(d1, bones[0]));
  const j2 = add(j1, mul(d2, bones[1]));
  off('fingertip', add(j2, mul(d3, bones[2])), target);
  return { joints: [from, j1, j2, add(j2, mul(d3, bones[2]))], back: [turn, turn - p, turn - p - tail(p)].map((a) => dir(a + Math.PI / 2)), bend: p / DEG };
}

/**
 * A hand in its place. wrist: a point; pitch: the back of the hand rises towards the knuckles; yaw: turned towards the
 * little finger; roll: tipped towards the little finger. tips: for each finger the middle of its tip. left: a left hand.
 */
function makeHand({ wrist, pitch = 8, yaw = 0, roll = 0, elbow, tips, last = {}, left = false, thumbPole = [-1, -0.2, 0.5], poles = {} }) {
  const m = left ? -1 : 1;
  const [a, b, c] = [pitch * DEG, yaw * DEG, roll * DEG];
  const f = [Math.sin(b) * Math.cos(a) * m, Math.cos(b) * Math.cos(a), Math.sin(a)];
  const s0 = unit(cross(f, [0, 0, 1]));
  const n0 = cross(s0, f);
  const s = add(mul(s0, m * Math.cos(c)), mul(n0, -Math.sin(c)));
  const n = add(mul(n0, Math.cos(c)), mul(s0, m * Math.sin(c)));
  const local = ([x, y, z]) => add(wrist, mul(s, x), mul(f, y), mul(n, z));
  const out = { wrist, s, n, f, elbow, local, fingers: {} };
  if (elbow) long('forearm', wrist, elbow);
  for (const [k, { knuckle, bones, thick }] of Object.entries(FINGERS)) {
    const pole = poles[k] ?? add(n, mul(f, 0.5));
    out.fingers[k] = { ...reach(local(knuckle), bones, tips[k], pole, last[k]), thick };
  }
  const pole = add(mul([1, 0, 0], thumbPole[0] * m), [0, thumbPole[1], thumbPole[2]]);
  out.fingers[1] = { ...reach(local(THUMB.root), THUMB.bones, tips[1], pole, last[1] ?? { share: 0.5 }), thick: 1.12, thumb: true };
  return out;
}

/** The chain of a finger with its thickness: the joints a little wider than the bones, the soft pad below. */
function chainOf({ joints: [a, b, c, d], back: [u, v, w], thick: t, thumb }) {
  const k = (p, r) => ({ p, r: r * t });
  const low = (p, dir, by) => add(p, mul(dir, -by * t));
  if (thumb) return [k(a, 15), k(mix(a, b, 0.5), 14), k(b, 11.5), k(low(mix(b, c, 0.5), v, 0.5), 9.6), k(c, 9.8), k(low(mix(c, d, 0.5), w, 0.9), 9.6), k(mix(c, d, 0.98), 7)];
  return [k(a, 11.5), k(low(mix(a, b, 0.5), u, 1.2), 9.6), k(b, 9.7), k(low(mix(b, c, 0.5), v, 0.9), 8), k(c, 8.1), k(low(mix(c, d, 0.5), w, 0.9), 7.9), k(mix(c, d, 0.98), 6)];
}

/**
 * The nail lies on the back of the last bone. Only the part that faces the camera is seen. Two settings for a nail that is
 * seen large: round (of the finger) ends it in a round edge, and noCorners takes the corners off all round.
 */
function nailOf(cam, { joints, back, thick: t, thumb, round }, chain, noCorners = false) {
  const [c, d] = [joints[2], joints[3]];
  const axis = unit(sub(d, c));
  const up = unit(back[2]);
  const side = cross(axis, up);
  const len = size(sub(d, c));
  const r = 7.4 * t * (thumb ? 1.16 : 1);
  const base = chain.at(-2).p;
  // A nail that is seen from above ends in a round edge.
  const rows = [[0, 0.5], [0.04, 0.74], [0.12, 0.92], [0.26, 1], [0.55, 1], ...(round ? [[0.74, 0.97], [0.86, 0.86], [0.95, 0.66], [1, 0.38]] : [[0.84, 0.97], [0.95, 0.84], [1, 0.62]])];
  const point = ([v, k], g) => {
    const out = add(mul(up, Math.cos(g * DEG)), mul(side, Math.sin(g * DEG)));
    const rr = r * (0.98 - 0.2 * v * v);
    return { p: add(base, mul(axis, (v - 0.32) * len * 0.92), mul(out, rr)), see: dot(out, cam.eye), k };
  };
  const width = 58;
  const seen = (row) => { const g = []; for (let a = -width; a <= width; a += 4) { const o = point(row, a * (row[1])); if (o.see > -0.02) g.push(o.p); } return g; };
  const lines = rows.map(seen).filter((g) => g.length > 2);
  if (lines.length < 4) return '';
  let ring = [...lines.map((g) => g[0]), mix(lines.at(-1)[0], lines.at(-1).at(-1), 0.5), ...lines.map((g) => g.at(-1)).reverse()].map(cam.project);
  let area = 0;
  ring.forEach(([x, y], i) => { const q = ring[(i + 1) % ring.length]; area += x * q[1] - q[0] * y; });
  if (Math.abs(area) / 2 < 9 * cam.scale * cam.scale) return '';
  if (noCorners) {
    const close = ring.flatMap((p, i) => { const q = ring[(i + 1) % ring.length]; const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1])); return Array.from({ length: n }, (_, j) => [p[0] + ((q[0] - p[0]) * j) / n, p[1] + ((q[1] - p[1]) * j) / n]); });
    ring = close.map((_, i) => [0, 1].map((c) => { let sum = 0; for (let j = -5; j <= 5; j++) sum += close[(i + j + close.length) % close.length][c]; return sum / 11; }));
  }
  return `<path d="${fit(ring, true, 0.3)}" fill="${NAIL}" stroke="${LINE}" stroke-width="1.1"/>`;
}

/** Two small folds on the back of the middle joint, as far as the camera sees them. */
function folds(cam, { joints, back, thick }) {
  const up = unit(add(back[0], back[1]));
  const axis = unit(sub(joints[2], joints[0]));
  const side = cross(axis, up);
  return [-2.8, 2.8].map((by) => {
    const seen = [];
    for (let g = -36; g <= 36; g += 9) {
      const out = add(mul(side, Math.sin(g * DEG)), mul(up, Math.cos(g * DEG)));
      if (dot(out, cam.eye) > 0.08) seen.push(cam.project(add(joints[1], mul(axis, by * (0.7 + Math.abs(g) / 90)), mul(out, 9.2 * thick))));
    }
    return seen.length > 3 ? line(fit(seen), 1.1) : '';
  }).join('');
}

/** One finger. palm: the outlines of the hand, when the finger is drawn over it: no line there, so that it grows out of the hand.
 * light: as in `solid`, for a finger that turns its back to the eye. */
function drawFinger(cam, finger, { far = false, beside, palm, light } = {}) {
  const chain = chainOf(finger);
  const l = limb(cam, chain, 4);
  const base = cam.project(chain[0].p);
  const near = chain[0].r * cam.scale * 3;
  const inside = palm && melted(palm, 7 * cam.scale).field;
  const k = cam.scale;
  // The palm side of a finger lies in shade.
  const palmar = mul(finger.back[1], -1);
  const under = [dot(palmar, cam.right) * 3.4 * k, -dot(palmar, cam.up) * 3.4 * k];
  return solid([around(l)], { color: far ? FAR : SKIN, shade: far ? FAR_SHADE : SHADE, light: light ?? [-1.6 - under[0], -1.6 - under[1]], beside: beside ?? palm, slack: 0.6, hide: inside ? (p) => inside(p) < -0.6 && Math.hypot(p[0] - base[0], p[1] - base[1]) < near : undefined })
    + nailOf(cam, finger, chain) + folds(cam, finger);
}
const fingerOutline = (cam, finger) => around(limb(cam, chainOf(finger), 4));

/** The back of the hand, and the arm up to the elbow. */
function palmLimbs(cam, hand) {
  const { s, n, local, wrist, elbow, f } = hand;
  const oval = (p, a, b) => ({ p, a, b, s, n });
  const parts = Object.values(FINGERS).map(({ knuckle: [x, y, z], thick }) => limb(cam, [{ p: local([x * 0.5, 4, -1]), r: 15 }, { p: local([x * 0.8, y * 0.55, z - 2]), r: 13 }, { p: local([x, y, z]), r: 11.5 * thick }]));
  // The ball of the little finger.
  parts.push(limb(cam, [{ p: local([20, 8, -6]), r: 13 }, { p: local([30, 38, -10]), r: 12.5 }, { p: local([34, 68, -7]), r: 9 }]));
  if (elbow) {
    const along = unit(sub(elbow, wrist));
    const len = size(sub(elbow, wrist));
    const go = (d) => add(wrist, mul(along, d * len));
    parts.push(limb(cam, [oval(add(wrist, mul(f, 26)), 32, 16), oval(add(wrist, mul(f, 6)), 28, 17), oval(go(0.06), 27, 18), oval(go(0.3), 31, 24), oval(go(0.62), 40, 34), oval(go(0.88), 41, 38), oval(go(1), 37, 37)]));
  }
  return parts;
}

/** The hand without its fingers. grown: the fingers that come out of it on this side, and that were drawn before; front: the one that is drawn after it. */
function drawPalm(cam, hand, { grown = [], light = [-1, -9], more = [], melt = 7, front = 5 } = {}) {
  const beside = [...grown, front].map((k) => fingerOutline(cam, hand.fingers[k]));
  const roots = beside.slice(0, -1).map(polygonField);
  return solid([...palmLimbs(cam, hand).map(around), ...more], { least: 230, light: light.map((v) => v * cam.scale), melt: melt * cam.scale, beside, slack: 0.6, hide: roots.length ? (p) => roots.some((f) => f(p) < -0.4) : undefined });
}

// ---- The keyboard ----

const KEY = 23.5;
const HINGE = 320; // where the keys turn, so that a key that is down slopes a little
const BLACK_AFTER = [0, 1, 3, 4, 5]; // after C, D, F, G, A

/** White keys from one number to another (0 = C). down: how deep each is pressed, in mm. cut: only the front part, up to y. */
function keyboard(cam, { from, to, zero = 0, down = {}, cut = 190, blackTo = cut, reverse = false }) {
  const X = (i) => (i - zero) * KEY - KEY / 2;
  const flatFace = (pts, color) => `<path d="${poly(pts.map(cam.project))}" fill="${color}"/>`;
  let out = '';
  const order = [];
  for (let i = from; i <= to; i++) order.push(i);
  if (reverse) order.reverse();
  const sink = (i, y) => -(down[i] ?? 0) * (1 - y / HINGE);
  for (const i of order) {
    const [a, b] = [X(i) + 0.5, X(i + 1) - 0.5];
    const z = (y) => sink(i, y);
    if (cam.eye[0] > 0.02) out += flatFace([[b, 0, z(0)], [b, cut, z(cut)], [b, cut, z(cut) - 20], [b, 0, z(0) - 20]], '#C9C4B9');
    if (cam.eye[0] < -0.02) out += flatFace([[a, 0, z(0)], [a, cut, z(cut)], [a, cut, z(cut) - 20], [a, 0, z(0) - 20]], '#C9C4B9');
    if (cam.eye[1] < -0.02) out += flatFace([[a, 0, z(0)], [b, 0, z(0)], [b, 0, z(0) - 20], [a, 0, z(0) - 20]], '#D8D4CA');
    if (cam.eye[1] > 0.02) out += flatFace([[a, cut, z(cut)], [b, cut, z(cut)], [b, cut, z(cut) - 20], [a, cut, z(cut) - 20]], '#D8D4CA');
    out += flatFace([[a, 0, z(0)], [b, 0, z(0)], [b, cut, z(cut)], [a, cut, z(cut)]], '#ECEAE4');
  }
  out = `<g stroke="#A9A59B" stroke-width="1.2">${out}</g>`;
  const whites = out;
  out = '';
  for (const i of order) {
    if (!BLACK_AFTER.includes(((i % 7) + 7) % 7) || i + 1 > to) continue;
    const c = X(i + 1);
    const [a, b, t] = [c - 5.6, c + 5.6, 11.5];
    if (cam.eye[0] > 0.02) out += flatFace([[b + 1, 50, 0], [b, 54, t], [b, blackTo, t], [b + 1, blackTo, 0]], '#0E1013');
    if (cam.eye[0] < -0.02) out += flatFace([[a - 1, 50, 0], [a, 54, t], [a, blackTo, t], [a - 1, blackTo, 0]], '#0E1013');
    if (cam.eye[1] < -0.02) out += flatFace([[a - 1, 50, 0], [a, 54, t], [b, 54, t], [b + 1, 50, 0]], '#0E1013');
    if (cam.eye[1] > 0.02) out += flatFace([[a - 1, blackTo, 0], [a, blackTo, t], [b, blackTo, t], [b + 1, blackTo, 0]], '#0E1013');
    out += flatFace([[a, 54, t], [b, 54, t], [b, blackTo, t], [a, blackTo, t]], '#1E2126');
  }
  return `${whites}<g stroke="#6A727D">${out}</g>`;
}

/** A block of wood between two corners. */
function block(cam, [x0, y0, z0], [x1, y1, z1], [top, side, front] = [WOOD_LIGHT, WOOD, WOOD_DARK]) {
  const f = (pts, color) => `<path d="${poly(pts.map(cam.project))}" fill="${color}" stroke="${WOOD_DARK}" stroke-width="1.6"/>`;
  const x = cam.eye[0] > 0 ? x1 : x0;
  const y = cam.eye[1] > 0 ? y1 : y0;
  return (Math.abs(cam.eye[0]) > 0.02 ? f([[x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1]], side) : '')
    + (Math.abs(cam.eye[1]) > 0.02 ? f([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], front) : '')
    + f([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], top);
}

// ---- The hand from the player's right ----

// A little from inside the piano and from above, so that the fingers do not all lie behind each other.
const SIDE = { turn: 14, rise: 13 };

/** A relaxed right hand over five white keys, finger 3 at x = 0. */
const TIPS = { 1: [-45, 6, 9], 2: [-23.5, 42, 7], 3: [0, 48, 7], 4: [23.5, 41, 7], 5: [45, 24, 7] };
const mirror = (points) => Object.fromEntries(Object.entries(points).map(([k, [x, y, z]]) => [k, [-x, y, z]]));
/** All places are given for a right hand. A left hand is the same one in a mirror. */
const easy = ({ left = false, tips = {}, wrist = [2, -104, 50], elbow = [30, -372, 40], ...more } = {}) => {
  const all = { ...TIPS, ...tips };
  const turn = ([x, y, z]) => (left ? [-x, y, z] : [x, y, z]);
  return makeHand({ pitch: 8, ...more, left, wrist: turn(wrist), elbow: turn(elbow), tips: left ? mirror(all) : all });
};
/** A hand as `easy` takes it, with everything said that `easy` and `makeHand` would fill in. */
const whole = ({ tips = {}, wrist = [2, -104, 50], elbow = [30, -372, 40], pitch = 8, yaw = 0, roll = 0, last = {} }) =>
  ({ tips: { ...TIPS, ...tips }, wrist, elbow, pitch, yaw, roll, last: Object.fromEntries([1, 2, 3, 4, 5].map((f) => [f, last[f] ?? { share: f === 1 ? 0.5 : 0.6 }])) });
/**
 * A hand on its way from one pose to another. The places of the wrist and of the fingertips go straight, the turns of the
 * hand go evenly, and the fingers are bent anew for every step: so every bone keeps its length. The forearm swings round
 * the wrist; an elbow that is in the same place in both poses stays there.
 */
function pose(from, to, k) {
  if (k <= 0) return from;
  if (k >= 1) return to;
  const [a, b] = [whole(from), whole(to)];
  const now = tween(a, b, k);
  return a.elbow.every((v, i) => v === b.elbow[i]) ? now : { ...now, elbow: add(now.wrist, swing(sub(a.elbow, a.wrist), sub(b.elbow, b.wrist), k)) };
}
/** Draws a right hand from the right: the thumb behind, the little finger in front. */
function sideHand(cam, hand, { more = [], far = [1, 2] } = {}) {
  const g = hand.fingers;
  const palm = palmLimbs(cam, hand).map(around);
  const behind = [1, 2, 3, 4].map((k) => drawFinger(cam, g[k], far.includes(k) ? { far: true } : { beside: palm })).join('');
  return behind + drawPalm(cam, hand, { grown: [2, 3, 4].filter((k) => !far.includes(k)), more }) + drawFinger(cam, g[5], { palm });
}

/** Keys and case from the right. The keys end with the one that finger 3 plays, so that you see it go down. */
function sideKeys(cam, { down = {}, from = -4, to = 0 } = {}) {
  return block(cam, [from * KEY - 12, -14, -60], [to * KEY + 12, 330, -23])
    + keyboard(cam, { from: from + 2, to: to + 2, zero: 2, cut: 160, down: Object.fromEntries(Object.entries(down).map(([k, v]) => [+k + 2, v])) })
    + block(cam, [from * KEY - 12, 150, -23], [to * KEY + 12, 330, 60]);
}

const pictures = {};
let now = '';
const draw = (name, label, make) => { pictures[name] = { label, make }; };
/**
 * The right way and the wrong way of the same thing. `make` draws it for a number: 0 is the wrong way, 1 the right way,
 * and between them the same body on its way. The two drawings are the two ends.
 */
const pairs = {};
const pair = (name, labels, make) => { draw(`${name}-good`, labels[0], () => make(1)); draw(`${name}-bad`, labels[1], () => make(0)); pairs[name] = make; };
/**
 * What only explains one end: an arrow, a ring, a line of sight. It belongs to that drawing and is left out of the
 * pictures in between (and of the two bare ends they begin and end with), so that it fades with its end and never slides.
 */
let bare = false;
const mark = (text) => (bare ? '' : text);

pair('piano-hand', [
  'A right hand on the keys, seen from the right: the fingers hang in a soft arch from the knuckles to the keys, as in a hand that hangs by your side.',
  'The same hand with the fingers pulled in like a claw, so that the nails stand on the keys.',
], (k) => {
  const cam = camera({ ...SIDE, scale: 1.75, at: [0, -28, 26], to: [200, 150] });
  const claw = { tips: { 1: [-40, 14, 9], 2: [-21, 24, 7], 3: [0, 26, 7], 4: [21, 22, 7], 5: [40, 15, 7] }, last: { 2: { share: 0.85 }, 3: { share: 0.85 }, 4: { share: 0.85 }, 5: { share: 0.85 } }, wrist: [2, -94, 50] };
  return sideKeys(cam) + sideHand(cam, easy(pose(claw, {}, k)));
});

pair('piano-flat', [
  'A right hand on the keys, seen from the right: the knuckles are the highest place, like the top of a bridge, and the fingers hang from them.',
  'The same hand lying flat: the knuckles have sunk lower than the wrist, the fingers are stretched out and lie on the keys.',
], (k) => {
  const cam = camera({ ...SIDE, scale: 1.75, at: [0, -28, 26], to: [200, 150] });
  const last = { 2: { share: 0.2 }, 3: { share: 0.2 }, 4: { share: 0.2 }, 5: { share: 0.2 } };
  const flat = { wrist: [2, -121, 33.4], pitch: -10, last, tips: { 1: [-46, -14, 6], 2: [-24, 54, 7], 3: [0, 61, 7], 4: [23.5, 53, 7], 5: [44, 25, 7] } };
  // The thumb of the flat hand bends to the side, not up: it would look over the back of the hand.
  const hand = easy({ ...pose(flat, {}, k), thumbPole: tween([-1, -0.2, -0.9], [-1, -0.2, 0.5], k) });
  // A line that follows the hand from the wrist over the knuckle to the end of finger 3: a hollow over the flat hand, a bridge over the good one.
  const { joints: g, back } = hand.fingers[3];
  const over = [hand.local([0, -12, 31]), hand.local([0, 38, 30]), add(g[0], mul(unit(add(hand.n, back[0])), 26)), add(g[1], mul(unit(add(back[0], back[1])), 24)), add(g[2], mul(unit(add(back[1], back[2])), 21))].map(cam.project);
  return sideKeys(cam) + sideHand(cam, hand) + guide(soft(over));
});

pair('piano-five', [
  'A right hand from the right: fingers 2 and 3 play, and the little finger lies curved and loose on its own key.',
  'The same hand, but while fingers 2 and 3 play, the little finger stands stiff and straight in the air.',
], (k) => {
  const cam = camera({ ...SIDE, scale: 1.75, at: [0, -30, 40], to: [190, 150] });
  // Further out on the keys than the other hands here, so that no finger stands behind the black key in front of it.
  const play = { 1: [-44, -2, 9], 2: [-23.5, 28, -1], 3: [0, 33, -2] };
  const wrist = [2, -114, 47];
  const stiff = { wrist, tips: { ...play, 4: [23.5, 27, 10], 5: [48, 25, 86] }, last: { 5: { share: 0.1 } } };
  const loose = { wrist, tips: { ...play, 4: [23.5, 27, 7], 5: [46, 5, 7] } };
  const at = pose(stiff, loose, k);
  // The little finger turns about its knuckle. On a straight way down its tip would come too near to the hand, and the finger would fold.
  const root = easy(stiff).fingers[5].joints[0];
  at.tips[5] = add(root, swing(sub(stiff.tips[5], root), sub(loose.tips[5], root), k));
  const hand = easy(at);
  const tip = cam.project(hand.fingers[5].joints[2]);
  return sideKeys(cam, { down: { '-1': 8, 0: 9 }, to: 2 }) + sideHand(cam, hand)
    + mark(k < 0.5 ? ring(tip, 42) : '');
});

/** The upper arm hangs from the shoulder to the elbow, with the sleeve of a T-shirt. */
function upperArm(cam, elbow, shoulder) {
  const go = (t) => mix(elbow, shoulder, t);
  const skin = limb(cam, [{ p: go(-0.02), r: 36 }, { p: go(0.2), r: 41 }, { p: go(0.6), r: 46 }, { p: go(1), r: 50 }]);
  const sleeve = limb(cam, [{ p: go(0.36), r: 56 }, { p: go(0.6), r: 60 }, { p: go(1), r: 66 }]);
  return { skin: around(skin), sleeve: solid([[...sleeve.left, ...[...sleeve.right].reverse()]], { color: SHIRT, shade: SHIRT_DARK, light: [8, 0] }) };
}

pair('piano-wrist', [
  'Hand and forearm from the right: elbow, wrist and knuckles lie along one straight line above the keys.',
  'The same arm with the wrist sunk below the keys, so that the straight line from elbow to knuckles is broken.',
], (k) => {
  const cam = camera({ ...SIDE, turn: 8, scale: 0.86, at: [0, -160, 60], to: [200, 150] });
  const elbow = [30, -365, 42];
  const level = { elbow, tips: { 3: [0, 48, -2] } };
  const hand = easy(pose({ ...level, wrist: [2, -92, -4], pitch: 40 }, level, k));
  const arm = upperArm(cam, elbow, [20, -350, 400]);
  const top = (p, by) => cam.project(add(p, [0, 0, by]));
  return sideKeys(cam, { down: { 0: 9 } }) + sideHand(cam, hand, { more: [arm.skin] }) + arm.sleeve
    + guide(soft([top([30, -300, 44], 48), top([0, 90, 76], 26)]));
});

/** Where the hand was a moment ago, with these fingers. */
const silhouette = (cam, hand, fingers = [2, 3, 4, 5]) => `<path d="${edges(melted([...palmLimbs(cam, hand).map(around), ...fingers.map((k) => fingerOutline(cam, hand.fingers[k]))], 30).field, [0, 0, 400, 300], 2).filter((l) => areaOf(l) > 400).map((l) => fit(l, true, 0.6)).join('')}" fill="${SKIN}" opacity=".16"/>`;
const moment = (hand, down, more = '', before = '') => {
  const cam = camera({ ...SIDE, scale: 1.3, at: [0, -50, 40], to: [200, 165] });
  return sideKeys(cam, { down: { 0: down } }) + (before ? silhouette(cam, before) : '') + sideHand(cam, hand) + more;
};
const hang = { wrist: [2, -100, 118], pitch: -14, elbow: [30, -350, 70], tips: { 1: [-34, -18, 58], 2: [-20, 26, 47], 3: [0, 30, 42], 4: [19, 24, 46], 5: [36, 8, 52] } };
const landed = { tips: { 2: [-23.5, 43, 15], 3: [0, 48, -2], 4: [23.5, 41, 15], 5: [45, 23, 17] } };
draw('piano-lift', 'The arm lifts, and the hand hangs loose above the keys.', () => moment(easy(hang), 0, arrow([[115, 190], [115, 120]])));
draw('piano-drop', 'The arm falls, and finger 3 lands on its key and takes it down.', () => moment(easy(landed), 9, arrow([[110, 20], [110, 80]]), easy(hang)));
draw('piano-rest', 'Finger 3 keeps its key down, the arm rests, and nothing pushes.', () => moment(easy({ wrist: [2, -104, 46], tips: { 3: landed.tips[3] } }), 9));
draw('piano-float', 'The wrist floats up and forward and takes the finger off the key.', () => moment(easy({ wrist: [2, -92, 96], pitch: -12, elbow: [30, -345, 62], tips: { 1: [-40, -4, 28], 2: [-22, 34, 20], 3: [0, 40, 12], 4: [22, 32, 20], 5: [40, 14, 26] } }), 0, arrow([[80, 58], [125, 30], [185, 28]])));

/** A quarter note, its head in the middle of a place. */
const quarter = (x, y) => `<ellipse cx="${num(x)}" cy="${num(y)}" rx="8.4" ry="6.2" transform="rotate(-20 ${num(x)} ${num(y)})" fill="${MARK}"/>` + line(`M${nums([x + 7.2, y - 2.4])}v-29`, 2.4, MARK);

// Three notes one after the other stand over the arm, and under them runs the way of the wrist: down at every note and up
// again between them, or down once and then level.
pair('piano-bob', [
  'A right hand from the right, and three notes: the arm falls once, on the first note, and then the wrist stays level while the fingers go on.',
  'The same hand, but the wrist is pushed down again at each of the three notes.',
], (k) => {
  const cam = camera({ ...SIDE, turn: 8, scale: 1.15, at: [0, -70, 62], to: [200, 160] });
  const elbow = [30, -372, 46];
  const level = { elbow, tips: { 2: [-23.5, 43, 14], 3: [0, 48, -2], 4: [23.5, 41, 13], 5: [45, 23, 15] } };
  const at = (z, pitch) => ({ ...level, wrist: [2, -104 + Math.abs(50 - z) * 0.4, z], pitch });
  const notes = [70, 150, 230];
  // Between two pushes the wrist comes up. The fingers stay on their keys, so only the arm and the back of the hand are shown.
  const ghosts = [at(46, 12), at(74, -4)].map((one) => silhouette(cam, easy(one), [])).join('');
  const push = (x) => arrow([[x, 64], [x, 88]], 4);
  const dashes = (d) => line(d, 2.8, MARK, ' stroke-dasharray="6.6 7"');
  const way = k < 0.5
    ? notes.map(push).join('') + notes.slice(1).map((x) => dashes(`M${nums([x - 62, 97])}c${nums([20, 0, 26, -34, 45, -34])}`)).join('')
    : push(notes[0]) + dashes(`M${nums([notes[0] + 18, 97])}H244`);
  return sideKeys(cam, { down: { 0: 9 } }) + (k < 0.5 ? mark(ghosts) : '') + sideHand(cam, easy(pose(at(14, 28), at(50, 8), k)))
    + notes.map((x) => quarter(x, 48)).join('') + mark(way);
});

// ---- The hand from inside the piano: the fingers come towards you ----

const front = (more = {}) => camera({ turn: 48, rise: 22, scale: 1.75, at: [0, 10, 24], to: [200, 155], ...more });
const frontKeys = (cam, down = {}, [from, to] = [-1, 5]) => keyboard(cam, { from, to, zero: 2, down, blackTo: 90, cut: 90, reverse: cam.eye[0] < 0 });
/** An arrow just outside the inner end of a key, up or down as the key moves. */
const keyArrow = (cam, key, up) => { const [x, y] = cam.project([key * KEY, 90, -26]); const [a, b] = [y + 14, y + 34]; return arrow(up ? [[x + 8, b + 9], [x + 8, a + 6]] : [[x + 8, a - 4], [x + 8, b - 7]]); };
/** The number of a finger on the inner end of its key. sunk: the key is down (yes or no, or how far: 0 to 1). */
const keyNumber = (cam, key, finger, sunk) => { const [x, y] = cam.project([key * KEY, 90, -10 - 6.5 * Number(sunk)]); return `<text x="${num(x)}" y="${num(y + 6.5)}" font-family="Inter, system-ui, sans-serif" font-size="19" font-weight="700" text-anchor="middle" fill="#17191D">${finger}</text>`; };

draw('piano-walk', 'Fingers 2 and 3 of a right hand on two keys next to each other: the key of finger 2 comes up exactly while the key of finger 3 goes down.', () => {
  const cam = front({ to: [186, 122] });
  return frontKeys(cam, { 2: 8, 1: 4 }) + sideHand(cam, easy({ tips: { 3: [0, 48, -1], 2: [-23.5, 42, 5], 4: [23.5, 41, 19], 5: [46, 22, 23] } }), { far: [1] })
    + keyNumber(cam, -1, 2, false) + keyNumber(cam, 0, 3, true) + keyArrow(cam, -1, true) + keyArrow(cam, 0, false);
});

const LEFT_SIDE = { turn: 101, rise: 27, scale: 1.75, to: [200, 145] };
pair('piano-chord', [
  'A left hand seen from inside the piano: fingers 5, 3 and 1 are rounded and loose, and their three keys are down together.',
  'The same left hand held flat and stiff: the keys of fingers 5 and 1 are down, but the key of finger 3 is still up.',
], (k) => {
  const cam = front(LEFT_SIDE);
  const rounded = { wrist: [2, -98, 48], tips: { 1: [-45, 9, 0], 2: [-21, 42, 15], 3: [0, 48, -2], 4: [22, 41, 15], 5: [46, 19, -2] } };
  const stiff = { wrist: [2, -116, 20], pitch: 0, tips: { 1: [-60, -8, 0], 2: [-29, 58, 13], 3: [0, 70, 10], 4: [24, 60, 10], 5: [47, 28, -2] } };
  // The key of finger 3 goes down with its finger, and the number on it with the key.
  return frontKeys(cam, { 0: 9, ...(k > 0 ? { 2: tween(0, 9, k) } : {}), 4: 9 }) + sideHand(cam, easy({ left: true, ...pose(stiff, rounded, k) }), { far: [1] })
    + keyNumber(cam, -2, 5, true) + keyNumber(cam, 0, 3, k) + keyNumber(cam, 2, 1, true);
});
/** Draws a right hand from the player's left: the little finger behind, the thumb in front. From inside the piano the keys
 * would hide a thumb that hangs in front of them, and from the right the hand itself hides it. */
function thumbHand(cam, hand, { far = [5, 4] } = {}) {
  const g = hand.fingers;
  const palm = palmLimbs(cam, hand).map(around);
  const behind = [5, 4, 3, 2].map((k) => drawFinger(cam, g[k], far.includes(k) ? { far: true } : { beside: palm })).join('');
  return behind + drawPalm(cam, hand, { grown: [3, 2], front: 1 }) + drawFinger(cam, { ...g[1], round: true }, { palm, light: [2, -6] });
}

pair('piano-edge', [
  'A right hand seen from the side of the thumb: finger 3 plays, and the thumb lies on its own key on the side of its tip, a little bent.',
  'The same hand, but while finger 3 plays, the thumb hangs in the air in front of the keys.',
], (k) => {
  const cam = camera({ turn: 157, rise: 15, scale: 1.75, at: [0, -30, 40], to: [206, 136] });
  const play = { 2: [-23.5, 28, 7], 3: [0, 29, -2], 4: [23.5, 22, 7], 5: [46, 3, 7] };
  const wrist = [2, -107, 49];
  const inAir = { wrist, tips: { ...play, 1: [-50, -26, -18] } };
  const onKey = { wrist, tips: { ...play, 1: [-46, 6, 9] } };
  const at = pose(inAir, onKey, k);
  // The thumb comes up first and then goes forward over the edge, not through the key.
  at.tips[1] = [tween(-50, -46, k), tween(-26, 6, k * k), tween(-18, 9, 1 - (1 - k) ** 2) + 7 * Math.sin(Math.PI * k)];
  const hand = easy(at);
  // The keys end on this side with the one of the thumb, so that you see what is in front of it.
  const keys = block(cam, [-60, -14, -60], [130, 330, -23]) + keyboard(cam, { from: 0, to: 7, zero: 2, cut: 160, down: { 2: 9 }, reverse: true }) + block(cam, [-60, 150, -23], [130, 330, 60]);
  return keys + thumbHand(cam, hand) + mark(k < 0.5 ? ring(cam.project(mix(hand.fingers[1].joints[2], hand.fingers[1].joints[3], 0.6)), 42) : '');
});
draw('piano-ghost', 'A left hand with all five fingers lying on the keys, and no key is down.', () => {
  const cam = front(LEFT_SIDE);
  return frontKeys(cam) + sideHand(cam, easy({ left: true, tips: { 1: [-48, 7, 9] } }), { far: [1] });
});

pair('piano-thumb', [
  'A right hand seen from inside the piano: the thumb passes low under finger 3 to the next key, while the hand stays level and the arm straight behind it.',
  'The same step of the thumb, but the elbow flies out to the side and the hand tips over.',
], (k) => {
  const cam = front({ turn: 90, rise: 18, scale: 1.6, at: [6, 0, 34], to: [200, 134] });
  const [from, to] = [[-6, 90, -34], [25, 90, -34]].map(cam.project);
  const tips = { 1: [22, 16, 8], 2: [-22, 32, 18], 3: [0, 40, -2], 4: [31, 40, 29], 5: [54, 24, 30] };
  const place = pose({ wrist: [36, -78, 66], yaw: -20, roll: -28, elbow: [230, -230, 110], tips }, { wrist: [12, -84, 54], elbow: [40, -340, 50], tips }, k);
  return frontKeys(cam, { 2: 9 }, [-2, 6]) + sideHand(cam, easy({ ...place, thumbPole: [-1, -0.2, -0.3] }), { far: [1] })
    + arrow([from, [(from[0] + to[0]) / 2, from[1] + 9], to], 4.4);
});

// ---- The hand from above, as the player sees it ----

/** A right hand from above: the back of the hand lies over the thumb, and the fingers grow out of it. */
function topHand(cam, hand) {
  const g = hand.fingers;
  const palm = palmLimbs(cam, hand).map(around);
  return drawFinger(cam, g[1], { far: true }) + drawPalm(cam, hand, { grown: [2, 3, 4], light: [-7, -2] }) + [2, 3, 4, 5].map((k) => drawFinger(cam, g[k], { palm })).join('');
}

pair('piano-reach', [
  'A right hand and forearm from above: the arm has gone along the keys, so that forearm, wrist and middle finger lie on one line.',
  'The forearm has stayed where it was, and the hand is bent outwards at the wrist to reach the same key with the little finger.',
], (k) => {
  const cam = camera({ turn: -90, rise: 80, scale: 1, at: [22, -43, 0], to: [200, 150] });
  const key = [3 * KEY, 30, -1];
  // Where the fingertips are over the keys. In the right way they lie over D, E, F, G and A, as in bar 1 of Twinkle. In the
  // wrong one the thumb is still over C, and only the little finger has its new key.
  const right = { 1: [-17, 8, 10], 2: [-3, 53, 12], 3: [20, 65, 12], 4: [45, 58, 12], 5: key };
  const wrong = { 1: [-42, 12, 16], 2: [4, 63, 19], 3: [27, 68, 19], 4: [50, 60, 18], 5: key };
  // The elbow is outside the ribs, so a right arm comes from the right. `lean` is the forearm, `yaw` the hand: the difference
  // is what the wrist has to bend.
  const place = (t) => {
    const [lean, yaw] = [tween(20, 11, t), tween(5, -10, t)];
    const wrist = [...tween([16, -94], [51.5, -98], t), 50];
    const flat = { share: 0.35 };
    return { wrist, yaw, pitch: 3, tips: tween(wrong, right, t), last: { 2: flat, 3: flat, 4: flat }, elbow: add(wrist, mul([Math.sin(lean * DEG), -Math.cos(lean * DEG), 0], 270)) };
  };
  const hand = easy(place(k));
  // The line goes along the forearm to the wrist, and from there along the middle finger. In the right way it is straight.
  const over = (one) => [one.elbow, one.wrist, one.fingers[3].joints[1]].map((p) => cam.project(add(p, [0, 0, 12])));
  const [elbow, wrist, three] = over(hand);
  const [, rightWrist, rightThree] = over(easy(place(1)));
  const arm = tween(norm(minus(wrist, elbow)), norm(minus(rightThree, rightWrist)), k);
  const through = soft([[wrist[0] - arm[0] * 170, wrist[1] - arm[1] * 170], [...wrist, 1], three]);
  const pressed = [[-10.8, 0], [10.8, 0], [10.8, 49], [5, 49], [5, 150], [-5, 150], [-5, 49], [-10.8, 49]].map(([x, y]) => cam.project([key[0] + x, y, -9 * (1 - y / HINGE)]));
  return block(cam, [-300, -26, -60], [340, 0, -22]) + keyboard(cam, { from: -8, to: 11, zero: 2, down: { 5: 9 }, cut: 150 }) + fill(poly(pressed), '#C9C4B9')
    + topHand(cam, hand) + line(through, 4.8, '#171C22', ' stroke-dasharray="9 9"') + line(through, 2.4, MARK, ' stroke-dasharray="9 9"')
    + (k >= 0.5 ? mark(arrow([[136, 240], [174, 240]])) : '');
});

// ---- One finger, very near ----

pair('piano-tip', [
  'One finger on a key, very near: the last joint is firm and slightly rounded.',
  'The same finger on the key, but the last joint gives way and bends inwards.',
], (k) => {
  const cam = camera({ turn: 16, rise: 9, scale: 3.1, at: [0, -26, 27], to: [180, 146] });
  const root = [0, -58, 60];
  const finger = { ...reach(root, FINGERS[3].bones, [0, 6, -2.5], [0, 0.4, 1], { fixed: tween(-34, 24, k) }), thick: 1.06 };
  const chain = chainOf(finger);
  // The hand goes on outside the picture.
  const hand = around(limb(cam, [{ p: add(root, [0, -70, 2]), r: 24 }, { p: add(root, [0, -30, 0]), r: 16 }, chain[0], chain[1], chain[2]], 5));
  const joint = cam.project(finger.joints[2]);
  return keyboard(cam, { from: 0, to: 2, zero: 2, down: { 2: 9 }, cut: 120 })
    + solid([hand, fingerOutline(cam, finger)], { light: [3, -12], melt: 6 }) + nailOf(cam, finger, chain) + folds(cam, finger)
    + mark(`<circle cx="${num(joint[0])}" cy="${num(joint[1])}" r="38" fill="none" stroke="${MARK}" stroke-width="2.4" stroke-dasharray="7 7"/>`);
});

// ---- The player, from the right ----

// The same measures as above, as [y, z]: from the front edge of the keys into the piano, and up from the top of the white keys.
const FLOOR = -720;

/** Many points along a soft closed line, for shapes that are drawn by hand. */
function dense(points, per = 6) {
  const n = points.length;
  const out = [];
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [-1, 0, 1, 2].map((k) => points[(i + k + n) % n]);
    for (let j = 0; j < per; j++) { const t = j / per; out.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t))); }
  }
  return out;
}

// A head from the side, looking to the right: 46 high, around its middle.
const HEAD = {
  face: [[-12, 14], [-15, 2], [-14, -10], [-6, -19], [5, -21], [14, -15], [16.6, -8], [16.4, -3.6], [18.6, 0.6], [21.6, 4.6], [20.6, 6.6], [17.3, 7.6], [18.4, 10], [17.4, 12], [18, 14.2], [16, 16.6], [16.4, 20], [13.6, 23], [8, 22.6], [1, 18.6], [-4, 14]],
  hair: [[14.5, -13], [15.4, -18], [8, -24.6], [-5, -25], [-16, -18], [-20, -6], [-18, 6], [-13.6, 13], [-10, 10], [-7.6, 3], [-4.6, -2.6], [-1, -4], [1, -9], [6, -13.6]],
  ear: [[-4.6, -2.4], [-1, -3.4], [1, 0], [-0.6, 5], [-3.4, 6.4], [-5, 2]],
};

/** Where the joint between two bones is, seen from the side as [y, z]. way: 1 = the joint is in front of the line between the ends, -1 = behind it or below. */
function joint(from, to, a, b, way) {
  const [dy, dz] = minus(to, from);
  const d = Math.hypot(dy, dz);
  const along = (a * a - b * b + d * d) / (2 * d);
  const out = Math.sqrt(Math.max(0, a * a - along * along)) * way;
  return [from[0] + (dy * along - dz * out) / d, from[1] + (dz * along + dy * out) / d];
}

/**
 * The player sits at the piano. low: how much too low the bench is, in mm. sunk: the arm has given in to a low bench, the
 * elbow hangs and the wrist is bent. down: bent over the keys. sunk and down are 0 (no) to 1 (yes), and between them the
 * player is on the way from one to the other.
 * away: the bench stands so many mm further from the keys than the usual place (below zero: nearer). The fingertips
 * stay where they are, and knee and elbow find their places from the length of the limbs. bent: the wrist gives in, 0 to 1.
 * plumb: a line that hangs from the shoulder, to see whether the elbow is behind it or in front of it.
 */
function player({ low = 0, away = 0, bent: kink = 0, plumb = false, sunk = low > 0 ? 1 : 0, down = 0, scale = 0.2, at = [0, -200, -60], to = [200, 150], gaze = false, level = false }) {
  const cam = camera({ turn: 0, rise: 0, scale, at, to });
  const P = ([y, z]) => cam.project([0, y, z]);
  const paint = (points, color, stroke = WOOD_DARK) => `<path d="${poly(points.map(P))}" fill="${color}" stroke="${stroke}" stroke-width="1.6"/>`;
  const piece = (chain) => around(limb(cam, chain.map(([y, z, r]) => ({ p: [0, y, z], r })), 5));
  const shoulder = tween([-388 - away, 330 - low], [-352, 312], down);
  // The upper arm hangs from the shoulder and swings there: it keeps its length when the bench is on its way up.
  const hangs = swing([0, 16, -304], [0, 36, -296], sunk);
  const reaching = away ? pose({ wrist: [2, -104, 50] }, { wrist: [2, -96, 14], pitch: 34 }, kink) : null;
  const elbow = reaching ? joint(shoulder, reaching.wrist.slice(1), 304.4, 269, -1) : [-388 + hangs[1], 330 - low + hangs[2]];
  long('upper arm', [0, ...shoulder], [0, ...elbow]);

  const piano = paint([[40, -120], [40, FLOOR], [78, FLOOR], [78, -120]], WOOD_DARK)
    + paint([[230, FLOOR], [230, -120], [-22, -120], [-22, -22], [150, -22], [150, 62], [232, 84], [232, 520], [900, 520], [900, FLOOR]], WOOD)
    + paint([[212, 520], [212, 546], [900, 546], [900, 520]], WOOD_LIGHT)
    + paint([[262, 60], [262, 480], [900, 480], [900, 60]], WOOD_DARK, 'none')
    + paint([[0, -22], [0, 0], [150, 0], [150, -22]], '#ECEAE4', '#A9A59B') + paint([[52, 0], [56, 13], [150, 13], [150, 0]], '#17191D', '#6A727D')
    + paint([[126, -668], [126, -654], [232, -640], [232, -660]], '#C9CED6', LINE);
  const sheet = paint([[170, 84], [232, 372], [242, 370], [184, 82]], '#ECEAE4', '#A9A59B') + paint([[150, 66], [150, 84], [192, 90], [192, 74]], WOOD_LIGHT);

  const top = -240 - low;
  const moved = (points, ...colors) => paint(points.map(([y, z]) => [y - away, z]), ...colors);
  const bench = moved([[-700, top - 62], [-700, FLOOR], [-668, FLOOR], [-668, top - 62]], WOOD_DARK) + moved([[-432, top - 62], [-432, FLOOR], [-400, FLOOR], [-400, top - 62]], WOOD_DARK)
    + moved([[-716, top - 34], [-716, top - 74], [-384, top - 74], [-384, top - 34]], WOOD_LIGHT);
  const cushion = solid([dense([[-700, top - 2], [-540, top + 2], [-396, top - 4], [-388, top - 20], [-396, top - 36], [-540, top - 36], [-704, top - 36], [-712, top - 18]].map(([y, z]) => P([y - away, z])))], { color: SHIRT_DARK, shade: null, slack: 0.4 });

  const hip = [-452 - away, -152 - low];
  // Who sits nearer draws the feet back under the bench, so that the knees stay in front of the piano.
  const ankle = -48 + Math.min(0, away) * 0.6;
  const knee = away ? joint(hip, [ankle, -668], 439, 451, 1) : [tween(-18, -4, sunk), -218];
  const shin = (z) => knee[0] + ((ankle - knee[0]) * (z - knee[1])) / (-668 - knee[1]) - 11;
  long('thigh', [0, ...hip], [0, ...knee]);
  long('shin', [0, ...knee], [0, ankle, -668]);
  const leg = (dy, color, shade) => solid([piece([[hip[0] + dy, hip[1], 92], [(hip[0] + knee[0]) / 2 + dy, (hip[1] + knee[1]) / 2 + 4, 82], [knee[0] + dy, knee[1], 60]]), piece([[knee[0] + dy, knee[1], 60], [(away ? shin(-380) : knee[0] - 22) + dy, -380, 60], [(away ? shin(-560) : -52) + dy, -560, 44], [ankle + dy, -668, 42]])], { color, shade, light: [2, -5], melt: 6 });
  const shoe = (dy) => solid([dense([[-100, -652], [-96, -712], [-60, -719], [60, -719], [172, -719], [180, -700], [150, -676], [70, -660], [10, -630], [-50, -626]].map(([y, z]) => P([y + dy + ankle + 48, z])))], { color: '#59636F', shade: null });

  const back = tween(
    [[-446, 408], [-500, 340], [-522, 210], [-502, 40], [-520, -100], [-552, -190], [-520, -238], [-420, -238], [-352, -150], [-338, -20], [-310, 160], [-322, 290], [-362, 384]].map(([y, z]) => [y, z - low]),
    [[-420, 402], [-498, 330], [-540, 200], [-528, 40], [-524, -100], [-552, -190], [-520, -238], [-420, -238], [-352, -150], [-340, -20], [-312, 150], [-300, 260], [-318, 350]],
    down,
  );
  const torso = solid([dense(back.map(([y, z]) => P([y - away, z])))], { color: SHIRT, shade: SHIRT_DARK, light: [5, -1] });

  // The head turns around the top of the neck, and the neck swings from where it leaves the back: it keeps its length.
  const turn = tween(-2, 52, down);
  const root = [tween(-424, -400, down) - away, tween(350, 340, down) - low];
  const napeFrom = (middle, by) => [middle[0] + (-5 * Math.cos(by * DEG) - 12 * Math.sin(by * DEG)) * 5, middle[1] - (-5 * Math.sin(by * DEG) + 12 * Math.cos(by * DEG)) * 5];
  const [upright, bent] = [[-376 - away, 562 - low], [-222, 470]];
  const along = swing([0, ...minus(napeFrom(upright, -2), [-424 - away, 350 - low])], [0, ...minus(napeFrom(bent, 52), [-400, 340 - low])], down).slice(1);
  const middle = down <= 0 ? upright : down >= 1 ? bent : minus([root[0] + along[0], root[1] + along[1]], napeFrom([0, 0], turn));
  const H = ([x, y]) => { const [c, k] = [Math.cos(turn * DEG), Math.sin(turn * DEG)]; return P([middle[0] + (x * c - y * k) * 5, middle[1] - (x * k + y * c) * 5]); };
  const nape = napeFrom(middle, turn);
  long('neck', [0, ...root], [0, ...nape]);
  const neck = piece([[root[0], root[1], 66], [(nape[0] + tween(-418, -385, down) - away) / 2, (nape[1] + 370 - low) / 2, 56], [nape[0], nape[1], 54]]);
  const eye = H([12.6, -3]);
  const head = solid([neck, dense(HEAD.face.map(H), 5)], { light: [2, -4], melt: 3, slack: 0.3 })
    + solid([dense(HEAD.hair.map(H))], { color: HAIR, shade: null, slack: 0.3, stroke: '#7A5232', width: 1.4 })
    + solid([dense(HEAD.ear.map(H))], { shade: null, width: 1.3, slack: 0.3 })
    + line(soft([[9.6, -7.6], [13, -8.8], [15.4, -7.6]].map(H)), 1.8, HAIR) + `<circle cx="${num(eye[0])}" cy="${num(eye[1])}" r="${num(scale * 8)}" fill="${WOOD_DARK}"/>`
    + line(soft([[17.4, 12.2], [14.6, 12.6], [13, 12]].map(H)), 1.3);

  const hand = easy(reaching ? { ...reaching, elbow: [0, ...elbow] } : pose({ elbow: [0, ...elbow] }, { elbow: [0, ...elbow], wrist: [0, -92, -14], pitch: 40 }, sunk));
  const upper = [{ p: [0, ...elbow], r: 37 }, { p: [0, (elbow[0] * 2 + shoulder[0]) / 3, (elbow[1] * 2 + shoulder[1]) / 3], r: 43 }, { p: [0, ...shoulder], r: 50 }];
  const arm = (dy, color, shade) => { const c2 = camera({ turn: 0, rise: 0, scale, at: sub(at, [0, dy, 0]), to }); return solid([...palmLimbs(c2, hand).map(around), ...Object.values(hand.fingers).map((f) => fingerOutline(c2, f)), ...(dy ? [] : [around(limb(c2, upper, 4))])], { color, shade, light: [0, -4], melt: 2, step: 1.2, slack: 0.35, least: 30 }); };
  const mid = mix([0, ...shoulder], [0, ...elbow], 0.52);
  const sleeve = solid([piece([[shoulder[0] - 4, shoulder[1] + 4, 66], [(mid[1] + shoulder[0]) / 2, (mid[2] + shoulder[1]) / 2, 62], [mid[1], mid[2], 58]])], { color: SHIRT, shade: SHIRT_DARK, light: [5, -1] });

  // On the shirt the line needs a dark rim to be seen.
  const hanging = soft([P([shoulder[0], shoulder[1] - 10]), P([shoulder[0], -150])]);

  const see = ([y, z]) => { const q = P([y, z]); const d = norm(minus(q, eye)); return guide(soft([[eye[0] + d[0] * 26, eye[1] + d[1] * 26], [q[0] - d[0] * 5, q[1] - d[1] * 5]])); };
  return paint([[-1600, FLOOR], [1600, FLOOR], [1600, -900], [-1600, -900]], '#232A33', 'none')
    + piano + sheet + shoe(34) + leg(34, '#232931', null) + bench + arm(30, FAR, null) + cushion + head + shoe(0) + leg(0, TROUSERS, '#232931') + torso
    + (level ? guide(soft([P([-860, 0]), P([-8, 0])])) : '') + arm(0, SKIN, SHADE) + sleeve
    + (plumb ? [line(hanging, 4.8, '#171C22', ' stroke-dasharray="9 9"'), line(hanging, 2.4, MARK, ' stroke-dasharray="9 9"')].join('') : '')
    + (gaze ? mark(see(down < 0.5 ? [205, 235] : [70, 20])) : '');
}

pair('piano-seat', [
  'A player at an upright piano, seen from the right: on the front half of the bench, feet flat, back upright, and the elbow as high as the white keys.',
  'The same player on a bench that is too low: the elbow hangs below the keys, the forearm climbs and the wrist sinks.',
], (k) => player({ low: tween(120, 0, k), sunk: tween(1, 0, k), level: true, scale: 0.205, at: [0, -230, -28] }));
pair('piano-near', [
  'A player at the piano, seen from the right: the bench is far enough back, and the elbow hangs a little in front of the body.',
  'The same player on a bench that is too close: the elbow is behind the back, and the wrist is bent.',
], (k) => player({ away: tween(-170, 80, k), bent: tween(1, 0, k), plumb: true, scale: 0.25, at: [0, -270, 108] })
  + (k >= 0.5 ? mark(arrow([[62, 262], [28, 262]])) : ''));
pair('piano-look', [
  'A player at the piano with the back upright, looking at the music on the stand.',
  'The same player with the back round and the head bent down, looking at the keys.',
], (k) => player({ down: tween(1, 0, k), gaze: true, scale: 0.3, at: [0, -160, 210] }));

// ---- The player from behind ----

pair('piano-shoulders', [
  'A player at the piano, seen from behind: the shoulders hang down, wide and loose, and the neck is long.',
  'The same player with the shoulders pulled up towards the ears.',
], (k) => {
  const cam = camera({ turn: -90, rise: 14, scale: 0.29, at: [0, -400, 205], to: [200, 150] });
  const paint = (points, color, stroke = WOOD_DARK) => `<path d="${poly(points.map(cam.project))}" fill="${color}" stroke="${stroke}" stroke-width="1.6"/>`;
  const wall = (y, x, z0, z1, color, stroke) => paint([[-x, y, z0], [x, y, z0], [x, y, z1], [-x, y, z1]], color, stroke);
  const flat = (z, x, y0, y1, color, stroke) => paint([[-x, y0, z], [x, y0, z], [x, y1, z], [-x, y1, z]], color, stroke);
  const W = 860;
  let gaps = '';
  let blacks = '';
  for (let i = -36; i <= 36; i++) {
    const x = i * KEY + KEY / 2;
    const [a, b] = [cam.project([x, 0, 0]), cam.project([x, 150, 0])];
    gaps += `M${nums(a)}V${num(b[1])}`;
    if (BLACK_AFTER.includes(((i % 7) + 7) % 7)) { const [c, d] = [cam.project([x, 52, 10]), cam.project([x, 150, 10])]; blacks += `M${nums(c)}V${num(d[1])}`; }
  }
  const piano = wall(230, W, -720, 0, WOOD_DARK) + wall(232, W, 84, 520, WOOD) + flat(520, W, 210, 600, WOOD_LIGHT) + wall(210, W, 520, 546, WOOD_LIGHT)
    + flat(70, W, 150, 232, WOOD_LIGHT) + wall(150, W, 0, 70, WOOD) + flat(0, W, 0, 150, '#ECEAE4', '#A9A59B') + line(gaps, 0.8, '#A9A59B') + `<path d="${blacks}" stroke="#17191D" stroke-width="3.6" stroke-linecap="butt"/>` + wall(-22, W, -120, 0, WOOD)
    + paint([[-214, 180, 90], [-2, 180, 84], [-2, 230, 392], [-214, 230, 386]], '#ECEAE4', '#A9A59B') + paint([[2, 180, 84], [214, 180, 90], [214, 230, 386], [2, 230, 392]], '#ECEAE4', '#A9A59B');

  const up = tween(80, 0, k);
  const B = ([x, z]) => cam.project([x, -400, z]);
  const both = (half) => [...half, ...half.map(([x, z]) => [-x, z]).reverse()];
  const sides = [-1, 1].map((m) => {
    const elbow = [m * 268, -380, 26 + up];
    const shoulder = [m * 184, -400, 312 + up];
    long('upper arm', elbow, shoulder);
    const hand = easy({ left: m < 0, wrist: [292, -104, 50], elbow: [268, -380, 26 + up], tips: Object.fromEntries(Object.entries(TIPS).map(([k, [x, y, z]]) => [k, [x + 290, y, z]])) });
    const fore = solid([...palmLimbs(cam, hand).map(around), ...Object.values(hand.fingers).map((f) => fingerOutline(cam, f))], { light: [m * -2, -4], melt: 2, step: 1.2 });
    const skin = solid([around(limb(cam, [{ p: elbow, r: 38 }, { p: mix(elbow, shoulder, 0.4), r: 43 }, { p: shoulder, r: 46 }]))], { light: [m * -4, -4] });
    const sleeve = limb(cam, [{ p: mix(elbow, shoulder, 0.42), r: 58 }, { p: mix(elbow, shoulder, 0.75), r: 58 }, { p: mix(elbow, shoulder, 1), r: 52 }]);
    return { fore, skin, sleeve: [...sleeve.left, ...cap(sleeve), ...[...sleeve.right].reverse()] };
  });
  // Lifted shoulders take the slope from the neck with them, but not the waist.
  const lift = ([x, z, share = 1]) => [x, z + up * share];
  const back = dense(both([[40, 412, 0.55], [92, 398, 0.86], [150, 372], [196, 344], [196, 250], [172, 150, 0.7], [160, 20, 0.2], [176, -120, 0], [188, -210, 0], [120, -238, 0]].map(lift)).map(B));
  const shirt = solid([back, ...sides.map((o) => o.sleeve)], { color: SHIRT, shade: SHIRT_DARK, light: [0, -6], melt: 9, slack: 0.4 })
    + [-1, 1].map((m) => line(soft([[186, 214, 0.8], [180, 262, 0.9], [186, 306]].map(lift).map(([x, z]) => B([m * x, z]))), 1.5)).join('');
  const neck = solid([dense(both([[58, 540], [57, 470], [62, 436], [74, 412 + up * 0.55], [30, 396]]).map(B))], { light: [0, 5] });
  const head = [-1, 1].map((m) => solid([dense([[78, 590], [90, 598], [97, 580], [92, 552], [80, 540]].map(([x, z]) => B([m * x, z])), 5)], { shade: null, width: 1.4, slack: 0.3 })).join('')
    + solid([dense(both([[34, 686], [70, 656], [87, 596], [80, 536], [60, 500], [22, 490]]).map(B))], { color: HAIR, shade: '#4E3019', light: [0, -8], stroke: '#7A5232', width: 1.4 });
  const move = [-1, 1].map((m) => { const [x, y] = B([m * 300, 430]); return arrow(k >= 0.5 ? [[x, y - 26], [x, y + 10]] : [[x, y + 14], [x, y - 22]]); }).join('');
  return piano + neck + sides.map((o) => o.fore).join('') + wall(-560, 330, -330, -238, WOOD_LIGHT) + flat(-238, 330, -560, -300, SHIRT_DARK, LINE) + sides.map((o) => o.skin).join('') + shirt + head + mark(move);
});

// ---- The foot on the pedal ----

pair('piano-pedal', [
  'A right foot at the pedals: the heel stays on the floor and the ball of the foot presses the right one of the three pedals.',
  'The whole foot is in the air above the right pedal, ready to stamp down with the leg.',
], (k) => {
  // Here z = 0 is the floor and y = 0 the front of the piano, right foot on the right one of three pedals.
  const cam = camera({ turn: -22, rise: 17, scale: 0.86, at: [0, -160, 112], to: [200, 150] });
  const paint = (points, color, stroke = WOOD_DARK) => `<path d="${poly(points.map(cam.project))}" fill="${color}" stroke="${stroke}" stroke-width="1.6"/>`;
  const pedal = (x, sink) => {
    const top = (y, k) => 62 - (sink * (24 - y)) / 140 + k;
    const rim = [[24, 10], [-40, 10], [-70, 13], [-98, 15], [-116, 9]];
    const plate = [...rim.map(([y, w]) => [x + w, y, top(y, 0)]), ...[...rim].reverse().map(([y, w]) => [x - w, y, top(y, 0)])];
    const edge = [...rim.map(([y, w]) => [x + w, y, top(y, 0)]), ...[...rim].reverse().map(([y, w]) => [x + w, y, top(y, -11)])];
    return `<path d="${soft(edge.map(cam.project), true)}" fill="#8F98A3" stroke="#6A727D" stroke-width="1.4"/><path d="${soft(plate.map(cam.project), true)}" fill="#D9DDE3" stroke="#6A727D" stroke-width="1.4"/>`;
  };
  const floor = paint([[900, -1200, 0], [900, 900, 0], [-1200, 900, 0], [-1200, -1200, 0]], '#262E38', 'none');
  const wood = paint([[60, 0, 0], [60, 400, 0], [60, 400, 460], [60, 0, 460]], WOOD) + paint([[60, 0, 460], [60, 0, 0], [-1200, 0, 0], [-1200, 0, 460]], WOOD_DARK)
    + paint([[60, -14, 0], [60, 400, 0], [60, 400, 34], [60, -14, 34]], WOOD_LIGHT) + paint([[60, -14, 34], [60, -14, 0], [-1200, -14, 0], [-1200, -14, 34]], WOOD);

  // The shoe from the side, sole down, heel at 0: turned around the heel, or lifted as a whole.
  // On its way from the air the foot first comes down, until the heel stands and the ball lies on the pedal, and only
  // then it presses: a pedal does not go down before a foot is on it. How high the ball of the foot lies over the plate
  // while it presses is taken from the right way.
  const LANDS = 0.7;
  const [coming, pressing] = [Math.min(1, k / LANDS), Math.max(0, (k - LANDS) / (1 - LANDS))];
  const over = (turned, heel, sunk) => { const [c, s] = [Math.cos(turned * DEG), Math.sin(turned * DEG)]; return heel + 250 * s + 3 * c - (62 - (sunk * (24 - (-318 + 250 * c - 3 * s))) / 140); };
  const lying = (sunk) => { let [lo, hi] = [2, 40]; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (over(m, 2, sunk) < over(13, 2, 15)) lo = m; else hi = m; } return (lo + hi) / 2; };
  const sink = k >= 1 ? 15 : 15 * pressing;
  const angle = k <= 0 ? 2 : k >= 1 ? 13 : k < LANDS ? tween(2, lying(0), coming) : lying(sink);
  const foot = [-318, tween(128, 2, coming)];
  const F = ([y, z]) => { const [c, k] = [Math.cos(angle * DEG), Math.sin(angle * DEG)]; return cam.project([0, foot[0] + y * c - z * k, foot[1] + y * k + z * c]); };
  const sole = dense([[-12, 16], [-10, 2], [20, 0], [80, 3], [130, 5], [190, 0], [262, 4], [284, 16], [270, 24], [190, 20], [60, 22], [0, 24]].map(F));
  const upper = dense([[-14, 20], [-16, 60], [-6, 104], [24, 116], [76, 108], [110, 88], [160, 72], [220, 64], [264, 50], [284, 28], [270, 18], [140, 17], [40, 16]].map(F));
  const laces = [[92, 96], [112, 85], [132, 77]].map(([y, z]) => line(soft([[y, z], [y + 5, z - 13], [y + 2, z - 24]].map(F)), 1.8, '#C9CED6')).join('');
  const ankle = F([30, 100]);
  const knee = [ankle[0] - tween(20, 30, coming), -60];
  const leg = dense([[ankle[0] - 38, ankle[1] + 8], [ankle[0] - 48 + (knee[0] - ankle[0]) * 0.5, (ankle[1] + knee[1]) / 2], [knee[0] - 58, knee[1]], [knee[0] + 58, knee[1]], [ankle[0] + 46 + (knee[0] - ankle[0]) * 0.5, (ankle[1] + knee[1]) / 2], [ankle[0] + 42, ankle[1] + 2], [ankle[0] + 4, ankle[1] + 14]]);
  const shoe = solid([upper], { color: '#59636F', shade: '#48515C', light: [-2, -7] }) + laces + solid([sole], { color: '#D9DDE3', shade: null });
  const trousers = solid([leg], { color: TROUSERS, shade: '#232931', light: [6, -2] });
  const toe = F([300, 90]);
  // The shadow on the floor tells whether the heel stands on it.
  const shadow = fill(fit(dense(tween([[-330, 20], [-200, 30], [-60, 20], [-30, 0], [-60, -20], [-200, -30], [-330, -20]], [[-350, 34], [-250, 40], [-150, 34], [-90, 10], [-150, -26], [-250, -32], [-345, -24]], coming).map(([y, x]) => cam.project([x, y, 0]))), true), '#12161B', ' opacity=".7"');
  return floor + shadow + wood + pedal(-140, 0) + pedal(-70, 0) + pedal(0, sink) + shoe + trousers
    + mark(arrow(k >= 0.5 ? [[toe[0] - 6, toe[1] - 26], [toe[0] + 6, toe[1] - 10], [toe[0] + 8, toe[1] + 10]] : [[toe[0] + 4, 14], [toe[0] + 4, 50]]));
});

// ---- The left hand on the neck of a guitar ----

// The same bones hold a guitar. The player looks at the neck from his own side, the headstock on the left: that is what
// one sees of a LEFT hand from inside the piano (turn 90). Finger 1 is on the left, the fingers come up from behind the
// neck, bend over the strings and stand on their tips, with the nails towards the player.
//
// Directions here: the top of the wood is z = 0, the string that is played lies at y = 0 and y runs towards the player.
// The frets are counted to the right in the picture, so a place `d` mm away from the nut is x = -d.
const GOOD = '#5CB8FF';
const BAD = '#FF7A59';
const EDGE = [-29, 15]; // the far and the near edge of the fretboard
/** How far the wire of a fret is from the nut, on a string of 650 mm. */
const wireAt = (fret) => 650 * (1 - 2 ** (-fret / 12));
const STRING = 2.9; // how high the string lies over the wood, a little more than in life so that one sees it bend

/** The neck with the nut and the first wires, and one string that a finger holds down in fret 1. */
function neck(cam, { frets = 5, held }) {
  const P = (d, y, z) => cam.project([-d, y, z]);
  const face = (points, color, stroke = '#5E3B20', width = 2) => `<path d="${poly(points)}" fill="${color}" stroke="${stroke}" stroke-width="${width}"/>`;
  const [far, near] = EDGE;
  const [from, to] = [-60, 260];
  const flat = (y0, z0, y1, z1, color, a = from, b = to) => face([P(a, y0, z0), P(b, y0, z0), P(b, y1, z1), P(a, y1, z1)], color);
  const grain = line([-10.5, -15].map((z, i) => soft([[from, z], [-8, z + 0.5 - i], [40, z - 0.4 + i], [92, z + 0.5], [to, z - 0.4]].map(([d, h]) => P(d, near - 2, h)))).join(''), 1.2, '#5E3B20', ' opacity=".5"');
  let out = flat(near, -6, near - 4, -22, WOOD_LIGHT) + grain + flat(near, 0, near, -6, '#3A2A20') + flat(far, 0, near, 0, '#3A2A20');
  for (let fret = 1; fret <= frets; fret++) {
    const d = wireAt(fret);
    // A wire is a low round bar across the wood: its near end and the light on its back.
    out += line(poly([P(d, far, 0.7), P(d, near - 0.6, 0.7)]), 6.4, LINE) + line(poly([P(d, far, 0.9), P(d, near - 0.6, 0.9)]), 4, '#C9CED6');
  }
  out += face([P(-5, near, 0), P(0, near, 0), P(0, near, 3.4), P(-5, near, 3.4)], '#C9C4B9', '#A9A59B', 1.4) + face([P(-5, far, 3.4), P(0, far, 3.4), P(0, near, 3.4), P(-5, near, 3.4)], '#ECEAE4', '#A9A59B', 1.4);
  const string = [P(from, 0, 3.4), P(-2, 0, 3.6), P(held - 5, 0, 1.4), P(held + 3, 0, 1.4), P(wireAt(1), 0, 1.9), P(to, 0, STRING + 1.6)];
  return out + line(soft(string.map(([x, y]) => [x, y, 1])), 3.4, '#D9DDE3');
}

/** A thin arrow with two heads, straight up and down: how far something is. */
const span = (x, low, high, color, head = 7) => line(`M${nums([x, low])}V${num(high)}M${nums([x - head + 1, low - head])}L${nums([x, low])}L${nums([x + head - 1, low - head])}M${nums([x - head + 1, high + head])}L${nums([x, high])}L${nums([x + head - 1, high + head])}`, 3.2, color);
/** Words of a mark, one line under the other. */
const says = (lines, x, y, color) => lines.map((words, i) => `<text x="${num(x)}" y="${num(y + i * 24)}" fill="${color}" font-size="21" font-weight="600" text-anchor="middle">${words}</text>`).join('');

/** The lines across the inside of a finger, in its joints: one sees them when the finger is stretched and shows its pads. */
function creases(cam, { joints, back, thick }) {
  return [[1, 9.4], [2, 7.9]].map(([j, r]) => {
    // A bent joint hides them in its fold.
    if (dot(back[j - 1], back[j]) < 0.86) return '';
    const down = mul(unit(add(back[j - 1], back[j])), -1);
    const side = cross(unit(sub(joints[j + 1], joints[j - 1])), down);
    const seen = [];
    for (let g = -52; g <= 52; g += 8) {
      const out = add(mul(side, Math.sin(g * DEG)), mul(down, Math.cos(g * DEG)));
      if (dot(out, cam.eye) > 0.3) seen.push(cam.project(add(joints[j], mul(out, r * thick))));
    }
    return seen.length > 5 ? line(fit(seen), 1.3) : '';
  }).join('');
}

/** Two small folds on the back of the last joint, over the nail, when the finger is bent and shows its nail. */
function lastFolds(cam, { joints, back, thick }) {
  const up = unit(add(back[1], back[2]));
  if (dot(back[2], cam.eye) < 0.5) return '';
  const axis = unit(sub(joints[3], joints[1]));
  const side = cross(axis, up);
  return [-5.5, -2.5].map((by, i) => {
    const seen = [];
    for (let g = -34 - 6 * i; g <= 34 + 6 * i; g += 8) {
      const out = add(mul(side, Math.sin(g * DEG)), mul(up, Math.cos(g * DEG)));
      if (dot(out, cam.eye) > 0.15) seen.push(cam.project(add(joints[2], mul(axis, by + Math.abs(g) / 30), mul(out, 7.9 * thick))));
    }
    return seen.length > 5 ? line(fit(seen), 1.1) : '';
  }).join('');
}

/** The round slices along a finger: where they are, in space and in the picture, and how large. */
function slicesOf(cam, chain) {
  const at = (i) => chain[Math.max(0, Math.min(chain.length - 1, i))];
  const cat = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  const out = [];
  for (let i = 0; i < chain.length - 1; i++) {
    for (let j = 0; j < 12 || (i === chain.length - 2 && j === 12); j++) {
      const four = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      const p = [0, 1, 2].map((c) => cat(...four.map((k) => k.p[c]), j / 12));
      out.push({ p, q: cam.project(p), r: cat(...four.map((k) => k.r), j / 12) * cam.scale });
    }
  }
  return out;
}
/**
 * The outline of all these slices together. (`limb` walks along the two sides of a finger, and a finger that points at
 * the camera has none.)
 */
function roundOutline(slices) {
  const box = boxOf(slices.flatMap(({ q: [x, y], r }) => [[x - r, y - r], [x + r, y + r]]));
  return edges(([x, y]) => Math.min(...slices.map(({ q, r }) => Math.hypot(x - q[0], y - q[1]) - r)), box, 1.2).sort((a, b) => areaOf(b) - areaOf(a))[0];
}

/** The four fingers of the left hand, `at` = where the hand is held (the knuckle of finger 2), tips for fingers 1 to 4. */
function neckFingers({ at, pitch, tilt, tips, last = {} }) {
  const [a, b] = [pitch * DEG, tilt * DEG];
  const n = [0, -Math.sin(a), Math.cos(a)];
  const up = [0, Math.cos(a), Math.sin(a)];
  // Towards finger 4 along the knuckles, which is to the right in the picture and a little up.
  const s = add(mul([-1, 0, 0], Math.cos(b)), mul(up, Math.sin(b)));
  const f = add(mul([1, 0, 0], Math.sin(b)), mul(up, Math.cos(b)));
  const middle = FINGERS[3].knuckle;
  return [1, 2, 3, 4].map((finger) => {
    const { knuckle, bones, thick } = FINGERS[finger + 1];
    const [x, y, z] = knuckle.map((v, i) => v - middle[i]);
    const from = add(at, mul(s, x), mul(f, y), mul(n, z));
    return { ...reach(from, bones, tips(finger, from, bones[0] + bones[1] + bones[2]), add(n, mul(up, 0.5)), last[finger]), thick };
  });
}

/** What is behind the neck is drawn before it, what is over the strings after it. */
function neckHand(cam, fingers, wood) {
  // The first slices are the knuckle, which the neck hides.
  const slices = fingers.map((f) => slicesOf(cam, chainOf(f)).slice(8));
  const all = slices.map(roundOutline);
  const fields = all.map(polygonField);
  const look = { slack: 0.5, light: [-4.5, -2], step: 1.2, melt: 0.1 };
  const back = all.map((outline) => solid([outline], look)).join('');
  const edge = cam.project([0, EDGE[0], 0])[1];
  const front = fingers.map((f, k) => {
    // The outline of the whole finger once more, as far as it is above the wood and no other finger lies on it.
    const outline = open([all[k]], (p) => p[1] > edge - 1 || fields.some((other, i) => i > k && other(p) < 0)).map((l) => line(fit(l, false, 0.5))).join('');
    const more = nailOf(cam, f, chainOf(f), true) + folds(cam, f) + lastFolds(cam, f) + creases(cam, f);
    // It is cut a little inside the edge, because the cut end is round and must not hang over the wood.
    const i = slices[k].findIndex(({ p }) => p[1] > EDGE[0] + 8);
    if (i < 0) return outline + more;
    const over = roundOutline(slices[k].slice(i));
    // Lines only where the finger bends back over itself, and over the wood: not where it was cut in two, and not twice.
    const { q: [x, y], r } = slices[k][i];
    const hide = (p) => (fields[k](p) > -1.8 && p[1] < edge - 1) || (fields[k](p) < 0 && Math.hypot(p[0] - x, p[1] - y) < r * 1.3);
    // The tip that hangs in front of its own finger throws a shadow on it, as far as that finger goes. A stretched one has nothing to throw it on.
    const bent = Math.max(0, Math.min(1, (dot(sub(f.joints[1], f.joints[3]), cam.up) - 4) / 14));
    const [dx, dy] = [6 * bent, 4 * bent];
    const shadow = over.map(([px, py]) => { let s = 1; while (s > 0 && fields[k]([px + s * dx, py + s * dy]) > -0.9) s -= 0.05; return [px + Math.max(0, s) * dx, py + Math.max(0, s) * dy]; });
    return (bent > 0.1 ? fill(soft(shadow, true), FAR_SHADE) : '') + solid([over], { ...look, beside: [all[k]], hide }) + outline + more;
  }).join('');
  return back + wood + front;
}

pair('close', [
  'The neck of a guitar from the player\'s side, headstock to the left: finger 1 of the left hand presses a string at fret 1. Fingers 2, 3 and 4, the little finger too, hang curved over their own frets, about a centimetre above the string.',
  'The same left hand: finger 1 presses the string at fret 1, but fingers 2, 3 and 4 stand stretched in the air, four to five centimetres above it, the little finger highest.',
], (k) => {
  const cam = camera({ turn: 90, rise: 17, scale: 2.35, at: [-76, 0, 20], to: [200.4, 186] });
  // Where a fingertip is: over its own fret, or stretched out from its knuckle, so high (in degrees) and so far to the side.
  const near = { 1: [28, 7.4], 2: [60, 15], 3: [90, 14.2], 4: [118, 16.2] };
  const far = { 2: [55, -3], 3: [57, 1], 4: [86, 6] };
  const tips = (finger, from, length) => {
    const right = [-near[finger][0], 0, near[finger][1]];
    if (finger === 1) return right;
    const [high, side] = far[finger].map((v) => v * DEG);
    const wrong = add(from, mul([-Math.sin(side), Math.cos(side) * Math.cos(high), Math.cos(side) * Math.sin(high)], length * 0.975));
    return tween(wrong, right, k);
  };
  const fingers = neckFingers({ at: [-67, -52, -16], pitch: 70, tilt: 28, tips });
  const [x, low] = cam.project([-140.5, 0, STRING]);
  const marks = k < 0.5
    ? span(x, low - 6, cam.project(fingers[3].joints[3])[1] - 12, BAD) + says(['far away'], x - 9, 46, BAD)
    : span(x, low - 6, low - 25, GOOD, 6) + says(['close', 'and loose'], x - 11, 98, GOOD);
  return neckHand(cam, fingers, neck(cam, { held: 28 })) + mark(marks);
});

// ---- Write ----

const wanted = process.argv.slice(2);
const asked = (name) => !wanted.length || wanted.includes(name);
// The colours become classes, so that the look of the app decides them (see paint.mjs).
// Green and red marks, which only the guitar has, get their dark edge.
const written = (name, inside, more = '') => edged(classed(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" stroke-linecap="round" stroke-linejoin="round"${more}>\n${inside.replaceAll('/><', '/>\n<')}\n</svg>\n`, name), name);
mkdirSync(OUT, { recursive: true });
for (const [name, { label, make }] of Object.entries(pictures)) {
  if (!asked(name) && !asked(name.replace(/-(good|bad)$/, ''))) continue;
  now = name;
  writeFileSync(join(OUT, `${name}.svg`), written(name, make(), ` role="img" aria-label="${label}"`));
}

// The pictures between the two drawings of a pair: STEPS of them from the wrong way (0) to the right way (the last), both
// bare ends counted, evenly spaced in time and eased, so that the body starts and lands softly. They carry no marks.
const STEPS = 10;
const BETWEEN = join(OUT, 'between');
mkdirSync(BETWEEN, { recursive: true });
// No picture in between may show a body that cannot be: every limb is as long as at the two ends (or between the two, where
// the ends differ, and one in a hundred more or less), and every fingertip is where it reaches for (within half a mm).
const [SLACK, MISS] = [0.01, 0.5];
bare = true;
for (const [name, make] of Object.entries(pairs)) {
  if (!asked(name) && !asked(`${name}-good`) && !asked(`${name}-bad`)) continue;
  const steps = [];
  for (let i = 0; i < STEPS; i++) {
    const t = i / (STEPS - 1);
    now = `${name}, picture ${i} between`;
    sizes = [];
    const inside = make(t * t * (3 - 2 * t));
    steps.push({ inside, sizes });
    sizes = null;
  }
  const [first, last] = [steps[0].sizes, steps[STEPS - 1].sizes];
  steps.forEach(({ inside, sizes: here }, i) => {
    if (here.length !== first.length) throw new Error(`${name}, picture ${i} between: it has ${here.length} limbs and fingertips, the wrong way has ${first.length}`);
    here.forEach(({ what, mm, off: tip }, j) => {
      const [least, most] = [Math.min(first[j].mm, last[j].mm), Math.max(first[j].mm, last[j].mm)];
      const fits = tip ? mm <= most + MISS : mm >= least * (1 - SLACK) && mm <= most * (1 + SLACK);
      if (!fits) throw new Error(`${name}, picture ${i} between: ${tip ? `a fingertip is ${mm.toFixed(1)} mm off its place` : `the ${what} is ${mm.toFixed(1)} mm long`}, at the two ends ${first[j].mm.toFixed(1)} and ${last[j].mm.toFixed(1)} mm`);
    });
    writeFileSync(join(BETWEEN, `${name}-${i}.svg`), written(`between/${name}-${i}`, inside));
  });
  if (process.env.SIZES) console.log(name, first.map(({ what, off: tip }, j) => `${tip ? 'tip off' : what} ${steps.map((step) => step.sizes[j].mm.toFixed(tip ? 2 : 0)).join(' ')}`).join('\n  '));
}
// A picture in between without its pair, or beyond the last step, is cleared away.
for (const file of readdirSync(BETWEEN)) { const [, name, i] = /^(.*)-(\d+)\.svg$/.exec(file) ?? []; if (!pairs[name] || +i >= STEPS) rmSync(join(BETWEEN, file)); }
