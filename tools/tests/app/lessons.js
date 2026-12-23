// The Lessons screen: where to start, the steps, the exercises, a guided session from start to end, and the progress in the backup.
// The clock of the page is moved by hand, so a session of 20 minutes takes seconds.
const fs = require('fs');

/** Notes every sound the page starts: when, and how high its tone is. */
const listen = () => {
  window.__sounds = [];
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (when = 0, ...rest) {
    const rate = this.playbackRate.value;
    window.__sounds.push({ when, rate, sampleRate: this.buffer.sampleRate, data: this.buffer.getChannelData(0).slice(4000, 12000) });
    return start.call(this, when, ...rest);
  };
};

const button = (page, name, exact = true) => page.getByRole('button', { name, exact });
const next = (page) => page.locator('.session-foot').getByRole('button', { name: /^Next/ });
const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('guitair.lessons') || 'null'));
/** Answers every question of the quick check on the screen. */
async function answer(page, yes) {
  for (const choice of await page.locator('.questions .segment').all()) await choice.getByRole('button', { name: yes ? 'Yes' : 'Not yet' }).click();
}

async function start({ ok, page, site, rail, seen, shot, nameless }) {
  await page.goto(site.url);
  await page.locator('.lessons').waitFor();
  await page.evaluate(() => document.fonts.ready);
  const total = await page.locator('.step-item').count();
  ok((await page.locator('.rail button[aria-current]').innerText()).trim() === 'Lessons' && total >= 10, `The app opens on the lessons and shows the ${total} steps of the road`);
  ok(await seen('Where do you start?') && (await page.locator('.road-marks > span').count()) === total + 1, 'The road has a mark for every step, and one for what comes later');
  ok((await page.evaluate(() => window.__screenOn)) === 0 && (await nameless()) === 0, 'Every control has a name');
  await shot('lessons-welcome.png');

  await button(page, 'Start the quick checks').click();
  const first = await page.locator('.step h2').innerText();
  ok(await button(page, 'Next check').isDisabled(), 'A check needs an answer to every question');
  await shot('lessons-placement.png');
  await answer(page, true);
  await button(page, 'Next check').click();
  ok((await page.locator('.step h2').innerText()) !== first && (await page.locator('.step-item.done').count()) === 1, 'A check that is passed marks its step as done and goes on to the next');
  for (let i = 0; i < 2; i++) {
    await answer(page, false);
    await button(page, 'Next check').click();
  }
  ok(await seen('You are here') && (await page.locator('.step-item.now').innerText()).startsWith('2') && (await page.locator('.placement, .check-card').count()) === 0, 'After two misses in a row the lessons start at the first gap');
  ok((await page.locator('.step-state').allInnerTexts()).join('|') === 'You had this already|You are here|Something to fix', 'The list shows what is known and what is missing', (await page.locator('.step-state').allInnerTexts()).join('|'));
  await page.reload();
  await page.locator('.lessons').waitFor();
  ok((await page.locator('.step-item.done').count()) === 1 && (await page.locator('.welcome').count()) === 0, 'The progress is still there after a restart');

  // One step done again, and taken back.
  await page.locator('.step-item').first().click();
  await button(page, 'Quick check').click();
  ok(await seen('You passed this check'), 'A step that is done says when');
  await button(page, 'Mark this step as not done').click();
  ok((await page.locator('.step-item.done').count()) === 0, 'It can be opened again');
  await answer(page, false);
  await button(page, 'Done').click();
  ok(await seen('Not yet, and now you know what to work on') && (await page.locator('.step .notice li').count()) >= 1, 'A no leads to what to do about it');
  await button(page, 'Show the mistakes and how to fix them').click();
  ok((await page.locator('.step .point').count()) >= 1, 'And to the mistakes of the step');

  // From a step to one of its songs.
  await page.locator('.step-tabs').getByRole('button', { name: 'Songs' }).click();
  const title = await page.locator('.step-songs strong').first().innerText();
  await page.locator('.step-songs button').first().click();
  ok((await page.locator('.song h2').innerText()) === title && (await rail('Songs').getAttribute('aria-current')) === 'page', 'A song of the step opens on the Songs screen', title);
}

