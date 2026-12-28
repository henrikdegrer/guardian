// The look in the browser: every button answers the finger, the longest chord names and titles fit on both iPads, the cut
// of the display face arrives, brass stays out of the settings, and the bar round the page follows the look.
// What needs no browser (where colours may stand, what brass may mean, contrast) is tools/tests/look.mjs.
const fs = require('fs');
const path = require('path');
const { built, library, answerTicks } = require('./kit');

const root = path.resolve(__dirname, '../../..');
const DAY = 86_400_000;
const NOW = +new Date('2027-04-08T18:00:00');
const STEPS = [...fs.readFileSync(path.join(root, 'app/src/lessons/guitar.ts'), 'utf8').matchAll(/^ {4}id: '([^']+)'/gm)].map(([, id]) => id);
/** A guitar player who has finished the first five steps and has begun the next one. */
const PLAYER = { done: Object.fromEntries(STEPS.slice(0, 5).map((id, i) => [id, { at: NOW - (5 - i) * DAY, how: 'lesson' }])), cards: Object.fromEntries(STEPS.slice(0, 5).map((id) => [id, 9])), sessions: [2, 1].map((ago) => ({ at: NOW - ago * DAY, step: STEPS[5], minutes: 20, long: true })), start: 'nothing' };
/** A piano player who has finished the first two steps and has begun the third. */
const PIANIST = { v: 1, done: Object.fromEntries(['sit-and-sound', 'tune-by-ear'].map((id, i) => [id, { at: NOW - (4 - i) * DAY, how: 'lesson' }])), cards: { 'sit-and-sound': 9, 'tune-by-ear': 9 }, sessions: [2, 1].map((ago) => ({ at: NOW - ago * DAY, step: 'read-by-step', minutes: 15, long: true })), start: 'nothing' };
/** The iPad of 13 inches and the one of 11 inches, both lying on their side. */
const SIZES = [[1376, 1032], [1194, 834]];
/** The music itself does not go down under a finger: while it plays, any touch pauses it. */
const MUSIC = '.staffbar, .piano-bar';
/** The plates of brass, which go down on their lip. */
const PLATE = '.bp-main:not(.done), .bp-go, .piano-go';
/** The margin of a bar of the chord chart, as fit.ts leaves it free. The check of the chord names (nameFaults) counts on it. */
const MARGIN = Number(/export const PAD = (\d+);/.exec(fs.readFileSync(path.join(root, 'app/src/stand/fit.ts'), 'utf8'))?.[1]);

/** No sound, and time that follows the clock of the page. */
function quiet() {
  const node = () => new Proxy(function () {}, { get: (t, k) => (k in t ? t[k] : k === Symbol.toPrimitive ? () => 0 : (t[k] = k === 'connect' ? (x) => x : node())), apply: () => undefined, set: (t, k, v) => ((t[k] = v), true) });
  const born = performance.now();
  window.AudioContext = class {
    state = 'running'; sampleRate = 8000; destination = node(); outputLatency = 0;
    get currentTime() { return (performance.now() - born) / 1000; }
    resume() { return Promise.resolve(); } suspend() { return Promise.resolve(); }
    createGain() { return node(); } createOscillator() { return node(); } createBufferSource() { return node(); } createDynamicsCompressor() { return node(); }
    createBuffer(channels, length) { const data = new Float32Array(length); return { getChannelData: () => data, length, duration: length / 8000 }; }
    decodeAudioData() { return Promise.resolve(this.createBuffer(1, 800)); }
  };
}

