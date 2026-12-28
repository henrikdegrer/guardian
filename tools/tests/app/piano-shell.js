// The piano beside the guitar: the switch and what is stored for each of them, the first evening, whole sessions, the road,
// the list of songs and the backup. The clock of the page is turned forward, so nothing here waits for music.
// Pictures of every page: SHOTS=<folder> node tools/tests/app.js piano-shell   (LOOK=light for the light colours)
// Whole sessions from many places of the road: node tools/tests/lessons.mjs --keep <folder> writes starting points, then
//   SEEDS=<folder>-piano node tools/tests/app.js piano-shell, with ONLY=01,02 for the first two steps and SIZE=1376x940.
const fs = require('fs');
const path = require('path');
const { KEY, brassy, signsIn, answerTicks } = require('./kit');

const app = path.resolve(__dirname, '../../../app/src');
const STEPS = [1, 2, 3, 4].flatMap((n) => [...fs.readFileSync(`${app}/lessons/piano/part${n}.ts`, 'utf8').matchAll(/^ {4}id: '([^']+)'/gm)].map(([, id]) => id));
const SONGS = JSON.parse(fs.readFileSync(`${app}/piano/data/songs.json`, 'utf8'));
const songOf = (id) => SONGS.find((song) => song.id === id);
const at = (id) => STEPS.indexOf(id);
const DAY = 86_400_000;
const SPRING = +new Date('2027-04-08T18:00:00');
const WINTER = +new Date('2027-12-09T18:00:00');
const SIZES = [[1376, 1032], [1376, 892]];
// Upright: as an app from the Home Screen, and in a browser with its bars.
const UPRIGHT = [[1032, 1376], [1032, 1238]];
// The smaller iPad on its side. Its page is so low that a step with many songs may be a little higher than the page.
const SMALL = [1194, 834];
/** Words that belong to the other instrument. */
const GUITAR = /\b(guitar|strings?|frets?|strum\w*|pick|capo|neck|tab|tune the|chord box\w*)\b/i;

/** The first day of every step that is finished, as the app itself keeps it, so that a state can be compared as a whole. */
const firstsOf = (done) => ({ changes: {}, tempos: {}, songs: {}, steps: Object.fromEntries(Object.entries(done).map(([id, { at }]) => [id, at])), many: {} });
/** Someone who has finished the first `n` steps and has begun the next one. */
function player(n, now, { cards = {} } = {}) {
  const before = STEPS.slice(0, n);
  const done = Object.fromEntries(before.map((id, i) => [id, { at: now - (n - i) * 3600_000, how: 'lesson' }]));
  return {
    done, firsts: firstsOf(done),
    cards: { ...Object.fromEntries(before.map((id) => [id, 9])), ...cards },
    sessions: [2, 1].map((ago) => ({ at: now - ago * DAY, step: STEPS[n] ?? '', minutes: 15, long: true })), start: 'nothing',
  };
}
/** A song from a sheet for both hands, as it is stored. */
const ownPiano = (id, title) => ({ ...songOf('oj'), id, title, shelf: 'mine', stage: 5, tempo: 96, learn: 60, addedAt: 5, left: songOf('oj').chords.map(() => [{ keys: [48], beats: 4 }]), pickupLeft: [] });
const ownGuitar = (id, title) => ({ id, title, meta: 'Nobody · 4/4', shelf: 'mine', beats: 4, tempo: 90, strum: 'D-DU-UDU', chords: ['G', 'C', 'D', 'G'], pick: [], tab: [], imported: true, addedAt: 1 });
const guitarist = { done: { 'sit-and-tune': { at: SPRING - 3600_000, how: 'lesson' } }, cards: { 'sit-and-tune': 9 }, sessions: [{ at: SPRING - DAY, step: 'sit-and-tune', minutes: 20, long: true }], start: 'nothing' };

// Only the clock of the sound is needed. It follows the clock of the page.
function fakeSound() {
  const node = () => new Proxy(function () {}, { get: (t, k) => (k in t ? t[k] : k === Symbol.toPrimitive ? () => 0 : (t[k] = k === 'connect' ? (x) => x : node())), apply: () => undefined, set: (t, k, v) => ((t[k] = v), true) });
  const born = performance.now();
  const buffer = (length) => { const data = new Float32Array(length).fill(0.1); return { getChannelData: () => data, length, duration: 1, sampleRate: 8000 }; };
  window.AudioContext = class {
    state = 'running'; sampleRate = 8000; destination = node(); outputLatency = 0; baseLatency = 0;
    get currentTime() { return (performance.now() - born) / 1000; }
    resume() { return Promise.resolve(); }
    decodeAudioData() { return Promise.resolve(buffer(4000)); }
    createGain() { return node(); } createOscillator() { return node(); } createBufferSource() { return node(); } createDynamicsCompressor() { return node(); }
    createBuffer(c, length) { return buffer(length); }
  };
}

module.exports = async ({ ok, newPage, site }) => {
  ok(STEPS.length > 0, 'The road of the piano has steps');
  if (!STEPS.length) return;

  /** Opens the app at a moment, with what the device has stored. */
  async function openAt(now, { stored = {}, songs = [], instrument = 'piano', size = SIZES[0] } = {}) {
    const tools = await newPage({ viewport: { width: size[0], height: size[1] } });
    const { page, context } = tools;
    page.setDefaultTimeout(6000);
    await page.clock.install({ time: now });
    await page.addInitScript(fakeSound);
    await page.addInitScript((all) => {
      if (sessionStorage.filled) return;
      sessionStorage.filled = '1';
      for (const [key, value] of Object.entries(all)) localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
    }, { ...(instrument ? { 'guitair.instrument': instrument } : {}), 'guitair.look': process.env.LOOK || 'dark', ...stored });
    await page.goto(site.url);
    if (songs.length) {
      await page.locator('.bp-top').first().waitFor();
      await page.evaluate((list) => new Promise((resolve, reject) => {
        const opening = indexedDB.open('guitair', 1);
        opening.onupgradeneeded = () => opening.result.createObjectStore('songs', { keyPath: 'id' });
        opening.onerror = reject;
        opening.onsuccess = () => {
          const tx = opening.result.transaction('songs', 'readwrite');
          list.forEach((song) => tx.objectStore('songs').put(song));
          tx.oncomplete = () => { opening.result.close(); resolve(); };
        };
      }), songs);
      await page.reload();
    }
    await page.locator('.bp-top:visible').waitFor();
    await page.evaluate(() => document.fonts.ready);
    return {
      ...tools,
      text: (selector) => page.locator(selector).first().innerText().then((t) => t.replace(/\s+/g, ' ').trim()),
      // "Show my place" asks about the new ticks first, and here whoever ticks something knows it.
      tap: async (selector) => { await page.locator(`${selector}:visible`).first().click(); await page.clock.runFor(700); if (selector === '[data-do=show]') await answerTicks(page); },
      switchTo: async (id) => { await page.locator(`.bp-top:visible [data-instrument=${id}]`).click(); await page.clock.runFor(700); },
      /** Everything the app has stored, but not the look and the choice itself. */
      stored: () => page.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([key]) => key.startsWith('guitair.') && !/look|instrument$/.test(key)))),
      close: () => context.close(),
    };
  }
  const said = (page) => page.evaluate(() => [...document.querySelectorAll('main:not([hidden])')].map((el) => { const copy = el.cloneNode(true); copy.querySelectorAll('.bp-switch').forEach((one) => one.remove()); return copy.textContent; }).join(' '));
  const wordsOf = async (page) => (await said(page)).match(GUITAR)?.[0] ?? '';

  // ---------- the switch ----------

  async function bothSides() {
    const played = { sb: { at: SPRING - DAY, times: 3, tempo: 90 } };
    const { page, text, tap, switchTo, stored, goTo, shot, close } = await openAt(SPRING, { instrument: '', stored: { 'guitair.lessons': guitarist, 'guitair.played': played } });
    ok(await page.locator('.bp-switch:visible [data-instrument=guitar][aria-pressed=true]').count() === 1 && /Step 2 of/.test(await text('.bp-card')), 'Without a choice it is the guitar, as before', await text('.bp-card'));
    const size = await page.locator('.bp-switch button').first().boundingBox();
    ok(size.height >= 56, 'The switch is large enough for a finger', `${size.height}`);
    const before = await stored();
    ok(Object.keys(before).every((key) => !/piano/.test(key)), 'Nothing of the piano is stored yet', Object.keys(before).join());
    await goTo('road');
    const strings = await text('.bp-about');
    await switchTo('piano');
    ok(/Step 1, you are here/.test(await text('.bp-about')) && (await text('.bp-about')) !== strings, 'The switch shows the same place of the other instrument', await text('.bp-about'));
    await goTo('home');
    ok((await text('h1')) === 'Where do you begin?', 'The piano begins with its own first screen');
    await tap('[data-do=new]');
    await tap('[data-do=main]');
    await tap('[data-do=leave]');
    const after = await stored();
    ok(Object.entries(before).every(([key, value]) => after[key] === value) && !('guitair.session' in after), 'What is stored for the guitar stays as it is', JSON.stringify(after).slice(0, 200));
    ok('guitair.lessons.piano' in after && 'guitair.session.piano' in after, 'The piano has names of its own', Object.keys(after).join());
    await goTo('songs');
    await tap('[data-song=jb]');
    await tap('[data-do=play]');
    await page.locator('.bp-stage[data-playing=true]').waitFor();
    await page.clock.runFor(9000);
    await page.locator('.bp-stage').click({ position: { x: 600, y: 300 } });
    await page.clock.runFor(900);
    await tap('[data-do=leave]');
    const later = await stored();
    ok(later['guitair.played'] === before['guitair.played'] && JSON.parse(later['guitair.played.piano']).jb.times === 1, 'How often a song was played counts for one instrument', later['guitair.played.piano']);
    await page.reload();
    ok(await page.locator('.bp-switch:visible [data-instrument=piano][aria-pressed=true]').waitFor().then(() => true, () => false), 'The choice stays when the app starts again');
    ok(/^Go on: /.test(await text('.bp-begin [data-do=start]').catch(() => '')) || /Where do you begin/.test(await text('h1')), 'So does the session that was left', await text('main'));
    await goTo('road');
    await tap(`[data-step=${STEPS[3]}]`);
    await tap('[data-do=pick]');
    ok(/Step 4, you are here/.test(await text('.bp-about')) && 'guitair.picked.piano' in (await stored()) && !('guitair.picked' in (await stored())), 'A step that was picked is kept for the piano', Object.keys(await stored()).join());
    await switchTo('guitar');
    ok((await text('.bp-about')) === strings, 'Back at the guitar everything is where it was', await text('.bp-about'));
    await shot('piano-switch.png');
    await close();
  }

  /** A sheet is read while the player goes to the other instrument. */
  async function reading() {
    const { page, claude, switchTo, goTo, mark, text, stored, tap, useKey, close } = await openAt(SPRING, { instrument: 'guitar' });
    await useKey();
    const dot = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
    await goTo('add');
    claude.hold();
    await page.getByLabel('Choose files').first().setInputFiles({ name: 'sheet.png', mimeType: 'image/png', buffer: dot });
    await page.getByRole('button', { name: 'Piano', exact: true }).click();
    await page.getByRole('button', { name: 'Read with Claude' }).click();
    await switchTo('piano');
    ok(/Claude is reading/.test(await text('.import')), 'The page for a new song goes on reading when the instrument changes', await text('.import'));
    await goTo('home');
    await switchTo('guitar');
    ok((await mark()) === 'Claude is reading', 'The sign for it stands in the bar of both');
    claude.release('piano');
    await page.getByLabel('Claude has read your song').first().waitFor();
    await goTo('add');
    await page.getByRole('button', { name: /^Save/ }).click();
    await page.locator('.bp-stage').waitFor();
    await page.clock.runFor(700);
    ok(/Two Hands/.test(await text('.bp-what')) && /Level 5/.test(await text('.bp-tools')), 'Saved for the piano, it opens there as it is printed', await text('.bp-tools'));
    ok((await text('[data-do=fix]')) === 'Practise bar 1', 'A bar of it can be practised, and the button does not promise to repair it', await text('[data-do=fix]'));
    await tap('[data-do=leave]');
    ok((await text('.bp-list h2')) === 'Your own songs' && /as printed/.test(await text('.bp-list li')), 'And stands first in the list of the piano', await text('.bp-list'));
    ok(!(await stored())['guitair.played'], 'The guitar knows nothing of it');
    await switchTo('guitar');
    ok(!(await page.locator('.bp-list em').count()), 'In the list of the guitar it does not stand');

    const reader = () => page.locator('.im-ask [aria-pressed=true]').innerText();
    const addPage = () => page.getByLabel('Choose files').first().setInputFiles({ name: 'sheet.png', mimeType: 'image/png', buffer: dot });
    await goTo('add');
    await addPage();
    ok((await reader()) === 'Guitar', 'The next sheet is for the instrument that is showing', await reader());
    await switchTo('piano');
    ok((await reader()) === 'Guitar', 'A look at the other instrument does not change whose sheet it is', await reader());
    await page.reload();
    await goTo('add');
    ok((await reader()) === 'Guitar', 'Nor does a new start', await reader());
    await page.getByRole('button', { name: 'Remove page 1' }).click();
    await page.locator('.im-steps').waitFor();
    await addPage();
    ok((await reader()) === 'Piano', 'Without a page the choice is forgotten', await reader());
    // The device had room for the choice but not for the page.
    await page.evaluate(() => new Promise((resolve) => {
      const opening = indexedDB.open('guitair-draft', 1);
      opening.onsuccess = () => {
        const tx = opening.result.transaction('parts', 'readwrite');
        tx.objectStore('parts').delete('pages');
        tx.oncomplete = () => { opening.result.close(); resolve(); };
      };
    }));
    await page.reload();
    await switchTo('guitar');
    await goTo('add');
    await addPage();
    ok((await reader()) === 'Guitar', 'Also when the page was gone after a new start', await reader());
    await close();
  }

  // ---------- sessions ----------

  /** One session from its first page to its last. What the exercises look like is up to their own test. */
  async function walk({ page, layoutFaults, shot, tap }, name, start, no = 0, ticks = []) {
    const wrong = [];
    const seen = new Map();
    const kinds = [];
    let asked = 0;
    let count = 0;
    const pass = async (ms) => { await page.clock.fastForward(ms); await page.clock.runFor(40); };
    const read = () => page.evaluate(() => {
      const look = document.querySelector('main.bp-look');
      if (!look) return null;
      const text = (q) => (look.querySelector(q)?.innerText ?? '').replace(/\s+/g, ' ').trim();
      const n = (q) => look.querySelectorAll(q).length;
      return { kind: look.dataset.kind, index: look.dataset.index, running: look.classList.contains('running'), title: text('h1'), main: text('[data-do=main]'), off: !!look.querySelector('[data-do=main]')?.disabled, all: look.innerText + n('.on, .now, .yes'), choice: n('.ls-choice button'), numbers: n('.ls-numbers button'), questions: n('.ls-questions li'), cards: n('.ls-cards button') };
    });
    await tap(start);
    // The door for someone who plays already opens the tiles first. What is ticked there is left out.
    if (await page.locator('.bp-tiles').count()) {
      for (const n of ticks) await tap(`[data-tile="${n}"]`);
      for (const next of ['show', 'use']) {
        const word = await wordsOf(page);
        if (word) wrong.push(`piano-${name}-tiles: speaks of the guitar, "${word}"`);
        wrong.push(...(await layoutFaults()).map((fault) => `piano-${name}-tiles: ${fault}`));
        await shot(`piano-${name}-00-${next}.png`);
        await tap(`[data-do=${next}]`);
      }
    }
    for (let i = 0; i < 220; i++) {
      const now = await read();
      if (!now) return { wrong: [...wrong, `the session is gone after ${i} pages`], kinds };
      const key = `${now.index} ${now.title} | ${now.main} ${now.running}`;
      const times = (seen.get(key) ?? 0) + 1;
      seen.set(key, times);
      if (kinds.at(-1) !== now.kind) kinds.push(now.kind);
      if (times === 1) {
        const label = `piano-${name}-${String(++count).padStart(2, '0')}-${now.kind}${now.running ? '-running' : ''}`;
        const word = await wordsOf(page);
        if (word) wrong.push(`${label}: speaks of the guitar, "${word}"`);
        if (!now.running) wrong.push(...(await layoutFaults()).map((fault) => `${label}: ${fault}`));
        if (process.env.SHOTS) await new Promise((r) => setTimeout(r, 300));
        await shot(`${label}.png`);
      }
      if (now.kind === 'end') return { wrong, kinds };
      const side = page.locator('[data-do=side]');
      const on = side.filter({ hasText: /^(Next|Finish|Skip|Go on)/ });
      if (now.running) {
        for (let k = 0; k < 60 && await page.locator('.bp-look.running').count(); k++) await pass(6000);
        if (await page.locator('.bp-look.running').count()) { wrong.push(`"${now.title}" does not end by itself`); await page.mouse.click(400, 300); }
        await pass(1100);
        continue;
      }
      const yes = () => !(no && ++asked % no === 0);
      if (times > 4 && await on.count()) await on.first().click();
      else if (now.numbers) await page.locator('.ls-numbers button').nth(24).click();
      else if (now.questions) {
        for (let q = 0; q < now.questions; q++) await page.locator('.ls-questions li').nth(q).locator('button').nth(yes() ? 0 : 1).click();
        await pass(500);
        await page.locator('[data-do=main]').click();
      } else if (now.choice) {
        // After wrong names for a note only the right one is left.
        const all = await page.locator('.ls-choice button').count();
        await page.locator('.ls-choice button').nth(yes() || all < 2 ? 0 : 1).click();
      }
      else if (now.cards && times === 1) await page.locator('.ls-cards button').first().click();
      else if (now.main && !now.off) {
        // Music can start a moment after its tap, and then the button is gone.
        const gone = await page.locator('[data-do=main]').click({ timeout: 2000 }).then(() => false, () => true);
        if (gone && await page.locator('.bp-look.running').count()) continue;
        await pass(700);
        // The first sound of the piano has to be loaded, and that is not a matter of the page's clock.
        for (let k = 0; k < 20 && (await read())?.all === now.all; k++) { await new Promise((r) => setTimeout(r, 50)); await pass(200); }
        if ((await read())?.all === now.all) { wrong.push(`"${now.main}" does nothing on "${now.title}"`); return { wrong, kinds }; }
        continue;
      } else if (await side.count()) await side.last().click();
      // An exercise may ask with buttons of its own.
      else if (await page.locator('.bp-part button').count()) await page.locator('.bp-part button').nth(times % await page.locator('.bp-part button').count()).click();
      else { wrong.push(`no way on from "${now.title}"`); return { wrong, kinds }; }
      await pass(700);
    }
    return { wrong: [...wrong, 'the session does not end'], kinds };
  }

  async function evenings() {
    {
      const tools = await openAt(SPRING);
      const { page, text, stored, close } = tools;
      ok(/bench/.test(await text('.bp-card')) && !(await wordsOf(page)), 'The first screen speaks of the piano', await wordsOf(page));
      const { wrong, kinds } = await walk(tools, 'new', '[data-do=new]');
      ok(!wrong.length, 'The first evening of someone who is new', wrong.join('\n     '));
      ok(kinds[0] === 'card' && kinds.includes('song') && kinds.at(-1) === 'end', 'It begins with the first card and ends with songs', kinds.join(' '));
      await tools.tap('[data-do=main]');
      const kept = await stored();
      const lessons = JSON.parse(kept['guitair.lessons.piano']);
      ok(lessons.sessions.length === 1 && lessons.sessions[0].step === STEPS[0] && !kept['guitair.lessons'], 'It is written down for the piano', JSON.stringify(lessons.sessions));
      ok(/Step 1 of/.test(await text('.bp-card')) && /15 minutes/.test(await text('.bp-begin')), 'Today offers the next 15 minutes', await text('.bp-card'));
      await close();
    }
    const tools = await openAt(WINTER);
    const { wrong, kinds } = await walk(tools, 'plays', '[data-do=plays]', 3);
    ok(!wrong.length, 'The first evening of someone who plays a little', wrong.join('\n     '));
    ok(kinds[0] === 'ready' && kinds.includes('check') && kinds.includes('start'), 'It gets ready, asks, and says where the player begins', kinds.join(' '));
    await tools.close();
    // The same door with three tiles ticked: their steps are left out, and the checks begin behind them.
    const placed = await openAt(SPRING);
    const ticked = await walk(placed, 'placed', '[data-do=plays]', 3, [1, 2, 3]);
    await placed.tap('[data-do=main]');
    const lessons = JSON.parse((await placed.stored())['guitair.lessons.piano']);
    ok(!ticked.wrong.length && ticked.kinds[0] === 'ready' && ticked.kinds.includes('check'), 'The first evening of someone who has ticked three tiles', [...ticked.wrong, ticked.kinds.join(' ')].join('\n     '));
    ok(STEPS.slice(0, 3).every((id) => lessons.done[id]) && lessons.sessions.length === 1 && !lessons.checks[STEPS[0]] && !!lessons.checks[STEPS[3]], 'Their steps were not asked about, and the first check was the one of the step behind them', JSON.stringify({ done: lessons.done, checks: Object.keys(lessons.checks) }));
    await placed.close();
  }

  // ---------- skip ahead and place me again ----------

  /** The same things, in whatever order they were written. */
  const sorted = (thing) => JSON.stringify(thing, (_, value) => (value && typeof value === 'object' && !Array.isArray(value) ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1))) : value));
  /** What is stored, without the parts that are empty: the app writes all of them down, a player of this test has only some. */
  const whole = (progress) => sorted(Object.fromEntries(Object.entries(progress ?? {}).filter(([, value]) => !(value && typeof value === 'object' && !Object.keys(value).length))));
  const LESSONS = 'guitair.lessons.piano';
  const MOVED = 'guitair.moved.piano';

  async function moving() {
    {
      const { page, text, tap, goTo, stored, shot, close } = await openAt(SPRING, { stored: { [LESSONS]: player(4, SPRING), 'guitair.lessons': guitarist } });
      const twice = async (selector) => { await page.locator(`${selector}:visible`).first().dblclick(); await page.clock.runFor(700); if (selector === '[data-do=show]') await answerTicks(page); };
      const lessons = async () => JSON.parse((await stored())[LESSONS]);
      const noSession = async () => (await page.locator('main.bp-look').count()) === 0 && (await page.locator('.bp-stage').count()) === 0;
      const colours = (selector) => page.locator(`${selector}:visible`).first().evaluate((el) => { const look = getComputedStyle(el); return [look.backgroundColor, look.borderTopColor, look.color, look.backgroundImage]; });
      ok(brassy(await colours('.bp-begin [data-do=start]')), 'The button that starts is of brass, so this test can tell brass from the rest');
      const before = await stored();
      const pill = await page.locator('.bp-card .bp-small [data-do=skip]').evaluate((el) => ({ text: el.innerText, before: el.previousElementSibling.innerText, height: el.getBoundingClientRect().height }));
      ok(pill.text === 'Skip ahead' && pill.before === 'Step 5 of 20' && pill.height >= 44 && !brassy(await colours('.bp-card [data-do=skip]')), 'Today of the piano has the pill "Skip ahead" after the number of the step, and it is not brass', JSON.stringify(pill));

      // The page before the skip.
      await twice('.bp-card [data-do=skip]');
      ok((await text('.bp-move h1')) === 'Skip to step 6?' && /You leave out Step 5 · Two whole songs Songs: Ode to Joy, When the Saints Go Marching In, Gubben Noak and 2 more You did 2 of about 9 sessions You land on Step 6 · Notes without a gap Goal: /.test(await text('.bp-move .bp-card')), 'It opens the page before the skip, and a double tap skips nothing', await text('.bp-move .bp-card'));
      ok(!(await wordsOf(page)) && (await page.locator('.bp-move .chordbox').count()) === 0, 'The page has no word and no picture of the guitar', await wordsOf(page));
      await tap(`[data-stop=${STEPS[7]}]`);
      ok((await text('.bp-move h1')) === 'Skip to step 8?' && /You leave out 5 · Two whole songs 6 · Notes without a gap 7 · The hand moves You land on Step 8 · Two notes: C and G7 Goal: .* New chords: C, G7 Tap a later stop/.test(await text('.bp-move .bp-card')), 'A later stop moves the landing place, and the new chords of the step are named', await text('.bp-move .bp-card'));
      ok(sorted(await stored()) === sorted(before), 'Nothing is stored before the button that skips');
      await shot('piano-skip.png');
      await page.reload();
      await page.locator('.bp-top:visible').waitFor();
      ok(/Step 5 of 20/.test(await text('.bp-card')) && sorted(await stored()) === sorted(before), 'A reload in the middle leaves everything as it was');
      await tap('.bp-card [data-do=skip]');
      await tap(`[data-stop=${STEPS[7]}]`);
      await twice('.bp-move [data-do=skip]');
      const after = await stored();
      const skipped = JSON.parse(after[LESSONS]);
      ok(/Step 8 of 20/.test(await text('.bp-card')) && (await text('.bp-card h1')) === 'Two notes: C and G7' && await noSession(), 'Today shows the step the page named, and a double tap starts nothing', await text('.bp-card'));
      ok([4, 5, 6].every((n) => skipped.done[STEPS[n]]?.how === 'skipped') && Object.keys(skipped.done).length === 7 && whole({ ...skipped, done: player(4, SPRING).done }) === whole(player(4, SPRING)), 'The three steps are stored as left out, and nothing else has changed', JSON.stringify(skipped.done));
      ok(MOVED in after && !('guitair.moved' in after) && after['guitair.lessons'] === before['guitair.lessons'] && JSON.parse(after[MOVED]).from === STEPS[4], 'What the skip changed is kept for the piano alone, and the guitar is as it was', Object.keys(after).join());
      ok((await text('.bp-card [data-do=unmove]')) === 'Back to step 5' && !brassy(await colours('.bp-card [data-do=unmove]')), 'Today offers the way back, and it is not brass', await text('.bp-card .bp-small'));

      // The Road of the piano.
      await goTo('road');
      const stop = page.locator(`[data-step=${STEPS[4]}]`);
      ok((await page.locator('.bp-stages li.out').count()) === 3 && (await stop.getAttribute('aria-label')) === 'Step 5, Two whole songs, left out', 'On the Road the three steps are "left out"', await stop.getAttribute('aria-label'));
      await stop.click();
      await page.clock.runFor(700);
      ok(/^Step 5, left out on 8 April Two whole songs Goal: /.test(await text('.bp-about')) && (await text('.bp-about .do')) === 'Take this step after all' && !(await wordsOf(page)), 'Its box says when it was left out and shows the goal as a goal', await text('.bp-about'));
      await shot('piano-road-out.png');
      await twice('.bp-about [data-do=pick]');
      ok(/Step 5, you are here/.test(await text('.bp-about')) && await noSession() && !(await lessons()).done[STEPS[4]] && 'guitair.picked.piano' in (await stored()), '"Take this step after all" makes it the step of today, and a double tap starts nothing', await text('.bp-about'));
      await tap('[data-do=unpick]');
      await tap(`[data-step=${STEPS[9]}]`);
      ok((await text('.bp-about .do')) === 'Try this step the steps before it wait Skip to this step leaves out 2 steps', 'A later step can be tried or skipped to', await text('.bp-about .do'));
      await twice('.bp-about [data-do=skip]');
      ok((await text('.bp-move h1')) === 'Skip to step 10?' && (await lessons()).done[STEPS[7]] === undefined, '"Skip to this step" opens the page with this step to land on, and a double tap skips nothing', await text('.bp-move h1'));
      await twice('.bp-move [data-do=back]');
      ok(/^Step 10 Three beats in a bar /.test(await text('.bp-about')) && await noSession(), '"Back" leads to the Road again', await text('.bp-about'));

      // The way back, also after a step was tried on the Road and given back.
      await goTo('home');
      await page.reload();
      await page.locator('.bp-top:visible').waitFor();
      ok((await text('.bp-card [data-do=unmove]')) === 'Back to step 5', 'The way back is still there when the app starts again', await text('.bp-card .bp-small'));
      await twice('.bp-card [data-do=unmove]');
      const back = await stored();
      ok(/Step 5 of 20/.test(await text('.bp-card')) && await noSession() && (await page.locator('.bp-card [data-do=unmove]').count()) === 0, '"Back to step 5" leads back and is gone then, and a double tap starts nothing', await text('.bp-card'));
      ok(whole(JSON.parse(back[LESSONS])) === whole(player(4, SPRING)) && !back[MOVED] && back['guitair.lessons'] === before['guitair.lessons'], 'Everything is stored as it was before the skip, and the record of it is dropped', back[LESSONS]);

      // The tiles of the piano.
      await goTo('road');
      await twice('.bp-stages [data-do=place]');
      ok((await text('.bp-tiles h1')) === 'What can you play already?' && (await text('.bp-tiles .bp-say')) === 'Tap what works nearly every time. Sit at the piano and try it if you are not sure. Leave the rest: it gets a short check, so you lose nothing.' && !(await wordsOf(page)), '"Place me again" on the Road opens the tiles of the piano, without a word of the guitar', `${await text('.bp-tiles .lead')} ${await wordsOf(page)}`);
      const tiles = await page.locator('.tiles button').evaluateAll((list) => list.map((el) => `${el.getAttribute('aria-pressed') === 'true' ? 'on' : 'off'}${el.disabled ? ' fixed' : ''}`));
      ok(tiles.length === 10 && tiles.slice(0, 3).every((tile) => tile === 'on fixed') && tiles.slice(3).every((tile) => tile === 'off'), 'Ten tiles: three are known to the app, the rest is open, and a double tap ticked none', tiles.join());
      await twice('[data-tile="4"]');
      await tap('[data-tile="5"]');
      ok((await page.locator('.tiles button[aria-pressed=true]:not(:disabled)').count()) === 2 && !brassy(await colours('[data-tile="4"] i')), 'A double tap ticks a tile once, and a tick is not brass');
      await shot('piano-tiles.png');
      await twice('[data-do=show]');
      ok((await text('.bp-tiles h1')) === 'You begin at step 8: Two notes: C and G7' && (await text('.bp-tiles .bp-say')) === '3 steps are left out. Each comes back once as a short check: the first after a week, then at most one in two sessions, the earliest step first. Step 8 begins with a quick check as well.' && !(await wordsOf(page)), 'The second page names the place and what is left out', await text('.bp-tiles .lead'));
      ok(whole(await lessons()) === whole(player(4, SPRING)) && !(await stored())[MOVED], 'Nothing is stored before "Use this place"');
      await shot('piano-place.png');
      await twice('[data-do=change]');
      ok((await page.locator('.tiles button[aria-pressed=true]:not(:disabled)').count()) === 2, '"Change my answers" leads back to the tiles as they were ticked');
      await page.reload();
      await page.locator('.bp-top:visible').waitFor();
      ok(whole(await lessons()) === whole(player(4, SPRING)) && /Step 5 of 20/.test(await text('.bp-card')), 'A reload in the middle leaves everything as it was');
      await goTo('road');
      await tap('.bp-stages [data-do=place]');
      await tap('[data-tile="4"]');
      await tap('[data-tile="5"]');
      await tap('[data-do=show]');
      await twice('[data-do=keep]');
      ok(/Step 5, you are here/.test(await text('.bp-about')) && await noSession() && whole(await lessons()) === whole(player(4, SPRING)), '"Leave it as it was" leads back and stores nothing');
      await tap('.bp-stages [data-do=place]');
      await tap('[data-tile="4"]');
      await tap('[data-tile="5"]');
      await tap('[data-do=show]');
      await twice('[data-do=use]');
      const placed = await lessons();
      ok((await text('.bp-card h1')) === 'Find your place' && /Step 8 of 20/.test(await text('.bp-card')) && await noSession(), '"Use this place" leads to Today at the new place, and a double tap starts nothing', await text('.bp-card'));
      ok(placed.start === 'finding' && [4, 5, 6].every((n) => placed.done[STEPS[n]]?.how === 'skipped') && Object.keys(placed.done).length === 7 && MOVED in (await stored()) && !('guitair.moved' in (await stored())), 'The open steps of the ticked tiles are left out, and the record of it belongs to the piano', JSON.stringify(placed.done));
      ok((await text('.bp-card .bp-small [data-do=place]')) === 'Place me again' && (await text('.bp-card [data-do=unmove]')) === 'Back to step 5' && !(await wordsOf(page)), 'While the checks look for the place the pill says "Place me again", and the way back stands beside it', await text('.bp-card .bp-small'));
      await shot('piano-placed.png');

      // A backup of the placement, the lessons started over, and the backup restored.
      await goTo('settings');
      const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Make a backup' }).click()]);
      const written = fs.readFileSync(await file.path(), 'utf8');
      ok(JSON.parse(written).pianoLessons.done[STEPS[4]].how === 'skipped' && !/moved/.test(written), 'A backup holds the steps that were left out as left out');
      await page.getByRole('button', { name: 'Start the piano lessons over' }).click();
      await page.getByRole('button', { name: 'Start over', exact: true }).click();
      ok(!(await stored())[MOVED] && !Object.keys((await lessons()).done).length, 'Starting the piano lessons over leaves no record of the placement behind');
      await page.locator('.settings input[type=file]').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(written) });
      await page.getByText(/^Added from the backup: /).waitFor();
      await goTo('home');
      const restored = await lessons();
      ok(sorted(restored.done) === sorted(placed.done) && restored.start === 'finding' && /Step 8 of 20/.test(await text('.bp-card')) && (await page.locator('.bp-card [data-do=unmove]').count()) === 0, 'Restored, the place is the one of the tiles, and no way back is offered that leads nowhere', await text('.bp-card'));
      await goTo('road');
      ok((await page.locator('.bp-stages li.out').count()) === 3, 'The Road shows the three steps as left out again');
      await close();
    }
    {
      // The carols are a step of the winter. In winter they can be left out like every step.
      const { page, text, tap, goTo, stored, close } = await openAt(WINTER, { stored: { [LESSONS]: player(18, WINTER) } });
      ok(/Step 19 of 21/.test(await text('.bp-card')), 'In winter the road of the piano has 21 steps', await text('.bp-card .bp-small'));
      await tap('.bp-card [data-do=skip]');
      ok((await text('.bp-move h1')) === 'Skip to step 20?' && /You land on Step 20 · Four carols in a row/.test(await text('.bp-move .bp-card')), 'The nearest place to land on is the step of the carols', await text('.bp-move .bp-card'));
      await tap(`[data-stop=${STEPS[20]}]`);
      ok((await text('.bp-move h1')) === 'Skip to step 21?' && /You leave out 19 · Play it to the end 20 · Four carols in a row You land on Step 21 · A song of your own/.test(await text('.bp-move .bp-card')), 'The last step leaves the carols out as well', await text('.bp-move .bp-card'));
      await tap('.bp-move [data-do=skip]');
      ok(/Step 21 of 21/.test(await text('.bp-card')) && (await page.locator('.bp-card [data-do=skip]').count()) === 0, 'Today is at the last step, and there is nothing left to skip to', await text('.bp-card .bp-small'));
      await goTo('road');
      ok((await page.locator(`[data-step=${STEPS[19]}]`).getAttribute('aria-label')) === 'Step 20, Four carols in a row, left out', 'In winter the Road shows the carols as left out');
      const kept = JSON.parse((await stored())[LESSONS]);
      await close();
      // In spring a step of the winter that was only left out is not on the road, so nothing is promised for it.
      const spring = await openAt(WINTER + 130 * DAY, { stored: { [LESSONS]: kept } });
      ok(/Step 20 of 20/.test(await spring.text('.bp-card')), 'In spring the carols that were left out do not count', await spring.text('.bp-card .bp-small'));
      await spring.goTo('road');
      ok((await spring.page.locator('.bp-stages li').count()) === 20 && (await spring.page.locator(`[data-step=${STEPS[19]}]`).count()) === 0 && (await spring.page.locator('.bp-stages li.out').count()) === 1, 'And the Road of the spring does not show them');
      await spring.close();
    }
    {
      // In spring a skip never touches the carols.
      const { page, text, tap, stored, close } = await openAt(SPRING, { stored: { [LESSONS]: player(18, SPRING) } });
      await tap('.bp-card [data-do=skip]');
      ok((await text('.bp-move h1')) === 'Skip to step 20?' && (await page.locator('.stops button:not(:disabled)').count()) === 1 && (await page.locator('.bp-move .hint').count()) === 0, 'In spring there is one place to land on, and no hint to choose another', await text('.bp-move .bp-card'));
      await tap('.bp-move [data-do=skip]');
      const done = JSON.parse((await stored())[LESSONS]).done;
      ok(done[STEPS[18]].how === 'skipped' && !done[STEPS[19]] && /Step 20 of 20/.test(await text('.bp-card')), 'The carols are not left out by it', JSON.stringify(done[STEPS[19]]));
      await close();
    }
    {
      // The new pages on the smaller iPad, dark and light. The Road itself is not looked at here: at this size it was too high before.
      const wrong = [];
      for (const look of ['dark', 'light']) {
        const { page, tap, layoutFaults, nameless, close } = await openAt(WINTER, { size: [1194, 834], stored: { [LESSONS]: player(8, WINTER), 'guitair.look': look } });
        const cut = () => page.evaluate(() => [...document.querySelectorAll('.bp-card, .halves > div, .tiles button, .bp-firm, .bp-pill')].filter((el) => el.clientHeight && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)).map((el) => `${el.className || el.tagName} is cut off`));
        const check = async (name) => {
          wrong.push(...[...(await layoutFaults()), ...(await cut())].map((fault) => `${look}, ${name}: ${fault}`));
          if (await nameless()) wrong.push(`${look}, ${name}: a control without a name`);
          const word = await wordsOf(page);
          if (word) wrong.push(`${look}, ${name}: speaks of the guitar, "${word}"`);
        };
        await check('today');
        await tap('.bp-card [data-do=skip]');
        await check('skip');
        for (const n of [20, 14, 9]) { await tap(`[data-stop=${STEPS[n]}]`); await check(`skip to ${n + 1}`); }
        await tap('.bp-move [data-do=skip]');
        await check('today, after a skip');
        await tap('.bp-card [data-do=skip]');
        await tap('.bp-move [data-do=place]');
        await check('tiles');
        for (const n of [8, 9, 10]) await tap(`[data-tile="${n}"]`);
        await check('tiles, ticked');
        await tap('[data-do=show]');
        await check('place');
        await tap('[data-do=use]');
        await check('today, placed');
        await close();
      }
      ok(!wrong.length, 'The pages that move the player have their place at 1194x834, dark and light', [...new Set(wrong)].slice(0, 6).join('\n     '));
    }
    // A step that was left out comes back in a session, with its whole quick check.
    const progress = player(10, SPRING);
    progress.done[STEPS[0]] = { at: SPRING - 30 * DAY, how: 'skipped' };
    const { page, text, tap, goTo, stored, layoutFaults, shot, close } = await openAt(SPRING, { stored: { [LESSONS]: progress } });
    await tap('[data-do=start]');
    await tap('[data-do=leave]');
    await page.evaluate(() => { const day = JSON.parse(localStorage.getItem('guitair.session.piano')); day.index = day.blocks.findIndex((block) => block.leftOut); localStorage.setItem('guitair.session.piano', JSON.stringify(day)); });
    await goTo('home');
    await tap('[data-do=start]');
    const part = () => page.locator('main.bp-look').evaluate((el) => `${el.dataset.kind} ${el.dataset.index}`);
    ok((await part()) === 'check 1' && (await text('main.bp-look h1')) === 'Left out: Sitting and one good sound' && (await text('main.bp-look .bp-say')).startsWith('You left this step out on 9 March. A short check shows whether that was right. '), 'A step of the piano that was left out comes back with its check, and the page says when it was left out', await text('main.bp-look'));
    ok((await text('[data-do=side]')) === 'Not today' && !(await wordsOf(page)) && !(await layoutFaults()).length, 'Beside it stands "Not today", and the page fits and has no word of the guitar', [await wordsOf(page), ...(await layoutFaults())].join(' · '));
    await shot('piano-left-out.png');
    await tap('[data-do=main]');
    for (const [i, yes] of [false, false, true, false].entries()) { await page.locator('.ls-questions li').nth(i).locator('button').nth(yes ? 0 : 1).click(); await page.clock.runFor(300); }
    await tap('[data-do=main]');
    ok((await text('main.bp-look h1')) === 'This step is for you' && (await text('main.bp-look .bp-say')).endsWith('It takes about 2 sessions. Back on the road, it comes after step 11, “The thumb passes under”.') && (await page.locator('main.bp-look footer button').allInnerTexts()).join() === 'Leave it out,Put it back on the road' && (await page.locator('[data-do=main]').count()) === 0, 'With half of it missing the player decides between two quiet buttons, and the page says when the step would come', await text('main.bp-look'));
    ok(!(await layoutFaults()).length && JSON.parse((await stored())[LESSONS]).done[STEPS[0]].how === 'skipped', 'That page fits, and nothing is stored before the decision', (await layoutFaults()).join(' · '));
    await page.locator('[data-do=side]', { hasText: 'Put it back on the road' }).dblclick();
    await page.clock.runFor(700);
    const after = JSON.parse((await stored())[LESSONS]);
    ok((await part()) === 'card 2' && !after.done[STEPS[0]] && !!after.checks[STEPS[0]], '"Put it back on the road" opens the step again, and a double tap goes on by one part only', `${await part()} ${JSON.stringify(after.done[STEPS[0]])}`);
    await tap('[data-do=leave]');
    ok(/Step 11 of 20/.test(await text('.bp-card')) && (await text('.bp-card h1')) === 'The thumb passes under', 'As the page said, the step of today comes first', await text('.bp-card'));
    await close();
  }

  async function sessions() {
    for (const [name, n, now, size] of [['hands', at('both-hands'), SPRING, SIZES[1]], ['chords', at('songs-from-chords'), WINTER, SIZES[0]]]) {
      const tools = await openAt(now, { size, stored: { 'guitair.lessons.piano': player(n, now, { cards: { [STEPS[n]]: 2 } }) } });
      const { wrong, kinds } = await walk(tools, name, '[data-do=start]', 4);
      ok(!wrong.length, `A whole session at step ${n + 1}, ${size.join('x')}`, wrong.join('\n     '));
      ok(['ready', 'card', 'drill', 'line', 'song', 'again', 'liked', 'end'].every((kind) => kinds.includes(kind)), 'It has all its parts', kinds.join(' '));
      await tools.close();
    }
    const away = await openAt(SPRING + 40 * DAY, { stored: { 'guitair.lessons.piano': { ...player(4, SPRING), songs: { jb: { at: SPRING, times: 2 }, oj: { at: SPRING, times: 1 } } } } });
    const { wrong, kinds } = await walk(away, 'away', '[data-do=start]');
    ok(!wrong.length && kinds.includes('old'), 'The first evening after a long break', [...wrong, kinds.join(' ')].join('\n     '));
    await away.close();
    const short = await openAt(SPRING, { stored: { 'guitair.lessons.piano': player(6, SPRING, { cards: { [STEPS[6]]: 1 } }) } });
    const five = await walk(short, 'short', '[data-do=short]');
    ok(!five.wrong.length && five.kinds.includes('song'), 'The session of five minutes', five.wrong.join('\n     '));
    await short.close();
  }

  // ---------- the songs ----------

  async function songList() {
    const listAt = async (n, songs = []) => {
      const tools = await openAt(SPRING, { songs, stored: n ? { 'guitair.lessons.piano': player(n, SPRING) } : {} });
      await tools.goTo('songs');
      const list = await tools.page.locator('.bp-list section').evaluateAll((all) => all.map((group) => ({ name: group.querySelector('h2').innerText, songs: Object.fromEntries([...group.querySelectorAll('[data-song]')].map((b) => [b.dataset.song, b.querySelector('span')?.innerText.replace(/\s+/g, ' ') ?? ''])) })));
      return { ...tools, list, of: (name) => list.find((group) => group.name === name)?.songs ?? {} };
    };
    const NOW = 'You can play these now';
    const LOW = 'You can play the low notes';
    {
      const { page, list, of, close } = await listAt(0);
      ok(list[0].name === 'Soon' && of('Soon').jb === 'step 1' && of('Later').lb === 'step 5', 'Who has learned nothing yet is promised nothing, and sees which step brings a song', JSON.stringify(list).slice(0, 300));
      const melodies = SONGS.filter(({ tune }) => tune.length).map(({ id }) => id).sort();
      const same = (ids) => JSON.stringify([...ids].sort()) === JSON.stringify(melodies);
      const all = await signsIn(page);
      ok(melodies.length === 45 && same(all.marked) && all.all.length === SONGS.length && !all.wrong.length, 'Every song with a melody has the sign for it, and no chart has it', [...all.wrong, all.marked.join(' ')].join('\n     '));
      await page.getByRole('button', { name: 'With melody', exact: true }).click();
      const shelf = await signsIn(page);
      ok(same(shelf.all) && same(shelf.marked), '"With melody" shows exactly these', shelf.all.join(' '));
      await close();
    }
    {
      const { page, of, text, tap, shot, close } = await listAt(at('read-by-step'));
      ok(of(NOW).jb === 'tune' && of(NOW).oj === 'tune' && !of(NOW).tw && !of(NOW).lb, 'After the first steps there are the tunes of the first stage', JSON.stringify(of(NOW)));
      ok(!of(NOW).bb && of('Soon').bb === `step ${at('read-by-step') + 1}`, 'A tune in which the left thumb has many notes comes with the step that shows its place', JSON.stringify(of('Soon')));
      await tap('[data-song=jb]');
      ok(/Level 1/.test(await text('.bp-tools')) && new RegExp(`${songOf('jb').learn} beats`).test(await text('.bp-tempo')), 'A song opens with the tune alone, slowly', await text('.bp-tools'));
      await shot('piano-list-stand.png');
      await tap('[data-do=leave]');
      ok(!(await wordsOf(page)), 'The list has no word of the guitar', await wordsOf(page));
      await close();
    }
    {
      const { of, text, tap, page, close } = await listAt(at('two-whole-songs') + 1);
      ok(of(NOW).jb === 'one low note' && of(NOW).tw === 'one low note' && !('lb' in of(NOW)) && 'lb' in of(LOW), 'After two whole songs the left hand has one low note', JSON.stringify(of(NOW)));
      ok(of('Later').sn === `step ${at('f-chord') + 1}`, 'A tune of a later stage waits for the last step before it', JSON.stringify(of('Later')));
      await tap('[data-song=tw]');
      ok(/Level 2/.test(await text('.bp-tools')), 'It opens on the level that stands in the list', await text('.bp-tools'));
      await tap('[data-do=leave]');
      await page.getByLabel('Search all songs').fill('stilla natt');
      ok((await page.locator('.bp-list [data-song=sn]').count()) === (songOf('sn').swedish ? 1 : 0), 'The search knows the Swedish names');
      await page.getByLabel('Search all songs').fill('itsy bitsy');
      ok((await page.locator('.bp-list [data-song=iv]').count()) === 1, 'and the other names from the line under a title at the guitar');
      await page.getByLabel('Search all songs').fill('g major');
      ok(!(await page.locator('.bp-list [data-song]').count()), 'but not the key there, which is the one of the guitar');
      await close();
    }
    {
      const { of, close } = await listAt(at('f-chord') + 1);
      ok(of(NOW).jb === 'two notes' && of(NOW).sn === 'two notes' && 'lb' in of(LOW), 'With three chords it is two notes, and a famous song still has only its low notes', JSON.stringify(of(NOW)));
      const thumb = `step ${at('thumb-under') + 1}`;
      ok(['dh', 'ds', 'ww', 'hb'].every((id) => of('Soon')[id] === thumb), 'Tunes in which a finger goes over the thumb come with the step that teaches it', JSON.stringify(of('Soon')));
      await close();
    }
    const { page, of, list, text, tap, close } = await listAt(at('songs-from-chords') + 1, [ownPiano('my-1', 'Test for Two Hands'), ownGuitar('my-2', 'A Guitar Song')]);
    ok(of(NOW).lb === 'whole chords' && of(NOW).jb === 'whole chords' && 'hl' in of(LOW), 'With its chords a chart is played whole', JSON.stringify(of(NOW)));
    ok(list[0].name === 'Your own songs' && of('Your own songs')['my-1'] === 'as printed' && !JSON.stringify(list).includes('my-2'), 'An own song stands first, and those of the guitar are not here', JSON.stringify(list[0]));
    ok((await signsIn(page)).marked.includes('my-1'), 'The notes of an own song are a melody as well');
    await tap('[data-song=lb]');
    ok(/Level 3/.test(await text('.bp-tools')), 'A chart opens with bass and chords', await text('.bp-tools'));
    await tap('[data-do=leave]');
    await tap('[data-song=my-1]');
    ok(/Level 5 As printed/.test(await text('.bp-tools')) && /60/.test(await text('.bp-tempo')), 'An own one opens as it is printed', await text('.bp-tools'));
    await close();
  }

  /** Sheets on which something is missing. */
  async function halfSheets() {
    const whole = ownPiano('my-1', 'Left Hand Alone');
    const songs = [{ ...whole, tune: whole.tune.map(() => [{ keys: [], beats: 4 }]) }, { ...whole, id: 'my-2', title: 'Nothing Read', chords: whole.chords.map(() => ''), tune: [], left: undefined, pickupLeft: undefined }];
    const { page, tap, goTo, close } = await openAt(SPRING, { songs, stored: { 'guitair.lessons.piano': player(8, SPRING) } });
    await goTo('songs');
    // A page that hangs answers no question.
    const answers = () => Promise.race([page.evaluate(() => true), new Promise((r) => setTimeout(() => r(false), 5000))]);
    await tap('[data-song=my-1]');
    await page.locator('.bp-tool', { hasText: /^Level/ }).click();
    await page.locator('.bp-choice button', { hasText: /^1/ }).first().click();
    await page.locator('.bp-tool.back').click();
    const fingers = page.locator('.bp-tool', { hasText: /^Fingers/ });
    const keys = page.locator('.bp-below .keys');
    const there = await answers() && await keys.count() === 1 && await keys.locator('.on').count() === 0;
    await fingers.click({ noWaitAfter: true });
    ok(there && await answers() && await keys.count() === 0, 'A sheet for the left hand alone has empty keys for the right one, and they can be put away');
    await tap('[data-do=leave]');
    await page.locator('[data-song=my-2]').click({ noWaitAfter: true });
    ok(await answers() && await page.locator('.bp-stage').count() === 1, 'A sheet of which nothing was understood can be opened, and so be deleted');
    await close();
  }

  /** The iPad stores nothing more. As long as the app is open, nothing is lost by a look at the other instrument. */
  async function fullDevice() {
    const { page, text, tap, switchTo, goTo, close } = await openAt(SPRING, { stored: { 'guitair.lessons.piano': player(2, SPRING) } });
    ok(!(await page.locator('.bp-trouble').count()), 'As long as the device stores everything, there is no message');
    await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
    await goTo('road');
    await tap(`[data-step=${STEPS[6]}]`);
    await tap('[data-do=pick]');
    ok(/keeps nothing/.test(await text('.bp-trouble').catch(() => '')), 'The app says when the device stops storing');
    await switchTo('guitar');
    await switchTo('piano');
    ok(/Step 7, you are here/.test(await text('.bp-about')), 'The step is still the one that was picked', await text('.bp-about'));
    await close();
  }

  // ---------- the backup ----------

  async function backup() {
    const stored = { 'guitair.lessons': guitarist, 'guitair.played': { sb: { at: 5000, times: 3 } }, 'guitair.lessons.piano': player(5, SPRING), 'guitair.played.piano': { jb: { at: 6000, times: 4, level: 2 } } };
    const { page, goTo, seen, shot, close } = await openAt(SPRING, { stored, songs: [ownPiano('my-1', 'Test for Two Hands'), ownGuitar('my-2', 'A Guitar Song')] });
    await goTo('settings');
    const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Make a backup' }).click()]);
    const written = fs.readFileSync(await file.path(), 'utf8');
    const data = JSON.parse(written);
    ok(data.songs.length === 2 && data.lessons.sessions.length === 1 && data.played.sb.times === 3 && data.pianoLessons.sessions.length === 2 && data.pianoPlayed.jb.level === 2, 'One backup holds both instruments', Object.keys(data).join());
    ok(await seen('2 songs and your place in the guitar and piano lessons'), 'And the page says so');
    await shot('piano-settings.png');
    await page.getByRole('button', { name: 'Start the piano lessons over' }).click();
    await page.getByRole('button', { name: 'Start over', exact: true }).click();
    const left = await page.evaluate(() => [localStorage.getItem('guitair.lessons'), localStorage.getItem('guitair.lessons.piano')].map((text) => JSON.parse(text).sessions.length));
    ok(left.join() === '1,0', 'Starting over is for one instrument', left.join());
    await close();

    const other = await openAt(SPRING, { instrument: 'guitar' });
    const restore = async (content) => { await other.page.locator('.settings input[type=file]').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(content) }); };
    await other.goTo('settings');
    await restore(written);
    ok(await other.seen('Added from the backup: 2 songs and your place in the guitar and piano lessons.'), 'It is restored on another device');
    await other.goTo('home');
    ok(/Step 2 of/.test(await other.text('.bp-card')), 'The guitar goes on where it was', await other.text('.bp-card'));
    await other.switchTo('piano');
    ok(/Step 6 of/.test(await other.text('.bp-card')), 'And so does the piano', await other.text('.bp-card'));
    await other.close();

    const old = await openAt(SPRING, { stored: { 'guitair.lessons.piano': player(5, SPRING) } });
    await old.goTo('settings');
    await old.page.locator('.settings input[type=file]').setInputFiles({ name: 'old.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'GuitAIr', version: 1, songs: [ownGuitar('my-2', 'A Guitar Song')], lessons: guitarist, played: { sb: { at: 5000, times: 3 } } })) });
    ok(await old.seen('Added from the backup: 1 song and your place in the lessons.'), 'A backup from before the piano still works');
    const both = await old.stored();
    ok(JSON.parse(both['guitair.lessons']).sessions.length === 1 && JSON.parse(both['guitair.lessons.piano']).sessions.length === 2, 'It goes to the guitar and leaves the piano alone');
    await old.close();

    const guitarOnly = await openAt(SPRING, { songs: [ownGuitar('my-2', 'A Guitar Song')] });
    await guitarOnly.goTo('settings');
    await guitarOnly.page.getByRole('button', { name: 'Delete my own songs' }).click();
    ok(await guitarOnly.seen('Delete the song you added for the guitar?'), 'At the piano the question names the guitar when its songs would go');
    await guitarOnly.close();
  }

  // ---------- does everything fit ----------

  /**
   * The Road of the piano on the small iPad. The last row of stops reaches into the box there, which is an old fault of that
   * size. Whatever it reaches, a tap on a button of the box presses that button, and a tap on the circle of a stop chooses it.
   */
  async function roadButtons() {
    const progress = player(7, SPRING);
    for (const n of [4, 5, 6]) progress.done[STEPS[n]] = { at: SPRING - 3 * DAY, how: 'skipped' };
    const { page, goTo, text, shot, close } = await openAt(SPRING, { size: [1194, 834], stored: { [LESSONS]: progress } });
    await goTo('road');
    const lost = [];
    const under = [];
    const kinds = new Set();
    // The stops that stand on the road in spring: the step of winter is not one of them.
    const stops = await page.locator('.bp-stages [data-step]').evaluateAll((list) => list.map((stop) => stop.dataset.step));
    for (const id of stops) {
      await page.locator(`[data-step=${id}] i`).click();
      const seen = await page.evaluate(() => {
        const inside = (button, x, y) => document.elementFromPoint(x, y)?.closest('button') === button;
        const stops = [...document.querySelectorAll('.bp-stages [data-step]')];
        const names = stops.map((stop) => ({ id: stop.dataset.step, box: stop.querySelector('span').getBoundingClientRect() }));
        return {
          buttons: [...document.querySelectorAll('.bp-about .do button')].map((button) => {
            const r = button.getBoundingClientRect();
            return {
              name: button.innerText.replace(/\s+/g, ' '),
              missed: [0.05, 0.5, 0.95].flatMap((x) => [4, r.height / 2, r.height - 4].map((y) => inside(button, r.left + r.width * x, r.top + y))).filter((hit) => !hit).length,
              over: names.filter(({ box }) => box.left < r.right && box.right > r.left && box.top < r.bottom && box.bottom > r.top).map((name) => name.id),
            };
          }),
          circles: stops.filter((stop) => { const r = stop.querySelector('i').getBoundingClientRect(); return !inside(stop, r.left + r.width / 2, r.top + r.height / 2); }).map((stop) => stop.dataset.step),
        };
      });
      for (const button of seen.buttons) {
        kinds.add(button.name.replace(/\d+ steps?/, 'N steps'));
        if (button.missed) lost.push(`${id}: "${button.name}" loses ${button.missed} of 9 taps`);
        if (button.over.length) under.push(`${id}: "${button.name}" over ${button.over.join(', ')}`);
      }
      if (seen.circles.length) lost.push(`${id}: the circle of ${seen.circles.join(', ')} is covered`);
      if (id === 'thumb-under') await shot('piano-834-road-pair.png');
    }
    ok(stops.length === 20 && [...kinds].sort().join(' | ') === 'Skip to this step leaves out N steps | Start 15 minutes | Take this step after all | Try this step the steps before it wait | Work on it again', 'The Road of the piano on the small iPad was walked with every kind of button in its box', `${stops.length} stops: ${[...kinds].sort().join(' | ')}`);
    ok(lost.length === 0, 'On the small iPad a tap anywhere on a button of the box presses that button, and every circle can be tapped', lost.slice(0, 6).join('; '));
    // "Play it to the end" has the highest box of the road. There the old fault of this size still puts the upper button over names.
    ok(under.filter((line) => !line.startsWith('play-through: "Try this step')).length === 0, 'No button of the box lies over the name of a stop, but for the highest box of the road', under.join('; '));
    // The tap that went wrong: just below the top edge of the upper button of the pair.
    for (const id of ['thumb-under', 'songs-from-chords', 'play-through']) {
      await page.locator(`[data-step=${id}] i`).click();
      const box = await page.locator('.bp-about [data-do=pick]').boundingBox();
      await page.mouse.click(box.x + box.width / 2, box.y + 20);
      await page.clock.runFor(700);
      const chosen = JSON.parse(await page.evaluate((key) => localStorage.getItem(key), LESSONS)).chosen;
      ok(chosen === id && new RegExp(`^Step ${stops.indexOf(id) + 1}, you are here`).test(await text('.bp-about')), `A tap 20 px below the top edge of "Try this step" tries that step: ${id}`, `chosen ${chosen}, ${(await text('.bp-about')).slice(0, 60)}`);
      await page.locator('.bp-about [data-do=unpick]').click();
      await page.clock.runFor(700);
    }
    await close();
  }

  async function fits() {
    await Promise.all([[...SIZES, SMALL], UPRIGHT].map(async (sizes) => { for (const size of sizes) {
      const wrong = [];
      const { page, tap, goTo, switchTo, layoutFaults, nameless, shot, close } = await openAt(WINTER, { size, stored: { 'guitair.lessons.piano': player(8, WINTER), 'guitair.lessons': guitarist } });
      // The Road moves with the finger where it is higher than the page, so "sticks out below" does not see it there.
      // It is measured here: no step lies on the card, and the page has to be moved nowhere (on the smaller iPad: not
      // where the player is, and by 64 px at most).
      const roadFit = () => page.evaluate(() => {
        const road = document.querySelector('.bp-road');
        const card = document.querySelector('.bp-about').getBoundingClientRect();
        const low = Math.max(...[...document.querySelectorAll('.bp-stages li button')].map((el) => el.getBoundingClientRect().bottom));
        const pill = document.querySelector('.bp-stages .bp-pill').getBoundingClientRect().top - road.querySelector('.bp-top').getBoundingClientRect().bottom;
        return { over: Math.round(low - card.top), scroll: road.scrollHeight - road.clientHeight, top: Math.round(card.top), pill: Math.round(pill) };
      });
      const check = async (name) => {
        wrong.push(...(await layoutFaults()).map((fault) => `${name}: ${fault}`));
        if (await nameless()) wrong.push(`${name}: a control without a name`);
        const word = await wordsOf(page);
        if (word && name !== 'settings' && name !== 'add') wrong.push(`${name}: speaks of the guitar, "${word}"`);
        await shot(`piano-${size[1]}-${name.replace(/\W+/g, '-')}.png`);
      };
      const cut = () => page.evaluate(() => [...document.querySelectorAll('.bp-card, .bp-about, .bp-stages')].filter((el) => el.clientHeight && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)).map((el) => el.className));
      await check('today');
      await goTo('road');
      if ((await roadFit()).scroll > 0) wrong.push('road: the step the player is on does not fit on the page');
      const tops = [];
      for (const id of STEPS) {
        await page.locator(`[data-step=${id}]`).click();
        await check(`road, ${id}`);
        const fit = await roadFit();
        tops.push(fit.top);
        if (fit.pill < (size === SMALL ? 2 : 8)) wrong.push(`road, ${id}: "Place me again" is ${fit.pill} px from the bar above it`);
        if (fit.over > 0) wrong.push(`road, ${id}: the steps lie ${fit.over} px on the card`);
        if (fit.scroll > (size === SMALL ? 64 : 0)) wrong.push(`road, ${id}: the page has to be moved by ${fit.scroll} px`);
        wrong.push(...(await cut()).map((name) => `road, ${id}: ${name} is cut off`));
        if (await page.evaluate(() => { const s = document.querySelector('.bp-stages'); return [...s.children].reduce((sum, el) => sum + el.offsetHeight, 0) > s.clientHeight; })) wrong.push(`road, ${id}: the road runs into the text below it`);
      }
      if (Math.max(...tops) - Math.min(...tops) > (size === SMALL ? 16 : 0)) wrong.push(`road: the card moves from step to step, ${[...new Set(tops)].join(', ')} px`);
      await goTo('songs');
      await check('songs');
      await goTo('add');
      await check('add');
      await goTo('settings');
      await check('settings');
      // The pages that move the player: the skip with one step and with many, Today with both pills, and the tiles.
      await goTo('home');
      await tap('.bp-card [data-do=skip]');
      await check('skip');
      await tap(`[data-stop=${STEPS[20]}]`);
      await check('skip, to the end');
      await tap(`[data-stop=${STEPS[12]}]`);
      await tap('.bp-move [data-do=skip]');
      await check('today, after a skip');
      await goTo('road');
      for (const id of [STEPS[9], STEPS[15]]) { await page.locator(`[data-step=${id}]`).click(); await check(`road after a skip, ${id}`); }
      await tap('.bp-stages [data-do=place]');
      await check('tiles');
      await tap('[data-tile="10"]');
      await tap('[data-do=show]');
      await check('place');
      await tap('[data-do=use]');
      await check('today, placed');
      await switchTo('guitar');
      wrong.push(...(await layoutFaults()).map((fault) => `guitar, today: ${fault}`));
      await close();
      const first = await openAt(SPRING, { size, songs: [ownPiano('my-1', 'Test for Two Hands')] });
      wrong.push(...(await first.layoutFaults()).map((fault) => `first: ${fault}`));
      await first.shot(`piano-${size[1]}-first.png`);
      await first.close();
      // A long song with a long title: the line of bars has the button for one bar beside it, and there are six tools.
      {
        const forty = (bars) => Array.from({ length: 40 }, (_, i) => bars[i % bars.length]);
        const short = ownPiano('my-1', 'Sonatina in C Major, Opus 36 Number 1, First Movement');
        const long = await openAt(SPRING, { size, songs: [{ ...short, chords: forty(short.chords), tune: forty(short.tune), left: forty(short.left) }] });
        await long.goTo('songs');
        await long.tap('[data-song=my-1]');
        wrong.push(...(await long.layoutFaults()).map((fault) => `long song: ${fault}`));
        const stroke = await long.page.locator('.bp-bars button').first().evaluate((el) => el.getBoundingClientRect().width);
        // On the smaller iPad forty bars get 0.3 px each beside a long title. That is older than this look (version 0.5.1 has the
        // same number) and waits for a decision of its own.
        if (stroke < 2.5 && size !== SMALL) wrong.push(`long song: a bar in the line of bars is ${stroke.toFixed(1)} wide`);
        await long.close();
      }
      ok(!wrong.length, `Everything has its place at ${size.join('x')}`, [...new Set(wrong)].slice(0, 8).join('\n     '));
    } }));
  }

  const { SEEDS } = process.env;
  if (SEEDS) {
    const only = process.env.ONLY?.split(',');
    const size = process.env.SIZE?.split('x').map(Number);
    for (const file of fs.readdirSync(SEEDS).filter((one) => !only || only.some((step) => one.startsWith(step)))) {
      const { now, progress } = JSON.parse(fs.readFileSync(path.join(SEEDS, file), 'utf8'));
      const name = path.basename(file, '.json');
      const tools = await openAt(now, { size, stored: { 'guitair.lessons.piano': progress } });
      const begin = await tools.page.locator('[data-do=start]:visible').count() ? 'start' : progress.start === 'nothing' ? 'new' : 'plays';
      const { wrong } = await walk(tools, name, `[data-do=${begin}]`, 4).catch((error) => ({ wrong: [error.message] }));
      ok(!wrong.length, `${name}: the whole session`, wrong.join('\n     '));
      await tools.close();
    }
    return;
  }
  await Promise.all([bothSides().then(reading), evenings(), sessions(), songList().then(backup), fits().then(roadButtons), halfSheets().then(fullDevice).then(moving)]);
};
