// The stand: playing, pausing, going round, the end, the tools on pause, the pedal, the full screen, and every song laid out.
// The clock is turned by hand and the sound is only written down, so that nothing has to be waited for.
const { library } = require('./kit');

const SIZES = [[1376, 1032], [1376, 940], [1032, 1376]];
const own = { id: 'my-1', title: 'Song of My Own', meta: 'Nobody · G major · 4/4', shelf: 'mine', beats: 4, tempo: 90, strum: 'D-DU-UDU', chords: ['G', 'C', 'D', 'G'], pick: [], tab: [], imported: true, addedAt: 1, remarks: 'The last line was cut off.', unsure: [{ bar: 3, why: 'smudged' }] };

/** A sound that only writes down what starts and when. It runs with the clock of the page. */
function writtenSound() {
  const node = () => new Proxy(function () {}, { get: (t, k) => (k in t ? t[k] : k === Symbol.toPrimitive ? () => 0 : (t[k] = k === 'connect' ? (x) => x : node())), apply: () => undefined, set: (t, k, v) => ((t[k] = v), true) });
  const born = performance.now();
  const now = () => (performance.now() - born) / 1000;
  window.__now = now;
  window.__sounds = [];
  const source = (kind) => () => {
    const it = node();
    const entry = { kind, at: Infinity, end: Infinity };
    it.start = (at) => { entry.at = at; window.__sounds.push(entry); };
    it.stop = (at = now()) => { entry.end = at; };
    return it;
  };
  window.AudioContext = class {
    state = 'running'; sampleRate = 8000; destination = node(); outputLatency = 0;
    constructor() { window.__context = this; }
    get currentTime() { return now(); }
    resume() { return Promise.resolve(); }
    createGain() { return node(); }
    createOscillator = source('click');
    createBufferSource = source('string');
    createBuffer(channels, length) { const data = new Float32Array(length); return { getChannelData: () => data, length }; }
  };
  // Three minutes of playing are over in twelve seconds.
  const every = window.setInterval;
  window.setInterval = (work, ms, ...rest) => every(work, ms === 1000 ? 1000 / 15 : ms, ...rest);
}

