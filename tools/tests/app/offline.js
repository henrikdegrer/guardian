// Without a connection: the app opens from what it stored on the device, and still plays. And an update: the app on the
// Home Screen becomes the new one, with everything the player has.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { built, ground } = require('./kit');

/** Waits until one whole build is stored and in charge. Returns how many files it has. */
const stored = (page, not = '') => page.evaluate(async (other) => {
  await navigator.serviceWorker.ready;
  for (let i = 0; i < 100; i++) {
    const names = (await caches.keys()).filter((name) => name.startsWith('guitair-'));
    if (names.length === 1 && names[0] !== other && navigator.serviceWorker.controller) return (await (await caches.open(names[0])).keys()).length;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return 0;
}, not);
/** A build by the title and the script of its page: the one in a folder, and the one that is open. */
const SCRIPT = String.raw`assets/index-[\w-]+\.js`;
const buildIn = (folder) => { const html = fs.readFileSync(path.join(folder, 'index.html'), 'utf8'); return `${/<title>(.*?)<\/title>/.exec(html)[1]} ${new RegExp(SCRIPT).exec(html)[0]}`; };
const opened = (page) => page.evaluate((script) => `${document.title} ${new RegExp(script).exec(document.head.innerHTML)?.[0]}`, SCRIPT);
const cacheName = (page) => page.evaluate(async () => (await caches.keys()).join());

module.exports = async ({ ok, newPage, site }) => {
  const { page, context, open } = await newPage({ serviceWorkers: 'allow' });
  // OLD names the folder of an earlier build. Without it a copy of this one with another name stands in for it.
  const old = process.env.OLD ? path.resolve(process.env.OLD) : fs.mkdtempSync(path.join(os.tmpdir(), 'musicai-'));
  if (!process.env.OLD) {
    fs.cpSync(built, old, { recursive: true });
    for (const [file, from, to] of [['index.html', '<title>MusicAI</title>', '<title>Before</title>'], ['sw.js', /'guitair-[0-9a-f]+'/, "'guitair-before'"]]) {
      fs.writeFileSync(path.join(old, file), fs.readFileSync(path.join(old, file), 'utf8').replace(from, to));
    }
  }

  // --- the earlier build is on the device, with something in it ---
  site.use(old);
  await page.goto(site.url);
  ok((await stored(page)) >= 8, 'The app stores its files on the device after the first visit');
  const before = await cacheName(page);
  await page.evaluate(() => { localStorage.setItem('guitair.look', 'light'); localStorage.setItem('guitair.lessons', JSON.stringify({ start: 'nothing', sessions: [{ at: Date.now(), step: 'x', minutes: 20, long: true }] })); });
  site.use(built);
  await site.pause();
  await page.reload();
  ok((await opened(page)) === buildIn(old) && (await page.locator('#root > *').count()) > 0, 'With a new version out and no connection, the earlier one still opens');

  // --- the new one takes its place ---
  await site.resume();
  await page.reload();
  await page.locator('.bp-top:visible').waitFor();
  ok((await opened(page)) === buildIn(built), 'With a connection the new version opens at once', await opened(page));
  ok((await stored(page, before)) >= 8 && (await cacheName(page)) !== before, 'It is stored, and the earlier one is cleared away');
  await site.pause();
  // The look is there before the app itself has started.
  await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { window.__ground = getComputedStyle(document.documentElement).backgroundColor; }));
  await page.reload();
  await page.locator('.bp-top:visible').waitFor({ timeout: 10000 });
  ok((await opened(page)) === buildIn(built), 'With the server gone, the new one opens', await opened(page));
  ok((await page.evaluate(() => window.__ground)) === ground('light'), 'It starts in the look that was chosen, not in the dark', await page.evaluate(() => window.__ground));
  ok(await page.evaluate(() => JSON.parse(localStorage.getItem('guitair.lessons')).sessions.length === 1) && (await page.locator('.bp-first').count()) === 0, 'The player keeps their place in the lessons');
  await page.evaluate(() => document.fonts.ready);
  // Both faces: the plain one and the book face of titles, chord names and buttons. Each must have been loaded from
  // the device; a face that failed and gave way to Georgia would not show here as "loaded".
  const faces = await page.evaluate(() => Object.fromEntries([...document.fonts].map((face) => [face.family.replace(/['"]/g, ''), face.status])));
  ok(await page.evaluate(() => document.fonts.check('16px Inter')) && faces.Inter === 'loaded' && faces.Literata === 'loaded', 'Its fonts come from the device too, the book face as well', JSON.stringify(faces));
  await page.locator('.bp-three button').first().click();
  ok(await page.locator('.bp-stage[data-playing=true]').waitFor({ timeout: 5000 }).then(() => true, () => false), 'Songs play without a connection');
  await page.reload();
  await page.locator('.bp-top:visible [data-do=settings]').click();
  await page.getByRole('button', { name: 'Open-source licences' }).click();
  ok(await page.getByText('MusicAI is built with these').waitFor({ timeout: 4000 }).then(() => true, () => false), 'The licences can be read as well');

  // --- a drawing that moves: its movement is a file of its own, fetched when a page shows the pair, and it is on the device too ---
  const fetched = [];
  page.on('response', (response) => { if (/\/assets\/hold-[\w-]+\.js$/.test(response.url())) fetched.push(`${response.status()} ${response.fromServiceWorker() ? 'from the device' : 'from the network'}`); });
  const listed = fs.readFileSync(path.join(built, 'sw.js'), 'utf8');
  const movements = fs.readdirSync(path.join(__dirname, '../../../app/src/art/moves')).map((file) => file.slice(0, -5));
  const missing = movements.filter((name) => !new RegExp(`"assets/${name}-[\\w-]+\\.js"`).test(listed));
  ok(movements.length >= 23 && !missing.length, 'The build names every movement of a pair of drawings to the service worker', missing.join(', '));
  // A session that was interrupted at the first card of the road, which shows how to hold the guitar, wrong and right.
  await page.evaluate(() => localStorage.setItem('guitair.session', JSON.stringify({
    length: 'long', index: 1, seconds: 300, before: JSON.parse(localStorage.getItem('guitair.lessons')), at: Date.now() - 60000,
    blocks: [{ part: 'ready', kind: 'ready', minutes: 2 }, { part: 'new', kind: 'card', step: 'sit-and-tune', points: [0], minutes: 1 }, { part: 'end', kind: 'end', minutes: 0 }],
  })));
  await page.reload();
  await page.locator('.bp-top:visible [data-do=home]').click();
  await page.locator('[data-do=start]').click();
  const moving = page.locator('.ls-drawings figure.moving');
  ok(await moving.waitFor({ timeout: 5000 }).then(() => true, () => false) && (await page.locator('.ls-drawings figure').count()) === 1 && fetched.join() === '200 from the device',
    'Without a connection a pair of drawings is one drawing that moves: its movement comes from the device', `fetched: ${fetched.join(', ') || 'nothing'}`);
  ok(await page.locator('.ls-drawings figure.moving[data-phase=change]').waitFor({ timeout: 4000 }).then(() => true, () => false), 'And it moves');
  if (!process.env.OLD) fs.rmSync(old, { recursive: true });
  await context.close();
};
