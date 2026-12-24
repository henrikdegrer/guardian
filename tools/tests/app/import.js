// Adding a song from one picture or PDF, the API key in Settings, and what happens when a read goes wrong.
const { DEFAULT_MODEL, KEY } = require('./kit');

module.exports = async ({ ok, newPage }) => {
  const { page, context, claude, open, seen, goTo, mark, waitForMark, layoutFaults, violations, nameless, shot } = await newPage();
  const chooseFile = (file) => page.getByLabel('Choose files').first().setInputFiles(file);
  const discard = async () => {
    await page.getByRole('button', { name: 'Discard' }).click();
    await page.getByRole('button', { name: 'Throw it away' }).click();
  };
  // The button says Read again after a read that failed.
  const read = () => page.getByRole('button', { name: /^Read (with Claude|again)$/ }).click();
  const saved = () => page.locator('.bp-stage').waitFor();
  // Right after it a tap would count as the second half of a double tap.
  const leave = async () => { await page.locator('[data-do=leave]').click(); await page.waitForTimeout(400); };
  const faultsOf = async (label) => { const faults = [...(await layoutFaults()), ...((await nameless()) ? ['a control without a name'] : [])]; ok(faults.length === 0, label, faults.join(', ')); };

  // --- the key ---
  await open('add');
  ok(await seen('For this you need your own Claude API key'), 'Without a key the page says what is missing');
  ok((await page.evaluate(() => window.__screenOn)) === 0, 'Away from the songs the screen may dim again');
  ok((await page.locator('.bp-main:visible').innerText()) === 'Add your key', 'The one brass button leads to it');
  await faultsOf('The page fits');
  await page.getByRole('button', { name: 'Add your key' }).click();
  claude.models = '401';
  await page.getByPlaceholder('Paste your key here').fill('wrong-key');
  await page.getByRole('button', { name: 'Save the key' }).click();
  ok(await seen('Claude did not accept the API key'), 'A wrong key is reported');
  claude.models = 'ok';
  claude.calls.length = 0;
  await page.getByRole('button', { name: 'Remove the key' }).click();
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  ok((await page.evaluate(() => localStorage.getItem('guitair.apiKey'))) === null, 'A key can be removed, after a second tap');
  await page.getByPlaceholder('Paste your key here').fill(`  ${KEY} `);
  await page.getByRole('button', { name: 'Save the key' }).click();
  ok(await seen('The key works.'), 'A working key is confirmed');
  const listCall = claude.calls.find((c) => c.path.startsWith('/v1/models'));
  ok(listCall && listCall.headers.authorization === `Bearer ${KEY}` && listCall.headers['anthropic-dangerous-direct-browser-access'] === 'true', 'The key goes to Claude in the request header, trimmed');
  ok((await page.evaluate(() => localStorage.getItem('guitair.apiKey'))) === KEY, 'The key is stored on the device');
  ok((await page.locator('select option').allInnerTexts()).join('|') === 'The Default Model (the app’s choice)|Example Small', 'The model list offers the models that fit', (await page.locator('select option').allInnerTexts()).join('|'));
  ok(await seen(`It ends in ${KEY.slice(-4)}`) && !(await page.locator('#root').innerHTML()).includes(KEY), 'Of the key only the end is shown');
  await faultsOf('The settings can be read and tapped');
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
  await goTo('add');
  ok((await page.locator('.bp-main:visible').innerText()) === 'Choose files' && (await page.getByRole('button', { name: 'Read with Claude' }).count()) === 0, 'With a key, the button asks for the pages first');
  await chooseFile({ name: 'photo of a sheet.png', mimeType: 'image/png', buffer: Buffer.from(picture, 'base64') });
  ok(await page.getByRole('button', { name: 'Show page 1 large' }).waitFor({ timeout: 5000 }).then(() => true, () => false), 'The chosen picture is shown');
  await page.getByPlaceholder('For example').fill('only the melody line');
  await shot('import-choose.png');
  claude.calls.length = 0;
  await read();
  ok(await seen('Check the song'), 'Claude’s answer opens the review');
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

  ok((await page.locator('.rv-fields input').nth(0).inputValue()) === 'Test Waltz', 'The review shows the title');
  ok((await page.locator('.rv-fields input').nth(1).inputValue()) === 'Nobody · G major · 3/4 · capo 2', 'It shows who, the key, the time and the capo', await page.locator('.rv-fields input').nth(1).inputValue());
  const bars = page.locator('.rv-music .bar');
  ok((await bars.count()) === 9, 'It shows the eight bars and the pickup', `${await bars.count()}`);
  const toCheck = await page.locator('.rv-check').innerText();
  ok(/cut off/.test(toCheck) && /Bar 5: smudged fret numbers/.test(toCheck) && /Bar 6 has 3.5 beats/.test(toCheck) && /no picture and no sound for Gsus2/.test(toCheck) && !/D\/F#/.test(toCheck), 'The list of things to check has Claude’s remark, the bar it was not sure about, the bar that does not add up and the chord without a box', toCheck.replace(/\n/g, ' | '));
  ok(await seen('1,834 tokens in, 912 out'), 'It says what the read used');
  await page.locator('.rv-check button', { hasText: 'Bar 5' }).click();
  ok((await page.locator('.rv-music .bar').nth(5).getAttribute('class')).includes('here'), 'A tap on it shows the bar in the song');
  await page.locator('.rv-music .bar').nth(1).click();
  await faultsOf('The review is readable');
  await shot('import-review.png');
  {
    // The small page beside the song is a picture: the quiet fill of other buttons would lie under it and not be seen.
    // So it darkens under the finger, like the pictures on "Your pages".
    const small = page.locator('.rv-pages button').first();
    const filter = () => small.evaluate((el) => getComputedStyle(el).filter);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
    const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
    const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '.rv-pages button' });
    const rest = await filter();
    await cdp.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: ['active'] });
    await page.waitForTimeout(250);
    const held = await filter();
    await cdp.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [] });
    await page.waitForTimeout(250);
    const after = await filter();
    await cdp.detach();
    ok(rest === 'none' && /^brightness\(0\.[0-9]+\)$/.test(held) && Number(held.slice(11, -1)) <= 0.92 && after === 'none', 'The small page beside the song answers the finger: it darkens and comes back', `${rest} | ${held} | ${after}`);
    // A row of the list of things to check takes the quiet fill. Its corners are round, or the fill is a bare box.
    const corners = await page.locator('.rv-check button').first().evaluate((el) => { const c = getComputedStyle(el); return [c.borderTopLeftRadius, c.borderTopRightRadius, c.borderBottomRightRadius, c.borderBottomLeftRadius].map(parseFloat); });
    ok(corners.every((corner) => corner >= 6), 'A row of the things to check has round corners under a finger', corners.join(' '));
  }
  await page.locator('.rv-tools').getByRole('button', { name: 'Play', exact: true }).click();
  ok(await page.locator('.rv-music[data-playing=true] .bar.here').waitFor().then(() => true, () => false), 'The song can be played before it is saved');
  await page.locator('.rv-tools').getByRole('button', { name: 'Stop', exact: true }).click();
  await page.locator('.rv-tools').getByRole('button', { name: 'Chords', exact: true }).click();
  const names = (await page.locator('.rv-music .chordbig').allInnerTexts()).map((name) => name.replace(/\s/g, ''));
  ok(names.join() === 'G,G,C,D7,G,Em,Am,D/F#,Gsus2', 'A bar without a chord takes the one before it', names.join());

  await page.locator('.rv-fields input').nth(0).fill('My Test Waltz');
  await page.locator('.rv-fields input').nth(2).fill('132');
  await page.locator('.rv-fields input').nth(2).blur();
  await page.getByRole('button', { name: 'Save to My songs' }).click();
  await saved();
  ok(await seen('My Test Waltz') && /132/.test(await page.locator('.bp-tempo').innerText()), 'The saved song opens on the stand, with the corrected name and tempo');
  await shot('songs-imported.png');

  await page.reload();
  await goTo('songs');
  await page.locator('.bp-list button', { hasText: 'My Test Waltz' }).click();
  await page.locator('[data-do=play]').click();
  ok(await page.locator('.bp-stage[data-playing=true]').waitFor().then(() => true, () => false), 'After a reload the song is in the list, and it plays');
  await page.waitForTimeout(450); // sooner, a tap is the second half of a double tap on Play
  await page.getByRole('button', { name: 'Pause' }).click();
  await leave();

  // --- a song from a PDF with chords only ---
  const pdf = Buffer.from('%PDF-1.4\n% a stand-in for a real file; the simulated Claude does not read it\n');
  await goTo('add');
  await chooseFile({ name: 'chords.pdf', mimeType: 'application/pdf', buffer: pdf });
  ok(await seen('chords.pdf') && await seen('A PDF with one page costs least'), 'A PDF is named, with a word about its size');
  claude.calls.length = 0;
  claude.messages = 'chords';
  await read();
  ok(await seen('The sheet has no melody'), 'A chord sheet is reviewed as chords');
  const pdfBlock = claude.lastRead().blocks[0] || {};
  ok(pdfBlock.type === 'document' && pdfBlock.source.media_type === 'application/pdf' && Buffer.from(pdfBlock.source.data, 'base64').equals(pdf), 'The PDF is sent whole and unchanged');
  ok((await page.locator('.rv-music .bar').count()) === 8, 'Its chart has the eight bars');

  // The review waits while another screen is open.
  await goTo('songs');
  ok((await mark()) === 'Claude has read your song', 'The menu shows that a song is waiting to be checked');
  await goTo('add');
  ok((await page.locator('.rv-fields input').nth(0).inputValue()) === 'Chord Sheet Song', 'The review is still there after a look at another screen');
  await page.getByRole('button', { name: 'Discard' }).click();
  await page.getByRole('button', { name: 'Keep it' }).click();
  ok(await page.getByRole('button', { name: 'Save to My songs' }).isVisible(), 'Discard asks first, because the read was paid for');
  await discard();
  const noMark = () => page.locator('.bp-top:visible .bp-mark').waitFor({ state: 'detached', timeout: 3000 }).then(() => true, () => false);
  ok(await seen('Your pages') && await noMark(), 'Discard goes back to the pages');

  // --- when a read goes wrong ---
  const tryRead = async (mode, expect, label) => {
    claude.messages = mode;
    await read();
    ok(await seen(expect, 15000), label);
  };
  await tryRead('refusal', 'Claude declined to read this sheet', 'A declined read is reported as declined');
  await tryRead('max_tokens', 'too long to read in one go', 'An answer that was cut off is reported as too long');
  await tryRead('not-music', 'did not find sheet music', 'A page without music is reported');
  await tryRead('no-bars', 'Claude found no bars on the sheet', 'So is a sheet without a single bar');
  await tryRead('garbled', 'not in a form the app can use', 'An answer in the wrong form is reported');
  await tryRead('529', 'Claude is busy or had a problem', 'A busy Claude is reported');
  await tryRead('broken-off', 'Claude is busy or had a problem', 'An error in the middle of the answer is reported in plain words');
  await tryRead('odd-end', 'not in a form the app can use', 'An answer that ended in an unusual way is not trusted');
  await tryRead('offline', 'Claude could not be reached', 'No connection is reported');
  await tryRead('401', 'Claude did not accept the API key', 'A rejected key is reported, with a way to Settings');
  ok((await page.locator('.bp-main:visible').innerText()) === 'Open the settings' && await page.getByRole('button', { name: 'Read again' }).isVisible(), 'The brass button leads there, and one can read again');
  ok((await page.locator('.rv-fields').count()) === 0 && (await mark()) === '', 'A failed read leaves nothing to save');
  await faultsOf('The page after a failed read fits');
  await shot('import-failed.png');

  // The device cut the connection because the app was not on the screen.
  claude.hold();
  await read();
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
  await read();
  await seen('Check the song');
  const lines = await page.locator('.rv-check span').allInnerTexts();
  ok(lines.join(' | ') === 'Bars 45–56: in shadow. | Bar 9 has 3 beats, but the time signature gives 4. | Bar 15 has no notes. | Bars 31–40 have 6 beats each, but the time signature gives 4.', 'Bars that are unclear, cut off, empty or in another time are reported, in few lines, and a short last bar is not', lines.join(' | '));
  await faultsOf('A long song fits too: play, stop and save are in view');
  await page.getByRole('button', { name: 'Later bars' }).click();
  ok(/^Bars (?!1–)\d+–\d+ of 64$/.test((await page.locator('.rv-turn').innerText()).trim()), 'Its pages can be turned', await page.locator('.rv-turn').innerText());
  await page.locator('.rv-check button', { hasText: 'Bars 45' }).click();
  ok((await page.locator('.rv-music .bar.here').count()) === 1 && !(await seen('Bars 1–', 300)), 'And an unclear bar further on can be shown');
  await shot('import-long.png');
  await discard();

  // Stop, and a read that goes on in the background.
  claude.hold();
  await read();
  ok(await seen('Claude is reading'), 'A read in progress says so');
  await goTo('songs');
  ok((await mark()) === 'Claude is reading', 'The menu shows that Claude is still reading');
  await goTo('add');
  ok(await seen('Claude is reading'), 'Coming back shows the read still going');
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  ok(await page.getByRole('button', { name: 'Read with Claude' }).isVisible() && await seen('Your pages'), 'Stop ends the read without an error');
  claude.release();

  claude.hold();
  await read();
  await goTo('settings');
  claude.release('chords');
  ok(await waitForMark('Claude has read your song'), 'A read that finishes while another screen is open waits in the menu');
  await goTo('add');
  await page.getByRole('button', { name: 'Save to My songs' }).click();
  await saved();
  await leave();
  const list = page.locator('.bp-list');
  ok((await list.getByText('Chord Sheet Song').count()) === 1 && (await list.getByText('My Test Waltz').count()) === 1, 'The second song is saved next to the first');

  await goTo('add');
  await chooseFile({ name: 'photo of a sheet.png', mimeType: 'image/png', buffer: Buffer.from(picture, 'base64') });
  claude.hold();
  await read();
  await goTo('songs');
  claude.release('not-music');
  ok(await waitForMark('The reading failed'), 'A read that fails while another screen is open is marked in the menu');
  await goTo('add');
  const told = await seen('Claude did not find sheet music');
  await goTo('songs');
  ok(told && (await mark()) === '', 'The mark goes once the player has seen why');
  await goTo('add');
  await page.getByRole('button', { name: 'Remove page 1' }).click();

  ok((await violations()).length === 0, 'Nothing was blocked by the page’s content policy', (await violations()).join(', '));
  ok(claude.calls.every((c) => !JSON.stringify(c.body || '').includes(KEY)), 'The key is never put in the body of a request');
  await context.close();
};
