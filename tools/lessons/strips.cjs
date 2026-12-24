// Film strips of the drawings that move, to judge a movement with the eye:
//   NODE_PATH=$(npm root -g) node tools/lessons/strips.cjs [names]        STRIPS=<folder> for the pictures, LOOK=light
//   DOTS=1 measures the rooms of the app on a screen with one pixel to one of the page (2, like the iPad, without it),
//   KEEP=1 keeps every picture that was compared beside the strips.
// For every pair it writes <name>.png: the change at 0, 1/4, 1/2, 3/4 and 1, side by side, and all.png with every strip.
// Over each strip stand the words of every card and mistake that shows the pair: a movement is right only when it shows
// what those words say, and that is for the eye to judge.
// The pictures come from the real part of the app (Picture in app/src/lessons/views/Picture.tsx, which shows a pair with
// Moving.tsx), built into a page of its own and opened in Chromium. Only the clock is another one: this script turns it,
// so that every picture is taken at exactly its moment.
//
// It also measures, and ends with "no problems" or says what is wrong:
//   the two ends are the two still drawings (the still drawing is put into the same place and compared pixel by pixel),
//   in rooms as the pages of the app have them (a third of a pixel too wide, beginning between two pixels, on a screen
//     with two pixels to each one of the page, like the iPad) the drawing lies on whole pixels of the screen, inside its
//     room, and its ends are again the two drawings,
//   nothing that stands still changes a pixel on the way,
//   what dissolves is a true dissolve: of every group that dissolves every point is between its two ends, and half-way
//     in the middle,
//   the drawing comes to rest after three rounds and then asks for no more frames.
// A NOTE is no problem. It says that little but words and arrows changes in a pair, so the eye should look twice, or
// how far the whole picture is from an exact dissolve where two groups that both dissolve lie on each other.
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '../..');
const app = path.join(root, 'app');
const out = path.resolve(process.env.STRIPS || path.join(os.tmpdir(), 'musicai-strips'));
const look = process.env.LOOK || 'dark';
const pairs = fs.readdirSync(path.join(app, 'src/art')).filter((f) => f.endsWith('-bad.svg')).map((f) => f.slice(0, -8)).sort();
const wanted = process.argv.slice(2);
const unknown = wanted.filter((name) => !pairs.includes(name));
if (unknown.length) { console.error(`There is no pair called ${unknown.join(', ')}.`); process.exit(1); }

// The times of a round, read from the app so that they are never another truth.
const TIMES = Object.fromEntries([...fs.readFileSync(path.join(app, 'src/lessons/moving.ts'), 'utf8').match(/export const TIMES = \{([^}]*)\}/)[1].matchAll(/(\w+): (\d+)/g)].map(([, k, v]) => [k, Number(v)]));
/** The moments of the strip, and between them two more that are only measured: there the dissolve is under way. */
const STATES = [0, 0.25, 0.5, 0.75, 1];
const MEASURED = [0, 0.25, 0.4, 0.5, 0.6, 0.75, 1];
/**
 * How near the moving drawing at an end must be to the still drawing. They are not the same to the last bit: sheets laid on
 * each other are rounded once more than one picture (up to 2 of 255), and a sheet that was painted anew in one place has
 * the edges of its lines a shade different there. So a few pixels may be further off than NEAR, but none further than FAR:
 * a line that is missing, in another place or in another colour is beyond that.
 */
const [NEAR, FEW, FAR] = [3, 400, 24];
const off = (end, dots = 1) => end.most > FAR || end.beyond > FEW * dots * dots;
const said = (end) => `${end.pixels} pixels differ, ${end.beyond} of them by more than ${NEAR}, the most by ${end.most}`;
/** One drawing is so wide here. Two of them with their gap fill the room of the page. */
const EACH = 480;
const ROOM = { width: EACH * 2 + 24, height: (EACH * 3) / 4 + 48 + 40 };
/**
 * Rooms as the pages of the app have them: the pages of the iPad give a drawing 586.66, 609.33, 525.33 or 577.33 pixels
 * (see tools/tests/app/lessons.js, which measures two of those pages themselves), and each room begins between two
 * pixels. DOTS: pixels of the screen to one of the page.
 */
