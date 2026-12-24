// The look in the browser: every button answers the finger, the longest chord names and titles fit on both iPads, the cut
// of the display face arrives, brass stays out of the settings, and the bar round the page follows the look.
// What needs no browser (where colours may stand, what brass may mean, contrast) is tools/tests/look.mjs.
const fs = require('fs');
const path = require('path');
const { built, library } = require('./kit');

const root = path.resolve(__dirname, '../../..');
const DAY = 86_400_000;
const NOW = +new Date('2027-04-08T18:00:00');
const STEPS = [...fs.readFileSync(path.join(root, 'app/src/lessons/guitar.ts'), 'utf8').matchAll(/^ {4}id: '([^']+)'/gm)].map(([, id]) => id);
/** A guitar player who has finished the first five steps and has begun the next one. */
const PLAYER = { done: Object.fromEntries(STEPS.slice(0, 5).map((id, i) => [id, { at: NOW - (5 - i) * DAY, how: 'lesson' }])), cards: Object.fromEntries(STEPS.slice(0, 5).map((id) => [id, 9])), sessions: [2, 1].map((ago) => ({ at: NOW - ago * DAY, step: STEPS[5], minutes: 20, long: true })), start: 'nothing' };
/** The iPad of 13 inches and the one of 11 inches, both lying on their side. */
const SIZES = [[1376, 1032], [1194, 834]];
/** The music itself does not go down under a finger: while it plays, any touch pauses it. */
const MUSIC = '.staffbar, .piano-bar';
/** The plates of brass, which go down on their lip. */
const PLATE = '.bp-main:not(.done), .bp-go, .piano-go';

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
    /** Opens a song from the list, wherever the app is. */
    const song = async (id) => {
      if (await page.locator('.bp-stage').count()) { await page.click('[data-do=leave]'); await go(400); }
      if (!(await page.locator('.bp-list:visible').count())) { await page.click('[data-do=songs]:visible'); await go(300); }
      await page.evaluate((s) => document.querySelector(`.bp-list [data-song="${s}"]`).click(), id);
      await go(800);
    };
    return { ...opened, go, tap, song };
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
        all.push({ n: all.length, name: `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? `.${el.className.trim().split(/\s+/).join('.')}` : ''}${el === el.closest(`.${where}`) ? '' : ` in .${where}`}`, said: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 24), kind: el.matches(':disabled') ? 'off' : el.matches(music) ? 'music' : el.matches(plate) ? 'plate' : 'button' });
      }
      return all;
    }, [MUSIC, PLATE]);
    const { root: doc } = await cdp.send('DOM.getDocument', { depth: 0 });
    const READ = (n) => {
      const el = document.querySelector(`[data-finger="${n}"]`);
      for (const moving of [...el.getAnimations(), ...[...el.children].flatMap((child) => child.getAnimations())]) moving.finish();
      const c = getComputedStyle(el);
      // The two bars of "Pause" answer themselves: the button round them has no ground.
      const bars = el.matches('.bp-pause') ? getComputedStyle(el.querySelector('i')) : null;
      const inner = bars?.backgroundColor ?? '';
      const beside = el.nextElementSibling ?? el.previousElementSibling;
      const at = (b) => (b ? [b.left, b.top, b.width, b.height].map(Math.round).join() : '');
      return { look: [c.transform, c.boxShadow, c.filter, c.clipPath, inner].join(' | '), moved: c.transform !== 'none', fill: /inset/.test(c.boxShadow) && c.boxShadow !== 'none', box: [el.offsetWidth, el.offsetHeight, el.clientWidth, el.clientHeight].join(), beside: at(beside?.getBoundingClientRect()), page: [document.documentElement.scrollWidth, document.documentElement.scrollHeight].join(), time: (bars ?? c).transitionDuration };
    };
    const faults = [];
    const kinds = new Map();
    for (const mark of marks) {
      const rest = await page.evaluate(READ, mark.n);
      const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: doc.nodeId, selector: `[data-finger="${mark.n}"]` });
      await cdp.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: ['active'] });
      const held = await page.evaluate(READ, mark.n);
      await cdp.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [] });
      const it = `${where}: ${mark.name} "${mark.said}"`;
      const answers = held.look !== rest.look;
      if (mark.kind === 'off' || mark.kind === 'music') { if (answers) faults.push(`${it} is ${mark.kind === 'off' ? 'switched off' : 'music'} and still answers the finger`); } else {
        if (!answers) faults.push(`${it} does not answer the finger`);
        if (mark.kind === 'plate' && held.moved === still) faults.push(`${it} ${still ? 'moves although motion is reduced' : 'is a plate of brass and does not go down'}`);
        if (mark.kind === 'button' && (held.moved || !/bp-pause|page-picture/.test(mark.name) && !held.fill)) faults.push(`${it} should take the quiet fill and nothing else`);
        if (!/0\.08s/.test(held.time)) faults.push(`${it} goes down in ${held.time}, not in 80 ms`);
        if (!/0\.12s/.test(rest.time)) faults.push(`${it} comes back in ${rest.time}, not in 120 ms`);
      }
      if (held.box !== rest.box || held.beside !== rest.beside || held.page !== rest.page) faults.push(`${it} changes its size or moves what is beside it`);
      kinds.set(`${mark.kind}: ${mark.name.replace(/\.(here|past|now|done|on|off|long|kept|wide|two|tall|next|first|last|silent|hidden-bar|opened)\b/g, '')}`, (kinds.get(mark.name) ?? 0) + 1);
    }
    await page.evaluate(() => { for (const el of document.querySelectorAll('[data-finger]')) delete el.dataset.finger; });
    await cdp.detach();
    return { faults, kinds, count: marks.length };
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
    ok((await page.evaluate(nameFaults)).faults.length === 0, 'The titles of the three songs on Today fit', (await page.evaluate(nameFaults)).faults.join('; '));
    await tap('[data-do=road]:visible');
    faults.push(...await hold(page, 'Road'));
    await tap('[data-do=songs]:visible');
    faults.push(...await hold(page, 'Songs'));
    await page.locator('.bp-find input').fill('Rockin');
    await go(300);
    const title = await page.evaluate(nameFaults);
    ok((await page.locator('.bp-list [data-song=rc]').count()) === 1 && title.faults.length === 0, 'The longest title fits in the list of songs', title.faults.join('; '));
    await page.locator('.bp-find input').fill('');
    await go(300);
    await song('rc');
    ok((await page.locator('.bp-what i').innerText()).includes('Christmas Tree') && (await page.evaluate(nameFaults)).faults.length === 0, 'The longest title fits on the stand', (await page.evaluate(nameFaults)).faults.join('; '));
    faults.push(...await hold(page, 'Stand'));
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
    const { page, tap, song } = s;
    const faults = [...await hold(page, 'Today, piano')];
    await song('wo');
    faults.push(...await hold(page, 'Stand, piano'));
    await tap('.bp-desk [data-do=play]', 3000);
    faults.push(...await hold(page, 'Stand, piano, playing'));
    ok(faults.length === 0, 'At the piano every button answers the finger', faults.join('; '));
    await s.context.close();
  }
  {
    const s = await open({ motion: 'reduce' });
    const faults = await hold(s.page, 'Today, motion reduced', { still: true });
    ok(faults.length === 0, 'With "Reduce Motion" a plate of brass stays where it is and only changes its tone', faults.join('; '));
    await s.context.close();
  }
  const kindsMet = [...allKinds.keys()].sort();
  ok(held > 150 && kindsMet.filter((kind) => kind.startsWith('plate')).length >= 2 && kindsMet.filter((kind) => kind.startsWith('button')).length >= 20, 'Many kinds of button were held down', `${held} buttons, ${kindsMet.length} kinds`);
  if (process.env.KINDS) fs.writeFileSync(process.env.KINDS, kindsMet.map((kind) => `${kind}    (${allKinds.get(kind)})`).join('\n') + '\n');

  // ---------- the longest chord names, on both iPads ----------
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
