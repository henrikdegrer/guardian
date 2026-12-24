// What holds the app together: the first screen, today, the road, the song list, and what happens when something goes wrong.
// The clock of the page is turned forward, so nothing here waits for music.
const fs = require('fs');
const path = require('path');
const { library, KEY } = require('./kit');

const guitar = fs.readFileSync(path.resolve(__dirname, '../../../app/src/lessons/guitar.ts'), 'utf8');
const STEPS = [...guitar.matchAll(/^ {4}id: '([^']+)'/gm)].map(([, id]) => id);
const DAY = 86_400_000;
const SPRING = +new Date('2027-04-08T18:00:00'); // a Thursday
const WINTER = +new Date('2027-12-09T18:00:00');

/** A player who has finished the first `n` steps and has begun the next one. */
function player(n, now) {
  const done = Object.fromEntries(STEPS.slice(0, n).map((id, i) => [id, { at: now - (n - i) * DAY, how: 'lesson' }]));
  const cards = Object.fromEntries(STEPS.slice(0, n).map((id) => [id, 9]));
  return { done, cards, sessions: [2, 1].map((ago) => ({ at: now - ago * DAY, step: STEPS[n] ?? '', minutes: 20, long: true })), start: 'nothing' };
}
const own = (id, title, from) => ({ ...library.songs.find((song) => song.id === from), id, title, shelf: 'mine', imported: true, addedAt: 1 });