/** What is wrong with the page of music as it is now. `least` are the sizes that can be read from a stand while it plays. Also for the parts "fingers" and "full". */
function pageFaults(least) {
  const faults = new Set();
  const paper = document.querySelector('.bp-paper, .bp-sheet, .bp-peek').getBoundingClientRect();
  const boxes = (area, name) => [...area.querySelectorAll(name)].filter((el) => el.textContent).map((el) => ({ el, box: el.getBoundingClientRect(), group: el.closest('.bar') }));
  const size = (el) => parseFloat(getComputedStyle(el).fontSize);
  let above = -Infinity;
  for (const slot of document.querySelectorAll('.bp-slot')) {
    const row = slot.querySelector('svg.tab, .bp-chords');
    if (!row) continue;
    const at = row.getBoundingClientRect();
    if (at.top < above - 1) faults.add('rows lie on each other');
    above = at.bottom;
    if (at.right > paper.right + 1 || at.bottom > paper.bottom + 1 || at.top < paper.top - 1) faults.add('a row is cut off');
    for (const name of ['.word', '.chordname', '.fret']) {
      const all = boxes(row, name);
      if (all.some(({ box }) => box.left < paper.left - 1 || box.right > innerWidth)) faults.add(`${name} is cut off`);
      if (all.some(({ box, group }) => box.right > group.querySelector('.paper').getBoundingClientRect().right + 12)) faults.add(`${name} reaches into the next bar`);
      if (name !== '.fret') all.sort((a, b) => a.box.left - b.box.left).forEach(({ box }, i) => { if (i && box.left < all[i - 1].box.right - 0.5) faults.add(`two of ${name} touch`); });
      // "Am Em" with less than a quarter of a letter between them reads like one name. On pause the whole page is drawn smaller.
      if (name === '.chordname') all.forEach(({ el, box, group }, i) => { if (i && group === all[i - 1].group && box.left < all[i - 1].box.right + (size(el) * el.getScreenCTM().a) / 4) faults.add(`${all[i - 1].el.textContent} and ${el.textContent} stand close together`); });
      if (least && all.some(({ el }) => size(el) < least[name] - 0.1)) faults.add(`${name} in ${Math.min(...all.map(({ el }) => size(el)))} px`);
    }
    for (const bar of row.matches('.bp-chords') ? row.querySelectorAll('.bar') : []) {
      const inside = bar.getBoundingClientRect();
      // The boxes of the names and pictures. The letters themselves have empty space below them.
      const parts = [...bar.querySelectorAll('.bp-chord')].map((el) => { const all = [...el.children].map((child) => child.getBoundingClientRect()); return { left: Math.min(...all.map((b) => b.left)), right: Math.max(...all.map((b) => b.right)), top: Math.min(...all.map((b) => b.top)), bottom: Math.max(...all.map((b) => b.bottom)) }; });
      const number = bar.querySelector('.barnum');
      if (parts.some((p) => p.right > inside.right + 1 || p.bottom > inside.bottom + 1 || p.top < inside.top - 1)) faults.add('a chord sticks out of its bar');
      if (parts.some((p, i) => i > 0 && p.left < parts[i - 1].right - 1)) faults.add('two chords touch');
      const name = bar.querySelector('.chordbig');
      if (number && name && number.getBoundingClientRect().bottom > name.getBoundingClientRect().top + 3) faults.add('a chord lies on the number of its bar');
      if (size(bar.querySelector('.chordbig') ?? bar) < 32) faults.add('a chord name is small');
    }
  }
  // What is drawn in one row of notes ends above what is drawn in the next. The box of a text has empty space above and below its letters.
  let end = -Infinity;
  for (const slot of document.querySelectorAll('.bp-slot')) {
    const parts = [...slot.querySelectorAll('.staves :is(.abcjs-staff, .abcjs-notehead, .abcjs-chord, .abcjs-annotation, .abcjs-lyric)')].map((el) => { const box = el.getBoundingClientRect(); const air = el.matches('text') || el.querySelector('tspan') ? box.height * 0.2 : 0; return { top: box.top + air, bottom: box.bottom - air, height: box.height }; }).filter(({ height }) => height);
    if (!parts.length) continue;
    if (Math.min(...parts.map(({ top }) => top)) < end - 1) faults.add('rows of notes lie on each other');
    end = Math.max(...parts.map(({ bottom }) => bottom));
  }
  // The number of a row of notes ends above the tip of the clef, which is in its middle. The digits end a little above their line.
  for (const staves of document.querySelectorAll('.bp-slot .staves')) {
    const [number, clef] = ['.bp-number', '.abcjs-clef'].map((name) => staves.querySelector(name).getBoundingClientRect());
    if (number.bottom - 0.14 * number.height > clef.top + 0.5 && number.right > clef.left + 0.42 * clef.width) faults.add('a number lies on the clef');
    if (number.top + 0.12 * number.height < 0) faults.add('a number is cut off');
  }
  const paused = document.querySelector('.bp-stage.off');
  const scaled = paused ? Number(paused.style.getPropertyValue('--share')) : 1;
  for (const el of document.querySelectorAll('.bp-number, .bp-chords .barnum')) if (size(el) * scaled < 19.9) faults.add(`the number of a bar in ${size(el) * scaled} px`);
  return [...faults];
}

