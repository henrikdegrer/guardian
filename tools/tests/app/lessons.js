// Walks through whole sessions of the lessons, page by page, with the clock of the page turned forward by hand. On every
// page it looks for what sticks out or is cut off, and for a large button that does nothing.
// Pictures of every page: SHOTS=<folder> node tools/tests/app.js lessons
//   ONLY=heart,new takes only these walks, SIZE=1032x1376 another screen, LOOK=light the light colours.
// A session at every point of the road takes some minutes: node tools/tests/lessons.mjs --keep <folder>, then
//   SEEDS=<folder> node tools/tests/app.js lessons, with ONLY=01,02 for the first two steps.
// The players in lessons.json are made up: they went the road in the computer, each one is at another step.
// At the end come the drawings that move (ONLY=moves): a card of the guitar and a mistake of the piano that show a pair, the
// wrong way and the right way, as one drawing. They are opened as a session that was interrupted at that page.
// After them comes a mistake of an earlier step, an old habit, once for each instrument (ONLY=habit).
const fs = require('fs');
const path = require('path');
const { answerTicks } = require('./kit');
const PLAYERS = require('./lessons.json');

// Sound is not needed here, only its clock. It follows the clock of the page, which the test turns forward.
function fakeSound() {
  const node = () => new Proxy(function () {}, { get: (t, k) => (k in t ? t[k] : k === Symbol.toPrimitive ? () => 0 : (t[k] = k === 'connect' ? (x) => x : node())), apply: () => undefined, set: (t, k, v) => ((t[k] = v), true) });
  const born = performance.now();
  window.AudioContext = class {
    state = 'running'; sampleRate = 8000; destination = node(); outputLatency = 0;
    get currentTime() { return (performance.now() - born) / 1000; }
    resume() { return Promise.resolve(); }
    createGain() { return node(); } createOscillator() { return node(); } createBufferSource() { return node(); }
    createBuffer(c, length) { const data = new Float32Array(length); return { getChannelData: () => data, length }; }
  };
}

/** What the player has in front of them, and what is wrong with it. */
function readPage() {
  const look = document.querySelector('main.bp-look');
  if (!look) return null;
  const words = (e) => (e?.innerText ?? '').replace(/\s+/g, ' ').trim();
  const all = (q) => [...look.querySelectorAll(q)].filter((e) => e.getClientRects().length);
  const name = (e) => `${e.tagName.toLowerCase()}.${String(e.className.baseVal ?? e.className).split(' ')[0]} "${words(e).slice(0, 30)}"`;
  const wrong = [];
  for (const e of all('button, h1, p, li, figure, .chordbox, .chart, .tab')) {
    const r = e.getBoundingClientRect();
    if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) wrong.push(`${name(e)} outside the screen`);
  }
  for (const e of all('header, section, footer, button, .bp-part > *, .bp-part ul, .bp-part ol')) {
    if (e.closest('svg, .page')) continue;
    if (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 2) wrong.push(`${name(e)} cut off: ${e.scrollWidth}x${e.scrollHeight} in ${e.clientWidth}x${e.clientHeight}`);
  }
  // What stands below each other must not touch.
  const rows = all('nav.bp-way, header.bp-head, section.bp-part, footer.bp-foot').map((e) => e.getBoundingClientRect());
  rows.forEach((r, i) => { if (i && r.top < rows[i - 1].bottom - 1) wrong.push(`row ${i + 1} of the page lies over the one before it`); });
  for (const e of all('button')) { const r = e.getBoundingClientRect(); if (r.height < 55 || r.width < 55) wrong.push(`${name(e)} is only ${Math.round(r.width)}x${Math.round(r.height)}`); }
  // The bar of the parts reaches across the page to the X, and every part of it is seen.
  for (const way of all('nav.bp-way')) {
    const { width } = way.querySelector('ol').getBoundingClientRect();
    if (width < way.clientWidth - 100 || [...way.querySelectorAll('li i')].some((i) => i.getBoundingClientRect().width < 30)) wrong.push(`the bar of the parts is only ${Math.round(width)} wide`);
  }
  for (const e of all('h1, p, span, b, small, li, button, figcaption, q')) {
    const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim());
    if (own && !e.closest('.page, .hidden') && parseFloat(getComputedStyle(e).fontSize) < 20) wrong.push(`${name(e)} is only ${getComputedStyle(e).fontSize} high`);
  }
  const main = look.querySelector('[data-do=main]');
  return {
    kind: look.dataset.kind, index: Number(look.dataset.index), running: look.classList.contains('running'), title: words(look.querySelector('h1')), say: words(look.querySelector('.bp-say')),
    main: words(main), off: !!main?.disabled, side: all('[data-do=side]').map(words), choice: all('.ls-choice button').length, numbers: all('.ls-numbers button').length,
    questions: all('.ls-questions li').length, cards: all('.ls-cards button').length, text: words(look), wrong: [...new Set(wrong)],
  };
}

const minute = 60000;

/** Opens the app as it was at a starting point. */
async function openAt({ newPage, site }, { progress, now, size = process.env.SIZE || '1376x1032', look = process.env.LOOK || 'dark' }) {
  const [width, height] = size.split('x').map(Number);
  const tools = await newPage({ viewport: { width, height } });
  const { page } = tools;
  page.setDefaultTimeout(5000);
  await page.clock.install({ time: now });
  await page.addInitScript(fakeSound);
  await page.addInitScript(([saved, colours]) => {
    localStorage.setItem('guitair.look', colours);
    if (saved && !localStorage.getItem('guitair.lessons')) localStorage.setItem('guitair.lessons', saved);
  }, [progress ? JSON.stringify(progress) : '', look]);
  await page.goto(site.url);
  await page.clock.runFor(100);
  return tools;
}

const pass = async (page, ms) => { await page.clock.fastForward(ms); await page.clock.runFor(40); };
const main = (page) => page.locator('[data-do=main]');

/**
 * One session from its first page to its last. `no`: every so many answers are "not yet". `back`: at these pages the player
 * leaves with X, or the app is loaded again when something runs, and the session has to go on where it was.
 */
