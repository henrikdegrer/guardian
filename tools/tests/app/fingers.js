// The fingers on the page while the music plays, at both instruments, on the stand and in the lessons: the keys, the neck or the
// shapes are there before the music and stay while it plays, the note that sounds is the full one, a ring says where the hand goes,
// nothing moves when it starts, everything has room on every page the app has, also a sheet of one's own, and the switch counts for
// both places, can always be tapped, and is remembered. And the notes above the keys do not press each other.
// Which key and which finger it is at every moment is worked out without a page, in tools/tests/hands.mjs.
const path = require('path');
const { createRequire } = require('module');
const { pathToFileURL } = require('url');
const { fakeSound } = require('./piano-tools');
const { pageFaults } = require('./stand');

const app = path.resolve(__dirname, '../../../app');
const DAY = 86_400_000;
const NOW = +new Date(2027, 2, 3, 18);
const SIZES = [[1376, 1032], [1376, 894], [1032, 1238], [1194, 834]];
/** The smaller iPad held upright, where the tools have the least room. */
const NARROW = [834, 1194];

/** What is on the page now: the picture of the fingers, the music above it, and whether they have room. */
function readFingers() {
  const seen = (el) => !!el && el.getClientRects().length > 0;
  const all = (what, from = document) => [...from.querySelectorAll(what)].filter(seen);
  const [below] = all('.bp-below');
  const [page] = all('.bp-page');
  const box = (el) => el.getBoundingClientRect();
  const [tools] = all('.bp-tools');
  const music = page && box(page);
  const rows = all('.bp-slot').map((el) => box(el));
  const number = (el) => el.querySelector('text')?.textContent ?? '';
  const [button] = all('[data-do=fingers]');
  const stage = document.querySelector('.bp-stage.off');
  const share = stage ? Number(stage.style.getPropertyValue('--share')) : 1;
  return {
    // What is full sounds, what is pale lies under a finger, and a ring is where the finger goes next.
    keys: all('.bp-below .keys :is(.on, .next)').map((el) => ({ hand: el.classList.contains('l') ? 'l' : 'r', is: el.classList.contains('next') ? 'next' : el.classList.contains('soft') ? 'pale' : 'now', finger: number(el).replace(/[A-G]/, '') })),
    dots: all('.bp-below .neck .dot').map((el) => ({ is: ['now', 'next', 'later'].find((kind) => el.classList.contains(kind)), fret: number(el), off: box(el).left < 0 || box(el).right > innerWidth })),
    small: all('.bp-chords .keys .finger').length,
    names: Math.min(...all('.bp-chords .chordbig').map((el) => parseFloat(getComputedStyle(el).fontSize))),
    // The finger numbers that are printed over the notes, as large as they are while it plays.
    printed: Math.min(...all('.bp-page .abcjs-annotation').map((el) => (parseFloat(getComputedStyle(el).fontSize) * el.getScreenCTM().a) / share)),
    // How far apart two strings of the tab are.
    strings: Math.min(...all('.bp-page .fret').map((el) => Number(el.getAttribute('font-size')) / 0.93)),
    shapes: all('.bp-page .chordbox').length,
    bars: all('.bp-page .bar').length,
    // The notes that are lit in the music itself.
    lit: all('.bp-page .note.lit .fret').map((el) => el.textContent),
    rows: rows.length,
    // Where the rows stand, as a share of the page of music, which steps back on pause.
    places: rows.map((row) => Math.round(((row.top - music.top) / music.height) * 200) / 200),
    share: below && Math.round((box(below).height / (box(below).height + music.height)) * 100),
    apart: !below || box(below).top >= music.bottom - 1,
    inside: !below || (box(below).bottom <= innerHeight + 1 && box(below).right <= innerWidth + 1),
    room: !tools || (tools.scrollWidth <= tools.clientWidth + 1 && (!button || box(button).right <= box(tools).right + 1)),
    tool: button?.innerText.replace(/\s+/g, ' ') ?? '',
    counting: all('.bp-page .count-in').length > 0,
  };
}

/** The rows of notes in view: the least room between two notes of a hand, in heads of a note, and whether the line at the end is there. */
function readRows() {
  const box = (el) => el.getBoundingClientRect();
  const page = document.querySelector('.bp-full .bp-page') ?? document.querySelector('.bp-page');
  return [...page.querySelectorAll('.staves')].filter((row) => row.getClientRects().length > 0).map((row) => {
    const rooms = [0, 1].flatMap((voice) => {
      const notes = [...row.querySelectorAll(`.abcjs-note.abcjs-v${voice}`)].map((note) => [...note.querySelectorAll('.abcjs-notehead')].map(box)).filter((heads) => heads.length);
      return notes.slice(1).map((heads, i) => (Math.min(...heads.map(({ left }) => left)) - Math.max(...notes[i].map(({ right }) => right))) / heads[0].width);
    });
    const line = [...row.querySelectorAll('.abcjs-bar')].map(box).sort((a, b) => b.right - a.right)[0];
    return { bars: row.querySelectorAll('.staffbar').length, room: Math.round(Math.min(...rooms) * 100) / 100, shut: box(row.querySelector('svg')).right - line.left > line.width * 0.7 };
  });
}

