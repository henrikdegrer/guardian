// Photographing a sheet: the camera button, several pages in order, turning, the large view, and what is sent to Claude.
// The test hands the photos to the camera button itself; a real camera and Safari can only be tried on an iPad.

// Every test photo is white with a red corner at the top left, so a turn can be seen, and a middle in a colour of its own.
const COLORS = { green: [0, 160, 0], blue: [0, 0, 220], violet: [150, 0, 200] };

/** A JPEG that says "turn me a quarter clockwise", as a tablet writes when it is held the other way. */
function sideways(jpeg) {
  const tag = Buffer.from('ffe100224578696600004d4d002a00000008000101120003000000010006000000000000', 'hex');
  return Buffer.concat([jpeg.subarray(0, 2), tag, jpeg.subarray(2)]);
}

module.exports = async ({ ok, newPage, site }) => {
  const { page, context, claude, seen, rail, useKey, violations, nameless, layoutFaults, shot } = await newPage({ tablet: true });
  await page.goto(site.url);
  await useKey();
  await rail('Add a song').click();

  const photo = async (name, color, width = 900, height = 1200, type = 'image/jpeg') => {
    const data = await page.evaluate(([rgb, w, h, mime]) => {
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      const c = canvas.getContext('2d');
      c.fillStyle = '#fff'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#e00000'; c.fillRect(0, 0, w / 5, h / 5);
      c.fillStyle = `rgb(${rgb.join(',')})`; c.fillRect(w / 3, h / 3, w / 3, h / 3);
      return canvas.toDataURL(mime, 0.95).split(',')[1];
    }, [COLORS[color], width, height, type]);
    return { name, mimeType: type, buffer: Buffer.from(data, 'base64') };
  };
  /** What a picture shows: its size, where the red corner is, and the colour of its middle. */
  const look = (source) => page.evaluate(([address, colors]) => new Promise((resolve) => {
    const image = new Image();
    image.onerror = () => resolve('not a picture');
    image.onload = () => {
      const canvas = document.createElement('canvas');
      const w = (canvas.width = image.naturalWidth);
      const h = (canvas.height = image.naturalHeight);
      const c = canvas.getContext('2d');
      c.drawImage(image, 0, 0);
      const at = (x, y) => [...c.getImageData(Math.floor(x), Math.floor(y), 1, 1).data].slice(0, 3);
      const near = (a, b) => a.every((value, i) => Math.abs(value - b[i]) < 40);
      const corners = { 'top left': at(w * 0.05, h * 0.05), 'top right': at(w * 0.95, h * 0.05), 'bottom right': at(w * 0.95, h * 0.95), 'bottom left': at(w * 0.05, h * 0.95) };
      const red = Object.keys(corners).filter((name) => near(corners[name], [224, 0, 0])).join('+');
      const middle = Object.keys(colors).find((name) => near(at(w / 2, h / 2), colors[name])) || String(at(w / 2, h / 2));
      resolve(`${w}×${h}, red ${red}, ${middle}`);
    };
    image.src = address;
  }), [source, COLORS]);
  const pageCount = () => page.locator('.page-strip li').count();
  const shownPage = async (n) => look(await page.locator('.page-strip li').nth(n - 1).locator('img').getAttribute('src'));
  // The screen scrolls inside .page, so the document itself is never too wide.
  const fits = () => page.evaluate(() => { const area = document.querySelector('.page'); return area.scrollWidth <= area.clientWidth; });
  const waitForPages = (n) => page.waitForFunction((want) => document.querySelectorAll('.page-strip li').length === want && !document.querySelector('.import .row [role=status]:not(.playing)'), n, { timeout: 8000 }).then(() => true, () => false);
  const discard = async () => {
    await page.getByRole('button', { name: 'Discard' }).click();
    await page.getByRole('button', { name: 'Throw it away' }).click();
  };
  const camera = page.locator('.import input[capture]');
  const files = page.getByLabel('Choose a PDF or pictures');

  // --- the camera button ---
  ok((await camera.count()) === 1 && (await camera.getAttribute('accept')) === 'image/*' && (await camera.getAttribute('capture')) === 'environment', 'On a tablet a button opens the camera on the back');
  ok(await page.getByText('Take a photo', { exact: true }).isVisible(), 'It says Take a photo');
  ok((await files.getAttribute('multiple')) !== null && /pdf/.test(await files.getAttribute('accept')), 'Several pictures or a PDF can be chosen as well');
  await shot('camera-start.png');

  // --- pages ---
  await camera.setInputFiles(await photo('one.jpg', 'green'));
  ok(await waitForPages(1) && (await shownPage(1)) === '900×1200, red top left, green', 'A photo is shown as page 1', await shownPage(1));
  ok(await seen('Photograph the next page'), 'The button then offers the next page');
  await files.setInputFiles([await photo('two.jpg', 'blue'), await photo('three.jpg', 'violet')]);
  ok(await waitForPages(3) && /blue/.test(await shownPage(2)) && /violet/.test(await shownPage(3)), 'Two pictures chosen together follow in order');
  await files.setInputFiles([{ name: 'broken.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not a picture') }, { name: 'song.txt', mimeType: 'text/plain', buffer: Buffer.from('la la la') }]);
  ok(await seen('broken.jpg: This picture could not be opened.') && await seen('song.txt: Choose a PDF or a picture') && (await pageCount()) === 3, 'Files that are no pictures are reported by name, and the pages stay');
  await shot('camera-pages.png');
  await camera.setInputFiles([]);
  ok((await pageCount()) === 3, 'Closing the camera without a photo changes nothing');
  await camera.setInputFiles({ name: 'image.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('half a photo') });
  ok(await seen('The photo: This picture could not be opened.') && (await pageCount()) === 3, 'A photo that went wrong is reported as the photo');

  // --- turn, move, remove ---
  await page.getByRole('button', { name: 'Turn page 1' }).click();
  await waitForPages(3);
  ok((await shownPage(1)) === '1200×900, red top right, green', 'Turn gives a page a quarter turn clockwise', await shownPage(1));
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Turn page 1' }).click(); // quickly, one after the other
  await waitForPages(3);
  ok((await shownPage(1)) === '900×1200, red top left, green', 'Four turns bring it back', await shownPage(1));
  await page.getByRole('button', { name: 'Move page 3 forward' }).click();
  ok(/violet/.test(await shownPage(2)) && /blue/.test(await shownPage(3)), 'A page can be moved forward');
  ok((await page.getByRole('button', { name: 'Move page 1 forward' }).count()) === 0, 'The first page has no such button');
  await page.getByRole('button', { name: 'Remove page 1' }).click();
  ok((await pageCount()) === 2 && /violet/.test(await shownPage(1)), 'A page can be removed');
  await page.getByRole('button', { name: 'Turn page 2' }).click();
  await waitForPages(2);
  const before = [await shownPage(1), await shownPage(2)].join(' | ');
  await page.reload();
  await rail('Add a song').click();
  ok(await waitForPages(2) && [await shownPage(1), await shownPage(2)].join(' | ') === before, 'The pages are still there after the app was closed and opened again', before);
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Turn page 2' }).click();
  await waitForPages(2);
  ok((await shownPage(2)) === '900×1200, red top left, blue', 'They can still be turned', await shownPage(2));

  // --- the large view ---
  await page.getByRole('button', { name: 'Show page 2 large' }).click();
  const viewer = page.locator('dialog.page-viewer');
  ok(await viewer.isVisible() && /Page 2 of 2/.test(await viewer.innerText()), 'A tap shows a page large');
  const area = await viewer.locator('img').boundingBox();
  ok(area && area.height > 850, 'It uses the height of the screen', area && `${Math.round(area.width)}×${Math.round(area.height)}`);
  await viewer.getByRole('button', { name: 'Turn', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('.page-viewer img').naturalWidth === 1200, null, { timeout: 5000 }).catch(() => {});
  ok((await look(await viewer.locator('img').getAttribute('src'))) === '1200×900, red top right, blue', 'It can be turned there too');
  await shot('camera-large.png');
  await viewer.getByRole('button', { name: 'Close', exact: true }).click();
  const gone = () => viewer.waitFor({ state: 'detached', timeout: 2000 }).then(() => true, () => false);
  ok(await gone(), 'Close goes back to the pages');
  await page.getByRole('button', { name: 'Show page 1 large' }).click();
  await page.keyboard.press('Escape');
  ok(await gone(), 'So does the Escape key');

  // --- a photo that was stored on its side, and a small screenshot ---
  await camera.setInputFiles({ name: 'tilted.jpg', mimeType: 'image/jpeg', buffer: sideways((await photo('x.jpg', 'green', 1200, 900)).buffer) });
  await waitForPages(3);
  ok((await shownPage(3)) === '900×1200, red top right, green', 'A photo stored on its side comes out upright', await shownPage(3));

  // --- reading several pages ---
  await page.getByPlaceholder('For example').fill('the second song');
  claude.hold();
  await page.getByRole('button', { name: 'Read with Claude' }).click();
  ok(await seen('Claude is reading') && await seen('Several pages can take some minutes'), 'Several pages are read together');
  ok((await page.evaluate(() => window.__screenOn)) === 1, 'The screen is kept on while Claude reads');
  ok(await camera.isDisabled() && await files.isDisabled() && (await page.locator('.page-tools button:enabled').count()) === 0, 'The pages cannot be changed meanwhile');
  await shot('camera-reading.png');
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await page.getByRole('button', { name: 'Read with Claude' }).waitFor();
  claude.release();
  ok((await pageCount()) === 3 && (await page.evaluate(() => window.__screenOn)) === 0, 'Stop keeps the pages');

  claude.messages = 'blurred';
  await page.getByRole('button', { name: 'Read with Claude' }).click();
  ok(await seen('It says: Page 2 is too blurred to read.') && (await pageCount()) === 3, 'If a page cannot be read, the reason is shown and the pages stay');
  await page.getByRole('button', { name: 'Move page 3 forward' }).click();
  ok(await page.locator('.notice.bad').waitFor({ state: 'detached', timeout: 2000 }).then(() => true, () => false), 'The reason names a page by its number, so it goes when the pages change');
  await page.getByRole('button', { name: 'Move page 3 forward' }).click();

  claude.messages = 'ok';
  claude.calls.length = 0;
  await page.getByRole('button', { name: 'Read with Claude' }).click();
  await seen('Here’s what Claude found');
  const { body, blocks } = claude.lastRead();
  ok(blocks.map((b) => b.type).join(' ') === 'text image text image text image text', 'Every page is sent as a picture with a label before it', blocks.map((b) => b.type).join(' '));
  ok(blocks[0].text === 'Image 1 (page 1 of 3):' && blocks[4].text === 'Image 3 (page 3 of 3):', 'The labels count the pages', `${blocks[0].text} ${blocks[4].text}`);
  const sentPictures = [];
  for (const block of blocks.filter((b) => b.type === 'image')) sentPictures.push(await look(`data:${block.source.media_type};base64,${block.source.data}`));
  ok(sentPictures.join(' | ') === '900×1200, red top left, violet | 1200×900, red top right, blue | 900×1200, red top right, green', 'They are sent in the order and the position on the screen', sentPictures.join(' | '));
  ok(/These 3 pages are one song, in order\. The player adds: the second song$/.test(blocks[6].text), 'Claude is told that they belong together, and what the player wrote', blocks[6].text);
  ok(body.max_tokens === 128000 && /photos? taken with a tablet/.test(body.system) && /two photos counts once/.test(body.system), 'It has room for a long song, and knows about photos');

  // --- the review ---
  ok((await page.locator('.page-strip.compact li').count()) === 3 && (await page.getByRole('button', { name: /^(Turn|Remove|Move) / }).count()) === 0, 'The review shows the pages to compare, without tools');
  await page.getByRole('button', { name: 'Show page 1 large' }).click();
  ok(await viewer.isVisible() && (await viewer.getByRole('button', { name: 'Turn', exact: true }).count()) === 0, 'A page opens large there too');
  await viewer.getByRole('button', { name: 'Close', exact: true }).click();
  ok((await nameless()) === 0 && (await layoutFaults()).length === 0, 'The review is readable, and every control has a name', (await layoutFaults()).join(', '));
  await shot('camera-review.png');
  await page.locator('.fields input').nth(0).fill('Waltz for the Test');
  await page.locator('.fields input').nth(2).fill('72');
  await page.locator('.fields input').nth(2).blur();
  await page.waitForTimeout(200);
  await page.reload();
  ok(await page.locator('.rail .badge.ready').waitFor({ timeout: 4000 }).then(() => true, () => false), 'An answer that was not saved waits after the app was closed and opened again');
  await rail('Add a song').click();
  ok((await page.locator('.fields input').nth(0).inputValue()) === 'Waltz for the Test' && (await page.locator('.fields input').nth(2).inputValue()) === '72' && (await page.locator('.page-strip.compact li').count()) === 3, 'With what the player had corrected, so nothing has to be read and paid twice');
  await discard();
  ok((await page.getByPlaceholder('For example').inputValue()) === 'the second song', 'The note for Claude is still there too');
  ok((await pageCount()) === 3, 'Discard keeps the pages, to read them again');
  await page.getByRole('button', { name: 'Read with Claude' }).click();
  await page.getByRole('button', { name: 'Save to My songs' }).click();
  await page.locator('.songs').waitFor();
  await rail('Add a song').click();
  ok((await pageCount()) === 0 && (await page.getByPlaceholder('For example').inputValue()) === '', 'After saving, the screen is ready for the next song');
  await page.reload();
  await rail('Add a song').click();
  await page.waitForTimeout(300);
  ok((await pageCount()) === 0 && (await page.locator('.fields').count()) === 0 && (await page.locator('.rail .badge').count()) === 0, 'And nothing of the last one is left on the device');

  // --- printed notes without chord names ---
  const screenshot = await photo('melody.png', 'blue', 600, 800, 'image/png');
  await camera.setInputFiles(screenshot);
  await waitForPages(1);
  claude.messages = 'melody';
  await page.getByRole('button', { name: 'Read with Claude' }).click();
  ok(await seen('The sheet has no chord names, so there is no chord chart'), 'Notes without chord names are reviewed as a melody');
  const small = claude.lastRead().blocks;
  ok(small.length === 2 && small[0].source.media_type === 'image/png' && small[0].source.data === screenshot.buffer.toString('base64') && small[1].text === 'Here is the sheet.', 'One small screenshot is sent as it is, without a label');
  ok((await page.locator('.preview .segment').getByRole('button', { name: 'Chords', exact: true }).count()) === 0 && (await page.locator('.preview .tab-bar').count()) === 9, 'It shows the tab, and no empty chord chart');
  for (const level of [3, 5]) {
    await page.getByRole('button', { name: `Difficulty ${level} of 5`, exact: true }).click();
    ok(await seen('This song has no chords to add'), `Level ${level} adds chords and says why nothing changes`);
  }
  await page.locator('.preview').getByRole('button', { name: 'Play', exact: true }).click();
  ok(await seen('Playing · bar 1 of 8'), 'It plays');
  await page.locator('.preview').getByRole('button', { name: 'Stop', exact: true }).click();
  await shot('camera-melody.png');
  await discard();

  // --- limits, and a PDF among the pages ---
  await files.setInputFiles({ name: 'part.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n% a stand-in\n') });
  await waitForPages(2);
  claude.messages = 'ok';
  await page.getByRole('button', { name: 'Read with Claude' }).click();
  await seen('Here’s what Claude found');
  const mixed = claude.lastRead().blocks;
  ok(mixed[0].text === 'Image 1 (part 1 of 2):' && mixed[2].text === 'Document 2 (part 2 of 2):' && /These 2 parts are one song/.test(mixed[4].text), 'A PDF can follow a photo');
  await discard();
  const many = [];
  for (let i = 0; i < 7; i++) many.push(await photo(`extra-${i}.jpg`, 'green', 300, 400));
  await files.setInputFiles(many);
  ok(await seen('Only 8 pages fit in one go') && await waitForPages(8), 'Eight pages are the most, and the player is told', `${await pageCount()} pages`);
  ok(await fits(), 'Eight pages fit without scrolling sideways');
  ok(await camera.isDisabled() && await files.isDisabled() && await seen('8 pages are the most for one song'), 'Then no more can be photographed, and the screen says why');
  await shot('camera-eight.png');
  await page.setViewportSize({ width: 700, height: 900 });
  ok(await fits() && (await nameless()) === 0, 'So they do in a narrow window, and every control has a name');
  await shot('camera-narrow.png');
  claude.messages = 'ok';
  await page.locator('.page').evaluate((area) => area.scrollTo(0, area.scrollHeight));
  const scrolled = await page.locator('.page').evaluate((area) => area.scrollTop);
  await page.getByRole('button', { name: 'Read with Claude' }).click();
  await seen('Here’s what Claude found');
  ok(scrolled > 0 && (await page.locator('.page').evaluate((area) => area.scrollTop)) === 0, 'The review starts at the top, also after scrolling down to Read', `scrolled by ${scrolled}`);
  ok((await violations()).length === 0, 'Nothing was blocked by the page’s content policy', (await violations()).join(', '));
  await context.close();

  // --- a computer without a touch screen ---
  const desk = await newPage();
  await desk.page.goto(site.url);
  await desk.rail('Add a song').click();
  ok((await desk.page.locator('.import input[capture]').count()) === 0 && await desk.page.getByText('Choose a PDF or pictures').isVisible(), 'On a computer, where the button could not open a camera, only files are offered');
  await desk.context.close();
};