async function walk({ page, shot }, { name, start = '[data-do=start]', no = 0, back = [], ticks = [] }) {
  const wrong = [];
  const pages = new Map();
  const looked = new Set();
  let peeked = false;
  let asked = 0;
  let count = 0;
  const yes = () => !(no && ++asked % no === 0);
  await page.locator(start).click();
  await pass(page, 500);
  // The door for someone who plays already opens the tiles first. What is ticked there is left out, and then the session begins.
  if (await page.locator('.bp-tiles').count()) {
    for (const what of [...ticks.map((n) => `[data-tile="${n}"]`), '[data-do=show]', '[data-do=use]']) { await page.locator(what).click(); await pass(page, 500); if (what === '[data-do=show]') await answerTicks(page); }
  }
  for (let i = 0; i < 170; i++) {
    let at = await page.evaluate(readPage);
    if (!at) return { wrong: [...wrong, `the session is gone after ${i} pages`] };
    const key = `${at.index} ${at.title} | ${at.main} ${at.running}`;
    // The same page comes back with other buttons, and each row of them has to fit.
    const row = `${key} ${at.side}`;
    if (!looked.has(row)) {
      looked.add(row);
      // The music fits itself to its room with the next real drawing, which the clock of the test does not turn.
      if (at.wrong.length) { await new Promise((r) => setTimeout(r, 200)); at = await page.evaluate(readPage); }
      const label = `${name}-${String(++count).padStart(2, '0')}-${at.kind}${at.running ? '-running' : ''}`;
      wrong.push(...at.wrong.map((w) => `${label}: ${w}`));
      if (process.env.SHOTS) {
        await new Promise((r) => setTimeout(r, 400));
        if (at.running) { await shot(`${label}-count.png`); await pass(page, 6000); await new Promise((r) => setTimeout(r, 400)); }
        await shot(`${label}.png`);
      }
    }
    pages.set(key, (pages.get(key) ?? 0) + 1);
    if (at.kind === 'end') return { wrong: back.length ? [...wrong, `${name}: never came to page ${back[0]}`] : wrong, peeked };
    if (count === back[0]) {
      back = back.slice(1);
      if (at.running) await page.reload();
      else await page.locator('[data-do=leave]').click();
      await pass(page, 5 * minute);
      await page.locator('[data-do=start]').click();
      await pass(page, 500);
      const now = await page.evaluate(readPage);
      if (now?.index !== at.index) wrong.push(`${name}: went on with part ${now?.index} instead of ${at.index}, "${at.title}"`);
      continue;
    }
    const times = pages.get(key);
    if (at.running) {
      // By heart: a tap on a covered bar opens it, and the music goes on.
      const covered = page.locator('.bp-look.running .hidden-bar');
      const bars = await covered.count();
      if (bars > 1 && !peeked) {
        peeked = true;
        await pass(page, 3000);
        await covered.nth(1).click();
        await pass(page, 300);
        if (await covered.count() !== bars - 1 || !await page.locator('.bp-look.running').count()) wrong.push(`${name}: a tap on a covered bar of "${at.title}" does not open it, or it stops the music`);
      }
      for (let k = 0; k < 40 && await page.locator('.bp-look.running').count(); k++) await pass(page, 8000);
      if (await page.locator('.bp-look.running').count()) { wrong.push(`${name}: "${at.title}" does not end by itself`); await page.mouse.click(400, 300); }
      await pass(page, 1100);
      continue;
    }
    if (at.numbers) await page.locator('.ls-numbers button').nth(yes() ? 34 : 12).click();
    else if (at.questions) {
      for (let q = 0; q < at.questions; q++) await page.locator('.ls-questions li').nth(q).locator('button').nth(yes() ? 0 : 1).click();
      await pass(page, 500);
      await main(page).click();
    } else if (at.choice) await page.locator('.ls-choice button').nth(yes() ? 0 : 1).click();
    else if (at.cards && times === 1) await page.locator('.ls-cards button').first().click();
    else if (times > 2 && at.side.some((s) => /^(Next|Finish)/.test(s))) await page.locator('[data-do=side]', { hasText: /^(Next|Finish)/ }).first().click();
    else if (at.main && !at.off) {
      await main(page).click();
      await pass(page, 500);
      const after = await page.evaluate(readPage);
      if (after && after.text === at.text && after.running === at.running) { wrong.push(`${name}: "${at.main}" does nothing on "${at.title}"`); break; }
      continue;
    } else if (at.side.length) await page.locator('[data-do=side]').last().click();
    else { wrong.push(`${name}: no way on from "${at.title}"`); break; }
    await pass(page, 500);
  }
  return { wrong: [...wrong, `${name}: the session does not end`], peeked };
}

/** Every tap of an evening is a double tap. No page may be jumped over, from the first one to "That was today". */
async function doubleTaps({ page }) {
  const wrong = [];
  const read = () => page.evaluate(readPage);
  const twice = async (button) => {
    const { x, y, width, height } = await button.boundingBox();
    for (let i = 0; i < 2; i++) await page.mouse.click(x + width / 2, y + height / 2);
    await pass(page, 1100);
    return read();
  };
  let at = await twice(page.locator('[data-do=start]'));
  if (at.index !== 0 || at.running) wrong.push(`the session begins with part ${at.index}, "${at.title}"`);
  for (let i = 0; i < 60 && at.kind !== 'end'; i++) {
    if (at.running) { await page.mouse.click(500, 300); await pass(page, 1100); at = await read(); continue; }
    const { index, title } = at;
    const on = page.locator('[data-do=side]', { hasText: /^(Skip|Next|Finish)/ });
    at = await twice(await on.count() ? on.first() : await page.locator('.ls-choice button').count() ? page.locator('.ls-choice button').first() : main(page));
    if (!at) return [...wrong, `the last page is gone after "${title}"`];
    if (at.index > index + 1) wrong.push(`two taps on "${title}" lead from part ${index} to part ${at.index}`);
  }
  if (at.kind !== 'end') return [...wrong, 'the session does not end'];
  await twice(main(page));
  if (await page.locator('.bp-stage').count()) wrong.push('two taps on "Done" open a song of the start page');
  return wrong;
}

/** The hand on the screen while a song runs: a double tap, a tap in the count, a tap in the first round. */
async function taps({ page }) {
  const wrong = [];
  const read = () => page.evaluate(readPage);
  const tap = async () => { await page.mouse.click(500, 300); await pass(page, 1100); return read(); };
  await page.locator('[data-do=start]').click();
  await pass(page, 1100);
  let at = await read();
  for (let i = 0; i < 12 && at.kind !== 'song'; i++) {
    const skip = page.locator('[data-do=side]', { hasText: 'Skip' });
    await (await skip.count() ? skip : main(page)).click();
    await pass(page, 1100);
    at = await read();
  }
  const { title } = at;
  // The clock may only be turned when the page shows that the music runs, or the first tap counts as one too many.
  const begin = async () => { await main(page).click(); await page.locator('.bp-look.running').waitFor(); };
  await begin();
  await page.mouse.click(500, 300);
  await pass(page, 1100);
  if (!(await read()).running) wrong.push('a double tap on Play stops the music');
  at = await tap();
  if (at.running || at.title !== title || at.main !== 'Play') wrong.push(`a tap in the count leads to "${at.title}", "${at.main}"`);
  await begin();
  await pass(page, 15000);
  at = await tap();
  if (at.title !== 'Where did your hand stop?') wrong.push(`a tap in the first round leads to "${at.title}"`);
  await begin();
  for (let k = 0; k < 40 && (await read()).running; k++) await pass(page, 8000);
  await pass(page, 1100);
  at = await read();
  if (at.main !== 'Play' || !at.say.startsWith('Now play it from the start')) wrong.push(`after five rounds comes "${at.title}", "${at.say}"`);
  // In the moment the time is up, "Play" turns into "Next". A tap that comes just then does not lead on.
  await page.evaluate(() => { const watch = setInterval(() => { const big = document.querySelector('[data-do=main]'); if (big.textContent.startsWith('Next')) { clearInterval(watch); big.click(); } }, 100); });
  await page.clock.runFor(6 * minute);
  at = await read();
  if (!at.main.startsWith('Next') || !at.side.includes('Play')) wrong.push(`when the time is up the large button says "${at.main}", beside it ${at.side}`);
  return wrong;
}

/** The app was put away on the page for tuning, and then a string is tapped. The speaker wakes slowly: it says that it runs, but its clock stands for 0.7 seconds. */
async function tuning({ page }) {
  await page.locator('[data-do=start]').click();
  await pass(page, 1100);
  await page.evaluate(() => {
    const Quick = window.AudioContext;
    window.rung = 0;
    window.AudioContext = class extends Quick {
      state = 'suspended'; from = performance.now() + 700;
      get currentTime() { return Math.max(0, performance.now() - this.from) / 1000; }
      resume() { setTimeout(() => { this.state = 'running'; }, 5); return Promise.resolve(); }
      suspend() { this.state = 'suspended'; this.onstatechange?.(); return Promise.resolve(); }
      createBufferSource() { window.rung++; return super.createBufferSource(); }
    };
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    delete document.hidden;
  });
  await page.locator('.bp-tune button').first().click();
  for (let i = 0; i < 100; i++) await page.clock.runFor(25);
  const [on, rung] = await page.evaluate(() => [document.querySelectorAll('.bp-tune button.on').length, window.rung]);
  return on === 1 && rung === 2 ? [] : [`${on} strings are chosen, and one was struck ${rung} times in 2.5 seconds`];
}

