// The Songs screen: the lists, the tab at five levels, sound, loop, chord charts, and other window sizes.
// The music plays in real time, so the sections run side by side, each in a page of its own.
const { library } = require('./kit');

const jingle = library.songs.find((s) => s.title === 'Jingle Bells');
const long = [...library.songs].sort((a, b) => b.tab.length - a.tab.length)[0];
const LABEL = { mine: 'My songs', xmas: 'Christmas', famous: 'Famous' };

async function listsAndLevels({ ok, page, openSong, shot }) {
  ok(await page.evaluate(() => document.fonts.check('16px Inter') && document.fonts.check('700 16px "Space Grotesk"')), 'The app’s own fonts load');
  ok((await page.locator('.wordmark').innerText()) === 'GuitAIr' && (await page.locator('.wordmark b').innerText()) === 'AI', 'The name shows as GuitAIr with AI set apart');
  await page.waitForFunction(() => window.__screenOn === 1, null, { timeout: 2000 }).catch(() => {});
  ok((await page.evaluate(() => window.__screenOn)) === 1, 'The screen is kept on while a song is open');

  for (const [shelf, label] of Object.entries(LABEL)) {
    await page.locator('.shelves').getByRole('button', { name: label, exact: true }).click();
    const want = library.songs.filter((s) => s.shelf === shelf).length;
    const got = await page.locator('.song-item:not(.add)').count();
    ok(got === want && want > 0, `${label} lists its ${want} songs`, `got ${got}`);
  }

  await openSong('Christmas', 'Jingle Bells');
  ok((await page.locator('.song h2').innerText()) === 'Jingle Bells', 'A song opens from the list');
  ok((await page.locator('.tab-bar:not(.pickup)').count()) === jingle.tab.length, `The tab shows all ${jingle.tab.length} bars`);
  const cells = async () => page.locator('.tab-cell.on').count();
  const whole = await cells();
  await page.getByRole('button', { name: 'Difficulty 1 of 5', exact: true }).click();
  const main = await cells();
  await page.getByRole('button', { name: 'Difficulty 3 of 5', exact: true }).click();
  const bass = await page.locator('.tab-cell.extra').count();
  await page.getByRole('button', { name: 'Difficulty 5 of 5', exact: true }).click();
  const chordMelody = await page.locator('.tab-cell.extra').count();
  await page.getByRole('button', { name: 'Difficulty 4 of 5', exact: true }).click();
  const high = await page.locator('.tab-cell.on').allInnerTexts();
  ok(main === jingle.tab.length && main < whole, 'Level 1 shows one note per bar', `${main} of ${whole}`);
  ok(bass > 0 && bass <= jingle.tab.length && chordMelody > bass, 'Levels 3 and 5 add a bass note and then the chord', `${bass}, ${chordMelody}`);
  ok(high.length === whole && high.every((fret) => Number(fret) >= 4), 'Level 4 moves the tune up the neck', high.slice(0, 8).join(' '));
  await page.getByRole('button', { name: 'Difficulty 2 of 5', exact: true }).click();
  await shot('songs-tab.png');
}

/** The count-in, then the notes light up one after another; and the loop, round after round. */
async function sound({ ok, page, seen, status, openSong }) {
  await openSong('Christmas', 'Jingle Bells');
  for (let i = 0; i < 50; i++) await page.getByRole('button', { name: 'Faster' }).click();
  ok(/220 bpm/.test(await page.locator('.tempo').innerText()), 'The tempo goes up to 220');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  ok(/Count-in/.test(await status()), 'Play starts with a count-in');
  ok(await seen('Playing · bar 2 of'), 'The music moves on to bar 2');
  ok((await page.locator('.tab-cell.lit').count()) === 1 && (await page.locator('.tab-bar.here').count()) === 1, 'The note and the bar that sound are lit');
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  ok(/press play/.test(await status()) && (await page.locator('.tab-cell.lit').count()) === 0, 'Stop stops it');

  await page.getByRole('button', { name: 'Loop' }).click();
  ok(/Loop: bars 7–8/.test(await status()), 'Loop picks the hard part of the song', await status());
  ok((await page.locator('.tab-bar.looped, .tab-bar.here').count()) === 2, 'The looped bars are marked');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  ok(await seen('Looping bars 7–8 · round 1 of 12'), 'The loop plays');
  ok(await seen('round 2 of 12', 9000), 'The loop goes round again');
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await page.locator('.tab-bar:not(.pickup)').nth(2).click();
  ok(/Loop starts at bar 3/.test(await status()), 'A tap on a bar starts a new loop there');
  await page.locator('.tab-bar:not(.pickup)').nth(4).click();
  ok(/Loop: bars 3–5/.test(await status()), 'A second tap ends it', await status());
}

