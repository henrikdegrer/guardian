// Checks every mockup screen in Chromium and saves screenshots for the repo.
// Run from the repo root:  node tools/tests/mockup.js docs/mockup
const { chromium } = require('playwright');
const path = require('path');

const dir = path.resolve(process.argv[2] || 'docs/mockup');
const shots = path.join(dir, 'screenshots');
const url = (name) => 'file://' + path.join(dir, name + '.dc.html');

(async () => {
  const browser = await chromium.launch({ proxy: { server: process.env.HTTPS_PROXY || process.env.https_proxy } });
  const ctx = await browser.newContext({ viewport: { width: 1376, height: 1032 }, deviceScaleFactor: 2, ignoreHTTPSErrors: true });
  const page = await ctx.newPage();
  const problems = [];
  page.on('console', (m) => { if (m.type() === 'error') problems.push(page.url().split('/').pop() + ' console: ' + m.text()); });
  page.on('pageerror', (e) => problems.push(page.url().split('/').pop() + ' error: ' + e.message));

  async function open(name) {
    await page.goto(url(name));
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(400);
  }
  async function expectText(text, label) {
    const ok = await page.getByText(text, { exact: false }).first().waitFor({ state: 'visible', timeout: 9000 }).then(() => true).catch(() => false);
    console.log((ok ? 'ok   ' : 'FAIL ') + label);
    if (!ok) problems.push('missing: ' + label);
  }
  async function shot(file) {
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(shots, file) });
  }

  await open('Main');
  const fonts = await page.evaluate(() => document.fonts.check('16px Inter') && document.fonts.check('700 16px "Space Grotesk"'));
  console.log('fonts loaded:', fonts);
  await expectText('Scarborough Fair', 'Today shows the song');
  await shot('Main.png');
  await page.getByRole('button', { name: 'Electric' }).click();
  await expectText('12-bar blues in A', 'Today switches to electric');
  await page.getByRole('button', { name: '5 min' }).click();
  await expectText('A short day still counts', 'Today 5-minute session');

  await open('Road');
  await expectText('You are intermediate when you can', 'Road finish line');
  await shot('Road.png');
  await page.getByRole('button', { name: /Changes: 40 a minute/ }).click();
  await expectText('Your best', 'Road skill detail');
  await page.getByRole('button', { name: /Level 6/ }).click();
  await expectText('Bends and vibrato', 'Road other level');

  await open('Songs');
  await expectText('What this song needs', 'Songs detail');
  await shot('Songs.png');
  await page.getByRole('button', { name: 'Christmas' }).click();
  await expectText('Christmas Eve', 'Songs Christmas list with a countdown');
  await page.getByRole('button', { name: /Jingle Bells/ }).click();
  await expectText('A7 to D7', 'Songs Jingle Bells detail');
  await page.getByRole('button', { name: /Silent Night/ }).click();
  await shot('Songs-christmas.png');
  await page.getByRole('button', { name: /Jingle Bells/ }).click();
  await page.getByRole('button', { name: 'Melody (tab)' }).click();
  await expectText('sleigh', 'Songs melody tab for Jingle Bells');
  await shot('Songs-melody.png');
  await page.getByRole('button', { name: 'Difficulty 3 of 5', exact: true }).click();
  await expectText('plus a bass note', 'Melody level 3 text');
  await page.getByRole('button', { name: 'Difficulty 5 of 5', exact: true }).click();
  await expectText('Chord melody', 'Melody level 5 text');
  await shot('Songs-melody-level5.png');
  await page.getByRole('button', { name: 'Difficulty 4 of 5', exact: true }).click();
  await expectText('an octave higher', 'Melody level 4 text');
  await page.getByRole('button', { name: 'Difficulty 1 of 5', exact: true }).click();
  await expectText('Main notes only', 'Melody level 1 text');
  await page.getByRole('button', { name: /Silent Night/ }).click();
  await expectText('heav', 'Songs melody tab for Silent Night');
  await expectText('The whole melody in open position', 'Silent Night keeps its own level');
  await page.getByRole('button', { name: /Jingle Bells/ }).click();
  await expectText('Main notes only', 'Jingle Bells remembers level 1');
  await page.getByRole('button', { name: /Silent Night/ }).click();
  await page.getByRole('button', { name: /Joy to the World/ }).click();
  await expectText('world', 'Joy to the World has a melody tab');
  await page.getByRole('button', { name: /O Christmas Tree/ }).click();
  await expectText('Christ', 'O Christmas Tree has a melody tab');
  await page.getByRole('button', { name: /We Three Kings/ }).click();
  await expectText('kings', 'We Three Kings has a melody tab');
  await shot('Songs-melody-carol.png');
  await page.getByRole('button', { name: /Up on the Housetop/ }).click();
  await expectText('click', 'Up on the Housetop has a melody tab');
  await page.getByRole('button', { name: /Last Christmas/ }).click();
  await expectText('still under copyright', 'Copyrighted songs explain the missing melody');
  await page.getByRole('button', { name: 'My songs' }).click();
  await expectText('go', 'Scarborough Fair has a melody tab');
  await page.getByRole('button', { name: /Oh! Susanna/ }).click();
  await expectText('san', 'Oh! Susanna has a melody tab');
  await page.getByRole('button', { name: /House of the Rising Sun/ }).click();
  await expectText('The whole picking pattern in open position', 'House of the Rising Sun has its picking pattern');
  await page.getByRole('button', { name: /12-bar blues/ }).click();
  await expectText('Level 2 of 5', 'Blues riff tab');
  await page.getByRole('button', { name: /Ode to Joy/ }).click();
  await page.getByRole('button', { name: 'Difficulty 4 of 5', exact: true }).click();
  await expectText('higher up the neck, around frets 5–8', 'Ode to Joy level 4 stays in range');

  await open('Learn');
  await shot('Learn.png');
  await page.getByRole('button', { name: 'Next step' }).click();
  await expectText('Arch your fingers', 'Learn step 2');
  await shot('Learn-step2.png');

  await open('Session');
  await shot('Session.png');
  await page.getByRole('button', { name: 'As you see it' }).click();
  await expectText('Low E on top', 'Session as-you-see-it view');

  await open('Tuner');
  await shot('Tuner.png');
  await page.getByRole('button', { name: 'String check' }).click();
  await expectText('String 2 is muted', 'Tuner string check');
  await shot('Tuner-string-check.png');

  await open('Jam');
  await page.getByRole('button', { name: 'Full box' }).click();
  await page.getByRole('button', { name: 'Play the backing track' }).click();
  await expectText('Playing', 'Jam play state');
  await page.getByRole('button', { name: 'Starter: 3 notes' }).click();
  await open('Jam');
  await shot('Jam.png');

  await open('Coach');
  await page.getByRole('button', { name: 'Plan my week' }).click();
  await expectText('Three sessions of 20 minutes', 'Coach quick question');
  await open('Coach');
  await shot('Coach.png');

  await open('SongPlay');
  await expectText('Level 2 of 5', 'Song player opens on melody level 2');
  await shot('SongPlay-melody.png');
  await page.getByRole('button', { name: 'Bar 9, C. Start here.' }).click();
  await expectText('Bar 9 of 24', 'Tap a bar to start there');
  await page.getByRole('button', { name: 'Play' }).click();
  await expectText('Count-in', 'Count-in starts');
  await expectText('Playing · bar 9', 'Melody plays from bar 9');
  await page.waitForTimeout(1500);
  const lit = await page.evaluate(() => [...document.querySelectorAll('span')].some((e) => getComputedStyle(e).backgroundColor === 'rgb(245, 165, 36)' && /^\d+$/.test(e.textContent.trim())));
  console.log((lit ? 'ok   ' : 'FAIL ') + 'Current note lights up while playing');
  if (!lit) problems.push('no lit note');
  await shot('SongPlay-playing.png');
  await page.getByRole('button', { name: 'Stop' }).click();
  await expectText('press play to listen', 'Stop works');
  await page.getByRole('button', { name: 'Chords', exact: true }).click();
  await page.getByRole('button', { name: 'Play' }).click();
  await expectText('Playing · bar', 'Chords strum and play');
  await page.getByRole('button', { name: 'Stop' }).click();
  await page.getByRole('button', { name: 'Melody', exact: true }).click();
  await page.getByRole('button', { name: 'Bar 1, G. Start here.' }).click();
  await page.getByRole('button', { name: 'Faster' }).click();
  await expectText('88 bpm', 'Song player tempo up');
  await page.getByRole('button', { name: /^Song/ }).click();
  await expectText('My songs', 'Song menu opens');
  await shot('SongPlay-songs.png');
  await page.getByRole('menuitemradio', { name: /Jingle Bells/ }).click();
  await page.getByRole('button', { name: 'Difficulty 5 of 5', exact: true }).click();
  await expectText('Chord melody', 'Song player level 5');
  await shot('SongPlay-level5.png');
  await page.getByRole('button', { name: /^Song/ }).click();
  await page.getByRole('menuitemradio', { name: /Away in a Manger/ }).click();
  await expectText('James R. Murray, 1887', 'Song menu picks Away in a Manger');
  await page.getByRole('button', { name: 'Difficulty 2 of 5', exact: true }).click();
  await page.getByRole('button', { name: 'Play' }).click();
  await expectText('Playing · pickup', 'The pickup plays at the end of the count-in');
  await expectText('Playing · bar 1', 'Then bar 1');
  await page.getByRole('button', { name: 'Stop' }).click();
  await page.getByRole('button', { name: /^Song/ }).click();
  await page.getByRole('menuitemradio', { name: /Silent Night/ }).click();
  await page.getByRole('button', { name: 'Chords', exact: true }).click();
  await expectText('Chords in this song', 'Song player chords view');
  await expectText('Strum pattern', 'Song player strum pattern');
  await shot('SongPlay-chords.png');
  await open('Songs');
  await page.getByRole('button', { name: /Ode to Joy/ }).click();
  await page.getByRole('link', { name: 'Listen in the full-screen player' }).click();
  await page.waitForLoadState('networkidle');
  await expectText('Level 2 of 5', 'Songs opens the full-screen player');
  await expectText('Beethoven, 1824', 'The player opens the song picked on Songs');

  await open('Songs');
  await page.getByRole('button', { name: 'Famous' }).click();
  await expectText('Famous and fun, easiest first', 'Famous list');
  await page.getByRole('button', { name: /Wonderwall/ }).click();
  await expectText('Capo on fret 2', 'Wonderwall needs a capo');
  await shot('Songs-famous.png');
  await page.getByRole('button', { name: /Seven Nation Army/ }).click();
  await expectText('This one is a riff', 'Riff songs point to PDF import');
  await page.getByRole('link', { name: 'Import from PDF' }).first().click();
  await page.waitForLoadState('networkidle');
  await expectText('Here’s what Claude found', 'Import screen opens');
  await page.getByRole('button', { name: 'Change to D' }).click();
  await page.getByRole('button', { name: 'Save to My songs' }).click();
  await expectText('Saved to My songs', 'Import saves');
  await open('ImportSong');
  await shot('ImportSong.png');
  await open('PhotoCheck');
  await expectText('One thing to fix', 'Photo check result');
  await shot('PhotoCheck.png');
  await page.getByRole('button', { name: 'Retake photo' }).click();
  await expectText('How to take a good photo', 'Photo check camera view');
  await page.getByRole('button', { name: 'Take photo' }).click();
  await expectText('Claude is looking at your hand', 'Photo check reading');
  await expectText('One thing to fix', 'Photo check result again');
  await open('Learn');
  await page.getByRole('link', { name: 'Photo check' }).click();
  await page.waitForLoadState('networkidle');
  await expectText('What Claude sees', 'Learn links to photo check');

  await open('Brand');
  await expectText('Home Screen icon', 'Logo board');
  await shot('Brand.png');
  await open('Main');
  await expectText('GuitAIr', 'Sidebar shows the GuitAIr name');
  const icon = await page.evaluate(() => new Promise((resolve) => {
    const link = document.querySelector('link[rel="apple-touch-icon"]');
    if (!link) return resolve('no link');
    const img = new Image();
    img.onload = () => resolve(img.naturalWidth + 'x' + img.naturalHeight);
    img.onerror = () => resolve('does not load');
    img.src = link.href;
  }));
  console.log((icon === '180x180' ? 'ok   ' : 'FAIL ') + 'Home Screen icon ' + icon);
  if (icon !== '180x180') problems.push('Home Screen icon: ' + icon);

  // A slower check for things that take a few seconds of playing.
  async function expectSoon(text, label, ms) {
    const ok = await page.getByText(text, { exact: false }).first().waitFor({ state: 'visible', timeout: ms }).then(() => true).catch(() => false);
    console.log((ok ? 'ok   ' : 'FAIL ') + label);
    if (!ok) problems.push('missing: ' + label);
  }

  // Loop: from the Songs screen, then moved by tapping bars.
  await open('Songs');
  await page.getByRole('button', { name: 'Christmas' }).click();
  await page.getByRole('button', { name: /Jingle Bells/ }).click();
  await page.getByRole('link', { name: /Loop the hard part/ }).click();
  await page.waitForLoadState('networkidle');
  await expectText('Loop: bars 7–8', 'Loop the hard part opens the player with the loop on');
  await shot('SongPlay-loop.png');
  await page.getByRole('button', { name: 'Play' }).click();
  await expectSoon('Looping bars 7–8 · round 1 of 12', 'The loop plays', 8000);
  await expectSoon('Looping bars 7–8 · round 2 of 12', 'The loop goes round again', 15000);
  await page.getByRole('button', { name: 'Stop' }).click();
  await page.getByRole('button', { name: 'Bar 3, G. Start here.' }).click();
  await expectText('Loop starts at bar 3', 'A tap sets the start of the loop');
  await page.getByRole('button', { name: 'Bar 4, G. Start here.' }).click();
  await expectText('Loop: bars 3–4', 'The next tap sets its end');
  await page.getByRole('button', { name: 'Loop', exact: true }).click();
  await expectText('press play to listen', 'Loop off');

  // Chord-only songs: strummed chords, and a picking pattern made from the chords.
  await page.getByRole('button', { name: /^Song/ }).click();
  await page.getByRole('menuitemradio', { name: /Wonderwall/ }).click();
  await expectText('Chords in this song', 'A chord-only song opens on its chords');
  await page.getByRole('button', { name: 'Play' }).click();
  await expectSoon('Playing · bar', 'Its chords play', 8000);
  await page.getByRole('button', { name: 'Stop' }).click();
  await page.getByRole('button', { name: 'Picking', exact: true }).click();
  await expectText('A picking pattern made from the chords', 'It has a picking pattern');
  await shot('SongPlay-picking.png');
  await open('Songs');
  await page.getByRole('button', { name: 'Famous' }).click();
  await page.getByRole('button', { name: /White Christmas|Three Little Birds/ }).first().click();
  await expectText('What this song needs', 'Three Little Birds has a chord chart now');
  await page.getByRole('link', { name: 'Listen in the full-screen player' }).click();
  await page.waitForLoadState('networkidle');
  await expectText('Bob Marley', 'Songs opens a chord-only song in the player');

  // The new public-domain songs.
  await open('Songs');
  await page.getByRole('button', { name: /Happy Birthday/ }).click();
  await page.getByRole('button', { name: 'Melody (tab)' }).click();
  await expectText('birth', 'Happy Birthday has a melody tab');
  await page.getByRole('button', { name: /Auld Lang Syne/ }).click();
  await expectText('quain', 'Auld Lang Syne has a melody tab');
  await page.getByRole('button', { name: 'Christmas' }).click();
  await page.getByRole('button', { name: /Angels We Have Heard/ }).click();
  await expectText('Glo', 'Angels We Have Heard on High has a melody tab');
  await page.getByRole('button', { name: /I Saw Three Ships/ }).click();
  await expectText('ships', 'I Saw Three Ships has a melody tab');
  await page.getByRole('button', { name: 'Chords', exact: true }).click();

  // Every song in the player: it opens, and no two words under the notes overlap. Four pages share the songs.
  const fs = require('fs');
  const source = fs.readFileSync(path.join(dir, '..', '..', 'tools', 'melodies', 'songs.txt'), 'utf8');
  const ids = [...source.matchAll(/^song (\w+) \|/gm)].map((m) => m[1]);
  const crowded = [];
  await Promise.all([0, 1, 2, 3].map(async (lane) => {
    const own = await browser.newContext({ viewport: { width: 1376, height: 1032 }, ignoreHTTPSErrors: true });
    const player = await own.newPage();
    await player.goto(url('SongPlay'));
    for (const id of ids.filter((_, i) => i % 4 === lane)) {
      await player.evaluate((v) => { localStorage.setItem('guitair.song', v); localStorage.removeItem('guitair.loop'); }, id);
      await player.goto(url('SongPlay'));
      await player.waitForTimeout(120);
      await player.getByRole('button', { name: /^(Melody|Picking)$/ }).click();
      await player.waitForTimeout(80);
      const overlaps = await player.evaluate(() => {
        const spans = [...document.querySelectorAll('button[aria-label^="Bar"] span, button[aria-label^="Pickup"] span')].filter((s) => s.style.lineHeight === '28px');
        const boxes = spans.map((s) => s.getBoundingClientRect()).filter((r) => r.width > 0);
        let n = 0;
        for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i], c = boxes[j];
          if (Math.abs(a.top - c.top) < 2 && a.left < c.right - 1 && c.left < a.right - 1) n++;
        }
        return spans.length ? n : -1; // a tune without words has the places for them, but nothing in them
      });
      if (overlaps !== 0) crowded.push(id + (overlaps < 0 ? ' (no tab shown)' : ' (' + overlaps + ' overlaps)'));
    }
    await own.close();
  }));
  console.log((crowded.length ? 'FAIL ' : 'ok   ') + 'All ' + ids.length + ' songs open in the player with readable tabs' + (crowded.length ? ': ' + crowded.join(', ') : ''));
  if (crowded.length) problems.push('crowded tabs: ' + crowded.join(', '));

  await page.goto('file://' + path.join(dir, 'index.html'));
  await expectText('Add a song from a PDF', 'Index lists the PDF import');
  await page.getByRole('link', { name: 'Open the app mockup' }).click();
  await page.waitForLoadState('networkidle');
  await expectText("Today's session", 'Index links to Today');

  console.log(problems.length ? 'PROBLEMS:\n' + problems.join('\n') : 'no problems');
  await browser.close();
})();
