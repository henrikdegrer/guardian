// Walks through whole sessions of the lessons, page by page, with the clock of the page turned forward by hand. On every
// page it looks for what sticks out or is cut off, and for a large button that does nothing.
// To see a page as the player does: SHOTS=<folder> node tools/tests/app.js lessons
//   ONLY=07-3 takes only the walks with that name, SIZE=1032x1376 another screen, LOOK=light the light colours.
const fs = require('fs');
const path = require('path');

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
 * One session from its first page to its last. `no`: every so many answers are "not yet". `again`: at this page the app is
 * loaded again, or left with X, and the session has to go on where it was.
 */
async function walk({ page, shot }, { name, start = '[data-do=start]', no = 0, again = {} }) {
  const wrong = [];
  const pages = new Map();
  let asked = 0;
  let count = 0;
  const yes = () => !(no && ++asked % no === 0);
  await page.locator(start).click();
  await pass(page, 500);
  for (let i = 0; i < 170; i++) {
    let at = await page.evaluate(readPage);
    if (!at) return { wrong: [...wrong, `the session is gone after ${i} pages`], pages };
    const key = `${at.index} ${at.title} | ${at.main} ${at.running}`;
    if (!pages.has(key)) {
      const label = `${name}-${String(++count).padStart(2, '0')}-${at.kind}${at.running ? '-running' : ''}`;
      wrong.push(...at.wrong.map((w) => `${label}: ${w}`));
      if (process.env.SHOTS) {
        if (at.running) { await shot(`${label}-count.png`); await pass(page, 6000); }
        await new Promise((r) => setTimeout(r, 400));
        await shot(`${label}.png`);
        if (process.env.WORDS) console.log(`[${label}] ${at.title}\n    ${at.say}\n    > ${at.main}${at.side.length ? `   (${at.side.join(' / ')})` : ''}`);
      }
    }
    pages.set(key, (pages.get(key) ?? 0) + 1);
    if (at.kind === 'end') return { wrong, pages, end: at };
    if (count === again[at.running ? 'running' : 'still'] || count === again.at) {
      const before = `${at.kind} ${at.index}`;
      again = {};
      if (count % 2) await page.locator('[data-do=leave]').click({ timeout: 500 }).catch(() => page.reload());
      else await page.reload();
      await pass(page, 5 * minute);
      await page.locator('[data-do=start]').click();
      await pass(page, 500);
      at = await page.evaluate(readPage);
      if (`${at.kind} ${at.index}` !== before) wrong.push(`${name}: went on at ${at.kind} ${at.index} instead of ${before}`);
      continue;
    }
    const times = pages.get(key);
    if (at.running) {
      for (let k = 0; k < 90 && await page.locator('.bp-look.running').count(); k++) await pass(page, 3000);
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
  return { wrong: [...wrong, `${name}: the session does not end`], pages };
}

const SEEDS = process.env.SEEDS || path.join(__dirname, 'seeds');
const walks = [];

module.exports = async (part) => {
  const { ok } = part;
  const list = process.env.ONLY ? process.env.ONLY.split(',').map((name) => ({ name, seed: /^\d/.test(name) ? name : '' })) : walks;
  for (const { name, seed, ...how } of list) {
    const given = seed ? JSON.parse(fs.readFileSync(path.join(SEEDS, `${seed}.json`), 'utf8')) : { now: new Date('2027-04-05T18:00:00').getTime() };
    const tools = await openAt(part, given);
    const start = seed ? '[data-do=start]' : name === 'nothing' ? '[data-do=new]' : '[data-do=plays]';
    const { wrong } = await walk(tools, { name, start, no: Number(process.env.NO || 0), ...how });
    ok(!wrong.length, `${name}: the whole session`, wrong.join('\n     '));
    await tools.context.close();
  }
};
