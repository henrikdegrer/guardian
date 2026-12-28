// The quick questions in the app: every kind of page fits at every size and shows what is right, a right tap leads on, a double
// tap answers only once, what was answered is kept, and the session follows from it. What is asked is steered by what is
// stored: everything else rests.
//   KINDS=note,two node tools/tests/app.js quiz   only these kinds of page, KINDS=ticks only the ones of "Place me again",
//   KINDS=- none of them, SIZE=1376x892 only this size
const path = require('path');
const { createRequire } = require('module');
const { pathToFileURL } = require('url');
const { answerTicks } = require('./kit');
const { fakeSound } = require('./piano-tools');

const app = path.resolve(__dirname, '../../../app');
const DAY = 24 * 3_600_000;
const NOW = new Date('2027-02-10T18:00:00').getTime();
const SIZES = process.env.SIZE ? [process.env.SIZE] : ['1376x892', '1376x1032', '1376x844', '1032x1376', '1032x1238', '1194x834'];
const DOOR = 'Next: a few quick questions';

/** What the player sees. */
function readPage() {
  const page = document.querySelector('main.bp-look');
  if (!page) return null;
  const all = (query) => [...page.querySelectorAll(query)];
  // What is drawn has no innerText. The words that are only read out loud stand on a line of their own there.
  const text = (el) => (el?.innerText ?? el?.textContent ?? '').replace(/\s+/g, ' ').replaceAll(' ,', ',').trim();
  const part = page.querySelector('.bp-part').getBoundingClientRect();
  // What is drawn stays in its place: not over the words above it, and not over the buttons below.
  const out = all('.bp-part svg, .bp-part button, .bp-part .pl-names, .bp-part .qz-big').filter((el) => !el.parentElement.closest('svg'))
    .map((el) => el.getBoundingClientRect()).filter((box) => box.width && (box.top < part.top - 2 || box.bottom > part.bottom + 2 || box.left < 0 || box.right > innerWidth)).length;
  const picture = page.querySelector('.qz-part .piano-keys, .qz-part .pl-notes svg')?.getBoundingClientRect();
  return {
    small: text(page.querySelector('.bp-small')), title: text(page.querySelector('h1')), say: text(page.querySelector('.bp-say')), main: text(page.querySelector('[data-do=main]')),
    side: all('[data-do=side]').map(text), answers: all('.pl-answers button').map(text), rows: all('.qz-rows button').map((el) => (el.disabled ? 'waits' : el.getAttribute('aria-label'))),
    lit: all('.piano-keys .p-on').map((el) => Number(el.dataset.key)).sort((a, b) => a - b), fingers: all('.piano-keys .p-on circle + text').map(text), framed: all('.piano-keys .p-framed').map(text),
    hands: all('.piano-keys .p-on').map((el) => (el.classList.contains('p-l') ? 'l' : 'r')).join(''), named: all('.qz-part .pl-names b').map(text),
    boxes: all('.qz-boxes .chordbox').length, blocks: all('.pl-blocks').length, on: all('.pl-blocks .on').length, list: all('.qz-list li').map(text), out,
    picture: picture && [picture.left, picture.top, picture.width].map(Math.round).join(' '),
  };
}