/** A whole session of 20 minutes, then the next one, which starts with the quick check. */
async function session({ ok, page, site, seen, shot, nameless }) {
  await page.clock.install({ time: new Date('2026-12-21T18:00:00') }); // a Monday
  await page.goto(site.url);
  await page.locator('.lessons').waitFor();
  await page.locator('.step-item').first().click();
  await button(page, 'Start 20 minutes').click();
  const names = [];
  const points = [];
  let unnamed = 0;
  ok(await seen('20 min left'), 'A session says how long it takes');
  ok((await page.evaluate(() => window.__screenOn)) === 1, 'The screen stays on during a session');
  await button(page, 'Pause the clock').click();
  await page.clock.runFor(5000);
  const paused = await page.locator('.part-clock').innerText();
  await button(page, 'Go on with the clock').click();
  await page.clock.runFor(10000);
  ok(paused === 'Paused' && /^0:5\d$/.test(await page.locator('.part-clock').innerText()), 'The clock can be stopped', await page.locator('.part-clock').innerText());
  for (let i = 0; i < 40 && (await page.locator('.end-card').count()) === 0; i++) {
    const name = await page.locator('.session-head strong').innerText();
    if (/^New today/.test(name)) points.push(name);
    const plain = name.split(' · ')[0];
    if (names[names.length - 1] !== plain) {
      names.push(plain);
      await shot(`lessons-session-${names.length}.png`);
    }
    unnamed += await nameless();
    await page.clock.runFor(61000);
    await next(page).click();
  }
  ok(names[0] === 'Tune' && names.includes('New today') && names.includes('Exercise') && names.indexOf('The whole song') > names.indexOf('Exercise') && names[names.length - 1] === 'A song you like', 'It goes from tuning over the new thing and the exercise to the songs', names.join(', '));
  ok(points.length >= 1 && points.length <= 5 && unnamed === 0, 'The new things come one at a time', points.join(', '));
  ok(/^That was \d+ minutes/.test(await page.locator('.end-card h2').innerText()), 'The end says how long it was', await page.locator('.end-card h2').innerText());
  await shot('lessons-end.png');
  await answer(page, true);
  await button(page, 'Finish').click();
  ok(await seen('1 of 3 this week') && (await page.locator('.step-item.done').count()) === 0, 'The session counts, but the step is not done yet: that takes a check on another day');
  let kept = await stored(page);
  ok(kept.sessions.length === 1 && kept.sessions[0].long === true && Object.keys(kept.songs).length === 1 && Object.keys(kept.ready).length === 1, 'What was done is kept', JSON.stringify(kept).slice(0, 200));

  await page.clock.setSystemTime(new Date('2026-12-23T18:00:00'));
  await button(page, 'Start 20 minutes').click();
  await page.clock.runFor(1000);
  await next(page).click();
  ok(/Quick check/.test(await page.locator('.session-head strong').innerText()), 'The next session starts with the quick check, before any practice');
  await answer(page, true);
  await button(page, 'Done').click();
  ok(/^New today/.test(await page.locator('.session-head strong').innerText()) && /^STEP 2/i.test(await page.locator('.session-head .label').innerText()), 'If it is passed, the session goes on with the next step', await page.locator('.session-head .label').innerText());
  await page.clock.runFor(5 * 60000);
  ok(await page.locator('.part-clock.over').isVisible(), 'When the time of a part is up, it says so and waits');
  await button(page, 'Leave').click();
  kept = await stored(page);
  ok(await seen('2 of 3 this week') && (await page.locator('.step-item.done').count()) === 1 && kept.sessions.length === 2, 'A session that was left early counts for what was done');

  await page.clock.setSystemTime(new Date('2026-12-28T18:00:00'));
  await page.reload();
  ok(await seen('0 of 3 this week'), 'A new week starts at none, without a word about the old one');
  await button(page, 'Only 5 minutes').click();
  ok(await seen('5 min left'), 'There is a short session too');
}