module.exports = async ({ ok, newPage, site }) => {
  /** Opens the app at a moment, with what the device has stored. */
  async function openAt(now, { progress, stored = {}, songs = [], before, ...options } = {}) {
    const { page, context, shot, claude } = await newPage(options);
    page.setDefaultTimeout(6000);
    await page.clock.install({ time: now });
    if (before) await page.addInitScript(before);
    await page.addInitScript((all) => {
      if (sessionStorage.filled) return;
      sessionStorage.filled = '1';
      for (const [key, value] of Object.entries(all)) localStorage.setItem(key, JSON.stringify(value));
    }, { ...(progress ? { 'guitair.lessons': progress } : {}), ...stored });
    await page.goto(site.url);
    if (songs.length) {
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
    await page.locator('.bp-top').first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    const text = (selector) => page.locator(selector).first().innerText().then((t) => t.replace(/\s+/g, ' ').trim());
    const tap = async (selector) => { await page.locator(selector).first().click(); await page.clock.runFor(700); };
    const read = (key) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), key);
    return { page, claude, shot, text, tap, read, close: () => context.close() };
  }
  const offers = (page) => page.locator('.bp-three button').evaluateAll((list) => list.map((b) => ({ id: b.dataset.song, label: b.querySelector('small').innerText })));
  /** Everything has to be on the screen, in full, and large enough for a finger. */
  const faults = (page) => page.evaluate(() => {
    const out = [];
    for (const el of document.querySelectorAll('.bp-place:not([hidden]) *')) {
      const box = el.getBoundingClientRect();
      if (!box.width || el.closest('.bp-list')) continue;
      const name = `${el.className || el.tagName} "${(el.innerText || '').slice(0, 24)}"`;
      if (box.right > innerWidth + 1 || box.left < -1 || box.bottom > innerHeight + 1) out.push(`${name} is outside`);
      if (el.matches('button, a') && box.height < 55.5) out.push(`${name} is only ${box.height} high`);
      if (el.matches('.bp-main, .bp-quiet, .bp-card, .bp-about, .bp-plan li, .bp-three button') && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)) out.push(`${name} is cut off`);
    }
    for (const main of document.querySelectorAll('.bp-main')) for (const part of main.children) {
      const [outer, inner] = [main.getBoundingClientRect(), part.getBoundingClientRect()];
      if (inner.left < outer.left + 12 || inner.right > outer.right - 12) out.push(`"${main.innerText.slice(0, 24)}" touches the edge of its button`);
    }
    const stages = document.querySelector('.bp-stages');
    if (stages && [...stages.children].reduce((sum, el) => sum + el.offsetHeight, 0) > stages.clientHeight) out.push('the road runs into the text below it');
    return [...new Set(out)];
  });

  /** Changes the session that was left, as if the player had gone on for a while. */
  const goAlong = (page, how) => page.evaluate((change) => {
    const day = JSON.parse(localStorage.getItem('guitair.session'));
    (0, eval)(`(${change})`)(day);
    localStorage.setItem('guitair.session', JSON.stringify(day));
  }, String(how));

  async function firstEvening() {
    {
      const { page, text, tap, read, shot, close } = await openAt(SPRING);
      ok((await text('h1')) === 'Where do you begin?' && (await page.locator('.bp-doors button').count()) === 2, 'The first screen has two doors');
      ok((await page.locator('.bp-three').count()) === 0, 'Without own songs there is nothing else on it');
      await shot('shell-first.png');
      await tap('[data-do=songs]');
      ok((await text('.bp-list h2')) === 'One new chord', 'Somebody who has learned nothing yet is not told that they can play songs', await text('.bp-list h2'));
      await tap('[data-do=road]');
      ok(/Step 1, you are here/.test(await text('.bp-about')), 'The road can be reached before the first evening');
      await tap('[data-do=home]');
      await tap('[data-do=plays]');
      await tap('[data-do=leave]');
      ok((await page.locator('.bp-doors').count()) === 1, 'Left at once, the two doors are there again');
      await tap('[data-do=new]');
      await tap('[data-do=leave]');
      await goAlong(page, (day) => { day.index = 1; });
      await tap('[data-do=home]');
      ok(/^Go on: /.test(await text('.bp-begin [data-do=start]')), 'Left in the middle, the session can go on', await text('.bp-card'));
      ok((await read('guitair.lessons')).start === 'nothing', 'The door is remembered');
      await close();
    }
    const { page, text, tap, close } = await openAt(SPRING, { songs: [own('my-1', 'Test Waltz', 'sn')] });
    ok(/Your own song is still here/.test(await text('.bp-card')), 'Songs from before are still there, and the first screen says so');
    const list = await offers(page);
    ok(list.length === 3 && list[0].id === 'my-1' && list[0].label === 'Your own song', 'They can be played from the first screen', JSON.stringify(list));
    await tap('[data-do=songs]');
    ok((await page.locator('[data-song=my-1] em').innerText()) === 'yours', 'An own song has its sign in the list');
    await page.getByRole('button', { name: 'My songs', exact: true }).click();
    ok((await page.locator('.bp-list [data-song]').count()) === 1, 'My songs holds only the own ones');
    await close();
  }

  async function today() {
    {
      const { page, text, tap, read, shot, close } = await openAt(SPRING, { progress: player(8, SPRING) });
      ok(/Step 9 of 15/.test(await text('.bp-card')), 'In spring the winter step is not counted', await text('.bp-card .bp-small'));
      ok(/Two of three sessions this week/.test(await text('.bp-card')), 'The week in words');
      ok((await page.locator('[data-do=short]').count()) === 1, 'Five minutes are offered once the step has begun');
      ok((await text('.bp-card .bp-say')).startsWith('Goal: '), 'What the player can not do yet is called a goal');
      await tap('[data-do=start]');
      await tap('[data-do=leave]');
      await goAlong(page, (day) => { day.index = day.blocks.findIndex((block) => block.kind === 'drill'); day.seconds = 300; });
      await tap('[data-do=home]');
      const goOn = await text('.bp-begin [data-do=start]');
      ok(/^Go on: .+ minutes$/.test(goOn), 'After leaving, today names what comes next', goOn);
      ok(/Three of three/.test(await text('.bp-card')) && (await page.locator('.bp-week .on').count()) === 3, 'What was played counts in the week already', await text('.bp-card .bp-small'));
      ok((await read('guitair.lessons')).sessions.length === 2, 'It is not written down as long as it can go on');
      await shot('shell-kept.png');
      await tap('[data-do=road]');
      ok((await text('.bp-about [data-do=start]')) === goOn && (await page.locator('.bp-about [data-do=anew]').count()) === 1, 'The road offers the same with the same words', await text('.bp-about [data-do=start]'));
      await tap('.bp-about [data-do=start]');
      ok((await page.locator('main[data-kind=drill]').count()) === 1, 'Go on leads to the same part');
      await tap('[data-do=leave]');
      // The iPad lies there for a day, with the app open.
      await page.clock.fastForward(DAY);
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      await page.clock.runFor(100);
      ok(/^Start/.test(await text('[data-do=start]')) && (await read('guitair.lessons')).sessions.length === 3, 'A day later the session that was left is written down and a new one waits');
      await close();
    }
    {
      // The iPad is put away in the middle of a session, without a tap on X.
      const { page, text, tap, read, close } = await openAt(SPRING, { progress: player(8, SPRING) });
      const lookAgain = async (after) => {
        await page.clock.fastForward(after);
        await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
        await page.clock.runFor(100);
      };
      await tap('[data-do=start]');
      await lookAgain(60_000);
      ok((await page.locator('main[data-kind=ready]').count()) === 1, 'After a look at the tuner the session is still there');
      await tap('[data-do=leave]');
      await goAlong(page, (day) => { day.index = day.blocks.findIndex((block) => block.kind === 'drill'); day.seconds = 300; });
      await page.clock.fastForward(170 * 60_000);
      await tap('[data-do=home]');
      await tap('[data-do=start]');
      await lookAgain(20 * 60_000);
      ok((await page.locator('main[data-kind=drill]').count()) === 1, 'So is one that was left before and goes on');
      await lookAgain(DAY);
      ok(/^Start/.test(await text('[data-do=start]')) && (await read('guitair.lessons')).sessions.length === 3, 'A day later the start page stands there, and the session is written down', await text('main'));
      await lookAgain(DAY);
      ok((await read('guitair.lessons')).sessions.length === 3, 'It is written down only once');
      await close();
    }
    {
      const progress = { ...player(3, SPRING), start: 'finding' };
      const { text, close } = await openAt(SPRING, { progress });
      ok((await text('.bp-card h1')) === 'Find your place', 'As long as quick checks come next, today says so', await text('.bp-card'));
      await close();
    }
    {
      const progress = player(8, SPRING);
      progress.sessions = progress.sessions.map((s) => ({ ...s, step: STEPS[7] }));
      const { page, close } = await openAt(SPRING, { progress });
      ok((await page.locator('[data-do=short]').count()) === 0, 'Five minutes are not offered before the step has begun');
      await close();
    }
    {
      const { text, tap, close } = await openAt(SPRING, { progress: player(16, SPRING) });
      ok(/All 16 steps are done/.test(await text('.bp-card')), 'After the last step the winter step still counts, because it was finished', await text('.bp-card .bp-small'));
      await tap('[data-do=road]');
      ok(/done/.test(await text('.bp-about')), 'The road is all done and can still be opened');
      await close();
    }
    const { text, close } = await openAt(SPRING + 30 * DAY, { progress: player(8, SPRING) });
    ok((await text('.bp-card h1')) === 'Songs you know first' && /4 weeks ago/.test(await text('.bp-card')), 'After a long pause today says what comes', await text('.bp-card .bp-say'));
    await close();
  }

  async function threeSongs() {
    for (const [name, now, n] of [['the first step', SPRING, 0], ['spring', SPRING, 5], ['winter', WINTER, 8], ['the end', WINTER, 16]]) {
      const at = (ago, times) => ({ at: now - ago * DAY, times });
      const { page, tap, close } = await openAt(now, { progress: player(n, now), stored: n ? { 'guitair.played': { sb: at(1, 1), hn: at(2, 7), wt: at(3, 2), gone: at(0, 9) } } : {} });
      const list = await offers(page);
      ok(list.length === 3 && new Set(list.map((o) => o.id)).size === 3, `Three different songs: ${name}`, JSON.stringify(list));
      if (n) ok(list[0].id === 'sb' && list[0].label === 'Last played' && list[1].id === 'hn' && list[1].label === 'A favourite', `The last one and a favourite: ${name}`, JSON.stringify(list));
      if (now === WINTER) ok(library.songs.find((s) => s.id === list[2].id).shelf === 'xmas', `A Christmas song in winter: ${name}`, list[2].id);
      if (name === 'spring') {
        // On an iPad that needs half a second to draw the song, the second tap comes when it has just appeared.
        await page.evaluate(() => new MutationObserver((_, me) => {
          if (!document.querySelector('.bp-stage')) return;
          me.disconnect();
          for (const from = performance.now(); performance.now() - from < 500;);
        }).observe(document.body, { childList: true, subtree: true }));
        await page.locator('.bp-three button').first().dblclick();
        await page.clock.runFor(700);
        ok((await page.locator('.bp-stage.on').count()) === 1, 'One tap and the song plays, and a double tap does not pause it');
      }
      await close();
    }
  }

  async function road() {
    {
      const { page, text, tap, read, shot, close } = await openAt(SPRING, { progress: player(8, SPRING) });
      await tap('[data-do=road]');
      ok((await page.locator('.bp-stages li').count()) === 15 && !(await page.locator('[data-step=four-fingers-b7]').count()), 'In spring the road has 15 steps');
      const ground = (selector) => page.locator(selector).evaluate((el) => getComputedStyle(el).backgroundColor);
      ok((await ground('.bp-stages li.now i')) === (await ground('.app')), 'The present step is an empty circle');
      ok(/New chords: Am, C, Fmaj7/.test(await text('.bp-about')), 'The new chords of a step', await text('.bp-about'));
      ok(await page.locator('.bp-about a').evaluateAll((list) => list.length > 1 && list.every((a) => a.target === '_blank' && a.href.startsWith('https://'))), 'Whose ideas are in it, with links that open outside');
      await shot('shell-road.png');
      await tap('.bp-about [data-song=ag]');
      ok((await text('.bp-stage')).includes('Amazing Grace'), 'A song of the step opens');
      await tap('[data-do=leave]');
      ok(!((await read('guitair.played')) || {}).ag, 'It changes nothing in how the song itself is left');

      await tap(`[data-step=${STEPS[10]}]`);
      await page.locator('[data-do=pick]').dblclick();
      await page.clock.runFor(700);
      ok((await page.locator('.bp-about').count()) === 1 && /Step 11, you are here/.test(await text('.bp-about')), 'A later step can be chosen, and a double tap starts nothing', await text('main'));
      await tap('[data-do=home]');
      ok(/Step 11 of 15/.test(await text('.bp-card')), 'Today follows');
      await tap('[data-do=road]');
      await tap('[data-do=unpick]');
      ok(/Step 9, you are here/.test(await text('.bp-about')), 'It can be taken back');

      const before = await read('guitair.lessons');
      await tap('[data-step=one-finger-stays]');
      ok(/Step 5, done/.test(await text('.bp-about')) && /You can change/.test(await text('.bp-about')), 'A finished step says what the player can do');
      await tap('[data-do=pick]');
      ok(/Step 5, you are here/.test(await text('.bp-about')) && !(await read('guitair.lessons')).done['one-finger-stays'], 'A finished step can be worked on again');
      await tap('[data-do=songs]');
      ok((await page.locator('section.now [data-song=wt]').count()) === 1, 'Its chords stay known meanwhile');
      await tap('[data-do=road]');
      await tap('[data-do=unpick]');
      const after = await read('guitair.lessons');
      const same = (what) => JSON.stringify(Object.entries(after[what]).sort()) === JSON.stringify(Object.entries(before[what]).sort());
      ok(same('done') && same('cards'), 'Taken back, it is finished as before');
      await close();
    }
    const { page, text, tap, close } = await openAt(WINTER, { progress: player(8, WINTER) });
    ok(/Step 9 of 16/.test(await text('.bp-card')), 'In winter the road has 16 steps');
    await tap('[data-do=road]');
    ok((await page.locator('[data-step=four-fingers-b7]').innerText()).startsWith('14'), 'The winter step stands at its place');
    await close();
    {
      // The winter step is the next one and has not been begun. One that was begun is finished in any season.
      const progress = player(13, WINTER);
      const { page, text, tap, close } = await openAt(WINTER, { progress: { ...progress, sessions: progress.sessions.map((s) => ({ ...s, step: STEPS[12] })) } });
      await tap('[data-do=road]');
      const first = await text('.bp-about');
      await tap(`[data-step=${STEPS[10]}]`);
      await tap('[data-do=pick]');
      for (const days of [16, 15]) await page.clock.fastForward(days * DAY); // more than 24 days at once are too many for it
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      await page.clock.runFor(100);
      ok(/Step 14, you are here/.test(first) && /Step 11, you are here/.test(await text('.bp-about')) && !(await page.locator('[data-do=unpick]').count()), 'After Christmas there is no way back to the winter step', await text('.bp-about'));
      await close();
    }
  }

  async function songList() {
    {
      const { page, text, tap, shot, close } = await openAt(SPRING, { progress: player(5, SPRING) }); // tab comes next
      await tap('[data-do=songs]');
      const ids = (group) => page.locator(`.bp-list section.${group} [data-song]`).evaluateAll((list) => list.map((b) => b.dataset.song));
      const known = new Set(['Em', 'D6/9', 'E', 'E5', 'A5', 'A', 'D']);
      const all = library.songs.filter((s) => s.chords.join(' ').replace(/\*/g, '').split(' ').filter(Boolean).every((c) => known.has(c))).map((s) => s.id);
      ok(JSON.stringify((await ids('now')).sort()) === JSON.stringify(all.sort()), '"You can play these now" holds exactly the songs whose chords are known', `${await ids('now')} / ${all}`);
      ok((await ids('tune')).length === 0, 'Tunes are not promised before the step about tab');
      ok(/ G step 8$/.test(await text('section.near [data-song=ts]')), 'The missing chord and its step stand beside the song', await text('section.near [data-song=ts]'));
      for (const [word, id] of [['frere', 'fj'], ['im yours', 'iy'], ["I'm Yours", 'iy'], ['jingle  bells', 'jb'], ['beatles shout', 'ts'], ['raven', 'rr']]) {
        await page.getByLabel('Search all songs').fill(word);
        ok((await page.locator(`.bp-list [data-song=${id}]`).count()) === 1, `The search finds "${word}"`);
      }
      await page.getByRole('button', { name: 'Clear the search' }).click();
      await page.getByRole('button', { name: 'Christmas', exact: true }).click();
      ok((await page.locator('.bp-list [data-song=sb]').count()) === 0, 'A shelf shows only its songs');
      await page.getByLabel('Search all songs').fill('stand');
      ok((await page.locator('.bp-list [data-song=sb]').count()) === 1, 'The search looks through all songs, also from a shelf');
      await page.getByLabel('Search all songs').fill('nothing like this');
      ok(/no song with this name/.test(await text('.bp-none')), 'An empty result says so and offers to add one');
      await tap('[data-do=home]');
      await tap('[data-do=songs]');
      ok((await page.getByLabel('Search all songs').inputValue()) === '', 'Opened from the menu the search is empty');
      await page.locator('.bp-list [data-song=wy]').scrollIntoViewIfNeeded();
      const top = await page.locator('.bp-list').evaluate((el) => el.scrollTop);
      await tap('.bp-list [data-song=wy]');
      await tap('[data-do=leave]');
      const back = await page.locator('.bp-list').evaluate((el) => el.scrollTop);
      ok(top > 100 && Math.abs(back - top) < 2, 'After a song the list is where it was', `${top} and ${back}`);
      ok((await page.getByRole('button', { name: 'My songs', exact: true }).count()) === 0, 'An empty shelf is not shown');
      await tap('[data-do=add]');
      ok((await page.locator('.import:visible').count()) === 1, 'Add a song opens the page for it');
      await shot('shell-add.png');
      await close();
    }
    const { page, text, tap, close } = await openAt(SPRING, { progress: player(6, SPRING) });
    await tap('[data-do=songs]');
    ok(/ G D7 \+1$/.test(await text('section.tune [data-song=sn]')), 'After the step about tab the tunes can be played, and their new chords are named', await text('section.tune [data-song=sn]').catch(() => 'not there'));
    await close();
  }

  /** A song is read while the player does something else. */
  async function reading() {
    const { page, claude, text, tap, close } = await openAt(SPRING, { progress: player(8, SPRING), before: `localStorage.setItem('guitair.apiKey', '${KEY}');` });
    const dot = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
    claude.hold();
    await tap('[data-do=songs]');
    await tap('[data-do=add]');
    await page.getByLabel('Choose files').first().setInputFiles({ name: 'sheet.png', mimeType: 'image/png', buffer: dot });
    await page.locator('.import:visible').getByRole('button', { name: 'Read with Claude' }).click();
    await tap('[data-do=home]');
    const mark = () => page.locator('.bp-top:visible .bp-mark').evaluateAll((list) => list.map((el) => el.getAttribute('aria-label')).join());
    ok((await mark()) === 'Claude is reading', 'While a song is read, the menu has a sign for it', await mark());
    await tap('[data-do=start]');
    claude.release();
    await tap('[data-do=leave]');
    await page.getByLabel('Claude has read your song').first().waitFor();
    await tap('[data-do=songs]');
    ok((await text('[data-do=add]')) === 'Claude has read your song', 'It was read during a session, and the way to it stands in the song list');
    await tap('[data-do=add]');
    await page.locator('.review:visible').getByRole('button', { name: /^Save/ }).click();
    await page.locator('.bp-stage').waitFor();
    ok((await text('.bp-stage')).includes('Test Waltz'), 'Saved, it opens on the stand');
    await tap('[data-do=leave]');
    ok((await page.locator('.bp-list em').count()) === 1 && (await mark()) === '', 'After it the list shows the new song, and the sign is gone', await mark());

    // An answer whose notes cannot be drawn. It is stored, so it would break the page again every time.
    await tap('[data-do=add]');
    await page.getByLabel('Choose files').first().setInputFiles({ name: 'sheet.png', mimeType: 'image/png', buffer: dot });
    await page.evaluate(() => { console.error = () => {}; window.whole = window.ResizeObserver; window.ResizeObserver = class { constructor() { throw new Error('broken on purpose'); } }; });
    await page.locator('.import:visible').getByRole('button', { name: 'Read with Claude' }).click();
    ok(/This page has a problem/.test(await text('.bp-broken')), 'A song that cannot be shown says so');
    await page.evaluate(() => { window.ResizeObserver = window.whole; });
    await tap('.bp-broken [data-do=back]');
    await tap('[data-do=songs]');
    await tap('[data-do=add]');
    ok(await page.locator('.import:visible').getByText('Your pages').waitFor().then(() => true, () => false) && (await mark()) === '', 'It is gone then, and its pages can be read again', await mark());
    await close();
  }

  async function troubles() {
    {
      const full = () => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; };
      const { page, text, tap, close } = await openAt(SPRING, { before: `(${full})(); Object.defineProperty(sessionStorage, 'filled', { value: '1' });` });
      ok(/keeps nothing/.test(await text('.bp-trouble')), 'The app says when the device keeps nothing');
      await page.locator('.bp-trouble').getByRole('button', { name: 'Close' }).click();
      await tap('[data-instrument=piano]');
      await tap('[data-instrument=guitar]');
      ok((await page.locator('.bp-trouble').count()) === 0, 'The message can be closed, and does not come back with the next tap');
      await tap('[data-do=songs]');
      ok((await page.locator('.bp-list [data-song]').count()) === library.songs.length, 'The songs are still there');
      await close();
    }
    {
      // A new iPad, and the backup of the old one.
      const { page, text, tap, close } = await openAt(SPRING);
      await tap('[data-do=settings]');
      const backup = { app: 'GuitAIr', version: 1, songs: [own('my-1', 'Test Waltz', 'sn')], lessons: player(8, SPRING), played: { 'my-1': { at: SPRING - DAY, times: 3 } } };
      await page.locator('.settings input[type=file]').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
      await page.getByText(/^Added from the backup: /).waitFor();
      await tap('[data-do=home]');
      ok(/Step 9 of 15/.test(await text('.bp-card')) && (await offers(page))[0].id === 'my-1', 'After restoring a backup the start page is the one of the old device', await text('main'));
      await close();
    }
    const { page, text, close } = await openAt(SPRING, { progress: player(5, SPRING) });
    await page.locator('[data-do=songs]').first().click();
    // The stand can not measure its page, so it breaks. The words of the error are not a problem of this test.
    await page.evaluate(() => { console.error = () => {}; window.ResizeObserver = class { constructor() { throw new Error('broken on purpose'); } }; });
    await page.locator('.bp-list [data-song=wt]').click();
    ok(/This page has a problem/.test(await text('.bp-broken')), 'A broken page says so');
    await page.clock.runFor(400); // right after the stand has gone a tap would count as the second half of a double tap
    await page.locator('.bp-broken [data-do=songs]').click();
    ok((await page.locator('.bp-list').count()) === 1, 'The three places can still be reached from it');
    await close();
  }

  /** A session that goes on with the longest name there is. */
  const longest = (el) => { el.textContent = 'Go on: Rockin’ Around the Christmas Tree'; el.parentElement.classList.add('long'); };

  /** The start page, the road with every step, the list and the first screen in one size of the window. */
  async function size(width, height) {
    const wrong = [];
    const { page, tap, close } = await openAt(WINTER, { progress: player(8, WINTER), viewport: { width, height } });
    const check = async (name) => wrong.push(...(await faults(page)).map((fault) => `${name}: ${fault}`));
    await check('today');
    await tap('[data-do=start]');
    await tap('[data-do=leave]');
    await goAlong(page, (day) => { day.index = 1; });
    await tap('[data-do=home]');
    await page.locator('.bp-begin [data-do=start] span').evaluate(longest);
    await check('today, go on');
    await tap('[data-do=road]');
    await page.locator('.bp-about [data-do=start] span').evaluate(longest);
    await check('road, go on');
    for (const id of STEPS) { await page.locator(`[data-step=${id}]`).click(); await check(`road, ${id}`); }
    await tap('[data-do=songs]');
    await check('songs');
    if (await page.locator('.bp-list').evaluate((el) => el.scrollWidth > el.clientWidth + 1)) wrong.push('the list scrolls sideways');
    await close();
    const first = await openAt(SPRING, { viewport: { width, height }, songs: [own('my-1', 'Test Waltz', 'sn'), own('my-2', 'Our Summer Song', 'sb')] });
    wrong.push(...(await faults(first.page)).map((fault) => `first: ${fault}`));
    await first.close();
    ok(wrong.length === 0, `Everything has its place at ${width}x${height}`, wrong.slice(0, 6).join('; '));
  }

  /** How the steps of the Road and the card below them lie: how far the lowest step reaches into the card, how far the
      page has to be moved to see all of it, and whether anything reaches out of the card. */
  const roadFit = (page) => page.evaluate(() => {
    const road = document.querySelector('.bp-road');
    const card = document.querySelector('.bp-about');
    const box = card.getBoundingClientRect();
    const low = Math.max(...[...document.querySelectorAll('.bp-stages li button')].map((el) => el.getBoundingClientRect().bottom));
    const inside = Math.max(...[...card.querySelectorAll('*')].map((el) => el.getBoundingClientRect().bottom));
    return { over: Math.round(low - box.top), scroll: road.scrollHeight - road.clientHeight, out: Math.round(inside - box.bottom) };
  });

  /** The smaller iPad on its side, 1194 by 834. The Road is the fullest page: no step may lie on the card below it. The
      step the player is on is seen without moving the page, and no other step needs more than a small move. */
  async function small() {
    const [width, height] = [1194, 834];
    const wrong = [];
    const { page, tap, close } = await openAt(WINTER, { progress: player(8, WINTER), viewport: { width, height } });
    wrong.push(...(await faults(page)).map((fault) => `today: ${fault}`));
    await tap('[data-do=road]');
    wrong.push(...(await faults(page)).map((fault) => `road, as it opens: ${fault}`));
    let most = 0;
    for (const id of STEPS) {
      await page.locator(`[data-step=${id}]`).click();
      const fit = await roadFit(page);
      most = Math.max(most, fit.scroll);
      if (fit.over > 0) wrong.push(`road, ${id}: the steps lie ${fit.over} px on the card`);
      if (fit.out > 0) wrong.push(`road, ${id}: the card is ${fit.out} px too short for what stands in it`);
      if (fit.scroll > 64) wrong.push(`road, ${id}: the page has to be moved by ${fit.scroll} px`);
      wrong.push(...(await faults(page)).filter((fault) => !(fit.scroll > 0 && / is outside$/.test(fault))).map((fault) => `road, ${id}: ${fault}`));
    }
    // The last step, chosen: then the card holds two buttons.
    await page.clock.runFor(700);
    await page.locator('.bp-about [data-do=pick]').click();
    await page.clock.runFor(700);
    const picked = await roadFit(page);
    if (picked.over > 0 || picked.out > 0 || picked.scroll > 64) wrong.push(`road, the last step chosen: ${JSON.stringify(picked)}`);
    await tap('[data-do=songs]');
    wrong.push(...(await faults(page)).map((fault) => `songs: ${fault}`));
    await close();
    ok(wrong.length === 0, `Everything has its place at ${width}x${height}, and no step of the Road lies on the card (the page moves by ${most} px at most)`, [...new Set(wrong)].slice(0, 6).join('; '));
  }

  await Promise.all([
    firstEvening().then(threeSongs),
    today().then(troubles).then(reading),
    road().then(songList),
    size(1376, 1032).then(() => size(1376, 940)).then(() => size(1032, 1376)).then(small),
  ]);
};
