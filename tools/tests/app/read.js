// A step of the Road that is read without taking it, at both instruments: the two chips in its box, every card and every
// mistake of every step on every page the app has, the row of pages at the top, the way on, back and out, double taps, the
// choice between two ways to finger a chord, and that nothing about the lessons is stored, also while a session waits.
const path = require('path');
const { createRequire } = require('module');
const { pathToFileURL } = require('url');
const { brassy } = require('./kit');

const app = path.resolve(__dirname, '../../../app');
const DAY = 86_400_000;
const NOW = +new Date(2027, 11, 9, 18); // in winter, when every step is on the road
const SIZES = [[1376, 1032], [1376, 894], [1032, 1376], [1032, 1238]];
const WORDS = (n, one, many) => (n === 1 ? one : many);

module.exports = async ({ ok, newPage, site }) => {
  globalThis.window ??= { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
  const { runnerImport } = await import(pathToFileURL(createRequire(path.join(app, 'package.json')).resolve('vite')).href);
  const load = async (file) => (await runnerImport(path.resolve(app, 'src', file), { configFile: false, root: app, logLevel: 'error' })).module;
  const roads = { guitar: (await load('lessons/guitar.ts')).steps, piano: (await load('lessons/piano/road.ts')).steps };

  /** A player in the middle of the road: steps that are done, one that is left out, the one of now and later ones. */
  const player = (instrument) => {
    const steps = roads[instrument];
    return {
      done: Object.fromEntries(steps.slice(0, 7).map((step, i) => [step.id, { at: NOW - (30 - i) * DAY, how: i === 5 ? 'skipped' : 'lesson' }])), start: 'nothing', cards: { [steps[7].id]: 1 }, changes: {}, tempos: {}, songs: {}, checks: {},
      // At the piano a question of an earlier step is open. A session says so on its cards, and this page does not.
      gaps: instrument === 'piano' ? { [steps[1].id]: [0] } : {},
      sessions: [2, 1].map((ago) => ({ at: NOW - ago * DAY, step: steps[7].id, minutes: 15, long: true })),
    };
  };

  async function openAt(instrument, look = 'dark', size = SIZES[0]) {
    const tools = await newPage({ viewport: { width: size[0], height: size[1] }, reducedMotion: 'reduce' });
    const { page } = tools;
    page.setDefaultTimeout(6000);
    await page.clock.install({ time: NOW });
    await page.addInitScript((all) => { if (sessionStorage.filled) return; sessionStorage.filled = 1; for (const [name, value] of Object.entries(all)) localStorage.setItem(name, value); },
      { 'guitair.instrument': instrument, 'guitair.look': look, [`guitair.lessons${instrument === 'piano' ? '.piano' : ''}`]: JSON.stringify(player(instrument)) });
    await page.goto(site.url);
    await page.locator('.bp-top:visible').first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.clock.runFor(800);
    const tap = async (what, ms = 700) => { await page.locator(what).first().click(); await page.clock.runFor(ms); };
    const text = (what) => page.locator(what).first().innerText().then((t) => t.replace(/\s+/g, ' ').trim());
    const stored = () => page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
    return { ...tools, tap, text, stored, close: () => tools.context.close() };
  }

  /** What stands on the page, and what of it is cut off or touches something else. */
  const lookAt = (page) => page.evaluate(() => {
    const seen = (el) => el?.innerText.replace(/\s+/g, ' ').trim();
    const box = (el) => el.getBoundingClientRect();
    const part = document.querySelector('.bp-part');
    const wrong = [];
    for (const el of part.querySelectorAll('p, button, svg, figure, .art')) {
      const own = box(el);
      if (own.width && !el.parentElement.closest('svg') && (own.top < box(part).top - 1.5 || own.bottom > box(part).bottom + 1.5 || own.right > innerWidth + 1 || own.left < -1)) wrong.push(`${el.className.baseVal ?? el.className} ${el.tagName} leaves its place`);
    }
    if (box(document.querySelector('.bp-foot')).bottom > innerHeight) wrong.push('the buttons leave the page');
    const foot = [...document.querySelectorAll('.bp-foot button')];
    if (foot.some((el, i) => i > 0 && box(el).left < box(foot[i - 1]).right + 10)) wrong.push('two buttons touch');
    const stops = [...document.querySelectorAll('.bp-way button')];
    if (stops.some((el) => box(el).height < 55 || box(el).width < 55)) wrong.push('a stroke is too small for a finger');
    return {
      small: seen(document.querySelector('.bp-head .bp-small')), title: seen(document.querySelector('h1')), say: seen(document.querySelector('.bp-say')) ?? '', part: seen(part), foot: foot.map(seen),
      stops: stops.length, at: stops.findIndex((el) => el.getAttribute('aria-current') === 'page'), wrong, next: Math.round(box(foot.at(-1)).left),
      grounds: [...document.querySelectorAll('.bp-read button, .bp-read i')].flatMap((el) => [getComputedStyle(el).backgroundImage, getComputedStyle(el).backgroundColor, getComputedStyle(el).borderTopColor]),
    };
  });

  async function everyPage(instrument, look) {
    const { page, tap, text, stored, layoutFaults, shot, close } = await openAt(instrument, look);
    await tap('[data-do=road]');
    const before = await stored();
    const states = new Set();
    const faults = [];
    const says = [];
    const spots = new Set();
    for (const [n, step] of roads[instrument].entries()) {
      const name = `${instrument}, step ${n + 1}`;
      await tap(`[data-step=${step.id}]`);
      states.add(await page.locator(`li:has([data-step=${step.id}])`).getAttribute('class'));
      const box = await text('.bp-about');
      const [cards, mistakes] = [step.points.length, step.mistakes.length];
      const chips = (await page.locator('.bp-about [data-read]').allInnerTexts()).join('|');
      if (chips !== `${WORDS(cards, 'The card', `The ${cards} cards`)}|${mistakes} common ${WORDS(mistakes, 'mistake', 'mistakes')}` || /Ideas from/.test(box)) faults.push(`${name}: the chips say ${chips}`);
      await tap('[data-read=card]');
      const all = [...step.points.map((point, i) => ({ title: point.title, small: `Step ${n + 1}, ${cards === 1 ? 'the card' : `card ${i + 1} of ${cards}`}`, words: point.show ? '' : point.text })),
        ...step.mistakes.map(({ mistake, fix }, i) => ({ title: mistake.replace(/[.]$/, ''), small: `Step ${n + 1}, a common mistake${mistakes === 1 ? '' : `, ${i + 1} of ${mistakes}`}`, words: `What helps: ${fix}` }))];
      for (const [i, wanted] of all.entries()) {
        for (const [width, height] of SIZES) {
          await page.setViewportSize({ width, height });
          // The picture gets its new size a moment after the page, and later on a busy machine. Only what is still wrong after half a second is a fault.
          let seen, off;
          for (let look = 0; look < 20; look++) {
            await page.waitForTimeout(25);
            seen = await lookAt(page);
            off = [...seen.wrong, ...await layoutFaults()];
            if (!off.length) break;
          }
          const last = i === all.length - 1;
          const foot = [...(last ? [] : ['Back to the Road']), ...(i ? ['Back'] : []), last ? 'Back to the Road' : `Next: ${all[i + 1].title}`];
          if (seen.title !== wanted.title || seen.small !== wanted.small || !seen.part.includes(wanted.words.replace(/\s+/g, ' ')) || seen.stops !== all.length || seen.at !== i) faults.push(`${name}, page ${i + 1}: ${JSON.stringify(seen).slice(0, 300)}`);
          if (seen.foot.join('|') !== foot.join('|')) faults.push(`${name}, page ${i + 1}: the foot says ${seen.foot.join('|')}`);
          for (const fault of off) faults.push(`${name}, page ${i + 1} at ${width}x${height}: ${fault}`);
          if (brassy(seen.grounds)) faults.push(`${name}, page ${i + 1}: something is brass`);
          if (/still open/.test(seen.say)) says.push(`${name}, page ${i + 1}`);
          spots.add(`${width}: ${seen.next}`);
        }
        await page.setViewportSize({ width: SIZES[0][0], height: SIZES[0][1] });
        if (n === 7 && i === 0) await shot(`read-${instrument}.png`);
        await tap(`.bp-foot ${i < all.length - 1 ? '[data-do=next]' : '[data-do=leave]'}`, 450);
      }
      if ((await text('.bp-about')) !== box) faults.push(`${name}: the way back does not lead to its box`);
    }
    ok(!faults.length, `${instrument}: every card and mistake of every step is shown in full, in one row, on every page the app has`, faults.slice(0, 8).join('; '));
    ok(['done', 'out', 'now', 'later'].every((state) => states.has(state)), `${instrument}: steps that are done, left out, now and later can all be read`, [...states].join(', '));
    ok(!says.length, `${instrument}: no page speaks of a question that is open`, says.join(', '));
    ok(spots.size === new Set(SIZES.map(([width]) => width)).size, `${instrument}: the button that leads on stands in the same place on every page`, [...spots].join(', '));
    ok((await stored()) === before, `${instrument}: after the whole road was read, all that is stored is as it was`);
    await close();
  }

  async function ways() {
    const { page, tap, text, stored, nameless, close } = await openAt('guitar');
    // A session is begun and left, so that it waits.
    await tap('[data-do=start]');
    await tap('[data-do=main]');
    await tap('[data-do=leave]');
    await tap('[data-do=road]');
    const [before, start] = [await stored(), await text('.bp-about [data-do=start]')];
    ok(/Go on/.test(start), 'A session waits on the Road', start);
    const twice = async (what) => { await page.locator(what).first().dblclick(); await page.clock.runFor(700); };

    await twice('[data-read=mistake]');
    ok(/^Step 8, a common mistake, 1 of/.test(await text('.bp-head .bp-small')), 'The chip of the mistakes opens the first mistake, and a double tap leafs no further', await text('main:visible'));
    await tap('[data-page="0"]');
    ok((await text('.bp-head .bp-small')) === 'Step 8, card 1 of 4' && (await page.locator('.bp-foot [data-do=back]').count()) === 0, 'A tap on the first stroke leads to the first card, which has no way back');
    await twice('.bp-foot [data-do=next]');
    ok((await text('.bp-head .bp-small')) === 'Step 8, card 2 of 4', 'A double tap on "Next" leafs one page', await text('.bp-head .bp-small'));
    await page.setViewportSize({ width: 1032, height: 1376 });
    ok((await text('.bp-head .bp-small')) === 'Step 8, card 2 of 4', 'Turning the iPad keeps the page');
    await page.setViewportSize({ width: 1376, height: 1032 });
    await tap('.bp-foot [data-do=next]');
    await twice('.bp-foot [data-do=back]');
    ok((await text('.bp-head .bp-small')) === 'Step 8, card 2 of 4', 'A double tap on "Back" leafs one page back', await text('.bp-head .bp-small'));
    ok(!(await nameless()).length, 'Every button has a name');
    const links = await page.locator('.bp-read .from a').evaluateAll((list) => list.map((a) => [a.target, a.href, a.innerText]));
    ok(links.length === roads.guitar[7].from.length && links.every(([target, link, name], i) => target === '_blank' && link.startsWith('https://') && name === roads.guitar[7].from[i][0]), 'Whose ideas are in it, with links that open outside', JSON.stringify(links));
    ok((await page.evaluate(() => window.__screenOn)) === 1, 'The screen stays on while a page is read');

    // The page before the last one: the second tap must not press the way out that has just appeared.
    const pages = await page.locator('[data-page]').count();
    await tap(`[data-page="${pages - 2}"]`);
    await twice('.bp-foot [data-do=next]');
    ok((await page.locator('.bp-read').count()) === 1 && (await page.locator('.bp-read [data-do=leave]').count()) === 1, 'A double tap to the last page does not leave it, and there is one way out', await text('main:visible'));
    await twice('.bp-foot [data-do=leave]');
    ok(/Step 8, you are here/.test(await text('.bp-about')) && (await page.locator('main.bp-look').count()) === 0, 'A double tap on the way out leads to the Road and starts nothing', await text('main:visible'));
    ok((await stored()) === before && (await text('.bp-about [data-do=start]')) === start, 'The session that waits is as it was');

    // Two ways to finger a chord: the choice is the player's own, and it is not a part of the lessons.
    await tap('[data-read=card]');
    await tap('[data-page="2"]');
    await tap('.ls-either button[aria-pressed=false]');
    ok((await page.locator('.ls-either button').nth(1).getAttribute('aria-pressed')) === 'true' && /Mine/.test(await text('.ls-either button[aria-pressed=true]')), 'The player can choose the way to finger a chord here');
    const lessons = (all) => JSON.stringify(JSON.parse(all).filter(([name]) => /lessons|session/.test(name)));
    ok(lessons(await stored()) === lessons(before), 'The choice changes nothing in the lessons');
    await page.reload();
    await page.locator('.bp-top:visible').first().waitFor();
    await page.clock.runFor(700);
    ok((await page.locator('.bp-today').count()) === 1 && /Go on/.test(await text('.bp-begin [data-do=start]')), 'Loaded again, the app opens with Today, and the session still waits', await text('main:visible'));
    await tap('[data-do=start]');
    ok((await page.locator('main.bp-look:not(.bp-read)').count()) === 1, 'It goes on');
    await close();
  }

  /** The names of the keys and the strings that are tapped to be heard. */
  async function heard() {
    const { page, tap, close } = await openAt('guitar', 'light');
    await tap('[data-do=road]');
    await tap(`[data-step=${roads.guitar[0].id}]`);
    await tap('[data-read=card]');
    await tap('[data-page="2"]');
    await tap('.strings button');
    ok((await page.locator('.strings button').first().getAttribute('aria-pressed')) === 'true', 'The strings of the tuning card can be tapped and sound');
    await tap('.bp-foot [data-do=next]');
    ok((await page.locator('.strings').count()) === 0, 'The next page ends it');
    await close();
  }

  await Promise.all([everyPage('guitar', 'dark'), everyPage('piano', 'light'), ways().then(heard)]);
};