/** What is wrong with the names of chords and the titles on the page: cut off, on each other, or too small for a stand. */
function nameFaults(least) {
  const MARGIN = 24;
  const faults = new Set();
  const seen = (el) => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 && !el.closest('[hidden]'); };
  const size = (el) => parseFloat(getComputedStyle(el).fontSize);
  const paper = document.querySelector('.bp-paper, .bp-sheet')?.getBoundingClientRect();
  const sizes = {};
  for (const kind of ['.chordbig', '.chordname', '.abcjs-chord']) {
    const all = [...document.querySelectorAll(`.bp-stage ${kind}`)].filter((el) => seen(el) && el.textContent.trim()).map((el) => ({ el, box: el.getBoundingClientRect() }));
    if (!all.length) continue;
    sizes[kind] = Math.round(Math.min(...all.map(({ el }) => size(el))) * 10) / 10;
    for (const { el, box } of all) {
      if (paper && (box.left < paper.left - 1 || box.right > paper.right + 1 || box.right > innerWidth)) faults.add(`${kind} "${el.textContent}" is cut off at the side`);
      const bar = el.closest('.bar');
      const room = (bar?.querySelector('.paper') ?? bar)?.getBoundingClientRect();
      if (room && box.right > room.right + (kind === '.chordname' ? 12 : 1)) faults.add(`${kind} "${el.textContent}" reaches out of its bar`);
      // In the chart a name is fitted into its bar less the margin of the bar (PAD in fit.ts). A name that is measured
      // too narrow is drawn too large and uses that margin up long before it leaves the bar.
      if (kind === '.chordbig' && bar && box.right > bar.getBoundingClientRect().right - MARGIN + 1) faults.add(`${kind} "${el.textContent}" comes within ${Math.round(bar.getBoundingClientRect().right - box.right)} px of the edge of its bar, and ${MARGIN} px is the margin`);
      // Chord names are set in the sturdy cut of the display face, which is made for small sizes.
      if (!/"opsz" 12\b/.test(getComputedStyle(el).fontVariationSettings)) faults.add(`${kind} "${el.textContent}" is not set in the sturdy cut (${getComputedStyle(el).fontVariationSettings})`);
    }
    // Two names that share a bar keep a clear gap between them.
    if (kind === '.chordbig') for (const bar of new Set(all.map(({ el }) => el.closest('.bar')).filter(Boolean))) {
      const inBar = all.filter(({ el }) => el.closest('.bar') === bar).sort((a, b) => a.box.left - b.box.left);
      inBar.slice(1).forEach((b, i) => { const gap = b.box.left - inBar[i].box.right; if (Math.abs(b.box.top - inBar[i].box.top) < 4 && gap < 0.3 * size(b.el)) faults.add(`${kind} "${inBar[i].el.textContent}" and "${b.el.textContent}" stand ${gap.toFixed(1)} px apart, less than 0.3 of their size`); });
    }
    // Two names in one line must not touch.
    all.sort((a, b) => a.box.left - b.box.left);
    all.forEach((a, i) => { for (const b of all.slice(i + 1)) if (b.box.left < a.box.right - 0.5 && b.box.top < a.box.bottom - 2 && a.box.top < b.box.bottom - 2) faults.add(`${kind} "${a.el.textContent}" and "${b.el.textContent}" lie on each other`); });
    if (least?.[kind] && sizes[kind] < least[kind] - 0.1) faults.add(`${kind} is set in ${sizes[kind]} px, and ${least[kind]} px is the least`);
  }
  for (const el of document.querySelectorAll('.bp-what i, .bp-three button b, .bp-list li button > b, .bp-about h2')) {
    if (!seen(el)) continue;
    const box = el.getBoundingClientRect();
    if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline') faults.add(`the title "${el.textContent}" is cut off`);
    if (box.right > innerWidth + 1 || box.left < -1) faults.add(`the title "${el.textContent}" sticks out of the page`);
  }
  return { faults: [...faults], sizes };
}