module.exports = async ({ ok, newPage, site }) => {
  globalThis.window ??= { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
  const { runnerImport } = await import(pathToFileURL(createRequire(path.join(app, 'package.json')).resolve('vite')).href);
  const load = async (file) => (await runnerImport(path.resolve(app, 'src', file), { configFile: false, root: app, logLevel: 'error' })).module;
  // It is March. The carols of the guitar wait for winter, and other songs have their places.
  const { inItsTime } = await load('lessons/songs.ts');
  const roads = { guitar: inItsTime((await load('lessons/guitar.ts')).steps, false), piano: (await load('lessons/piano/road.ts')).steps };
  const { toSong } = await load('lib/sheet.ts');
  const suffix = (instrument) => (instrument === 'piano' ? '.piano' : '');

  /** The app with a clock in our hand and a sound that is only counted. */
  async function open(instrument, size, stored = {}, songs = []) {
    const tools = await newPage({ viewport: { width: size[0], height: size[1] }, reducedMotion: 'reduce' });
    const { page } = tools;
    await page.clock.install({ time: NOW });
    await page.addInitScript(fakeSound);
    await page.addInitScript((all) => { if (sessionStorage.filled) return; sessionStorage.filled = 1; for (const [name, value] of Object.entries(all)) localStorage.setItem(name, value); },
      { 'guitair.instrument': instrument, [`guitair.lessons${suffix(instrument)}`]: JSON.stringify({ start: 'found' }), ...stored });
    await page.goto(site.url);
    await page.locator('.bp-top:visible').first().waitFor();
    if (songs.length) {
      await page.evaluate((list) => new Promise((done, fail) => {
        const opening = indexedDB.open('guitair', 1);
        opening.onupgradeneeded = () => opening.result.createObjectStore('songs', { keyPath: 'id' });
        opening.onerror = fail;
        opening.onsuccess = () => { const work = opening.result.transaction('songs', 'readwrite'); for (const song of list) work.objectStore('songs').put(song); work.oncomplete = () => { opening.result.close(); done(); }; };
      }), songs);
      await page.reload();
      await page.locator('.bp-top:visible').first().waitFor();
    }
    await page.clock.runFor(800);
    const tap = async (what) => { await page.locator(what).first().click(); await page.clock.runFor(900); };
    const pass = async (ms) => { for (let left = ms; left > 0; left -= 200) await page.clock.runFor(Math.min(200, left)); };
    return {
      ...tools, tap, pass, close: () => tools.context.close(), read: () => page.evaluate(readFingers), kept: (name) => page.evaluate((key) => localStorage.getItem(key), name),
      song: async (id) => {
        if (await page.locator('.bp-stage').count()) await tap('[data-do=leave]:visible');
        if (!(await page.locator('.bp-list:visible').count())) await tap('[data-do=songs]:visible');
        await page.evaluate((song) => document.querySelector(`.bp-list [data-song="${song}"]`).click(), id);
        await page.clock.runFor(900);
      },
      /** A tool on pause, by the beginning of its words, and what is chosen there. */
      tool: async (...words) => {
        for (const word of words) { await page.evaluate((text) => [...document.querySelectorAll('.bp-strip button')].find((el) => el.getClientRects().length && el.innerText.trim().startsWith(text)).click(), word); await page.clock.runFor(250); }
        if (await page.locator('.bp-choice:visible .back').count()) { await page.evaluate(() => document.querySelector('.bp-choice .back').click()); await page.clock.runFor(250); }
      },
      levels: async () => { await page.evaluate(() => [...document.querySelectorAll('.bp-tool')].find((el) => el.innerText.startsWith('Level')).click()); await page.clock.runFor(250); const all = await page.locator('.bp-choice:visible > button:not(.back) b').allInnerTexts(); await page.evaluate(() => document.querySelector('.bp-choice .back').click()); await page.clock.runFor(250); return all; },
    };
  }

  /** A lesson that was interrupted at one song of one step, or at another page of it. */
  async function lesson(instrument, id, nth, size, stored = {}, page = { part: 'song', kind: 'song', nth }) {
    const at = roads[instrument].findIndex((step) => step.id === id);
    const progress = { done: Object.fromEntries(roads[instrument].slice(0, at).filter(({ winter }) => !winter).map((step) => [step.id, { at: NOW - 3 * DAY, how: 'lesson', seen: 3 }])), cards: { [id]: 1 }, sessions: [{ at: NOW - DAY, step: id, minutes: 15, long: true }], start: 'nothing', chosen: id, tempos: {}, songs: {} };
    const blocks = [{ part: 'ready', kind: 'ready', minutes: 2 }, { ...page, step: id, minutes: 3 }, { part: 'end', kind: 'end', minutes: 0 }];
    const tools = await open(instrument, size, { [`guitair.lessons${suffix(instrument)}`]: JSON.stringify(progress), [`guitair.session${suffix(instrument)}`]: JSON.stringify({ length: 'long', blocks, index: 1, seconds: 120, before: progress, at: NOW, went: { 0: { done: true } } }), ...stored });
    await tools.tap('[data-do=start]');
    return tools;
  }

  /** The music plays: what is there at every look once the count-in is over. */
  async function watch({ read, pass }, looks = 12, every = 400) {
    for (let i = 0; i < 40 && (await read()).counting; i += 1) await pass(400);
    const all = [];
    for (let i = 0; i < looks; i += 1) { await pass(every); all.push(await read()); }
    return all.filter(({ counting }) => !counting);
  }

  /** What is wrong with the picture of the fingers at one moment. A chord song on the guitar shows the shapes instead. */
  const faults = (now, instrument, chords) => {
    const there = chords ? now.shapes > 0 : instrument === 'piano' ? now.keys.some(({ finger }) => finger) : now.dots.length > 0;
    return [!there && 'no fingers', now.rows < 1 && 'no music', !now.apart && 'they lie on the music', (!now.inside || now.dots.some(({ off }) => off)) && 'they are cut off', !now.room && 'the tools are cut off', now.printed < 19.9 && `a finger number of ${now.printed.toFixed(1)} px over the notes`].filter(Boolean);
  };
  const some = (list) => [...new Set(list)].join(', ');
  /** What the switch has to say on a page of a lesson. */
  const says = (now, instrument, chords) => `${instrument === 'guitar' && !chords ? 'Neck' : 'Fingers'} ${now.keys.length || now.dots.length || now.shapes || now.small ? 'shown' : 'when it plays'}`;

  // ---------- on the stand ----------
  const STAND = [
    ['piano', 'oj', 'a tune'], ['piano', 'sn', 'a long tune'], ['piano', 'lb', 'a song from chords'], ['piano', 'fs', 'a short song from chords'],
    ['guitar', 'ag', 'a tab'], ['guitar', 'cr', 'the chords of a long song'],
  ];
  const onTheStand = async ([instrument, id, what]) => {
    const chords = instrument === 'guitar' && id !== 'ag';
    const wrong = [];
    const moved = [];
    const dull = [];
    for (const size of SIZES) {
      const at = size.join(' by ');
      const tools = await open(instrument, size);
      await tools.song(id);
      const still = await tools.read();
      await tools.tap('.bp-desk [data-do=play]');
      const first = await tools.read();
      const played = await watch(tools);
      for (const [when, now] of [['before the music', still], ['in the count-in', first], ...played.map((now) => ['while it plays', now])]) {
        for (const fault of faults(now, instrument, chords)) wrong.push(`${at}, ${when}: ${fault}`);
        if (now.rows < 2) wrong.push(`${at}, ${when}: only one row`);
      }
      for (const fault of await tools.page.evaluate(pageFaults)) wrong.push(`${at}, while it plays: ${fault}`);
      if (played.length < 8) wrong.push(`${at}: it does not play`);
      // With a tab the numbers on the neck are frets, so there the switch is not called after the fingers.
      if (still.tool !== (id === 'ag' ? 'Neck shown' : 'Fingers shown')) wrong.push(`${at}: the tool says "${still.tool}"`);
      // The page steps back on pause. Within it every row keeps its place.
      if (still.rows !== first.rows || still.places.some((place, i) => Math.abs(place - first.places[i]) > 0.011)) moved.push(`${at}: ${still.places} and then ${first.places}`);
      // What sounds is the full one, and on the neck it is the note that is lit in the tab.
      if (instrument === 'piano' && played.filter(({ keys }) => keys.some(({ is }) => is === 'now')).length <= played.length / 2) dull.push(`${at}: ${JSON.stringify(played.at(-1).keys)}`);
      if (id === 'ag' && !(played.some(({ lit }) => lit.length) && played.every(({ lit, dots }) => lit.every((fret) => dots.some((dot) => dot.is === 'now' && dot.fret === fret))))) dull.push(at);
      await tools.close();
    }
    ok(!wrong.length, `The fingers stay on the page while ${what} plays (${instrument}), and everything has room`, some(wrong));
    ok(!moved.length, `Nothing moves when ${what} starts (${instrument})`, some(moved));
    if (!chords) ok(!dull.length, `The note that sounds is the full one in ${what} (${instrument})`, some(dull));
  };

  // ---------- in the lessons ----------
  const LESSONS = [
    ['piano', 'tune-by-ear', ({ id, bars }) => id === 'jb' && !bars, 'a tune'], ['piano', 'two-whole-songs', ({ id }) => id === 'lb', 'the left hand alone'], ['piano', 'songs-from-chords', ({ id }) => id === 'kh', 'a short song from chords'], ['piano', 'songs-from-chords', ({ id }) => id === 'cr', 'a long song from chords'],
    ['guitar', 'tune-from-tab', ({ id, view }) => id === 'gn' && view === 'tune', 'a tab'], ['guitar', 'never-a-late-beat', ({ id }) => id === 'pf', 'the chords of a long song'], ['guitar', 'two-chords-one-song', ({ id }) => id === 'hn', 'the chords of a short song'],
  ];
  const inALesson = async ([instrument, step, is, what]) => {
    const nth = roads[instrument].find(({ id }) => id === step).songs.findIndex(is);
    const chords = instrument === 'guitar' && what.includes('chords');
    const wrong = [];
    for (const size of SIZES) {
      const at = size.join(' by ');
      const tools = await lesson(instrument, step, nth, size);
      const { page, tap } = tools;
      const still = await tools.read();
      for (const fault of [...await tools.layoutFaults(), ...await page.evaluate(pageFaults)]) wrong.push(`${at}, before the music: ${fault}`);
      if (still.names < 40) wrong.push(`${at}, before the music: the name of a chord in ${still.names} px`);
      // Before the music a low page keeps its room for the words and the notes.
      for (const fault of faults(still, instrument, chords)) if (size[1] > 1000 || fault !== 'no fingers') wrong.push(`${at}, before the music: ${fault}`);
      for (let i = 0; i < 3 && !(await page.locator('main.bp-look.running').count()); i += 1) await tap('[data-do=main]:visible');
      const played = await watch(tools);
      for (const now of played) for (const fault of faults(now, instrument, chords)) wrong.push(`${at}, while it plays: ${fault}`);
      if (played.length < 8) wrong.push(`${at}: it does not play`);
      if (what === 'the left hand alone' && played.some(({ keys }) => keys.some(({ hand }) => hand === 'r'))) wrong.push(`${at}: the keys of the right hand are there as well`);
      const tool = what === 'the chords of a short song' ? '' : says(still, instrument, chords);
      if (still.tool !== tool) wrong.push(`${at}: the switch says "${still.tool}" and not "${tool}"`);
      await tools.close();
    }
    ok(nth >= 0 && !wrong.length, `In a lesson the fingers stay while ${what} plays (${instrument}), and everything has room`, some(wrong));
  };

  // ---------- before the music, in the lessons ----------
  // The notes are as large there as they can be. The fingers come at once only where the page has room for both.
  const BEFORE = [
    ['piano', 'sit-and-sound', 'oj', 'tune'], ['piano', 'c-and-g7', 'oj', 'tune'], ['piano', 'christmas-set', 'sn', 'tune'], ['guitar', 'tunes-down-and-up', 'ds', 'tune'], ['guitar', 'strum-with-a-gap', 'os', 'tune'], ['guitar', 'five-songs-by-heart', 'kh', 'chords'], ['guitar', 'one-finger-stays', 'os', 'chords'], ['guitar', 'steady-hand', 'sa', 'chords'],
  ];
  const beforeItPlays = async () => {
    const wrong = [];
    let [there, later] = [0, 0];
    for (const [instrument, step, song, view] of BEFORE) for (const size of SIZES) {
      const at = `${step}, ${song}, ${size.join(' by ')}`;
      const chords = instrument === 'guitar' && view === 'chords';
      const nth = roads[instrument].find(({ id }) => id === step).songs.findIndex((one) => one.id === song && one.view === view);
      if (nth < 0) { wrong.push(`${at}: there is no such song`); continue; }
      const tools = await lesson(instrument, step, nth, size);
      const now = await tools.read();
      if (now.tool && now.tool !== says(now, instrument, chords)) wrong.push(`${at}: the switch says "${now.tool}"`);
      if (now.keys.length || now.dots.length || now.shapes) there += 1; else later += 1;
      for (const fault of [...faults(now, instrument, chords).filter((fault) => fault !== 'no fingers'), ...await tools.page.evaluate(pageFaults)]) wrong.push(`${at}: ${fault}`);
      if (now.dots.length && now.strings < 19.9) wrong.push(`${at}: the strings are ${now.strings.toFixed(1)} px apart above the neck`);
      if (chords && now.bars < 4) wrong.push(`${at}: only ${now.bars} bars`);
      await tools.close();
    }
    ok(there > 3 && later > 3 && !wrong.length, 'Before the music the notes of a lesson keep their size, and the switch says whether the fingers are there or come when it plays', some(wrong) || `${there} with them, ${later} without`);
  };
  /** The iPad is turned while a page is open. It gets the width of the screen again, and so does everything on it. */
  const turned = async () => {
    const wrong = [];
    for (const [instrument, id, step] of [['piano', 'bra', 'play-through'], ['piano', 'lb', 'two-whole-songs'], ['guitar', 'ag'], ['guitar', 'cr'], ['guitar', 'oj', 'tune-from-tab']]) for (const where of step ? ['stand', 'lesson'] : ['stand']) {
      const tools = where === 'stand' ? await open(instrument, SIZES[0]) : await lesson(instrument, step, roads[instrument].find((one) => one.id === step).songs.findIndex((one) => one.id === id && !one.bars), SIZES[0]);
      if (where === 'stand') await tools.song(id);
      const wide = () => tools.page.evaluate(() => { const [sheet, area] = [document.querySelector('.bp-page'), document.querySelector('.bp-paper, .bp-peek')].map((el) => el.getBoundingClientRect()); return sheet.right > area.right + 1 || sheet.right > innerWidth; });
      for (const [width, height] of [SIZES[2], SIZES[0], SIZES[1], SIZES[2]]) {
        await tools.page.setViewportSize({ width, height });
        await tools.page.waitForTimeout(40);
        await tools.pass(600);
        const at = `${instrument} ${id}, ${where}, turned to ${width} by ${height}`;
        if (await wide()) wrong.push(`${at}: the page is wider than its place`);
        for (const fault of [...await tools.page.evaluate(pageFaults), ...faults(await tools.read(), instrument, instrument === 'guitar' && id === 'cr').filter((fault) => fault !== 'no fingers')]) wrong.push(`${at}: ${fault}`);
      }
      await tools.close();
    }
    ok(!wrong.length, 'When the iPad is turned, the notes and the fingers have the width of the screen again, on the stand and in a lesson', some(wrong));
  };
  /** A song that goes round twice in a lesson: the bar that sounds is on the page in the second round as well, and the line at the
   * edge says where the next row stands until the last bar of all. */
  const TWICE = [
    ['piano', 'tune-by-ear', ({ id, bars }) => id === 'jb' && !bars, SIZES[0]], ['piano', 'pedal', ({ id }) => id === 'bra', SIZES[1]],
    ['guitar', 'tune-from-tab', ({ id, view }) => id === 'gn' && view === 'tune', SIZES[1]], ['guitar', 'c-and-am', ({ id, view }) => id === 'ag' && view === 'chords', SIZES[0]],
  ];
  const theSecondRound = async ([instrument, step, is, size]) => {
    const nth = roads[instrument].find(({ id }) => id === step).songs.findIndex(is);
    const tools = await lesson(instrument, step, nth, size);
    const { page, tap } = tools;
    for (let i = 0; i < 3 && !(await page.locator('main.bp-look.running').count()); i += 1) await tap('[data-do=main]:visible');
    for (let i = 0; i < 40 && (await tools.read()).counting; i += 1) await page.clock.runFor(400);
    const all = [];
    for (let i = 0; i < 700 && await page.locator('main.bp-look.running').count(); i += 1) {
      all.push(await page.evaluate(() => {
        const seen = (el) => el.getClientRects().length > 0;
        const number = (el) => Number(/^Bar (\d+)/.exec(el.getAttribute('aria-label') ?? '')?.[1] ?? 0);
        const rows = [...document.querySelectorAll('.bp-slot')].filter(seen).map((el) => ({ bars: [...el.querySelectorAll('.staffbar, .bar')].map(number).filter(Boolean), here: [...el.querySelectorAll('.here')].map(number).filter(Boolean)[0], old: el.classList.contains('gone'), due: el.classList.contains('due') }));
        const at = rows.find(({ here, old }) => here && !old);
        return { bar: at?.here, ends: !!at && at.here === at.bars.at(-1), next: rows.find(({ due }) => due)?.bars[0] };
      }));
      await page.clock.runFor(300);
    }
    // The bars one after the other, as they were marked, and which row the line pointed to in the last bar of each row.
    const bars = all.map(({ bar }) => bar).filter((bar, i, list) => bar !== list[i - 1]);
    const total = Math.max(...bars.filter(Boolean));
    const round = Array.from({ length: total }, (_, i) => i + 1);
    const again = all.findIndex(({ bar }, i) => i && bar === 1 && all[i - 1].bar === total);
    const wrong = all.filter(({ ends, bar, next }, i) => ends && next !== (bar < total ? bar + 1 : i < again ? 1 : undefined)).map(({ bar, next }) => `bar ${bar}: the line stands at ${next}`);
    ok(nth >= 0 && total > 11 && again > 0 && String(bars) === String([...round, ...round]) && !wrong.length, `The second round of a song is on the page of a lesson too (${instrument}, ${step})`, some(wrong) || String(bars.map((bar) => bar ?? 'none')));
    await tools.close();
  };
  /** The arrows of a strum are the notes of its page. */
  const theArrows = async () => {
    const wrong = [];
    let seen = 0;
    for (const step of roads.guitar) {
      const strums = (list) => (list ?? []).some(({ kind, chords }) => kind === 'strum' && chords);
      const pages = [...(strums(step.check.tools) ? [{ part: 'new', kind: 'check' }] : []), ...step.check.items.flatMap((item, i) => (strums(item.alone?.tools) ? [{ part: 'new', kind: 'check', items: [i] }] : [])), ...step.drills.flatMap((one, form) => (strums([one]) ? [{ part: 'drill', kind: 'drill', form }] : []))];
      for (const page of pages) {
        const tools = await lesson('guitar', step.id, 0, SIZES[1], {}, page);
        // A check says first what it is about.
        if (page.kind === 'check') await tools.tap('[data-do=main]:visible');
        const high = await tools.page.evaluate(() => [...document.querySelectorAll('.ls-strum svg.chart')].filter((el) => el.getClientRects().length).map((el) => Math.round(el.getBoundingClientRect().height)));
        if (high.length) seen += 1;
        if (high.some((px) => px < 56)) wrong.push(`${step.id}, ${JSON.stringify(page)}: ${high} px`);
        await tools.close();
      }
    }
    ok(seen > 20 && !wrong.length, 'The arrows of a strum can be read on a low page', some(wrong) || `${seen} pages`);
  };

  // ---------- the switch ----------
  const theSwitch = async () => {
    const nth = roads.piano.find(({ id }) => id === 'tune-by-ear').songs.findIndex(({ id, bars }) => id === 'jb' && !bars);
    const tools = await lesson('piano', 'tune-by-ear', nth, [1376, 1032]);
    const { tap, read, song, kept, page } = tools;
    await tap('[data-do=fingers]:visible');
    const off = await read();
    ok(off.tool === 'Fingers hidden' && !off.keys.length && (await kept('guitair.hands.piano')) === 'off', 'One tap on "Fingers" in a lesson puts them away, and that is kept', JSON.stringify(off));
    await tap('[data-do=main]:visible');
    const played = await watch(tools);
    ok(played.length > 8 && played.every(({ keys, share }) => !keys.length && share === undefined), 'Then they are not there while it plays either');
    await page.mouse.click(600, 400);
    await page.clock.runFor(1200);
    await tap('[data-do=leave]:visible');
    await song('oj');
    const stand = await read();
    ok(stand.tool === 'Fingers hidden' && !stand.keys.length, 'The switch counts on the stand too', JSON.stringify(stand));
    await tap('[data-do=fingers]:visible');
    await song('sn');
    ok((await read()).keys.length > 0 && (await kept('guitair.hands.piano')) === 'on', 'And there it brings them back, for every song');
    // ---------- one hand, and the full screen ----------
    await tap('.bp-tool:visible >> text=/^Hands/');
    await tap('.bp-choice:visible button >> text=/^Only the left$/');
    await page.locator('.bp-choice:visible .back').click();
    await page.clock.runFor(400);
    const alone = [await read()];
    await tap('.bp-desk [data-do=play]');
    alone.push(...await watch(tools));
    ok(alone.every(({ keys }) => keys.length > 0 && new Set(keys.map(({ hand }) => hand)).size === 1), 'Who plays one hand sees the fingers of one hand', JSON.stringify(alone.map(({ keys }) => keys.map(({ hand }) => hand).join(''))));
    await page.mouse.click(600, 400);
    await page.clock.runFor(1200);
    await tap('[data-do=full]:visible');
    const full = await page.evaluate(() => [...document.querySelectorAll('.bp-full .bp-page')].length > 0 && !document.querySelector('.bp-full .bp-below'));
    ok(full, 'The full screen shows the notes and nothing else');
    await tools.close();
  };
  const eachItsOwn = async () => {
    // The switch of one instrument says nothing about the other. A short song from chords has its shapes anyway, and no switch.
    const tools = await open('guitar', [1376, 1032], { 'guitair.hands.guitar': 'off' });
    await tools.song('cr');
    const long = await tools.read();
    await tools.song('hn');
    const short = await tools.read();
    ok(long.tool === 'Fingers hidden' && !long.shapes, 'On the guitar the shapes of a long song can be put away, so that more bars have room', JSON.stringify(long));
    ok(short.tool === '' && short.shapes > 0, 'A short song shows its shapes anyway, and there is no switch then', JSON.stringify(short));
    await tools.tap('[data-do=leave]:visible');
    await tools.tap('[data-instrument=piano]:visible');
    await tools.song('oj');
    ok((await tools.read()).tool === 'Fingers shown', 'The piano has a switch of its own');
    // The small keys of a short chart have numbers as well.
    await tools.song('fs');
    const numbered = await tools.read();
    await tools.tap('[data-do=fingers]:visible');
    const bare = await tools.read();
    ok(numbered.small > 0 && bare.tool === 'Fingers hidden' && !bare.small && !bare.keys.length, 'Without the fingers the small keys of a short song from chords have no numbers either', `${numbered.small} ${JSON.stringify(bare)}`);
    await tools.close();
    // In a lesson no page is left without the shapes and without the switch.
    const nth = roads.guitar.find(({ id }) => id === 'one-finger-stays').songs.findIndex(({ id }) => id === 'wt');
    const low = await lesson('guitar', 'one-finger-stays', nth, [1376, 894], { 'guitair.hands.guitar': 'off' });
    const before = await low.read();
    ok(before.tool === '' && before.shapes > 0, 'In a lesson too, a page without the switch has the shapes', JSON.stringify(before));
    await low.close();
  };

  // ---------- the switch among the tools ----------
  const amongTheTools = async (size) => {
    const wrong = [];
    let states = 0;
    for (const [instrument, id] of [['guitar', 'oj'], ['piano', 'oj'], ['piano', 'lb']]) {
      const tools = await open(instrument, size);
      const { tool, read } = tools;
      await tools.song(id);
      const look = async (what) => { states += 1; const now = await read(); if (!now.room || !(/^(Fingers|Neck) shown$/.test(now.tool) || (what.endsWith('chords') && !now.tool && now.shapes))) wrong.push(`${instrument} ${id}, ${what}: "${now.tool}"`); if (size !== NARROW && now.printed < 19.9) wrong.push(`${instrument} ${id}, ${what}: a finger number of ${now.printed.toFixed(1)} px`); };
      const levels = await tools.levels();
      // "Next song" stands beside the tools when the whole song is repeated, and a part has a longer name than "off".
      for (const part of ['All', '5–8']) {
        if (part !== 'All' && !(await tools.page.evaluate(() => [...document.querySelectorAll('.bp-tool')].some((el) => el.innerText.startsWith('Repeat'))))) continue;
        await tool('Repeat', ...(part === 'All' ? ['All'] : []));
        if (part !== 'All') { await tools.page.evaluate(() => [...document.querySelectorAll('.bp-tool')].find((el) => el.innerText.startsWith('Repeat')).click()); await tools.page.clock.runFor(250); await tools.page.evaluate(() => [...document.querySelectorAll('.bp-choice > button:not(.back)')].at(-1).click()); await tools.page.clock.runFor(250); await tools.page.evaluate(() => document.querySelector('.bp-choice .back').click()); await tools.page.clock.runFor(250); }
        for (const level of levels) { await tool('Level', level); await look(`Repeat ${part}, level ${level}`); }
        if (instrument === 'guitar') { await tool('Chords'); await look(`Repeat ${part}, chords`); await tool('Tab'); }
        else {
          await tool('Hands', 'Only the right');
          await look(`Repeat ${part}, one hand`);
          // The first level of a tune is for the right hand alone. Its keys are there, whoever plays it.
          if (id === 'oj' && part === 'All') { await tool('Level', '1'); await look('level 1, one hand'); if (!(await read()).keys.length) wrong.push('level 1, one hand: no key has a finger'); }
          await tool('Hands', 'Both hands');
        }
      }
      await tools.close();
    }
    ok(states > 25 && !wrong.length, `At ${size.join(' by ')} the switch can be tapped whole beside every other tool`, some(wrong) || `${states} states`);
  };

  // ---------- where the hand goes, and a note that comes again ----------
  const theHandMoves = async () => {
    const tools = await open('piano', [1376, 894]);
    await tools.song('tw');
    await tools.tap('.bp-desk [data-do=play]');
    ok(await tools.page.getByText('Full is now. A ring shows where the hand goes next.').isVisible(), 'In the first count-in the stand says what full and a ring mean');
    const seen = (await watch(tools, 44, 80)).map(({ keys }) => keys.map(({ is, finger }) => `${finger} ${is}`).join(', ')).filter((now, i, all) => now !== all[i - 1]);
    const [move] = [seen.indexOf('1 now, 4 next, 5 next')];
    ok(move >= 0 && seen[move + 1] === '1 pale, 4 pale, 5 pale' || seen.slice(move + 1).includes('4 now, 5 pale'), 'Before the hand moves, rings show where it goes, and then it lies there', JSON.stringify(seen));
    await tools.close();
    // Three times E: the light goes out in between, on the keys and on the neck.
    for (const [instrument, what] of [['piano', 'keys'], ['guitar', 'dots']]) {
      const again = await open(instrument, [1376, 1032]);
      await again.song('jb');
      await again.tap('.bp-desk [data-do=play]');
      const lights = (await watch(again, 60, 40)).map((now) => now[what].some(({ is }) => is === 'now'));
      const out = lights.filter((on, i) => !on && lights[i - 1]).length;
      ok(out >= 2, `A note that comes again is seen to come again (${instrument})`, `${out} ${lights.map(Number).join('')}`);
      await again.close();
    }
  };

  // ---------- the notes above the keys ----------
  const theNotes = async () => {
    // Eight bars with up to eight notes each. With four bars in a row the heads touch, and long notes stand as close as short ones.
    const wrong = [];
    for (const size of SIZES.slice(0, 3)) {
      const tools = await open('piano', size);
      await tools.song('mou');
      await tools.tool('Level', '1');
      const look = async (where) => { const rows = await tools.page.evaluate(readRows); if (rows.reduce((sum, { bars }) => sum + bars, 0) !== 8 || rows.some(({ room }) => room < 0.5)) wrong.push(`${size.join(' by ')}, ${where}: ${rows.map(({ bars, room }) => `${bars} bars with ${room}`)}`); };
      await look('on the stand');
      await tools.tap('[data-do=full]:visible');
      await look('in the full screen');
      if (await tools.page.locator('.bp-margin [data-do=size]').count()) wrong.push(`${size.join(' by ')}: the full screen has a button for another size`);
      await tools.close();
    }
    ok(!wrong.length, 'A short song full of notes stands whole on its page, and its notes do not press each other', some(wrong));
    // Two rows that were a hair too wide for the page. The line at their end was cut off.
    const torn = [];
    for (const [id, level, size, bar] of [['osg', '2', [1376, 844], 1], ['po', '3', [1376, 1032], 9]]) {
      const tools = await open('piano', size);
      await tools.song(id);
      await tools.tool('Level', level);
      await tools.page.locator(`.bp-bars button[aria-label="Go to bar ${bar}"]`).click();
      await tools.page.clock.runFor(400);
      const rows = await tools.page.evaluate(readRows);
      if (rows.length < 2 || rows.some(({ shut }) => !shut)) torn.push(`${id}, level ${level}: ${rows.map(({ shut }) => (shut ? 'a line' : 'no line'))}`);
      await tools.close();
    }
    ok(!torn.length, 'Every row ends with a line', some(torn));
  };

  // ---------- sheets of one's own ----------
  const myOwn = async (size) => {
    const base = { beats: 4, tempo: 80, pick: [] };
    const songs = [
      { ...toSong({ ...base, id: 'my-many', title: 'Many chords', chords: ['G Am C', 'C G Am F', 'G', 'C G/B', 'Am D/F#', 'G Am C', 'C/G G', 'F G', 'C G Am F', 'C', 'G', 'C'], tab: [] }), addedAt: 5 },
      { ...toSong({ ...base, id: 'my-high', title: 'High up', chords: ['C', 'C', 'G', 'C'], tab: [[[1, 12, 'one', 1], [1, 15, 'two', 1], [1, 17, 'three', 1], [2, 15, 'four', 1]], [[1, 12, '', 2], [1, 0, '', 2]], [[3, 12, '', 2], [2, 13, '', 2]], [[1, 15, '', 4]]] }), addedAt: 6 },
      { ...toSong({ ...base, id: 'my-walk', title: 'One full bar', chords: ['C G', 'Am F', 'C G', 'F C', 'C G', 'Am F', 'C G', 'F C', 'Am G', 'F C', 'C G', 'F C', 'Am G', 'F C', 'C G', 'F C/E Dm7 C'], tab: [] }), addedAt: 7 },
      { ...toSong({ ...base, id: 'my-last', title: 'Four chords at the end', chords: ['C', 'Am', 'Dm', 'G', 'C', 'Am', 'F', 'Dm7 G7 Em7 A7'], tab: [] }), addedAt: 8 },
    ];
    const tools = await open('guitar', size, {}, songs);
    await tools.song('my-many');
    const wrong = [...await tools.page.evaluate(pageFaults), ...faults(await tools.read(), 'guitar', true)];
    const bass = await tools.page.evaluate(() => [...document.querySelectorAll('.bp-chord')].filter((el) => el.querySelector('.chordbig').textContent === 'G/B').map((el) => el.querySelectorAll('.chordbox .off').length));
    ok(!wrong.length, `Three and four chords in a bar of one's own sheet stand side by side, ${size.join(' by ')}`, some(wrong));
    ok(bass.length > 0 && bass.every((off) => off === 1), 'G/B has its own shape, with B as the lowest note', String(bass));
    // One bar with four chords has small names. The bars with two keep theirs.
    await tools.song('my-walk');
    for (const shown of [true, false]) {
      const names = await tools.page.evaluate(() => [...document.querySelectorAll('.bp-page .bar')].filter((bar) => bar.querySelectorAll('.bp-chord').length === 2).flatMap((bar) => [...bar.querySelectorAll('.chordbig')].map((el) => parseFloat(getComputedStyle(el).fontSize))));
      ok(names.length > 0 && Math.min(...names) >= 30, `One full bar does not make the other names small, ${size.join(' by ')}, the shapes ${shown ? 'shown' : 'hidden'}`, String([...new Set(names)]));
      if (shown) await tools.tap('[data-do=fingers]:visible');
    }
    await tools.tap('[data-do=fingers]:visible');
    // A short sheet has the shapes in its bars. In a full bar they are large enough to be read as well.
    await tools.song('my-last');
    await tools.page.locator('.bp-bars button').last().click();
    await tools.page.clock.runFor(600);
    const last = await tools.page.evaluate(() => [...document.querySelectorAll('.bp-page .bar')].filter((bar) => bar.querySelectorAll('.bp-chord').length === 4).flatMap((bar) => [...bar.querySelectorAll('.chordbox')].map((el) => Math.round(Number(el.getAttribute('width'))))));
    ok(last.length === 4 && Math.min(...last) >= 100, `Four chords in the last bar of a short sheet have shapes that can be read, ${size.join(' by ')}`, String(last));
    await tools.song('my-high');
    await tools.tap('.bp-desk [data-do=play]');
    const high = await watch(tools, 8);
    ok(high.some(({ dots }) => dots.some(({ is, fret }) => is === 'now' && Number(fret) > 12)) && high.every((now) => !faults(now, 'guitar', false).length), `A tab with frets above 12 has all its dots on the neck, ${size.join(' by ')}`, some(high.flatMap((now) => faults(now, 'guitar', false))));
    await tools.close();
  };

  // Three pages at a time.
  const work = [...STAND.map((one) => () => onTheStand(one)), ...LESSONS.map((one) => () => inALesson(one)), ...TWICE.map((one) => () => theSecondRound(one)), beforeItPlays, turned, theArrows, theSwitch, eachItsOwn, theHandMoves, theNotes, ...[...SIZES, NARROW].map((size) => () => amongTheTools(size)), ...[SIZES[0], SIZES[2]].map((size) => () => myOwn(size))];
  // ONLY=before,turned,arrows,tools,own,moves,notes,twice: just these.
  if (process.env.ONLY) work.splice(0, work.length, ...process.env.ONLY.split(',').map((name) => ({ before: beforeItPlays, turned, arrows: theArrows, tools: () => amongTheTools(SIZES[1]), own: async () => { await myOwn(SIZES[0]); await myOwn(SIZES[2]); }, moves: theHandMoves, notes: theNotes, twice: async () => { for (const one of TWICE) await theSecondRound(one); } })[name]));
  await Promise.all([1, 2, 3].map(async () => { while (work.length) await work.shift()(); }));
};