/** A late bar is scrolled into view while it plays. */
async function following({ ok, page, seen, openSong }) {
  await openSong(LABEL[long.shelf], long.title);
  await page.locator('.tab-rows').evaluate((el) => { el.scrollTop = 0; });
  const lastVisible = await page.evaluate(() => {
    const area = document.querySelector('.tab-rows').getBoundingClientRect();
    const bars = [...document.querySelectorAll('.tab-bar[data-bar]')].filter((b) => b.getBoundingClientRect().bottom <= area.bottom);
    return Number(bars[bars.length - 1].dataset.bar);
  });
  if (lastVisible < long.tab.length - 2) {
    for (let i = 0; i < 50; i++) await page.getByRole('button', { name: 'Faster' }).click();
    await page.locator(`.tab-bar[data-bar="${lastVisible}"]`).click();
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await seen(`Playing · bar ${lastVisible + 3} of`, 12000);
    await page.waitForTimeout(500);
    const inView = await page.evaluate(() => {
      const area = document.querySelector('.tab-rows').getBoundingClientRect();
      const here = document.querySelector('.tab-bar.here').getBoundingClientRect();
      return here.top >= area.top - 1 && here.bottom <= area.bottom + 1 && document.querySelector('.tab-rows').scrollTop > 0;
    });
    ok(inView, `The screen follows the music (${long.title})`);
    await page.getByRole('button', { name: 'Stop', exact: true }).click();
  } else {
    ok(true, `The whole of ${long.title} fits on the screen, so nothing has to scroll`);
  }
}

/** A song with chords only: the chart, the shapes, and a picking pattern made from them. */
async function chordChart({ ok, page, seen, openSong, shot }) {
  await openSong('Famous', 'Wonderwall');
  const wonder = library.songs.find((s) => s.title === 'Wonderwall');
  const names = new Set(wonder.chords.flatMap((bar) => bar.replace('*', '').split(' ').filter(Boolean)));
  ok((await page.locator('.chart-bar').count()) === wonder.chords.length, `A chord chart shows its ${wonder.chords.length} bars`);
  ok((await page.locator('.chord-box').count()) === names.size, `It shows the ${names.size} chord shapes it uses`);
  await shot('songs-chords.png');
  const strokes = async () => page.locator('.strum-mark:not(.miss)').count();
  const levels = [];
  for (const name of ['Once a chord', 'Every beat', 'The pattern']) {
    await page.getByRole('button', { name, exact: true }).click();
    levels.push(await strokes());
  }
  ok(levels.join() === '2,4,6', 'The strum grows from once a chord to every beat to the pattern', levels.join());
  ok(await seen(`Fits the record: ${wonder.record.by}. Put a capo on fret ${wonder.record.capo}`), 'It names the record it fits, and the capo');
  await page.evaluate(() => { navigator.audioSession = { type: 'auto' }; });
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  ok(await seen('Playing · bar 1 of'), 'The chords can be played');
  ok((await page.evaluate(() => navigator.audioSession.type)) === 'playback', 'The app tells the iPad that it plays music, so Silent Mode does not mute it');
  await page.locator('.strum-mark.lit').first().waitFor({ timeout: 3000 }).catch(() => {});
  ok((await page.locator('.strum-mark.lit').count()) === 1, 'The stroke that sounds is lit');
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await page.locator('.song .segment').getByRole('button', { name: 'Picking', exact: true }).click();
  ok(await seen('A picking pattern made from the chords'), 'A chord chart also gives a picking pattern');
  ok((await page.locator('.tab-bar').count()) === wonder.chords.length, 'The pattern has one bar per bar of the chart');
  await shot('songs-picking.png');
}

async function windowSizes({ ok, page, openSong, rail, layoutFaults, shot }) {
  await page.setViewportSize({ width: 700, height: 900 });
  await rail('Songs').click();
  await openSong('Christmas', 'Silent Night');
  const narrow = await page.evaluate(() => ({ sideways: document.documentElement.scrollWidth > window.innerWidth, menuAtBottom: document.querySelector('.rail').getBoundingClientRect().top > window.innerHeight / 2 }));
  ok(!narrow.sideways && narrow.menuAtBottom && (await layoutFaults()).length === 0, 'In a narrow window the menu moves to the bottom and the tab still fits', (await layoutFaults()).join(', '));
  await shot('narrow.png');
  await page.setViewportSize({ width: 1032, height: 1376 });
  ok((await layoutFaults()).length === 0, 'The tab fits with the iPad upright', (await layoutFaults()).join(', '));
  await shot('portrait.png');
}

module.exports = async ({ ok, newPage }) => {
  await Promise.all([listsAndLevels, sound, following, chordChart, windowSizes].map(async (section) => {
    const tools = await newPage();
    await tools.openSongs();
    await tools.page.evaluate(() => document.fonts.ready);
    await section({ ok, ...tools });
    await tools.context.close();
  }));
};