const DOTS = Number(process.env.DOTS || 2);
const REALS = [[586.66, 12.37, 7.61], [609.33, 0.67, 3.33], [525.33, 20.5, 0.25], [577.33, 7.9, 11.5]].map(([each, left, top]) => ({ each, width: each * 2 + 24, height: Math.ceil((each * 3) / 4) + 48 + 40, left, top }));
/**
 * In those rooms a screen has four times the pixels, and there Chromium shades the edge of a slanted line a little
 * differently when it paints it on a sheet of its own than when it paints it with the whole drawing (try a circle: up to
 * 44 of 255, though it lies in the same place). So there a pixel counts as wrong only when it is outside everything its
 * eight neighbours and it have in the other picture: a line that is missing, in another colour, or more than a pixel
 * away. That the drawing is not blurred or cut is measured on its own: it must lie on whole pixels.
 */
const [ODD, ODD_FAR] = [80, 48];
/** Under this share of the picture, little but words and arrows changes between the two ends. */
const LITTLE = 0.05;
/** So many points of a group may be off by rounding where a line ends. */
const GRAINS = 12;

/** The page: the real Picture alone, and a clock that only this script turns. */
const PAGE = `
import { createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { Picture } from ${JSON.stringify(path.join(app, 'src/lessons/views/Picture.tsx'))};
import { StageProvider } from ${JSON.stringify(path.join(app, 'src/lessons/views/stage.tsx'))};
${['music/theme.css', 'music/art.css', 'lessons/views/lessons.css', 'shell/session.css'].map((file) => `import ${JSON.stringify(path.join(app, 'src', file))};`).join('\n')}
let now = 0;
let frames = [];
performance.now = () => now;
window.requestAnimationFrame = (frame) => { frames.push(frame); return frames.length; };
window.cancelAnimationFrame = (id) => { frames[id - 1] = null; };
/** Lets so many milliseconds pass, and draws one frame at their end. */
window.pass = (ms) => { now += ms; const due = frames; frames = []; for (const frame of due) frame?.(now); };
window.waiting = () => frames.filter(Boolean).length;
const page = createRoot(document.getElementById('root'));
window.show = (name) => page.render(name ? h(StageProvider, { value: { instrument: name.startsWith('piano') ? 'piano' : 'guitar' } }, h('main', { className: 'bp-look' }, h(Picture, { key: name, show: { art: name } }))) : null);
`;
/**
 * For the measuring: only what changes on green (.alone hides the sheets that stand still), of that only one sheet
 * (.single, the sheet with .one), and only the words and arrows (.marks) or only what does not dissolve: marks, what
 * glides, a body that moves through its pictures (.movers).
 */
const MASKS = `
.art.alone { background: rgb(0, 255, 0) !important; } .art.alone svg.rests { opacity: 0; }
.art.single svg:not(.one) { opacity: 0; }
.art.marks svg, .art.movers svg { visibility: hidden; }
.art.marks :is([data-m=badMark], [data-m=goodMark]), .art.movers :is([data-m=badMark], [data-m=goodMark], [data-m=glide], [data-m=frames]) { visibility: visible; }
`;

async function build(folder) {
  const load = (name) => import(pathToFileURL(require.resolve(name, { paths: [app] })).href);
  const [{ build: make }, { default: react }] = await Promise.all([load('vite'), load('@vitejs/plugin-react')]);
  const entry = { name: 'strips-page', resolveId: (id) => (id === 'virtual:strips' ? '\0virtual:strips' : null), load: (id) => (id === '\0virtual:strips' ? PAGE : null) };
  await make({
    root: app, configFile: false, logLevel: 'error', base: './', publicDir: false, plugins: [react(), entry],
    build: { outDir: folder, emptyOutDir: true, minify: false, chunkSizeWarningLimit: 99999, rollupOptions: { input: 'virtual:strips', output: { entryFileNames: 'strips.js' } } },
  });
  const styles = fs.readdirSync(path.join(folder, 'assets')).filter((file) => file.endsWith('.css'));
  const page = (room) => `<!doctype html><html${look === 'light' ? ' data-look="light"' : ''}><head><meta charset="utf-8">${styles.map((file) => `<link rel="stylesheet" href="assets/${file}">`).join('')}
<style>html, body { margin: 0; height: auto; } #root { position: relative; width: ${room.width}px; height: ${room.height}px; margin: ${room.top ?? 0}px 0 0 ${room.left ?? 0}px; } .bp-look { padding: 0; }${MASKS}</style></head><body><div id="root"></div><script type="module" src="strips.js"></script></body></html>`;
  fs.writeFileSync(path.join(folder, 'index.html'), page(ROOM));
  REALS.forEach((room, i) => fs.writeFileSync(path.join(folder, `real-${i}.html`), page(room)));
}

