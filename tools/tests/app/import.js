// Adding a song from one picture or PDF, the API key in Settings, what happens when a read goes wrong, and the backup.
const fs = require('fs');
const { DEFAULT_MODEL, KEY } = require('./kit');

module.exports = async ({ ok, newPage }) => {
  const { page, context, claude, openSongs, seen, rail, openSong, layoutFaults, violations, nameless, shot } = await newPage();
  await openSongs();
  const chooseFile = (file) => page.getByLabel('Choose a PDF or pictures').setInputFiles(file);

  // --- the key ---
  await rail('Add a song').click();
  ok(await seen('One step first'), 'Without a key the Add a song screen says what is missing');
  ok((await page.evaluate(() => window.__screenOn)) === 0, 'Away from the songs the screen may dim again');
  ok(await page.getByRole('button', { name: 'Read with Claude' }).isDisabled(), 'Read is off without a key and a page');
  await page.getByRole('button', { name: 'Open Settings' }).click();
  claude.models = '401';
  await page.getByPlaceholder('Paste your key here').fill('wrong-key');
  await page.getByRole('button', { name: 'Save and test' }).click();
  ok(await seen('Claude did not accept the API key'), 'A wrong key is reported');
  claude.models = 'ok';
  claude.calls.length = 0;
  await page.getByPlaceholder('Paste your key here').fill(`  ${KEY} `);
  await page.getByRole('button', { name: 'Save and test' }).click();
  ok(await seen('The key works. 2 models on it can read sheets.'), 'A working key is confirmed, with the models that can read sheets');
  const listCall = claude.calls.find((c) => c.path.startsWith('/v1/models'));
  ok(listCall && listCall.headers.authorization === `Bearer ${KEY}` && listCall.headers['anthropic-dangerous-direct-browser-access'] === 'true', 'The key goes to Claude in the request header, trimmed');
  ok((await page.evaluate(() => localStorage.getItem('guitair.apiKey'))) === KEY, 'The key is stored on the device');
  ok((await page.locator('select option').allInnerTexts()).join('|') === 'The Default Model (the app’s choice)|Example Small', 'The model list offers the models that fit', (await page.locator('select option').allInnerTexts()).join('|'));
  ok((await page.getByPlaceholder('Paste your key here').getAttribute('type')) === 'password', 'The key is hidden on the screen');
  await shot('settings.png');

  // --- a song from a picture ---
  const picture = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 3000; canvas.height = 2000;
    const c = canvas.getContext('2d');
    c.fillStyle = '#fff'; c.fillRect(0, 0, 3000, 2000);
    c.fillStyle = '#000'; for (let i = 0; i < 6; i++) c.fillRect(100, 300 + i * 40, 2800, 3);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await rail('Add a song').click();
  ok(await page.getByRole('button', { name: 'Read with Claude' }).isDisabled(), 'With a key, Read is off until there is a page');
  await chooseFile({ name: 'photo of a sheet.png', mimeType: 'image/png', buffer: Buffer.from(picture, 'base64') });
  ok(await page.getByRole('button', { name: 'Show page 1 large' }).waitFor({ timeout: 5000 }).then(() => true, () => false), 'The chosen picture is shown');
  await page.getByPlaceholder('For example').fill('only the melody line');
  await shot('import-choose.png');
  claude.calls.length = 0;
  await page.getByRole('button', { name: 'Read with Claude' }).click();
  ok(await seen('Here’s what Claude found'), 'Claude’s answer opens the review');
  const { call, body: sent, blocks } = claude.lastRead();
  ok(call && call.method === 'POST' && call.path.split('?')[0] === '/v1/messages' && call.headers.authorization === `Bearer ${KEY}`, 'The read goes to the Messages API with the key', call && call.path);
  ok(call && /server-side-fallback-2026-07-01/.test(call.headers['anthropic-beta'] || '') && sent.fallbacks === 'default', 'The request allows a fallback if the model declines');
  ok(sent.model === DEFAULT_MODEL && sent.stream === true && sent.max_tokens === 128000, 'It asks the default model for a streamed answer');
  ok(sent.thinking && sent.thinking.type === 'adaptive' && sent.output_config && sent.output_config.effort === 'high', 'It asks for careful work');
  const format = (sent.output_config && sent.output_config.format) || {};
  ok(format.type === 'json_schema' && format.schema && format.schema.properties && format.schema.properties.bars && format.schema.properties.pickup, 'It asks for the answer in the app’s form');
  ok(typeof sent.system === 'string' && /guitar/.test(sent.system), 'It says what the job is');
  ok(blocks.length === 2 && blocks[0].type === 'image' && blocks[0].source.type === 'base64' && blocks[0].source.media_type === 'image/jpeg' && blocks[1].type === 'text' && /only the melody line/.test(blocks[1].text), 'The picture goes first, then the note from the player');
  const size = await page.evaluate((data) => new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve([image.naturalWidth, image.naturalHeight]);
    image.onerror = () => resolve([0, 0]);
    image.src = 'data:image/jpeg;base64,' + data;
  }), blocks[0] ? blocks[0].source.data : '');
  ok(size[0] === 2200 && size[1] === 1467, 'A big photo is scaled down before it is sent', size.join('×'));

  ok((await page.locator('.fields input').nth(0).inputValue()) === 'Test Waltz', 'The review shows the title');
  ok((await page.locator('.fields input').nth(1).inputValue()) === 'Nobody · G major · 3/4 · capo 2', 'It shows who, the key, the time and the capo', await page.locator('.fields input').nth(1).inputValue());
  ok((await page.locator('.tab-bar:not(.pickup)').count()) === 8 && (await page.locator('.tab-bar.pickup').count()) === 1, 'It shows the eight bars and the pickup');
  ok((await page.locator('.tab-bar.unsure').count()) === 1, 'The bar Claude was unsure about is marked');
  const toCheck = await page.locator('.notice.warn').innerText();
  ok(/cut off/.test(toCheck) && /Bar 6 has 3.5 beats/.test(toCheck) && /No chord box yet for Gsus2/.test(toCheck) && !/D\/F#/.test(toCheck), 'The list of things to check has Claude’s remark, the bar that does not add up and the chord without a box', toCheck.replace(/\n/g, ' | '));
  ok(await seen('1,834 tokens in, 912 out'), 'It says what the read used');
  ok((await layoutFaults()).length === 0, 'The review is readable', (await layoutFaults()).join(', '));
  await shot('import-review.png');
  await page.locator('.preview').getByRole('button', { name: 'Play', exact: true }).click();
  ok(await seen('Playing · bar 1 of 8'), 'The song can be played before it is saved');
  await page.locator('.preview').getByRole('button', { name: 'Stop', exact: true }).click();
  await page.locator('.preview .segment').getByRole('button', { name: 'Chords', exact: true }).click();
  ok((await page.locator('.preview .chart-bar .chart-chord').allInnerTexts()).join(',') === 'G,G,C D7,G,Em,Am,D/F#,Gsus2', 'A bar without a chord takes the one before it', (await page.locator('.preview .chart-bar .chart-chord').allInnerTexts()).join(','));
  ok((await page.locator('.preview .chord-box').count()) === 6 && (await seen('no diagram yet')), 'A slash chord borrows the shape of its chord; an unknown chord says so');

  await page.locator('.fields input').nth(0).fill('My Test Waltz');
  await page.locator('.fields input').nth(2).fill('132');
  await page.locator('.fields input').nth(2).blur();
  ok(/132 bpm/.test(await page.locator('.preview .tempo').innerText()), 'The tempo can be corrected');
  await page.getByRole('button', { name: 'Save to My songs' }).click();
  await page.locator('.songs').waitFor();
  ok((await page.locator('.song h2').innerText()) === 'My Test Waltz' && (await page.locator('.song-item.on .tag.mine').count()) === 1, 'The saved song opens on My songs, marked as imported');
  ok((await page.locator('.check-note').innerText()).includes('bar 5 (smudged fret numbers)'), 'The song keeps its note about the unsure bar');
  await shot('songs-imported.png');

  await page.reload();
  ok(await page.locator('.song h2', { hasText: 'My Test Waltz' }).waitFor({ timeout: 4000 }).then(() => true, () => false), 'After a reload the song is still there, and the app opens where it was');
  ok(/132 bpm/.test(await page.locator('.tempo').innerText()), 'It kept the corrected tempo');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  ok(await seen('Playing · pickup') || await seen('Playing · bar 1 of 8'), 'The imported song plays');
  await page.getByRole('button', { name: 'Stop', exact: true }).click();

  // --- a song from a PDF with chords only ---
  const pdf = Buffer.from('%PDF-1.4\n% a stand-in for a real file; the simulated Claude does not read it\n');
  await rail('Add a song').click();
  await chooseFile({ name: 'chords.pdf', mimeType: 'application/pdf', buffer: pdf });
  ok(await seen('chords.pdf') && await seen('a one-page PDF costs least'), 'A PDF is named, with a word about its size');
  claude.calls.length = 0;
  claude.messages = 'chords';
  await page.getByRole('button', { name: 'Read with Claude' }).click();
  ok(await seen('Chords only, so the app shows a picking pattern'), 'A chord sheet is reviewed as chords');
  const pdfBlock = claude.lastRead().blocks[0] || {};
  ok(pdfBlock.type === 'document' && pdfBlock.source.media_type === 'application/pdf' && Buffer.from(pdfBlock.source.data, 'base64').equals(pdf), 'The PDF is sent whole and unchanged');
  ok((await page.locator('.preview .chart-bar').count()) === 8, 'Its chart has the eight bars');

  // The review waits while another screen is open.
  await rail('Songs').click();
  ok((await page.locator('.rail .badge.ready').count()) === 1, 'The menu shows that a song is waiting to be checked');
  await rail('Add a song').click();
  ok((await page.locator('.fields input').nth(0).inputValue()) === 'Chord Sheet Song', 'The review is still there after a look at another screen');
  await page.getByRole('button', { name: 'Discard' }).click();
  await page.getByRole('button', { name: 'Keep it' }).click();
  ok(await page.getByRole('button', { name: 'Save to My songs' }).isVisible(), 'Discard asks first, because the read was paid for');
  await page.getByRole('button', { name: 'Discard' }).click();
  await page.getByRole('button', { name: 'Throw it away' }).click();
  const backAtStart = await page.locator('.import h1', { hasText: 'Add a song from a photo or PDF' }).waitFor({ timeout: 4000 }).then(() => true, () => false);
  await page.locator('.rail .badge').waitFor({ state: 'detached', timeout: 2000 }).catch(() => {});
  ok(backAtStart && (await page.locator('.rail .badge').count()) === 0, 'Discard goes back to the start', `heading ${backAtStart}, marks ${await page.locator('.rail .badge').count()}`);

  // --- when a read goes wrong ---
  const tryRead = async (mode, expect, label) => {
    claude.messages = mode;
    await page.getByRole('button', { name: 'Read with Claude' }).click();
    ok(await seen(expect, 15000), label);
  };
  await tryRead('refusal', 'Claude declined to read this sheet', 'A declined read is reported as declined');
  await tryRead('max_tokens', 'too long to read in one go', 'An answer that was cut off is reported as too long');
  await tryRead('not-music', 'did not find sheet music', 'A page without music is reported');
  await tryRead('garbled', 'not in a form the app can use', 'An answer in the wrong form is reported');
  await tryRead('529', 'Claude is busy or had a problem', 'A busy Claude is reported');
  await tryRead('broken-off', 'Claude is busy or had a problem', 'An error in the middle of the answer is reported in plain words');
  await tryRead('odd-end', 'not in a form the app can use', 'An answer that ended in an unusual way is not trusted');
  await tryRead('offline', 'Claude could not be reached', 'No connection is reported');
  await tryRead('401', 'Claude did not accept the API key', 'A rejected key is reported, with a way to Settings');
  ok(await page.locator('.notice.bad').getByRole('button', { name: 'Open Settings' }).isVisible(), 'The message offers Settings');
  ok((await page.locator('.fields').count()) === 0 && (await page.locator('.rail .badge').count()) === 0, 'A failed read leaves nothing to save');
  await shot('import-failed.png');

  // The device cut the connection because the app was not on the screen.
  claude.hold();
  await page.getByRole('button', { name: 'Read with Claude' }).click();
  await seen('Claude is reading');
  await page.evaluate(() => {
    for (const state of ['hidden', 'visible']) {
      Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }
  });
  claude.release('offline');
  ok(await seen('cut while the screen was locked or another app was open', 15000), 'A read that was cut because the iPad was locked says so, not that the internet is down');

  // --- a long song ---
  claude.messages = 'long';
  await page.getByRole('button', { name: 'Read with Claude' }).click();
  await seen('Here’s what Claude found');
  const lines = await page.locator('.notice.warn li').allInnerTexts();
  ok(lines.join(' | ') === 'Bar 9 has 3 beats, but the time signature gives 4. | Bar 15 has no notes. | Bars 31–40 have 6 beats each, but the time signature gives 4.', 'Bars that are cut off, empty or in another time are reported, in few lines, and a short last bar is not', lines.join(' | '));
  ok(/bar 52 \(in shadow\) and 4 more, marked in the tab\.$/.test(await page.locator('.check-note').innerText()), 'A long list of unclear bars is cut short', await page.locator('.check-note').innerText());
  const inView = (locator) => locator.evaluate((el) => { const box = el.getBoundingClientRect(); const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2); return box.top >= 0 && box.bottom <= window.innerHeight && (el === top || el.contains(top)); });
  const saveButton = page.getByRole('button', { name: 'Save to My songs' });
  ok(await inView(saveButton), 'Save can be reached without scrolling through the song');
  await page.locator('.tab-row').last().scrollIntoViewIfNeeded();
  ok(await inView(page.locator('.preview .play')) && await inView(saveButton), 'So can play and stop at the end of the song');
  const numbers = await page.locator('.tab-num').allInnerTexts();
  ok(numbers[0] === '1' && Number(numbers[1]) > 1 && Number(numbers[numbers.length - 1]) > 56, 'Every row of the tab starts with the number of its bar', numbers.join(' '));
  await shot('import-long.png');
  await page.getByRole('button', { name: 'Discard' }).click();
  await page.getByRole('button', { name: 'Throw it away' }).click();

  // Stop, and a read that goes on in the background.
  claude.hold();
  await page.getByRole('button', { name: 'Read with Claude' }).click();
  ok(await seen('Claude is reading'), 'A read in progress says so');
  await rail('Songs').click();
  ok((await page.locator('.rail .badge.reading').count()) === 1, 'The menu shows that Claude is still reading');
  await rail('Add a song').click();
  ok(await seen('Claude is reading'), 'Coming back shows the read still going');
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  ok(await page.getByRole('button', { name: 'Read with Claude' }).isVisible() && (await page.locator('.notice.bad').count()) === 0, 'Stop ends the read without an error');
  claude.release();

  claude.hold();
  await page.getByRole('button', { name: 'Read with Claude' }).click();
  await rail('Settings').click();
  claude.release('chords');
  await page.locator('.rail .badge.ready').waitFor({ timeout: 8000 }).catch(() => {});
  ok((await page.locator('.rail .badge.ready').count()) === 1, 'A read that finishes while another screen is open waits in the menu');
  await rail('Add a song').click();
  await page.getByRole('button', { name: 'Save to My songs' }).click();
  await page.locator('.songs').waitFor();
  ok((await page.locator('.song h2').innerText()) === 'Chord Sheet Song' && (await page.locator('.song-item .tag.mine').count()) === 2, 'The second song is saved next to the first');

  await rail('Add a song').click();
  await chooseFile({ name: 'photo of a sheet.png', mimeType: 'image/png', buffer: Buffer.from(picture, 'base64') });
  claude.hold();
  await page.getByRole('button', { name: 'Read with Claude' }).click();
  await rail('Songs').click();
  claude.release('not-music');
  ok(await page.locator('.rail .badge.failed').waitFor({ timeout: 8000 }).then(() => true, () => false), 'A read that fails while another screen is open is marked in the menu');
  await rail('Add a song').click();
  const told = await seen('Claude did not find sheet music');
  await rail('Songs').click();
  ok(told && (await page.locator('.rail .badge').count()) === 0, 'The mark goes once the player has seen why');
  await rail('Add a song').click();
  await page.getByRole('button', { name: 'Remove page 1' }).click();

  // --- backup, delete, restore ---
  await rail('Settings').click();
  ok(await seen('2 songs added by you are stored on this device'), 'Settings counts the songs');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download a backup' }).click()]);
  const backupFile = await download.path();
  const backup = JSON.parse(fs.readFileSync(backupFile, 'utf8'));
  ok(/^guitair-songs-\d{4}-\d\d-\d\d\.json$/.test(download.suggestedFilename()) && backup.songs.length === 2 && backup.songs.some((s) => s.title === 'My Test Waltz'), 'The backup holds both songs');
  ok(!fs.readFileSync(backupFile, 'utf8').includes(KEY), 'The backup does not contain the API key');
  await page.getByRole('button', { name: 'Delete all my songs' }).click();
  await page.getByRole('button', { name: 'Delete all 2' }).click();
  ok(await seen('You have not added any songs yet'), 'All songs can be deleted, after a second tap');
  await page.locator('.settings input[type=file]').setInputFiles({ name: 'notes.json', mimeType: 'application/json', buffer: Buffer.from('{"hello": 1}') });
  ok(await seen('That file is not a GuitAIr backup'), 'A file that is not a backup is turned down');
  await page.locator('.settings input[type=file]').setInputFiles({ name: 'mixed.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ songs: [...backup.songs, { id: 7, title: 'broken' }, null] })) });
  ok(await seen('2 songs restored; 2 could not be read and were left out'), 'A backup is restored; damaged entries are left out');
  await rail('Songs').click();
  await openSong('My songs', 'My Test Waltz');
  ok((await page.locator('.tab-bar:not(.pickup)').count()) === 8, 'A restored song has its tab');
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('button', { name: 'Delete it' }).click();
  await page.locator('.song-item .tag.mine').nth(1).waitFor({ state: 'detached' });
  ok((await page.locator('.song-item .tag.mine').count()) === 1 && (await page.locator('.song h2').innerText()) !== 'My Test Waltz', 'One song can be deleted, after a second tap');

  await rail('Settings').click();
  await page.getByRole('button', { name: 'Remove the key' }).click();
  ok((await page.evaluate(() => localStorage.getItem('guitair.apiKey'))) === null, 'The key can be removed from the device');
  await rail('Add a song').click();
  await chooseFile({ name: 'photo of a sheet.png', mimeType: 'image/png', buffer: Buffer.from(picture, 'base64') });
  await page.getByRole('button', { name: 'Show page 1 large' }).waitFor();
  ok(await page.getByRole('button', { name: 'Read with Claude' }).isDisabled(), 'Without a key, a page cannot be read');

  // --- no part of the page breaks its own rules, and every button has a name ---
  ok((await violations()).length === 0, 'Nothing was blocked by the page’s content policy', (await violations()).join(', '));
  for (const name of ['Songs', 'Add a song', 'Settings']) {
    await rail(name).click();
    ok((await nameless()) === 0, `Every control on ${name} has a name`, `${await nameless()} without`);
  }
  ok(claude.calls.every((c) => !JSON.stringify(c.body || '').includes(KEY)), 'The key is never put in the body of a request');
  await context.close();
};
