// The full screen with the fingers. At first there are only the notes. A switch below them brings the keys, the neck or the shapes of
// the chords, it is kept for each instrument and apart from the switch on the stand, every song has room with them on every page the
// app has, with all of its bars, nothing moves when the music starts, and a tap on the keys turns the page like a tap anywhere else.
// "Larger" is there only where the notes get larger by it, and quick taps and a keyboard do what they are meant to do.
// And two things on every page of music: the line beside the row that comes next is seen, and the notes never lie on the fingers,
// not even for the moment in which these come or go.
const fs = require('fs');
const path = require('path');
const { keepSongs, library } = require('./kit');
const { fakeSound } = require('./piano-tools');
const { pageFaults } = require('./stand');

const pianoSongs = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../../app/src/piano/data/songs.json'), 'utf8'));
const SIZES = [[1376, 1032], [1376, 894], [1032, 1238]];
/** The smaller iPads held upright, where the words below the notes have the least room. */
const NARROW = [[834, 1194], [744, 1133]];

/** What the full screen shows now, and what is wrong with it. */
function readFull() {
  const all = (what, from = document) => [...from.querySelectorAll(what)].filter((el) => el.getClientRects().length);
  const box = (el) => el.getBoundingClientRect();
  const [full, page] = [document.querySelector('.bp-full'), document.querySelector('.bp-full .bp-page')];
  const [below, margin] = [full.querySelector('.bp-below'), full.querySelector('.bp-margin')];
  const faults = new Set();
  const notes = box(page);
  if (below) {
    const at = box(below);
    if (at.top < notes.bottom - 1) faults.add('the fingers lie on the notes');
    if (at.bottom > innerHeight - 45 || at.right > innerWidth || at.left < 0) faults.add('the fingers are cut off');
  }
  for (const slot of all('.bp-slot', full)) if (box(slot).bottom > notes.bottom + 1 || box(slot).top < notes.top - 1) faults.add('a row does not fit');
  // Below the notes: the words, and the signs beside them, each with its own place.
  const parts = margin ? all('.bp-margin > :not(i)').map((el) => ({ el, at: box(el) })) : [];
  parts.forEach(({ el, at }, i) => {
    if (at.left < 0 || at.right > innerWidth + 1) faults.add(`"${el.innerText}" is cut off`);
    if (i && at.left < parts[i - 1].at.right - 0.5) faults.add(`"${el.innerText}" lies on the words before it`);
    if (at.height > 47) faults.add(`"${el.innerText}" needs more lines than there are`);
  });
  const [button] = all('.bp-margin [data-do=fingers]');
  // How large the music is: a staff, a number in a tab and the words under it, and the names and shapes in bars with one chord and with more.
  const large = {};
  const least = (name, list) => { if (list.length) large[name] = Math.round(Math.min(...list) * 10) / 10; };
  least('staff', all('.bp-page .abcjs-staff', full).map((el) => box(el).height));
  for (const name of ['fret', 'word']) least(name, all(`.bp-page .${name}`, full).map((el) => parseFloat(getComputedStyle(el).fontSize)));
  for (const bar of all('.bp-page .bp-chords .bar', full)) {
    const [names, shapes] = [all('.chordbig', bar), all('.chordbox', bar)];
    const kind = Math.min(3, names.length);
    least(`name ${kind}`, [...names.map((el) => parseFloat(getComputedStyle(el).fontSize)), large[`name ${kind}`] ?? Infinity]);
    if (shapes.length) least(`shape ${kind}`, [...shapes.map((el) => Number(el.getAttribute('width'))), large[`shape ${kind}`] ?? Infinity]);
  }
  return {
    faults: [...faults],
    large,
    switch: button?.innerText ?? '',
    at: button ? [box(button).right, box(button).top + box(button).height / 2].map(Math.round) : [],
    size: all('.bp-margin [data-do=size]')[0]?.innerText ?? '',
    page: Number(/^Page (\d+)/.exec(full.querySelector('.bp-margin .of')?.textContent ?? '')?.[1] ?? 1),
    pages: Number(/of (\d+)$/.exec(full.querySelector('.bp-margin .of')?.textContent ?? '')?.[1] ?? 1),
    playing: full.dataset.playing === 'true',
    counting: all('.count-in', full).length > 0,
    keys: all('.bp-below .keys .on', full).map((el) => (el.classList.contains('soft') ? 'pale' : 'now')),
    dots: all('.bp-below .neck .dot', full).map((el) => ({ now: el.classList.contains('now'), fret: el.querySelector('text')?.textContent ?? '' })),
    shapes: all('.bp-page .chordbox', full).length,
    smallest: Math.min(...all('.bp-page .chordbox', full).map((el) => Number(el.getAttribute('width')))),
    numbered: all('.bp-chords .keys .finger', full).length,
    bars: all('.bp-page :is(.staffbar, .bar)', full).map((el) => Number(/^Bar (\d+)/.exec(el.getAttribute('aria-label') ?? '')?.[1] ?? 0)).filter(Boolean),
    lit: all('.bp-page .note.lit .fret', full).map((el) => el.textContent),
    rows: all('.bp-slot', full).map((el) => Math.round(box(el).top)),
  };
}

