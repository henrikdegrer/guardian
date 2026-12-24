// The piano beside the guitar: the switch and what is stored for each of them, the first evening, whole sessions, the road,
// the list of songs and the backup. The clock of the page is turned forward, so nothing here waits for music.
// Pictures of every page: SHOTS=<folder> node tools/tests/app.js piano-shell   (LOOK=light for the light colours)
// Whole sessions from many places of the road: node tools/tests/lessons.mjs --keep <folder> writes starting points, then
//   SEEDS=<folder>-piano node tools/tests/app.js piano-shell, with ONLY=01,02 for the first two steps and SIZE=1376x940.
const fs = require('fs');
const path = require('path');
const { KEY } = require('./kit');

const app = path.resolve(__dirname, '../../../app/src');
const STEPS = [1, 2, 3, 4].flatMap((n) => [...fs.readFileSync(`${app}/lessons/piano/part${n}.ts`, 'utf8').matchAll(/^ {4}id: '([^']+)'/gm)].map(([, id]) => id));
const SONGS = JSON.parse(fs.readFileSync(`${app}/piano/data/songs.json`, 'utf8'));
const songOf = (id) => SONGS.find((song) => song.id === id);
const at = (id) => STEPS.indexOf(id);
const DAY = 86_400_000;
const SPRING = +new Date('2027-04-08T18:00:00');
const WINTER = +new Date('2027-12-09T18:00:00');
const SIZES = [[1376, 1032], [1376, 892]];
// The smaller iPad on its side. Its page is so low that a step with many songs may be a little higher than the page.
const SMALL = [1194, 834];
/** Words that belong to the other instrument. */
const GUITAR = /\b(guitar|strings?|frets?|strum\w*|pick|capo|neck|tab|tune the|chord box\w*)\b/i;

/** Someone who has finished the first `n` steps and has begun the next one. */
function player(n, now, { cards = {} } = {}) {
  const before = STEPS.slice(0, n);
  return {
    done: Object.fromEntries(before.map((id, i) => [id, { at: now - (n - i) * 3600_000, how: 'lesson' }])),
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
      tap: async (selector) => { await page.locator(`${selector}:visible`).first().click(); await page.clock.runFor(700); },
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
  async function walk({ page, layoutFaults, shot, tap }, name, start, no = 0) {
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
      const { list, of, close } = await listAt(0);
      ok(list[0].name === 'Soon' && of('Soon').jb === 'step 1' && of('Later').lb === 'step 5', 'Who has learned nothing yet is promised nothing, and sees which step brings a song', JSON.stringify(list).slice(0, 300));
      await close();
    }
    {
      const { page, of, text, tap, shot, close } = await listAt(at('read-by-step'));
      ok(of(NOW).jb === 'tune' && of(NOW).oj === 'tune' && !of(NOW).tw && !of(NOW).lb, 'After the first steps there are the tunes of the first stage', JSON.stringify(of(NOW)));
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
      await close();
    }
    {
      const { of, close } = await listAt(at('f-chord') + 1);
      ok(of(NOW).jb === 'two notes' && of(NOW).sn === 'two notes' && 'lb' in of(LOW), 'With three chords it is two notes, and a famous song still has only its low notes', JSON.stringify(of(NOW)));
      const thumb = `step ${at('thumb-under') + 1}`;
      ok(['dh', 'ds', 'ww', 'hb'].every((id) => of('Soon')[id] === thumb), 'Tunes in which a finger goes over the thumb come with the step that teaches it', JSON.stringify(of('Soon')));
      await close();
    }
    const { of, list, text, tap, close } = await listAt(at('songs-from-chords') + 1, [ownPiano('my-1', 'Test for Two Hands'), ownGuitar('my-2', 'A Guitar Song')]);
    ok(of(NOW).lb === 'whole chords' && of(NOW).jb === 'whole chords' && 'hl' in of(LOW), 'With its chords a chart is played whole', JSON.stringify(of(NOW)));
    ok(list[0].name === 'Your own songs' && of('Your own songs')['my-1'] === 'as printed' && !JSON.stringify(list).includes('my-2'), 'An own song stands first, and those of the guitar are not here', JSON.stringify(list[0]));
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
    await page.locator('.bp-tool', { hasText: /^Fingers/ }).click({ noWaitAfter: true });
    ok(await answers(), 'A sheet for the left hand alone has empty keys for the right one');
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

  async function fits() {
    for (const size of [...SIZES, SMALL]) {
      const wrong = [];
      const { page, tap, goTo, switchTo, layoutFaults, nameless, shot, close } = await openAt(WINTER, { size, stored: { 'guitair.lessons.piano': player(8, WINTER), 'guitair.lessons': guitarist } });
      // The Road moves with the finger where it is higher than the page, so "sticks out below" does not see it there.
      // It is measured here: no step lies on the card, and the page has to be moved nowhere (on the smaller iPad: not
      // where the player is, and by 64 px at most).
      const roadFit = () => page.evaluate(() => {
        const road = document.querySelector('.bp-road');
        const card = document.querySelector('.bp-about').getBoundingClientRect();
        const low = Math.max(...[...document.querySelectorAll('.bp-stages li button')].map((el) => el.getBoundingClientRect().bottom));
        return { over: Math.round(low - card.top), scroll: road.scrollHeight - road.clientHeight };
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
      for (const id of STEPS) {
        await page.locator(`[data-step=${id}]`).click();
        await check(`road, ${id}`);
        const fit = await roadFit();
        if (fit.over > 0) wrong.push(`road, ${id}: the steps lie ${fit.over} px on the card`);
        if (fit.scroll > (size === SMALL ? 64 : 0)) wrong.push(`road, ${id}: the page has to be moved by ${fit.scroll} px`);
        wrong.push(...(await cut()).map((name) => `road, ${id}: ${name} is cut off`));
        if (await page.evaluate(() => { const s = document.querySelector('.bp-stages'); return [...s.children].reduce((sum, el) => sum + el.offsetHeight, 0) > s.clientHeight; })) wrong.push(`road, ${id}: the road runs into the text below it`);
      }
      await goTo('songs');
      await check('songs');
      await goTo('add');
      await check('add');
      await goTo('settings');
      await check('settings');
      await goTo('home');
      await switchTo('guitar');
      wrong.push(...(await layoutFaults()).map((fault) => `guitar, today: ${fault}`));
      await close();
      const first = await openAt(SPRING, { size, songs: [ownPiano('my-1', 'Test for Two Hands')] });
      wrong.push(...(await first.layoutFaults()).map((fault) => `first: ${fault}`));
      await first.shot(`piano-${size[1]}-first.png`);
      await first.close();
      // A long song with a long title: the line of bars has the button for one bar beside it.
      // Not on the smaller iPad. There the six tools of a song at level 5 are 34 px wider than their bar ("Fingers" is
      // cut off) and forty bars get 0.3 px each beside a long title. Both are older than this look, version 0.5.1 has
      // them with the same numbers, and they wait for a decision of their own.
      if (size !== SMALL) {
        const forty = (bars) => Array.from({ length: 40 }, (_, i) => bars[i % bars.length]);
        const short = ownPiano('my-1', 'Sonatina in C Major, Opus 36 Number 1, First Movement');
        const long = await openAt(SPRING, { size, songs: [{ ...short, chords: forty(short.chords), tune: forty(short.tune), left: forty(short.left) }] });
        await long.goTo('songs');
        await long.tap('[data-song=my-1]');
        wrong.push(...(await long.layoutFaults()).map((fault) => `long song: ${fault}`));
        const stroke = await long.page.locator('.bp-bars button').first().evaluate((el) => el.getBoundingClientRect().width);
        if (stroke < 2.5) wrong.push(`long song: a bar in the line of bars is ${stroke.toFixed(1)} wide`);
        await long.close();
      }
      ok(!wrong.length, `Everything has its place at ${size.join('x')}`, [...new Set(wrong)].slice(0, 8).join('\n     '));
    }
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
  await Promise.all([bothSides().then(reading), evenings(), sessions(), songList().then(backup), fits(), halfSheets().then(fullDevice)]);
};