module.exports = async (part) => {
  const { ok, newPage } = part;

  /** A page with the clock in our hand, and what one does at the stand. The fingers are put away, so that the page of music has
   * all the room. With them it is looked at in the part "fingers". */
  async function stand() {
    // Without the slides and fades, which would run by the real clock.
    const opened = await newPage({ tablet: true, reducedMotion: 'reduce' });
    const { page } = opened;
    await page.clock.install({ time: new Date('2027-04-05T18:00:00') });
    await page.addInitScript(writtenSound);
    await page.goto(part.site.url);
    await page.evaluate((song) => new Promise((done, fail) => {
      localStorage.setItem('guitair.lessons', JSON.stringify({ v: 1, start: 'found' }));
      localStorage.setItem('guitair.hands.guitar', 'off');
      const request = indexedDB.open('guitair', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('songs', { keyPath: 'id' });
      request.onerror = fail;
      request.onsuccess = () => {
        const work = request.result.transaction('songs', 'readwrite');
        work.objectStore('songs').put(song);
        work.oncomplete = () => { request.result.close(); done(); };
      };
    }), own);
    await page.reload();
    const go = (ms) => page.clock.runFor(ms);
    await go(300);
    const at = {
      ...opened,
      go,
      /** Opens a song from the list. */
      song: async (id) => {
        if (await page.locator('.bp-stage').count()) { await page.click('[data-do=leave]'); await go(400); }
        if (!(await page.locator('.bp-list:visible').count())) { await page.click('[data-do=songs]:visible'); await go(200); }
        await page.evaluate((song) => document.querySelector(`.bp-list [data-song="${song}"]`).click(), id);
        await go(700);
      },
      play: async () => { await page.click('.bp-desk [data-do=play]'); await go(60); },
      /** A tap on the music. */
      tap: async () => { await page.touchscreen.tap(500, 300); await go(60); },
      tool: (name) => page.click(`.bp-tool:has-text("${name}")`),
      bar: () => page.evaluate(() => Number((/\d+/.exec(document.querySelector('.bar.here')?.getAttribute('aria-label') ?? '') ?? [0])[0])),
      playing: () => page.evaluate(() => document.querySelector('.bp-stage, .bp-full').dataset.playing === 'true'),
      ended: () => page.locator('.bp-strip.ended').count().then(Boolean),
      /** Runs until this is so, for at most so many seconds. */
      until: async (test, seconds = 60, step = 100) => { for (let ms = 0; ms < seconds * 1000; ms += step) { if (await test()) return true; await go(step); } return false; },
      begun: () => at.until(() => page.evaluate(() => !!document.querySelector('.bp-stage.on, .bp-full.on') && !document.querySelector('.count-in'))),
      upTo: (bar) => at.until(async () => !(await page.locator('.count-in').count()) && (await at.bar()) === bar),
      /** What is still going to sound, and when the last thing sounded. */
      sounds: () => page.evaluate(() => {
        const heard = window.__sounds.filter((s) => s.end > s.at);
        return { coming: heard.filter((s) => s.at > window.__now() + 0.03).length, last: Math.max(...heard.map((s) => s.at)), now: window.__now(), all: heard.length };
      }),
    };
    return at;
  }

  /** Playing, the end, the tools, the pedal and the full screen. */
  async function playing() {
    const s = await stand();
    const { page, go } = s;
    await s.song('jb');
    ok(await page.locator('.bp-row').count() === 3 && !(await s.playing()), 'From the list a song lies still, three rows of it');
    await s.play();
    ok(await page.locator('.count-in').count() === 1 && await page.getByText('A tap anywhere pauses.').isVisible(), 'It counts in, and says how to pause');
    await s.upTo(2);
    await go(100);
    await s.tap();
    ok(!(await s.playing()) && await s.bar() === 2 && (await s.sounds()).coming === 0, 'A tap pauses, and nothing sounds any more');
    await page.touchscreen.tap(1250, 960);
    await go(100);
    ok(!(await s.playing()), 'A second quick tap does not press what has just appeared');
    await go(800);
    await s.play();
    await s.begun();
    ok(await s.bar() === 2, 'It goes on at the marked bar');

    // The rows turn: the bars after this one are always there, and the row that plays never moves.
    await page.keyboard.press('Space');
    await go(800);
    await page.locator('.bar[aria-label="Bar 4"]').click();
    await s.play();
    await s.begun();
    const missing = [];
    const places = {};
    while (await s.playing()) {
      const { bar, shown, y } = await page.evaluate(() => {
        const here = document.querySelector('.bar.here');
        const rows = [...document.querySelectorAll('.bp-slot:not(.gone) .bar')].map((el) => Number(/\d+/.exec(el.getAttribute('aria-label') ?? '0')[0]));
        return { bar: Number(/\d+/.exec(here?.getAttribute('aria-label') ?? '0')[0]), shown: rows, y: Math.round(here?.closest('.bp-slot')?.getBoundingClientRect().top ?? -1) };
      });
      if (bar) {
        for (const next of [bar + 1, bar + 2]) if (next <= 16 && !shown.includes(next)) missing.push(`${next} at ${bar}`);
        (places[bar] ??= new Set()).add(y);
      }
      await go(300);
    }
    ok(!missing.length && Object.values(places).every((y) => y.size === 1), 'The next bars are always on the page, and the row that plays stands still', missing.join(', '));
    ok(await s.ended(), 'At the end it stops by itself');
    const after = await s.sounds();
    ok(after.coming === 0, 'Nothing sounds after the end');
    await go(800);
    ok(/^Next song\s+\S/.test(await page.locator('[data-do=next]').innerText()), 'The brass button names the next song');
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height });
      await go(100);
      const wide = await page.locator('.bp-strip button').evaluateAll((all) => all.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.innerText));
      ok(!wide.length && !(await s.layoutFaults()).length, `The end fits at ${width}x${height}`, [...wide, ...await s.layoutFaults()].join(', '));
    }
    await page.setViewportSize({ width: 1376, height: 1032 });
    await go(100);
    await page.click('[data-do=again]');
    await go(60);
    ok(await s.playing() && await s.bar() === 1, 'Again starts at bar 1');

    // A tap in the last moment is the end, not a pause.
    await go(300);
    await s.tap();
    await go(800);
    await page.locator('.bp-bars button').nth(15).click();
    await s.play();
    await s.begun();
    await go(4 * 60000 / 96 + 60);
    await s.tap();
    await go(1000);
    ok(await s.ended(), 'A tap after the last beat does not turn the end into a pause');
    await page.click('[data-do=next]');
    await go(800);
    ok(await page.locator('.bp-what').innerText() !== 'Jingle Bells' && await page.locator('.bp-go').innerText() === 'Play', 'The next song lies on the stand');

    // --- the second half of a double tap ---
    /** The second tap comes at the same place, as soon as the first one has changed the page. */
    const twice = async (name, changed) => {
      await page.locator(name).evaluate((el) => el.scrollIntoView({ block: 'center' }));
      const { x, y, width, height } = await page.locator(name).boundingBox();
      for (let i = 0; i < 2; i++) { await page.touchscreen.tap(x + Math.min(200, width / 2), y + height / 2); await s.until(() => page.locator(changed).count(), 3, 20); }
      await go(60);
    };
    await twice('[data-do=leave]', '.bp-list:visible');
    await go(700);
    ok(!(await page.locator('.bp-stage').count()), 'A double tap on Leave opens no other song');
    await twice('.bp-list [data-song=jb]', '.bp-stage');
    await go(700);
    ok(await s.bar() === 1 && !(await page.locator('.bp-facts').count()), 'A double tap in the list opens the song and touches nothing on it', `bar ${await s.bar()}`);
    await twice('.bp-desk [data-do=play]', '.bp-stage.on');
    ok(await s.playing(), 'A double tap on Play does not pause');
    await go(300);
    await s.tap();
    ok(!(await s.playing()), 'A tap that comes a little later does');
    await go(800);

    // --- a hand that hits the page ---
    await s.play();
    await s.begun();
    const hand = await page.context().newCDPSession(page);
    const finger = (type, ...points) => hand.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
    await finger('touchStart', [500, 300], [620, 340]);
    for (let i = 1; i < 6; i++) await finger('touchMove', [500, 300 + 20 * i], [620, 340 + 20 * i]);
    await finger('touchEnd');
    await go(60);
    ok(!(await s.playing()), 'Two fingers that slip over the page pause as well');
    await go(800);

    // --- a part that goes round ---
    await s.song('jb');
    await s.tool('Repeat');
    await page.click('.bp-choice button:has-text("5–8")');
    await page.click('.bp-tool.back');
    await page.locator('.bar[aria-label="Bar 6"]').click();
    for (let i = 0; i < 12; i++) await page.click('[aria-label=Faster]');
    await s.play();
    ok(await s.bar() === 6, 'In a part that repeats it starts at the bar that was tapped');
    const order = [];
    await s.begun();
    for (let i = 0; i < 60 && order.length < 6; i++) { const bar = await s.bar(); if (order.at(-1) !== bar) order.push(bar); await go(250); }
    ok(order.join(' ') === '6 7 8 5 6 7', 'Then it goes round', order.join(' '));
    await s.tap();
    await go(800);

    await s.song('jb');
    await s.tool('Repeat');
    ok(await page.locator('.bp-choice button:has-text("5–8")').getAttribute('aria-pressed') === 'true', 'The song remembers the part');
    await page.click('.bp-choice button:has-text("Off")');
    await page.click('.bp-tool.back');

    // --- the pedal ---
    await page.keyboard.press('PageDown');
    await go(60);
    ok(await s.playing(), 'The pedal starts the music');
    await s.upTo(6);
    await page.keyboard.press('PageUp');
    await go(60);
    ok(await s.playing() && await s.bar() === 5, 'Back is the start of the row', `bar ${await s.bar()}`);
    await go(60);
    await page.keyboard.press('ArrowLeft');
    await go(60);
    ok(await s.bar() === 1, 'And once more the row before it', `bar ${await s.bar()}`);
    await page.keyboard.press('Enter');
    await go(60);
    ok(!(await s.playing()), 'Forward pauses while it plays');
    await go(800);

    // --- the size of the music ---
    const inView = () => page.locator('.bp-slot .bar').count();
    const press = async (name) => { while (await page.locator(`[data-do=${name}]:enabled`).count()) { await page.click(`[data-do=${name}]`); await go(60); steps.push(await inView()); } };
    const steps = [];
    await s.song('sn');
    steps.push(await inView());
    await press('smaller');
    ok(steps.length > 2 && steps.every((n, i) => !i || n > steps[i - 1]) && steps.at(-1) === 24, 'Every tap on the small note shows more bars, at last the whole song', steps.join(' '));
    await s.play();
    await s.begun();
    ok(await inView() === 24, 'It stays so while it plays');
    await s.tap();
    await go(800);
    await s.song('jb');
    ok(await inView() === 16 && await page.locator('[data-do=smaller]').isDisabled(), 'The next song has the same size');
    await page.reload();
    await go(300);
    await s.song('sn');
    ok(await inView() === 24, 'Also when the app is opened again');
    await press('larger');
    ok(await inView() === steps[0] && await page.locator('[data-do=larger]').isDisabled(), 'The large note leads back', steps.join(' '));
    await s.song('jb');

    // --- the full screen ---
    await page.click('[data-do=full]');
    await go(300);
    ok(await page.locator('.bp-full .bar').count() === 16, 'The full screen shows the whole song');
    await page.click('[data-do=size]');
    await go(300);
    const pages = await page.locator('.bp-margin .of').innerText();
    await page.keyboard.press('PageDown');
    await go(300);
    ok(/^Page 1 of/.test(pages) && /^Page 2 of/.test(await page.locator('.bp-margin .of').innerText()), 'Larger has more pages, and the pedal turns them', pages);
    await page.keyboard.press('Escape');
    await go(300);
    ok(await page.locator('.bp-stage').count() === 1, 'Escape leads back');
    const [ends, tools] = await page.evaluate(() => [document.querySelector('.bp-paper').getBoundingClientRect().bottom, document.querySelector('.bp-desk').getBoundingClientRect().top]);
    ok(ends <= tools, 'And the music makes room for the tools again', `${ends} ${tools}`);
    ok((await s.nameless()) === 0, 'Every button has a name');

    // --- the screen ---
    const awake = () => page.evaluate(() => window.__screenOn);
    ok(await awake() === 1, 'With a song on the stand the screen stays on');
    await page.clock.fastForward(31 * 60000);
    await go(100);
    ok(await awake() === 0, 'It may go dark when nobody has touched it for half an hour');
    await s.tap();
    ok(await awake() === 1, 'And stays on again after a touch');
    await page.click('[data-do=leave]');
    await go(300);
    ok(await awake() === 0, 'Without a song it dims as usual');
    await page.context().close();
  }

  /** What sounds is what is lit, the count-in in every time, the app put away, and the end of a song that goes round. */
  async function sounding() {
    const s = await stand();
    const { page, go } = s;
    for (const [id, beats, level] of [['jb', 4], ['sn', 3], ['hr', 6], ['cr', 4, 5]]) {
      await s.song(id);
      if (level) { await s.tool('Level'); await page.click(`.bp-choice button:has-text("${level}")`); await page.click('.bp-tool.back'); }
      await page.evaluate(() => {
        window.__sounds.length = 0;
        window.__lit = [];
        window.__watch?.disconnect();
        let before = new Set();
        window.__watch = new MutationObserver(() => {
          const now = new Set(document.querySelectorAll('.note.lit, .arrow.lit'));
          if ([...now].some((el) => !before.has(el))) window.__lit.push(window.__now());
          before = now;
        });
        window.__watch.observe(document.querySelector('.bp-paper'), { subtree: true, attributes: true, childList: true });
      });
      await s.play();
      const numbers = await page.locator('.count-in').innerText();
      await s.begun();
      await go(4500);
      const { late, starts, clicks } = await page.evaluate(() => {
        const heard = window.__sounds.filter((x) => x.at < window.__now() - 0.1);
        const strings = heard.filter((x) => x.kind === 'string').map((x) => x.at).sort((a, b) => a - b);
        // The strings of one strum are one sound.
        const first = strings.filter((at, i) => !i || at - strings[i - 1] > 0.05);
        return { starts: first.length, clicks: heard.filter((x) => x.kind === 'click').length, late: first.map((at) => Math.min(...window.__lit.map((lit) => Math.abs(lit - at)))).filter((off) => off > 0.07) };
      });
      ok(numbers.replace(/\D/g, '') === '123456'.slice(0, beats) && clicks > 0 && clicks % beats === 0, `${id} counts in whole bars of ${beats}`, `${numbers} ${clicks}`);
      ok(starts > 3 && late.length === 0, `${id}: every note and strum is lit when it sounds`, `${late.length} of ${starts}`);
      await s.tap();
      await go(800);
    }

    // --- the app is put away ---
    await s.play();
    await s.begun();
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await go(100);
    ok(!(await s.playing()) && (await s.sounds()).coming === 0 && await page.locator('.bp-desk [data-do=play]').isVisible(), 'When the app is put away the music pauses');
    await page.evaluate(() => { delete document.hidden; window.__before = window.__context; });
    await go(800);
    await s.play();
    await s.begun();
    ok(await page.evaluate(() => window.__context !== window.__before), 'And after that it plays with a new sound, because the old one may be stuck');
    await page.evaluate(() => { window.__context.state = 'interrupted'; window.__context.onstatechange(); });
    await go(100);
    ok(!(await s.playing()), 'It also pauses when a call takes the sound');
    await go(800);
    await s.play();
    await go(2500);
    ok(await page.locator('.bp-desk [data-do=play]').isVisible(), 'Play during the call: the buttons are back as soon as it is clear that no sound comes');
    await page.evaluate(() => { window.__context.state = 'running'; });
    await go(800);

    // --- a short song goes round for three minutes ---
    await s.song('sb');
    ok(await page.locator('.bp-side.next').isVisible(), 'A song that goes round offers the next one on every pause');
    await s.play();
    ok(await s.until(s.ended, 60, 500), 'It ends by itself with the round in which three minutes are over');
    const { coming, last, now } = await s.sounds();
    ok(coming === 0 && now - last < 3.5, 'The last round is played to its end, and nothing after it', `${coming} ${now - last}`);
    await go(800);

    // --- the shapes stay on ---
    await s.song('cr');
    await s.tool('Fingers');
    await s.play();
    await go(300);
    ok(await page.locator('.bp-chords .chordbox').count() >= 8, 'The shapes of the chords can stay on while a long song plays');
    await s.tap();
    await go(800);
    await s.tool('Fingers');
    await s.play();
    await go(300);
    ok(await page.locator('.bp-chords .chordbox').count() === 0, 'And go away again');
    await s.tap();
    await go(800);

    // --- about ---
    await page.click('[data-do=about]');
    const about = await page.locator('.bp-facts').innerText();
    const { record } = library.songs.find((song) => song.id === 'cr');
    ok(about.includes(record.by) && about.includes('Too low to sing?') && await page.locator('.bp-facts li').count() === 5, 'About names the record, the capo and what the levels mean');
    await page.click('[aria-label="Capo higher"]');
    ok(await page.getByText('capo on fret 1').isVisible(), 'The capo is said beside the title');
    ok((await s.layoutFaults()).length === 0, 'About can be read and tapped', (await s.layoutFaults()).join(', '));
    await s.song('my-1');
    await page.click('[data-do=about]');
    ok(await page.locator('.bp-facts').getByText('smudged').isVisible() && await page.getByText('The last line was cut off.').isVisible(), 'For an own song it says what was hard to read');
    await page.locator('.bp-facts').getByText('smudged').click();
    ok(await s.bar() === 3, 'A tap leads to that bar');
    await page.click('[data-do=about]');
    await page.click('[data-do=delete]');
    ok(await page.locator('.bp-stage').count() === 1, 'Deleting asks first');
    await page.click('[data-do=delete-now]');
    await go(500);
    ok(await s.until(async () => !(await page.locator('.bp-stage').count()) && !(await page.locator('.bp-list [data-song=my-1]').count()), 3), 'Then the song is gone');
    await page.context().close();
  }

  /** The tools have room for every name of a level. */
  async function names() {
    const s = await stand();
    const { page } = s;
    const faults = [];
    for (const id of ['jb', 'hr']) {
      await s.song(id);
      for (const view of ['Tab', 'Chords']) {
        await page.locator('.bp-two button', { hasText: view }).click();
        await s.tool('Level');
        const levels = await page.locator('.bp-choice button:not(.back)').count();
        for (let i = 0; i < levels; i++) {
          await page.locator('.bp-choice button:not(.back)').nth(i).click();
          await page.click('.bp-tool.back');
          faults.push(...(await s.layoutFaults()).map((fault) => `${id}, ${view}, level ${i + 1}: ${fault}`));
          await s.tool('Level');
        }
        await page.click('.bp-tool.back');
      }
    }
    ok(!faults.length, 'Every level has room for its name beside the other tools', faults.join('; '));
    await page.context().close();
  }

  /** Every song in every view, on every screen and in every size: its first page and its last one. */
  async function pages(songs) {
    const s = await stand();
    const { page, go } = s;
    const faults = [];
    let slow = 0;
    const look = async (where, least) => {
      const found = await page.evaluate(pageFaults, least);
      if (found.length) faults.push(`${where}: ${found.join(', ')}`);
    };
    for (const { id } of songs) {
      const took = Date.now();
      await s.song(id);
      slow = Math.max(slow, Date.now() - took);
      const views = await page.locator('.bp-two button').count() || 1;
      for (let view = 0; view < views; view++) {
        if (view) await page.locator('.bp-two button[aria-pressed=false]').click();
        for (const [width, height] of SIZES) {
          await page.setViewportSize({ width, height });
          await go(100);
          const where = `${id} ${width}x${height}${view ? ' chords' : ''}`;
          for (const end of [false, true]) {
            await page.locator('.bp-bars button').nth(end ? -1 : 0).click();
            await look(where, { '.word': 24, '.chordname': 32, '.fret': 25 });
          }
          if (height === 1032) continue;
          let step = 0;
          for (; await page.locator('[data-do=smaller]:enabled').count(); step++) {
            await page.click('[data-do=smaller]');
            await go(20);
            await look(`${where}, ${step + 1} smaller`, { '.word': 16, '.chordname': 25, '.fret': 14.8 });
          }
          const missing = await page.evaluate(() => document.querySelectorAll('.bp-bars button').length - document.querySelectorAll('.bp-slot .bar:not([aria-label="Bar 0"])').length);
          if (missing > 0) faults.push(`${where}: ${missing} bars are not in view in the smallest size`);
          for (; step; step--) await page.click('[data-do=larger]');
          await go(20);
        }
        for (const [width, height] of SIZES) {
          await page.setViewportSize({ width, height });
          await page.click('[data-do=full]');
          await go(60);
          await look(`${id} ${width}x${height}${view ? ' chords' : ''}, full screen`);
          await page.keyboard.press('Escape');
          await go(60);
        }
        // With the fingers: the neck below a tab, the shapes below the names of the chords. Then a page holds fewer bars, but two
        // rows at least. A short song from chords has its shapes anyway and no switch, except where the page is upright.
        const fingers = page.locator('[data-do=fingers]:visible');
        if (!(await fingers.count())) continue;
        await fingers.click();
        for (const [width, height] of SIZES) {
          await page.setViewportSize({ width, height });
          await go(100);
          const where = `${id} ${width}x${height}${view ? ' chords' : ''}, fingers`;
          for (const end of [false, true]) {
            await page.locator('.bp-bars button').nth(end ? -1 : 0).click();
            await look(where, { '.word': 24, '.chordname': 32, '.fret': 20.4 });
          }
          const { there, rows, all } = await page.evaluate(() => ({ there: document.querySelectorAll('.bp-below .neck, .bp-chords .chordbox').length, rows: document.querySelectorAll('.bp-slot').length, all: document.querySelectorAll('.bp-bars button').length === document.querySelectorAll('.bp-slot .bar:not([aria-label="Bar 0"])').length }));
          if (!there || (rows < 2 && !all)) faults.push(`${where}: ${there ? `${rows} row` : 'they are not there'}`);
          if (height === 1032) continue;
          let step = 0;
          for (; await page.locator('[data-do=smaller]:enabled').count(); step++) { await page.click('[data-do=smaller]'); await go(20); }
          if (step) await look(`${where}, ${step} smaller`, { '.word': 15, '.chordname': 24, '.fret': 14.2 });
          for (; step; step--) await page.click('[data-do=larger]');
          await go(20);
        }
        await fingers.click();
      }
      if (id === library.songs[0].id) ok((await s.layoutFaults()).length === 0, 'The tools fit upright', (await s.layoutFaults()).join(', '));
    }
    ok(faults.length === 0, `${songs.length} songs fit on three screens and in every size, with nothing on top of another, in the smallest size as a whole, in the full screen, and with the fingers`, faults.join('; '));
    ok(slow < 1500, 'Every song opens quickly', `${slow} ms`);
    await page.context().close();
  }

  const half = Math.ceil(library.songs.length / 2);
  await Promise.all([playing(), sounding().then(names), pages(library.songs.slice(0, half)), pages(library.songs.slice(half))]);
};
module.exports.pageFaults = pageFaults;
