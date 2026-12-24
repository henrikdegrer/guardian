// Walks through whole sessions of the lessons, page by page, with the clock of the page turned forward by hand. On every
// page it looks for what sticks out or is cut off, and for a large button that does nothing.
// Pictures of every page: SHOTS=<folder> node tools/tests/app.js lessons
//   ONLY=heart,new takes only these walks, SIZE=1032x1376 another screen, LOOK=light the light colours.
// A session at every point of the road takes some minutes: node tools/tests/lessons.mjs --keep <folder>, then
//   SEEDS=<folder> node tools/tests/app.js lessons, with ONLY=01,02 for the first two steps.
// The players in lessons.json are made up: they went the road in the computer, each one is at another step.
const fs = require('fs');
const path = require('path');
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
    for (const what of [...ticks.map((n) => `[data-tile="${n}"]`), '[data-do=show]', '[data-do=use]']) { await page.locator(what).click(); await pass(page, 500); }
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