// ---------- a pair of drawings as one drawing that moves ----------

// The times a player is promised, in ms: the wrong way stands, it changes, the right way stands, it goes back; after three
// rounds it rests on the right way.
const [WRONG, CHANGE, RIGHT, BACK] = [1800, 700, 2400, 300];
const ROUND = WRONG + CHANGE + RIGHT + BACK;
const REST = 2 * ROUND + WRONG + CHANGE;

/** What the drawings of the page show right now. */
function readMove() {
  const box = (e) => { const r = e.getBoundingClientRect(); return { left: Math.round(r.left), top: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) }; };
  const figures = [...document.querySelectorAll('.ls-drawings figure')];
  const figure = figures.find((one) => one.classList.contains('moving'));
  const still = figures.filter((one) => one !== figure).map((one) => ({ way: one.className, says: one.querySelector('figcaption')?.innerText.trim() ?? '', svgs: one.querySelectorAll('.art svg').length, art: box(one.querySelector('.art')), ...box(one) }));
  // Everything else on the page, to see that it stays where it is.
  const places = JSON.stringify([...document.querySelectorAll('main.bp-look :is(header, h1, .bp-say, footer, button:not(figure button))')].map(box));
  // The place of the drawing and, on the page of a mistake, that of the words that go with it.
  const [place, words] = ['.ls-picture', '.ls-watch > p'].map((what) => { const el = document.querySelector(`main.bp-look ${what}`); return el && box(el); });
  if (!figure) return { moving: false, still, places, place, words };
  const shown = (e) => e.getAttribute('display') !== 'none';
  // How strongly what belongs to one way is there: 1 in full, 0 not at all, null when the pair has nothing of that kind.
  const strong = (way) => { const all = [...figure.querySelectorAll(`[data-m=${way}]`)]; return !all.length ? null : all.every(shown) ? Number(all[0].getAttribute('opacity') ?? 1) : all.some(shown) ? -1 : 0; };
  const [bad, good, badMark, goodMark] = ['bad', 'good', 'badMark', 'goodMark'].map(strong);
  // A body with bones is a row of pictures, of which one is shown.
  const bodies = [...figure.querySelectorAll('[data-m=frames]')].map((group) => ({ on: [...group.children].filter(shown).length, at: [...group.children].findIndex(shown), of: group.children.length }));
  // 0: the wrong drawing. 1: the right drawing. 0.5: between the two. Below 0: something that must never be on the page.
  const [all, none] = [(value) => value === null || value === 1, (value) => value === null || value === 0];
  let far;
  let marks;
  if (bodies.length) {
    far = bodies.every(({ on, at, of }) => on === 1 && at === bodies[0].at && of === bodies[0].of) ? bodies[0].at / (bodies[0].of - 1) : -1;
    marks = far === 0 ? badMark !== 0 && !goodMark : far === 1 ? goodMark !== 0 && !badMark : true;
  } else {
    far = [bad, good, badMark, goodMark].some((value) => value !== null && value < 0) || bad === null || good === null ? -1
      : all(bad) && none(good) && all(badMark) && none(goodMark) ? 0 : none(bad) && all(good) && none(badMark) && all(goodMark) ? 1 : 0.5;
    // Words and arrows of the two ways are never there together, and none while the two ways dissolve.
    marks = !(badMark > 0 && goodMark > 0) && (none(badMark) || good === 0) && (none(goodMark) || good === 1);
    // A true dissolve: the two ways are together exactly one. Both in full would be two hands at once (-3), less than
    // one lets the ground show through (-4). In a browser that cannot add two pictures up one of them is there in full.
    const adds = CSS.supports('mix-blend-mode', 'plus-lighter');
    if (far === 0.5 && marks && (adds ? Math.abs(bad + good - 1) > 1e-9 : Math.max(bad, good) !== 1)) far = bad + good > 1 ? -3 : -4;
    // While both are there the page has to add them up, and only then.
    const mixing = [...figure.querySelectorAll('[data-m=cross]')].map((group) => group.hasAttribute('data-mix') && getComputedStyle(group).isolation === 'isolate' && getComputedStyle(group.querySelector(':scope > [data-m=good]') ?? group).mixBlendMode === (group.querySelector(':scope > [data-m=good]') ? 'plus-lighter' : 'normal'));
    if (adds && marks && far >= 0 && (good > 0 && good < 1 ? !mixing.every(Boolean) : figure.querySelector('[data-mix]'))) far = -5;
  }
  const art = figure.querySelector('.art');
  // How well a caption can be read: the contrast of its words to the ground they stand on, as the rules for readable pages count it.
  const rgba = (text) => { const n = text.match(/[\d.]+/g).map(Number); return [n[0], n[1], n[2], n[3] ?? 1]; };
  const groundOf = (el) => {
    const layers = [];
    for (let e = el; e; e = e.parentElement) { const c = rgba(getComputedStyle(e).backgroundColor); if (c[3] > 0) { layers.push(c); if (c[3] === 1) break; } }
    return layers.reverse().reduce((under, c) => under.map((v, i) => c[i] * c[3] + v * (1 - c[3])), [255, 255, 255]);
  };
  const light = (colour) => { const [r, g, b] = colour.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const contrast = (el) => {
    const [ground, c] = [groundOf(el), rgba(getComputedStyle(el).color)];
    let strength = c[3];
    for (let e = el; e; e = e.parentElement) strength *= Number(getComputedStyle(e).opacity);
    const [a, b] = [light(c.slice(0, 3).map((v, i) => v * strength + ground[i] * (1 - strength))), light(ground)].sort((x, y) => y - x);
    return Math.round(((a + 0.05) / (b + 0.05)) * 10) / 10;
  };
  // Where the drawing lies on the screen, in its pixels: in its room, and on whole pixels with every sheet of it?
  const room = figure.querySelector('.room');
  const dots = window.devicePixelRatio;
  const [r, around] = [art.getBoundingClientRect(), room.getBoundingClientRect()];
  const fit = {
    edges: [r.left, r.top, r.width, r.height].map((v) => Math.round(v * dots * 1000) / 1000),
    whole: [r.left, r.top, r.width, r.height].every((v) => Math.abs(v * dots - Math.round(v * dots)) < 0.01),
    inside: r.left >= around.left - 0.01 && r.top >= around.top - 0.01 && r.right <= around.right + 0.01 && r.bottom <= around.bottom + 0.01,
    lost: [(around.width - r.width) * dots, (around.height - r.height) * dots].map((v) => Math.round(v * 1000) / 1000),
    sheets: [...art.children].every((sheet) => { const one = sheet.getBoundingClientRect(); return [one.left - r.left, one.top - r.top, one.width - r.width, one.height - r.height].every((v) => Math.abs(v) < 0.01); }),
    shape: Math.round((r.width / r.height) * 10000) / 10000,
  };
  return {
    moving: true, still, places, place, words, phase: figure.dataset.phase, resting: figure.dataset.resting === 'true', far: marks ? far : -2, pictures: bodies[0]?.of ?? 0,
    label: art.getAttribute('aria-label'), role: art.getAttribute('role'), sheets: art.querySelectorAll(':scope > svg').length,
    // Nothing that was written into the page as markup may carry a style: the drawing (every <svg> and all in it) and the captions.
    inline: figure.querySelectorAll('.art [style], .art style, figcaption [style], figcaption style').length,
    art: box(art), room: box(room), fit, ...box(figure), middle: Math.round(box(art).left + box(art).width / 2 - (box(figure.parentElement).left + box(figure.parentElement).width / 2)),
    captions: [...figure.querySelectorAll('figcaption button')].map((b) => ({ way: b.className.split(' ')[0], says: b.innerText.trim(), now: b.classList.contains('now'), held: b.getAttribute('aria-pressed'), contrast: contrast(b), faint: contrast(b) < 9, icons: b.querySelectorAll('svg').length, ...box(b) })),
  };
}