/** Every kind of exercise, wherever the steps have one. */
async function exercises({ ok, page, site, seen, shot }) {
  await page.addInitScript(listen);
  await page.clock.install();
  await page.goto(site.url);
  await page.locator('.lessons').waitFor();
  const open = async (kind) => {
    const count = await page.locator('.step-item').count();
    for (let i = 0; i < count; i++) {
      await page.locator('.step-item').nth(i).click();
      await button(page, 'Exercise').click();
      if (await page.locator(`.drill.${kind}`).count()) return true;
    }
    return false;
  };

  const changes = await open('changes');
  ok(changes, 'A step has an exercise in counting changes');
  if (changes) {
    await button(page, 'Start the minute').click();
    ok((await page.locator('.digits.lead').innerText()) === '3', 'A minute of changes starts with a count-in');
    await page.clock.runFor(3500);
    ok(Number(await page.locator('.digits').innerText()) >= 58, 'Then the minute runs', await page.locator('.digits').innerText());
    await page.clock.runFor(61000);
    ok(await seen('How many changes did you count?'), 'After a minute the player says what they counted');
    await button(page, 'One more').click();
    await button(page, 'Five more').click();
    await button(page, 'Save').click();
    ok(await seen('You counted 26 changes'), 'The number is kept');
    await button(page, 'Another minute').click();
    ok(await seen('Last time 26, best 26'), 'And shown the next time');
    ok(Object.values((await stored(page)).changes)[0][0].n === 26, 'It is stored on the device');
  }

  ok(await open('strum-drill'), 'A step has an exercise for the strumming hand');
  await page.evaluate(() => { window.__sounds = []; });
  await button(page, 'Start').click();
  await page.clock.runFor(200);
  ok(await seen('Count-in'), 'The strum starts with a count-in');
  await button(page, 'Stop').click();
  const before = Number((await page.locator('.tempo').innerText()).match(/\d+/)[0]);
  ok(await seen('How often did your strumming hand stop?'), 'Afterwards the player says how it went');
  await button(page, 'Never').click();
  const after = Number((await page.locator('.tempo').innerText()).match(/\d+/)[0]);
  ok(after === before + 8, 'If the hand never stopped, it goes faster', `${before} to ${after}`);
  await button(page, 'Start').click();
  await button(page, 'Stop').click();
  await button(page, 'More often').click();
  ok(Number((await page.locator('.tempo').innerText()).match(/\d+/)[0]) === after - 10, 'If it stopped often, slower');

  ok(await open('strings-drill'), 'A step has an exercise for clean chords');
  await page.locator('.strings button').first().click();
  await button(page, 'That is what I hear').click();
  ok(await seen('String ') && (await page.locator('.drill .hint p').count()) === 2 && (await page.locator('.drill .picture svg').count()) >= 1, 'For a dead string it gives the likely cause, what to do, and a drawing');
  await shot('lessons-dead-string.png');
  await page.locator('.strings button').first().click();
  await button(page, 'That is what I hear').click();
  ok(await seen('strings ring'), 'If all strings ring, it says so');

  if (await open('tries')) {
    await page.getByRole('group', { name: 'How many of five' }).getByRole('button', { name: '2', exact: true }).click();
    ok(await seen('Make it easier'), 'Two of five tries: easier');
  }
}

/** The tones to tune to are in tune. */
async function tuning({ ok, page, site }) {
  await page.addInitScript(listen);
  await page.goto(site.url);
  await page.locator('.lessons').waitFor();
  await page.locator('.step-item').first().click();
  await button(page, 'Start 20 minutes').click();
  await page.evaluate(() => { window.__sounds = []; });
  const wanted = { 6: 82.407, 5: 110, 4: 146.832, 3: 195.998, 2: 246.942, 1: 329.628 };
  const off = [];
  for (const [string, pitch] of Object.entries(wanted)) {
    await page.evaluate(() => { window.__sounds = []; });
    await page.getByRole('button', { name: new RegExp(`^String ${string},`) }).click();
    await page.waitForFunction(() => window.__sounds.length > 0, null, { timeout: 3000 }).catch(() => {});
    // The length of one wave, found where the sound is most like itself a little later; then the exact place between two samples.
    const heard = await page.evaluate((guess) => {
      const sound = window.__sounds[0];
      if (!sound) return 0;
      const { data, sampleRate, rate } = sound;
      const like = (lag) => { let sum = 0; for (let i = 0; i < 5000; i++) sum += data[i] * data[i + lag]; return sum; };
      const near = Math.round((sampleRate * rate) / guess);
      let best = near;
      for (let lag = near - 8; lag <= near + 8; lag++) if (like(lag) > like(best)) best = lag;
      const [a, b, c] = [like(best - 1), like(best), like(best + 1)];
      const lag = best + (a - c) / (2 * (a - 2 * b + c));
      return (sampleRate * rate) / lag;
    }, pitch);
    const cents = heard ? 1200 * Math.log2(heard / pitch) : 999;
    if (Math.abs(cents) > 4) off.push(`string ${string}: ${heard.toFixed(1)} Hz, ${cents.toFixed(0)} cents`);
    await page.getByRole('button', { name: new RegExp(`^String ${string},`) }).click();
  }
  ok(off.length === 0, 'The six tones to tune to are right', off.join('; '));
}

