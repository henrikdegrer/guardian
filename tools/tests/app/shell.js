// What holds the app together: the first screen, today, the road, the song list, and what happens when something goes wrong.
// The clock of the page is turned forward, so nothing here waits for music.
const fs = require('fs');
const path = require('path');
const { library, KEY, brassy, signsIn, answerTicks } = require('./kit');

const guitar = fs.readFileSync(path.resolve(__dirname, '../../../app/src/lessons/guitar.ts'), 'utf8');
const STEPS = [...guitar.matchAll(/^ {4}id: '([^']+)'/gm)].map(([, id]) => id);
/** "Step 9 of 19", as Today says it outside winter to a player who has not done the winter step. */
const at = (n) => new RegExp(`Step ${n} of ${STEPS.length - 1}\\b`);
const DAY = 86_400_000;
const SPRING = +new Date('2027-04-08T18:00:00'); // a Thursday
const WINTER = +new Date('2027-12-09T18:00:00');

/** The first day of every step that is finished, as the app itself keeps it, so that a state can be compared as a whole. */
const firstsOf = (done) => ({ changes: {}, tempos: {}, songs: {}, steps: Object.fromEntries(Object.entries(done).map(([id, { at }]) => [id, at])), many: {} });
/** A player who has finished the first `n` steps and has begun the next one. */
function player(n, now) {
  const done = Object.fromEntries(STEPS.slice(0, n).map((id, i) => [id, { at: now - (n - i) * DAY, how: 'lesson' }]));
  const cards = Object.fromEntries(STEPS.slice(0, n).map((id) => [id, 9]));
  return { done, cards, sessions: [2, 1].map((ago) => ({ at: now - ago * DAY, step: STEPS[n] ?? '', minutes: 20, long: true })), start: 'nothing', firsts: firstsOf(done) };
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
    // "Show my place" asks about the new ticks first, and here whoever ticks something knows it.
    const tap = async (selector) => { await page.locator(selector).first().click(); await page.clock.runFor(700); if (selector === '[data-do=show]') await answerTicks(page); };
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
      if (el.matches('.bp-main, .bp-quiet, .bp-card, .bp-about, .bp-plan li, .bp-three button, .bp-firm, .bp-pill, .tiles button, .halves > div') && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)) out.push(`${name} is cut off`);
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
      // The door for someone who plays already leads to the tiles first, and only then to the first session.
      await page.locator('[data-do=plays]').dblclick();
      await page.clock.runFor(700);
      ok((await text('.bp-tiles h1')) === 'What can you play already?' && (await page.locator('.tiles button[aria-pressed=true]').count()) === 0, '"I already play a little" opens the tiles, and a double tap ticks none', await text('main'));
      await tap('.bp-tiles [data-do=back]');
      ok((await page.locator('.bp-doors').count()) === 1 && !(await read('guitair.lessons'))?.start, 'Back from the tiles the two doors are there again, and nothing is stored');
      await tap('[data-do=plays]');
      await tap('[data-do=show]');
      ok((await text('.bp-tiles h1')) === 'You begin at step 1: Sitting, tuning, first notes' && /^Step 1 begins with a quick check\.$/.test(await text('.bp-tiles .bp-say')), 'With nothing ticked the place is the first step', await text('.bp-tiles .lead'));
      await tap('[data-do=keep]');
      ok((await page.locator('.bp-doors').count()) === 1 && !(await read('guitair.lessons'))?.start, '"Leave it as it was" leads back to the doors');
      await tap('[data-do=plays]');
      await tap('[data-do=show]');
      await page.locator('[data-do=use]').dblclick();
      await page.clock.runFor(700);
      ok((await page.locator('main.bp-look[data-kind=ready][data-index="0"]').count()) === 1, 'With nothing ticked the first session begins as before, and a double tap does not go on in it', await text('main'));
      await tap('[data-do=leave]');
      ok((await page.locator('.bp-doors').count()) === 1, 'Left at once, the two doors are there again');
      ok((await read('guitair.lessons')).start === 'finding' && !(await read('guitair.moved')), 'Nothing was left out, so there is nothing to take back');
      await tap('[data-do=new]');
      await tap('[data-do=leave]');
      await goAlong(page, (day) => { day.index = 1; });
      await tap('[data-do=home]');
      ok(/^Go on: /.test(await text('.bp-begin [data-do=start]')), 'Left in the middle, the session can go on', await text('.bp-card'));
      ok((await read('guitair.lessons')).start === 'nothing', 'The door is remembered');
      await close();
    }
    const { page, text, tap, close } = await openAt(SPRING, { songs: [own('my-1', 'Test Waltz', 'sn')] });
    // They are read from the device after the page has come up.
    await page.locator('.bp-card', { hasText: 'Your own song is still here' }).waitFor({ timeout: 4000 }).catch(() => undefined);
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
      ok(/Step 9 of 19/.test(await text('.bp-card')), 'In spring the winter step is not counted', await text('.bp-card .bp-small'));
      ok(/Two of three sessions this week/.test(await text('.bp-card')), 'The week in words');
      ok((await page.locator('[data-do=short]').count()) === 1, 'Five minutes are offered once the step has begun');
      ok((await text('.bp-card .bp-say')).startsWith('Goal: '), 'What the player can not do yet is called a goal');
      await tap('[data-do=start]');
      await tap('[data-do=leave]');
      await goAlong(page, (day) => { day.index = day.blocks.findIndex((block) => block.kind === 'drill'); day.seconds = 300; });
      await tap('[data-do=home]');
      const goOn = await text('.bp-begin [data-do=start]');
      ok(/^Go on: .+ minutes$/.test(goOn), 'After leaving, today names what comes next', goOn);
      ok(/This week is full: three sessions/.test(await text('.bp-card')) && (await page.locator('.bp-week .on').count()) === 3, 'What was played counts in the week already', await text('.bp-card .bp-small'));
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
      const { text, tap, close } = await openAt(SPRING, { progress: player(20, SPRING) });
      ok(/All 20 steps are done/.test(await text('.bp-card')), 'After the last step the winter step still counts, because it was finished', await text('.bp-card .bp-small'));
      await tap('[data-do=road]');
      ok(/done/.test(await text('.bp-about')), 'The road is all done and can still be opened');
      await close();
    }
    const { text, close } = await openAt(SPRING + 30 * DAY, { progress: player(8, SPRING) });
    ok((await text('.bp-card h1')) === 'Songs you know first' && /4 weeks ago/.test(await text('.bp-card')), 'After a long pause today says what comes', await text('.bp-card .bp-say'));
    await close();
  }

  async function threeSongs() {
    for (const [name, now, n] of [['the first step', SPRING, 0], ['spring', SPRING, 5], ['winter', WINTER, 8], ['the end', WINTER, 20]]) {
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
      ok((await page.locator('.bp-stages li').count()) === 19 && !(await page.locator('[data-step=four-fingers-b7]').count()), 'In spring the road has 19 steps');
      const ground = (selector) => page.locator(selector).evaluate((el) => getComputedStyle(el).backgroundColor);
      ok((await ground('.bp-stages li.now i')) === (await ground('.app')), 'The present step is an empty circle');
      ok(/New chords: Am, C, Fmaj7/.test(await text('.bp-about')), 'The new chords of a step', await text('.bp-about'));
      ok((await page.locator('.bp-about [data-read]').allInnerTexts()).join('|') === 'The 5 cards|4 common mistakes' && !(await page.locator('.bp-about a').count()), 'What can be read of a step, with its real numbers. Whose ideas are in it stands on the page that opens');
      await tap('.bp-about [data-read=card]');
      ok(await page.locator('.bp-read .from a').evaluateAll((list) => list.length > 1 && list.every((a) => a.target === '_blank' && a.href.startsWith('https://'))), 'Whose ideas are in it, with links that open outside');
      await tap('.bp-read [data-do=leave]');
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
      ok(/Step 11 of 19/.test(await text('.bp-card')), 'Today follows');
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
    ok(/Step 9 of 20/.test(await text('.bp-card')), 'In winter the road has 20 steps');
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
      for (const [word, id] of [['frere', 'fj'], ['im yours', 'iy'], ["I'm Yours", 'iy'], ['jingle  bells', 'jb'], ['beatles shout', 'ts'], ['raven', 'rr'], ['stilla natt', 'sn'], ['björnen sover', 'gn'], ['itsy bitsy', 'iv'], ['morgonstämning', 'mm'], ['day by day', 'bd'], ['children of the heavenly father', 'try'], ['my bonnie lies over the ocean', 'bon']]) {
        await page.getByLabel('Search all songs').fill(word);
        ok((await page.locator(`.bp-list [data-song=${id}]`).count()) === 1, `The search finds "${word}"`);
      }
      // The key, the time and the hints under a title are no names: "jo" is not to find every song in a major key.
      await page.getByLabel('Search all songs').fill('jo');
      const jo = await page.locator('.bp-list [data-song]').count();
      const beside = [];
      for (const word of ['major', '4/4', 'chorus']) { await page.getByLabel('Search all songs').fill(word); if (await page.locator('.bp-list [data-song]').count()) beside.push(word); }
      ok(jo >= 5 && jo < 25 && !beside.length, 'It looks only for names and artists', `"jo" finds ${jo} songs; found something: ${beside}`);
      await page.getByRole('button', { name: 'Clear the search' }).click();
      await page.getByRole('button', { name: 'Christmas', exact: true }).click();
      ok((await page.locator('.bp-list [data-song=sb]').count()) === 0, 'A shelf shows only its songs');
      // The songs with a melody have a sign, everywhere in the list. A riff, a picking pattern and an exercise have a tab, but no melody.
      const melodies = library.songs.filter(({ tab, meta }) => tab.length && !/riff|picking pattern|exercise/i.test(meta)).map(({ id }) => id).sort();
      const same = (ids) => JSON.stringify([...ids].sort()) === JSON.stringify(melodies);
      await page.getByRole('button', { name: 'All', exact: true }).click();
      const list = await signsIn(page);
      ok(melodies.length === 70 && same(list.marked) && list.all.length === library.songs.length && !list.wrong.length, 'Every song with a melody has the sign for it, and no other song', [...list.wrong, list.marked.join(' ')].join('\n     '));
      ok(['oj', 'gn', 'vm'].every((id) => list.marked.includes(id)) && !['wy', 'kh', 'bl', 'rf', 'bw', 'hr'].some((id) => list.marked.includes(id)), 'Not a song with chords only, not a riff and not a picking pattern', list.marked.join(' '));
      await page.getByRole('button', { name: 'With melody', exact: true }).click();
      const shelf = await signsIn(page);
      ok(same(shelf.all) && same(shelf.marked) && !shelf.wrong.length, '"With melody" shows exactly these', [...shelf.wrong, shelf.all.join(' ')].join('\n     '));
      await tap(`.bp-list [data-song=${shelf.all[0]}]`);
      await tap('[data-do=leave]');
      ok((await page.getByRole('button', { name: 'With melody', exact: true }).getAttribute('aria-pressed')) === 'true' && same((await signsIn(page)).all), 'After a song it still shows them');
      await page.getByLabel('Search all songs').fill('jingle bell');
      const found = await signsIn(page);
      ok(found.all.includes('jr') && found.marked.join() === 'jb', 'What the search finds has the sign as well', JSON.stringify(found));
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
      ok(/Step 9 of 19/.test(await text('.bp-card')) && (await offers(page))[0].id === 'my-1', 'After restoring a backup the start page is the one of the old device', await text('main'));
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

  /** The same things, in whatever order they were written. */
  const sorted = (thing) => JSON.stringify(thing, (_, value) => (value && typeof value === 'object' && !Array.isArray(value) ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1))) : value));
  /** What is stored, without the parts that are empty: the app writes all of them down, a player of this test has only some. */
  const whole = (progress) => sorted(Object.fromEntries(Object.entries(progress ?? {}).filter(([, value]) => !(value && typeof value === 'object' && !Object.keys(value).length))));
  const twice = async (page, selector) => { await page.locator(selector).first().dblclick(); await page.clock.runFor(700); if (selector === '[data-do=show]') await answerTicks(page); };
  const noSession = async (page) => (await page.locator('main.bp-look').count()) === 0 && (await page.locator('.bp-stage').count()) === 0;
  const colours = (page, selector) => page.locator(selector).first().evaluate((el) => { const look = getComputedStyle(el); return [look.backgroundColor, look.borderTopColor, look.color, look.backgroundImage]; });

  /** The steps with four new chords: on the page before a skip every box stays in its column, and the last shape of G has its whole name. */
  async function fourChords() {
    for (const [width, height] of [[1376, 894], [1194, 834], [1032, 1238]]) for (const [n, names] of [[16, 'Dsus4, Dsus2, Asus4, Asus2'], [17, 'G 1-2-3-4, Em7, A7sus4, Cadd9']]) {
      const { page, tap, close } = await openAt(SPRING, { progress: player(n, SPRING), viewport: { width, height } });
      await tap('.bp-card [data-do=skip]');
      const { said, boxes, out } = await page.locator('.bp-move .halves > div').first().evaluate((column) => {
        const edge = column.getBoundingClientRect();
        const outside = [...column.querySelectorAll('p, b, .chordbox')].filter((el) => { const box = el.getBoundingClientRect(); return box.right > edge.right + 1 || box.left < edge.left - 1; });
        return { said: column.innerText.replace(/\s+/g, ' '), boxes: column.querySelectorAll('.chordbox').length, out: outside.map((el) => el.textContent) };
      });
      ok(boxes === 4 && !out.length && said.includes(`New chords: ${names}`), `Step ${n + 1} is left out: its four boxes stay in their column at ${width} × ${height}`, JSON.stringify({ said, out }));
      await close();
    }
  }

  /** Skip ahead: the pill on Today, the page before the skip, what is stored, the Road, and the way back. */
  async function skipping() {
    {
      const { page, text, tap, read, shot, close } = await openAt(SPRING, { progress: player(8, SPRING) });
      ok(brassy(await colours(page, '.bp-begin [data-do=start]')), 'The button that starts is of brass, so this test can tell brass from the rest');
      const pill = await page.locator('.bp-card .bp-small [data-do=skip]').evaluate((el) => ({ text: el.innerText, before: el.previousElementSibling.innerText, height: el.getBoundingClientRect().height, line: el.parentElement.getBoundingClientRect().height }));
      ok(pill.text === 'Skip ahead' && at(9).test(pill.before) && pill.height >= 44 && pill.line < 30, 'Today has the pill "Skip ahead" directly after the number of the step, and its line is no higher for it', JSON.stringify(pill));
      ok(!brassy(await colours(page, '.bp-card [data-do=skip]')) && (await page.locator('.bp-card [data-do=unmove]').count()) === 0 && (await page.locator('.bp-begin button').count()) === 2, 'It is not brass, the row of the brass button is as it was, and there is nothing to take back', (await colours(page, '.bp-card [data-do=skip]')).join());
      const before = await read('guitair.lessons');
      await twice(page, '.bp-card [data-do=skip]');
      ok((await text('.bp-move h1')) === 'Skip to step 10?', 'It opens the page before the skip, and a double tap skips nothing', await text('main'));
      const said = await text('.bp-move .bp-card');
      ok(/You leave out Step 9 · C and Am New chords: Am, C, Fmaj7 /.test(said) && /You did 2 of about 12 sessions/.test(said) && /You land on Step 10 · Never a late beat Goal: get through a whole song/.test(said), 'The page says what is left out and where the player lands', said);
      ok(/Songs: Riptide, Have You Ever Seen the Rain, Amazing Grace and 3 more You did/.test(said) && (await page.locator('.bp-move .chordbox').count()) === 3, 'With its chord boxes and its songs, of which three are named and the rest are counted', said);
      ok(said.includes('A step you leave out is not lost. It comes back once as a short check, after a week. On the Road you can take it after all.'), 'And that a step that is left out is not lost');
      ok(!brassy(await colours(page, '.bp-move [data-do=skip]')) && (await text('.bp-move [data-do=skip]')) === 'Skip to step 10' && (await page.locator('.bp-move .bp-main').count()) === 0, 'The button that skips names the step and is not brass', (await colours(page, '.bp-move [data-do=skip]')).join());
      ok(whole(await read('guitair.lessons')) === whole(before) && !(await read('guitair.moved')), 'Nothing is stored before the button that skips');
      await shot('shell-skip.png');
      await page.reload();
      await page.locator('.bp-top').first().waitFor();
      ok(at(9).test(await text('.bp-card')) && whole(await read('guitair.lessons')) === whole(before) && !(await read('guitair.moved')), 'A reload in the middle leaves everything as it was', await text('.bp-card'));

      // Another place to land on, and the skip itself.
      await tap('.bp-card [data-do=skip]');
      await twice(page, `[data-stop=${STEPS[11]}]`);
      ok((await text('.bp-move h1')) === 'Skip to step 12?' && whole(await read('guitair.lessons')) === whole(before), 'A double tap on a stop chooses it and skips nothing', await text('.bp-move h1'));
      const far = await text('.bp-move .bp-card');
      ok((await text('.bp-move h1')) === 'Skip to step 12?' && /9 · C and Am · Am, C, Fmaj7 10 · Never a late beat 11 · Chords that lead home · D7, A7, E7 You land on Step 12 · The strum with a gap/.test(far), 'A tap on a later stop moves the landing place, and every step that is left out has its line', far);
      ok((await page.locator(`[data-stop=${STEPS[11]}]`).getAttribute('aria-pressed')) === 'true' && (await page.locator(`[data-stop=${STEPS[3]}]`).isDisabled()) && (await page.locator(`[data-stop=${STEPS[9]}]`).getAttribute('aria-label')) === 'Step 10, Never a late beat, you leave it out', 'The stops say what happens to them', await page.locator(`[data-stop=${STEPS[9]}]`).getAttribute('aria-label'));
      await shot('shell-skip-far.png');
      await twice(page, '.bp-move [data-do=skip]');
      ok(at(12).test(await text('.bp-card')) && (await text('.bp-card h1')) === 'The strum with a gap' && await noSession(page), 'Today shows the step the page named, and a double tap starts nothing', await text('main'));
      const after = await read('guitair.lessons');
      const left = [8, 9, 10].map((n) => after.done[STEPS[n]]);
      ok(left.every((entry) => entry?.how === 'skipped' && entry.at === left[0].at) && Object.keys(after.done).length === 11 && whole({ ...after, done: before.done }) === whole(before), 'The steps before it are stored as left out, all at the same moment, and nothing else has changed', JSON.stringify(after.done));
      const moved = await read('guitair.moved');
      ok(moved?.from === STEPS[8] && Object.keys(moved.done).length === 3 && (await text('.bp-card [data-do=unmove]')) === 'Back to step 9' && (await text('.bp-card [data-do=skip]')) === 'Skip ahead', 'What the skip changed is kept, and Today offers the way back beside the pill', JSON.stringify(moved));
      ok(!brassy(await colours(page, '.bp-card [data-do=unmove]')), 'The way back is not brass either');
      await shot('shell-skipped.png');
      await page.reload();
      await page.locator('.bp-top').first().waitFor();
      ok((await text('.bp-card [data-do=unmove]')) === 'Back to step 9', 'The way back is still there when the app starts again');

      // The Road: a step that was left out has a state of its own.
      await tap('[data-do=road]');
      const stop = page.locator(`[data-step=${STEPS[8]}]`);
      ok((await page.locator('.bp-stages li.out').count()) === 3 && (await page.locator('.bp-stages li.done').count()) === 8 && (await stop.getAttribute('aria-label')) === 'Step 9, C and Am, left out', 'On the Road the steps are "left out", and are read out so', await stop.getAttribute('aria-label'));
      const signs = await page.evaluate(() => ['out', 'done'].map((state) => document.querySelector(`.bp-stages li.${state} svg path`).getAttribute('d')));
      const circle = await page.locator('.bp-stages li.out i').first().evaluate((el) => { const look = getComputedStyle(el); return [look.borderTopStyle, look.borderTopColor, look.backgroundColor, look.color]; });
      ok(signs[0] !== signs[1] && circle[0] === 'dashed' && !brassy(circle), 'A step that was left out has a dashed circle with two arrows, no tick and no brass', `${signs} ${circle}`);
      await stop.click();
      await page.clock.runFor(700);
      const box = await text('.bp-about');
      ok(/^Step 9, left out on 8 April New chords: Am, C, Fmaj7 C and Am Goal: play C and Am/.test(box) && (await text('.bp-about .do')) === 'Take this step after all', 'Its box says when it was left out and shows the goal as a goal', box);
      await shot('shell-road-out.png');
      await twice(page, '.bp-about [data-do=pick]');
      const taken = await read('guitair.lessons');
      ok(/Step 9, you are here/.test(await text('.bp-about')) && await noSession(page) && !taken.done[STEPS[8]] && taken.chosen === STEPS[8] && taken.done[STEPS[9]].how === 'skipped', '"Take this step after all" makes it the step of today, and a double tap starts nothing', await text('.bp-about'));
      ok((await text('.bp-about [data-do=unpick]')) === 'Back to step 12', 'The way back from it names the step of before');
      await tap('[data-do=unpick]');
      const given = await read('guitair.lessons');
      // Every pick that is taken back leaves the step of before behind as the chosen one. Apart from that nothing has changed.
      const asAfter = (progress) => sorted({ ...progress, chosen: undefined }) === sorted(after);
      ok(/Step 12, you are here/.test(await text('.bp-about')) && asAfter(given) && given.chosen === STEPS[11] && given.done[STEPS[8]].at === after.done[STEPS[8]].at, 'Taken back, the step is left out as before, since the same day', await text('.bp-about'));

      // A later step has two ways to it.
      await tap(`[data-step=${STEPS[14]}]`);
      ok((await text('.bp-about .do')) === 'Try this step the steps before it wait Skip to this step leaves out 2 steps', 'A later step can be tried or skipped to, and each button says what happens to the steps before it', await text('.bp-about .do'));
      await shot('shell-road-later.png');
      await tap(`[data-step=${STEPS[12]}]`);
      ok(/Skip to this step leaves out 1 step$/.test(await text('.bp-about .do')), 'One step is "1 step"', await text('.bp-about .do'));
      await tap(`[data-step=${STEPS[14]}]`);
      await twice(page, '.bp-about [data-do=skip]');
      ok((await text('.bp-move h1')) === 'Skip to step 14?' && asAfter(await read('guitair.lessons')), '"Skip to this step" opens the page with this step to land on, and a double tap skips nothing', await text('main'));
      await twice(page, '.bp-move [data-do=back]');
      ok(/^Step 14 Five songs by heart /.test(await text('.bp-about')) && await noSession(page) && asAfter(await read('guitair.lessons')), '"Back" leads to the Road again, and a double tap presses nothing there', await text('.bp-about'));
      await twice(page, '.bp-about [data-do=pick]');
      ok(/Step 14, you are here/.test(await text('.bp-about')) && await noSession(page) && (await read('guitair.lessons')).done[STEPS[8]].how === 'skipped', '"Try this step" is the old "Go to this step now": the steps before it stay as they are');
      await tap('[data-do=unpick]');

      // The way back, after two steps were tried on the Road and given back.
      await tap('[data-do=home]');
      ok((await text('.bp-card [data-do=unmove]')) === 'Back to step 9', 'After that Today still offers the way back to the step of before', await text('.bp-card .bp-small'));
      await twice(page, '.bp-card [data-do=unmove]');
      ok(at(9).test(await text('.bp-card')) && await noSession(page) && (await page.locator('.bp-card [data-do=unmove]').count()) === 0, '"Back to step 9" leads back, is gone then, and a double tap starts nothing', await text('.bp-card'));
      ok(whole(await read('guitair.lessons')) === whole(before) && !(await read('guitair.moved')), 'Everything is stored as it was before the skip, and the record of it is dropped', JSON.stringify((await read('guitair.lessons')).done));

      // A session that was left belongs to the old place: a skip writes it down and drops it.
      await tap('[data-do=start]');
      await tap('[data-do=leave]');
      await goAlong(page, (day) => { day.index = day.blocks.findIndex((block) => block.kind === 'drill'); day.seconds = 300; });
      await tap('[data-do=home]');
      ok(/^Go on: /.test(await text('.bp-begin [data-do=start]')), 'A session was left and can go on');
      await tap('.bp-card [data-do=skip]');
      await tap('.bp-move [data-do=skip]');
      const dropped = await read('guitair.lessons');
      ok(/^Start/.test(await text('.bp-begin [data-do=start]')) && !(await read('guitair.session')) && dropped.sessions.length === 3 && at(10).test(await text('.bp-card')), 'After a skip the session that was left is written down, and a new one waits at the new place', await text('.bp-card'));
      ok((await text('.bp-card [data-do=unmove]')) === 'Back to step 9', 'It was closed before the skip, so the way back is still offered');
      // The first session at the new place is over: the offer is gone, and what was kept for it is dropped.
      await tap('[data-do=start]');
      await tap('[data-do=leave]');
      await goAlong(page, (day) => { day.index = day.blocks.findIndex((block) => block.kind === 'drill'); day.seconds = 300; });
      await tap('[data-do=home]');
      ok(/^Go on: /.test(await text('.bp-begin [data-do=start]')) && (await text('.bp-card [data-do=unmove]')) === 'Back to step 9', 'While the first session at the new place can still go on, the way back stays');
      await page.clock.fastForward(DAY);
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      await page.clock.runFor(100);
      // The page is drawn again a moment later than the clock of the test says, and later still when the computer is busy.
      await page.locator('.bp-card [data-do=unmove]').waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
      ok((await read('guitair.lessons')).sessions.length === 4 && (await page.locator('.bp-card [data-do=unmove]').count()) === 0 && !(await read('guitair.moved')) && (await text('.bp-card [data-do=skip]')) === 'Skip ahead', 'After the first session at the new place the way back is gone and its record is dropped', await text('.bp-card .bp-small'));
      await tap('[data-do=road]');
      await tap(`[data-step=${STEPS[8]}]`);
      ok((await text('.bp-about .do')) === 'Take this step after all', 'The Road still takes a step back, one at a time');
      await close();
    }
    {
      // The way back keeps what was earned since: a session at the new place was left with a card shown, and then taken back.
      const { page, text, tap, read, close } = await openAt(SPRING, { progress: player(8, SPRING) });
      await tap('.bp-card [data-do=skip]');
      await tap('.bp-move [data-do=skip]');
      await tap('[data-do=start]');
      await tap('[data-do=leave]');
      await goAlong(page, (day) => { day.index = day.blocks.findIndex((block) => block.kind === 'drill'); day.seconds = 300; });
      await tap('[data-do=home]');
      await twice(page, '.bp-card [data-do=unmove]');
      const back = await read('guitair.lessons');
      ok(at(9).test(await text('.bp-card')) && /^Start/.test(await text('.bp-begin [data-do=start]')) && await noSession(page) && !back.done[STEPS[8]], 'The way back with a session left at the new place: the step of before is back, and a new session waits', await text('.bp-card'));
      ok(back.sessions.length === 3 && back.sessions[2].step === STEPS[9] && !(await read('guitair.session')) && !(await read('guitair.moved')), 'The session at the new place is written down, so what was played there stays', JSON.stringify(back.sessions));
      await close();
    }
    {
      // A backup made after a skip, the lessons started over, and the backup restored.
      const { page, text, tap, read, close } = await openAt(SPRING, { progress: player(8, SPRING) });
      await tap('.bp-card [data-do=skip]');
      await tap('.bp-move [data-do=skip]');
      await tap('[data-do=settings]');
      const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Make a backup' }).click()]);
      const written = fs.readFileSync(await file.path(), 'utf8');
      ok(JSON.parse(written).lessons.done[STEPS[8]].how === 'skipped', 'A backup holds the step that was left out as left out', written.slice(0, 200));
      await page.getByRole('button', { name: 'Start the lessons over' }).click();
      await page.getByRole('button', { name: 'Start over', exact: true }).click();
      ok(!(await read('guitair.moved')) && !Object.keys((await read('guitair.lessons')).done).length, 'Starting the lessons over leaves no record of the skip behind');
      await page.locator('.settings input[type=file]').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(written) });
      await page.getByText(/^Added from the backup: /).waitFor();
      await tap('[data-do=home]');
      ok(at(10).test(await text('.bp-card')) && (await page.locator('.bp-card [data-do=unmove]').count()) === 0 && (await read('guitair.lessons')).done[STEPS[8]].how === 'skipped', 'Restored, the place is the one after the skip, and no way back is offered that leads nowhere', await text('.bp-card'));
      await tap('[data-do=road]');
      ok((await page.locator(`[data-step=${STEPS[8]}]`).getAttribute('aria-label')) === 'Step 9, C and Am, left out', 'The Road shows the step as left out again');
      // A skip, and then a backup from before it comes in: what it brings is not what the skip left.
      await tap('[data-do=home]');
      await tap('.bp-card [data-do=skip]');
      await tap('.bp-move [data-do=skip]');
      ok((await text('.bp-card [data-do=unmove]')) === 'Back to step 10', 'A second skip can be taken back to the step it began from', await text('.bp-card .bp-small'));
      await tap('[data-do=settings]');
      await page.locator('.settings input[type=file]').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'GuitAIr', version: 1, songs: [], lessons: player(10, SPRING), played: {} })) });
      await page.getByText(/^Added from the backup: /).waitFor();
      await tap('[data-do=home]');
      const merged = await read('guitair.lessons');
      ok((await page.locator('.bp-card [data-do=unmove]').count()) === 0 && !(await read('guitair.moved')) && merged.done[STEPS[8]].how === 'lesson' && merged.done[STEPS[9]].how === 'lesson' && !merged.done[STEPS[10]] && at(11).test(await text('.bp-card')), 'A restored backup drops the record of the skip, and a step it knows as finished is finished', JSON.stringify(merged.done));
      await close();
    }
    {
      const progress = player(STEPS.length, SPRING);
      for (const n of [2, 8, 9]) progress.done[STEPS[n]] = { at: SPRING - 9 * DAY, how: 'skipped' };
      const { page, text, tap, close } = await openAt(SPRING, { progress });
      ok(new RegExp(`^${STEPS.length - 3} of ${STEPS.length} steps are done`).test(await text('.bp-card .bp-small')) && (await text('.bp-card .bp-say')) === 'You are at the end of the road. 3 steps are left out. The Road shows them.' && !/finished the road/.test(await text('.bp-card')), 'At the end of the road Today counts the steps that were left out by themselves', await text('.bp-card'));
      ok((await page.locator('.bp-card .bp-pill').count()) === 0, 'There is nothing to skip to at the end');
      await tap('[data-do=road]');
      ok((await page.locator('.bp-stages li.out').count()) === 3 && (await page.locator('.bp-stages li.done').count()) === STEPS.length - 3, 'The Road shows them');
      await close();
      progress.done[STEPS[2]] = progress.done[STEPS[8]] = { at: SPRING - 9 * DAY, how: 'lesson' };
      const one = await openAt(SPRING, { progress });
      ok((await one.text('.bp-card .bp-say')) === 'You are at the end of the road. 1 step is left out. The Road shows it.' && new RegExp(`^${STEPS.length - 1} of ${STEPS.length} steps are done`).test(await one.text('.bp-card .bp-small')), 'One step is "1 step"', await one.text('.bp-card'));
      await one.close();
    }
    {
      // Only one open step is left: there is nowhere to skip to.
      const { page, text, tap, close } = await openAt(SPRING, { progress: player(STEPS.length - 1, SPRING) });
      ok(new RegExp(`Step ${STEPS.length} of ${STEPS.length}\\b`).test(await text('.bp-card')) && (await page.locator('.bp-card [data-do=skip]').count()) === 0, 'With one open step left Today has no pill', await text('.bp-card .bp-small'));
      await tap('[data-do=road]');
      ok((await page.locator('.bp-stages [data-do=place]').count()) === 1, 'The Road still offers the tiles');
      await close();
    }
    // A later step was begun earlier. The road brings it first, as always, and the page says so.
    const begun = player(8, SPRING);
    begun.sessions = [{ at: SPRING - 9 * DAY, step: STEPS[11], minutes: 20, long: true }, ...begun.sessions];
    const { page, text, tap, read, close } = await openAt(SPRING, { progress: begun });
    await tap('.bp-card [data-do=skip]');
    const said = await text('.bp-move .bp-card');
    ok((await text('.bp-move h1')) === 'Skip to step 12?' && /You leave out Step 9 · C and Am /.test(said) && said.includes('You have begun this step, so it comes first. Steps 10 and 11 come after it.'), 'A step that was begun earlier is where the skip lands, and the page says why', said);
    ok((await page.locator(`[data-stop=${STEPS[9]}]`).isDisabled()) && (await page.locator(`[data-stop=${STEPS[10]}]`).isDisabled()) && !(await page.locator(`[data-stop=${STEPS[12]}]`).isDisabled()), 'The steps that wait behind it are no places to land on');
    await tap('.bp-move [data-do=back]');
    await tap('[data-do=road]');
    await tap(`[data-step=${STEPS[9]}]`);
    ok((await text('.bp-about .do')) === 'Try this step the steps before it wait', 'On the Road a step that is no place to land on has no button to skip to it', await text('.bp-about .do'));
    await tap(`[data-step=${STEPS[12]}]`);
    // To land behind the step that was begun, that step is left out as well: 9, 10, 11 and 12.
    ok((await text('.bp-about .do')) === 'Try this step the steps before it wait Skip to this step leaves out 4 steps', 'And a step behind the one that was begun counts the one that was begun as well', await text('.bp-about .do'));
    await tap('.bp-about [data-do=skip]');
    ok((await text('.bp-move h1')) === 'Skip to step 13?' && (await page.locator('.bp-move .halves li').count()) === 4, 'The page before that skip lists the same four steps', await text('.bp-move .bp-card'));
    await tap('[data-do=home]');
    await tap('.bp-card [data-do=skip]');
    await tap('.bp-move [data-do=skip]');
    ok(at(12).test(await text('.bp-card')) && Object.values((await read('guitair.lessons')).done).filter((entry) => entry.how === 'skipped').length === 1, 'Today shows that step, and only the step of before was left out', await text('.bp-card'));
    await close();
  }


  /** A skip or a placement made while a step is picked on the Road, and what the two ways back do afterwards. */
  async function pickedAndMoved() {
    {
      // "Try this step", then the tiles with no answer changed. The placement does not touch the pick, so its way back does not either.
      const { page, text, tap, read, close } = await openAt(SPRING, { progress: player(8, SPRING) });
      await tap('[data-do=road]');
      await tap(`[data-step=${STEPS[11]}]`);
      await tap('.bp-about [data-do=pick]');
      const tried = await read('guitair.lessons');
      const note = sorted(await read('guitair.picked'));
      ok(tried.chosen === STEPS[11] && (await text('.bp-about .do')).endsWith('Back to step 9'), 'A later step is tried on the Road, and the Road offers the way back to step 9', await text('.bp-about .do'));
      await tap('.bp-stages [data-do=place]');
      await tap('[data-do=show]');
      ok((await text('.bp-tiles h1')) === 'Your place stays the same: step 12', 'The tiles as they stand leave the place at the tried step', await text('.bp-tiles .lead'));
      await tap('[data-do=use]');
      ok(at(12).test(await text('.bp-card')) && (await text('.bp-card [data-do=unmove]')) === 'Back to how it was' && sorted(await read('guitair.picked')) === note, 'After the placement the step is still the tried one, and the way back does not promise another step', await text('.bp-card .bp-small'));
      await twice(page, '.bp-card [data-do=unmove]');
      ok(at(12).test(await text('.bp-card')) && sorted(await read('guitair.lessons')) === sorted(tried) && sorted(await read('guitair.picked')) === note && !(await read('guitair.moved')) && await noSession(page), 'Taken back, everything is as before the placement and the step is still tried: a double tap starts nothing', `chosen ${(await read('guitair.lessons')).chosen}, ${await text('.bp-card .bp-small')}`);
      await tap('[data-do=road]');
      ok((await text('.bp-about .do')).endsWith('Back to step 9'), 'The Road still offers the way back to step 9', await text('.bp-about .do'));
      await tap('.bp-about [data-do=unpick]');
      await tap('[data-do=home]');
      ok(at(9).test(await text('.bp-card')) && !(await read('guitair.picked')), 'And it leads there', await text('.bp-card'));
      await close();
    }
    {
      // A finished step that is worked on again. It never ends up open without its way back, and never left out.
      const { page, text, tap, read, shot, close } = await openAt(SPRING, { progress: player(8, SPRING) });
      const before = await read('guitair.lessons');
      await tap('[data-do=road]');
      await tap(`[data-step=${STEPS[2]}]`);
      await tap('.bp-about [data-do=pick]');
      const again = await read('guitair.lessons');
      const note = await read('guitair.picked');
      ok(!again.done[STEPS[2]] && again.chosen === STEPS[2] && note.done.how === 'lesson' && (await text('.bp-about .do')).endsWith('Back to step 9'), 'A finished step is worked on again, and the Road keeps that it was finished', JSON.stringify(note));
      // What a skip from it would leave out: the Road counts it, and it does not count the step that is given back.
      await tap(`[data-step=${STEPS[8]}]`);
      ok((await text('.bp-about .do')) === 'Try this step the steps before it wait', 'A skip to the step of before would leave nothing out, so the Road does not offer it', await text('.bp-about .do'));
      await tap(`[data-step=${STEPS[9]}]`);
      ok((await text('.bp-about .do')) === 'Try this step the steps before it wait Skip to this step leaves out 1 step', 'The Road does not count the step that is worked on again as left out', await text('.bp-about .do'));
      await tap('.bp-stages [data-do=place]');
      await tap('[data-do=show]');
      await tap('[data-do=use]');
      ok((await text('.bp-card [data-do=unmove]')) === 'Back to how it was', 'After the tiles as they stood the way back says that the step stays', await text('.bp-card .bp-small'));
      await tap('.bp-card [data-do=unmove]');
      ok(sorted(await read('guitair.lessons')) === sorted(again) && sorted(await read('guitair.picked')) === sorted(note), 'Taken back, the step is worked on again as before, and the Road still knows that it was finished', JSON.stringify(await read('guitair.picked')));
      await tap('[data-do=road]');
      ok(/^Step 3, you are here/.test(await text('.bp-about')) && (await text('.bp-about .do')).endsWith('Back to step 9'), 'The Road can still give it back as finished', await text('.bp-about .do'));

      // The page before a skip names as left out only what is left out.
      await tap('[data-do=home]');
      await tap('.bp-card [data-do=skip]');
      const said = await text('.bp-move .bp-card');
      ok((await text('.bp-move h1')) === 'Skip to step 9?' && /You leave out No step You were working on step 3, “A light, clean touch”, again\. It is finished, as it was before\. You land on Step 9 · C and Am/.test(said) && !/not lost/.test(said), 'The page before a skip names no step as left out when none is, and says that the step worked on again is finished', said);
      await shot('shell-skip-again.png');
      await tap(`[data-stop=${STEPS[9]}]`);
      const further = await text('.bp-move .bp-card');
      ok(/You leave out Step 9 · C and Am .*You were working on step 3, “A light, clean touch”, again\. It is finished, as it was before\. You land on Step 10 · /.test(further) && (await page.locator('.bp-move .stops li.leave').count()) === 1, 'A later landing place leaves out the step of before, and only that', further);
      await tap('.bp-move [data-do=skip]');
      const skipped = await read('guitair.lessons');
      ok(sorted(skipped.done[STEPS[2]]) === sorted(before.done[STEPS[2]]) && skipped.done[STEPS[8]].how === 'skipped' && Object.values(skipped.done).filter((entry) => entry.how === 'skipped').length === 1 && !(await read('guitair.picked')) && (await text('.bp-card [data-do=unmove]')) === 'Back to step 3', 'After the skip the step is finished as it was, one step is left out, and the way back leads to step 3', JSON.stringify(skipped.done[STEPS[2]]));

      // Another step is tried in between, which overwrites what the Road kept. Taken back, the finished step is still finished.
      await tap('[data-do=road]');
      await tap(`[data-step=${STEPS[11]}]`);
      await tap('.bp-about [data-do=pick]');
      await tap('[data-do=home]');
      ok((await text('.bp-card [data-do=unmove]')) === 'Back to how it was', 'With another step tried since, the way back says that the step of today stays', await text('.bp-card .bp-small'));
      await tap('.bp-card [data-do=unmove]');
      const undone = await read('guitair.lessons');
      ok(sorted(undone.done) === sorted(before.done) && undone.chosen === STEPS[11] && (await read('guitair.picked')).from === STEPS[8] && at(12).test(await text('.bp-card')), 'Taken back, the skip is undone, the step that was worked on again is finished, and the tried step stays', `step 3 ${JSON.stringify(undone.done[STEPS[2]])}, step 9 ${JSON.stringify(undone.done[STEPS[8]])}, picked ${JSON.stringify(await read('guitair.picked'))}`);
      await tap('[data-do=road]');
      ok((await page.locator(`[data-step=${STEPS[2]}]`).getAttribute('aria-label')) === 'Step 3, A light, clean touch, done' && (await text('.bp-about .do')).endsWith('Back to step 9'), 'On the Road it is done, and the tried step leads back to step 9', await text('.bp-about .do'));
      await close();
    }
    {
      // The tiles leave out the step that the Road's way back names. The button then names the step it really leads to.
      const { page, text, tap, read, close } = await openAt(SPRING, { progress: player(8, SPRING) });
      await tap('[data-do=road]');
      await tap(`[data-step=${STEPS[11]}]`);
      await tap('.bp-about [data-do=pick]');
      await tap('.bp-stages [data-do=place]');
      await tap('[data-tile="7"]');
      await tap('[data-do=show]');
      ok((await text('.bp-tiles h1')) === 'Your place stays the same: step 12' && (await text('.bp-tiles .bp-say')).startsWith('1 step is left out. It comes back once as a short check, after a week.'), 'A tick on the tile of step 9 leaves it out, and the tried step stays', await text('.bp-tiles .lead'));
      await tap('[data-do=use]');
      const placed = await read('guitair.lessons');
      await tap('[data-do=road]');
      ok(placed.done[STEPS[8]].how === 'skipped' && placed.chosen === STEPS[11] && (await text('.bp-about .do')).endsWith('Back to step 10'), 'After the tiles left step 9 out, the Road\'s way back names step 10', await text('.bp-about .do'));
      await twice(page, '.bp-about [data-do=unpick]');
      const given = await read('guitair.lessons');
      ok(/^Step 10, you are here/.test(await text('.bp-about')) && !given.done[given.chosen ?? ''] && given.done[STEPS[8]].how === 'skipped' && await noSession(page), 'And it leads to step 10, not to a step that is left out: a double tap starts nothing', `${await text('.bp-about .bp-small')}, chosen ${given.chosen}`);
      await tap('[data-do=home]');
      ok(at(10).test(await text('.bp-card')), 'Today shows that step', await text('.bp-card'));
      await close();
    }
    {
      // A skip leaves out one of the two steps of a tile. The tile then stands without a tick, and left as it stands it opens nothing.
      const { page, text, tap, read, shot, close } = await openAt(SPRING, { progress: player(7, SPRING) });
      await tap('.bp-card [data-do=skip]');
      await tap('.bp-move [data-do=skip]');
      const skipped = await read('guitair.lessons');
      ok(skipped.done[STEPS[7]].how === 'skipped' && at(9).test(await text('.bp-card')), 'Step 8 is skipped', await text('.bp-card'));
      await tap('[data-do=road]');
      await tap('.bp-stages [data-do=place]');
      const tiles = await page.locator('.tiles button').evaluateAll((list) => list.map((el) => el.getAttribute('aria-pressed') === 'true'));
      ok(tiles.slice(0, 6).every(Boolean) && tiles.slice(6).every((on) => !on), 'The tile of the skipped step and its open neighbour stands without a tick', tiles.join());
      await tap('[data-do=show]');
      ok((await text('.bp-tiles h1')) === 'Your place stays the same: step 9' && (await text('.bp-tiles .bp-say')) === 'Your answers leave no step out and open none. 1 step is left out already. It comes back once as a short check, after a week. Step 9 begins with a quick check as well.', 'With no tile touched the place stays, and the page says that nothing is opened', await text('.bp-tiles .lead'));
      await shot('shell-place-untouched.png');
      await tap('[data-do=use]');
      ok(sorted((await read('guitair.lessons')).done) === sorted(skipped.done) && at(9).test(await text('.bp-card')), 'Used, the skipped step is still left out and the place is the same', await text('.bp-card'));
      // A tick on a later tile does not open it either.
      await tap('[data-do=road]');
      await tap('.bp-stages [data-do=place]');
      await tap('[data-tile="8"]');
      await tap('[data-do=show]');
      ok((await text('.bp-tiles h1')) === 'Your place stays the same: step 9' && (await text('.bp-tiles .bp-say')).startsWith('2 steps are left out. Each comes back once as a short check: the first after a week, then at most one in two sessions, the earliest step first.'), 'A tick on a later tile leaves the place and says when the checks come', await text('.bp-tiles .lead'));
      await tap('[data-do=use]');
      const later = await read('guitair.lessons');
      ok(later.done[STEPS[7]].at === skipped.done[STEPS[7]].at && later.done[STEPS[9]].how === 'skipped' && !later.done[STEPS[8]] && at(9).test(await text('.bp-card')), 'The skipped step keeps its day, the later one is left out, and the place is the same', JSON.stringify(later.done[STEPS[7]]));
      // Ticked, the tile leaves out both of its steps. The tick taken away opens both, and the page names them.
      await tap('[data-do=road]');
      await tap('.bp-stages [data-do=place]');
      await tap('[data-tile="7"]');
      await tap('[data-do=show]');
      await tap('[data-do=use]');
      const both = await read('guitair.lessons');
      ok(both.done[STEPS[7]].at === skipped.done[STEPS[7]].at && both.done[STEPS[8]].how === 'skipped' && at(11).test(await text('.bp-card')), 'A tick on the tile leaves out its other step as well', await text('.bp-card'));
      await tap('[data-do=road]');
      await tap('.bp-stages [data-do=place]');
      await tap('[data-tile="7"]');
      await tap('[data-do=show]');
      ok((await text('.bp-tiles h1')) === 'You begin at step 8: G, the wide one' && (await text('.bp-tiles .bp-say')) === '1 step is left out already. It comes back once as a short check, after a week. Steps 8 and 9 are open again. Step 8 begins with a quick check as well.', 'A tick that is taken away opens the steps of its tile, and the page names them', await text('.bp-tiles .lead'));
      await tap('[data-do=use]');
      const opened = await read('guitair.lessons');
      ok(!opened.done[STEPS[7]] && !opened.done[STEPS[8]] && opened.done[STEPS[9]].how === 'skipped' && at(8).test(await text('.bp-card')), 'Used, both are open and the place is step 8', await text('.bp-card'));
      await close();
    }
    {
      // A step that a skip left out is taken after all on the Road, and then the skip is taken back on Today.
      const { page, text, tap, read, close } = await openAt(SPRING, { progress: player(8, SPRING) });
      const before = await read('guitair.lessons');
      await tap('.bp-card [data-do=skip]');
      await tap(`[data-stop=${STEPS[11]}]`);
      await tap('.bp-move [data-do=skip]');
      await tap('[data-do=road]');
      await tap(`[data-step=${STEPS[8]}]`);
      await tap('.bp-about [data-do=pick]');
      ok((await read('guitair.picked')).done.how === 'skipped' && (await text('.bp-about .do')).endsWith('Back to step 12'), 'A step that was skipped is taken after all', await text('.bp-about .do'));
      await tap('[data-do=home]');
      ok(at(9).test(await text('.bp-card')) && (await text('.bp-card [data-do=unmove]')) === 'Back to how it was', 'Today is that step, with the way back of the skip', await text('.bp-card .bp-small'));
      await twice(page, '.bp-card [data-do=unmove]');
      ok(whole(await read('guitair.lessons')) === whole(before) && !(await read('guitair.picked')) && !(await read('guitair.moved')) && await noSession(page), 'Taken back, everything is as before the skip, and the Road keeps nothing of it', `picked ${JSON.stringify(await read('guitair.picked'))}`);
      await tap('[data-do=road]');
      ok((await text('.bp-about .do')) === 'Start 20 minutes' && (await page.locator('.bp-stages li.out').count()) === 0, 'The Road has no button that would leave the step out again', await text('.bp-about .do'));
      await close();
    }
    // The same with a later step tried in between: the Road's way back then leads to the step of before the skip.
    const { text, tap, read, close } = await openAt(SPRING, { progress: player(8, SPRING) });
    const before = await read('guitair.lessons');
    await tap('.bp-card [data-do=skip]');
    await tap('.bp-move [data-do=skip]');
    await tap('[data-do=road]');
    // In spring the winter step is not on the road, so the fourteenth step of the road is the fifteenth of the lessons.
    await tap(`[data-step=${STEPS[14]}]`);
    await tap('.bp-about [data-do=pick]');
    ok((await text('.bp-about .do')).endsWith('Back to step 10'), 'After a skip a later step is tried, and the Road would lead back to the landing place', await text('.bp-about .do'));
    await tap('[data-do=home]');
    await tap('.bp-card [data-do=unmove]');
    const undone = await read('guitair.lessons');
    ok(sorted(undone.done) === sorted(before.done) && undone.chosen === STEPS[14] && at(14).test(await text('.bp-card')), 'The skip is taken back, and the tried step stays', JSON.stringify(undone.done[STEPS[8]]));
    await tap('[data-do=road]');
    ok((await text('.bp-about .do')).endsWith('Back to step 9'), 'Now the Road leads back to the step of before the skip', await text('.bp-about .do'));
    await tap('.bp-about [data-do=unpick]');
    await tap('[data-do=home]');
    const home = await read('guitair.lessons');
    ok(at(9).test(await text('.bp-card')) && sorted(home.done) === sorted(before.done) && !home.done[STEPS[8]], 'And Today is that step, with no open step before it', await text('.bp-card'));
    await close();
  }

  /** Today's top line with every combination of words the app can show there. It stays one line, and the title stays where it is. */
  async function topLine() {
    for (const [width, height] of [[1194, 834], [1376, 1032]]) {
      const { page, tap, close } = await openAt(SPRING, { progress: player(8, SPRING), viewport: { width, height } });
      await tap('.bp-card [data-do=skip]');
      await tap('.bp-move [data-do=skip]');
      const seen = await page.evaluate(() => {
        const line = document.querySelector('.bp-card .bp-small');
        const [step, pill1, pill2, door] = line.children;
        const week = door.querySelector('.week');
        const title = document.querySelector('.bp-card h1');
        const [words, dots] = [week.firstElementChild, week.querySelector('.bp-week')];
        const base = { line: line.getBoundingClientRect().height, title: title.getBoundingClientRect().top };
        const bad = [];
        let hidden = 0;
        let all = 0;
        for (const st of ['Step 8 of 19', 'Step 13 of 21']) for (const p1 of ['Skip ahead', 'Place me again']) for (const p2 of ['Back to step 8', 'Back to step 12', 'Back to how it was', 'Back to the beginning', 'Back to the end of the road']) for (const wk of ['No session yet this week', 'One of three sessions this week', 'Three of five sessions this week', 'This week is full: three sessions', 'This week is full: seven sessions']) {
          step.textContent = st; pill1.textContent = p1; pill2.textContent = p2; words.textContent = wk;
          const [box, s, w, d, last] = [line, step, words, dots, pill2].map((el) => el.getBoundingClientRect());
          const shown = w.bottom <= box.bottom + 1;
          const faults = [];
          if (Math.abs(box.height - base.line) > 0.5 || Math.abs(title.getBoundingClientRect().top - base.title) > 0.5) faults.push('the line or the title moves');
          if (s.height > base.line + 1) faults.push('the number of the step breaks in two');
          if (d.right > box.right + 1 || d.left < last.right + 8 || d.top < box.top - 1 || d.bottom > box.bottom + 1 || d.width < 50) faults.push('the dots of the week are not in the line');
          if (shown && (w.left < last.right + 8 || w.height > base.line + 1 || w.right > d.left)) faults.push('the words of the week do not fit');
          if ([pill1, pill2].some((pill) => pill.scrollWidth > pill.clientWidth + 1 || pill.getBoundingClientRect().height < 55.5)) faults.push('a pill is cut off or too low');
          if (faults.length) bad.push(`${st} | ${p1} | ${p2} | ${wk}: ${faults.join(', ')}`);
          hidden += shown ? 0 : 1;
          all += 1;
        }
        return { bad, hidden, all, label: dots.getAttribute('aria-label') };
      });
      ok(seen.bad.length === 0 && seen.all === 100, `Today's top line stays one line at ${width}x${height} with every combination of words, and the title does not move`, seen.bad.slice(0, 4).join('; '));
      ok(width > 1300 ? seen.hidden === 0 : seen.hidden > 0 && seen.hidden < seen.all / 2, width > 1300 ? 'On the large iPad the words of the week are always there' : 'On the small iPad the words of the week give way only where two pills and long words meet, and the dots stay', `${seen.hidden} of ${seen.all}`);
      ok(/^\d+ of \d+ sessions this week$/.test(seen.label), 'The dots still say the week when read out', seen.label);
      await close();
    }
  }

  /** After a skip the song pages lean on steps that were left out. They must not say that the player knows those chords. */
  async function songsAfterSkip() {
    const { page, text, tap, close } = await openAt(SPRING, { progress: player(4, SPRING) });
    const heads = () => page.locator('.bp-list header').evaluateAll((list) => list.map((el) => el.innerText.replace(/\s+/g, ' ').trim()));
    await tap('[data-do=songs]');
    const before = await heads();
    ok(before[0] === 'You can play these now You know every chord.', 'With nothing left out the song list says "You know every chord"', before.join(' | '));
    await tap('[data-do=home]');
    await tap('.bp-card [data-do=skip]');
    await tap(`[data-stop=${STEPS[9]}]`);
    await tap('.bp-move [data-do=skip]');
    const labels = (await offers(page)).map((offer) => offer.label);
    ok(at(10).test(await text('.bp-card')) && !labels.some((label) => /know|One new chord/.test(label)) && labels.some((label) => /left out/.test(label)), 'After a skip over five steps no song on Today is said to have chords the player knows', labels.join(' | '));
    const wrong = (await faults(page)).map((fault) => `today: ${fault}`);
    await tap('[data-do=songs]');
    const after = await heads();
    ok(after[0] === 'You can play these now Every chord is behind you, some in steps you left out.' && !after.some((head) => /know/i.test(head)), 'And the song list says that chords are from steps that were left out, not that the player knows them', after.join(' | '));
    ok(wrong.length === 0, 'The longer words beside the three songs have their place', wrong.join('; '));
    await close();
    // The page of a song in the lesson says the same: Zombie has C, D and G beside the Em of step 4, and those come in steps 5 to 9.
    for (const [how, said] of [['lesson', 'Now you know all the chords of this song.'], ['skipped', 'Every chord of this song is behind you, some in steps you left out.']]) {
      const progress = player(9, SPRING);
      for (const id of STEPS.slice(4, 9)) { progress.done[id].how = how; if (how === 'skipped') delete progress.cards[id]; }
      progress.songs = { zo: { at: SPRING - 9 * DAY, times: 2 } };
      const s = await openAt(SPRING, { progress });
      await s.tap('[data-do=start]');
      await s.tap('[data-do=leave]');
      await goAlong(s.page, (day) => { day.blocks = [day.blocks[0], { part: 'song', kind: 'old', minutes: 10 }, day.blocks.at(-1)]; day.index = 1; });
      await s.tap('[data-do=home]');
      await s.tap('[data-do=start]');
      await s.page.locator('main.bp-look button', { hasText: 'Zombie' }).first().click();
      await s.page.clock.runFor(700);
      const says = await s.text('main.bp-look');
      ok(says.includes(said) && (how === 'lesson' || !/you know/i.test(says)), `In the lesson a song whose chords are ${how === 'lesson' ? 'learned says "you know"' : 'in left-out steps does not say "you know"'}`, says.slice(0, 300));
      await s.close();
    }
  }

  /** The new pages on the smaller iPad. The Road has a test of its own at this size: lowRoad(). */
  async function small() {
    const wrong = [];
    for (const look of ['dark', 'light']) {
      const { page, tap, close } = await openAt(WINTER, { progress: player(8, WINTER), stored: { 'guitair.look': look }, viewport: { width: 1194, height: 834 } });
      const check = async (name) => wrong.push(...(await faults(page)).map((fault) => `${look}, ${name}: ${fault}`));
      await check('today');
      await tap('.bp-card [data-do=skip]');
      await check('skip');
      for (const n of [15, 11, 9]) { await tap(`[data-stop=${STEPS[n]}]`); await check(`skip to ${n + 1}`); }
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
    ok(wrong.length === 0, 'The pages that move the player have their place at 1194x834, dark and light', [...new Set(wrong)].slice(0, 6).join('; '));
  }

  /** A step that was left out comes back once in a session, with its whole quick check. What follows is the player's answer. */
  async function leftOut() {
    const FIRST = STEPS[0];
    /** Ten steps behind the player, and the first of them was only left out, a month ago. The session is opened at its check. */
    const toCheck = async () => {
      const progress = player(10, SPRING);
      progress.done[FIRST] = { at: SPRING - 30 * DAY, how: 'skipped' };
      const tools = await openAt(SPRING, { progress });
      const { page, tap } = tools;
      await tap('[data-do=start]');
      await tap('[data-do=leave]');
      const found = await page.evaluate(() => JSON.parse(localStorage.getItem('guitair.session')).blocks.map((block) => (block.leftOut ? `${block.kind} ${block.step}` : '')).join(''));
      await goAlong(page, (day) => { day.index = day.blocks.findIndex((block) => block.leftOut); });
      await tap('[data-do=home]');
      await tap('[data-do=start]');
      const part = () => page.locator('main.bp-look').evaluate((el) => `${el.dataset.kind} ${el.dataset.index}`);
      /** Answers the questions with yes or not yet, one letter for each. */
      const answer = async (answers) => {
        await tap('[data-do=main]');
        for (const [i, letter] of [...answers].entries()) { await page.locator('.ls-questions li').nth(i).locator('button').nth(letter === 'y' ? 0 : 1).click(); await page.clock.runFor(300); }
        await tap('[data-do=main]');
      };
      return { ...tools, found, part, answer, first: async () => (await tools.read('guitair.lessons')).done[FIRST] };
    };
    {
      const { page, text, read, found, part, first, shot, close } = await toCheck();
      ok(found === `check ${FIRST}` && (await part()) === 'check 1', 'A step that was left out a month ago comes back in the session, after getting ready', found);
      ok((await text('main.bp-look h1')) === 'Left out: Sitting, tuning, first notes' && (await text('main.bp-look .bp-say')).startsWith('You left this step out on 9 March. A short check shows whether that was right. Check the tuning again'), 'Its page says that the step was left out, and when', await text('main.bp-look'));
      ok((await text('[data-do=side]')) === 'Not today' && (await text('[data-do=main]')) === 'I have tried it' && (await page.locator('[data-do=side]').count()) === 1, 'Beside the check stands "Not today", and nothing offers a lesson instead', await text('main.bp-look'));
      await shot('shell-left-out.png');
      await twice(page, '[data-do=side]');
      const after = await read('guitair.lessons');
      ok((await part()) === 'card 2' && sorted(after.done[FIRST]) === sorted({ at: SPRING - 30 * DAY, how: 'skipped' }) && after.back > SPRING && !after.checks[FIRST], '"Not today" puts the check off and leaves the step as it was, and a double tap goes on by one part only', `${await part()} ${JSON.stringify(after.done[FIRST])}`);
      ok(sorted({ at: SPRING - 30 * DAY, how: 'skipped' }) === sorted(await first()), 'The step is still left out');
      await close();
    }
    {
      const { page, text, tap, read, part, answer, first, close } = await toCheck();
      await answer('yyyy');
      ok((await text('main.bp-look h1')) === 'You know this' && (await text('main.bp-look .bp-say')) === 'The step is finished.' && (await text('[data-do=main]')) === 'Go on' && (await page.locator('[data-do=side]').count()) === 0, 'All of it works: the step is finished', await text('main.bp-look'));
      ok((await first()).how === 'skipped', 'Nothing is stored before the button');
      await twice(page, '[data-do=main]');
      const after = await read('guitair.lessons');
      ok((await part()) === 'card 2' && after.done[FIRST].how === 'check' && after.checks[FIRST].yes.every(Boolean) && !after.gaps[FIRST], 'It is stored as known from its check, and a double tap goes on by one part only', `${await part()} ${JSON.stringify(after.done[FIRST])}`);
      await tap('[data-do=leave]');
      await tap('[data-do=road]');
      ok((await page.locator(`[data-step=${FIRST}]`).getAttribute('aria-label')) === 'Step 1, Sitting, tuning, first notes, done', 'On the Road it is done now');
      await close();
    }
    {
      const { page, text, read, part, answer, close } = await toCheck();
      await answer('ynyy');
      ok((await text('main.bp-look h1')) === 'Nearly all of it' && (await text('main.bp-look .bp-say')) === 'The step is finished. For a week you also work a little on the question that is still open below.', 'One thing is missing: the step is finished, with one question open', await text('main.bp-look'));
      await twice(page, '[data-do=main]');
      const after = await read('guitair.lessons');
      ok(after.done[FIRST].how === 'nearly' && sorted(after.gaps[FIRST].items) === '[1]' && /^(watch|drill|card) 2$/.test(await part()), 'It is stored as after a first check with one thing missing, and the session goes on with it', `${await part()} ${JSON.stringify(after.gaps)}`);
      await close();
    }
    {
      const { page, text, tap, read, part, answer, first, shot, close } = await toCheck();
      await answer('nnyy');
      ok((await text('main.bp-look h1')) === 'This step is for you' && (await text('main.bp-look .bp-say')).endsWith('It takes about 2 sessions. Back on the road, it comes after step 11, “Chords that lead home”.'), 'Half is missing: the page says what the step is for and when it would come', await text('main.bp-look .bp-say'));
      const choice = await page.locator('main.bp-look footer button').evaluateAll((list) => list.map((el) => `${el.dataset.do} ${el.innerText} ${getComputedStyle(el).backgroundColor === getComputedStyle(list[0]).backgroundColor}`));
      ok(sorted(choice) === sorted(['side Leave it out true', 'side Put it back on the road true']) && sorted(await first()) === sorted({ at: SPRING - 30 * DAY, how: 'skipped' }), 'The player decides between two equal, quiet buttons, neither of them brass, and nothing is stored before that', choice.join());
      await shot('shell-left-out-decide.png');
      await page.reload();
      await page.locator('.bp-top').first().waitFor();
      ok(sorted(await first()) === sorted({ at: SPRING - 30 * DAY, how: 'skipped' }) && /^Go on: /.test(await text('.bp-begin [data-do=start]')), 'A reload before the decision leaves the step left out, and the session can go on');
      await tap('[data-do=start]');
      ok((await part()) === 'check 1' && (await text('main.bp-look h1')) === 'Left out: Sitting, tuning, first notes', 'It goes on with the same check');
      await answer('nnyy');
      await twice(page, '[data-do=side]');
      const after = await read('guitair.lessons');
      ok((await part()) === 'card 2' && after.done[FIRST].how === 'skipped' && after.done[FIRST].seen === 0 && after.done[FIRST].at > SPRING, '"Leave it out" leaves it out and writes down that it was looked at, and a double tap goes on by one part only', `${await part()} ${JSON.stringify(after.done[FIRST])}`);
      ok(after.done[FIRST].out === SPRING - 30 * DAY, 'The day it was left out is kept apart from the day it was looked at', JSON.stringify(after.done[FIRST]));
      await tap('[data-do=leave]');
      await tap('[data-do=road]');
      ok((await page.locator(`[data-step=${FIRST}]`).getAttribute('aria-label')) === 'Step 1, Sitting, tuning, first notes, left out', 'On the Road it is still left out');
      await tap(`[data-step=${FIRST}]`);
      ok((await text('.bp-about .bp-small')).startsWith('Step 1, left out on 9 March'), 'And its box still names the day it was left out, not the day of the check', await text('.bp-about .bp-small'));
      await close();
    }
    // A step that stays left out comes back later with one thing to try. It was never there, so no page asks whether it still is.
    for (const yes of [true, false]) {
      const progress = player(10, SPRING);
      const EIGHT = STEPS[7];
      progress.done[EIGHT] = { at: SPRING - 12 * DAY, how: 'skipped', seen: 0, out: SPRING - 38 * DAY };
      progress.checks = { [EIGHT]: { at: SPRING - 12 * DAY, yes: [false, false, false] } };
      const { page, text, tap, read, shot, close } = await openAt(SPRING, { progress });
      await tap('[data-do=start]');
      await tap('[data-do=leave]');
      const found = await page.evaluate(() => JSON.parse(localStorage.getItem('guitair.session')).blocks.map((block) => (block.review ? `${block.kind} ${block.step}` : '')).join(''));
      await goAlong(page, (day) => { day.index = day.blocks.findIndex((block) => block.review); });
      await tap('[data-do=home]');
      await tap('[data-do=start]');
      const first = `${await text('main.bp-look h1')} | ${await text('main.bp-look .bp-say')}`;
      ok(found === `check ${EIGHT}` && first.startsWith('Left out: G, the wide one | You left this step out on 1 March. Change between D and G for one minute') && !/still|belongs to/i.test(first), 'A step that stays left out comes back under its own name, with the day it was left out', first);
      if (yes) await shot('shell-left-out-later.png');
      await tap('[data-do=main]');
      await page.locator('[data-do=side]', { hasText: 'Skip' }).click();
      await page.clock.runFor(700);
      ok((await text('main.bp-look h1')) === 'Did you count 20 or more changes with D and G?', 'It asks its one question', await text('main.bp-look'));
      await page.locator('main.bp-look button', { hasText: yes ? /^Yes$/ : /^Not yet$/ }).click();
      await page.clock.runFor(700);
      const outcome = `${await text('main.bp-look h1')} | ${await text('main.bp-look .bp-say')}`;
      ok(outcome === (yes ? 'It worked today | The step stays left out and comes back only in some weeks. On the Road you can take it after all.' : 'Not yet | The step stays left out and comes back in a week. On the Road you can take it after all.'), `After "${yes ? 'Yes' : 'Not yet'}" the page says what happened today, and nothing about "still" or "normal"`, outcome);
      if (!yes) await shot('shell-left-out-later-no.png');
      await twice(page, '[data-do=main]');
      const after = (await read('guitair.lessons')).done[EIGHT];
      ok(after.how === 'skipped' && after.seen === (yes ? 1 : 0) && after.at >= SPRING && after.out === SPRING - 38 * DAY, 'The step stays left out, and the day it was left out stays that day', JSON.stringify(after));
      await tap('[data-do=leave]');
      await tap('[data-do=road]');
      await tap(`[data-step=${EIGHT}]`);
      ok((await text('.bp-about .bp-small')).startsWith('Step 8, left out on 1 March'), 'The Road names the day it was left out, not the day of this look', await text('.bp-about .bp-small'));
      await close();
    }
    const { page, text, tap, read, part, answer, close } = await toCheck();
    await answer('nnnn');
    await page.locator('[data-do=side]', { hasText: 'Put it back on the road' }).dblclick();
    await page.clock.runFor(700);
    const after = await read('guitair.lessons');
    ok((await part()) === 'card 2' && !after.done[FIRST] && after.checks[FIRST] && (await page.locator('main.bp-look[data-kind=card]').innerText()).includes('D7'), '"Put it back on the road" opens the step again, and a double tap goes on by one part only: the session stays with the step of today', `${await part()} ${JSON.stringify(after.done[FIRST])}`);
    await tap('[data-do=leave]');
    ok(at(11).test(await text('.bp-card')) && (await text('.bp-card h1')) === 'Chords that lead home', 'As the page said, the step of today comes first', await text('.bp-card'));
    await tap('[data-do=road]');
    const stop = page.locator(`[data-step=${FIRST}]`);
    ok((await stop.getAttribute('aria-label')) === 'Step 1, Sitting, tuning, first notes' && (await stop.locator('xpath=..').getAttribute('class')) === 'later', 'On the Road it is an open step again');
    await close();
  }

  /** Place me again: the tiles, the place they lead to, what is stored, and the way back. */
  async function placing() {
    {
      const { page, text, tap, read, shot, close } = await openAt(SPRING, { progress: player(8, SPRING) });
      ok(brassy(await colours(page, '.bp-begin [data-do=start]')), 'The button that starts is of brass, so this test can tell brass from the rest');
      const before = await read('guitair.lessons');
      await tap('[data-do=road]');
      const quiet = await page.locator('.bp-stages [data-do=place]').evaluate((el) => ({ text: el.innerText, right: innerWidth - el.getBoundingClientRect().right, top: el.getBoundingClientRect().top, stops: document.querySelector('.bp-stages ol').getBoundingClientRect().top }));
      ok(quiet.text === 'Place me again' && quiet.right < 40 && quiet.top < quiet.stops + 10 && !brassy(await colours(page, '.bp-stages [data-do=place]')), 'The Road has a quiet "Place me again" at its top right', JSON.stringify(quiet));
      await twice(page, '.bp-stages [data-do=place]');
      ok((await text('.bp-tiles h1')) === 'What can you play already?' && (await text('.bp-tiles .bp-say')) === 'Tap what works nearly every time. Have your guitar with you and try it if you are not sure. Leave the rest: it gets a short check, so you lose nothing.', 'It opens the tiles', await text('.bp-tiles .lead'));
      const tiles = await page.locator('.tiles button').evaluateAll((list) => list.map((el) => ({ on: el.getAttribute('aria-pressed') === 'true', off: el.disabled, known: /done in the app/.test(el.innerText) })));
      ok(tiles.length === 10 && tiles.slice(0, 6).every((tile) => tile.on && tile.off && tile.known) && tiles.slice(6).every((tile) => !tile.on && !tile.off && !tile.known), 'Ten tiles: what the app knows is ticked and cannot be changed here, the rest is open, and a double tap ticked none', JSON.stringify(tiles));
      ok((await page.locator('.tiles li').evaluateAll((list) => new Set(list.map((el) => Math.round(el.getBoundingClientRect().left))).size)) === 2, 'They stand in two columns');
      // The name a button is read out with stands in quotes in this list.
      const names = (await page.locator('.tiles').ariaSnapshot()).split('\n').map((line) => line.match(/- button "([^"]+)"/)?.[1]).filter(Boolean);
      ok(names.length === 10 && names[0].startsWith('Sitting and tuning, done in the app. You tune all six strings alone') && names[6].startsWith('G, C and Am. You count 30 or more changes') && !names.some((name) => /[a-z](done in the app|You )/.test(name)), 'Read out, the name of a tile, "done in the app" and its sentence do not run together', `${names[0]} | ${names[6]}`);
      await twice(page, '[data-tile="7"]');
      ok((await page.locator('[data-tile="7"]').getAttribute('aria-pressed')) === 'true', 'A tap ticks a tile, and a double tap ticks it once');
      await tap('[data-tile="7"]');
      ok((await page.locator('[data-tile="7"]').getAttribute('aria-pressed')) === 'false', 'A second tap takes the tick away');
      await tap('[data-tile="7"]');
      await tap('[data-tile="8"]');
      ok(!brassy(await colours(page, '[data-tile="8"]')) && !brassy(await colours(page, '[data-tile="8"] i')) && !brassy(await colours(page, '[data-do=show]')), 'Neither a tick nor the button is brass');
      await shot('shell-tiles.png');
      await twice(page, '[data-do=show]');
      // The tile "A whole song" has no question, so its tick only stays when a later one was right. Whoever sets it again keeps it.
      ok((await text('.bp-tiles h1')) === 'You begin at step 10: Never a late beat' && (await text('.bp-tiles .bp-say')).startsWith('A tap cannot show “A whole song”, so it gets a short check. 1 step is left out.'), 'A tick above the last right answer gets its short check, and the page says why', await text('.bp-tiles .lead'));
      const setAgain = async () => { await tap('[data-do=change]'); await tap('[data-tile="8"]'); await tap('[data-do=show]'); };
      await setAgain();
      ok((await text('.bp-tiles h1')) === 'You begin at step 11: Chords that lead home' && (await text('.bp-tiles .bp-say')) === '2 steps are left out. Each comes back once as a short check: the first after a week, then at most one in two sessions, the earliest step first. Step 11 begins with a quick check as well.', 'The second page names the place and what is left out', await text('.bp-tiles .lead'));
      ok(whole(await read('guitair.lessons')) === whole(before) && !(await read('guitair.moved')) && (await page.locator('.bp-tiles.found').count()) === 1, 'Nothing is stored before "Use this place", also after a double tap on "Show my place"');
      const drawn = await page.locator('.bp-tiles .ls-road li').evaluateAll((list) => list.map((el) => el.className).join(' '));
      ok(drawn === ['done '.repeat(8), 'out out at', ' '.repeat(STEPS.length - 12)].join('') && !brassy(await colours(page, '.ls-road .at')) && !brassy(await colours(page, '.ls-road .at i')), 'The road below shows the steps that are left out as on the Road, and the place without brass', drawn);
      await shot('shell-place.png');
      await twice(page, '[data-do=change]');
      ok((await page.locator('.tiles button[aria-pressed=true]:not(:disabled)').count()) === 2 && (await page.locator('.bp-tiles.found').count()) === 0, '"Change my answers" leads back to the tiles as they were ticked, and a double tap changes none');
      await page.reload();
      await page.locator('.bp-top').first().waitFor();
      ok(whole(await read('guitair.lessons')) === whole(before) && at(9).test(await text('.bp-card')), 'A reload in the middle leaves everything as it was', await text('.bp-card'));

      await tap('[data-do=road]');
      await tap('.bp-stages [data-do=place]');
      await tap('[data-tile="7"]');
      await tap('[data-tile="8"]');
      await tap('[data-do=show]');
      await setAgain();
      await twice(page, '[data-do=keep]');
      ok(/Step 9, you are here/.test(await text('.bp-about')) && await noSession(page) && whole(await read('guitair.lessons')) === whole(before), '"Leave it as it was" leads back and stores nothing', await text('main'));
      await tap('.bp-stages [data-do=place]');
      await tap('[data-tile="7"]');
      await tap('[data-tile="8"]');
      await tap('[data-do=show]');
      await setAgain();
      await twice(page, '[data-do=use]');
      const placed = await read('guitair.lessons');
      ok((await text('.bp-card h1')) === 'Find your place' && at(11).test(await text('.bp-card')) && await noSession(page), '"Use this place" leads to Today at the new place, and a double tap starts nothing', await text('.bp-card'));
      ok(placed.start === 'finding' && placed.done[STEPS[8]].how === 'skipped' && placed.done[STEPS[9]].how === 'skipped' && Object.keys(placed.done).length === 10 && whole({ ...placed, done: before.done, start: before.start }) === whole(before), 'The open steps of the ticked tiles are left out, every open step begins with its check from now on, and nothing else has changed', JSON.stringify(placed.done));
      ok((await text('.bp-card .bp-small [data-do=place]')) === 'Place me again' && (await page.locator('.bp-card [data-do=skip]').count()) === 0 && (await text('.bp-card [data-do=unmove]')) === 'Back to step 9', 'While the checks look for the place the pill says "Place me again", and the way back stands beside it', await text('.bp-card .bp-small'));
      await shot('shell-placed.png');

      // Placed again from Today: a tile without its tick opens what was left out.
      await twice(page, '.bp-card [data-do=place]');
      const again = await page.locator('.tiles button').evaluateAll((list) => list.map((el) => `${el.getAttribute('aria-pressed') === 'true' ? 'on' : 'off'}${el.disabled ? ' fixed' : ''}`));
      ok(again.slice(6).join() === 'on,on,off,off' && again.slice(0, 6).every((tile) => tile === 'on fixed'), 'The tiles of steps that were left out are ticked and can be changed', again.join());
      await tap('[data-tile="8"]');
      await tap('[data-do=show]');
      ok((await text('.bp-tiles h1')) === 'You begin at step 10: Never a late beat' && (await text('.bp-tiles .bp-say')) === '1 step is left out already. It comes back once as a short check, after a week. Step 10 is open again. Step 10 begins with a quick check as well.', 'Without its tick a step is open again, and the page names it', await text('.bp-tiles .lead'));
      await tap('[data-do=use]');
      const opened = await read('guitair.lessons');
      ok(!opened.done[STEPS[9]] && opened.done[STEPS[8]].at === placed.done[STEPS[8]].at && at(10).test(await text('.bp-card')) && (await text('.bp-card [data-do=unmove]')) === 'Back to step 11', 'The step is open again, the other one is left out as before, and the way back leads to the place of before', await text('.bp-card .bp-small'));
      await twice(page, '.bp-card [data-do=unmove]');
      ok(sorted(await read('guitair.lessons')) === sorted(placed) && at(11).test(await text('.bp-card')) && await noSession(page) && !(await read('guitair.moved')), 'Taken back, everything is as the first placement left it', JSON.stringify((await read('guitair.lessons')).done));

      // The same answers again change nothing.
      await tap('.bp-card [data-do=place]');
      await tap('[data-do=show]');
      ok((await text('.bp-tiles h1')) === 'Your place stays the same: step 11' && /^Your answers leave no step out and open none\. /.test(await text('.bp-tiles .bp-say')), 'Answers that change nothing say so', await text('.bp-tiles .lead'));
      await tap('[data-do=use]');
      ok(sorted(await read('guitair.lessons')) === sorted(placed) && (await page.locator('.bp-card [data-do=unmove]').count()) === 0, 'And nothing is stored for them');
      await close();
    }
    {
      // From the page before a skip, and back to it.
      const { page, text, tap, read, close } = await openAt(SPRING, { progress: player(8, SPRING) });
      const before = await read('guitair.lessons');
      await tap('.bp-card [data-do=skip]');
      await tap(`[data-stop=${STEPS[11]}]`);
      ok((await text('.bp-move [data-do=place]')) === 'Not sure where? Place me again', 'The page before a skip offers the tiles');
      await twice(page, '.bp-move [data-do=place]');
      ok((await text('.bp-tiles h1')) === 'What can you play already?' && (await page.locator('.tiles button[aria-pressed=true]:not(:disabled)').count()) === 0, 'It opens them, and a double tap ticks none');
      await twice(page, '.bp-tiles [data-do=back]');
      ok((await text('.bp-move h1')) === 'Skip to step 12?' && whole(await read('guitair.lessons')) === whole(before), '"Back" leads to the skip as it was, and a double tap skips nothing', await text('main'));
      await tap('.bp-move [data-do=back]');
      ok(at(9).test(await text('.bp-card')), 'And from there to Today');

      // A placement, a backup of it, the lessons started over, and the backup restored.
      await tap('[data-do=road]');
      await tap('.bp-stages [data-do=place]');
      await tap('[data-tile="7"]');
      await tap('[data-do=show]');
      await tap('[data-do=use]');
      const placed = await read('guitair.lessons');
      await tap('[data-do=settings]');
      const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Make a backup' }).click()]);
      const written = fs.readFileSync(await file.path(), 'utf8');
      await page.getByRole('button', { name: 'Start the lessons over' }).click();
      await page.getByRole('button', { name: 'Start over', exact: true }).click();
      ok(!(await read('guitair.moved')), 'Starting the lessons over leaves no record of the placement behind');
      await page.locator('.settings input[type=file]').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(written) });
      await page.getByText(/^Added from the backup: /).waitFor();
      await tap('[data-do=home]');
      const restored = await read('guitair.lessons');
      ok(sorted(restored.done) === sorted(placed.done) && restored.start === 'finding' && at(10).test(await text('.bp-card')) && (await page.locator('.bp-card [data-do=unmove]').count()) === 0, 'A backup made after a placement brings the place back, and no way back that leads nowhere', await text('.bp-card'));
      await close();
    }
    {
      // While Today says "Find your place", the pill opens the tiles.
      const { page, text, tap, close } = await openAt(SPRING, { progress: { ...player(3, SPRING), start: 'finding' } });
      ok((await text('.bp-card h1')) === 'Find your place' && (await text('.bp-card .bp-small .bp-pill')) === 'Place me again' && (await page.locator('.bp-card [data-do=skip]').count()) === 0, 'While the quick checks look for the place, the pill says "Place me again"', await text('.bp-card .bp-small'));
      ok((await text('.bp-card .bp-say')) === 'A few quick checks show where on the road you begin. What you know already gets its tick, and the road goes on.', 'What a check finds known is not called skipped: that word now means left out', await text('.bp-card .bp-say'));
      await tap('.bp-card [data-do=place]');
      ok((await text('.bp-tiles h1')) === 'What can you play already?', 'And opens the tiles');
      await close();
    }
    // The very first start: the tiles, the place, and then the first session.
    const { page, text, tap, read, shot, close } = await openAt(SPRING);
    await tap('[data-do=plays]');
    ok((await page.locator('.tiles button:disabled').count()) === 0 && (await page.locator('.tiles button[aria-pressed=true]').count()) === 0, 'At the first start every tile is open');
    for (const n of [1, 2, 3, 4, 7]) await tap(`[data-tile="${n}"]`);
    await tap('[data-do=show]');
    ok((await text('.bp-tiles h1')) === 'You begin at step 6: A whole tune from tab' && (await text('.bp-tiles .bp-say')) === '7 steps are left out. Each comes back once as a short check: the first after a week, then at most one in two sessions, the earliest step first. Step 6 begins with a quick check as well.', 'What is ticked need not be everything up to a place: the first open step is the place', await text('.bp-tiles .lead'));
    await shot('shell-first-place.png');
    await twice(page, '[data-do=use]');
    ok((await page.locator('main.bp-look[data-kind=ready][data-index="0"]').count()) === 1, 'Then the first session begins, and a double tap does not go on in it', await text('main'));
    const first = await read('guitair.lessons');
    ok(first.start === 'finding' && [0, 1, 2, 3, 4, 7, 8].every((n) => first.done[STEPS[n]]?.how === 'skipped') && Object.keys(first.done).length === 7, 'The steps of the ticked tiles are left out', JSON.stringify(first.done));
    await tap('[data-do=leave]');
    ok((await page.locator('.bp-doors').count()) === 0 && at(6).test(await text('.bp-card')) && (await text('.bp-card [data-do=unmove]')) === 'Back to the beginning', 'Left at once, Today stands at the place, and the way back leads to the beginning', await text('.bp-card'));
    await twice(page, '.bp-card [data-do=unmove]');
    ok((await page.locator('.bp-doors').count()) === 1 && await noSession(page) && !Object.keys((await read('guitair.lessons')).done).length && !(await read('guitair.lessons')).start, 'Taken back, the two doors are there again, and a double tap opens none of them', await text('main'));
    await close();
  }

  /** A session that goes on with the longest name there is. */
  const longest = (el) => { el.textContent = 'Go on: Rockin’ Around the Christmas Tree'; el.parentElement.classList.add('long'); };

  /** The steps that the Road shows: outside winter one less, and other songs in some of them. */
  const onRoad = (now) => STEPS.filter((id) => now === WINTER || id !== 'four-fingers-b7');

  /** The start page, the road with every step, the list and the first screen in one size of the window. */
  async function size(width, height, now = WINTER) {
    const wrong = [];
    const { page, tap, close } = await openAt(now, { progress: player(8, now), viewport: { width, height } });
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
    // On the iPad of 13 inches the whole Road is seen at once, for every step, on its side and upright, also with the bars of
    // a browser. The card does not move from step to step (on a low page by a line at most).
    const tops = [];
    for (const id of onRoad(now)) {
      await page.locator(`[data-step=${id}]`).click();
      await check(`road, ${id}`);
      const fit = await roadFit(page);
      tops.push(fit.top);
      if (fit.over > 0) wrong.push(`road, ${id}: the steps lie ${fit.over} px on the card`);
      if (fit.out > 0) wrong.push(`road, ${id}: the card is ${fit.out} px too short for what stands in it`);
      if (fit.scroll > 0) wrong.push(`road, ${id}: the page has to be moved by ${fit.scroll} px`);
      if (fit.pill < 8) wrong.push(`road, ${id}: "Place me again" is ${fit.pill} px from the bar above it`);
    }
    if (new Set(tops).size > 1) wrong.push(`road: the card stands at ${[...new Set(tops)].join(', ')} px`);
    await tap('[data-do=songs]');
    await check('songs');
    if (await page.locator('.bp-list').evaluate((el) => el.scrollWidth > el.clientWidth + 1)) wrong.push('the list scrolls sideways');
    // The pages that move the player: the skip with one step and with many, Today with both pills, and the tiles.
    await tap('[data-do=home]');
    await tap('.bp-card [data-do=skip]');
    await check('skip');
    await tap(`[data-stop=${STEPS[15]}]`);
    await check('skip, to the end');
    await tap(`[data-stop=${STEPS[11]}]`);
    await tap('.bp-move [data-do=skip]');
    await check('today, after a skip');
    await tap('[data-do=road]');
    for (const id of [STEPS[9], STEPS[14]]) { await page.locator(`[data-step=${id}]`).click(); await check(`road after a skip, ${id}`); }
    await tap('.bp-stages [data-do=place]');
    await check('tiles');
    await tap('[data-tile="10"]');
    await tap('[data-do=show]');
    await check('place');
    await tap('[data-do=use]');
    await check('today, placed');
    await close();
    const first = await openAt(SPRING, { viewport: { width, height }, songs: [own('my-1', 'Test Waltz', 'sn'), own('my-2', 'Our Summer Song', 'sb')] });
    wrong.push(...(await faults(first.page)).map((fault) => `first: ${fault}`));
    await first.close();
    ok(wrong.length === 0, `Everything has its place at ${width}x${height}`, wrong.slice(0, 6).join('; '));
  }

  /** How the steps of the Road and the card below them lie: how far the lowest step reaches into the card, how far the
      page has to be moved to see all of it, whether anything reaches out of the card, where the card begins, and how far
      "Place me again" is from the bar above it. */
  const roadFit = (page) => page.evaluate(() => {
    const road = document.querySelector('.bp-road');
    const card = document.querySelector('.bp-about');
    const box = card.getBoundingClientRect();
    const low = Math.max(...[...document.querySelectorAll('.bp-stages li button')].map((el) => el.getBoundingClientRect().bottom));
    const inside = Math.max(...[...card.querySelectorAll('*')].map((el) => el.getBoundingClientRect().bottom));
    const pill = document.querySelector('.bp-stages .bp-pill').getBoundingClientRect().top - road.querySelector('.bp-top').getBoundingClientRect().bottom;
    return { over: Math.round(low - box.top), scroll: road.scrollHeight - road.clientHeight, out: Math.round(inside - box.bottom), top: Math.round(box.top), pill: Math.round(pill) };
  });

  /** The smaller iPad on its side, 1194 by 834. The Road is the fullest page: no step may lie on the card below it. The
      step the player is on is seen without moving the page, and no other step needs more than a small move. */
  async function lowRoad(now = WINTER) {
    const [width, height] = [1194, 834];
    const wrong = [];
    const { page, tap, close } = await openAt(now, { progress: player(8, now), viewport: { width, height } });
    wrong.push(...(await faults(page)).map((fault) => `today: ${fault}`));
    await tap('[data-do=road]');
    wrong.push(...(await faults(page)).map((fault) => `road, as it opens: ${fault}`));
    let most = 0;
    for (const id of onRoad(now)) {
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
    firstEvening().then(threeSongs).then(skipping).then(songsAfterSkip),
    fourChords(),
    size(1032, 1238),
    today().then(troubles).then(reading).then(leftOut),
    road().then(songList).then(placing).then(small).then(topLine),
    size(1376, 1032).then(() => size(1376, 940)).then(() => size(1032, 1376)).then(pickedAndMoved).then(lowRoad),
    size(1376, 1032, SPRING).then(() => size(1376, 940, SPRING)).then(() => lowRoad(SPRING)),
  ]);
};