/** Counts, from now on, the frame requests and the timers of the page that are still waiting. */
function countWaiting() {
  const waiting = { frames: new Set(), timers: new Set() };
  window.__waiting = () => ({ frames: waiting.frames.size, timers: waiting.timers.size });
  const { requestAnimationFrame: frame, cancelAnimationFrame: noFrame, setTimeout: later, clearTimeout: never, setInterval: every, clearInterval: stop } = window;
  window.requestAnimationFrame = (run) => { const id = frame.call(window, (time) => { waiting.frames.delete(id); run(time); }); waiting.frames.add(id); return id; };
  window.cancelAnimationFrame = (id) => { waiting.frames.delete(id); noFrame.call(window, id); };
  window.setTimeout = (run, ...more) => { const id = later.call(window, (...all) => { waiting.timers.delete(id); run(...all); }, ...more); waiting.timers.add(id); return id; };
  window.setInterval = (run, ...more) => { const id = every.call(window, run, ...more); waiting.timers.add(id); return id; };
  window.clearTimeout = (id) => { waiting.timers.delete(id); never.call(window, id); };
  window.clearInterval = (id) => { waiting.timers.delete(id); stop.call(window, id); };
}

/** Notes, from now on, what the page puts where its drawings are: 'still' for still drawings, 'moving' for one that moves. */
function watchDrawings() {
  window.__drawn = [];
  let old = [];
  /** From now on only what a new page puts there counts: the drawings that stand there at this moment are forgotten. */
  window.__forget = () => { old = [...document.querySelectorAll('.ls-drawings figure')]; window.__drawn = []; };
  const look = () => {
    const figures = [...document.querySelectorAll('.ls-drawings figure')].filter((one) => !old.includes(one));
    if (!figures.length) return;
    const kind = figures.some((one) => one.classList.contains('moving')) ? 'moving' : 'still';
    if (window.__drawn.at(-1) !== kind) window.__drawn.push(kind);
  };
  new MutationObserver(look).observe(document.documentElement, { childList: true, subtree: true });
}

/** Notes every style in the markup that a content policy without 'unsafe-inline' for styles refuses, and where it stood. */
function watchStyles() {
  window.__styles = [];
  document.addEventListener('securitypolicyviolation', (event) => {
    if (!/^style-src/.test(event.violatedDirective)) return;
    const el = event.target instanceof Element ? event.target : null;
    window.__styles.push(`${event.violatedDirective} on <${el ? el.tagName.toLowerCase() : '?'}${el?.getAttribute('class') ? ` class="${el.getAttribute('class')}"` : ''}>${el?.closest('.ls-drawings') ? ' in the drawings' : ''}`);
  });
}
/**
 * The policy the app is built with allows styles in the markup ('unsafe-inline'), so it would not say a word about one
 * in a drawing. For these pages a second policy is laid on that refuses every style attribute in markup.
 */
const STRICT = `<meta http-equiv="Content-Security-Policy" content="style-src-attr 'none'">`;

/**
 * An old habit: when the mistakes of the step of today were all shown, the session has one of an earlier step. The app plans
 * the session itself, and then it is opened at that page, as after an interruption.
 */
async function oldHabit(part, { instrument, progress, now, title, from, art }) {
  const wrong = [];
  const need = (fine, text) => { if (!fine) wrong.push(text); };
  const key = (name) => (instrument === 'piano' ? `${name}.piano` : name);
  const tools = await part.newPage({ viewport: { width: 1376, height: 1032 }, reducedMotion: 'reduce' });
  const { page } = tools;
  page.setDefaultTimeout(5000);
  await page.clock.install({ time: now });
  await page.addInitScript(fakeSound);
  await page.addInitScript(([which, name, saved]) => { if (localStorage.getItem(name)) return; localStorage.setItem('guitair.instrument', which); localStorage.setItem(name, saved); }, [instrument, key('guitair.lessons'), JSON.stringify(progress)]);
  const stored = (name) => page.evaluate((one) => JSON.parse(localStorage.getItem(one) || 'null'), key(name));
  const tap = async (what) => { await page.locator(`[data-do=${what}]`).first().click(); await page.clock.runFor(700); };
  await page.goto(part.site.url);
  await page.clock.runFor(300);
  const parts = await page.locator('.bp-plan:visible li').allInnerTexts();
  await tap('start');
  await tap('leave');
  const day = await stored('guitair.session');
  const index = day.blocks.findIndex(({ kind }) => kind === 'watch');
  const block = day.blocks[index];
  need(block?.old === true, `the session has ${JSON.stringify(block)}`);
  need(parts.includes('An old habit'), `Today lists ${parts.join(', ')}`);
  await page.evaluate(([name, kept]) => localStorage.setItem(name, kept), [key('guitair.session'), JSON.stringify({ ...day, index })]);
  // Twice: a reload in between keeps the page.
  for (const time of ['at first', 'after a reload']) {
    await page.reload();
    await page.clock.runFor(300);
    await tap('start');
    const { title: name, say, text, wrong: bad } = await page.evaluate(readPage);
    need(name === title && say.startsWith(`From step ${from}. This happens`) && /An old habit, \d minutes?/.test(text) && !text.includes('A common mistake'), `${time} the page says: ${text.slice(0, 160)}`);
    const drawn = await page.evaluate(() => [...document.querySelectorAll('.ls-drawings figure > .art')].map((one) => one.getAttribute('aria-label')));
    need(drawn.length === 2 && drawn.some((label) => label.includes(art)), `${time} it shows ${drawn.join(' | ') || 'no drawing'}`);
    need(!bad.length, bad.join(', '));
    need(!Object.keys((await stored('guitair.lessons')).watched ?? {}).includes(`${block.step}:${block.mistake}`), `${time} its day is stored before the player went on`);
    if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `old-habit-${instrument}.png`) });
  }
  await tap('main');
  const at = (await stored('guitair.lessons')).watched[`${block.step}:${block.mistake}`];
  need(at > now && at < now + minute, `going on stores ${at}, and it is ${now}`);
  await tools.context.close();
  part.ok(!wrong.length, `${instrument}: an old habit has its page, keeps it after a reload, and going on stores its day`, wrong.join('\n     '));
}

/**
 * A page that shows one pair, with motion allowed and with "Reduce Motion". `block` is the part of the session with the pair,
 * `pair` its name. `several`: a part of a session that shows two drawings which are no pair.
 */