/** Every step, every part of it, in the three window sizes: nothing sticks out, every drawing is there. */
async function everyStep({ ok, page, site, nameless, shot }, size) {
  await page.setViewportSize(size.viewport);
  await page.goto(site.url);
  await page.locator('.lessons').waitFor();
  await page.evaluate(() => document.fonts.ready);
  const faults = [];
  const count = await page.locator('.step-item').count();
  for (let i = 0; i < count; i++) {
    await page.locator('.step-item').nth(i).click();
    for (const tab of ['Learn', 'Mistakes', 'Exercise', 'Songs', 'Quick check']) {
      await page.locator('.step-tabs').getByRole('button', { name: tab, exact: true }).click();
      const found = await page.evaluate(() => {
        const out = [];
        const area = document.querySelector('.step-body');
        const edge = area.getBoundingClientRect();
        if (document.documentElement.scrollWidth > window.innerWidth || area.scrollWidth > area.clientWidth + 1) out.push('wider than the screen');
        for (const el of area.querySelectorAll('button, p, h3, figure, .chord, svg, .segment')) {
          const box = el.getBoundingClientRect();
          if (box.width && (box.right > edge.right + 1 || box.left < edge.left - 1)) out.push(`${el.className.baseVal ?? (el.className || el.tagName)} sticks out`);
        }
        for (const b of document.querySelectorAll('.step button')) if (b.scrollWidth > b.clientWidth + 1) out.push(`"${b.textContent}" does not fit its button`);
        for (const d of area.querySelectorAll('.drawing > div')) if (!d.querySelector('svg')) out.push('a drawing is missing');
        for (const c of area.querySelectorAll('.boxes .chord')) if (!c.querySelector('.chord-box')) out.push('a chord box is missing');
        if (!area.textContent.trim()) out.push('empty');
        return [...new Set(out)];
      });
      if (await nameless()) found.push('a control without a name');
      if (found.length) faults.push(`step ${i + 1} ${tab}: ${found.join(', ')}`);
      if (size.name === 'landscape') await shot(`step-${String(i + 1).padStart(2, '0')}-${tab.toLowerCase().replace(' ', '-')}.png`);
    }
  }
  ok(faults.length === 0, `Every part of the ${count} steps fits: ${size.name}`, faults.slice(0, 8).join('; '));
}

/** The progress goes into the backup and comes back. */
async function backup({ ok, page, site, rail, seen }) {
  await page.goto(site.url);
  await page.locator('.lessons').waitFor();
  await page.locator('.step-item').first().click();
  await button(page, 'Quick check').click();
  await answer(page, true);
  await button(page, 'Done').click();
  ok(await seen('You have this step'), 'A step can be passed with its quick check alone');
  await rail('Settings').click();
  ok(await seen('Your progress in the lessons is stored here too: 1 step done'), 'Settings says that the progress is on the device');
  const [download] = await Promise.all([page.waitForEvent('download'), button(page, 'Download a backup').click()]);
  const file = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
  ok(file.lessons && Object.keys(file.lessons.done).length === 1 && await seen('A backup of your lessons was downloaded'), 'The backup holds it, also without songs');
  await button(page, 'Start the lessons over').click();
  await button(page, 'Forget my progress').click();
  await rail('Lessons').click();
  ok(await seen('Where do you start?'), 'The lessons can be started over, after a second tap');
  await rail('Settings').click();
  await page.locator('.settings input[type=file]').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ ...file, lessons: { ...file.lessons, sessions: 'broken', changes: { x: [{ at: 'no' }] } } })) });
  ok(await seen('Restored: your lessons'), 'A backup brings it back');
  await rail('Lessons').click();
  ok((await page.locator('.step-item.done').count()) === 1, 'Also when a part of it is damaged');
}

module.exports = async ({ ok, newPage, site }) => {
  const sizes = [
    { name: 'landscape', viewport: { width: 1376, height: 1032 } },
    { name: 'upright', viewport: { width: 1032, height: 1376 } },
    { name: 'half the screen', viewport: { width: 688, height: 1032 } },
  ];
  const parts = [start, session, exercises, tuning, backup, ...sizes.map((size) => (tools) => everyStep(tools, size))];
  await Promise.all(parts.map(async (part) => {
    const tools = await newPage();
    try {
      await part({ ok, site, ...tools });
      ok((await tools.violations()).length === 0, 'Nothing was blocked by the page’s content policy', (await tools.violations()).join(', '));
    } catch (error) {
      ok(false, `The part "${part.name || 'every step'}" runs to its end`, error.message.split('\n').slice(0, 3).join(' '));
    }
    await tools.context.close();
  }));
};