/** The words of every card and mistake of the two roads that shows a pair alone, by the name of the pair. */
async function wordsOfPages() {
  const { runnerImport } = await import(pathToFileURL(require.resolve('vite', { paths: [app] })).href);
  const load = async (file) => (await runnerImport(path.join(app, 'src', file), { configFile: false, root: app, logLevel: 'error' })).module;
  const roads = [['guitar', (await load('lessons/guitar.ts')).steps], ['piano', (await load('lessons/piano/road.ts')).steps]];
  const pages = new Map();
  const alone = (show) => (show && 'art' in show && [show.art].flat().length === 1 ? [show.art].flat()[0] : null);
  const put = (show, text) => { const name = alone(show); if (name) pages.set(name, [...(pages.get(name) ?? []), text]); };
  for (const [instrument, steps] of roads) steps.forEach((step, i) => {
    const at = `${instrument}, step ${i + 1}`;
    for (const point of step.points) put(point.show, `Card (${at}) “${point.title}”: ${point.text}`);
    for (const one of step.mistakes) put(one.show, `Mistake (${at}) “${one.mistake}” ${one.notice} What helps: ${one.fix}`);
    for (const drill of step.drills ?? []) put(drill.show, `Exercise (${at}) “${drill.name}”: ${drill.how}`);
    put(step.check?.show, `Check (${at}): ${step.check?.task ?? ''}`);
  });
  return pages;
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
const serve = (folder) => new Promise((resolve) => {
  const server = http.createServer((request, response) => {
    const file = path.join(folder, decodeURIComponent(new URL(request.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
    if (!file.startsWith(folder) || !fs.existsSync(file)) return response.writeHead(404).end();
    response.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(response);
  });
  server.listen(0, '127.0.0.1', () => resolve({ url: `http://127.0.0.1:${server.address().port}/`, stop: () => new Promise((done) => { server.closeAllConnections(); server.close(done); }) }));
});

/** Runs in the page that reads the pictures. */
const READER = `
window.read = async (data) => { const image = new Image(); image.src = 'data:image/png;base64,' + data; await image.decode(); const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height; const pen = canvas.getContext('2d', { willReadFrequently: true }); pen.drawImage(image, 0, 0); return pen.getImageData(0, 0, image.width, image.height); };
/** Where a picture of something on green is not green: 1. */
window.touched = async (pictures, w, h) => { const on = new Uint8Array(w * h); for (const picture of pictures) { const { data } = await window.read(picture); for (let i = 0; i < w * h; i++) if (data[i * 4] !== 0 || data[i * 4 + 1] !== 255 || data[i * 4 + 2] !== 0) on[i] = 1; } return on; };
`;
const coded = (shots) => shots.map((shot) => shot.toString('base64'));
/**
 * How far two pictures of the same size are apart: the largest difference of a pixel in one of its colours, of 255, and
 * how many pixels differ at all. The round corners of the drawing are left out: there the browser cuts sheets that lie on
 * each other a little differently than one picture.
 */
const apart = (page, a, b, corner = 17) => page.evaluate(async ([one, two, round, near]) => {
  const [x, y] = [await window.read(one), await window.read(two)];
  if (x.width !== y.width || x.height !== y.height) return { most: 255, pixels: -1, beyond: -1 };
  const [w, h] = [x.width, x.height];
  let [most, pixels, beyond] = [0, 0, 0];
  for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) {
    if ((u < round || u >= w - round) && (v < round || v >= h - round)) continue;
    const i = (v * w + u) * 4;
    const far = Math.max(Math.abs(x.data[i] - y.data[i]), Math.abs(x.data[i + 1] - y.data[i + 1]), Math.abs(x.data[i + 2] - y.data[i + 2]));
    if (far) pixels++;
    if (far > near) beyond++;
    most = Math.max(most, far);
  }
  return { most, pixels, beyond };
}, [a.toString('base64'), b.toString('base64'), corner, NEAR]);
/**
 * The same for a screen with more pixels: how many pixels of one picture are outside everything that the same pixel and
 * its eight neighbours have in the other one, by more than NEAR, and the most of that. The edge of a line may be shaded
 * differently; a line that is missing, moved by more than a pixel or in another colour may not.
 */
const odd = (page, a, b, corner) => page.evaluate(async ([one, two, round, near]) => {
  const [x, y] = [await window.read(one), await window.read(two)];
  if (x.width !== y.width || x.height !== y.height) return { most: 255, pixels: -1, beyond: -1, strict: -1 };
  const [w, h] = [x.width, x.height];
  const outside = (p, q, u, v) => {
    let far = 0;
    for (let c = 0; c < 3; c++) {
      let [low, high] = [255, 0];
      for (let dv = -1; dv <= 1; dv++) for (let du = -1; du <= 1; du++) {
        const value = q.data[(Math.min(h - 1, Math.max(0, v + dv)) * w + Math.min(w - 1, Math.max(0, u + du))) * 4 + c];
        if (value < low) low = value;
        if (value > high) high = value;
      }
      const here = p.data[(v * w + u) * 4 + c];
      far = Math.max(far, low - here, here - high);
    }
    return far;
  };
  let [most, beyond, pixels, strict] = [0, 0, 0, 0];
  for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) {
    if ((u < round || u >= w - round) && (v < round || v >= h - round)) continue;
    const i = (v * w + u) * 4;
    const plain = Math.max(Math.abs(x.data[i] - y.data[i]), Math.abs(x.data[i + 1] - y.data[i + 1]), Math.abs(x.data[i + 2] - y.data[i + 2]));
    if (!plain) continue;
    pixels++;
    strict = Math.max(strict, plain);
    if (plain <= near) continue;
    const far = Math.max(outside(x, y, u, v), outside(y, x, u, v));
    if (far > near) { beyond++; most = Math.max(most, far); }
  }
  return { most, pixels, beyond, strict };
}, [a.toString('base64'), b.toString('base64'), corner, NEAR]);
const oddOff = (end) => end.beyond < 0 || end.beyond > ODD || end.most > ODD_FAR;
const oddSaid = (end) => `${end.beyond} pixels are outside everything around them in the other picture, the most by ${end.most} (${end.pixels} pixels differ at all, the most by ${end.strict})`;
/**
 * Does what stands still keep its pixels? `covers` are pictures of the sheets that change alone, on a green ground, at the
 * same moments as `shots`: where all of them are green, nothing changes, and there every shot must be like the first one,
 * to the last bit.
 */
const flicker = (page, shots, covers) => page.evaluate(async ([pictures, grounds]) => {
  const first = await window.read(pictures[0]);
  const [w, h] = [first.width, first.height];
  const changes = await window.touched(grounds, w, h);
  const changed = [];
  for (const picture of pictures.slice(1)) {
    const { data } = await window.read(picture);
    let n = 0;
    for (let i = 0; i < w * h; i++) if (!changes[i] && (first.data[i * 4] !== data[i * 4] || first.data[i * 4 + 1] !== data[i * 4 + 1] || first.data[i * 4 + 2] !== data[i * 4 + 2])) n++;
    changed.push(n);
  }
  return { still: w * h - changes.reduce((sum, v) => sum + v, 0), all: w * h, changed };
}, [coded(shots), coded(covers)]);
/**
 * Is the dissolve a true one? `shots` are the drawing at the moments `states`, the first at 0 and the last at 1. `movers`
 * are pictures, on green, of what does not dissolve (marks, what glides, a body that moves through its pictures) at the
 * same moments, and `marks` of the words and arrows alone. Everywhere else every point must at every moment be between its
 * colour in the wrong drawing and its colour in the right one, and half-way between them in the middle of the change.
 * Two ways that were both there in full, a ground that showed through, or a place that grew lighter and darker again
 * would be outside that. A point is measured against what it and its eight neighbours have at the two ends: while two
 * ways are added up the browser paints them on a sheet of their own, and there the edge of a line is shaded a little
 * differently than at the ends. Returns for each moment how many points are outside (by more than `slack` of 255), how
 * many are not half-way in the middle, and what share of the picture changes at all apart from the marks.
 */
const dissolved = (page, shots, movers, marks, states, slack = 6) => page.evaluate(async ([pictures, moving, marked, moments, give]) => {
  const all = [];
  for (const picture of pictures) all.push(await window.read(picture));
  const [first, last] = [all[0], all.at(-1)];
  const [w, h] = [first.width, first.height];
  const other = await window.touched(moving, w, h);
  const words = await window.touched(marked, w, h);
  // For every point and colour: the least and the most that it and its neighbours have at either end, and half-way.
  const [low, high, halfLow, halfHigh] = [new Uint8Array(w * h * 3).fill(255), new Uint8Array(w * h * 3), new Float32Array(w * h * 3).fill(255), new Float32Array(w * h * 3)];
  for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) for (let dv = -1; dv <= 1; dv++) for (let du = -1; du <= 1; du++) {
    const [i, k] = [(v * w + u) * 3, (Math.min(h - 1, Math.max(0, v + dv)) * w + Math.min(w - 1, Math.max(0, u + du))) * 4];
    for (let c = 0; c < 3; c++) {
      const [a, b] = [first.data[k + c], last.data[k + c]];
      if (Math.min(a, b) < low[i + c]) low[i + c] = Math.min(a, b);
      if (Math.max(a, b) > high[i + c]) high[i + c] = Math.max(a, b);
      if ((a + b) / 2 < halfLow[i + c]) halfLow[i + c] = (a + b) / 2;
      if ((a + b) / 2 > halfHigh[i + c]) halfHigh[i + c] = (a + b) / 2;
    }
  }
  const outside = [];
  let [notHalf, differs] = [0, 0];
  for (let i = 0; i < w * h; i++) if (!words[i] && [0, 1, 2].some((c) => Math.abs(first.data[i * 4 + c] - last.data[i * 4 + c]) > 12)) differs++;
  for (const [n, { data }] of all.entries()) {
    let out = 0;
    for (let i = 0; i < w * h; i++) {
      if (other[i]) continue;
      if ([0, 1, 2].some((c) => data[i * 4 + c] < low[i * 3 + c] - give || data[i * 4 + c] > high[i * 3 + c] + give)) out++;
      if (moments[n] === 0.5 && [0, 1, 2].some((c) => data[i * 4 + c] < halfLow[i * 3 + c] - give || data[i * 4 + c] > halfHigh[i * 3 + c] + give)) notHalf++;
    }
    outside.push(out);
  }
  return { outside, notHalf, share: differs / (w * h), judged: w * h - other.reduce((sum, v) => sum + v, 0) };
}, [coded(shots), coded(movers), coded(marks), states, slack]);

(async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'musicai-strips-page-'));
  await build(folder);
  const pages = await wordsOfPages();
  const site = await serve(folder);
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: ROOM.width, height: ROOM.height }, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
  const page = await context.newPage();
  const fine = await browser.newContext({ viewport: { width: Math.ceil(Math.max(...REALS.map((room) => room.width + room.left))) + 20, height: Math.max(...REALS.map((room) => room.height)) + 40 }, deviceScaleFactor: DOTS, reducedMotion: 'no-preference' });
  const reals = [];
  for (const room of REALS) reals.push({ room, on: await fine.newPage() });
  const problems = [];
  const notes = [];
  for (const one of [page, ...reals.map(({ on }) => on)]) {
    one.on('console', (m) => { if (m.type() === 'error') problems.push(`console: ${m.text()}`); });
    one.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
  }
  await page.goto(site.url);
  for (const [i, { on }] of reals.entries()) await on.goto(`${site.url}real-${i}.html`);
  for (const one of [page, ...reals.map(({ on }) => on)]) await one.evaluate(() => document.fonts.ready);
  const sheet = await context.newPage();
  await sheet.addScriptTag({ content: READER });
  const paper = await context.newPage();
  fs.mkdirSync(out, { recursive: true });
  const strips = [];
  const escaped = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');

  /** The drawing of a pair on a page, and what can be done with it there. */
  const drawingOn = async (on, name) => {
    await on.evaluate((n) => window.show(n), name);
    const figure = on.locator('figure.moving');
    await figure.waitFor();
    const art = figure.locator('.art');
    await art.evaluate((el) => { for (const one of el.children) if (!one.querySelector('[data-m]')) one.classList.add('rests'); });
    return {
      figure, art,
      goTo: async (state) => {
        // Held on the wrong way and let go, the time of the drawing begins at this moment.
        await figure.locator('button.bad').click();
        await figure.locator('button.bad').click();
        // The change begins when the wrong way has been held to its end: 0 is the moment before.
        await on.evaluate((ms) => window.pass(ms), TIMES.wrong + state * TIMES.change - (state ? 0 : 1));
        // The caption follows with the next drawing of the page.
        await on.waitForFunction((phase) => document.querySelector('figure.moving').dataset.phase === phase, state === 0 ? 'wrong' : state === 1 ? 'right' : 'change', { polling: 50 });
      },
      /** Shows only a part of the drawing, on green: 'alone' what changes, 'marks' words and arrows, 'movers' what does not dissolve. */
      only: (what, sheet = -1) => art.evaluate((el, [kinds, n]) => {
        el.className = el.className.replace(/ (alone|marks|movers|single)\b/g, '') + kinds.map((kind) => ` ${kind}`).join('') + (n < 0 ? '' : ' single');
        [...el.children].forEach((one, i) => one.classList.toggle('one', i === n));
      }, [what, sheet]),
      /** The sheets in which something dissolves, by their number. */
      dissolving: () => art.evaluate((el) => [...el.children].flatMap((one, i) => (one.querySelector('[data-m=bad], [data-m=good]') ? [i] : []))),
      /** The still drawing of one way in the place of the moving one. After this the moving one is gone. */
      still: async (way) => {
        await art.evaluate((el, svg) => { el.innerHTML = svg; }, fs.readFileSync(path.join(app, `src/art/${name}-${way}.svg`), 'utf8'));
        return art.screenshot();
      },
    };
  };

  for (const name of wanted.length ? wanted : pairs) {
    const { figure, art, goTo, only, still, dissolving } = await drawingOn(page, name);
    const shots = [];
    const told = [];
    for (const state of MEASURED) {
      await goTo(state);
      shots.push({ state, whole: STATES.includes(state) ? await figure.screenshot() : null, art: await art.screenshot() });
      told.push(await figure.evaluate((el) => {
        const first = (q) => el.querySelector(q);
        const way = (q) => (first(q) ? (first(q).getAttribute('display') === 'none' ? 0 : Number(first(q).getAttribute('opacity') ?? 1)) : '-');
        const frame = first('[data-m=frames]') ? [...first('[data-m=frames]').children].findIndex((g) => g.getAttribute('display') !== 'none') : '-';
        const short = (value) => (typeof value === 'number' ? Math.round(value * 100) / 100 : value);
        return `wrong ${short(way('[data-m=bad]'))}, its marks ${short(way('[data-m=badMark]'))}; right ${short(way('[data-m=good]'))}, its marks ${short(way('[data-m=goodMark]'))}${frame === '-' ? '' : `; picture ${frame}`}`;
      }));
    }
    // The same moments again, with only a part of the drawing on green: what changes at all, what does not dissolve, the marks.
    const masks = { alone: [], movers: [], marks: [] };
    const groups = (await dissolving()).map((sheet) => ({ sheet, alone: [], movers: [] }));
    for (const state of MEASURED) {
      await goTo(state);
      for (const [kind, classes] of [['alone', ['alone']], ['movers', ['alone', 'movers']], ['marks', ['alone', 'marks']]]) { await only(classes); masks[kind].push(await art.screenshot()); }
      // And every sheet in which something dissolves alone.
      for (const group of groups) for (const [kind, classes] of [['alone', ['alone']], ['movers', ['alone', 'movers']]]) { await only(classes, group.sheet); group[kind].push(await art.screenshot()); }
      await only([]);
    }
    // What is the same in both drawings must not change on the way.
    const stood = await flicker(sheet, shots.map((shot) => shot.art), masks.alone);
    if (stood.changed.some(Boolean)) problems.push(`${name}: what stands still does not: ${stood.changed.join(', ')} pixels change at ${MEASURED.slice(1).join(', ')}`);
    // What dissolves must be between its two ends at every moment, and half-way in the middle: every group by itself,
    // to the point. Two ways both there in full, the ground through a hand or a place that grows lighter would show here.
    for (const [n, group] of groups.entries()) {
      const own = await dissolved(sheet, group.alone, group.movers, masks.marks, MEASURED);
      if (process.env.KEEP) for (const [i, state] of MEASURED.entries()) { fs.writeFileSync(path.join(out, `${name}-group${n + 1}-${state}.png`), group.alone[i]); fs.writeFileSync(path.join(out, `${name}-group${n + 1}-${state}-movers.png`), group.movers[i]); }
      if (own.outside.some((count) => count > GRAINS)) problems.push(`${name}: the dissolve is not a true one: in its ${n + 1}. group, at ${MEASURED.filter((_, i) => own.outside[i] > GRAINS).join(', ')} of the change, ${own.outside.filter((count) => count > GRAINS).join(', ')} points are outside their two ends (two ways at once, the ground through a hand, or a place that grows lighter)`);
      if (own.notHalf > GRAINS) problems.push(`${name}: the dissolve is not a true one: in its ${n + 1}. group, in the middle of the change, ${own.notHalf} points are not half-way between their two ends`);
    }
    // The whole picture. With one group it is exact as well. Where two groups that both dissolve lie on each other with
    // something still between them, each is half there in the middle, and what is under the upper one shows through it
    // by a quarter at most: never more than that may be missing to the exact mix, and how much there is of it is noted.
    const truth = await dissolved(sheet, shots.map((shot) => shot.art), masks.movers, masks.marks, MEASURED);
    const far = await dissolved(sheet, shots.map((shot) => shot.art), masks.movers, masks.marks, MEASURED, 6 + 64);
    if (groups.length < 2 && (truth.outside.some((count) => count > GRAINS) || truth.notHalf > GRAINS)) problems.push(`${name}: the dissolve is not a true one: ${truth.outside.join(', ')} points are outside their two ends at ${MEASURED.join(', ')} of the change, ${truth.notHalf} are not half-way in the middle`);
    if (far.outside.some((count) => count > GRAINS) || far.notHalf > GRAINS) problems.push(`${name}: the dissolve is not a true one: ${Math.max(...far.outside)} points are further outside their two ends than two groups on each other explain, ${far.notHalf} are further from half-way in the middle`);
    const inexact = groups.length > 1 && (truth.outside.some((count) => count > GRAINS) || truth.notHalf > GRAINS);
    if (inexact) notes.push(`${name}: ${groups.length} groups dissolve on each other with something still between them. In the middle of the change ${truth.notHalf} points (${((truth.notHalf / truth.judged) * 100).toFixed(1)} %) are not exactly half-way between the two drawings, and ${Math.max(...truth.outside)} are for a moment outside both: what lies under a hand that goes shows through it by up to a quarter.`);
    if (truth.share < LITTLE) notes.push(`${name}: apart from words and arrows only ${(truth.share * 100).toFixed(1)} % of the picture differs between the two ways. Does the movement show the mistake, or do only the labels say it?`);
    // After three rounds it rests, and nothing is left running.
    await figure.locator('button.bad').click();
    await figure.locator('button.bad').click();
    for (let i = 0; i < 200 && await page.evaluate(() => window.waiting()); i++) await page.evaluate(() => window.pass(100));
    await page.waitForFunction(() => document.querySelector('figure.moving').dataset.resting === 'true', null, { timeout: 3000, polling: 50 }).catch(() => problems.push(`${name}: it does not come to rest`));
    const rest = await art.screenshot();
    // The two ends must be the two drawings: each still drawing is put into the same place.
    const drawings = { bad: await still('bad'), good: await still('good') };
    const ends = [await apart(sheet, shots[0].art, drawings.bad), await apart(sheet, shots.at(-1).art, drawings.good)];
    if (off(ends[0])) problems.push(`${name}: at 0 it is not the wrong drawing: ${said(ends[0])}`);
    if (off(ends[1])) problems.push(`${name}: at 1 it is not the right drawing: ${said(ends[1])}`);
    const rested = await apart(sheet, rest, drawings.good);
    if (off(rested)) problems.push(`${name}: at rest it is not the right drawing: ${said(rested)}`);
    await page.evaluate(() => window.show(''));
    if (await page.evaluate(() => window.waiting())) problems.push(`${name}: a frame is still asked for after the page is gone`);

    // The ends once more where the pages of the app put the drawing: in rooms that are no whole number of pixels wide
    // and begin between two pixels, on a screen with two pixels to one of the page.
    const realEnds = [];
    for (const { room, on } of reals) {
      const there = await drawingOn(on, name);
      const box = await there.art.evaluate((el) => {
        const [r, room] = [el.getBoundingClientRect(), el.parentElement.getBoundingClientRect()];
        const sheets = [...el.children].map((one) => one.getBoundingClientRect());
        return {
          edges: [r.left, r.top, r.width, r.height].map((v) => v * devicePixelRatio),
          lost: [(room.width - r.width) * devicePixelRatio, (room.height - r.height) * devicePixelRatio],
          inside: r.left >= room.left - 0.01 && r.top >= room.top - 0.01 && r.right <= room.right + 0.01 && r.bottom <= room.bottom + 0.01,
          sheets: sheets.every((one) => [one.left - r.left, one.top - r.top, one.width - r.width, one.height - r.height].every((v) => Math.abs(v) < 0.01)),
          room: [room.left, room.top, room.width, room.height].map((v) => v * devicePixelRatio),
        };
      });
      if (box.edges.some((v) => Math.abs(v - Math.round(v)) > 0.01) || !box.inside || !box.sheets || box.lost.some((v) => v < -0.01 || v > 5)) problems.push(`${name}: in a room of ${room.each} pixels the drawing does not lie on whole pixels of the screen, or not within four of them in its room, or a sheet lies elsewhere: ${JSON.stringify(box)}`);
      const held = {};
      for (const way of ['bad', 'good']) {
        await there.figure.locator(`button.${way}`).click();
        await on.waitForFunction((w) => document.querySelector(`figure.moving button.${w}`).getAttribute('aria-pressed') === 'true', way, { polling: 50 });
        held[way] = await there.art.screenshot();
      }
      const stills = { bad: await there.still('bad'), good: await there.still('good') };
      for (const way of ['bad', 'good']) {
        const end = await odd(sheet, held[way], stills[way], 17 * DOTS);
        realEnds.push(end);
        if (oddOff(end)) problems.push(`${name}: in a room of ${room.each} pixels the ${way === 'bad' ? 'wrong' : 'right'} way is not the ${way === 'bad' ? 'wrong' : 'right'} drawing: ${oddSaid(end)}`);
        // To look at when they are off: both pictures beside the strip.
        if (oddOff(end) || process.env.KEEP) { fs.writeFileSync(path.join(out, `${name}-${room.each}-${way}-moving.png`), held[way]); fs.writeFileSync(path.join(out, `${name}-${room.each}-${way}-still.png`), stills[way]); }
      }
      await on.evaluate(() => window.show(''));
    }

    const on = (pages.get(name) ?? ['It stands on no page of the two roads.']).map((text) => `<p>${escaped(text)}</p>`).join('');
    const strip = shots.filter(({ whole }) => whole);
    const pictures = strip.map(({ state, whole }) => `<figure><img src="data:image/png;base64,${whole.toString('base64')}"><figcaption>${['0', '1/4', '1/2', '3/4', '1'][STATES.indexOf(state)]} &nbsp; <small>${told[MEASURED.indexOf(state)]}</small></figcaption></figure>`).join('');
    const sound = !ends.some((end) => off(end)) && !realEnds.some(oddOff);
    const html = `<section><h1>${name} <small>${sound ? 'both ends are the two drawings' : 'THE ENDS ARE NOT THE DRAWINGS'}, ${stood.changed.some(Boolean) ? 'WHAT STANDS STILL FLICKERS' : `${Math.round((stood.still / stood.all) * 100)} % of the picture stands still and keeps every pixel`}${inexact ? `, ${groups.length} groups dissolve on each other: ${((truth.notHalf / truth.judged) * 100).toFixed(1)} % not exactly half-way in the middle` : ''}${truth.share < LITTLE ? `, LITTLE BUT THE MARKS CHANGES (${(truth.share * 100).toFixed(1)} %)` : ''}</small></h1>${on}<div>${pictures}</div></section>`;
    strips.push(html);
    const style = `<style>body { margin: 0; background: #2b2b2b; color: #fff; font: 15px/1.3 system-ui, sans-serif; } section { padding: 8px 8px 12px; display: inline-block; max-width: ${(EACH + 6) * STATES.length}px; } h1 { font-size: 20px; margin: 0 0 6px; } p { margin: 0 0 6px; opacity: .85; } small { font-weight: 400; opacity: .7; font-size: 13px; } div { display: flex; gap: 6px; } figure { margin: 0; } img { display: block; } figcaption { padding-top: 3px; }</style>`;
    await paper.setContent(`<!doctype html>${style}<body>${html}</body>`);
    await paper.locator('section').screenshot({ path: path.join(out, `${name}.png`) });
    console.log(`${name}: from the two drawings the ends are at most ${ends[0].most} and ${ends[1].most} of 255 (${ends[0].beyond} and ${ends[1].beyond} pixels more than ${NEAR}); in ${reals.length} rooms as the app has them at most ${Math.max(...realEnds.map((end) => end.beyond))} pixels are outside what is around them in the drawing (edges shaded differently: up to ${Math.max(...realEnds.map((end) => end.strict))} of 255); ${stood.still} of ${stood.all} pixels stand still, of these change: ${stood.changed.join(' ')}; ${groups.length} groups dissolve; of the whole picture outside the two ends: ${truth.outside.join(' ')}, not half-way: ${truth.notHalf}; ${(truth.share * 100).toFixed(1)} % differs apart from the marks`);
  }

  // One sheet with all of them, two beside each other and half as large.
  await paper.setViewportSize({ width: 2480, height: 1200 });
  await paper.setContent(`<!doctype html><style>body { margin: 0; background: #2b2b2b; color: #fff; font: 15px/1.3 system-ui, sans-serif; width: 2480px; display: grid; grid-template-columns: 1fr 1fr; align-items: end; } section { padding: 8px; zoom: 0.5; } h1 { font-size: 26px; margin: 0 0 6px; } p { margin: 0 0 6px; opacity: .85; font-size: 19px; } small { font-weight: 400; opacity: .7; font-size: 18px; } div { display: flex; gap: 6px; } figure { margin: 0; } img { display: block; } figcaption { padding-top: 3px; font-size: 20px; }</style><body>${strips.join('')}</body>`);
  await paper.screenshot({ path: path.join(out, 'all.png'), fullPage: true });

  await browser.close();
  await site.stop();
  fs.rmSync(folder, { recursive: true });
  console.log(`\nThe strips are in ${out}`);
  if (notes.length) console.log(`NOTES:\n${notes.join('\n')}`);
  console.log(problems.length ? `PROBLEMS:\n${problems.join('\n')}` : 'no problems');
  process.exit(problems.length ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(1); });
