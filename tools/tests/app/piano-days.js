// What a player at the piano notices from one evening to the next, and at the edges of a page: exercises go on where they
// were, the large button keeps its meaning, the words of a page can be followed on that page, and nothing covers the notes.
// Every part opens right at its own page, as a session that was interrupted there.
const path = require('path');
const { createRequire } = require('module');
const { pathToFileURL } = require('url');
const { fakeSound, readPage } = require('./piano-tools');

const app = path.resolve(__dirname, '../../../app');
const DAY = 86_400_000;
const NOW = Date.UTC(2027, 1, 3, 17, 0);

/** The recordings need a second and a half. */
const slow = () => { const load = window.fetch; window.fetch = async (...all) => { await new Promise((done) => setTimeout(done, 1500)); return load(...all); }; };

module.exports = async ({ ok, newPage, site }) => {
  globalThis.window ??= { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
  const { runnerImport } = await import(pathToFileURL(createRequire(path.join(app, 'package.json')).resolve('vite')).href);
  const { steps } = (await runnerImport(path.resolve(app, 'src/lessons/piano/road.ts'), { configFile: false, root: app, logLevel: 'error' })).module;
  const stepAt = (id) => steps.findIndex((step) => step.id === id);

  /** What was done before: all steps up to this one, some sessions of this one, and more if it is given. */
  const before = (id, sessions, more = {}) => ({
    done: Object.fromEntries(steps.slice(0, stepAt(id)).filter(({ winter }) => !winter).map((step) => [step.id, { at: NOW - 3 * DAY, how: 'lesson', seen: 3 }])),
    cards: Object.fromEntries(steps.slice(0, stepAt(id) + 1).map((step) => [step.id, step.points.length])),
    sessions: Array.from({ length: sessions }, (_, i) => ({ at: NOW - (sessions - i) * DAY, step: id, minutes: 15, long: true })),
    start: 'nothing', chosen: id, tempos: {}, songs: {}, ...more,
  });

  /** Opens the app at one part of a session, or at its start page when no part is given. */
  const openAt = async (progress, block, { size = process.env.SIZE?.split('x').map(Number) ?? [1376, 844], after = [], start = true } = {}) => {
    const tools = await newPage({ viewport: { width: size[0], height: size[1] } });
    const { page } = tools;
    await page.clock.install({ time: NOW });
    await page.addInitScript(fakeSound);
    const day = block && { length: 'long', blocks: [{ part: 'ready', kind: 'ready', minutes: 2 }, block, ...after, { part: 'end', kind: 'end', minutes: 0 }], index: 1, seconds: 300, before: progress, at: NOW - 60_000 };
    await page.addInitScript(([saved, session]) => {
      localStorage.setItem('guitair.instrument', 'piano');
      if (localStorage.getItem('guitair.lessons.piano')) return;
      localStorage.setItem('guitair.lessons.piano', saved);
      if (session) localStorage.setItem('guitair.session.piano', session);
    }, [JSON.stringify(progress), day ? JSON.stringify(day) : '']);
    await page.goto(site.url);
    await page.clock.runFor(300);
    const pass = async (ms, step = 400) => { for (let left = ms; left > 0; left -= step) await page.clock.runFor(Math.min(step, left)); };
    const faults = [];
    const read = async () => { const now = await page.evaluate(readPage); if (now) for (const fault of await tools.layoutFaults()) faults.push(`${now.title || 'while it runs'}: ${fault}`); return now; };
    const tap = async (what, name) => {
      await (what === 'main' ? page.locator('[data-do=main]') : page.locator(what === 'side' ? '[data-do=side]' : '.ls-choice button', name ? { hasText: name } : {}).first()).click();
      await pass(900);
      return read();
    };
    const until = async (test, most = 300) => { for (let i = 0; i < most; i++) { const now = await page.evaluate(readPage); if (now && test(now)) { await pass(900); return read(); } await pass(1000); } return page.evaluate(readPage); };
    const sounds = () => page.evaluate(() => { const all = { struck: window.struck.length, clicks: window.clicks.length }; window.struck = []; window.clicks = []; return all; });
    const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('guitair.lessons.piano')));
    if (start) await page.locator('[data-do=start]').click();
    await pass(900);
    return { ...tools, pass, read, tap, until, sounds, stored, faults, close: () => tools.context.close() };
  };
  const drill = (id, form, minutes = 3, kind = 'drill') => ({ part: 'drill', kind, step: id, form, minutes });
  const song = (id, nth, minutes = 3) => ({ part: 'song', kind: 'song', step: id, nth, minutes });
  const fits = (faults, what) => ok(!faults.length, `${what}: every page fits`, [...new Set(faults)].join(' · '));

  // ---------- by ear ----------
  {
    // The first try of the day is the exercise of last time, and it says which song it means.
    const { drills, order } = steps[stepAt('tune-by-ear')];
    const [first, second] = order.map((place) => drills[place]);
    const { read, tap, close, faults } = await openAt(before('tune-by-ear', 1, { tempos: { [`drill tune-by-ear ${order[0]}`]: [{ at: NOW - DAY, n: 2 }] } }));
    let now = await read();
    for (let i = 0; i < 12 && now.kind !== 'cold'; i++) now = now.running || now.answers.length ? await tap(now.answers.length ? 'answer' : 'main') : await tap(now.side.includes('Skip') ? 'side' : 'main', now.side.includes('Skip') ? 'Skip' : undefined);
    ok(now.kind === 'cold' && now.title === first.name, 'The first try of the day is the exercise of last time', now.title);
    ok(/Gubben Noak, bars 5 to 8\. Start on E with finger 3/.test(now.say), 'It says which song and which bars', now.say);
    for (let i = 0; i < 6 && now.kind !== 'drill'; i++) now = await tap(now.side.includes('Skip') ? 'side' : 'main', now.side.includes('Skip') ? 'Skip' : undefined);
    ok(now.title === second.name, 'The exercise itself is the next one', now.title);
    fits(faults, 'The start of an evening');
    await close();
  }
  {
    const key = 'drill tune-by-ear 0';
    const { read, tap, stored, close, faults } = await openAt(before('tune-by-ear', 3, { tempos: { [key]: [{ at: NOW - 2 * DAY, n: 2 }], [`${key} bars`]: [{ at: NOW - 2 * DAY, n: 2 }] } }), drill('tune-by-ear', 0, 0));
    let now = await read();
    ok(/^Last time two bits worked/.test(now.say), 'The first page says that it goes on', now.say);
    now = await tap('main');
    ok(/^Bit 3 of 4/.test(now.say), 'By ear it goes on after the bits that worked last time', now.say);
    now = await tap('main');
    ok(now.title === 'Your turn' && now.side.includes('Skip'), 'When the time is up, there is a way out', now.side.join());
    now = await tap('answer', 'That was it');
    ok(now.main === 'Finish' && now.side.includes('Next bit'), 'And the large button leads on', `${now.main} · ${now.side}`);
    await tap('main');
    ok((await stored()).tempos[key].at(-1).n === 3, 'What worked is kept');
    fits(faults, 'By ear');
    await close();
  }
  {
    // A bit that was left for today is the first one tomorrow, even when a later one worked.
    const key = 'drill tune-by-ear 0';
    const { tap, until, stored, close } = await openAt(before('tune-by-ear', 0), drill('tune-by-ear', 0, 9));
    const mine = async () => { const now = await tap('main'); return now.title === 'Your turn' ? now : tap('main'); };
    await mine();
    await tap('answer', 'That was it');
    await mine();
    for (let i = 0; i < 3; i++) { await tap('answer', 'Not yet'); if (i < 2) await until((p) => p.title === 'Your turn'); }
    await mine();
    await tap('answer', 'That was it');
    await mine();
    await tap('answer', 'That was it');
    const end = await tap('main');
    ok(end.number === '3', 'Three of four bits worked', end.number);
    await tap('main');
    const { tempos } = await stored();
    ok(tempos[key].at(-1).n === 3 && tempos[`${key} bars`].at(-1).n === 1, 'It goes on with the one that is missing', JSON.stringify([tempos[key].at(-1).n, tempos[`${key} bars`]?.at(-1).n]));
    await close();
  }

  // ---------- a quick check ----------
  {
    const { read, tap, close, faults } = await openAt(before('sit-and-sound', 0), { part: 'new', kind: 'check', step: 'sit-and-sound', minutes: 2 });
    let now = await read();
    ok(now.main === 'I have tried it' && now.keys === 1, 'Five tries in a check are on its first page already', now.main);
    now = await tap('main');
    ok(now.questions > 0, 'And then come the questions', now.title);
    fits(faults, 'The first check');
    await close();
  }
  {
    const { tap, close, faults } = await openAt(before('read-by-step', 0), { part: 'new', kind: 'check', step: 'read-by-step', minutes: 2 });
    await tap('main');
    const now = await tap('side', 'Skip');
    ok(/^Now the tune of Ode to Joy/.test(now.say), 'The second part of a check has words of its own', now.say);
    fits(faults, 'A check with two parts');
    await close();
  }

  // ---------- the last page ----------
  {
    const { tap, close, faults } = await openAt(before('sit-and-sound', 1), drill('sit-and-sound', 0));
    await tap('main');
    await tap('answer', 'All five');
    const now = await tap('main');
    ok(now.title === 'That was today' && /Five slow notes All five tries worked/.test(now.text), 'An evening without a song has its good news too', now.text);
    fits(faults, 'The last page');
    await close();
  }

  // ---------- bars that grow ----------
  {
    const id = 'broken-chords';
    const saved = before(id, 1);
    const { tap, until, stored, close } = await openAt(saved, drill(id, 0));
    await tap('main');
    let now = await until((p) => p.answers.length > 0);
    now = await tap('answer', 'All five');
    ok(now.title === 'Now bars 1 to 5', 'Five clean rounds bring one more bar', now.title);
    const { tempos } = await stored();
    ok(tempos[`drill ${id} 0 bars`]?.at(-1).n === 1 && !tempos[`drill ${id} 0`], 'How far it came is kept, and not called finished');
    await close();
    const next = { ...saved, tempos };
    const again = await openAt(next, drill(id, 0));
    now = await again.read();
    ok(/bars 1 to 5/.test(now.say) && /Bars 1 to 5 of Brahms’ Lullaby/.test(now.text), 'The next evening goes on with these bars', now.say);
    fits(again.faults, 'Bars that grow');
    await again.close();
    const last = await openAt(next, drill(id, 0, 1, 'again'));
    await last.sounds();
    await last.tap('main');
    await last.until((p) => !p.running);
    const { clicks } = await last.sounds();
    ok(clicks >= 5 * 3 + 3 && clicks < 8 * 3, '“Once more” has the same bars, not all eight', `${clicks} clicks`);
    await last.close();
  }

  // ---------- a song ----------
  {
    // The words speak of bars that are not on the page, so there is a button that leads to them.
    const { page, tap, until, pass, read, close, faults } = await openAt(before('two-whole-songs', 3), song('two-whole-songs', steps[stepAt('two-whole-songs')].songs.findIndex(({ id }) => id === 'oj'), 9));
    let now = await read();
    ok(/^Bars 8 to 11 first/.test(now.say) && now.side.includes('Bars 8 to 11 first'), 'The bars that come first are one tap away', now.side.join());
    await tap('side', 'Bars 8 to 11 first');
    ok(await page.locator('.bp-look.running .ls-five').count() === 1, 'They go round five times');
    now = await until((p) => !p.running);
    ok(now.main === 'Play' && /start/.test(now.say) && !now.side.some((text) => / first$/.test(text)), 'After that comes the whole song', `${now.main} · ${now.side}`);
    await tap('main');
    await until((p) => p.answers.length > 0);
    now = await tap('answer', 'Not yet');
    ok(now.title === 'Where did you stop?' && /^Five rounds/.test(now.main), 'After “Not yet” the hard bars come first', now.main);
    // Minus and plus change the words of the large button. Quick taps on them all count.
    const barNow = async () => Number(/\d+/.exec(await page.locator('.bp-tools .bp-tempo span').first().innerText())[0]);
    const from = await barNow();
    for (let i = 0; i < 3; i++) { await page.locator('.bp-tools .bp-tempo button').first().click(); await page.clock.runFor(150); }
    const back = await barNow();
    for (let i = 0; i < 3; i++) { await page.locator('.bp-tools .bp-tempo button').last().click(); await page.clock.runFor(150); }
    ok(back === from - 3 && await barNow() === from, 'Three quick taps on minus are three bars, and so are three on plus', `from ${from} to ${back} and to ${await barNow()}`);
    await pass(900);
    await tap('main');
    await until((p) => !p.running);
    await pass(10 * 60_000, 30_000);
    now = await read();
    ok(now.main === 'Play' && now.side.includes('Go on'), 'The large button keeps its meaning while the page stands', `${now.main} · ${now.side}`);
    await tap('main');
    await until((p) => p.answers.length > 0);
    now = await tap('answer', 'Not yet');
    ok(now.title === 'Where did you stop?' && now.main === 'Finish', 'The next page leads on, because the time is up', now.main);
    const numbers = await page.locator('.bp-slot:not(.gone) .bp-number').allInnerTexts();
    const bars = await page.locator('.bp-slot:not(.gone) .staffbar').count();
    ok(bars >= 8 && numbers.map(Number).every((n, i, all) => !i || n > all[i - 1]), 'Many bars can be tapped, in their order', `${bars} bars, rows from ${numbers}`);
    fits(faults, 'A song with hard bars');
    await close();
  }
  {
    // A song for fun is the version that went through, not the newest one of the step.
    const { page, tap, until, pass, stored, close } = await openAt(before('broken-chords', 2, {
      songs: { oj: { at: NOW - 2 * DAY, times: 9 } }, tempos: { 'song oj tune 1': [{ at: NOW - 90 * DAY, n: 80 }], 'song oj tune 4': [{ at: NOW - 20 * DAY, n: 66 }] },
    }), { part: 'fun', kind: 'liked', minutes: 2 });
    await page.locator('.ls-cards button', { hasText: 'Ode to Joy' }).click();
    await pass(900);
    await tap('main');
    await until((p) => p.answers.length > 0);
    await tap('answer', 'Yes');
    const { tempos } = await stored();
    ok(tempos['song oj tune 4'].length === 2 && !tempos['song oj tune 5'], 'For fun a song comes back as it was played', Object.keys(tempos).join());
    await close();
  }

  {
    // It is February. The carols of December are the songs that were played most and that waited longest, but they wait for winter.
    const songs = { jb: { at: NOW - 40 * DAY, times: 20 }, sn: { at: NOW - 41 * DAY, times: 15 }, oj: { at: NOW - 3 * DAY, times: 3 }, gn: { at: NOW - 2 * DAY, times: 2 } };
    const titles = async (block) => { const { page, close } = await openAt(before('tune-by-ear', 2, { songs }), block); const all = await page.locator('.ls-cards button').allInnerTexts(); await close(); return all.map((text) => text.split('\n')[0]); };
    const fun = await titles({ part: 'fun', kind: 'liked', minutes: 2 });
    ok(fun.length === 3 && fun.includes('Ode to Joy') && !fun.some((title) => /Jingle Bells|Silent Night/.test(title)), 'For fun no carol is offered outside winter', fun.join());
    const old = await titles({ part: 'song', kind: 'old', minutes: 4 });
    ok(old.join() === 'Ode to Joy,Gubben Noak,Silent Night,Jingle Bells', 'Among the songs one can play the carols come last then', old.join());
  }

  // ---------- songs from chord names ----------
  {
    const { page, tap, pass, close } = await openAt(before('connected-notes', 3), song('connected-notes', steps[stepAt('connected-notes')].songs.findIndex(({ hand }) => hand === 'l')));
    await tap('main');
    await pass(5000);
    const keys = await page.evaluate(() => ({ left: document.querySelectorAll('.bp-below .keys .on.l').length, right: document.querySelectorAll('.bp-below .keys .on.r').length, fingers: document.querySelectorAll('.bp-below .keys .on.l .finger').length }));
    ok(keys.left > 0 && !keys.right && keys.fingers === keys.left, 'The left hand alone sees its own keys and fingers', JSON.stringify(keys));
    await close();
  }
  {
    const id = 'songs-from-chords';
    const { page, tap, pass, sounds, close, faults } = await openAt(before(id, 4), song(id, steps[stepAt(id)].songs.findIndex(({ id: name, level }) => name === 'lb' && level === 3)));
    // Play was tapped, but the recordings are still on their way.
    await page.evaluate(slow);
    await tap('main');
    const now = await tap('side', 'Chords');
    await pass(3000);
    ok(!(await sounds()).clicks, 'Who looks at the chords does not hear the song begin behind them');
    ok(now.keys === 4 && now.litKeys === 12 && await page.locator('.pl-chords small').count() === 4, 'The chords of a long song can be looked up, with the deep notes', `${now.keys} keyboards, ${now.litKeys} keys`);
    ok((await tap('main')).main === 'Play', 'And back to the song');
    fits(faults, 'The chords');
    await close();
  }
  {
    // So can the chords of a tune, on the evening when it is a page of chords.
    const id = 'whole-chords';
    const { read, tap, close, faults } = await openAt(before(id, 4), song(id, steps[stepAt(id)].songs.findIndex(({ id: name, view }) => name === 'os' && view === 'chords')));
    const { title, side } = await read();
    ok(title === 'Oh! Susanna' && side.includes('Chords'), 'A tune that is shown as chords has the button for them too', `${title}: ${side}`);
    const now = await tap('side', 'Chords');
    ok(now.keys === 3 && now.litKeys === 9, 'It leads to its three chords', `${now.keys} keyboards, ${now.litKeys} keys`);
    fits(faults, 'The chords of a tune');
    await close();
  }

  {
    // From the road a song opens with both hands heard, and the hands of a song from chord names can be changed.
    const { page, goTo, close } = await openAt(before('connected-notes', 1), null, { start: false });
    const opened = async (title) => {
      await goTo('road');
      await page.locator('[data-step=two-whole-songs]').click();
      await page.locator('.bp-about button', { hasText: title }).first().click();
      await page.clock.runFor(900);
      const hands = await page.locator('.bp-tool', { hasText: 'Hands' }).innerText().catch(() => 'no such button');
      await page.locator('[data-do=leave]:visible').first().click();
      await page.clock.runFor(700);
      return hands.replace(/\s+/g, ' ');
    };
    const [ode, letItBe] = [await opened('Ode to Joy'), await opened('Let It Be')];
    ok(/both play/.test(ode), 'A song from the road is heard with both hands', ode);
    ok(/only the right/.test(letItBe), 'Where the step has one hand only, the stand says so and can change it', letItBe);
    await close();
  }

  // ---------- keys that are tapped ----------
  {
    const { page, pass, close } = await openAt(before('sit-and-sound', 1), drill('sit-and-sound', 0));
    const putAway = () => page.evaluate(() => { window.sleepy = true; Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; });
    const play = async () => {
      for (const key of [60, 62, 64]) { await page.locator(`.p-tap [data-key="${key}"] rect`).first().click(); await pass(300, 20); }
      return page.evaluate(() => { const all = window.struck.map(({ at }) => at); window.struck = []; return all; });
    };
    await page.evaluate(slow);
    await play();
    await pass(3000);
    const late = await play();
    ok(late.length === 3, 'Keys that were tapped while the piano loads do not sound later', late.join());
    await putAway();
    const times = await play();
    ok(times.length === 3 && times.every((at, i) => !i || at - times[i - 1] > 0.2), 'After the app was put away every key sounds when it is tapped', times.join());
    // A key that is held for long is too late for its own sound, but the finger that goes up wakes the speaker for the next one.
    await putAway();
    for (const key of [60, 62]) {
      await page.locator(`.p-tap [data-key="${key}"] rect`).first().hover();
      await page.mouse.down();
      await pass(700, 20);
      await page.mouse.up();
      await pass(300, 20);
    }
    const held = await page.evaluate(() => window.struck.length);
    ok(held === 1, 'After a key that was held for long, the next one sounds', held);
    await close();
  }

  // ---------- the stand ----------
  {
    const { page, goTo, pass, close } = await openAt(before('connected-notes', 1), null, { start: false });
    await goTo('songs');
    await page.locator('.bp-list [data-song=jb]').click();
    await pass(900);
    await page.evaluate(() => { window.whole = window.fetch; window.fetch = () => Promise.reject(new TypeError('no connection')); });
    for (const time of ['', ' the second time as well']) {
      await page.locator('.bp-desk [data-do=play]').click();
      await pass(600);
      ok(await page.locator('.bp-trouble').isVisible() && await page.locator('.bp-desk [data-do=play]').isVisible(), `Without the recordings the stand says so at once${time}`);
    }
    await page.locator('[data-do=full]').click();
    await pass(900);
    await page.locator('.bp-full [data-do=play]').click();
    await pass(600);
    for (const [width, height] of [[1376, 844], [1032, 1376]]) {
      await page.setViewportSize({ width, height });
      await pass(300);
      // The message and the signs beside it lie in one line, and all of them on the screen.
      const room = await page.evaluate(() => { const [words, last] = ['.bp-margin [role=alert]', '.bp-margin [data-do=leave]'].map((name) => document.querySelector(name)?.getBoundingClientRect()); return words ? [Math.round(innerHeight - words.bottom), Math.round(innerWidth - last.right), Math.round(words.height)] : null; });
      ok(room && room[0] >= 0 && room[1] >= 0 && room[2] <= 46, `So does the full screen, below the notes, at ${width}x${height}`, String(room));
    }
    await page.setViewportSize({ width: 1376, height: 844 });
    await page.locator('.bp-full [data-do=leave]').click();
    await page.evaluate(() => { window.fetch = window.whole; });
    await pass(900);
    await page.locator('[data-do=fix]').click();
    await pass(900);
    await page.locator('.p-stand button', { hasText: 'Hear it' }).click();
    for (let i = 0; i < 300 && !/Now you/.test(await page.locator('.p-stand h2').innerText()); i++) await pass(50, 50);
    await page.locator('.p-stand button', { hasText: 'Count me in' }).click();
    await pass(300);
    ok(await page.locator('.p-stand button', { hasText: 'Stop' }).count() === 1, '“Count me in” counts right after the bar was heard');
    await close();
  }

  // ---------- the click that falls silent ----------
  {
    const id = 'play-through';
    const form = steps[stepAt(id)].drills.findIndex(({ kind }) => kind === 'click');
    const { read, tap, until, stored, close, faults } = await openAt(before(id, 2), drill(id, form));
    await tap('main');
    let now = await until((p) => p.answers.length > 0);
    ok(/were you together/.test(now.title), 'After the minute the player says whether they met the click again', now.title);
    now = await tap('answer', 'Not yet');
    ok(now.main === 'Finish' && now.side.includes('One more minute'), 'And goes on or tries again', now.side.join());
    ok(!(await stored()).tempos[`drill ${id} ${form}`], 'A no is not kept as a success');
    fits(faults, 'The click');
    await close();
    const again = await openAt(before(id, 2), drill(id, form, 1, 'again'));
    now = await again.read();
    ok(/When the Saints/.test(now.say), '“Once more” says what to play', now.say);
    await again.close();
  }

  {
    // A whole song as an exercise goes round three times. Once more is one round, so that page has other words.
    const id = 'play-through';
    const form = steps[stepAt(id)].drills.findIndex(({ kind }) => kind === 'song');
    const says = async (kind) => { const { read, close, faults } = await openAt(before(id, 2), drill(id, form, 2, kind)); const { say } = await read(); fits(faults, `A whole song as an exercise, ${kind}`); await close(); return say; };
    const [first, more] = [await says('drill'), await says('again')];
    ok(/ round and round\. .* It goes round /.test(first) && /^Once more, .* Once through, /.test(more) && !/round and round/.test(more), '“Once more” speaks of one round of a song, not of three', more);
  }

  // ---------- a row full of notes ----------
  {
    // Four bars of Morning Mood press 21 notes into one row of the upright iPad. There they stand in two rows, as they do while it plays.
    const { songs } = steps[stepAt('connected-notes')];
    const nth = songs.findIndex(({ id }) => id === 'mm');
    for (const [size, rows] of [[[1032, 1238], 2], [[1376, 894], 1]]) {
      const { page, read, close, faults } = await openAt(before('connected-notes', nth), song('connected-notes', nth), { size });
      const now = await read();
      const seen = await page.locator('.bp-peek:visible svg.p-staff').count();
      ok(now.title === 'Morning Mood' && seen === rows, `Before it plays, ${now.title} has ${rows} ${rows > 1 ? 'rows' : 'row'} at ${size.join('x')}`, `${seen}`);
      fits(faults, `Morning Mood at ${size.join('x')}`);
      await close();
    }
  }

  // ---------- many words above the notes ----------
  {
    // Before the music every line of words makes the notes below it smaller. So no song and no exercise of the road has so many
    // words that its finger numbers are hard to read. The smallest are those of Brahms’ Lullaby with whole chords, with 19 px.
    const small = [];
    for (const { id, songs, drills } of steps) {
      const pages = [...songs.map((_, nth) => song(id, nth)), ...drills.flatMap((exercise, form) => (exercise.song ? [drill(id, form)] : []))];
      const { page, tap, close } = await openAt(before(id, 3), pages[0], { size: [1376, 844], after: pages.slice(1) });
      for (const { kind } of pages) {
        const [title, number] = await page.evaluate(() => [document.querySelector('.bp-look h1').innerText, Math.min(...[...document.querySelectorAll('.bp-page .abcjs-annotation')].filter((el) => el.getClientRects().length).map((el) => parseFloat(getComputedStyle(el).fontSize) * el.getScreenCTM().a))]);
        if (number < 18.9) small.push(`${title} (${id}, ${kind}): ${number.toFixed(1)} px`);
        await tap('side', 'Skip');
      }
      await close();
    }
    ok(!small.length, 'No page has so many words that its finger numbers are small', small.join(' · '));
  }

  // ---------- five minutes after a song that broke off ----------
  {
    // A song that did not go through has no speed, only its turn. It is still the one of last time.
    const { id, songs } = steps[stepAt('both-hands')];
    const key = ({ id: name, view, level, bars, hand }) => `${id} song ${name} ${view} ${level}${bars ? ` bars ${bars.join('-')}` : ''}${hand ? ` hand ${hand}` : ''}`;
    const names = { ml: 'Mary Had a Little Lamb', oj: 'Ode to Joy' };
    for (const order of [['ml', 'oj'], ['oj', 'ml']]) {
      const turns = Object.fromEntries(order.map((name) => [key(songs.find((entry) => entry.id === name)), 1]));
      // Only the song of the evening before went through.
      const tempos = { [key(songs.find((entry) => entry.id === order[0])).slice(id.length + 1)]: [{ at: NOW - 2 * DAY, n: 60 }] };
      const { page, pass, read, tap, close } = await openAt(before(id, 2, { turns, tempos }), null, { start: false });
      await page.locator('[data-do=short]').click();
      await pass(900);
      let now = await read();
      for (let i = 0; i < 12 && now.kind !== 'song'; i++) now = await tap(now.answers.length ? 'answer' : now.side.includes('Skip') ? 'side' : 'main', now.side.includes('Skip') ? 'Skip' : undefined);
      ok(now.title === names[order[1]], `Five minutes after ${names[order[1]]} broke off bring it again`, now.title);
      await close();
    }
  }

  // ---------- nothing on the notes ----------
  for (const [id, height] of [['whole-chords', 892], ['whole-chords', 844], ['play-through', 892], ['f-chord', 844]]) {
    const form = steps[stepAt(id)].drills.findIndex(({ kind }) => kind === 'loop');
    const { page, tap, pass, close } = await openAt(before(id, 0), drill(id, form), { size: [1376, height] });
    await tap('main');
    await pass(800);
    const room = await page.evaluate(() => {
      const numbers = [...document.querySelectorAll('.bp-count b')].map((el) => el.getBoundingClientRect());
      const notes = [...document.querySelectorAll('.bp-slot .staves .abcjs-note, .bp-slot .staves .abcjs-staff')].map((el) => el.getBoundingClientRect());
      return numbers.length ? Math.round(Math.min(...numbers.map((box) => box.top)) - Math.max(...notes.map((box) => box.bottom))) : null;
    });
    ok(room !== null && room >= 0, `The count before the bars of ${id} stands below the notes at ${height}`, `${room} px`);
    await close();
  }
};
