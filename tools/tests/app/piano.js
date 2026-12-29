// The piano: a sheet that is read for both hands, the check of it, and the song on the stand, in the storage and in a backup.
// At the end how such a song is written: its lengths, ties, sharps and flats.
const path = require('path');
const { createRequire } = require('module');
const { pathToFileURL } = require('url');

const app = path.resolve(__dirname, '../../../app');

/** How a song from a sheet is written: its lengths, ties, sharps and flats. No browser is needed for this. */
async function onPaper(ok) {
  globalThis.window ??= { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
  const needs = createRequire(path.join(app, 'package.json'));
  const { runnerImport } = await import(pathToFileURL(needs.resolve('vite')).href);
  const load = async (file) => (await runnerImport(path.resolve(app, 'src', file), { configFile: false, root: app, logLevel: 'error' })).module;
  const { pianoSheetToSong, toPianoSong, musicKey } = await load('piano/sheet.ts');
  const { rowOf } = await load('piano/stand.ts');
  const { parseOnly } = needs('abcjs');
  const note = (keys, beats, held = '') => ({ keys, held, beats, fingers: '', text: '' });
  const three = ['C5', 'D5', 'E5'].map((key) => note(key, 0.3333));
  /** A song from bars of [chords, right hand, left hand]. */
  const songOf = (key, beats, bars) => pianoSheetToSong({
    found: true, title: 'x', composer: '', key, beats_per_bar: beats, beat_unit: 'quarter', tempo: 80, pickup_right: [], pickup_left: [], remarks: '',
    bars: bars.map(([chords, right, left = []]) => ({ chords, right, left, why: '', unsure: false })),
  }, 'x').song;
  /** Some bars, from 1, as the page draws them: the text, and the keys that abcjs has read in the right hand. torn: a length that it did not understand, or a rest without one. */
  const row = (song, level, from, to) => {
    const { abc, afterParsing } = rowOf(song, level, { first: from - 1, last: to - 1 });
    const tune = afterParsing(parseOnly(abc)[0]);
    return { abc, torn: Boolean(tune.warnings) || /z0/.test(abc), right: tune.lines[0].staff[0].voices[0].filter((one) => one.pitches).map((one) => one.pitches) };
  };

  const waltz = songOf('C major', 3, [['C', [note('G4', 1), note('G4', 1), ...three], [note('C3', 3)]], ['C G7', [note('G4', 1), ...three, note('B4', 1)], [note('C3', 3)]]]);
  const torn = [1, 2, 3, 4, 5].filter((level) => row(waltz, level, 1, 2).torn);
  ok(torn.length === 0, 'A triplet keeps both hands under each other on every level', `levels ${torn}`);
  ok(/"G7"/.test(row(waltz, 5, 1, 2).abc), 'A chord that comes after a triplet has its name');
  const cut = (...right) => row(songOf('C major', 4, [['C', right, [note('C3', 4)]], ['C', [note('C5', 4)], [note('C3', 4)]]]), 5, 1, 2);
  const lacks = cut(three[0], three[1], note('C5', 1), note('D5', 1), note('E5', 1));
  ok(!lacks.torn && / c2 d2 e2 /.test(lacks.abc), 'A bar that lacks a note of a triplet does not push the bars after it away, and its other notes stay as they are', lacks.abc);
  const short = cut(...three, note('F5', 1), note('G5', 1), note('A5', 0.5)).abc;
  ok(/\(3:2:3/.test(short), 'A whole triplet stays one in a bar that lacks something else', short);
  const jazz = songOf('C major', 2, [['C', [note('G4', 0.5), note('C5', 0.5), note('C5', 0.3333, 'C5'), three[1], three[2]], [note('C3', 2)]]]);
  ok(!row(jazz, 3, 1, 1).torn, 'A note that is tied into a triplet has a sign that exists, also where only the tune is left');
  const odd = songOf('C major', 4, [['C', [note('C5', 1.6667), note('D5', 0.3333), note('E5', 2)]]]);
  ok(!row(odd, 1, 1, 1).torn, 'A length that no sign in a triplet has becomes two notes that are tied');
  const over = songOf('C major', 4, [['C', [...three, ...three, ...three].map(({ beats }, i) => note(i ? `${i % 2 ? 'E4' : 'D4'} C5` : 'G4', beats, i > 1 ? 'C5' : '')).concat(note('B4', 1)), [note('C3', 4)]]]);
  ok(/\(3:2:2Gc2- c4 B2 /.test(row(over, 1, 1, 1).abc), 'A tune note that is held over triplets has no more signs than it needs where only the tune is left', row(over, 1, 1, 1).abc);

  const voices = songOf('C major', 4, [['C', [note('G4', 2), note('E4 G4', 1, 'G4'), note('D4 G4', 1, 'G4')]]]);
  const ends = JSON.stringify(row(voices, 5, 1, 1).right.map((keys) => keys.map((key) => Boolean(key.endTie))));
  ok(ends === '[[false],[false,true],[false,true]]', 'A tie in a chord ends at the key that is held', ends);
  const long = songOf('G major', 4, [['A7', [note('C#5', 4)]], ['A7', [note('C#5', 2, 'C#5'), note('B4', 2)]]]);
  const next = row(long, 1, 2, 2);
  ok(/\^c8- \|/.test(row(long, 1, 1, 1).abc) && /\^c4 /.test(next.abc) && Boolean(next.right[0][0].endSlur), 'A note that is held over the end of a row has a tie in both rows, and its sharp again', next.abc);
  ok(/\^c8- \| c4 /.test(row(long, 1, 1, 2).abc), 'In the same row it has its sharp only once');

  const blue = songOf('F major', 4, [['Bbm', [note('F4 Ab4', 2), note('C#5', 2)], [note('Gb3', 4)]]]);
  const kept = toPianoSong(JSON.parse(JSON.stringify(blue)));
  ok(/\[F_A\]4 \^c4 [^]*_G,8/.test(row(blue, 5, 1, 1).abc) && /_A4 \^c4/.test(row(blue, 1, 1, 1).abc) && row(kept, 5, 1, 1).abc === row(blue, 5, 1, 1).abc, 'Sharps and flats stand as on the sheet, also after they were stored', row(kept, 5, 1, 1).abc);
  const renamed = songOf('G major', 4, [['C', [note('Eb5', 4)]], ['C', [note('D#5', 4, 'D#5')]]]);
  ok(/_e8- \| e8 /.test(row(renamed, 1, 1, 2).abc), 'A key that is held on keeps its name, also where the sheet changes it', row(renamed, 1, 1, 2).abc);
  ok(/_D,/.test(row(blue, 4, 1, 1).abc) && /_E,/.test(row(songOf('G major', 4, [['Cm', [note('G4', 4)]]]), 4, 1, 1).abc), 'A minor chord has a flat: D flat in Bbm, E flat in Cm');
  const keys = ['A minor', 'A Minor', 'A major', 'AM', 'D Dorian'].map(musicKey).join();
  ok(keys === 'Am,Am,A,A,Ddor', 'Minor is minor, however it is written', keys);
}

module.exports = async ({ ok, newPage }) => {
  const { page, claude, open, seen, goTo, layoutFaults, nameless, violations, useKey, shot } = await newPage();
  const faultsOf = async (label) => { const faults = [...(await layoutFaults()), ...((await nameless()) ? ['a control without a name'] : [])]; ok(faults.length === 0, label, faults.join(', ')); };
  const text = (selector) => page.locator(selector).first().innerText();
  const picture = Buffer.from(await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 900; c.height = 1200; c.getContext('2d').fillRect(100, 100, 700, 3); return c.toDataURL('image/png').split(',')[1]; }), 'base64');
  const choosePage = () => page.getByLabel('Choose files').first().setInputFiles({ name: 'page.png', mimeType: 'image/png', buffer: picture });

  await open();
  await useKey();
  await goTo('add');
  await choosePage();
  const forPiano = page.getByRole('button', { name: 'Piano', exact: true });
  await forPiano.waitFor();
  ok((await page.getByRole('button', { name: 'Guitar', exact: true }).getAttribute('aria-pressed')) === 'true', 'A sheet is for the guitar unless the player says otherwise');
  await forPiano.click();
  await faultsOf('The page with the choice fits');
  await shot('piano-choose.png');
  await page.waitForTimeout(300); // the choice is stored in a moment
  await page.reload();
  await goTo('add');
  ok(await page.locator('[aria-pressed=true]', { hasText: 'Piano' }).waitFor({ timeout: 5000 }).then(() => true, () => false), 'The choice is still there when the browser had to start the app again');

  claude.messages = 'piano';
  await page.getByRole('button', { name: 'Read with Claude' }).click();
  ok(await seen('Check the song'), 'The answer opens the check');
  const { body } = claude.lastRead();
  const asked = ((body.output_config || {}).format || {}).schema || { properties: {} };
  ok(/piano practice app/.test(body.system) && !!asked.properties.pickup_left && !asked.properties.capo, 'Claude is asked for both hands, in the form of the piano');
  ok(await seen('Claude found the notes for both hands'), 'It says what was found');
  ok((await page.locator('.rv-music .abcjs-note.abcjs-v0').count()) > 5 && (await page.locator('.rv-music .abcjs-note.abcjs-v1').count()) > 5, 'The check shows both staves');
  const toCheck = await text('.rv-check');
  ok(/cut off/.test(toCheck) && /Bar 5: smudged notes/.test(toCheck) && /Bar 6: 2 beats in the left hand/.test(toCheck), 'The list has the remark, the bar Claude was not sure about and the one that does not add up', toCheck.replace(/\n/g, ' | '));
  await page.locator('.rv-check button', { hasText: 'Bar 5' }).click();
  ok((await page.locator('.rv-music .here').getAttribute('aria-label')) === 'Bar 5', 'A tap on it shows the bar', await page.locator('.rv-music .here').getAttribute('aria-label'));
  await faultsOf('The check can be read and tapped');
  await shot('piano-review.png');
  await page.locator('.rv-tools').getByRole('button', { name: 'Play', exact: true }).click();
  ok(await page.locator('.rv-music[data-playing=true]').waitFor().then(() => true, () => false), 'It can be heard before it is saved');
  await page.locator('.rv-tools').getByRole('button', { name: 'Stop', exact: true }).click();
  await page.locator('.rv-fields input').nth(0).fill('My Waltz');
  await page.locator('.rv-fields input').nth(1).fill('Me');
  await page.locator('.rv-fields input').nth(2).fill('88');
  await page.locator('.rv-fields input').nth(2).blur();
  await page.reload();
  await goTo('add');
  await page.locator('.rv-fields').waitFor();
  ok((await page.locator('.rv-fields input').nth(0).inputValue()) === 'My Waltz' && (await page.locator('.rv-fields input').nth(2).inputValue()) === '88', 'What was corrected stays when the app starts again');
  await page.getByRole('button', { name: 'Save to My songs' }).click();
  await page.locator('.bp-stage').waitFor();
  ok(/My Waltz/.test(await text('.bp-what')), 'The saved song opens on the stand');
  ok(/Level 5/.test(await text('.bp-tools')) && /72/.test(await text('.bp-tempo')), 'It opens as printed and slowly', `${await text('.bp-tools')}`);
  await page.locator('[data-do=about]').click();
  ok(/Me · G\u00a0major · 3\/4/.test(await text('.bp-facts')) && /smudged notes/.test(await text('.bp-facts')) && !/capo/i.test(await text('.bp-facts')), 'About has its facts and the bars to compare, and nothing of the guitar', (await text('.bp-facts')).replace(/\n/g, ' | '));
  await faultsOf('About fits');
  await shot('piano-about.png');
  await page.locator('[data-do=about]').click();
  await page.locator('[data-do=play]').click();
  ok(await page.locator('.bp-stage[data-playing=true]').waitFor().then(() => true, () => false), 'It plays');
  await shot('piano-stand.png');
  await page.waitForTimeout(400); // right after Play a tap would count as the second half of a double tap
  await page.locator('.bp-stage').click({ position: { x: 600, y: 300 } });
  await page.locator('[data-do=leave]').click();
  await page.waitForTimeout(400); // the same goes for Leave

  // The storage and the backup hold both kinds of song.
  await goTo('settings');
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Make a backup' }).click()]);
  const path = await file.path();
  const kept = JSON.parse(require('fs').readFileSync(path, 'utf8')).songs;
  ok(kept.length === 1 && kept[0].title === 'My Waltz' && kept[0].left.length === 8 && kept[0].learn === 72, 'The backup holds the song with both hands');
  await page.getByRole('button', { name: 'Delete my own songs' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await seen('Your own songs were deleted');
  await page.getByLabel('Restore a backup').setInputFiles(path);
  ok(await seen('Added from the backup: 1 song'), 'It comes back from the backup');

  // Two staves with chord names and words are high, and beside the page of the sheet there is little height.
  await goTo('add');
  await choosePage();
  await forPiano.click();
  claude.messages = 'piano-long';
  await page.getByRole('button', { name: 'Read with Claude' }).click();
  await seen('Check the song');
  for (const height of [1032, 940, 892]) {
    await page.setViewportSize({ width: 1376, height });
    await page.waitForTimeout(400);
    const over = await page.locator('.rv-music .bp-slot').evaluateAll((slots) => slots.map((slot) => Math.round(slot.querySelector('svg').getBoundingClientRect().height - slot.getBoundingClientRect().height)));
    ok(over.length > 1 && over.every((px) => px <= 1), `The rows of a longer sheet stand clear of each other, ${height} high`, `too high by ${over.join(', ')}`);
  }
  await shot('piano-review-long.png');
  ok((await violations()).length === 0, 'The content policy allowed everything the piano needs', (await violations()).join(', '));

  await onPaper(ok);
};