module.exports = async (part) => {
  const { ok, newPage, site } = part;
  const theme = fs.readFileSync(path.join(root, 'app/src/music/theme.css'), 'utf8');
  const list = (selector) => Object.fromEntries([...new RegExp(`\\n${selector.replace(/[[\]]/g, '\\$&')} \\{([\\s\\S]*?)\\n\\}`).exec(theme)[1].replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()]));
  const dark = list(':root');
  const light = { ...dark, ...list(":root[data-look='light']") };
  const rgbOf = (hex) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;

  /** The app with a player who has begun, on one instrument. */
  async function open({ instrument = 'guitar', size = SIZES[0], motion = 'no-preference', stored = {} } = {}) {
    const opened = await newPage({ viewport: { width: size[0], height: size[1] }, reducedMotion: motion });
    const { page } = opened;
    page.setDefaultTimeout(6000);
    await page.clock.install({ time: NOW });
    await page.addInitScript(quiet);
    await page.addInitScript((all) => {
      if (sessionStorage.filled) return;
      sessionStorage.filled = '1';
      for (const [key, value] of Object.entries(all)) localStorage.setItem(key, value);
    }, { 'guitair.instrument': instrument, 'guitair.lessons': JSON.stringify(PLAYER), 'guitair.lessons.piano': JSON.stringify({ v: 1, start: 'found' }), ...stored });
    await page.goto(site.url);
    await page.locator('.bp-top:visible').waitFor();
    const go = (ms) => page.clock.runFor(ms);
    await go(400);
    const tap = async (selector, ms = 700) => { await page.locator(selector).first().click(); await go(ms); };
    /** Stops the time of the page. From then on it only moves with go(). */
    const freeze = async () => page.clock.pauseAt(await page.evaluate(() => Date.now()) + 250);
    /** Opens a song from the list, wherever the app is. */
    const song = async (id) => {
      if (await page.locator('.bp-stage').count()) { await page.click('[data-do=leave]'); await go(400); }
      if (!(await page.locator('.bp-list:visible').count())) { await page.click('[data-do=songs]:visible'); await go(300); }
      await page.evaluate((s) => document.querySelector(`.bp-list [data-song="${s}"]`).click(), id);
      await go(800);
    };
    return { ...opened, go, tap, song, freeze };
  }

  /** Holds every button of the page down, one after the other, without pressing it, and says what is wrong with its answer. */
  async function fingers(page, where, { still = false } = {}) {
    // What slides in or out when the page changes has come to rest by then.
    await page.waitForTimeout(400);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('DOM.enable');
    await cdp.send('CSS.enable');
    const marks = await page.evaluate(([music, plate]) => {
      const all = [];
      for (const el of document.querySelectorAll('button, select, a[href], label.file, label.page-next')) {
        const box = el.getBoundingClientRect();
        if (!box.width || !box.height || el.closest('[hidden]') || getComputedStyle(el).visibility === 'hidden') continue;
        el.dataset.finger = String(all.length);
        const where = el.closest('[class*="bp-"], [class*="ls-"], [class*="pl-"], .settings, .strings, .piano')?.className.split(' ')[0] ?? '';
        // "waits": a button that has only just come under the finger and still ignores the second tap of a double tap.
        const kind = el.matches(':disabled') ? 'off' : el.matches(music) ? 'music' : el.closest('[data-wait]') ? 'waits' : el.matches(plate) ? 'plate' : 'button';
        // How a button answers that takes no fill.
        const own = el.matches('.bp-pause') ? 'background-color' : el.matches('button.page-picture, .rv-pages button') ? 'filter' : '';
        all.push({ n: all.length, name: `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? `.${el.className.trim().split(/\s+/).join('.')}` : ''}${el === el.closest(`.${where}`) ? '' : ` in .${where}`}`, said: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 24), kind, own });
      }
      return all;
    }, [MUSIC, PLATE]);
    const { root: doc } = await cdp.send('DOM.getDocument', { depth: 0 });
    const READ = (n) => {
      const el = document.querySelector(`[data-finger="${n}"]`);
      // What is on its way in time is named first and then brought to its end.
      const moving = [...el.getAnimations(), ...[...el.children].flatMap((child) => child.getAnimations())];
      const running = [...new Set(moving.map((one) => one.transitionProperty).filter(Boolean))].sort();
      for (const one of moving) one.finish();
      const c = getComputedStyle(el);
      // The two bars of "Pause" answer themselves: the button round them has no ground.
      const bars = el.matches('.bp-pause') ? getComputedStyle(el.querySelector('i')) : null;
      const inner = bars?.backgroundColor ?? '';
      const beside = el.nextElementSibling ?? el.previousElementSibling;
      const at = (b) => (b ? [b.left, b.top, b.width, b.height].map(Math.round).join() : '');
      const strip = getComputedStyle(el, '::after');
      // A corner is sharp if it has no radius, no line of the button's own border runs into it, and nothing round it
      // cuts it. The quiet fill would show such a button as a bare box.
      let cut = false;
      for (let at = el.parentElement, up = 0; at && up < 4 && !cut; at = at.parentElement, up += 1) { const a = getComputedStyle(at); cut = a.overflowX !== 'visible' && parseFloat(a.borderTopLeftRadius) > 0; }
      const sharp = cut ? '' : [['upper left', c.borderTopLeftRadius, c.borderTopWidth, c.borderLeftWidth], ['upper right', c.borderTopRightRadius, c.borderTopWidth, c.borderRightWidth], ['lower right', c.borderBottomRightRadius, c.borderBottomWidth, c.borderRightWidth], ['lower left', c.borderBottomLeftRadius, c.borderBottomWidth, c.borderLeftWidth]].filter(([, radius, one, other]) => !parseFloat(radius) && !parseFloat(one) && !parseFloat(other)).map(([name]) => name).join(', ');
      return {
        sharp,
        look: [c.transform, c.boxShadow, c.filter, c.clipPath, inner].join(' | '), moved: c.transform !== 'none', fill: /inset/.test(c.boxShadow) && c.boxShadow !== 'none',
        box: [el.offsetWidth, el.offsetHeight, el.clientWidth, el.clientHeight].join(), beside: at(beside?.getBoundingClientRect()), page: [document.documentElement.scrollWidth, document.documentElement.scrollHeight].join(),
        time: (bars ?? c).transitionDuration, delay: (bars ?? c).transitionDelay, running, clip: c.clipPath, filter: c.filter, radius: c.borderTopLeftRadius, radii: [c.borderTopLeftRadius, c.borderTopRightRadius, c.borderBottomRightRadius, c.borderBottomLeftRadius].join(' '),
        corner: c.getPropertyValue('--plate').trim(), border: c.borderTopWidth, strip: strip.content !== 'none' && strip.position === 'absolute' ? strip.height : '',
      };
    };
    const faults = [];
    const kinds = new Map();
    for (const mark of marks) {
      const rest = await page.evaluate(READ, mark.n);
      const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: doc.nodeId, selector: `[data-finger="${mark.n}"]` });
      await cdp.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: ['active'] });
      const held = await page.evaluate(READ, mark.n);
      await cdp.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [] });
      const back = await page.evaluate(READ, mark.n);
      const it = `${where}: ${mark.name} "${mark.said}"`;
      const answers = held.look !== rest.look;
      if (mark.kind === 'off' || mark.kind === 'music' || mark.kind === 'waits') {
        if (answers) faults.push(`${it} is ${{ off: 'switched off', music: 'music', waits: 'still waiting for the end of a double tap' }[mark.kind]} and still answers the finger`);
        // A bar of the music takes and leaves its brass line at once: nothing of it moves in time.
        if (mark.kind === 'music' && !/^0s(, 0s)*$/.test(rest.time)) faults.push(`${it} is music and changes in ${rest.time}, not at once`);
      } else {
        if (!answers) faults.push(`${it} does not answer the finger`);
        if (mark.kind === 'plate' && held.moved === still) faults.push(`${it} ${still ? 'moves although motion is reduced' : 'is a plate of brass and does not go down'}`);
        if (mark.kind === 'button' && (held.moved || !mark.own && !held.fill || mark.own && held.fill)) faults.push(`${it} should take ${mark.own ? 'its own answer' : 'the quiet fill'} and nothing else`);
        // A level in "About" is a row between two lines. Its fill is the band of the row, as the ground of the chosen level is.
        if (mark.kind === 'button' && !mark.own && rest.sharp && !/ in \.bp-facts$/.test(mark.name)) faults.push(`${it} shows the fill as a bare box: its corners (${rest.sharp}) are not round`);
        if (!/0\.08s/.test(held.time)) faults.push(`${it} goes down in ${held.time}, not in 80 ms`);
        if (!/0\.12s/.test(rest.time)) faults.push(`${it} comes back in ${rest.time}, not in 120 ms`);
        // The times are worth nothing if they belong to another property: what answers must be on its way in time,
        // down and back, and must not wait before it starts.
        const ways = mark.kind === 'plate' ? (still ? ['filter'] : ['clip-path', 'filter', 'transform']) : [mark.own || 'box-shadow'];
        for (const [way, read] of [['down', held], ['back', back]]) {
          const missing = ways.filter((one) => !read.running.includes(one));
          if (missing.length) faults.push(`${it} goes ${way} at once: ${missing.join(', ')} ${missing.length > 1 ? 'do' : 'does'} not move in time (in time: ${read.running.join(', ') || 'nothing'})`);
        }
        if (!/^0s(, 0s)*$/.test(held.delay) || !/^0s(, 0s)*$/.test(rest.delay)) faults.push(`${it} waits ${held.delay} before it answers`);
        if (back.look !== rest.look) faults.push(`${it} does not come back to what it was`);
      }
      if (mark.kind === 'plate') {
        // The corner of a plate has one name, and the cut of the pressed plate uses it. Its foot stays where it is.
        const px = parseFloat(rest.corner);
        if (!(px > 0) || rest.radii !== Array(4).fill(`${px}px`).join(' ')) faults.push(`${it} has the corners ${rest.radii}, and its --plate is "${rest.corner}"`);
        if (rest.border !== '0px') faults.push(`${it} has a border of ${rest.border}: brass shows outside its rim`);
        if (!still) {
          if (rest.clip !== `inset(-1px round ${px + 1}px)`) faults.push(`${it} is cut at rest by ${rest.clip}`);
          if (held.clip !== `inset(-2px 0px 2px round ${px}px)`) faults.push(`${it} is cut by ${held.clip} while it is held, not with its own corner of ${px} px`);
          if (held.strip !== '2px') faults.push(`${it} loses its top two pixels while it is held`);
        } else if (held.clip !== 'none' || rest.clip !== 'none') faults.push(`${it} is cut although motion is reduced`);
        const dim = Number(/brightness\(([\d.]+)\)/.exec(held.filter)?.[1]);
        if (!(dim <= 0.92)) faults.push(`${it} turns only ${Math.round((1 - dim) * 100)} % darker while it is held`);
      }
      if (held.box !== rest.box || held.beside !== rest.beside || held.page !== rest.page) faults.push(`${it} changes its size or moves what is beside it`);
      kinds.set(`${mark.kind}: ${mark.name.replace(/\.(here|past|now|done|on|off|long|kept|wide|two|tall|next|first|last|silent|hidden-bar|opened)\b/g, '')}`, (kinds.get(mark.name) ?? 0) + 1);
    }
    await page.evaluate(() => { for (const el of document.querySelectorAll('[data-finger]')) delete el.dataset.finger; });
    await cdp.detach();
    return { faults, kinds, count: marks.length };
  }

  /** Presses a plate with the mouse on its very edges and lets go after the plate has gone down. Says which taps were lost.
      The tap is caught before the app sees it, so nothing starts. */
  async function edges(page, selector) {
    const lost = [];
    const box = await page.locator(selector).first().boundingBox();
    for (const [name, y] of [['half a pixel below its top edge', box.y + 0.5], ['1.5 px below its top edge', box.y + 1.5], ['1.5 px above its bottom edge', box.y + box.height - 1.5], ['half a pixel above its bottom edge', box.y + box.height - 0.5]]) {
      for (const hold of [0, 160]) {
        await page.evaluate((sel) => {
          window.__tap = 'lost';
          window.__catch = (event) => { window.__tap = event.target.closest(sel) ? 'on the plate' : 'beside the plate'; event.stopImmediatePropagation(); event.preventDefault(); };
          window.addEventListener('click', window.__catch, { capture: true, once: true });
        }, selector);
        await page.mouse.move(box.x + box.width / 2, y);
        await page.mouse.down();
        if (hold) await page.waitForTimeout(hold);
        await page.mouse.up();
        await page.waitForTimeout(180);
        const tap = await page.evaluate(() => { window.removeEventListener('click', window.__catch, { capture: true }); return window.__tap; });
        if (tap !== 'on the plate') lost.push(`${name}${hold ? ', held' : ''}: ${tap}`);
      }
    }
    await page.mouse.move(2, 2);
    return lost;
  }

  // ---------- the fonts of the build ----------
  {
    const assets = fs.readdirSync(path.join(built, 'assets'));
    const css = assets.filter((file) => file.endsWith('.css')).map((file) => fs.readFileSync(path.join(built, 'assets', file), 'utf8')).join('\n');
    const fonts = assets.filter((file) => file.endsWith('.woff2'));
    // A stylesheet asks for a font by its address. The words under the notes of the piano are loaded by the code.
    const code = assets.filter((file) => file.endsWith('.js')).map((file) => fs.readFileSync(path.join(built, 'assets', file), 'utf8')).join('\n');
    const asked = [...new Set([...`${css}\n${code}`.matchAll(/[\w.-]+\.woff2/g)].map(([file]) => file))];
    ok(fonts.length > 0 && fonts.every((file) => asked.includes(file)) && asked.every((file) => fonts.includes(file)), 'The build carries exactly the font files its stylesheet asks for', `${fonts.join(', ')} | ${asked.join(', ')}`);
    ok(fonts.some((file) => /^literata-latin-opsz-normal/.test(file)) && !fonts.some((file) => /grotesk/i.test(file)), 'The display face is Literata with its optical sizes, and the face of the earlier look is gone', fonts.join(', '));
    const licences = fs.readFileSync(path.join(built, 'third-party-licenses.txt'), 'utf8');
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'app/package.json'), 'utf8'));
    const named = Object.keys(pkg.dependencies).filter((name) => name.startsWith('@fontsource'));
    ok(named.length >= 2 && named.every((name) => licences.includes(name)) && !/space-grotesk/i.test(licences), 'The licences name every font that is loaded and no other', named.join(', '));
  }

  // ---------- every button answers the finger ----------
  const allKinds = new Map();
  let held = 0;
  const hold = async (page, where, options) => {
    const { faults, kinds, count } = await fingers(page, where, options);
    held += count;
    for (const [kind] of kinds) allKinds.set(kind, where);
    return faults;
  };
  {
    const s = await open();
    const { page, tap, go, song } = s;
    const faults = [];
    // The cut of the display face, where the short form "font" would have given it back to the browser.
    const cut = (selector) => page.locator(selector).first().evaluate((el) => `${getComputedStyle(el).fontFamily.split(',')[0]} ${getComputedStyle(el).fontVariationSettings}`);
    ok(/Literata.*"opsz" 24/.test(await cut('.bp-begin .bp-main')) && /Literata.*"opsz" 24/.test(await cut('.bp-card h1, .bp-begin h1, h1')), 'Headlines and the large button are set in the cut for large type', `${await cut('.bp-begin .bp-main')} | ${await cut('h1')}`);
    faults.push(...await hold(page, 'Today'));
    const lost = (await edges(page, '.bp-begin .bp-main')).map((tap) => `Start, ${tap}`);
    ok((await page.evaluate(nameFaults)).faults.length === 0, 'The titles of the three songs on Today fit', (await page.evaluate(nameFaults)).faults.join('; '));
    await tap('[data-do=road]:visible');
    faults.push(...await hold(page, 'Road'));
    await tap('[data-do=songs]:visible');
    faults.push(...await hold(page, 'Songs'));
    await page.locator('.bp-find input').fill('Rockin');
    await go(300);
    // The cross that clears the search is only there now.
    faults.push(...await hold(page, 'Songs, searching'));
    const title = await page.evaluate(nameFaults);
    ok((await page.locator('.bp-list [data-song=rc]').count()) === 1 && title.faults.length === 0, 'The longest title fits in the list of songs', title.faults.join('; '));
    await page.locator('.bp-find input').fill('');
    await go(300);
    await song('rc');
    ok((await page.locator('.bp-what i').innerText()).includes('Christmas Tree') && (await page.evaluate(nameFaults)).faults.length === 0, 'The longest title fits on the stand', (await page.evaluate(nameFaults)).faults.join('; '));
    faults.push(...await hold(page, 'Stand'));
    lost.push(...(await edges(page, '.bp-desk [data-do=play]')).map((tap) => `Play, ${tap}`));
    ok(lost.length === 0, 'A tap on the very edge of a plate of brass counts, at the top and at the bottom, held or not', lost.join('; '));
    for (const tool of await page.locator('.bp-tools .bp-tool:not(.leave):not(.back)').all()) {
      const name = (await tool.innerText()).split('\n')[0];
      await tool.click();
      await go(400);
      faults.push(...await hold(page, `Stand, ${name}`));
      if (await page.locator('.bp-tool.back').count()) { await page.locator('.bp-tool.back').click(); await go(400); } else if (await tool.getAttribute('aria-pressed') === 'true') { await tool.click(); await go(400); }
    }
    await tap('[data-do=about]');
    faults.push(...await hold(page, 'Stand, About'));
    await tap('[data-do=about]');
    await tap('[data-do=full]');
    faults.push(...await hold(page, 'Stand, full screen'));
    await page.keyboard.press('Escape');
    await go(400);
    // While it plays: the two bars of "Pause" answer, a bar of the music does not.
    await tap('.bp-desk [data-do=play]', 3000);
    ok((await page.locator('.bp-pause').count()) === 1, 'The song plays');
    faults.push(...await hold(page, 'Stand, playing'));
    await tap('.bp-pause', 900);
    await tap('[data-do=leave]');
    await tap('[data-do=home]:visible');
    await tap('[data-do=start]:visible', 900);
    faults.push(...await hold(page, 'Lesson'));
    await tap('.bp-close', 600);
    if (await page.locator('[data-do=leave-now], .bp-ask button').count()) await page.locator('[data-do=leave-now], .bp-ask button').first().click();
    await go(600);
    ok(faults.length === 0, 'On the guitar every button answers the finger, and nothing that is switched off or music does', faults.join('; '));
    await s.context.close();
  }
  {
    const s = await open({ instrument: 'piano' });
    const { page, tap, go, song, freeze } = s;
    const faults = [...await hold(page, 'Today, piano')];
    await song('wo');
    faults.push(...await hold(page, 'Stand, piano'));
    await tap('.bp-desk [data-do=play]', 3000);
    faults.push(...await hold(page, 'Stand, piano, playing'));
    await tap('.bp-pause', 900);
    // A song with notes: its bars are buttons, and they are the music. At rest and while it plays none of them answers.
    await song('sa');
    const bars = await page.locator('.bp-stage .staffbar:enabled').count();
    faults.push(...await hold(page, 'Stand, piano, notes'));
    const lost = (await edges(page, '.bp-desk [data-do=play]')).map((tap) => `Play, ${tap}`);
    await tap('.bp-desk [data-do=play]', 3000);
    faults.push(...await hold(page, 'Stand, piano, notes, playing'));
    await tap('.bp-pause', 900);
    // "Fix bar": its buttons have only just come under the finger. For a moment they ignore a tap and do not look pressed.
    await freeze();
    await page.locator('[data-do=fix]').click();
    await page.locator('.piano-foot[data-wait] button').first().waitFor();
    const early = await fingers(page, 'Fix bar, just opened');
    const waited = [...early.kinds.keys()].filter((kind) => kind.startsWith('waits'));
    ok(waited.length >= 2 && early.faults.length === 0, 'In "Fix bar" the buttons that still ignore a second quick tap do not look pressed', `${waited.join(', ')} | ${early.faults.join('; ')}`);
    await go(500);
    ok((await page.locator('[data-wait]').count()) === 0, 'After that moment they answer again');
    faults.push(...await hold(page, 'Fix bar'));
    lost.push(...(await edges(page, '.piano-foot .piano-go')).map((tap) => `Count me in, ${tap}`));
    ok(faults.length === 0, 'At the piano every button answers the finger, and no bar of the music does', faults.join('; '));
    ok(lost.length === 0, 'At the piano a tap on the very edge of a plate of brass counts too', lost.join('; '));
    ok(bars >= 8, 'The song with notes shows its bars as buttons', `${bars}`);
    await s.context.close();
  }
  {
    // The Road: "Go to this step now" puts the brass button under the finger. For a moment it ignores a tap, and it
    // does not look pressed either.
    const s = await open();
    const { page, tap, go, freeze } = s;
    await tap('[data-do=road]:visible');
    await page.locator('.bp-stages li.later button').last().click();
    await go(700);
    await freeze();
    await page.locator('.bp-about [data-do=pick]').click();
    await page.locator('.bp-about .do[data-wait] .bp-main').waitFor();
    const early = await fingers(page, 'Road, a step just chosen');
    const waited = [...early.kinds.keys()].filter((kind) => kind.startsWith('waits'));
    await page.locator('.bp-about .bp-main').click();
    ok(waited.some((kind) => /bp-main/.test(kind)) && early.faults.length === 0 && (await page.locator('.bp-look').count()) === 0, 'On the Road the brass button that has just appeared ignores a second quick tap and does not look pressed', `${waited.join(', ')} | ${early.faults.join('; ')}`);
    await go(700);
    const late = await fingers(page, 'Road, a moment later');
    ok((await page.locator('[data-wait]').count()) === 0 && late.faults.length === 0 && [...late.kinds.keys()].some((kind) => /^plate: .*bp-main/.test(kind)), 'A moment later it goes down under the finger like every plate', late.faults.join('; '));
    await page.locator('.bp-about .bp-main').click();
    await go(900);
    ok((await page.locator('.bp-look').count()) === 1, 'and a tap starts the session');
    await s.context.close();
  }
  {
    const s = await open({ motion: 'reduce' });
    const faults = await hold(s.page, 'Today, motion reduced', { still: true });
    ok(faults.length === 0, 'With "Reduce Motion" a plate of brass stays where it is and only changes its tone', faults.join('; '));
    await s.context.close();
  }
  /** The pages that move the player on the road, and the two buttons under a drawing that moves. */
  await Promise.all([['guitar', 'light-clean-touch', 0], ['piano', 'sit-and-sound', 0]].map(async ([instrument, step, mistake]) => {
    const faults = [];
    {
      const s = await open({ instrument, stored: { 'guitair.lessons.piano': JSON.stringify(PIANIST) } });
      const { page, tap, go } = s;
      const at = async (name) => faults.push(...await hold(page, `${instrument}, ${name}`));
      await tap('.bp-card [data-do=skip]:visible');
      await at('Skip ahead');
      await tap('.bp-move [data-do=skip]');
      ok((await page.locator('.bp-card [data-do=unmove]:visible').count()) === 1, `${instrument}: after a skip Today has a way back`);
      await at('Today, after a skip');
      await tap('[data-do=road]:visible');
      for (const [stop, name] of [['.out', 'left out'], ['.later', 'later']]) {
        await page.locator(`.bp-stages li${stop} button`).first().click();
        await go(700);
        await at(`Road, a step ${name}`);
      }
      ok((await page.locator('.bp-about [data-do=skip]').count()) === 1, `${instrument}: a later step on the Road has its two buttons`);
      await tap('.bp-stages [data-do=place]:visible');
      const tile = page.locator('[data-tile]:enabled').first();
      await tile.click();
      await go(700);
      await at('Place me again');
      await tap('[data-do=show]');
      await at('Place me again, a question about the ticks');
      await answerTicks(page);
      await at('Place me again, the place');
      await s.context.close();
    }
    {
      const end = instrument === 'piano' ? '.piano' : '';
      const blocks = [{ part: 'ready', kind: 'ready', minutes: 2 }, { part: 'new', kind: 'watch', step, mistake, minutes: 1 }, { part: 'end', kind: 'end', minutes: 0 }];
      const before = instrument === 'piano' ? { start: 'found' } : PLAYER;
      const s = await open({ instrument, stored: { [`guitair.session${end}`]: JSON.stringify({ length: 'long', blocks, index: 1, seconds: 300, before, at: NOW - 60_000 }) } });
      await s.tap('[data-do=start]:visible', 900);
      ok((await s.page.locator('.ls-drawings .moving button').count()) === 2, `${instrument}: the page of a mistake shows a drawing that moves, with its two buttons`);
      faults.push(...await hold(s.page, `${instrument}, a drawing that moves`));
      await s.context.close();
    }
    ok(faults.length === 0, `${instrument}: the buttons of "Skip ahead", "Place me again" and the moving drawings answer the finger`, faults.join('; '));
  }));
  const kindsMet = [...allKinds.keys()].sort();
  ok(held > 150 && kindsMet.filter((kind) => kind.startsWith('plate')).length >= 3 && kindsMet.filter((kind) => kind.startsWith('button')).length >= 20, 'Many kinds of button were held down', `${held} buttons, ${kindsMet.length} kinds`);
  // The check "music does not answer" is worth nothing if no music is met. (A bar of "Fix bar", .piano-bar, is no button
  // in this app: nothing can be tapped there.)
  ok(kindsMet.some((kind) => /^music: button\.staffbar/.test(kind)) && kindsMet.some((kind) => /^plate: button\.piano-go/.test(kind)) && kindsMet.some((kind) => /^button: button\.piano-round/.test(kind)), 'Among them were bars of the music on the staff, and the plate and the small buttons of "Fix bar"', kindsMet.filter((kind) => /^(music|plate)|piano/.test(kind)).join(' | '));
  ok(!/onBar=/.test(fs.readFileSync(path.join(root, 'app/src/piano/FixBar.tsx'), 'utf8')), 'The bar in "Fix bar" is not a button. If it becomes one, it is music and has to be held down by this test too');
  if (process.env.KINDS) fs.writeFileSync(process.env.KINDS, kindsMet.map((kind) => `${kind}    (${allKinds.get(kind)})`).join('\n') + '\n');

  // ---------- the longest chord names, on both iPads ----------
  ok(MARGIN === 24, 'A bar of the chord chart keeps a margin of 24 px (PAD in fit.ts)', `${MARGIN}`);
  for (const instrument of ['guitar', 'piano']) {
    const names = instrument === 'guitar' ? library.songs.find((song) => song.id === 'wo').chords.join(' ') : '';
    if (instrument === 'guitar') ok(/A7sus4/.test(names) && /Dsus4 A7sus4/.test(names), 'Wonderwall still has the longest chord names of the guitar', names.slice(0, 80));
    const faults = [];
    const sizes = [];
    for (const size of SIZES) {
      const s = await open({ instrument, size });
      const { page, go, song } = s;
      // Wonderwall and three more have the longest names of all. "ot", "gr" and "oc" have the longest among the songs
      // that also have notes, so their names stand over the tab or over the staff.
      // "sa" has the longest title among the songs of the piano that share the ledge with "Fix bar".
      for (const id of ['wo', 'jr', 'ff', 'hn', 'ot', 'gr', 'oc', 'sa']) {
        await song(id);
        // At the piano the names stand over the staff once the left hand plays chords.
        const level = page.locator('.bp-tools .bp-tool', { hasText: 'Level' });
        if (instrument === 'piano' && await level.count()) {
          await level.click();
          await go(500);
          await page.locator('.bp-choice > button', { hasText: 'Chord' }).first().click();
          await go(900);
          if (await page.locator('.bp-tool.back:visible').count()) { await page.locator('.bp-tool.back').click(); await go(500); }
        }
        const views = await page.locator('.bp-two button').count() || 1;
        for (let view = 0; view < views; view++) {
          if (view) { await page.locator('.bp-two button[aria-pressed=false]').click(); await go(500); }
          for (const end of [false, true]) {
            if (await page.locator('.bp-bars button').count()) { await page.locator('.bp-bars button').nth(end ? -1 : 0).click(); await go(300); }
            const found = await page.evaluate(nameFaults, { '.chordbig': 32, '.chordname': 32 });
            faults.push(...found.faults.map((fault) => `${instrument} ${id} ${size.join('x')}: ${fault}`));
            if (!end && Object.keys(found.sizes).length) sizes.push(`${id} ${size.join('x')}${view ? ' chords' : ''}: ${Object.entries(found.sizes).map(([kind, px]) => `${kind} ${px} px`).join(', ')}`);
          }
        }
      }
      await s.context.close();
    }
    ok(faults.length === 0, `The longest chord names and titles of the ${instrument} fit on both iPads, over the notes and in the chart`, [...new Set(faults)].join('; '));
    ok(sizes.length >= 4 && sizes.some((line) => /chordbig/.test(line)) && sizes.some((line) => (instrument === 'piano' ? /abcjs-chord/ : /chordname/).test(line)), `They were measured in the chart and over the ${instrument === 'piano' ? 'staff' : 'tab'}`, sizes.join(' | '));
    if (process.env.KINDS) fs.appendFileSync(process.env.KINDS, `\nchord names, ${instrument}: ${sizes.join(' | ')}\n`);
  }

  // ---------- the settings: no brass, and a button that is switched off can be read ----------
  {
    const s = await open();
    const { page, tap, go } = s;
    await tap('[data-do=settings]');
    const save = page.locator('.settings .button.primary');
    const paint = () => save.evaluate((el) => { const c = getComputedStyle(el); return { ground: c.backgroundColor, ink: c.color, opacity: c.opacity }; });
    const off = await paint();
    ok(await save.isDisabled() && off.ground === rgbOf(dark['--raised']) && off.ink === rgbOf(dark['--muted']) && off.opacity === '1', '"Save the key" is switched off while nothing is typed, and can still be read', JSON.stringify(off));
    const faults = await hold(page, 'Settings');
    await page.locator('.settings input[type=password]').fill('sk-ant-test');
    const on = await paint();
    ok(on.ground === rgbOf(dark['--ink']) && on.ink === rgbOf(dark['--bg']), 'With a key typed it is the plain main button of ink, not of brass', JSON.stringify(on));
    faults.push(...await hold(page, 'Settings, key typed'));
    ok(faults.length === 0, 'In the settings every button answers the finger, and the one that is switched off does not', faults.join('; '));
    const bar = () => page.evaluate(() => `${document.querySelector('meta[name=theme-color]').content} ${getComputedStyle(document.body).backgroundColor}`);
    ok((await bar()) === `${dark['--bg']} ${rgbOf(dark['--bg'])}`, 'In the dark look the bar round the page has the dark ground', await bar());
    await page.getByRole('button', { name: 'Light', exact: true }).click();
    await go(300);
    ok((await bar()) === `${light['--bg']} ${rgbOf(light['--bg'])}`, 'In the light look it has the light ground', await bar());
    // The ring of the keyboard is ink: not the colour of a hand and not brass.
    await page.keyboard.press('Tab');
    const ring = await page.evaluate(() => { const c = getComputedStyle(document.activeElement); return `${c.outlineStyle} ${c.outlineColor}`; });
    ok(ring === `solid ${rgbOf(light['--focus'])}`, 'The ring round what the keyboard has chosen is ink', ring);
    await page.reload();
    await page.locator('.bp-top:visible').waitFor();
    ok((await bar()) === `${light['--bg']} ${rgbOf(light['--bg'])}`, 'After a new start the light look and its bar are there at once', await bar());
    await s.context.close();
  }
};