async function moves({ ok, newPage, site }, { instrument, pair, progress, now, block, several }) {
  const name = `${instrument}, ${pair}`;
  const key = (stored) => (instrument === 'piano' ? `${stored}.piano` : stored);
  const file = new RegExp(`/assets/${pair}-[\\w-]{6,}\\.js$`);

  /**
   * Opens the session at the page with the pair. hold: the movement comes only when `release` is called. fail: it never
   * comes. before: pages of the session that come first, so that the pair is not the page the session goes on with.
   */
  const open = async ({ motion = 'no-preference', hold = false, fail = false, shown = block, before = [], look = 'dark', dots = 1, size = [1376, 1032] } = {}) => {
    const tools = await newPage({ viewport: { width: size[0], height: size[1] }, reducedMotion: motion, deviceScaleFactor: dots });
    const { page } = tools;
    page.setDefaultTimeout(5000);
    const [asked, all, came] = [[], [], []];
    page.on('request', (request) => { all.push(request.url()); if (file.test(request.url())) asked.push(request.url()); });
    page.on('requestfinished', (request) => { if (file.test(request.url())) came.push(request.url()); });
    await page.route(site.url, async (route) => {
      const response = await route.fetch();
      const html = await response.text();
      await route.fulfill({ response, body: html.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n${STRICT}`) });
    });
    await page.addInitScript(watchStyles);
    let release = () => {};
    const held = new Promise((done) => { release = done; });
    if (hold || fail) await page.route(file, async (route) => { if (fail) return route.abort(); await held; return route.continue(); });
    await page.clock.install({ time: now });
    await page.addInitScript(fakeSound);
    const day = { length: 'long', blocks: [{ part: 'ready', kind: 'ready', minutes: 2 }, ...before, shown, { part: 'end', kind: 'end', minutes: 0 }], index: 1, seconds: 300, before: progress, at: now - minute };
    await page.addInitScript(([which, names, saved, session, colours]) => {
      localStorage.setItem('guitair.instrument', which);
      localStorage.setItem('guitair.look', colours);
      if (localStorage.getItem(names[0])) return;
      localStorage.setItem(names[0], saved);
      localStorage.setItem(names[1], session);
    }, [instrument, [key('guitair.lessons'), key('guitair.session')], JSON.stringify(progress), JSON.stringify(day), look]);
    await page.goto(site.url);
    await page.clock.runFor(300);
    // From here on the clock of the page stands still unless the test turns it: the times below are counted to the frame.
    await page.clock.pauseAt(now + 30_000);
    await page.evaluate(countWaiting);
    // The page draws itself in real time, the drawing moves by the clock of the page: after every turn of that clock the page gets a moment.
    const settle = () => page.evaluate(() => new Promise((done) => { let left = 3; const { port1, port2 } = new MessageChannel(); port1.onmessage = () => (--left ? port2.postMessage(0) : done()); port2.postMessage(0); }));
    const go = async (ms) => { await page.clock.runFor(ms); await settle(); };
    const jump = async (ms) => { await page.clock.fastForward(ms); await settle(); };
    const read = () => page.evaluate(readMove);
    const waiting = () => page.evaluate(() => window.__waiting());
    /** Waits until the page shows its drawings in this way. The clock is turned 20 ms at a time, so it is known within that when they came. */
    const until = async (test) => { for (let i = 0; i < 300; i++) { if (test(await read())) return true; await page.clock.runFor(20); await new Promise((done) => setTimeout(done, 25)); } return false; };
    // The start page has asked for the movement of the page that comes (see BeginButton). A player reads that page for a
    // moment; here the test waits until the file is there, at most two seconds, so that what follows does not hang on chance.
    if (motion !== 'reduce' && !hold && !fail && !before.length) for (let i = 0; i < 80 && !came.length; i++) await new Promise((done) => setTimeout(done, 25));
    await settle();
    await page.evaluate(watchDrawings);
    await page.locator('[data-do=start]').click();
    const caption = (way) => page.locator(`.ls-drawings figure.moving button.${way}`);
    /** Starts a round at its beginning: holding the wrong way and letting it go does that. */
    const fromStart = async () => { await caption('bad').click(); await settle(); if ((await read()).captions[0].held !== 'true') { await caption('bad').click(); await settle(); } await caption('bad').click(); await settle(); };
    return { ...tools, asked, all, came, release, go, jump, read, waiting, until, settle, caption, fromStart, drawn: () => page.evaluate(() => window.__drawn), styles: () => page.evaluate(() => window.__styles), strict: () => page.evaluate(() => document.querySelectorAll('meta[http-equiv=Content-Security-Policy]').length === 2), faults: async () => (await page.evaluate(readPage))?.wrong ?? ['the page of the session is gone'] };
  };
  const isMoving = (at) => at.moving;
  const isStill = (at) => !at.moving && at.still.length === 2 && at.still.every((one) => one.svgs === 1);

  // ---- "Reduce Motion": the two still drawings, as before ----
  const calm = await open({ motion: 'reduce' });
  const two = await calm.until(isStill);
  await calm.go(3000);
  const quiet = await calm.read();
  ok(two && isStill(quiet) && quiet.still[0].way === 'good' && quiet.still[0].says === 'Like this' && quiet.still[1].way === 'bad' && quiet.still[1].says === 'Not like this' && quiet.still[0].left < quiet.still[1].left
    && quiet.still[0].art.height === quiet.still[1].art.height && quiet.still[0].height === quiet.still[1].height,
  `${name}: with "Reduce Motion" the two still drawings stand side by side, "Like this" on the left`, JSON.stringify(quiet.still));
  ok(!calm.asked.length, `${name}: with "Reduce Motion" the movement is not even fetched`, calm.asked.join(', '));
  const calmFaults = await calm.faults();
  const calmDuring = await calm.waiting();
  await calm.page.locator('[data-do=leave]').click();
  await calm.go(1000);
  const calmAfter = await calm.waiting();
  ok(!(await calm.violations()).length, `${name}: with "Reduce Motion" the content policy blocks nothing`, (await calm.violations()).join(', '));
  await calm.context.close();

  // ---- motion allowed: one drawing, both captions ----
  const tools = await open();
  const { page, go, jump, read, caption } = tools;
  const there = await tools.until(isMoving);
  let at = await read();
  ok(there && !at.still.length && at.sheets >= 2 && at.role === 'img' && at.inline === 0, `${name}: the page shows one drawing in place of the two`, JSON.stringify({ ...at, places: undefined }));
  if (!there) { await tools.context.close(); return; }
  const firstDrawn = await tools.drawn();
  ok(firstDrawn.join() === 'moving' && tools.asked.length === 1, `${name}: the drawing moves from its first moment: the two still drawings are never put on the page before it`, `the page put there: ${firstDrawn.join(', then ')}; the movement was asked for ${tools.asked.length} times`);
  ok(at.captions.length === 2 && at.captions[0].way === 'bad' && at.captions[0].says === 'Not like this' && at.captions[1].way === 'good' && at.captions[1].says === 'Like this' && at.captions[0].left + at.captions[0].width <= at.captions[1].left + 1
    && at.captions.every((one) => one.icons === 1 && one.held === 'false' && one.height >= 55 && one.top >= at.art.top + at.art.height - 9),
  `${name}: under it both captions as buttons, "Not like this" on the left and "Like this" on the right, each with its sign`, JSON.stringify(at.captions));
  // One drawing has the whole place that the two still ones share, so it is never smaller than one of them. In its room it lies
  // on whole pixels of the screen, for which it may be up to four of them narrower and three lower (see usePlace in Moving.tsx).
  const under = at.height - at.room.height + (await page.locator('.ls-facing > p').count()) * 40;
  ok(at.room.height >= quiet.still[0].art.height && (Math.abs(at.room.width - at.place.width) <= 2 || Math.abs(at.room.height + under - at.place.height) <= 10) && Math.abs(at.middle) <= 1
    && at.fit.inside && at.fit.lost[0] >= -0.01 && at.fit.lost[0] < 5 && at.fit.lost[1] >= -0.01 && at.fit.lost[1] < 4.5 && Math.abs(at.fit.shape - 4 / 3) < 0.001,
  `${name}: the drawing is as large as its place allows, never smaller than one of the two still ones, and stands in the middle`, `${JSON.stringify(at.art)} in the room ${JSON.stringify(at.room)}, the place ${JSON.stringify(at.place)}, ${JSON.stringify(at.fit)}, the figure ${at.height} high at ${at.top}, ${at.middle} px from the middle; still: ${JSON.stringify(quiet.still[0])}`);
  ok(at.fit.whole && at.fit.sheets, `${name}: the drawing and every sheet of it lie on whole pixels of the screen, so no rim is cut off and nothing is blurred`, JSON.stringify(at.fit));
  const [lit, unlit] = [at.captions.find((one) => one.now), at.captions.find((one) => !one.now)];
  ok(lit && unlit && unlit.contrast >= 4.5 && lit.contrast >= 2 * unlit.contrast, `${name}: the caption that is not true at the moment is faint but can be read (4.5 to 1 or more), the true one stands out`, `faint ${unlit?.contrast} to 1, in full ink ${lit?.contrast} to 1`);
  ok(at.places === quiet.places, `${name}: head, buttons and foot are where they are with the two still drawings`, `${at.places}\n     ${quiet.places}`);
  // The words of a mistake stand beside the one drawing on a page that is wider than high, and under it on one that is higher.
  const wide = page.viewportSize().width > page.viewportSize().height;
  ok(!at.words || (wide ? at.words.left >= at.place.left + at.place.width + 40 : at.words.top >= at.place.top + at.place.height + 10), `${name}: the words of a mistake stand beside the drawing on a wide page, under it on a high one`, JSON.stringify([at.place, at.words]));
  const standing = JSON.stringify([at.places, at.place, at.words]);
  ok(tools.asked.length === 1, `${name}: the movement is fetched when the page needs it, once`, tools.asked.join(', '));
  ok(new RegExp(`^Not like this: .{20,} Like this: .{20,}$`).test(at.label), `${name}: a screen reader hears what both ways show`, at.label);
  const faults = await tools.faults();
  ok(!faults.length && !calmFaults.length, `${name}: nothing sticks out, is cut off or too small, with the drawing that moves and with the two still ones`, [...faults, ...calmFaults].join('; '));

  // ---- the times: from the moment it is there, in steps of 50 ms ----
  const places = new Set([standing]);
  const seen = [];
  for (let t = 50; t <= ROUND + WRONG + CHANGE + 250; t += 50) {
    await go(50);
    at = await read();
    places.add(JSON.stringify([at.places, at.place, at.words]));
    seen.push({ t, phase: at.phase, far: at.far, now: at.captions.filter((one) => one.now).map((one) => one.way).join(), faint: at.captions.filter((one) => one.faint).length, resting: at.resting });
  }
  const runs = [];
  for (const one of seen) { if (runs.at(-1)?.phase === one.phase) runs.at(-1).to = one.t; else runs.push({ phase: one.phase, from: one.t, to: one.t }); }
  const wanted = [['wrong', 0], ['change', WRONG], ['right', WRONG + CHANGE], ['change', ROUND - BACK], ['wrong', ROUND], ['change', ROUND + WRONG], ['right', ROUND + WRONG + CHANGE]];
  ok(runs.length === wanted.length && runs.every((run, i) => run.phase === wanted[i][0] && run.from >= wanted[i][1] - 60 && run.from <= wanted[i][1] + 130),
    `${name}: the wrong way stands 1.8 s, it changes in 0.7 s, the right way stands 2.4 s, it goes back in 0.3 s and begins again`, runs.map((run) => `${run.phase} from ${run.from}`).join(', '));
  const during = (phase) => seen.filter((one) => one.phase === phase);
  ok(during('wrong').length > 30 && during('wrong').every((one) => one.far === 0 && one.now === 'bad' && one.faint === 1), `${name}: while the wrong way stands the drawing is the wrong one, "Not like this" in full ink and "Like this" faint`, JSON.stringify(during('wrong').find((one) => one.far !== 0 || one.now !== 'bad' || one.faint !== 1)));
  ok(during('right').length > 40 && during('right').every((one) => one.far === 1 && one.now === 'good' && one.faint === 1), `${name}: while the right way stands the drawing is the right one, "Like this" in full ink and "Not like this" faint`, JSON.stringify(during('right').find((one) => one.far !== 1 || one.now !== 'good' || one.faint !== 1)));
  const [first, back] = [seen.filter((one) => one.phase === 'change' && one.t < WRONG + CHANGE + 100), seen.filter((one) => one.phase === 'change' && one.t > ROUND - BACK - 100 && one.t < ROUND + 100)];
  ok(first.length >= 12 && first.every((one) => one.now === '' && one.faint === 2 && one.far >= 0 && one.far <= 1) && first.filter((one) => one.far > 0 && one.far < 1).length >= 8 && back.some((one) => one.far > 0 && one.far < 1) && back.every((one) => one.faint === 2),
    `${name}: during the change the drawing is between the two, and both captions are faint`, JSON.stringify([...first, ...back].map((one) => [one.t, one.far, one.now, one.faint])));
  if (at.pictures) {
    const steps = [...new Set(first.map((one) => one.far))];
    ok(at.pictures >= 8 && steps.length >= 8 && steps.every((far, i) => !i || far > steps[i - 1]), `${name}: the body goes through its pictures in between, one after the other`, `${at.pictures} pictures, seen ${steps.map((far) => Math.round(far * (at.pictures - 1))).join(' ')}`);
  }
  ok(places.size === 1 && seen.every((one) => !one.resting), `${name}: while it moves nothing else on the page changes its place`, `${places.size} different pages`);

  // ---- a tap on a caption holds that way, a second one lets it go ----
  await caption('good').click();
  await tools.settle();
  at = await read();
  const heldAt = await tools.waiting();
  await jump(20000);
  await go(200);
  const later = await read();
  ok([at, later].every((one) => one.far === 1 && one.phase === 'right' && !one.resting && one.captions[1].held === 'true' && one.captions[1].now && one.captions[0].held === 'false' && !one.captions[0].now && one.captions[0].faint),
    `${name}: a tap on "Like this" holds the right way still, and says so to a screen reader`, JSON.stringify([at, later].map((one) => [one.far, one.phase, one.captions.map((c) => [c.held, c.now])])));
  ok(!/Not like this/.test(at.label) && at.label.length > 20, `${name}: a screen reader hears what the held way shows`, at.label);
  await caption('good').click();
  await tools.settle();
  at = await read();
  const runningAt = await tools.waiting();
  await go(RIGHT - 200);
  const stays = await read();
  await go(350);
  const goes = await read();
  await go(BACK + 100);
  const again = await read();
  ok(at.captions.every((one) => one.held === 'false') && at.far === 1 && stays.phase === 'right' && stays.far === 1 && goes.phase === 'change' && again.phase === 'wrong' && again.far === 0,
    `${name}: a second tap on it lets it run on: the right way stands its time and it begins again`, JSON.stringify([at, stays, goes, again].map((one) => [one.phase, one.far])));
  ok(runningAt.frames === heldAt.frames + 1, `${name}: while it runs one frame request waits, while it is held none`, `${runningAt.frames} and ${heldAt.frames}`);
  await caption('bad').click();
  await tools.settle();
  at = await read();
  await jump(20000);
  await go(200);
  const kept = await read();
  ok([at, kept].every((one) => one.far === 0 && one.phase === 'wrong' && one.captions[0].held === 'true' && one.captions[0].now && one.captions[1].held === 'false' && one.captions[1].faint),
    `${name}: a tap on "Not like this" holds the wrong way still`, JSON.stringify([at, kept].map((one) => [one.far, one.phase, one.captions.map((c) => [c.held, c.now])])));
  await page.locator('.ls-drawings figure.moving .art').click();
  await tools.settle();
  at = await read();
  await go(WRONG - 150);
  const before = await read();
  await go(300);
  const after = await read();
  ok(at.captions.every((one) => one.held === 'false') && before.phase === 'wrong' && before.far === 0 && after.phase === 'change', `${name}: a tap on the drawing lets it run on from the wrong way`, JSON.stringify([at, before, after].map((one) => [one.phase, one.far])));
  await caption('good').click();
  await caption('bad').click();
  await tools.settle();
  at = await read();
  ok(at.captions[0].held === 'true' && at.captions[1].held === 'false' && at.far === 0, `${name}: a tap on the other caption holds the other way`, JSON.stringify(at.captions));

  // ---- after three rounds it rests on the right way; a tap on the drawing starts three more ----
  await tools.fromStart();
  await jump(REST - 500);
  await go(200);
  const nearly = await read();
  await go(600);
  const rests = await read();
  const restAt = await tools.waiting();
  await jump(60000);
  await go(200);
  const long = await read();
  ok(nearly.phase === 'change' && !nearly.resting && [rests, long].every((one) => one.resting && one.phase === 'right' && one.far === 1 && one.captions[1].now && !one.captions[0].now && one.captions.every((c) => c.held === 'false')),
    `${name}: after three rounds it rests on the right way`, JSON.stringify([nearly, rests, long].map((one) => [one.phase, one.far, one.resting])));
  ok(restAt.frames === heldAt.frames, `${name}: at rest no frame request waits`, `${restAt.frames}, held ${heldAt.frames}`);
  await page.locator('.ls-drawings figure.moving .art').click();
  await tools.settle();
  await go(BACK + 200);
  const anew = await read();
  await jump(REST - 700);
  await go(200);
  const third = await read();
  await go(1200);
  const rested = await read();
  ok(anew.phase === 'wrong' && anew.far === 0 && !anew.resting && third.phase === 'change' && !third.resting && rested.resting && rested.far === 1, `${name}: a tap on the drawing at rest starts three more rounds`, JSON.stringify([anew, third, rested].map((one) => [one.phase, one.far, one.resting])));
  const ended = await read();
  ok(JSON.stringify([ended.places, ended.place, ended.words]) === standing, `${name}: held, let go and at rest, everything else on the page is still where it was`);

  // ---- the page is not shown: time stands still ----
  await tools.fromStart();
  await go(1000);
  const shownAt = await tools.waiting();
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  const hiddenAt = await tools.waiting();
  await jump(30000);
  await go(200);
  const away = await read();
  await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
  await go(WRONG - 1000 - 200);
  const back1 = await read();
  await go(400);
  const back2 = await read();
  ok(hiddenAt.frames === shownAt.frames - 1 && away.phase === 'wrong' && away.far === 0 && back1.phase === 'wrong' && back2.phase === 'change',
    `${name}: while the page is not shown the drawing stands and asks for no frame; shown again it goes on where it was`, JSON.stringify([shownAt, hiddenAt, away.phase, back1.phase, back2.phase]));
  ok(!(await tools.violations()).length, `${name}: the content policy blocks nothing`, (await tools.violations()).join(', '));
  ok(await tools.strict() && !(await tools.styles()).length && (await read()).inline === 0, `${name}: nothing in the drawing or its captions is styled in the markup: a content policy that refuses such styles has nothing to refuse`, `the strict policy was ${(await tools.strict()) ? '' : 'NOT '}on the page; refused: ${(await tools.styles()).join(', ') || 'nothing'}; elements with a style of their own: ${(await read()).inline}`);
  await tools.context.close();

  // ---- the light colours, and a screen with two pixels to one like the iPad, in a room that is no whole number wide ----
  for (const [what, how] of [['in the light colours', { look: 'light' }], ['on a screen like the iPad', { dots: 2, size: [1366, 1024] }]]) {
    const other = await open(how);
    const came = await other.until(isMoving);
    const seenThere = await other.read();
    const [on, off] = [seenThere.captions?.find((one) => one.now), seenThere.captions?.find((one) => !one.now)];
    ok(came && on && off && off.contrast >= 4.5 && on.contrast >= 2 * off.contrast, `${name}, ${what}: the faint caption can be read (4.5 to 1 or more), the true one stands out`, `faint ${off?.contrast} to 1, in full ink ${on?.contrast} to 1`);
    ok(came && seenThere.fit.whole && seenThere.fit.sheets && seenThere.fit.inside && seenThere.fit.lost[0] >= -0.01 && seenThere.fit.lost[0] < 5 && seenThere.fit.lost[1] >= -0.01 && seenThere.fit.lost[1] < 4.5,
      `${name}, ${what}: the drawing lies in its room on whole pixels of the screen`, JSON.stringify(seenThere.fit));
    ok(came && (await other.drawn()).join() === 'moving' && !(await other.styles()).length, `${name}, ${what}: it moves from its first moment, with no style in its markup`, `${(await other.drawn()).join(', then ')}; ${(await other.styles()).join(', ')}`);
    await other.context.close();
  }

  // ---- until the movement has come the two still drawings stand there; leaving in the middle of a change leaves nothing running ----
  const slow = await open({ hold: true });
  const meanwhile = await slow.until(isStill);
  await slow.go(2000);
  const waits = await slow.read();
  ok(meanwhile && isStill(waits) && waits.still.every((one, i) => one.way === quiet.still[i].way && one.art.left >= waits.place.left - 1 && one.left + one.width <= waits.place.left + waits.place.width + 1 && one.top + one.height <= waits.place.top + waits.place.height + 1)
    && JSON.stringify([waits.places, waits.place, waits.words]) === standing, `${name}: until the movement has come, the page shows the two still drawings, and everything else already stands where it stays`, JSON.stringify([waits.still, waits.place, waits.words]));
  slow.release();
  const came = await slow.until(isMoving);
  await slow.go(3000);
  const mid = await slow.read();
  const moveDuring = await slow.waiting();
  await slow.fromStart();
  await slow.go(WRONG + 300);
  const changing = await slow.read();
  await slow.page.locator('[data-do=leave]').click();
  await slow.go(1000);
  const moveAfter = await slow.waiting();
  const left = await slow.read();
  ok(came && mid.moving && mid.phase === 'right', `${name}: when the movement comes, the drawing begins to move`, JSON.stringify([came, mid.moving, mid.phase]));
  ok(changing.phase === 'change' && !left.moving && !left.still.length && moveAfter.frames === calmAfter.frames && moveAfter.timers === calmAfter.timers && moveDuring.frames === calmDuring.frames + 1 && moveDuring.timers === calmDuring.timers,
    `${name}: the page is left in the middle of a change, and no timer or frame request is left running`,
    `while it runs ${JSON.stringify(moveDuring)}, after leaving ${JSON.stringify(moveAfter)}; with the two still drawings ${JSON.stringify(calmDuring)} and ${JSON.stringify(calmAfter)}`);
  ok(!(await slow.violations()).length, `${name}: the content policy blocks nothing when the page is left`, (await slow.violations()).join(', '));
  await slow.context.close();

  if (!several) return;
  // ---- the movement does not come at all ----
  const none = await open({ fail: true });
  const stays2 = await none.until(isStill);
  await none.go(5000);
  const never = await none.read();
  ok(stays2 && isStill(never) && JSON.stringify(never.still) === JSON.stringify(quiet.still) && none.asked.length >= 1 && !(await none.faults()).length, `${name}: when the movement cannot be fetched, the two still drawings stay`, JSON.stringify(never.still));
  await none.context.close();

  // ---- the pair is the third page: the start page knows nothing of it, the page before it fetches its movement ----
  const far = await open({ before: [several, several] });
  const firstPage = await far.until((seen) => !seen.moving && seen.still.length === 2);
  await far.go(1500);
  const early = far.asked.length;
  await main(far.page).click();
  await far.go(1500);
  // This page asks for what the next one shows. A player stays on a page for a while; the test waits until the file is there.
  for (let i = 0; i < 80 && !far.came.length; i++) await new Promise((done) => setTimeout(done, 25));
  await far.settle();
  await far.page.evaluate(() => window.__forget());
  await main(far.page).click();
  const arrived = await far.until(isMoving);
  ok(firstPage && early === 0 && arrived && (await far.drawn()).join() === 'moving' && far.asked.length === 1,
    `${name}: reached from the page before it, the drawing moves from its first moment: that page has fetched the movement`,
    `while the first page stood the movement was asked for ${early} times, in all ${far.asked.length} times; the page of the pair put there: ${(await far.drawn()).join(', then ')}`);
  await far.context.close();

  // ---- two drawings that are no pair stay as they are ----
  const many = await open({ shown: several });
  const both = await many.until((now2) => !now2.moving && now2.still.length === 2);
  await many.go(3000);
  const side = await many.read();
  const movements = many.all.filter((url) => /\/assets\/(?!index-)[a-z-]+-[\w-]{8}\.js$/.test(url));
  ok(both && !side.moving && side.still.length === 2 && side.still.every((one) => one.svgs === 1) && side.still[0].left < side.still[1].left && !movements.length,
    `${name}: two drawings on one page that are no pair stay two still drawings, and no movement is fetched`, `${JSON.stringify(side.still)} ${movements.join(', ')}`);
  await many.context.close();
}

// First evenings, then players on the road.
const walks = [
  { name: 'new', start: '[data-do=new]', back: [9] },
  { name: 'plays', start: '[data-do=plays]' },
  { name: 'plays, unsure', start: '[data-do=plays]', no: 2 },
  { name: 'plays, four tiles', start: '[data-do=plays]', ticks: [1, 2, 3, 4], no: 5 },
  { name: 'two', no: 4, back: [3, 8] },
  { name: 'strum', no: 3 },
  { name: 'tune' },
  { name: 'ups', short: true },
  { name: 'g', no: 5 },
  { name: 'ready' },
  { name: 'late', short: true, no: 2 },
  { name: 'away' },
  { name: 'read' },
  { name: 'heart', no: 4 },
  { name: 'barre', no: 3 },
  // The four steps after it: chords with one finger more or less, fingers that stay, the muted stroke, bass and strum.
  { name: 'colour', no: 3 },
  { name: 'stay', back: [5] },
  { name: 'mute', no: 2 },
  { name: 'bass', back: [4, 9] },
];

module.exports = async (part) => {
  const { ok } = part;
  const only = process.env.ONLY?.split(',');
  const { SEEDS } = process.env;
  if (SEEDS) {
    for (const file of fs.readdirSync(SEEDS).filter((f) => !only || only.some((o) => f.startsWith(o)))) {
      const player = JSON.parse(fs.readFileSync(path.join(SEEDS, file), 'utf8'));
      const tools = await openAt(part, player);
      const name = path.basename(file, '.json');
      const begin = await tools.page.locator('[data-do=start]').count() ? '[data-do=start]' : `[data-do=${player.progress.start === 'nothing' ? 'new' : 'plays'}]`;
      const { wrong } = await walk(tools, { name, start: begin, no: 4 }).catch((e) => ({ wrong: [e.message] }));
      ok(!wrong.length, `${name}: the whole session`, wrong.join('\n     '));
      await tools.context.close();
    }
    return;
  }
  for (const { short, ...how } of walks.filter(({ name }) => !only || only.includes(name))) {
    const player = PLAYERS[how.name] ?? { now: new Date('2027-04-05T18:00:00').getTime() };
    const tools = await openAt(part, player);
    if (short) how.start = '.bp-begin .two';
    const { wrong, peeked } = await walk(tools, how);
    if (how.name === 'heart' && !peeked) wrong.push('no covered bar was tapped');
    ok(!wrong.length, `${how.name}: the whole session${short ? ' of five minutes' : ''}`, wrong.join('\n     '));
    await tools.context.close();
  }
  if (!only || only.includes('moves')) {
    // A card of the guitar and a mistake of the piano, each with a pair of drawings.
    await moves(part, { instrument: 'guitar', pair: 'press', ...PLAYERS.strum, block: { part: 'new', kind: 'card', step: 'light-clean-touch', points: [3], minutes: 1 }, several: { part: 'new', kind: 'card', step: 'light-clean-touch', points: [1], minutes: 1 } });
    const now = PLAYERS.strum.now;
    const piano = { done: {}, cards: { 'sit-and-sound': 2 }, sessions: [1, 2].map((days) => ({ at: now - days * 86_400_000, step: 'sit-and-sound', minutes: 15, long: true })), start: 'nothing', chosen: 'sit-and-sound', tempos: {}, songs: {} };
    await moves(part, { instrument: 'piano', pair: 'piano-seat', progress: piano, now, block: { part: 'new', kind: 'watch', step: 'sit-and-sound', mistake: 0, minutes: 1 } });
  }
  if (!only || only.includes('habit')) {
    // The step of today is one with all its mistakes shown, and nothing of the steps before it was: they were left out.
    const now = PLAYERS.strum.now;
    const player = (step, before) => ({ start: 'found', chosen: step, checks: { [step]: { at: now - 5 * 86_400_000, yes: [] } }, cards: { [step]: 9 }, done: Object.fromEntries(before.map((id) => [id, { at: now - 86_400_000, how: 'skipped' }])),
      sessions: [{ at: now - 86_400_000, step, minutes: 20, long: true }], watched: Object.fromEntries([0, 1, 2, 3].map((nth) => [`${step}:${nth}`, now - 2 * 86_400_000])) });
    await oldHabit(part, { instrument: 'guitar', progress: player('steady-hand', ['two-chords-one-song', 'light-clean-touch']), now, title: 'A finger leans on the string next to it', from: 2, art: 'the finger lies flat' });
    await oldHabit(part, { instrument: 'piano', progress: player('both-hands', ['sit-and-sound']), now, title: 'You sit too low', from: 1, art: 'a bench that is too low' });
  }
  if (only && !only.includes('taps')) return;
  const tools = await openAt(part, PLAYERS.strum);
  const wrong = await taps(tools);
  ok(!wrong.length, 'taps while a song runs', wrong.join('\n     '));
  await tools.context.close();
  const again = await openAt(part, PLAYERS.strum);
  const jumped = await doubleTaps(again);
  ok(!jumped.length, 'a double tap on every button of a session is one tap', jumped.join('\n     '));
  await again.context.close();
  const slow = await openAt(part, PLAYERS.strum);
  const silent = await tuning(slow);
  ok(!silent.length, 'a string to tune by goes on, also when the speaker wakes slowly', silent.join('\n     '));
  await slow.context.close();
};
