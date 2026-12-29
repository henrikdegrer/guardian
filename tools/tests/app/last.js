// The last page of a session and the sessions of a week, at both instruments: what the page lists with much news, with little
// and with none, that it fits and is aligned on every page the app has, the full button, the end of a stage, what is said about
// parts that were passed over, the number of sessions in the settings, on the start page and in a backup, and the first numbers.
// And songs that were learned in one season and are played in the other, in which the guitar lessons have another song in their place.
const fs = require('fs');
const path = require('path');
const { createRequire } = require('module');
const { pathToFileURL } = require('url');
const { brassy } = require('./kit');
const { fakeSound } = require('./piano-tools');

const app = path.resolve(__dirname, '../../../app');
const DAY = 86_400_000;
const NOW = +new Date(2027, 1, 18, 18);
const WINTER = +new Date(2027, 11, 9, 18);
const SIZES = [[1376, 1032], [1376, 894], [1032, 1376], [1032, 1238], [1194, 834]];

module.exports = async ({ ok, newPage, site }) => {
  globalThis.window ??= { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
  const { runnerImport } = await import(pathToFileURL(createRequire(path.join(app, 'package.json')).resolve('vite')).href);
  const load = async (file) => (await runnerImport(path.resolve(app, 'src', file), { configFile: false, root: app, logLevel: 'error' })).module;
  const { inItsTime, songKey } = await load('lessons/songs.ts');
  const written = (await load('lessons/guitar.ts')).steps;
  const roads = { guitar: inItsTime(written, false), piano: (await load('lessons/piano/road.ts')).steps };
  const songs = { guitar: require('../../../app/src/data/library.json').songs, piano: (await load('lessons/piano/songs.ts')).pianoLibrary };
  const songOf = { guitar: ['wt', 'chords'], piano: ['jb', 'tune'] };
  const suffix = (instrument) => (instrument === 'piano' ? '.piano' : '');

  /** A player who has finished so many steps, with first numbers of some weeks ago. */
  const player = (instrument, steps, more = {}, now = NOW) => {
    const [song, view] = songOf[instrument];
    const own = roads[instrument].filter(({ winter }) => !winter);
    const list = (n) => [{ at: now - 60 * DAY, n }, { at: now - 3 * DAY, n: n + 6 }];
    return {
      done: Object.fromEntries(own.slice(0, steps).map((step, i) => [step.id, { at: now - (90 - i) * DAY, how: 'lesson', seen: 3 }])), start: 'nothing', cards: { [own[steps].id]: 1 },
      changes: { 'A–D': list(12), 'D–E': list(20), 'A–E': list(30) }, tempos: { [`song ${song} ${view}`]: list(60) }, songs: { [song]: { at: now - 3 * DAY, times: 4 } },
      sessions: [{ at: now - 9 * DAY, step: own[steps].id, minutes: 15, long: true }, { at: now - DAY, step: own[steps].id, minutes: 15, long: true }], ...more,
    };
  };

  async function openAt(instrument, progress, { size = [1376, 1032], look = 'dark', stored = {}, music = false, now = NOW } = {}) {
    const tools = await newPage({ viewport: { width: size[0], height: size[1] } });
    const { page } = tools;
    await page.clock.install({ time: now });
    // Music that runs with the clock of the test.
    if (music) await page.addInitScript(fakeSound);
    await page.addInitScript((all) => { if (sessionStorage.filled) return; sessionStorage.filled = 1; for (const [name, value] of Object.entries(all)) localStorage.setItem(name, value); }, { 'guitair.instrument': instrument, 'guitair.look': look, [`guitair.lessons${suffix(instrument)}`]: JSON.stringify(progress), ...stored });
    await page.goto(site.url);
    await page.locator('.bp-top:visible').first().waitFor();
    await page.clock.runFor(800);
    const tap = async (what) => { await page.locator(what).first().click(); await page.clock.runFor(800); };
    const read = (name) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), name);
    return { ...tools, tap, read, close: () => tools.context.close() };
  }

  /** The last page as it is seen: its words, its lines, its button, and where its edges are. */
  const lookAt = (page) => page.evaluate(() => {
    const seen = (el) => el?.innerText.replace(/\s+/g, ' ').trim();
    const main = document.querySelector('[data-do=main]');
    const rows = [...document.querySelectorAll('.ls-grown li')];
    const [list, room] = [document.querySelector('.ls-grown').getBoundingClientRect(), document.querySelector('.bp-part').getBoundingClientRect()];
    const style = getComputedStyle(main);
    const letters = getComputedStyle(document.querySelector('h1'));
    return {
      title: seen(document.querySelector('h1')), say: seen(document.querySelector('.bp-say')), rows: rows.map(seen), ticks: rows.map((row) => !!row.querySelector('svg')), dots: document.querySelectorAll('.bp-week i').length,
      full: style.backgroundColor === letters.color && style.color === getComputedStyle(document.documentElement).getPropertyValue('--bg').trim().replace(/^#(..)(..)(..)$/, (_, r, g, b) => `rgb(${[r, g, b].map((x) => parseInt(x, 16)).join(', ')})`),
      grounds: [style.backgroundImage, style.backgroundColor],
      aligned: Math.abs(list.left - document.querySelector('h1').getBoundingClientRect().left) < 1.5 && Math.abs(list.right - main.getBoundingClientRect().right) < 1.5,
      fits: list.top >= room.top - 1 && list.bottom <= room.bottom + 1,
      broken: rows.flatMap((row) => [...row.querySelectorAll('em')]).filter((em) => em.scrollWidth > em.clientWidth + 1 || em.getBoundingClientRect().height > 70).map(seen),
    };
  });

  /** From the start page to the last page: a session is begun, and `change` makes it one that stands before its end. */
  async function toTheEnd(tools, change, more) {
    const { page, tap } = tools;
    await tap('[data-do=start]');
    await tap('[data-do=leave]');
    await page.evaluate(([how, given]) => {
      const end = localStorage.getItem('guitair.instrument') === 'piano' ? '.piano' : '';
      const [day, progress] = [`guitair.session${end}`, `guitair.lessons${end}`].map((name) => JSON.parse(localStorage.getItem(name)));
      day.index = day.blocks.length - 2;
      day.seconds = 900;
      day.went = Object.fromEntries(day.blocks.slice(0, -2).map((block, i) => [i, { done: block.kind !== 'song' }]));
      new Function('day', 'progress', 'now', 'more', how)(day, progress, Date.now(), given);
      localStorage.setItem(`guitair.session${end}`, JSON.stringify(day));
      localStorage.setItem(`guitair.lessons${end}`, JSON.stringify(progress));
    }, [change, more]);
    await page.reload();
    await page.locator('[data-do=start]').waitFor();
    await page.clock.runFor(800);
    await tap('[data-do=start]');
    await tap('[data-do=main]');
    return lookAt(page);
  }

  const COUNT = "for (const pair of Object.keys(progress.changes).slice(0, more)) progress.changes[pair].push({ at: now - 2, n: 40 });";
  const SING = "const [id] = Object.keys(progress.songs); progress.songs[id] = { at: now - 2, times: 5 }; Object.values(progress.tempos)[0].push({ at: now - 2, n: 72 });";
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  async function pages(instrument) {
    const names = instrument === 'piano' ? 'At the piano' : 'On the guitar';
    const goal = instrument === 'piano' ? 'four' : 'three';
    for (const look of ['dark', 'light']) for (const size of SIZES) {
      const at = `${names}, ${look}, ${size.join(' by ')}`;
      const faults = [];
      const check = (now, what) => { if (!now.fits || !now.aligned || now.broken.length || !now.full || brassy(now.grounds) || now.rows.length > 5) faults.push(`${what}: ${JSON.stringify(now)}`); };
      const open = async (steps, change, more, what) => {
        const tools = await openAt(instrument, player(instrument, steps), { size, look });
        const now = await toTheEnd(tools, change, more);
        check(now, what);
        faults.push(...(await tools.layoutFaults()).map((fault) => `${what}: ${fault}`));
        await tools.shot(`last-${what}-${instrument}-${look}-${size.join('x')}.png`);
        await tools.close();
        return now;
      };
      const wide = size[0] === 1376 && size[1] === 1032 && look === 'dark';
      const last = roads[instrument].filter(({ winter, stage }) => !winter && stage === 'Foundations').length;
      const finish = "const step = more.id; progress.done[step] = { at: now - 2, how: 'lesson' };";
      const stage = await open(last - 1, `${finish} more = 2; ${COUNT} ${SING}`, { id: roads[instrument][last - 1].id }, 'stage');
      // The page with the most words is looked at in every size and look, the others in two of them.
      if (wide || (size[1] === 1238 && look === 'light')) {
        const none = await open(5, '', null, 'none');
        const one = await open(5, COUNT, 1, 'one');
        const much = await open(5, `${COUNT} ${SING}`, 2, 'much');
        if (wide) {
          ok(none.title === 'That was today' && none.rows.length >= 3 && none.rows.every((row) => /^(Get ready|New today|Exercise|A new line|Hard bars|Song|Second song|For fun) ./.test(row)), `${names} an evening without news lists its parts`, JSON.stringify(none.rows));
          ok(none.rows.every((row, i) => (row.startsWith('Song ') ? / skipped$/.test(row) && !none.ticks[i] : row.startsWith('For fun') || (none.ticks[i] && !/skipped/.test(row)))), 'A part that was gone through has a tick, one that was passed over the word "skipped"', JSON.stringify([none.rows, none.ticks]));
          ok(none.say === `15 minutes, and session two of ${goal} this week` && none.dots === (instrument === 'piano' ? 4 : 3), 'The line under the title counts the week', none.say);
          ok(/^A and D 40 changes in a minute your best so far 12 in December 2026$/.test(one.rows[0]) && one.rows.length >= 3 && one.rows.slice(1).every((row) => !/changes in a minute/.test(row)), 'One line of news stands above the parts, with the first number and its month', JSON.stringify(one.rows));
          ok(much.rows.length === 3 && much.rows.some((row) => /at 72 66 last time 60 in December 2026$/.test(row)), 'With more news there is only news, and a song shows its last and its first speed', JSON.stringify(much.rows));
        }
      }
      if (wide) ok(stage.title === '“First sounds” is finished' && stage.rows.length === 5 && stage.rows.slice(0, 3).every((row) => /^You can .*\.$/.test(row)), 'The session that finishes a stage names it, and begins with what the player can do', JSON.stringify(stage));
      ok(!faults.length, `${at}: the last page fits and is aligned, with the full button and no brass`, [...new Set(faults)].slice(0, 3).join(' | '));
    }
  }

  /** On from the page that is open: with "Skip" where there is one, else with the full button, else with the first answer to a question. */
  async function pass({ page, tap }) {
    const there = async (what) => (await page.locator(what).count()) > 0;
    const skip = '[data-do=side]:visible >> text=/^Skip$/';
    await tap((await there(skip)) ? skip : (await there('[data-do=main]:visible')) ? '[data-do=main]:visible' : '.ls-choice button:visible, [data-do=side]:visible');
  }

  /** A whole session with real taps: everything that can be skipped is skipped. A song that began to play is not. */
  async function skipping(instrument) {
    const tools = await openAt(instrument, player(instrument, 5), { stored: { [`guitair.goal${suffix(instrument)}`]: '2' } });
    const { page, tap, read, close } = tools;
    const key = `guitair.session${suffix(instrument)}`;
    await tap('[data-do=start]');
    let sung = null;
    let day = null;
    for (let i = 0; i < 40 && (await page.locator('main[data-kind=end]').count()) === 0; i += 1) {
      const kind = await page.locator('main[data-kind]:visible').first().getAttribute('data-kind');
      day = await read(key);
      if (kind === 'song' && sung === null) {
        sung = day.index;
        // Up to the moment the song begins, which may be a page or two later, and then the app is closed at once.
        for (let j = 0; j < 4 && !day.went[sung]; j += 1) { await tap('[data-do=main]:visible'); day = await read(key); }
        await page.reload();
        await page.locator('[data-do=start]').waitFor();
        await page.clock.runFor(800);
        await tap('[data-do=start]');
      }
      await pass(tools);
    }
    const now = await lookAt(page);
    const row = (name) => now.rows.find((one) => one.startsWith(`${name} `)) ?? '';
    ok(sung !== null && day.went[sung]?.done === true && !/skipped/.test(row('Song')), `${instrument}: a song that has begun to play counts as played, also after the app was closed and "Skip"`, JSON.stringify([now.rows, day.went]));
    ok(!/skipped/.test(row('Get ready')), `${instrument}: the page to get ready was gone through, also when a rhythm to echo after it was passed over`, JSON.stringify(now.rows));
    ok(/ skipped$/.test(row('Exercise')) && !/skipped/.test(row('New today')), `${instrument}: an exercise that was left with "Skip" is skipped, and a card that was read is not`, JSON.stringify(now.rows));
    await tap('[data-do=main]');
    ok((await page.locator('.bp-card').count()) === 1, 'Done leads back to today');
    await close();
  }

  /** An exercise in which the count was lost, or that was counted before the app was closed, is not called skipped. */
  async function counted() {
    const tools = await openAt('guitar', player('guitar', 7));
    const { page, tap, close } = tools;
    const kind = () => page.locator('main[data-kind]:visible').first().getAttribute('data-kind');
    const sides = () => page.locator('[data-do=side]:visible').allInnerTexts();
    const minute = async () => { await tap('[data-do=main]:visible'); await page.clock.runFor(67_000); };
    await tap('[data-do=start]');
    for (let i = 0; i < 12 && (await kind()) !== 'drill'; i += 1) await pass(tools);
    const before = await sides();
    await minute();
    // The page with the numbers is the fullest one of an exercise. It fits on every page the app has.
    const crowded = [];
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height });
      await page.clock.runFor(200);
      const { numbers, room } = await page.evaluate(() => {
        const all = [...document.querySelectorAll('.ls-numbers button')].map((one) => one.getBoundingClientRect());
        const { top, bottom } = document.querySelector('.ls-numbers').parentElement.closest('.bp-part').getBoundingClientRect();
        return { numbers: [Math.min(...all.map((one) => one.top)), Math.max(...all.map((one) => one.bottom))].map(Math.round), room: [top, bottom].map(Math.round) };
      });
      if (numbers[0] < room[0] - 1 || numbers[1] > room[1] + 1) crowded.push(`${width} by ${height}: ${numbers.join(' to ')} in ${room.join(' to ')}`);
    }
    await page.setViewportSize({ width: 1376, height: 1032 });
    await page.clock.runFor(200);
    ok(!crowded.length, 'The numbers to choose from stand in their room on every page', crowded.join(' | '));
    await tap('[data-do=side]:visible >> text=/^I lost count$/');
    const after = await sides();
    ok(before.includes('Skip') && !after.includes('Skip') && after.some((text) => text.startsWith('Next: ')), 'After a whole minute the way on is no "Skip", also when the count was lost', JSON.stringify([before, after]));
    await minute();
    await tap('.ls-numbers button >> nth=24');
    await page.reload();
    await page.locator('[data-do=start]').waitFor();
    await page.clock.runFor(800);
    await tap('[data-do=start]');
    for (let i = 0; i < 20 && (await kind()) !== 'end'; i += 1) await pass(tools);
    const { rows } = await lookAt(page);
    ok(rows.some((row) => / 24 changes in a minute/.test(row)) && !rows.some((row) => /^Exercise .* skipped$/.test(row)), 'An exercise that was counted is not skipped, also when the app was closed before its end', JSON.stringify(rows));
    await close();
  }

  /** A session that is made up of these parts, between the page to get ready and an end. It is opened at the first of them. */
  async function openWith(instrument, blocks, progress, now = NOW) {
    const all = [{ part: 'ready', kind: 'ready', minutes: 2 }, ...blocks, { part: 'end', kind: 'end', minutes: 0 }];
    const tools = await openAt(instrument, progress, { music: true, now, stored: { [`guitair.session${suffix(instrument)}`]: JSON.stringify({ length: 'long', blocks: all, index: 1, seconds: 120, before: progress, at: now, went: { 0: { done: true } } }) } });
    await tools.tap('[data-do=start]');
    return tools;
  }

  /** A few bars of a tune went through on the guitar: neither the page after them nor the last page calls them the song. */
  async function someBars() {
    const step = roads.guitar.find(({ id }) => id === 'wide-g');
    const nth = step.songs.findIndex(({ bars }) => bars);
    const [from, to] = step.songs[nth].bars;
    const at = roads.guitar.indexOf(step);
    const tools = await openWith('guitar', [{ part: 'song', kind: 'song', step: step.id, nth, minutes: 2 }], player('guitar', at));
    const { page, tap, close } = tools;
    await tap('[data-do=main]:visible');
    const yes = page.getByRole('button', { name: 'Yes', exact: true });
    for (let i = 0; i < 60 && !(await yes.count()); i += 1) await page.clock.runFor(5000);
    await yes.click();
    await page.clock.runFor(900);
    const say = await page.locator('main.bp-look:visible').innerText();
    ok(/These bars without a stop, at \d+\./.test(say) && !/To the end|song\./.test(say.split('\n').slice(0, 4).join(' ')), 'After a few bars of a tune the guitar page speaks of these bars, not of a song', say.replace(/\s+/g, ' ').slice(0, 220));
    const way = page.locator('[data-do=side]:visible, [data-do=main]:visible', { hasText: /^Finish$/ });
    for (let i = 0; i < 6 && !(await page.locator('main[data-kind=end]').count()); i += 1) { await way.first().click(); await page.clock.runFor(900); }
    const { rows } = await lookAt(page);
    ok(rows.some((row) => row.includes(`Bars ${from} to ${to} without a stop, at `)) && !rows.some((row) => /To the end/.test(row)), 'And so does the last page', JSON.stringify(rows));
    await close();
  }

  /** A song was played by heart, and then the player looks at the list of songs once more and goes on: the exercise is not skipped. */
  async function byHeart() {
    const step = roads.guitar.find(({ drills }) => drills.some(({ kind }) => kind === 'heart'));
    const form = step.drills.findIndex(({ kind }) => kind === 'heart');
    const blocks = [{ part: 'drill', kind: 'drill', step: step.id, form, minutes: 3 }];
    for (const plays of [true, false]) {
      const { page, tap, close } = await openWith('guitar', blocks, player('guitar', roads.guitar.indexOf(step)));
      await page.locator('main.bp-look:visible .bp-part button').first().click();
      await page.clock.runFor(900);
      // While the music runs, a tap anywhere stops it.
      if (plays) { await tap('[data-do=main]:visible'); await page.clock.runFor(6000); await page.mouse.click(600, 500); await page.clock.runFor(1200); }
      await tap('[data-do=side]:visible >> text=/^Another song$/');
      await tap('[data-do=side]:visible >> text=/^Finish$/');
      const { rows } = await lookAt(page);
      ok(rows.some((row) => /^Exercise /.test(row)) && rows.some((row) => /^Exercise .* skipped$/.test(row)) === !plays, plays ? 'An exercise by heart that was played is not skipped, also after a look at the other songs' : 'One that was only looked at is skipped', JSON.stringify(rows));
      await close();
    }
  }

  /** The number of sessions, chosen in the settings and seen on the start page, on the last page and in a backup. */
  async function week() {
    const tools = await openAt('guitar', player('guitar', 5));
    const { page, tap, close } = tools;
    const pressed = (at) => at.locator('.settings .goals .choice').evaluateAll((all) => all.map((one) => [one.getAttribute('aria-label'), [...one.children].map((el) => el.textContent).join(''), one.querySelector('[aria-pressed=true]').textContent]));
    const say = () => page.locator('.bp-card .bp-small').innerText();
    ok(/One of three sessions this week/.test(await say()), 'The guitar begins with three sessions a week', await say());
    await tap('[data-do=settings]');
    ok(same(await pressed(page), [['Sessions a week, guitar', '2345', '3'], ['Sessions a week, piano', '2345', '4']]), 'The settings have the four numbers for each instrument, three and four are chosen', JSON.stringify(await pressed(page)));
    ok(same(await page.locator('.settings h2').allInnerTexts().then((all) => all.slice(0, 3)), ['Look', 'Sessions a week', 'Backup']) && /Every session counts, also one of 5 minutes\./.test(await page.locator('.settings .goals').innerText()), 'They come after the look, with the sentence that every session counts');
    await tools.shot('last-settings.png');
    await tap('.goals .choice[aria-label*=guitar] >> text="2"');
    await tap('.goals .choice[aria-label*=piano] >> text="5"');
    const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Make a backup' }).click()]);
    const written = JSON.parse(fs.readFileSync(await file.path(), 'utf8'));
    ok(written.goal === 2 && written.pianoGoal === 5 && written.lessons.firsts.changes['A–D'].n === 12, 'A backup holds both numbers, and the first numbers', JSON.stringify([written.goal, written.pianoGoal, written.lessons.firsts]));
    await tap('[data-do=home]');
    ok(/One of two sessions this week/.test(await say()) && (await page.locator('.bp-card .bp-week i').count()) === 2, 'The start page takes the new number at once', await say());
    const end = await toTheEnd(tools, '', null);
    ok(end.say === '15 minutes. This week is full: two sessions' && end.dots === 2, 'The last page says when the week is full', end.say);
    await tap('[data-do=main]');
    ok(/This week is full: two sessions/.test(await say()), 'And so does the start page', await say());
    await close();

    // Another device, where the player has chosen a number for the piano only.
    const other = await openAt('guitar', player('guitar', 1), { stored: { 'guitair.goal.piano': '3' } });
    const restore = async (data) => {
      // The words about the last backup go first, or they would be taken for those of this one.
      await other.tap('[data-do=home]');
      await other.tap('[data-do=settings]');
      await other.page.locator('.settings input[type=file]').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
      await other.page.getByText(/^Added from the backup: /).waitFor();
      return (await pressed(other.page)).map(([, , number]) => number).join();
    };
    const { goal: _, pianoGoal: __, lessons: { firsts, ...lessons }, ...before } = written;
    ok(firsts && (await restore({ ...before, lessons })) === '3,3', 'A backup of the app of before, without the numbers, still restores');
    ok((await restore({ ...written, goal: 'x' })) === '3,3', 'A damaged number of a backup changes nothing');
    ok((await restore(written)) === '2,3', 'A backup brings the number that was not chosen here, and leaves the one that was');
    ok((await other.read('guitair.lessons')).firsts.changes['A–D'].n === 12, 'The first numbers are there after restoring');
    await other.close();
  }

  /** A question that no later step trains, such as the one about the capo, comes back alone: the app does not promise that one does. */
  async function apart() {
    const said = [];
    for (const [id, item] of [['one-finger-more-or-less', 3], ['one-finger-more-or-less', 1]]) for (const again of [false, true]) {
      const step = roads.guitar.find((one) => one.id === id);
      const at = roads.guitar.indexOf(step) + 1;
      const progress = player('guitar', at, { gaps: { [id]: { items: [item], left: 0, again } } });
      const { page, tap, close } = await openWith('guitar', [{ part: 'step', kind: 'check', step: id, items: [item], minutes: 2 }], progress);
      for (let i = 0; i < 4 && !(await page.getByRole('button', { name: 'Not yet', exact: true }).count()); i += 1) await tap('[data-do=main]:visible');
      await page.getByRole('button', { name: 'Not yet', exact: true }).click();
      await page.clock.runFor(900);
      said.push({ item, later: /later steps/.test(await page.locator('.bp-say:visible').innerText()), title: await page.locator('main.bp-look:visible h1').innerText() });
      await close();
    }
    ok(said.length === 4 && said.every(({ item, later, title }) => title === 'Not quite yet' && later === (item !== 3)), 'After "Not yet" to the question about the capo the app does not promise that later steps train it', JSON.stringify(said));
  }

  /** The list of songs after the end of the road, read for a while: without a tap nothing was played there. */
  async function onlyRead() {
    const { page, tap, close } = await openWith('guitar', [{ part: 'song', kind: 'old', minutes: 4 }, { part: 'fun', kind: 'liked', minutes: 3 }], player('guitar', 18));
    for (const seconds of [40, 40]) { for (let i = 0; i < seconds; i += 1) await page.clock.runFor(1000); await tap('[data-do=main]:visible'); }
    const { rows } = await lookAt(page);
    ok(rows.some((row) => /^Song .* skipped$/.test(row)) && rows.some((row) => /^For fun /.test(row) && !/skipped/.test(row)), 'Songs that were only looked at are skipped, and a page to play for oneself is not', JSON.stringify(rows));
    await close();
  }

  /** The names of the parts can be long: "Go on: Rudolph the Red-Nosed Reindeer" stays inside its button on Today and on the Road. */
  async function longNames() {
    for (const instrument of ['guitar', 'piano']) {
      const own = roads[instrument].filter(({ winter }) => !winter);
      const { at, nth, title } = own.flatMap((step, at) => step.songs.map((entry, nth) => ({ at, nth, title: songs[instrument].find(({ id }) => id === entry.id).title }))).filter(({ at }) => at < own.length - 1).sort((a, b) => b.title.length - a.title.length)[0];
      const progress = player(instrument, at);
      const day = { length: 'long', blocks: [{ part: 'ready', kind: 'ready', minutes: 2 }, { part: 'song', kind: 'song', step: own[at].id, nth, minutes: 4 }, { part: 'end', kind: 'end', minutes: 0 }], index: 1, seconds: 120, before: progress, at: NOW, went: {} };
      for (const size of [[1376, 894], [1376, 1032], [1032, 1238], [1194, 834]]) {
        const tools = await openAt(instrument, progress, { size, stored: { [`guitair.session${suffix(instrument)}`]: JSON.stringify(day) } });
        const faults = [];
        for (const place of ['home', 'road']) {
          await tools.tap(`[data-do=${place}]`);
          const button = await tools.page.locator('[data-do=start]:visible').innerText();
          if (!button.includes(title)) faults.push(`${place}: the button says ${button}`);
          faults.push(...(await tools.layoutFaults()).map((fault) => `${place}: ${fault}`));
        }
        ok(!faults.length, `${instrument} ${size.join('×')}: "Go on: ${title}" stays inside its button`, faults.slice(0, 4).join('; '));
        await tools.close();
      }
    }
  }

  /** Six weeks later, on the same evening of the week but an hour earlier, the last session was six weeks ago. */
  async function away() {
    const progress = player('guitar', 5);
    const { page, tap, close } = await openAt('guitar', { ...progress, sessions: [{ ...progress.sessions[0], at: NOW - 42 * DAY + 3_600_000 }] });
    const says = await page.locator('.bp-card:visible').innerText();
    ok(/Your last session was 6 weeks ago/.test(says), 'After six weeks Today does not say five', says.replace(/\s+/g, ' '));
    await close();
  }

  /** It is February. On the guitar the carols wait for winter as well, though they were played most and waited longest. */
  async function carols() {
    const songs = Object.fromEntries(Object.entries({ jb: [40, 20], sn: [41, 15], os: [30, 4], oj: [3, 3], tb: [2, 2] }).map(([id, [days, times]]) => [id, { at: NOW - days * DAY, times }]));
    const titles = async (block) => {
      const { page, close } = await openWith('guitar', [block], player('guitar', 2, { songs }));
      const all = await page.locator('.ls-cards button:visible').allInnerTexts();
      await close();
      return all.map((text) => text.split('\n')[0]).join();
    };
    const fun = await titles({ part: 'fun', kind: 'liked', minutes: 2 });
    ok(fun === 'Ode to Joy,Three Little Birds,Oh! Susanna', 'On the guitar no carol is offered for fun outside winter', fun);
    const old = await titles({ part: 'song', kind: 'old', minutes: 4 });
    ok(old === 'Oh! Susanna,Ode to Joy,Three Little Birds,Silent Night,Jingle Bells', 'On the guitar the carols come last among the songs one can play then', old);
  }

  /**
   * On the guitar another song has the place of a carol outside winter, and the carol has it in winter. What was learned in the
   * other season is still there among the songs one can play, and it is played the way the step had it.
   */
  async function otherSeason() {
    const title = (id) => songs.guitar.find((song) => song.id === id).title;
    const isCarol = (id) => songs.guitar.find((song) => song.id === id).shelf === 'xmas';
    const names = async (page) => (await page.locator('.ls-cards button:visible').allInnerTexts()).map((text) => text.split('\n')[0]);
    const own = written.filter(({ winter }) => !winter);
    for (const now of [NOW, WINTER]) {
      const cold = now === WINTER;
      const wrong = [];
      // Each song that waits for the other season, after the last step that had it. The step of today may have it in a new form.
      const pairs = own.flatMap((step, at) => step.songs.filter(({ carol }) => carol).map(({ carol, ...song }) => ({ at, entry: cold ? song : carol })));
      const last = [...new Map(pairs.map((one) => [one.entry.id, one])).values()].filter(({ at, entry }) => at < own.length - 1 && !own.slice(0, at + 2).some((step) => step.songs.some((one) => one.id === entry.id && !one.carol)));
      for (const { at, entry } of last) {
        const { page, tap, close } = await openWith('guitar', [{ part: 'song', kind: 'old', minutes: 4 }], player('guitar', at + 1, { songs: { [entry.id]: { at: now - 60 * DAY, times: 5 } } }, now), now);
        await tap(`.ls-cards button:visible:has-text("${title(entry.id)}")`);
        const { say, tab } = await page.evaluate(() => ({ say: document.querySelector('main.bp-look .bp-say')?.innerText ?? '', tab: [...document.querySelectorAll('.bp-peek .tab')].some((el) => el.getClientRects().length > 0) }));
        if (!say.includes(entry.how.split(/(?<=[.?]) /)[0]) || tab !== (entry.view === 'tune')) wrong.push(`${title(entry.id)}, ${entry.view}: ${tab ? 'tab' : 'chords'}, ${say.slice(0, 90)}`);
        await close();
      }
      ok(last.length > 5 && !wrong.length, `On the guitar a song that was learned in the other season is played in ${cold ? 'winter' : 'February'} the way its step had it`, wrong.join(' | ') || `${last.length} songs`);
    }
    // Who can play nothing yet gets easy songs, and who plays by heart gets the songs with chords of all steps.
    const easy = await openWith('guitar', [{ part: 'song', kind: 'old', minutes: 4 }], player('guitar', 0, { songs: {}, tempos: {} }));
    const first = await names(easy.page);
    await easy.close();
    const at = own.findIndex(({ drills }) => drills.some(({ kind }) => kind === 'heart'));
    const heart = await openWith('guitar', [{ part: 'drill', kind: 'drill', step: own[at].id, form: own[at].drills.findIndex(({ kind }) => kind === 'heart'), minutes: 3 }], player('guitar', at));
    const byHeart = await names(heart.page);
    await heart.close();
    const all = [...first, ...byHeart];
    ok(first.length > 1 && byHeart.length > 1 && !all.some((name) => songs.guitar.some((song) => song.title === name && isCarol(song.id))), 'Outside winter no carol is offered to somebody who can play nothing yet, and none to play by heart', all.join());
  }

  /** Who played a carol whole on the first evening has it whole in spring too. In the step of the day it waits for winter, and the steps before had parts of it. */
  async function firstEvening() {
    const title = 'Jingle Bells';
    const at = written.filter(({ winter }) => !winter).findIndex(({ id }) => id === 'tune-from-tab');
    const { page, tap, close } = await openWith('guitar', [{ part: 'song', kind: 'old', minutes: 4 }], player('guitar', at, { songs: { jb: { at: NOW - 60 * DAY, times: 2 } }, tempos: { 'song jb tune 2': [{ at: NOW - 60 * DAY, n: 96 }] } }));
    await tap(`.ls-cards button:visible:has-text("${title}")`);
    const say = await page.locator('main.bp-look .bp-say').innerText();
    await close();
    ok(at > 0 && say.startsWith('The whole tune, every note'), `On the guitar ${title} stays whole for somebody who played all of it on the first evening`, `step ${at + 1}: ${say}`);
  }

  /** The app stays open while the season turns: what is opened after that has the songs of the new season, on both days. */
  async function turn() {
    const wrong = [];
    for (const [from, to, before, after] of [[[2027, 9, 31, 23, 50], [2027, 10, 1, 8], 'Gubben Noak', 'Jingle Bells'], [[2028, 0, 6, 23, 50], [2028, 0, 7, 8], 'Jingle Bells', 'Gubben Noak']]) {
      const { page, tap, close } = await openAt('guitar', player('guitar', 5, {}, +new Date(...from)), { now: +new Date(...from) });
      const card = async () => { await tap('[data-do=road]:visible'); await tap(`[data-step=${roads.guitar[0].id}]`); return page.locator('.bp-about').innerText(); };
      const first = await card();
      if (!first.includes(before) || first.includes(after)) wrong.push(`${new Date(...from).toDateString()}: ${first.replace(/\s+/g, ' ')}`);
      await page.clock.setSystemTime(new Date(...to));
      await tap('[data-do=home]:visible');
      const next = await card();
      if (!next.includes(after) || next.includes(before)) wrong.push(`${new Date(...to).toDateString()}: ${next.replace(/\s+/g, ' ')}`);
      await close();
    }
    ok(!wrong.length, 'An app that stays open has the songs of winter on 1 November, and those of the year on 7 January', wrong.join(' | '));
    // A session that runs keeps its songs when it is midnight.
    const eve = +new Date(2027, 9, 31, 23, 50);
    const song = { part: 'song', kind: 'song', step: written[0].id, nth: written[0].songs.findIndex(({ carol }) => carol), minutes: 4 };
    const night = await openWith('guitar', [song, song], player('guitar', 0, {}, eve), eve);
    const titles = [await night.page.locator('main.bp-look h1').innerText()];
    await night.page.clock.setSystemTime(new Date(2027, 10, 1, 0, 10));
    await night.tap('main.bp-look [data-do=side]:visible:has-text("Skip")');
    titles.push(await night.page.locator('main.bp-look h1').innerText());
    await night.close();
    ok(titles.join() === 'Gubben Noak,Gubben Noak', 'A session that runs over midnight keeps its songs', titles.join());
    // A song with new chords begins with the same strum when the session is picked up after midnight.
    const other = [];
    const pairs = roads.guitar.filter(({ winter, chords, songs: [first] }) => !winter && chords.length && first.view === 'chords').flatMap((step) => step.songs.map((entry, nth) => ({ step, entry, nth })).filter(({ nth }) => step.songs[nth].view === 'chords' && written.find(({ id }) => id === step.id).songs[nth].carol));
    for (const { step, entry, nth } of pairs) {
      const at = roads.guitar.filter(({ winter }) => !winter).indexOf(step);
      const [before, after] = await Promise.all([eve, +new Date(2027, 10, 1, 0, 10)].map(async (now) => {
        const { page, close } = await openWith('guitar', [{ part: 'song', kind: 'song', step: step.id, nth, song: songKey(entry), minutes: 4 }], player('guitar', at, { changes: {}, tempos: {} }, eve), now);
        const text = await page.locator('main.bp-look').innerText();
        await close();
        return text.replace(/\s+/g, ' ');
      }));
      if (before !== after) other.push(`${step.id}: ${before.slice(0, 200)}, and then ${after.slice(0, 200)}`);
    }
    ok(pairs.length > 5 && !other.length, 'A song that a session was begun with is the same when it is picked up after midnight', other.join(' | ') || `${pairs.length} songs`);
    // What was learned with chords outside winter is offered by heart in winter as well.
    const own = written.filter(({ winter }) => !winter);
    const at = own.findIndex(({ drills }) => drills.some(({ kind }) => kind === 'heart'));
    const learned = own.slice(0, at).flatMap(({ songs }) => songs.filter(({ carol, view, mine }) => carol && view === 'chords' && !mine)).at(-1);
    const heart = await openWith('guitar', [{ part: 'drill', kind: 'drill', step: own[at].id, form: own[at].drills.findIndex(({ kind }) => kind === 'heart'), minutes: 3 }], player('guitar', at, { songs: { [learned.id]: { at: WINTER - 60 * DAY, times: 9 } } }, WINTER), WINTER);
    const all = (await heart.page.locator('.ls-cards button:visible').allInnerTexts()).map((text) => text.split('\n')[0]);
    await heart.close();
    const name = songs.guitar.find(({ id }) => id === learned.id).title;
    ok(all.includes(name), `In winter ${name}, learned in the spring, is offered by heart`, all.join());
  }

  await Promise.all([pages('guitar'), pages('piano'), skipping('guitar').then(() => skipping('piano')).then(counted).then(week), someBars().then(byHeart).then(onlyRead).then(apart).then(away).then(longNames).then(carols).then(otherSeason).then(firstEvening).then(turn)]);
};
