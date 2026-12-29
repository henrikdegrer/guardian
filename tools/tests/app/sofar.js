// The page "So far" at both instruments: its two doors and the way back, double taps, that everything stands on one screen at
// every size, in both looks, with no number, a few and a year of them, that lists show as many whole lines as have room, the
// lists in full, a song that is opened from here, that only this week is brass, and that nothing is stored.
const path = require('path');
const { createRequire } = require('module');
const { pathToFileURL } = require('url');
const { brassy } = require('./kit');

const app = path.resolve(__dirname, '../../../app');
const DAY = 86_400_000;
const NOW = +new Date(2027, 10, 17, 18); // a Wednesday
const SIZES = [[1376, 1032], [1376, 894], [1032, 1376], [1032, 1238], [1194, 834]];

module.exports = async ({ ok, newPage, site }) => {
  globalThis.window ??= { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
  const { runnerImport } = await import(pathToFileURL(createRequire(path.join(app, 'package.json')).resolve('vite')).href);
  const load = async (file) => (await runnerImport(path.resolve(app, 'src', file), { configFile: false, root: app, logLevel: 'error' })).module;
  const { steps: guitar } = await load('lessons/guitar.ts');
  const { steps: piano } = await load('lessons/piano/road.ts');
  const { pianoLibrary } = await load('lessons/piano/songs.ts');
  const roads = { guitar, piano };
  const songs = { guitar: require('../../../app/src/data/library.json').songs, piano: pianoLibrary };

  const list = (...pairs) => pairs.map(([ago, n]) => ({ at: NOW - ago * DAY, n }));
  const evening = (at) => ({ at, step: 'x', minutes: 20, long: true });
  const empty = { done: {}, start: 'nothing', cards: {}, changes: {}, tempos: {}, songs: {}, checks: {}, gaps: {}, sessions: [] };
  /** A year with three sessions a week, many pairs and many songs. */
  const year = (instrument) => {
    const own = roads[instrument].filter(({ winter }) => !winter);
    const names = instrument === 'guitar' ? ['A–D', 'D–E', 'A–E', 'D–G', 'C–G', 'Am–C', 'Em7–G 1-2-3-4', 'Cadd9–G 1-2-3-4'] : ['C–G7 l2', 'C–G7 l3', 'C–F l3', 'F–G7 l3', 'Am–C r3'];
    const loops = instrument === 'guitar' ? [] : own.flatMap((step) => step.drills.flatMap((drill, form) => (['loop', 'find', 'copy'].includes(drill.kind) ? [[`drill ${step.id} ${form}`, list([200, 2], [30, 3])]] : [])));
    const played = songs[instrument].slice(0, 20);
    return {
      ...empty,
      done: Object.fromEntries(own.slice(0, 12).map((step, i) => [step.id, { at: NOW - (300 - i) * DAY, how: i < 5 ? 'check' : i < 10 ? 'lesson' : 'skipped' }])),
      changes: Object.fromEntries(names.map((name, i) => [name, list([60 - i, i ? 14 : 12], [40, 20], [i, 27 - i])])),
      tempos: Object.fromEntries([...played.map(({ id }, i) => [`song ${id} ${instrument === 'guitar' ? 'chords' : 'tune 1'}`, list(...(i % 3 ? [[100 + i, 60]] : []), [i, 84])]), ...loops]),
      songs: Object.fromEntries(played.map(({ id }, i) => [id, { at: NOW - i * DAY, times: i % 3 ? 2 : 1 }])),
      sessions: Array.from({ length: 52 }, (_, w) => [0, 2, 4].map((d) => evening(+new Date(2026, 10, 23 + 7 * w + d, 18)))).flat().filter(({ at }) => at < NOW),
    };
  };
  /** The year of above so many days earlier, or only what is older than `from` days, with a pair that has had 30 changes. */
  const earlier = (instrument, days, from = -1) => {
    const all = year(instrument);
    const moved = JSON.parse(JSON.stringify(all), (key, value) => (key === 'at' && value < NOW - from * DAY ? value - days * DAY : value));
    return { ...moved, changes: { ...moved.changes, [instrument === 'guitar' ? 'Fmaj7–G 1-2-3-4' : 'F–G7 l2']: list([days + 95, 22], [days + 90, 31]) } };
  };
  const again = (instrument) => { const all = earlier(instrument, 100); return { ...all, sessions: [...all.sessions, evening(NOW - 7_200_000)] }; };
  const few = (n) => ({ ...empty, cards: { [guitar[0].id]: 1, [piano[0].id]: 1 }, sessions: Array.from({ length: n }, (_, i) => evening(NOW - (n - i) * DAY)), changes: { 'A–D': list([1, 14]) } });

  async function openAt(instrument, progress, { size = SIZES[0], look = 'dark', stored = {} } = {}) {
    const tools = await newPage({ viewport: { width: size[0], height: size[1] }, reducedMotion: 'reduce' });
    const { page } = tools;
    page.setDefaultTimeout(6000);
    await page.clock.install({ time: NOW });
    await page.addInitScript((all) => { if (sessionStorage.filled) return; sessionStorage.filled = 1; for (const [name, value] of Object.entries(all)) localStorage.setItem(name, value); },
      { 'guitair.instrument': instrument, 'guitair.look': look, [`guitair.lessons${instrument === 'piano' ? '.piano' : ''}`]: JSON.stringify(progress), ...stored });
    await page.goto(site.url);
    await page.locator('.bp-top:visible').first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.clock.runFor(800);
    const tap = async (what, twice = false) => { const at = page.locator(what).first(); await (twice ? at.dblclick() : at.click()); await page.clock.runFor(700); };
    const text = (what) => page.locator(what).first().innerText().then((t) => t.replace(/\s+/g, ' ').trim());
    const stay = () => page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
    return { ...tools, tap, text, stay, close: () => tools.context.close() };
  }

  /** What is wrong on the page as it stands: words that are cut or lie on others, lines that are cut in half, brass. */
  const faultsOf = (page) => page.evaluate(() => {
    const box = (el) => el.getBoundingClientRect();
    const faults = [];
    const main = document.querySelector('.bp-sofar');
    const blocks = [...main.querySelectorAll('.sf-block')].map((el) => [el.getAttribute('aria-label'), box(el)]);
    blocks.forEach(([name, a], i) => {
      if (a.bottom > innerHeight || a.left < 0 || a.right > innerWidth) faults.push(`${name} leaves the page`);
      for (const [other, b] of blocks.slice(i + 1)) if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) faults.push(`${name} lies on ${other}`);
    });
    for (const el of main.querySelectorAll('.sf-block')) for (const child of el.querySelectorAll('header, p, ul, li, .weeks, .weeks span, .weeks small, .weeks em')) {
      const [own, place] = [box(child), box(el)];
      if (own.width && (own.bottom > place.bottom + 1 || own.top < place.top - 1 || own.right > place.right + 1 || own.left < place.left - 1)) faults.push(`${child.tagName} "${child.innerText?.slice(0, 20)}" leaves ${el.getAttribute('aria-label')}`);
    }
    // The words of a line have their own places: none is cut, and none touches the next.
    for (const line of main.querySelectorAll('ul li')) {
      const parts = [...line.querySelectorAll('.name, .line, .numbers')].map(box).filter(({ width }) => width);
      if (parts.some((b, i) => i && b.left < parts[i - 1].right + 8)) faults.push(`words touch in "${line.innerText.slice(0, 40)}"`);
      if ([...line.querySelectorAll('.name b, .name small')].some((el) => el.scrollWidth > el.clientWidth + 1)) faults.push(`a name is cut: "${line.innerText.slice(0, 40)}"`);
      const list = line.closest('ul');
      if (!list.closest('.sf-all') && box(line).bottom > box(list).bottom + 1) faults.push(`half a line: "${line.innerText.slice(0, 40)}"`);
      for (const word of line.querySelectorAll('.numbers')) if (box(word).height > box(line).height) faults.push(`too many words in "${line.innerText.slice(0, 40)}"`);
    }
    const small = [...main.querySelectorAll('.weeks small')].map(box).sort((a, b) => a.left - b.left);
    if (small.some((b, i) => i && b.left < small[i - 1].right + 8)) faults.push('two words under the weeks touch');
    const dots = [...main.querySelectorAll('.weeks i')].map((dot) => Math.round(box(dot).width));
    if (new Set(dots).size > 1) faults.push(`dots of ${[...new Set(dots)].join(' and ')} pixels`);
    const tint = (el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).backgroundImage, getComputedStyle(el).stroke, getComputedStyle(el).borderTopColor];
    return {
      faults, dots: dots.length, now: main.querySelectorAll('.weeks .now i').length,
      brass: [...main.querySelectorAll('.weeks .now i')].flatMap((el) => tint(el).slice(0, 1)),
      others: [...main.querySelectorAll('.sf-head *, .sf-body *, .sf-all *')].filter((el) => !el.closest('.weeks .now span')).flatMap(tint),
      line: main.querySelector('.weeks') && Math.round(parseFloat(getComputedStyle(main.querySelector('.weeks'), '::after').bottom)),
      shown: main.querySelectorAll('.counts li').length, songs: main.querySelectorAll('.songs li').length, firsts: main.querySelectorAll('.way li').length,
      words: main.innerText.replace(/\s+/g, ' '),
    };
  });

  /** Every size with one state, turned like the iPad itself. */
  async function everySize(instrument, look, states) {
    const bad = [];
    for (const [name, progress] of Object.entries(states)) {
      const { page, tap, layoutFaults, nameless, shot, close } = await openAt(instrument, progress, { look });
      await tap('[data-do=road]');
      await tap('[data-do=sofar]');
      for (const [width, height] of SIZES) {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(80);
        const seen = await faultsOf(page);
        const where = `${name} at ${width}x${height}`;
        for (const fault of [...seen.faults, ...await layoutFaults()]) bad.push(`${where}: ${fault}`);
        if (await nameless()) bad.push(`${where}: a button has no name`);
        if (brassy(seen.others) || (seen.now > 0 && !brassy(seen.brass))) bad.push(`${where}: brass is not this week alone`);
        if (/%|average|only|in a row|less|worse|missed|undefined|NaN/i.test(seen.words)) bad.push(`${where}: a word that has no place here: ${seen.words}`);
        if (name === 'a year' && (seen.dots < 30 || seen.now !== 1 || seen.shown < 2 || seen.songs < 2 || seen.firsts < 2 || !/All \d+/.test(seen.words))) bad.push(`${where}: ${JSON.stringify({ ...seen, others: 0 })}`);
        // After three months away the weeks that were full are still said, and one session is one dot again.
        if (name === 'long away' && (seen.dots || !(instrument === 'guitar' ? /\d\d weeks with three sessions or more/ : /\d\d weeks with a session/).test(seen.words) || /every session becomes/.test(seen.words))) bad.push(`${where}: ${seen.words}`);
        if (name === 'back again' && (seen.dots !== 1 || !(instrument === 'guitar' ? /\d\d weeks with three sessions or more/ : /The line is at four sessions a week/).test(seen.words))) bad.push(`${where}: ${seen.dots} dots, ${seen.words}`);
        if (name === 'last year' && (!/ 2026/.test(seen.words) || seen.firsts < 2)) bad.push(`${where}: no day of last year is on the page: ${seen.words}`);
        if (name === 'nothing' && (seen.dots || !/^.*Your numbers appear here after a few sessions\./.test(seen.words) || !/Here every session becomes a dot/.test(seen.words) || !/You are on step 1 of/.test(seen.words))) bad.push(`${where}: ${seen.words}`);
        if (name === 'two sessions' && (seen.dots || !/2 sessions since 15 November\./.test(seen.words) || !/your first number: 14/.test(seen.words))) bad.push(`${where}: ${seen.words}`);
        if (name === 'three sessions' && (seen.dots !== 3 || !/3 sessions since 14 November\./.test(seen.words))) bad.push(`${where}: ${seen.words}`);
        await shot(`sofar-${instrument}-${look}-${name.replaceAll(' ', '-')}-${width}x${height}.png`);
      }
      await close();
    }
    ok(!bad.length, `${instrument}, ${look}: with nothing, with little, with a year, after a break and in a new year everything stands on one screen at every size`, bad.slice(0, 6).join('; '));
  }

  /** The doors, the way back, the lists in full, and a song. */
  async function ways() {
    const { page, tap, text, stay, layoutFaults, close } = await openAt('guitar', year('guitar'), { stored: { 'guitair.lessons.piano': JSON.stringify(few(3)) } });
    const before = await stay();
    const door = await page.locator('.bp-today [data-do=sofar]').boundingBox();
    ok(/One of three sessions this week/.test(await text('.bp-today [data-do=sofar]')) && door.height >= 44 && (await page.locator('[data-do=sofar] .bp-week i').count()) === 3 && (await page.locator('.bp-menu button:visible').count()) === 3, 'The week on Today is a button with the same words and dots, and the bar on top has three words', JSON.stringify(door));
    await tap('[data-do=sofar]', true);
    ok((await page.locator('.bp-sofar').count()) === 1 && (await text('.sf-head h1')) === 'A and D: 12 changes in a minute in September, 27 now.' && /^\d+ sessions since 23 November 2026\.$/.test(await text('.sf-head .bp-small')), 'A double tap opens the page and presses nothing on it', await text('main:visible'));
    const page1 = await text('main:visible');
    ok(/51 weeks with three sessions or more/.test(page1) && /20 songs played to the end beats a minute/.test(page1) && /12 of 20 steps: 5 known from the quick check, 5 worked through, 2 left out/.test(page1), 'The weeks, the songs and the steps are counted', page1);
    ok((await page.locator('.weeks').getAttribute('aria-label')).endsWith('3, 3, 3, 1'), 'The weeks can be read out', await page.locator('.weeks').getAttribute('aria-label'));
    ok((await text('.counts li')) === 'A and D 12 in September, 27 now' && (await page.locator('.counts li').first().locator('polyline').getAttribute('points')).split(' ').length === 3, 'A pair has its first and newest number and a line of all counts', await text('.counts li'));

    await tap('[data-do=counts]', true);
    ok((await text('.sf-head h1')) === 'Changes in a minute' && (await page.locator('.sf-all li').count()) === 8 && !(await layoutFaults()).length && !(await faultsOf(page)).faults.length, 'The quiet button shows all pairs', JSON.stringify([await layoutFaults(), (await faultsOf(page)).faults]));
    await tap('[data-do=back]', true);
    ok((await page.locator('.sf-body').count()) === 1, 'Back leads to the page, and the second tap goes no further');
    await tap('[data-do=played]');
    ok((await page.locator('.sf-all li').count()) === 20 && !(await faultsOf(page)).faults.length, 'And all songs', JSON.stringify((await faultsOf(page)).faults));
    // On a low page the list goes on below the edge.
    await page.setViewportSize({ width: 1376, height: 620 });
    const down = await page.locator('.sf-all').evaluate((el) => { el.scrollTop = 9999; return el.scrollTop; });
    const title = await text('.sf-all li:last-child b');
    await tap('.sf-all li:last-child button');
    ok((await text('body')).includes(title) && (await page.locator('.bp-sofar').count()) === 0, 'A tap on a song puts it on its stand', await text('body'));
    await tap('[data-do=leave]:visible');
    ok((await page.locator('.sf-all').count()) === 1 && down > 20 && (await page.locator('.sf-all').evaluate((el) => el.scrollTop)) === down, 'From the stand one comes back to the list, at the place it was left', JSON.stringify([down, await text('main:visible')]));
    await page.setViewportSize({ width: 1376, height: 1032 });
    await tap('[data-do=back]');

    await tap('[data-instrument=piano]');
    ok((await page.locator('.bp-sofar').count()) === 1 && /Exercises/.test(await text('.bp-sofar')) && /3 sessions since/.test(await text('.sf-head')), 'The other instrument shows its own numbers on the same page', await text('main:visible'));
    await tap('[data-instrument=guitar]');
    ok((await text('.sf-head [data-do=back]')) === 'Back to Today', 'The button says where it leads');
    await tap('.sf-head [data-do=back]', true);
    ok((await page.locator('.bp-today').count()) === 1, 'It leads to Today, and a second tap presses nothing there', await text('main:visible'));
    await tap('[data-do=road]');
    await tap('[data-do=sofar]', true);
    ok((await text('.sf-head [data-do=back]')) === 'Back to the Road', 'From the Road it leads back to the Road');
    await tap('.sf-head [data-do=back]', true);
    ok((await page.locator('.bp-road').count()) === 1, 'And it does', await text('main:visible'));
    await tap('[data-do=sofar]');
    await tap('[data-do=home]');
    ok((await page.locator('.bp-today').count()) === 1, 'The bar on top leads away from it as from every page');
    const own = (all) => JSON.stringify(JSON.parse(all).filter(([name]) => /lessons|session|goal/.test(name)));
    ok(own(await stay()) === own(before), 'Nothing about the lessons was stored');
    await close();
  }

  /** On the Road the door lies on no stop and no name, whatever stands there. */
  async function door() {
    const bad = [];
    for (const instrument of ['guitar', 'piano']) for (const when of ['winter', 'summer']) {
      const { page, tap, close } = await openAt(instrument, year(instrument));
      await page.clock.setSystemTime(when === 'winter' ? +new Date(2027, 11, 9, 18) : +new Date(2027, 5, 10, 18));
      await page.reload();
      await page.clock.runFor(800);
      await tap('[data-do=road]');
      for (const [width, height] of SIZES.slice(0, 4)) {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(40);
        const touched = await page.evaluate(() => {
          const pill = document.querySelector('.bp-road [data-do=sofar]').getBoundingClientRect();
          return [...document.querySelectorAll('.bp-stages li i, .bp-stages li span, .bp-stages h2, [data-do=place]')].filter((el) => { const b = el.getBoundingClientRect(); const range = document.createRange(); range.selectNodeContents(el); const words = el.matches('span') ? range.getBoundingClientRect() : b; return words.left < pill.right + 6 && words.right > pill.left - 6 && words.top < pill.bottom + 6 && words.bottom > pill.top - 6; }).map((el) => el.innerText);
        });
        if (touched.length) bad.push(`${instrument} in ${when} at ${width}x${height}: ${touched.join(', ')}`);
      }
      await close();
    }
    ok(!bad.length, 'On the Road the button touches no step at any size, in winter and in summer', bad.join('; '));
  }

  const states = (instrument) => ({ nothing: empty, 'two sessions': few(2), 'three sessions': few(3), 'a year': year(instrument), 'last year': earlier(instrument, 330, 50), 'long away': earlier(instrument, 340), 'back again': again(instrument) });
  await Promise.all([everySize('guitar', 'dark', states('guitar')), everySize('piano', 'light', states('piano')), ways().then(door)]);
};