/** Whether the music of the first look is larger than that of the second, in something that both have, and smaller in nothing. */
const grown = (a, b) => { const both = Object.keys(a).filter((name) => name in b); return both.some((name) => a[name] > b[name] * 1.04) && both.every((name) => a[name] > b[name] * 0.92); };

module.exports = async ({ ok, newPage, site }) => {
  const some = (list) => [...new Set(list)].slice(0, 12).join('; ');

  /** The app with a clock in our hand and a sound that is only counted. */
  async function open(instrument, [width, height], stored = {}, songs = []) {
    const tools = await newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    const { page } = tools;
    await page.clock.install({ time: +new Date(2027, 2, 3, 18) });
    await page.addInitScript(fakeSound);
    await page.addInitScript((all) => { if (sessionStorage.filled) return; sessionStorage.filled = 1; for (const [name, value] of Object.entries(all)) localStorage.setItem(name, value); },
      { 'guitair.instrument': instrument, 'guitair.lessons': JSON.stringify({ start: 'found' }), 'guitair.lessons.piano': JSON.stringify({ start: 'found' }), ...stored });
    await page.goto(site.url);
    await page.locator('.bp-top:visible').first().waitFor();
    if (songs.length) { await keepSongs(page, songs); await page.reload(); await page.locator('.bp-top:visible').first().waitFor(); }
    await page.clock.runFor(800);
    const tap = async (what, ms = 900) => { await page.locator(what).first().click(); await page.clock.runFor(ms); };
    return {
      ...tools, tap, close: () => tools.context.close(),
      /** The page is measured again in the time of the browser, and whether there is another size is worked out a moment later. */
      settle: async () => { await page.clock.runFor(40); await page.evaluate(() => new Promise((done) => { const eye = new ResizeObserver(() => { eye.disconnect(); done(); }); eye.observe(document.body); })); await page.clock.runFor(100); },
      read: async () => { const now = await page.evaluate(readFull); now.faults.push(...await page.evaluate(pageFaults)); return now; },
      kept: (name) => page.evaluate((key) => localStorage.getItem(key), name),
      press: async (key, ms = 60) => { await page.keyboard.press(key); await page.clock.runFor(ms); },
      /** Opens a song, by its view and level as well, and then the full screen. */
      full: async (id, view, level) => {
        if (await page.locator('.bp-full').count()) { await page.keyboard.press('Escape'); await page.clock.runFor(100); }
        if (await page.locator('.bp-stage').count()) await tap('[data-do=leave]:visible', 500);
        if (!(await page.locator('.bp-list:visible').count())) await tap('[data-do=songs]:visible', 500);
        await page.evaluate((song) => document.querySelector(`.bp-list [data-song="${song}"]`).click(), id);
        await page.clock.runFor(800);
        if (view) { await page.locator('.bp-two button', { hasText: view }).click(); await page.clock.runFor(60); }
        if (level) { for (const what of ['.bp-tool:visible >> text=/^Level/', `.bp-choice:visible button:has(b:text-is("${level}"))`, '.bp-choice:visible .back']) { await page.locator(what).click(); await page.clock.runFor(250); } }
        const bars = await page.locator('.bp-bars button').count();
        await tap('[data-do=full]:visible', 500);
        return bars;
      },
    };
  }

  // ---------- the switch ----------
  const theSwitch = async () => {
    const tools = await open('piano', SIZES[0]);
    const { page, tap, read, kept, full, press } = tools;
    await full('oj');
    const bare = await read();
    ok(bare.switch === 'Show fingers' && !bare.keys.length && !(await page.locator('.bp-full .bp-below').count()) && (await kept('guitair.hands.full.piano')) === null, 'At first the full screen shows the notes and nothing else, and below them stands "Show fingers"', JSON.stringify(bare));
    await tap('.bp-full [data-do=fingers]');
    const shown = await read();
    ok(shown.switch === 'Hide fingers' && shown.keys.includes('now') && shown.keys.includes('pale') && !shown.faults.length, 'One tap brings the keys with the fingers', JSON.stringify(shown));
    ok((await kept('guitair.hands.full.piano')) === 'on' && (await kept('guitair.hands.piano')) === null, 'That is kept, and the switch on the stand is another one');
    await press('Escape', 900);
    await tap('.bp-tool[data-do=fingers]');
    await tap('[data-do=full]:visible');
    ok((await read()).switch === 'Hide fingers' && (await kept('guitair.hands.piano')) === 'off', 'They stay in the full screen when they are put away on the stand');
    await page.reload();
    await page.locator('.bp-top:visible').first().waitFor();
    await page.clock.runFor(900);
    await full('sn');
    ok((await read()).keys.length > 0, 'They are there again for the next song, and when the app is opened again');
    // The small keys of a short song from chords have numbers only together with the large ones.
    await full('fs');
    const both = await read();
    await tap('.bp-full [data-do=fingers]');
    const none = await read();
    ok(both.keys.length > 0 && none.switch === 'Show fingers' && !none.keys.length && !none.numbered && (await kept('guitair.hands.full.piano')) === 'off', 'A second tap puts them away, also the numbers on small keys', `${JSON.stringify(both)} ${JSON.stringify(none)}`);
    await press('Escape', 900);
    await tap('[data-do=leave]:visible');
    // The guitar has a switch of its own.
    await tap('[data-instrument=guitar]:visible');
    await full('ag');
    const tab = await read();
    await tap('.bp-full [data-do=fingers]');
    const neck = await read();
    ok(tab.switch === 'Show neck' && !tab.dots.length && neck.switch === 'Hide neck' && neck.dots.some(({ now }) => now), 'On the guitar a tab gets the neck', `${JSON.stringify(tab)} ${JSON.stringify(neck)}`);
    await full('cr');
    const shapes = await read();
    await tap('.bp-full [data-do=fingers]');
    const names = await read();
    ok(shapes.switch === 'Hide fingers' && shapes.shapes >= shapes.bars.length && shapes.smallest >= 100 && names.switch === 'Show fingers' && !names.shapes && names.bars.length > shapes.bars.length, 'A long song from chords gets the shapes, and without them more bars have room', `${JSON.stringify(shapes)} ${JSON.stringify(names)}`);
    await full('hn');
    const short = await read();
    ok(short.switch === '' && short.shapes > 0, 'A short song has its shapes anyway, and there is no switch', JSON.stringify(short));
    await tools.close();
  };

  // ---------- it plays ----------
  const itPlays = async () => {
    const wrong = [];
    for (const size of [SIZES[0], SIZES[2]]) {
      for (const [instrument, id] of [['piano', 'oj'], ['guitar', 'ag'], ['guitar', 'cr']]) {
        const at = `${instrument} ${id} ${size.join(' by ')}`;
        const tools = await open(instrument, size, { [`guitair.hands.full.${instrument}`]: 'on' });
        const { page, tap, read, full } = tools;
        await full(id);
        const still = await read();
        await tap('.bp-full [data-do=play]', 500);
        const count = await read();
        for (let i = 0; i < 40 && (await read()).counting; i += 1) await page.clock.runFor(300);
        const looks = [];
        for (let i = 0; i < 12; i += 1) { await page.clock.runFor(250); looks.push(await read()); }
        for (const now of [still, count, ...looks]) wrong.push(...now.faults.map((fault) => `${at}: ${fault}`));
        if (!count.counting) wrong.push(`${at}: no count-in`);
        if (String(still.rows) !== String(looks[0].rows)) wrong.push(`${at}: the rows move from ${still.rows} to ${looks[0].rows}`);
        if (!looks.every(({ playing }) => playing)) wrong.push(`${at}: it does not play`);
        if (instrument === 'piano' && looks.filter(({ keys }) => keys.includes('now')).length < 7) wrong.push(`${at}: no key is full while it sounds`);
        if (id === 'ag' && !(looks.some(({ lit }) => lit.length) && looks.every(({ lit, dots }) => lit.every((fret) => dots.some((dot) => dot.now && dot.fret === fret))))) wrong.push(`${at}: the neck shows another note than the tab`);
        if (id === 'cr' && !looks.every(({ shapes }) => shapes > 0)) wrong.push(`${at}: the shapes are gone`);
        // A tap on the picture pauses, like a tap anywhere.
        await page.mouse.click(size[0] * 0.7, size[1] - 120);
        await page.clock.runFor(1200);
        const after = await read();
        if (after.playing || !after.switch) wrong.push(`${at}: a tap does not pause`);
        await tools.close();
      }
    }
    ok(!wrong.length, 'The fingers go along with the music in the full screen, nothing moves when it starts, and a tap on them pauses', some(wrong));
    // The keys are only a picture here. A tap on them turns the page.
    const tools = await open('piano', SIZES[1], { 'guitair.hands.full.piano': 'on' });
    const { page, tap, read, full } = tools;
    await full('sn');
    if ((await read()).pages < 2) await tap('.bp-full [data-do=size]');
    const [first, y] = [await read(), await page.evaluate(() => { const at = document.querySelector('.bp-below').getBoundingClientRect(); return at.top + at.height / 2; })];
    await page.mouse.click(1000, y);
    await page.clock.runFor(500);
    const second = await read();
    await page.mouse.click(200, y);
    await page.clock.runFor(500);
    const back = await read();
    ok(first.pages > 1 && first.page === 1 && second.page === 2 && back.page === 1 && second.bars[0] > first.bars[0], 'A tap on the keys turns the page like a tap on the notes', JSON.stringify([first, second, back].map(({ page: now, pages, bars }) => [now, pages, bars[0]])));
    // Where the page is changed, the bar at its top stays on it.
    await page.mouse.click(1000, y);
    await page.clock.runFor(500);
    const [bar] = (await read()).bars;
    await tap('.bp-full [data-do=fingers]');
    ok((await read()).bars.includes(bar), 'Without the fingers the page still shows the same bar', `${bar}: ${(await read()).bars}`);
    await tools.close();
  };

  // ---------- every song ----------
  const everySong = async (instrument, half, sizes) => {
    const tools = await open(instrument, sizes[0], { [`guitair.hands.full.${instrument}`]: 'on' });
    const { page, read, press, full, settle } = tools;
    await tools.tap('[data-do=songs]:visible');
    const songs = (await page.evaluate(() => [...document.querySelectorAll('.bp-list [data-song]')].map((el) => el.dataset.song))).filter((_, i) => i % 2 === half);
    const wrong = [];
    let [pages, without, larger] = [0, 0, 0];
    for (const id of songs) {
      const views = instrument === 'guitar' && library.songs.find((song) => song.id === id).tab.length ? ['Tab', 'Chords'] : [undefined];
      for (const view of views) {
        const bars = await full(id, view);
        for (const [width, height] of sizes) {
          await page.setViewportSize({ width, height });
          await settle();
          for (const size of ['whole', 'larger']) {
            const at = `${id}${view ? ` ${view}` : ''} ${width}x${height} ${size}`;
            let now = await read();
            if (size === 'larger') {
              if (now.size !== 'Larger') { if (now.size) wrong.push(`${at}: "${now.size}" on the page with all of the song`); continue; }
              larger += 1;
              const { large } = now;
              await page.locator('.bp-full [data-do=size]').click();
              await settle();
              now = await read();
              if (now.size !== 'Smaller' || !grown(now.large, large)) wrong.push(`${at}: the notes do not get larger, "${now.size}", ${JSON.stringify(large)} and then ${JSON.stringify(now.large)}`);
            }
            if (!now.switch) without += 1;
            const seen = new Set();
            const count = now.pages;
            for (let i = 0; i < count; i += 1) {
              if (i) { await press('ArrowRight'); now = await read(); }
              pages += 1;
              for (const bar of now.bars) { if (seen.has(bar)) wrong.push(`${at}: bar ${bar} is there twice`); seen.add(bar); }
              for (const fault of now.faults) wrong.push(`${at}, page ${i + 1}: ${fault}`);
              const there = view === 'Chords' || (instrument === 'guitar' && !view) ? now.shapes : instrument === 'piano' ? now.keys.length : now.dots.length;
              if (!there) wrong.push(`${at}, page ${i + 1}: no fingers`);
              if (now.shapes && now.smallest < 99.5) wrong.push(`${at}, page ${i + 1}: a shape of ${now.smallest} px`);
            }
            if (seen.size !== bars) wrong.push(`${at}: ${seen.size} of ${bars} bars`);
            // The next size begins at the first page again.
            if (count > 1) await press('ArrowRight');
            if (size === 'larger') { await page.locator('.bp-full [data-do=size]').click(); await settle(); }
          }
        }
      }
    }
    ok(songs.length > 30 && !wrong.length, `${songs.length} songs have room for the fingers in the full screen, with all their bars (${instrument}, ${sizes.map((size) => size.join(' by ')).join(', ')})`, some(wrong) || `${pages} pages, ${without} without a switch, ${larger} times larger`);
    await tools.close();
  };

  // ---------- quick taps, the keyboard, and the iPad turned ----------
  const quickTaps = async () => {
    const wrong = [];
    for (const [instrument, id, size] of [['piano', 'jb', SIZES[0]], ['piano', 'lu', SIZES[2]], ['guitar', 'ag', SIZES[1]], ['guitar', 'cr', SIZES[0]]]) {
      const at = `${instrument} ${id}`;
      const tools = await open(instrument, size);
      const { page, read, full, settle, press } = tools;
      await full(id);
      await settle();
      const first = await read();
      const [x, y] = [first.at[0] - 40, first.at[1]];
      await page.mouse.click(x, y);
      await settle();
      const second = await read();
      if (second.switch === first.switch || second.at.some((value, i) => Math.abs(value - first.at[i]) > 1)) wrong.push(`${at}: the switch moves from ${first.at} to ${second.at}`);
      await page.mouse.click(x, y);
      await settle();
      const third = await read();
      if (third.switch !== first.switch || third.page !== 1 || String(third.rows) !== String(first.rows)) wrong.push(`${at}: a quick second tap does not take the first one back: ${JSON.stringify([third.switch, third.page, third.rows])}`);
      // With the Tab key from button to button, and then Enter.
      await page.clock.runFor(600);
      await page.evaluate(() => document.activeElement.blur());
      for (let i = 0; i < 8 && !(await page.evaluate(() => document.activeElement.matches('.bp-full [data-do=fingers]'))); i += 1) await page.keyboard.press('Tab');
      await press('Enter');
      const fourth = await read();
      if (fourth.switch !== second.switch) wrong.push(`${at}: Enter does not press the switch`);
      // After a touch Enter is the pedal again.
      await tools.tap('.bp-full [data-do=fingers]');
      await press('Enter');
      if ((await read()).switch !== first.switch) wrong.push(`${at}: the pedal presses the switch`);
      await tools.close();
    }
    ok(!wrong.length, 'The switch keeps its place, a quick second tap takes the first one back, and a keyboard can press it', some(wrong));
    // The button that opens the full screen lies where a tap turns the page.
    const tools = await open('guitar', SIZES[0], { 'guitair.hands.full.guitar': 'on' });
    const { page, read, full, press } = tools;
    await full('cr');
    const { pages } = await read();
    const opened = [];
    for (const gap of [80, 250]) {
      await press('Escape', 900);
      const [x, y] = await page.evaluate(() => { const at = document.querySelector('.bp-ledge [data-do=full]').getBoundingClientRect(); return [at.left + at.width / 2, at.top + at.height / 2]; });
      await page.mouse.click(x, y);
      await page.clock.runFor(gap);
      await page.mouse.click(x, y);
      await page.clock.runFor(700);
      opened.push((await read()).page);
      await page.mouse.click(1000, 400);
      await page.clock.runFor(500);
      opened.push((await read()).page);
    }
    ok(pages === 2 && String(opened) === '1,2,2,1', 'A double tap on "Full screen" does not turn the page, and the next tap does', `${pages} pages: ${opened}`);
    await tools.close();
  };
  const turnedWhileLarger = async () => {
    const wrong = [];
    let seen = 0;
    for (const [instrument, id, view, level] of [['piano', 'lu', undefined, 3], ['piano', 'sn'], ['guitar', 'dd', 'Tab'], ['guitar', 'cr']]) for (const start of SIZES) {
      const tools = await open(instrument, start, { [`guitair.hands.full.${instrument}`]: 'on' });
      const { page, read, full, settle } = tools;
      await full(id, view, level);
      await settle();
      if ((await read()).size) {
        await page.locator('.bp-full [data-do=size]').click();
        for (const [width, height] of SIZES) {
          await page.setViewportSize({ width, height });
          await settle();
          const now = await read();
          const at = `${id}${level ? ` level ${level}` : ''}, larger at ${start.join(' by ')}, then ${width} by ${height}`;
          for (const fault of now.faults) wrong.push(`${at}: ${fault}`);
          if (now.size === 'Larger') wrong.push(`${at}: it is not larger any more`);
          if (!now.size) continue;
          seen += 1;
          await page.locator('.bp-full [data-do=size]').click();
          await settle();
          const whole = await read();
          if (!grown(now.large, whole.large)) wrong.push(`${at}: "Smaller" does not make it smaller, ${JSON.stringify(now.large)} and then ${JSON.stringify(whole.large)}`);
          await page.locator('.bp-full [data-do=size]').click();
          await settle();
        }
      }
      await tools.close();
    }
    ok(seen > 8 && !wrong.length, 'Larger notes stay larger when the iPad is turned, or there is no such button', some(wrong) || `${seen} pages`);
  };

  // ---------- the moment in which the fingers come and go ----------
  /** Remembers every state of the page, also those that are gone before anybody looks: do the notes lie on the fingers, or below the page? */
  const camera = () => {
    window.film = [];
    const seen = (el) => el.getClientRects().length > 0;
    const look = () => {
      const [page, below] = ['.bp-page', '.bp-below'].map((name) => [...document.querySelectorAll(name)].filter(seen)[0]);
      const rows = page ? [...page.querySelectorAll('.bp-slot')].map((el) => el.getBoundingClientRect().bottom) : [];
      if (rows.length) window.film.push({ fingers: !!below, over: Math.round(Math.max(...rows) - (below ? below.getBoundingClientRect().top : page.getBoundingClientRect().bottom)) });
    };
    new MutationObserver(look).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style', 'width', 'height'] });
  };
  const theMoment = async () => {
    const wrong = [];
    for (const where of ['full screen', 'stand']) for (const [instrument, id, view, size] of [['piano', 'jb', undefined, SIZES[0]], ['piano', 'sn', undefined, SIZES[2]], ['guitar', 'ag', 'Tab', SIZES[1]]]) {
      const tools = await open(instrument, size);
      const { page, tap, full, settle, press } = tools;
      await full(id, view);
      if (where === 'stand') await press('Escape', 900);
      await page.evaluate(camera);
      // A row that is new on the page appears slowly. The first row is there all the time, so it is not made anew.
      await page.evaluate(() => { document.querySelector('.bp-page .bp-row').first = true; });
      for (let i = 0; i < 3; i += 1) { await tap(where === 'stand' ? '.bp-tool[data-do=fingers]' : '.bp-full [data-do=fingers]', 300); await settle(); }
      if (!await page.evaluate(() => document.querySelector('.bp-page .bp-row').first)) wrong.push(`${where}, ${id}: all rows disappear and come back`);
      const film = await page.evaluate(() => window.film);
      if (!film.some(({ fingers }) => fingers) || film.every(({ fingers }) => fingers)) wrong.push(`${where}, ${id}: the fingers do not come and go`);
      const worst = Math.max(...film.map(({ over }) => over));
      if (worst > 1) wrong.push(`${where}, ${id}: the notes lie on them for ${worst} px`);
      await tools.close();
    }
    ok(!wrong.length, 'When the fingers come or go, the notes do not lie on them for a moment', some(wrong));
  };

  // ---------- pages that are very full ----------
  const veryFull = async () => {
    const [first] = pianoSongs.filter(({ id }) => id === 'oj');
    const bars = first.chords.length;
    /** Chords of four notes with their fingers in both hands, all the way through. */
    const dense = { ...first, id: 'my-dense', title: 'Four notes in each hand', shelf: 'mine', stage: 5, tempo: 80, learn: 60, addedAt: 5, pickupLeft: [],
      tune: Array.from({ length: bars }, () => [{ keys: [60, 64, 67, 72], beats: 2, word: 'Glo-', fingers: [1, 2, 3, 5] }, { keys: [59, 62, 67, 71], beats: 2, word: 'ria', fingers: [1, 2, 3, 5] }]),
      left: Array.from({ length: bars }, () => [{ keys: [36, 43, 48, 52], beats: 2, fingers: [5, 3, 2, 1] }, { keys: [31, 38, 43, 47], beats: 2, fingers: [5, 3, 2, 1] }]) };
    const wrong = [];
    let seen = 0;
    for (const fingers of ['on', 'off']) {
      const tools = await open('piano', SIZES[0], { 'guitair.hands.full.piano': fingers, 'guitair.hands.piano': fingers }, [dense]);
      const { page, read, full, settle, press } = tools;
      for (const where of ['full screen', 'stand']) {
        await full('my-dense');
        if (where === 'stand') await press('Escape', 900);
        for (const [width, height] of [...SIZES, [1194, 834], NARROW[0]]) {
          await page.setViewportSize({ width, height });
          await settle();
          seen += 1;
          for (const fault of where === 'stand' ? await page.evaluate(pageFaults) : (await read()).faults) wrong.push(`${where}, ${width} by ${height}, fingers ${fingers}: ${fault}`);
        }
        await page.setViewportSize({ width: SIZES[0][0], height: SIZES[0][1] });
        await settle();
      }
      await tools.close();
    }
    ok(seen === 20 && !wrong.length, 'A sheet with four notes in each hand has its rows apart, in the full screen and on the stand', some(wrong));
    // One row of notes is too little to read on.
    const tools = await open('piano', [1194, 834], { 'guitair.hands.full.piano': 'on' });
    const single = [];
    for (const id of ['al', 'dd', 'ht', 'jw', 'lu', 'nj', 'st']) { await tools.full(id, undefined, 4); await tools.settle(); const { rows, faults } = await tools.read(); if (rows.length < 2 || faults.length) single.push(`${id}: ${rows.length} rows ${faults}`); }
    ok(!single.length, 'On the smaller iPad two rows of notes stand above the keys at level 4', some(single));
    await tools.close();
  };

  // ---------- the words below the notes ----------
  const theWords = async () => {
    const wrong = [];
    for (const size of [...SIZES, ...NARROW]) for (const look of ['dark', 'light']) {
      const tools = await open('guitar', size, { 'guitair.hands.full.guitar': 'on', 'guitair.look': look });
      const { page, tap, read, full } = tools;
      await full('cr');
      const now = await read();
      if (now.pages < 2 || !(await page.locator('.bp-margin .how').isVisible())) wrong.push(`${size.join(' by ')}: nothing says how to turn the page`);
      wrong.push(...now.faults.map((fault) => `${size.join(' by ')}, ${look}: ${fault}`));
      if (now.size) { await tap('.bp-full [data-do=size]'); wrong.push(...(await read()).faults.map((fault) => `${size.join(' by ')}, ${look}, larger: ${fault}`)); }
      await tools.close();
    }
    ok(!wrong.length, 'The words and the signs below the notes have room beside each other, also on a narrow page', some(wrong));
  };

  // ---------- the row that comes next ----------
  const theNextRow = async () => {
    const wrong = [];
    for (const where of ['stand', 'full screen']) {
      const tools = await open('piano', SIZES[0]);
      const { page, tap } = tools;
      await tap('[data-do=songs]:visible');
      await page.evaluate(() => document.querySelector('.bp-list [data-song=jb]').click());
      await page.clock.runFor(900);
      if (where === 'full screen') await tap('[data-do=full]:visible');
      await tap(where === 'stand' ? '.bp-desk [data-do=play]' : '.bp-full [data-do=play]');
      const edge = async () => { const at = await page.evaluate(() => { const [slot, sheet] = [document.querySelectorAll('.bp-slot')[1], document.querySelector('.bp-page')].map((el) => el.getBoundingClientRect()); return { x: sheet.left - 18, y: slot.top, width: 10, height: slot.height }; }); return (await page.screenshot({ clip: at })).toString('base64'); };
      const before = await edge();
      for (let i = 0; i < 200 && !(await page.locator('.bp-slot.due').count()); i += 1) await page.clock.runFor(150);
      await page.waitForTimeout(300);
      if (!(await page.locator('.bp-slot.due').count()) || before === await edge()) wrong.push(where);
      await tools.close();
    }
    ok(!wrong.length, 'In the last bar of a row a line at the edge shows where the next one stands', some(wrong));
    // After the last bar of a song nothing follows. When it goes round, the first row does.
    const lines = [];
    for (const [instrument, id, view, from, to, line] of [['piano', 'jb', undefined, 13, 16, null], ['guitar', 'rf', 'Tab', 5, 8, null], ['guitar', 'hn', undefined, 3, 4, 0], ['piano', 'fs', undefined, 5, 8, 0]]) {
      const tools = await open(instrument, SIZES[0]);
      const { page, tap, full, press } = tools;
      await full(id, view);
      await press('Escape', 900);
      await page.locator('.bp-bars button').nth(from - 1).click();
      await page.clock.runFor(300);
      await tap('.bp-desk [data-do=play]');
      const seen = [];
      for (let i = 0; i < 120 && !(seen.length && !seen.at(-1).last); i += 1) {
        await page.clock.runFor(150);
        const now = await page.evaluate((bar) => ({ counting: !!document.querySelector('.bp-page .count-in'), last: !!document.querySelector(`.bp-page .here[aria-label^="Bar ${bar}"]`), line: [...document.querySelectorAll('.bp-slot')].findIndex((el) => el.classList.contains('due')) }), to);
        if (!now.counting && (now.last || seen.length)) seen.push(now);
      }
      const last = seen.filter((now) => now.last);
      if (!last.length || last.some((now) => now.line !== (line ?? -1))) lines.push(`${id}: ${last.map((now) => now.line)}`);
      await tools.close();
    }
    ok(!lines.length, 'In the last bar of a song there is no such line, and when the song goes round it stands beside the first row', some(lines));
  };
  /** All is repeated, the player pauses in the second round and switches it off again: the rest of the song is on the page. */
  const noMoreRounds = async () => {
    const wrong = [];
    for (const [instrument, id, view, size] of [['piano', 'sn', undefined, SIZES[0]], ['guitar', 'ag', 'Tab', SIZES[1]]]) {
      const tools = await open(instrument, size);
      const { page, tap, full, press } = tools;
      await full(id, view);
      await press('Escape', 900);
      const repeat = async (what) => { for (const word of [/^Repeat/, what]) { await page.locator('.bp-strip button:visible', { hasText: word }).first().click(); await page.clock.runFor(250); } await page.locator('.bp-choice:visible .back').click(); await page.clock.runFor(250); };
      const here = () => page.evaluate(() => ({ on: !!document.querySelector('.bp-stage.on'), counting: !!document.querySelector('.bp-page .count-in'), bar: Number(/^Bar (\d+)/.exec(document.querySelector('.bp-slot:not(.gone) .here')?.getAttribute('aria-label') ?? '')?.[1] ?? 0) }));
      await repeat(/^All$/);
      await tap('.bp-desk [data-do=play]');
      let [last, round] = [0, 1];
      for (let i = 0; i < 700 && round < 2; i += 1) { await page.clock.runFor(300); const { bar } = await here(); if (bar === 1 && last > 1) round = 2; last = bar || last; }
      await page.clock.runFor(4000);
      await page.mouse.click(700, 300);
      await page.clock.runFor(900);
      await repeat(/^Off$/);
      const paused = await here();
      await tap('.bp-desk [data-do=play]');
      const seen = [];
      for (let i = 0; i < 700; i += 1) { await page.clock.runFor(300); const now = await here(); if (!now.on) break; if (!now.counting) seen.push(now.bar); }
      const bars = seen.filter((bar, i) => bar !== seen[i - 1]);
      if (round < 2 || !paused.bar || bars.length < 5 || bars.some((bar, i) => bar !== bars[0] + i)) wrong.push(`${id}: paused at ${paused.bar}, then ${bars}`);
      await tools.close();
    }
    ok(!wrong.length, 'When all was repeated and is not any more, the rest of the song is on the page', some(wrong));
  };

  // Three pages at a time. The songs are dealt out, so that no page has all the long ones.
  const work = [() => everySong('piano', 0, SIZES), () => everySong('piano', 1, SIZES), () => everySong('guitar', 0, SIZES), () => everySong('guitar', 1, SIZES), theSwitch, itPlays, theWords, theNextRow, noMoreRounds, quickTaps, turnedWhileLarger, theMoment, veryFull];
  // ONLY=switch,plays,words,row,rounds,taps,turned,moment,dense,songs: just these.
  if (process.env.ONLY) work.splice(0, work.length, ...process.env.ONLY.split(',').flatMap((name) => ({ switch: theSwitch, plays: itPlays, words: theWords, row: theNextRow, rounds: noMoreRounds, taps: quickTaps, turned: turnedWhileLarger, moment: theMoment, dense: veryFull, songs: work.slice(0, 4) })[name]));
  await Promise.all([1, 2, 3].map(async () => { while (work.length) await work.shift()(); }));
};