module.exports = async ({ ok, newPage, site }) => {
  globalThis.window ??= { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
  const { runnerImport } = await import(pathToFileURL(createRequire(path.join(app, 'package.json')).resolve('vite')).href);
  const load = async (file) => (await runnerImport(path.join(app, 'src', file), { configFile: false, root: app, logLevel: 'error' })).module;
  const [piano, guitar, things, { pageOf, instead }, { TILES }, { turned }, { noProgress }] = await Promise.all(['lessons/piano/road.ts', 'lessons/guitar.ts', 'lessons/things.ts', 'lessons/thingPages.ts', 'lessons/tiles.ts', 'lessons/plan.ts', 'lib/progress.ts'].map(load));
  const ROADS = { piano: piano.steps, guitar: guitar.steps };
  const LISTS = { piano: things.PIANO, guitar: things.GUITAR };

  /** Answers by the days since they were given: { 'note 64': [[3, 0], [1, 1]] } was missed three days ago and right yesterday. */
  const given = (list) => Object.fromEntries(Object.entries(list).map(([id, all]) => [id, all.map(([days, n]) => ({ at: NOW - days * DAY, n }))]));
  /** Everything was right yesterday, and only these were missed. So these are asked, the first one first. `open`: about these nothing was ever asked. */
  const only = (instrument, missed, open = []) => given({
    ...Object.fromEntries([...LISTS[instrument].map(({ id }) => id), 'rhythm 1 1 2 | 4'].filter((id) => !open.includes(id)).map((id) => [id, [[1, 1]]])),
    ...Object.fromEntries(missed.map((id, i) => [id, [[1.5 + i / 4, 0]]])),
  });
  /** A player at a step, with everything before it done and nothing that comes back. */
  const player = (instrument, step, cards, quiz = {}, more = {}) => {
    const road = ROADS[instrument];
    const here = road.findIndex(({ id }) => id === step);
    const before = road.filter(({ winter }, i) => i < here || winter);
    return {
      start: 'nothing', done: Object.fromEntries(before.map(({ id }) => [id, { at: NOW - 3 * DAY, how: 'lesson', seen: 3 }])), cards: { ...Object.fromEntries(before.map(({ id, points }) => [id, points.length])), [step]: cards },
      checks: { [step]: { at: NOW - 9 * DAY, yes: [false, false, false] } }, sessions: [6, 4, 2].map((days) => ({ at: NOW - days * DAY, step, minutes: 15, long: true })), quiz, ...more,
    };
  };

  /** A page of the app that can be opened again and again with another player. */
  const openPage = async (instrument, size = '1376x892', look = 'dark') => {
    const [width, height] = size.split('x').map(Number);
    const tools = await newPage({ viewport: { width, height } });
    const { page } = tools;
    page.setDefaultTimeout(6000);
    const key = instrument === 'piano' ? 'guitair.lessons.piano' : 'guitair.lessons';
    await page.clock.install({ time: NOW });
    await page.addInitScript(fakeSound);
    await page.addInitScript(([one, how]) => { localStorage.setItem('guitair.instrument', one); localStorage.setItem('guitair.look', how); }, [instrument, look]);
    await page.goto(site.url);
    const pass = async (ms) => { for (let left = ms; left > 0; left -= 400) await page.clock.runFor(Math.min(400, left)); };
    const read = () => page.evaluate(readPage);
    const click = async (what) => { await what.click(); await pass(900); return read(); };
    return {
      ...tools, page, pass, read, click,
      main: () => click(page.locator('[data-do=main]')),
      side: (name) => click(page.locator('[data-do=side]', { hasText: name })),
      answer: (name) => click(page.locator('.pl-answers button').filter({ hasText: new RegExp(`^${name}$`) })),
      box: (name) => click(page.locator(`[data-box="${name}"]`)),
      /** A finger on a key, low on it, where no black key lies. `times`: as fast as a double tap. */
      key: async (n, times = 1, wait = 900) => {
        const { x, y, width: w, height: h } = await page.locator(`.piano-keys [data-key="${n}"] rect`).first().boundingBox();
        for (let i = 0; i < times; i += 1) await page.mouse.click(x + w / 2, y + h * 0.85);
        await pass(wait);
        return read();
      },
      /** On through the session, up to a page with this small line. */
      onTo: async (small) => {
        let now = await read();
        for (let i = 0; i < 20 && now && !now.small.startsWith(small); i += 1) now = now.side.includes('Skip') ? await click(page.locator('[data-do=side]', { hasText: 'Skip' })) : await click(page.locator('[data-do=main]'));
        return now;
      },
      stored: () => page.evaluate((name) => JSON.parse(localStorage.getItem(name)), key),
      /** Begins a session with this player. */
      begin: async (progress) => {
        await page.evaluate(([name, kept]) => { for (const one of Object.keys(localStorage)) if (/session/.test(one)) localStorage.removeItem(one); localStorage.setItem(name, kept); }, [key, JSON.stringify(progress)]);
        await page.reload();
        await page.clock.runFor(300);
        return click(page.locator('[data-do=start]').first());
      },
      /** "I already play a little" on the very first screen, and these tiles ticked. */
      tick: async (...tiles) => {
        await page.evaluate(() => { for (const one of Object.keys(localStorage)) if (/lessons|session/.test(one)) localStorage.removeItem(one); });
        await page.reload();
        await page.clock.runFor(300);
        await click(page.locator('[data-do=plays]'));
        for (const n of tiles) await click(page.locator(`[data-tile="${n}"]`));
      },
      /** The page of the tiles, or the one with the place. */
      place: () => page.evaluate(() => {
        const text = (query) => (document.querySelector(query)?.innerText ?? '').replace(/\s+/g, ' ').trim();
        return { title: text('.bp-tiles h1'), say: text('.bp-tiles .bp-say'), ticked: [...document.querySelectorAll('.tiles button')].flatMap((el, i) => (el.getAttribute('aria-pressed') === 'true' ? [i + 1] : [])).join() };
      }),
      close: () => tools.context.close(),
    };
  };

  // ---------- every kind of page, at every size ----------
  const wanted = process.env.KINDS?.split(',');
  for (const instrument of ['piano', 'guitar']) {
    const list = LISTS[instrument];
    // The first thing of every kind. The easy one after it is of another kind.
    const kinds = [...new Map([...list].reverse().map(({ id }) => [id.split(' ')[0], id])).entries()].filter(([kind]) => !wanted || wanted.includes(kind));
    const last = ROADS[instrument].filter(({ winter }) => !winter).at(-1).id;
    const faults = [];
    let seen = 0;
    if (kinds.length) for (const size of SIZES) {
      const one = await openPage(instrument, size, size === '1376x844' ? 'light' : 'dark');
      for (const [kind, id] of kinds) {
        const wrong = (what) => faults.push(`${id} at ${size}: ${what}`);
        const check = async (now, title) => {
          if (now.title !== title) wrong(`the page is "${now.title}"`);
          for (const fault of await one.layoutFaults()) wrong(`${now.title}: ${fault}`);
          if (now.out) wrong(`${now.title}: ${now.out} parts leave their place`);
          if (await one.nameless()) wrong(`${now.title}: a button without a name`);
          seen += 1;
        };
        const page = pageOf(id);
        const door = await one.begin(player(instrument, last, 1, only(instrument, [id, kind === 'finger' || kind === 'dot' ? list[0].id : list.find((other) => /^(finger|dot) /.test(other.id)).id])));
        if (door?.main !== DOOR) { wrong(`no door to the questions, but "${door?.main}"`); continue; }
        const asked = await one.main();
        await check(asked, page.title);
        if (size === SIZES[0]) await one.shot(`quiz-${id.replace(/\W+/g, '_')}.png`);
        // A wrong tap, so that the words are as long as they get.
        const { keys, answers, boxes, right } = page;
        let tapped = answers?.filter((text) => text !== right).sort((a, b) => b.length - a.length)[0] ?? boxes?.[1];
        let now;
        if (keys?.right) {
          const other = Array.from({ length: keys.to - keys.from + 1 }, (_, i) => keys.from + i).filter((key) => !keys.right.includes(key) && !keys.aside?.[key])[0];
          tapped = [...keys.right.slice(1), other].sort((a, b) => a - b);
          for (const key of tapped) now = await one.key(key);
        } else now = answers ? await one.answer(tapped) : await one.box(tapped);
        await check(now, page.told);
        if (size === SIZES[0]) await one.shot(`quiz-${id.replace(/\W+/g, '_')}-answer.png`);
        if (now.say !== `${instead(page, tapped)}${page.help}${keys?.right ? ` Now play ${keys.right.length > 1 ? 'them' : 'it'}.` : ''}`) wrong(`it says "${now.say}"`);
        if (keys?.right && (now.framed.length !== 1 || !keys.right.every((key) => now.lit.includes(key)))) wrong(`lit are ${now.lit}, and a frame has ${now.framed}`);
        if (boxes && now.boxes !== 2) wrong(`${now.boxes} boxes to compare`);
        // Nothing jumps when the answer comes, neither lying across nor upright, where the buttons have a row of their own.
        if (asked.picture && now.picture && asked.picture !== now.picture) wrong(`the picture jumps from ${asked.picture} to ${now.picture}`);
      }
      await one.close();
    }
    if (kinds.length) ok(!faults.length, `${instrument}: ${kinds.length} kinds of question fit at ${SIZES.length} sizes and show what is right (${seen} pages)`, faults.slice(0, 8).join(' · '));
  }

  // ---------- the ticks of "Place me again" ----------
  for (const instrument of wanted && !wanted.includes('ticks') ? [] : ['piano', 'guitar']) {
    const tiles = TILES[instrument];
    const all = tiles.map((_, i) => i + 1);
    const faults = [];
    let seen = 0;
    for (const size of SIZES) {
      const one = await openPage(instrument, size, size === '1376x844' ? 'light' : 'dark');
      await one.tick(...all);
      await one.click(one.page.locator('[data-do=show]'));
      for (const { name, ask } of tiles.filter((tile) => tile.ask).reverse()) {
        const wrong = (what) => faults.push(`${ask} at ${size}: ${what}`);
        const page = pageOf(ask);
        for (const title of [page.title, page.told]) {
          const now = await one.read();
          if (now?.title !== title || now.small !== 'About your ticks') wrong(`the page is ${JSON.stringify(now)}`);
          if (title === page.title && (now.say !== `You ticked “${name}”.${seen % (2 * tiles.filter((tile) => tile.ask).length) ? '' : ' A few quick questions, then you see your place.'}` || now.side.join() !== 'I do not know yet')) wrong(`it says "${now.say}", with ${now.side}`);
          for (const fault of await one.layoutFaults()) wrong(`${title}: ${fault}`);
          if (now?.out) wrong(`${title}: ${now.out} parts leave their place`);
          if (await one.nameless()) wrong(`${title}: a button without a name`);
          // "F" under a key would say which chord it is.
          if (ask.startsWith('chord ') && await one.page.locator('.pl-names').isVisible() !== (title === page.told)) wrong(`${title}: the names of its keys do not come with the answer`);
          if (size === SIZES[0] && ask.startsWith('chord ')) await one.shot(`quiz-tick-${ask.replace(/\W+/g, '_')}${title === page.told ? '-answer' : ''}.png`);
          seen += 1;
          await one.click(one.page.locator(title === page.title ? '.bp-ticks [data-do=side]' : '.bp-ticks [data-do=main]'));
        }
      }
      const { title, say } = await one.place();
      if (!/^You begin at step 1: |^You begin at step 2: /.test(title) || !say.startsWith(instrument === 'piano' ? 'What you ticked gets a short check instead. Step 1 begins' : 'Your ticks stay up to “Sitting and tuning”. What comes after it gets a short check.')) faults.push(`at ${size}: ${title} ${say}`);
      for (const fault of await one.layoutFaults()) faults.push(`the place at ${size}: ${fault}`);
      await one.close();
    }
    ok(!faults.length, `${instrument}: the questions about ten ticks fit at ${SIZES.length} sizes, and whoever knows none of them is told so (${seen} pages)`, faults.slice(0, 6).join(' · '));

    const one = await openPage(instrument);
    const { page } = one;
    const show = () => one.click(page.locator('[data-do=show]'));
    const PAGE = /^You begin at step /;
    await one.tick(1, 2, 3, 4);
    await show();
    ok(await answerTicks(page) === 2 && PAGE.test((await one.place()).title) && !/ ticks? | ticked /.test((await one.place()).say), `${instrument}: two right answers are enough, and all ticks stay`, JSON.stringify(await one.place()));
    // The last one is not known. In the middle back to the tiles, and on from there: nothing is asked twice.
    await one.tick(1, 2, 3, 4);
    await show();
    await page.locator('.bp-ticks [data-do=side]').dblclick();
    await one.pass(900);
    let now = await one.read();
    ok(now.main === 'Next question' && now.title === pageOf(tiles[3].ask).told, `${instrument}: a double tap on “I do not know yet” shows the answer about a tick as well`, JSON.stringify(now));
    await page.locator('.bp-ticks [data-do=back]').dblclick();
    await one.pass(900);
    ok((await one.place()).ticked === '1,2,3,4', `${instrument}: X leads back to the tiles as they were`, JSON.stringify(await one.place()));
    await show();
    now = await one.read();
    ok(now.say === `You ticked “${tiles[2].name}”.`, `${instrument}: and the questions go on where they were`, JSON.stringify(now));
    await answerTicks(page);
    ok((await one.place()).say.startsWith(`Your ticks stay up to “${tiles[2].name}”. What comes after it gets a short check.`), `${instrument}: the ticks stay up to the last right answer, and the page says so`, JSON.stringify(await one.place()));
    // The player has the last word.
    await one.click(page.locator('[data-do=change]'));
    ok((await one.place()).ticked === '1,2,3', `${instrument}: the tiles show the ticks that stay`, JSON.stringify(await one.place()));
    await one.click(page.locator('[data-tile="4"]'));
    await show();
    ok(PAGE.test((await one.place()).title) && !/ ticks? | ticked /.test((await one.place()).say) && await page.locator('.bp-ticks').count() === 0, `${instrument}: a tick that is set again stays, and nothing is asked again`, JSON.stringify(await one.place()));
    ok(!(await one.stored())?.quiz && !(await one.stored())?.start, `${instrument}: nothing of it is stored`, JSON.stringify(await one.stored()));
    // One tick, one question. A double tap on the last button does not use the place that comes after it.
    await one.tick(3);
    await show();
    now = await one.read();
    ok(now.say === `You ticked “${tiles[2].name}”. One quick question, then you see your place.`, `${instrument}: one tick brings one question`, JSON.stringify(now));
    await one.side('I do not know yet');
    await page.locator('.bp-ticks [data-do=main]').dblclick();
    await one.pass(900);
    ok((await one.place()).title === `You begin at step 1: ${ROADS[instrument][0].title}`, `${instrument}: a double tap on the last button uses no place`, JSON.stringify(await one.place()));
    // The last tick has no question, so it goes although every answer was right. The page says why.
    const lone = instrument === 'piano' ? 2 : 8;
    await one.tick(...all.slice(0, lone));
    await show();
    await answerTicks(page);
    ok((await one.place()).say.startsWith(`A tap cannot show “${tiles[lone - 1].name}”, so it gets a short check.`), `${instrument}: when a tick goes after right answers only, the page says why`, JSON.stringify(await one.place()));
    // A tick between others that stay: the page names the one that goes, and not the last one that stays before it.
    const [early, gap] = instrument === 'piano' ? [[1, 4], 3] : [[1, 2, 3, 4, 6, 7], 5];
    await one.tick(...early);
    await show();
    await answerTicks(page);
    await one.click(page.locator('[data-do=change]'));
    await one.click(page.locator(`[data-tile="${gap}"]`));
    await show();
    await answerTicks(page, false);
    ok((await one.place()).say.startsWith(`“${tiles[gap - 1].name}” gets a short check instead.`), `${instrument}: a tick between others is named when it goes`, JSON.stringify(await one.place()));
    await one.close();
  }

  const one = await openPage('piano');
  const HANDS = 'both-hands';

  // ---------- one question after the other ----------
  {
    await one.begin(player('piano', HANDS, 3));
    const now = await one.main();
    ok(now.say === 'A few quick questions. Tap your answers here on the page. They only decide what comes next.' && now.side.join() === 'Skip,I do not know yet' && !now.main, 'The very first question says what they are for', JSON.stringify(now));
  }
  {
    await one.begin(player('piano', HANDS, 3, only('piano', ['note 64', 'note 48'])));
    let now = await one.main();
    ok(now.named.join() === 'C middle', 'Where the key of a note is asked, middle C has its name and no other key', now.named.join());
    await one.page.evaluate(() => { window.struck = []; });
    now = await one.key(64, 2);
    ok(now.title === 'Which key is this note?' && now.say === 'Yes, E. This one once more.' && !now.lit.length, 'A right tap leads on, and a double tap answers only once', JSON.stringify(now));
    ok((await one.page.evaluate(() => window.struck.map(({ key }) => key))).includes(64), 'The key sounds when it is tapped');
    now = await one.key(53);
    ok(now.hands === 'l', 'A key of the lower staff lights up in the colour of the left hand', now.hands);
    ok(now.title === 'This is C' && now.say.startsWith('Not F. ') && now.say.endsWith(' Now play it.') && now.lit.join() === '48' && now.framed.join() === 'F' && now.main === 'Go on', 'After a wrong one the right key is lit, and what was tapped has a frame with its name', JSON.stringify(now));
    now = await one.key(60);
    ok(now.title === 'This is C' && now.framed.join() === 'F', 'Then the keys only sound');
    now = await one.main();
    ok(now.title === 'Good to know' && now.say === 'Today goes on as planned.' && now.list.join(' | ') === 'E on the page, known | The low C on the page today’s line begins on it', 'The last page says what was known and what follows', JSON.stringify(now));
    const { quiz } = await one.stored();
    ok(quiz['note 64'].map(({ n }) => n).join() === '0,1' && quiz['note 48'].map(({ n }) => n).join() === '0,0', 'Each answer is kept once', JSON.stringify([quiz['note 64'], quiz['note 48']]));
    now = await one.main();
    ok(now.title === 'Echo the rhythm', 'After it comes the echo', now.title);
    await one.page.reload();
    await one.pass(600);
    now = await one.click(one.page.locator('[data-do=start], [data-do=anew]').first());
    ok(now?.main && now.main !== DOOR, 'After a reload the questions do not come a second time in one evening', JSON.stringify(now));
  }
  {
    await one.begin(player('piano', HANDS, 3, only('piano', ['note 64', 'note 62', 'way up'])));
    // Two quick taps: on the door, where "I do not know yet" comes next, and on that one, where "Next question" comes.
    await one.page.locator('[data-do=main]').dblclick();
    await one.pass(900);
    let now = await one.read();
    ok(now.title === 'Which key is this note?' && now.side.length === 2, 'A double tap on the door answers nothing', JSON.stringify(now));
    await one.page.locator('[data-do=side]', { hasText: 'I do not know yet' }).dblclick();
    await one.pass(900);
    now = await one.read();
    ok(now.title === 'This is E' && now.say.startsWith('Middle C has') && !now.framed.length && now.main === 'Next question', 'A double tap on “I do not know yet” still shows the answer', JSON.stringify(now));
    ok(now.hands === 'r', 'A key of the upper staff lights up in the colour of the right hand', now.hands);
    await one.main();
    now = await one.side('I do not know yet');
    ok(now.main === 'Go on', 'After two that were not known no other question comes', JSON.stringify(now));
    now = await one.main();
    ok(now.title === 'Good to know' && now.list.length === 2 && now.list.every((line) => / comes back soon$/.test(line)), 'And the last page comes all the same', JSON.stringify(now));
  }
  {
    // The names of the black keys come much later, so the page does not use them.
    await one.begin(player('piano', HANDS, 3, only('piano', ['note 64', 'note 48'])));
    await one.main();
    const now = await one.key(61);
    ok(now.title === 'This is E' && now.say.startsWith('Not a black key. Middle C has'), 'A black key is called a black key', JSON.stringify(now));
  }
  {
    // Leaving with X in the middle.
    await one.begin(player('piano', HANDS, 3, only('piano', ['note 64', 'note 48'])));
    await one.main();
    await one.side('I do not know yet');
    await one.page.locator('[data-do=leave]').click();
    await one.pass(900);
    const now = await one.click(one.page.locator('[data-do=start]').first());
    ok(now.main === 'Next: a rhythm to echo' && (await one.stored()).quiz['note 64'].at(-1).n === 0, 'Who leaves in the middle keeps the answers and is not asked again', JSON.stringify(now));
  }
  {
    await one.begin(player('piano', HANDS, 3, only('piano', ['note 64', 'note 48'])));
    await one.main();
    const now = await one.side('Skip');
    ok(now.title === 'Echo the rhythm' && Object.values((await one.stored()).quiz).every((list) => list.length === 1), '“Skip” leads to the echo, and nothing is kept', now.title);
  }
  {
    // The echo needs its minute. Who sits at the first page for a while gets one question.
    await one.begin(player('piano', HANDS, 3, only('piano', ['note 64', 'note 48'])));
    await one.pass(70_000);
    await one.main();
    const now = await one.key(64);
    ok(now.title === 'Good to know' && now.say === 'Yes, E. You knew all of it. Today goes on as planned.' && now.list.length === 1, 'When little time is left one question is enough', JSON.stringify(now));
  }

  {
    // Whoever left a step out never saw its cards, so no question is "one from your cards" there.
    const out = player('piano', HANDS, 3, only('piano', ['finger 3'], ['way up', 'left F']));
    out.done['read-by-step'] = { at: NOW - 3 * DAY, how: 'skipped', out: NOW - 3 * DAY, seen: 3 };
    delete out.cards['read-by-step'];
    await one.begin(out);
    await one.main();
    let now = await one.answer('Middle');
    ok(now.title === 'Left hand: which finger plays F?' && now.say === 'Yes, the middle finger. One from your cards.', 'A question about a card that has come says so', JSON.stringify(now));
    now = await one.answer('2');
    ok(now.title === 'Up, down or the same?' && now.say === 'Yes, finger 2. One from a step you left out.', 'And one from a step that was left out says that', JSON.stringify(now));
  }

  {
    // Nor did whoever passed a step with its quick check, and whoever knew a card before it came.
    const checked = player('piano', HANDS, 3, only('piano', ['finger 3'], ['low G']));
    checked.done['read-by-step'] = { at: NOW - 3 * DAY, how: 'check', seen: 3 };
    delete checked.cards['read-by-step'];
    await one.begin(checked);
    await one.main();
    let now = await one.answer('Middle');
    ok(now.title === 'Tap the G below middle C' && now.say === 'Yes, the middle finger. Here is a new one.', 'A question about a step that ended with its quick check speaks of no card', JSON.stringify(now));
    // What is asked only from a later step on stands on no card, also for whoever saw all of them, or left that step out.
    for (const how of ['lesson', 'skipped']) {
      const later = player('piano', 'two-whole-songs', 3, { ...only('piano', ['finger 3'], ['note 52']), ...given({ 'card both-hands The lower staff': [[9, 1]] }) });
      later.done['both-hands'] = { at: NOW - 3 * DAY, how, seen: 3, ...(how === 'skipped' ? { out: NOW - 3 * DAY } : {}) };
      await one.begin(later);
      await one.main();
      now = await one.answer('Middle');
      ok(now.title === 'Which key is this note?' && now.say === 'Yes, the middle finger. Here is a new one.', `A note that stands on none of the cards is called a new one (${how})`, JSON.stringify(now));
    }
    await one.begin(player('piano', HANDS, 3, only('piano', ['finger 3'], ['beats 4'])));
    await one.main();
    now = await one.answer('Middle');
    ok(now.title === 'How many beats does it last?' && now.say === 'Yes, the middle finger. Here is a new one.', 'Nor does one about a card that was left out', JSON.stringify(now));
    // What was right a week ago.
    await one.begin(player('piano', HANDS, 3, { ...only('piano', ['note 64']), ...given({ 'finger 5': [[8, 1]] }) }));
    now = await one.main();
    ok(now.title === 'Which finger is number 5?' && now.say === 'One from before.', 'What was right a week ago is one from before', JSON.stringify(now));
  }
  {
    // In the first weeks the page before the questions says which finger is number 3, but not when that is a question.
    const says = async (...asked) => (await one.begin(player('piano', HANDS, 3, only('piano', asked)))).say;
    const [asked, other] = [await says('finger 3', 'note 64'), await says('finger 5', 'note 64')];
    ok(asked.endsWith(' Then let finger 3 fall on a D, five times.') && other.endsWith(' Then let finger 3, the middle finger, fall on a D, five times.'), 'The page before the questions gives no answer away', `${asked} / ${other}`);
  }
  {
    // A finger on a note, and a double tap that reaches the note of the next page. The library would paint it red, and colour means a hand.
    const colours = () => one.page.evaluate(() => [...new Set([...document.querySelectorAll('.pl-notes svg .abcjs-note, .pl-notes svg .abcjs-note *')].map((el) => el.getAttribute('fill')).filter((fill) => fill && !/^(none|currentColor)$/i.test(fill)))].join());
    await one.begin(player('piano', HANDS, 3, only('piano', ['note 67', 'way up'])));
    await one.main();
    const note = await one.page.locator('.pl-notes .abcjs-notehead').first().boundingBox();
    await one.page.mouse.click(note.x + note.width / 2, note.y + note.height / 2);
    await one.pass(500);
    const first = await colours();
    const now = await one.key(67, 2);
    const then = await colours();
    ok(now.title === 'Up, down or the same?' && !first && !then, 'A note that is tapped keeps its colour', `${first} on the first page, ${then} on the second`);
  }

  // ---------- keys that are no answer, and chords ----------
  {
    const last = ROADS.piano.filter(({ winter }) => !winter).at(-1).id;
    await one.begin(player('piano', last, 1, only('piano', ['two C', 'key B', 'finger 3'])));
    await one.main();
    let now = await one.key(48, 2);
    ok(now.title === 'Tap the two keys of C' && now.lit.join() === '48', 'The first key of a chord stays lit, also after a double tap', JSON.stringify(now));
    now = await one.key(52);
    ok(now.say === 'E belongs to C too, but this hand leaves it out.' && now.lit.join() === '48', 'A key of the chord that this hand leaves out does not count', JSON.stringify(now));
    now = await one.key(48);
    ok(now.title === 'Tap the two keys of C' && !now.lit.length && now.say === 'This one once more.', 'A second tap takes a key back', JSON.stringify(now));
    await one.key(55, 1, 100);
    now = await one.key(48);
    ok(now.title === 'Tap a B' && now.say === 'Yes, C and G. This one once more.', 'With the second key the chord is there', JSON.stringify(now));
    now = await one.key(58);
    ok(now.title === 'Tap a B' && now.say === 'Older Swedish books call this key B. Here B is the white key to the right of it.', 'The key that older Swedish books call B does not count', JSON.stringify(now));
    now = await one.key(59);
    ok(now.title === 'Which finger is number 3?' && now.say === 'Yes, B. This one once more.', 'And the white key does', JSON.stringify(now));
    await one.begin(player('piano', last, 1, only('piano', ['two C', 'key B'])));
    await one.main();
    await one.key(48);
    now = await one.key(53);
    ok(now.title === 'This is C' && now.say === 'Not C and F. Its keys are C and G. Now play them.' && now.lit.join() === '48,55' && now.fingers.join() === '5,1' && now.framed.join() === 'F', 'A chord that is not right shows its keys with their fingers', JSON.stringify(now));
  }

  // ---------- cards that are left out, and cards that come back ----------
  {
    const { points } = ROADS.piano.find(({ id }) => id === 'read-by-step');
    const known = points.findIndex(({ title }) => title === 'How long a note lasts');
    await one.begin(player('piano', 'read-by-step', known, only('piano', ['finger 3'], ['beats 1.5'])));
    await one.main();
    let now = await one.answer('Middle');
    ok(now.title === 'How many beats does it last?' && now.say === 'Yes, the middle finger. This comes later. Do you know it already?', 'A look ahead says that it comes later', JSON.stringify(now));
    now = await one.answer('1½');
    ok(now.title === 'Good to know' && now.say === 'Yes, one beat and a half. You know “How long a note lasts” already, so that card is left out.', 'With a second right answer its card is left out', JSON.stringify(now));
    now = await one.onTo('New today');
    ok(now?.title === points[known + 1].title, 'And the next card comes in its place', JSON.stringify(now));
    await one.begin(player('piano', 'read-by-step', known, only('piano', ['finger 3'], ['beats 1.5'])));
    await one.main();
    await one.answer('Middle');
    await one.side('I do not know yet');
    ok((await one.stored()).quiz['beats 1.5'].map(({ n }) => n).join() === '-1', 'A look ahead that was not known is not kept as a miss', JSON.stringify((await one.stored()).quiz['beats 1.5']));
    // Two looks ahead are due and nothing else. After the first one that is not known the second would change nothing.
    await one.begin(player('piano', 'read-by-step', known, only('piano', [], ['beats 2', 'beats 1.5'])));
    now = await one.main();
    const first = now.title;
    now = await one.side('I do not know yet');
    ok(first === 'How many beats does it last?' && now.main === 'Go on', 'After a look ahead that was not known no other one comes', JSON.stringify([first, now]));
    now = await one.main();
    ok(now.title === 'Good to know' && now.list.join() === 'The note of two beats its card comes today', 'And the last page has one row', JSON.stringify(now));
  }
  {
    const CARD = 'card read-by-step Two places to know';
    // A step whose cards were all shown. While there are new ones, they keep their place at the piano.
    const SPARE = 'moving-hand';
    // Of this card one thing was missed on the last evening, and the others were right before that.
    const others = LISTS.piano.filter(({ card }) => card === 'Two places to know').map(({ id }) => [id, [[6, 1]]]);
    const missed = () => ({ ...only('piano', ['finger 3']), ...given({ ...Object.fromEntries(others), 'note 64': [[1.4, 0]], [CARD]: [[20, 1]] }) });
    await one.begin(player('piano', SPARE, 5, missed()));
    await one.main();
    await one.side('I do not know yet');
    await one.main();
    let now = await one.answer('Middle');
    ok(now.say === 'Yes, the middle finger. “Two places to know” comes once more today.' && now.list[0] === 'E on the page its card comes today', 'A card that was missed on two evenings comes once more', JSON.stringify(now));
    await one.shot('quiz-last-page.png');
    now = await one.onTo('Worth a look');
    ok(now?.small === 'Worth a look, 1 minute' && now.title === 'Two places to know' && now.say.startsWith('From step 3. '), 'Its page says that it is worth a look, and which step it is from', JSON.stringify(now));
    await one.shot('quiz-card-back.png');
    await one.page.locator('[data-do=leave]').click();
    await one.pass(900);
    const parts = await one.page.locator('main li').evaluateAll((list) => list.map((li) => li.innerText.trim()));
    ok(parts.includes('Worth a look') && !parts.includes('New today'), 'Today names it so as well', parts.join(' · '));
    await one.click(one.page.locator('[data-do=start]').first());
    now = await one.onTo('Exercise');
    const { quiz, cards } = await one.stored();
    ok(quiz[CARD].map(({ n }) => n).join() === '1,2' && cards[SPARE] === 5, 'The day is kept, and it counts as no new card', JSON.stringify([quiz[CARD], cards[SPARE]]));

    // In step 4 the card, the exercise and the song of an evening are written for each other. There the new card stays, and the old one takes the minute of the mistake.
    await one.begin(player('piano', HANDS, 3, missed()));
    await one.main();
    await one.side('I do not know yet');
    await one.main();
    now = await one.answer('Middle');
    ok(now.say === 'Yes, the middle finger. “Two places to know” comes once more today.', 'Where the evenings are written song by song, the new card does not wait', JSON.stringify(now));
    const fresh = await one.onTo('New today');
    now = await one.onTo('Worth a look');
    ok(fresh?.title === ROADS.piano.find(({ id }) => id === HANDS).points[3].title && now?.title === 'Two places to know' && now.say.startsWith('From step 3. '), 'Both cards come, and the old one after the exercise', JSON.stringify([fresh, now]));

    // It was due already, and Today says so. Then the question about it is right.
    await one.begin(player('piano', HANDS, 3, { ...missed(), 'note 64': given({ x: [[4, 0], [1.4, 0]] }).x }));
    await one.main();
    await one.key(64);
    now = await one.answer('Middle');
    ok(now.say === 'Yes, the middle finger. “Two places to know” is not needed today.', 'A card that Today has promised and that is not needed any more is named', JSON.stringify(now));
    now = await one.onTo('New today');
    ok(now?.small.startsWith('New today'), 'And the new card comes', JSON.stringify(now));

    // What was answered before "Skip" counts.
    await one.begin(player('piano', HANDS, 3, missed()));
    await one.main();
    await one.side('I do not know yet');
    await one.main();
    await one.side('Skip');
    now = await one.onTo('Worth a look');
    ok(now?.title === 'Two places to know', 'It also comes when the rest of the questions was skipped', JSON.stringify(now));
  }

  // ---------- whoever is far ahead ----------
  {
    // Everything lies behind this player but five questions about three cards that are still to come.
    const RIGHT = { 'beats 2': '2', 'beats 1.5': '1½', 'rest 1': '1', 'rest 2': '2', 'note 48': 48 };
    const reader = (more = {}) => player('piano', 'read-by-step', 1, { ...only('piano', [], Object.keys(RIGHT)), ...given(more) });
    const WORDS = 'Yes, C. You know “How long a note lasts”, “Signs for silence” and “The lower staff” already, so these cards are left out.';
    const PLACE = ' If the playing feels easy too, “Place me again” on the Road looks for a later step.';
    const allRight = async () => { let now = await one.main(); for (const right of Object.values(RIGHT)) now = await (typeof right === 'number' ? one.key(right) : one.answer(right)); return now; };
    const faults = [];
    let now;
    for (const size of SIZES) {
      const [width, height] = size.split('x').map(Number);
      await one.page.setViewportSize({ width, height });
      await one.begin(reader());
      now = await allRight();
      if (now.title !== 'Good to know' || now.say !== `${WORDS}${PLACE}` || now.list.length !== 5) faults.push(`at ${size}: ${JSON.stringify(now)}`);
      for (const fault of await one.layoutFaults()) faults.push(`at ${size}: ${fault}`);
      // The five rows stay between the words above them and the button below.
      const over = await one.page.evaluate(() => { const [part, list] = ['.bp-part', '.qz-list'].map((one) => document.querySelector(one).getBoundingClientRect()); return Math.max(0, part.top - list.top, list.bottom - part.bottom); });
      if (over > 1) faults.push(`at ${size}: the rows are ${Math.round(over)} px too high`);
      if (size === SIZES[0]) await one.shot('quiz-far-ahead.png');
    }
    ok(!faults.length, `Whoever knows five things ahead gets a word about “Place me again”, and the longest last page fits at ${SIZES.length} sizes`, faults.slice(0, 5).join(' · '));
    await one.page.setViewportSize({ width: 1376, height: 892 });
    ok((await one.stored()).quiz['far ahead'].length === 1, 'The day of this word is kept', JSON.stringify((await one.stored()).quiz['far ahead']));
    await one.begin(reader({ 'far ahead': [[20, 1]] }));
    now = await allRight();
    ok(now.say === WORDS, 'It does not come twice in four weeks', now.say);
    // A page that was not seen does not count.
    await one.begin(reader());
    await one.main();
    await one.answer('2');
    await one.answer('1½');
    await one.side('Skip');
    ok(!(await one.stored()).quiz['far ahead'], 'Nor is it kept when the last page was skipped', JSON.stringify((await one.stored()).quiz['far ahead']));
  }

  // ---------- the new line ----------
  {
    const F = 'note 53';
    await one.begin(player('piano', HANDS, 6, only('piano', [F, 'finger 3'])));
    await one.main();
    await one.side('I do not know yet');
    await one.main();
    let now = await one.answer('Middle');
    ok(now.list[0] === 'The low F on the page today’s line begins on it', 'The last page says on which note today’s line begins', JSON.stringify(now));
    now = await one.onTo('A new line');
    const names = now.answers;
    ok(now.say === 'A new line for your left hand. It begins on a note you missed.' && now.side.join() === 'Skip,I do not know yet' && names.includes('F') && names.length === 4, 'The new line begins on a note that was missed, and says so', JSON.stringify(now));
    // "Skip" comes to the place of this button, and the second of two quick taps must not reach it.
    const button = await one.page.locator('[data-do=side]', { hasText: 'I do not know yet' }).boundingBox();
    for (let i = 0; i < 2; i += 1) await one.page.mouse.click(button.x + button.width / 4, button.y + button.height / 2);
    await one.pass(900);
    now = await one.read();
    ok(now.title === 'Which note does it start on?' && now.say === 'This is the clef of the left hand. The line between its two dots is F.' && now.answers.join() === names.join() && now.side.join() === 'Skip', '“I do not know yet” brings the sentence that helps, and all names stay', JSON.stringify(now));
    now = await one.answer(names.find((name) => name !== 'F'));
    ok(/^Not [A-G]\. This is the clef of the left hand\. /.test(now.say) && now.answers.length === 3, 'A wrong name goes', JSON.stringify(now));
    now = await one.answer('F');
    ok(now.title === 'Say it first, then play it' && /^Say it out loud: up, down or the same\. Start on F with left finger [1-5]\.$/.test(now.say), 'The right name leads on', JSON.stringify(now));
    /** Reads the line with the click, hears it, and says that it was the right one. */
    const readIt = async () => {
      // A tap that comes in the first moment of a page is not meant for it, so the time goes on a little.
      const until = async (test) => { for (let i = 0; i < 60 && !test(await one.read()); i += 1) await one.pass(500); await one.pass(900); };
      await one.main();
      await until((now) => now.main === 'Hear it');
      await one.main();
      await until((now) => now.answers.length);
      return one.answer('Yes');
    };
    now = await readIt();
    ok(now.title === 'You have read it', 'And after it the line is read', JSON.stringify(now));
    const { quiz } = await one.stored();
    ok(quiz[F].map(({ n }) => n).join() === '0,0,0' && quiz['line l'].map(({ n }) => n).join() === '0', 'Its first note is kept, and so is the line: not clean, because the note was not known', JSON.stringify([quiz[F], quiz['line l']]));

    // Three clean lines bring jumps, long before the step that teaches them, but not together with a note that was missed.
    const CLEAN = { 'line l': given({ x: [[8, 1], [5, 1], [2, 1]] }).x };
    await one.begin(player('piano', HANDS, 6, { ...only('piano', [F, 'finger 3']), ...CLEAN }));
    await one.main();
    await one.side('Skip');
    now = await one.onTo('A new line');
    ok(now.say === 'A new line for your left hand. It begins on a note you missed.', 'A line on a missed note has no jumps, also after three clean lines', JSON.stringify(now));
    const clean = () => one.begin(player('piano', HANDS, 6, { ...only('piano', ['finger 3', 'key C']), ...CLEAN }));
    await clean();
    await one.main();
    await one.side('Skip');
    now = await one.onTo('A new line');
    ok(now.say === 'A new line for your left hand. The last three went well, so this one has jumps.', 'After three clean lines the next one has jumps', JSON.stringify(now));
    now = await one.answer('C');
    ok(/^A jump leaves one key out: from line to line, or from space to space\. Say it out loud: up, down, the same or a jump\. Start on C /.test(now.say), 'And the page says what a jump is', JSON.stringify(now));
    await one.side('Show me');
    ok((await one.page.locator('.pl-words span').allInnerTexts()).some((word) => /jump/.test(word)), 'There are jumps in it');
    now = await readIt();
    const kept = (await one.stored()).quiz;
    ok(kept['line l'].map(({ n }) => n).join() === '1,1,1,1' && kept['note 48'].at(-1).n === 1, 'A clean line is kept as one', JSON.stringify([kept['line l'], kept['note 48']]));
    now = await one.side('Another line');
    ok(now.say === 'Another new line.' && now.side.includes('I do not know yet'), 'Another line is made by chance', JSON.stringify(now));
    await one.side('I do not know yet');
    ok((await one.stored()).quiz['line l'].length === 4 && JSON.stringify((await one.stored()).quiz) === JSON.stringify(kept), 'And nothing of it is kept');

    // A step with jumps of its own does not speak of the last three lines.
    await one.begin(player('piano', 'read-jumps', 3, only('piano', ['finger 3', 'key C'])));
    await one.main();
    await one.side('Skip');
    now = await one.onTo('A new line');
    ok(/^A new line for your (left|right) hand\.$/.test(now.say), 'Where the step teaches jumps the line has them without a word', JSON.stringify(now));

    // Upright the notes stay where they are when the start is known and the line is to be played: with four names to choose from, and with three.
    for (const size of SIZES.filter((one) => /^1032x/.test(one))) for (const missed of [[F, 'finger 3'], ['finger 3', 'key C']]) {
      const [width, height] = size.split('x').map(Number);
      await one.page.setViewportSize({ width, height });
      await one.begin(player('piano', HANDS, 6, only('piano', missed)));
      await one.main();
      await one.side('Skip');
      now = await one.onTo('A new line');
      const names = now.answers;
      const top = () => one.page.locator('.pl-notes svg').first().evaluate((el) => Math.round(el.getBoundingClientRect().top));
      const before = await top();
      for (const name of names) if ((await one.read()).answers.includes(name)) await one.answer(name);
      ok((await one.read()).title === 'Say it first, then play it' && Math.abs(await top() - before) <= 2, `Upright the notes stay in their place when the line is to be played (${names.length} names at ${size})`, `${before} and ${await top()}`);
    }
    await one.page.setViewportSize({ width: 1376, height: 892 });

    // The longest words, and all its buttons. At the end the large button names the song of the day, and one of them is long.
    const reading = ROADS.piano.find(({ id }) => id === 'read-by-step');
    const turns = Object.assign({}, ...reading.songs.filter(({ id }) => id !== 'sa').map((song) => turned(noProgress(), reading, song).turns));
    const faults = [];
    for (const size of SIZES) {
      const [width, height] = size.split('x').map(Number);
      await one.page.setViewportSize({ width, height });
      await clean();
      await one.main();
      await one.side('Skip');
      for (const step of ['asked', 'helped', 'said', 'read']) {
        if (step === 'helped') await one.side('I do not know yet');
        if (step === 'said') await one.answer('C');
        if (step === 'read') {
          await one.begin(player('piano', 'read-by-step', 6, only('piano', []), { turns }));
          const { answers } = await one.onTo('A new line');
          for (const name of answers) if ((await one.read()).answers.includes(name)) await one.answer(name);
          now = await readIt();
          if (now.main !== 'Next: When the Saints Go Marching In') faults.push(`the page at the end leads to "${now.main}"`);
        }
        const fault = [...await one.layoutFaults(), ...((await one.onTo('A new line')).out ? ['a part leaves its place'] : []), ...(await one.nameless() ? ['a button without a name'] : [])];
        faults.push(...fault.map((what) => `${step} at ${size}: ${what}`));
        if (size === SIZES[0]) await one.shot(`quiz-line-${step}.png`);
      }
    }
    ok(!faults.length, `The pages of the new line fit at ${SIZES.length} sizes`, faults.slice(0, 6).join(' · '));
    await one.page.setViewportSize({ width: 1376, height: 892 });
  }

  // ---------- the rhythm of the echo ----------
  {
    const { rhythms } = ROADS.piano.find(({ id }) => id === HANDS);
    const today = `The rhythm ${rhythms[3 % rhythms.length]}`;
    /** The first question right, then the page of the rhythm. The sound can fail, or take three seconds to come. */
    const toRhythm = async (sounds = true) => {
      await one.begin(player('piano', HANDS, 3, only('piano', ['note 64'], ['rhythm 1 1 2 | 4'])));
      if (!sounds) await one.page.evaluate(() => { window.fetch = () => Promise.reject(new Error('no connection')); });
      if (sounds === 'late') await one.page.evaluate(() => { const real = window.fetch; window.fetch = (...all) => new Promise((done) => { setTimeout(() => done(real(...all)), 3000); }); });
      await one.main();
      return one.key(64);
    };
    /** Where the right row stood, each time. */
    const places = new Set();
    const row = async (which) => { const { rows } = await one.read(); places.add(rows.indexOf(today)); return one.click(one.page.locator('.qz-rows button').nth(rows.findIndex((name) => (name === today) === which))); };
    /** The time between two clicks of the echo. */
    const beatOf = async () => { await one.page.evaluate(() => { window.clicks = []; }); await one.main(); await one.pass(4000); const clicks = await one.page.evaluate(() => window.clicks); return (clicks.at(-1) - clicks[0]) / (clicks.length - 1); };
    let now = await toRhythm();
    ok(now.title === 'Which rhythm do you hear?' && now.say === 'Yes, E. You play this rhythm back in a moment.' && now.main === 'Listen' && now.rows.join() === 'waits,waits,waits', 'The rhythm of the echo comes last, and can be tapped only after it was heard', JSON.stringify(now));
    await one.page.evaluate(() => { window.struck = []; window.clicks = []; });
    now = await one.main();
    ok(now.main === 'Stop' && now.rows.length === 3 && new Set(now.rows).size === 3 && now.rows.includes(today), 'Then three rhythms are open, and one of them is the rhythm of today', now.rows.join(' · '));
    ok((await one.read()).on === 0, 'None of them says which one it is while it sounds');
    await one.pass(8000);
    // The strokes in beats from the first one, and the first click. Clicks before the rhythm would sound like a row of equal notes.
    const heard = await one.page.evaluate((beat) => { const all = window.struck.map(({ at }) => at).sort((a, b) => a - b); return { strokes: all.map((at) => Math.round(((at - all[0]) / beat) * 4) / 4).join(), early: Math.round((all[0] - Math.min(...window.clicks)) * 100) / 100 }; }, 60 / 72);
    const wanted = today.replace('The rhythm ', '').split('|').flatMap((bar) => bar.trim().split(/\s+/).map(Number)).reduce((all, beats) => [...all, all.at(-1) + beats], [0]).slice(0, -1).join();
    ok(heard.strokes === wanted && heard.early === 0, 'What sounds is the rhythm of today, and it begins with the first click', `${JSON.stringify(heard)}, and not ${wanted}`);
    now = await row(false);
    ok(now.title === 'It was this one' && now.blocks === 1 && now.side.join() === 'Hear it again' && now.main === 'Go on', 'After a wrong one the right one stands alone', JSON.stringify(now));
    await one.side('Hear it again');
    ok((await one.read()).on === 1, 'It can be heard again, and every note lights up as it sounds');
    now = await one.main();
    ok(now.list.at(-1) === 'A rhythm by ear the echo goes slower', 'The last page says that the echo goes slower', JSON.stringify(now));
    await one.main();
    const slow = await beatOf();
    await toRhythm();
    await one.main();
    now = await row(true);
    ok(now.title === 'Good to know' && now.say === 'Yes, that was it. You knew all of it. Today goes on as planned.', 'A right rhythm leads on', JSON.stringify(now));
    await one.main();
    const usual = await beatOf();
    ok(Math.abs(slow - 60 / 61) < 0.02 && Math.abs(usual - 60 / 72) < 0.02, 'The echo goes at 61 after a rhythm that was not known, and at 72 otherwise', `${slow} and ${usual}`);
    // Many wait for the end of the rhythm and tap then. "Stop" turns into "Listen" just before, and that is no new page.
    await toRhythm();
    await one.main();
    for (let i = 0; i < 200 && (await one.read()).main === 'Stop'; i += 1) await one.page.clock.runFor(50);
    ok((await one.read()).main === 'Listen', 'The rhythm comes to its end', JSON.stringify(await one.read()));
    now = await row(true);
    ok(now.title === 'Good to know' && now.say.startsWith('Yes, that was it.'), 'A tap in the moment in which the rhythm ends counts', JSON.stringify(now));
    // While the sound is on its way a tap would be a guess, so the rows wait for the first note.
    await toRhythm('late');
    now = await one.main();
    ok(now.main === 'Stop' && now.rows.join() === 'waits,waits,waits', 'The rhythms cannot be tapped before the first note sounds', JSON.stringify(now));
    for (let i = 0; i < 40 && (await one.read()).rows[0] === 'waits'; i += 1) await one.pass(400);
    ok((await one.read()).rows.includes(today), 'And then they can', JSON.stringify(await one.read()));
    // Without its sound the question cannot be answered. The page says so, and the way on stays open.
    await toRhythm(false);
    await one.main();
    await one.pass(2000);
    now = await one.read();
    ok(/^The sound/.test(now.say) && now.main === 'Listen' && now.side.join() === 'Skip,I do not know yet' && now.rows.join() === 'waits,waits,waits', 'When the sound cannot be loaded the page says so, and nobody has to guess', JSON.stringify(now));
    await one.side('Skip');
    const faults = [];
    for (const size of SIZES) {
      const [width, height] = size.split('x').map(Number);
      await one.page.setViewportSize({ width, height });
      await toRhythm();
      for (const state of ['before it was heard', 'while it sounds', 'with the answer']) {
        if (state === 'while it sounds') await one.main();
        if (state === 'with the answer') await row(false);
        now = await one.read();
        const fault = [...await one.layoutFaults(), ...(now.out ? [`${now.out} parts leave their place`] : []), ...(await one.nameless() ? ['a button without a name'] : [])];
        faults.push(...fault.map((what) => `${state}, at ${size}: ${what}`));
        if (size === SIZES[0]) await one.shot(`quiz-rhythm-${['before it was heard', 'while it sounds', 'with the answer'].indexOf(state) + 1}.png`);
      }
    }
    ok(!faults.length, `The pages of the rhythm fit at ${SIZES.length} sizes`, faults.slice(0, 6).join(' · '));
    for (let i = 0; i < 6 && places.size < 2; i += 1) { await toRhythm(); await one.main(); await row(true); }
    ok(places.size > 1, 'The right row does not always stand in the same place', [...places].join());
    await one.page.setViewportSize({ width: 1376, height: 892 });
  }
  await one.close();

  // ---------- at the guitar ----------
  {
    const guitarist = await openPage('guitar', '1376x892', 'light');
    const last = ROADS.guitar.filter(({ winter }) => !winter).at(-1).id;
    const door = await guitarist.begin(player('guitar', last, 1, only('guitar', ['box Em', 'tab 1'])));
    ok(door.title === 'Tune the six strings' && door.main === DOOR, 'At the guitar the questions come after the tuning', JSON.stringify(door));
    await guitarist.main();
    ok((await guitarist.page.locator('[data-box]').evaluateAll((all) => all.map((el) => el.getAttribute('aria-label')))).join() === 'A chord box,A chord box,A chord box', 'Read out loud, no box says which chord it is');
    let now = await guitarist.box('Em');
    ok(now.title === 'Which string is this note on?' && now.say === 'Yes, Em. This one once more.', 'The right box leads on', JSON.stringify(now));
    now = await guitarist.answer('The thinnest');
    ok(now.title === 'Good to know' && now.main.startsWith('Next: ') && !/echo/.test(now.main), 'And after the last page comes the next part', JSON.stringify(now));
    now = await guitarist.main();
    ok(!/^Get ready/.test(now.small), 'There is no echo', now.small);
    await guitarist.close();
  }
};
