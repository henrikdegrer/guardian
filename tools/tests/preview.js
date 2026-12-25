// Checks that a preview made by tools/preview.mjs and the real app leave each other alone when both stand on one site,
// as they do on GitHub Pages: neither reads, changes or clears what the other has stored, and each still opens without
// a connection after the other was used.
//
//   NODE_PATH=$(npm root -g) [APP=<build of the real app>] [PREVIEW=<the preview>] [SHOTS=<folder>] node tools/tests/preview.js
const fs = require('fs');
const http = require('http');
const path = require('path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '../..');
const folders = { '/guardian/app/': path.resolve(process.env.APP || path.join(root, 'docs/app')), '/guardian/preview/': path.resolve(process.env.PREVIEW || path.join(root, 'docs/preview')) };
const shots = process.env.SHOTS || '';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
const REAL = 'guitair';
const OWN = 'musicai-preview';

function serve() {
  const sockets = new Set();
  let gone = false;
  const server = http.createServer((request, response) => {
    if (gone) return request.socket.destroy();
    const url = decodeURIComponent(new URL(request.url, 'http://x').pathname);
    const start = Object.keys(folders).find((name) => url.startsWith(name));
    if (!start) return response.writeHead(404).end('not found');
    let file = path.join(folders[start], url.slice(start.length));
    if (!file.startsWith(folders[start])) return response.writeHead(403).end();
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!fs.existsSync(file)) return response.writeHead(404).end('not found');
    response.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    fs.createReadStream(file).pipe(response);
  });
  server.on('connection', (socket) => { sockets.add(socket); socket.on('close', () => sockets.delete(socket)); });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({
    url: `http://127.0.0.1:${server.address().port}`,
    pause: () => { gone = true; for (const socket of sockets) socket.destroy(); },
    resume: () => { gone = false; },
    stop: () => new Promise((done) => { for (const socket of sockets) socket.destroy(); server.close(done); }),
  })));
}

/** Everything a page of this site can see in the browser's stores, sorted, as one text for each name. */
const stored = (page) => page.evaluate(async () => {
  const out = {};
  for (const key of Object.keys(localStorage).sort()) out[`local ${key}`] = localStorage.getItem(key);
  for (const { name } of (await indexedDB.databases()).sort((a, b) => a.name.localeCompare(b.name))) {
    out[`database ${name}`] = await new Promise((resolve, reject) => {
      const request = indexedDB.open(name);
      request.onerror = () => reject(request.error);
      request.onsuccess = async () => {
        const db = request.result;
        const tables = {};
        for (const table of [...db.objectStoreNames]) tables[table] = await new Promise((done) => { const all = db.transaction(table).objectStore(table).getAll(); all.onsuccess = () => done(all.result); });
        db.close();
        resolve(JSON.stringify(tables));
      };
    });
  }
  for (const name of (await caches.keys()).sort()) out[`cache ${name}`] = (await (await caches.open(name)).keys()).map((request) => new URL(request.url).pathname).sort().join(' ');
  return out;
});
const only = (all, name) => Object.fromEntries(Object.entries(all).filter(([key]) => key.split(' ')[1].startsWith(name)));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

(async () => {
  const lines = [];
  const problems = [];
  const ok = (fine, what, more = '') => { lines.push(`${fine ? 'ok  ' : 'FAIL'} ${what}${fine || !more ? '' : ` — ${more}`}`); if (!fine) problems.push(what); };
  const site = await serve();
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1376, height: 940 }, hasTouch: true });
  const said = [];
  const open = async (folder) => {
    const page = await context.newPage();
    page.on('console', (message) => { if (message.type() === 'error') said.push(`${folder} ${message.text()}`); });
    page.on('pageerror', (error) => said.push(`${folder} ${error.message}`));
    await page.goto(site.url + folder);
    await page.locator('.bp-top:visible').first().waitFor();
    return page;
  };
  const until = async (test, seconds = 20) => { for (let i = 0; i < seconds * 5; i += 1) { if (await test()) return true; await new Promise((done) => setTimeout(done, 200)); } return false; };
  /** The files for use without a connection are all stored. */
  const whole = (page, name, folder) => {
    // The service worker of a build names its files; they and the page itself must all be in its store.
    const files = JSON.parse(/const FILES = (\[[^\]]*\]);/.exec(fs.readFileSync(path.join(folders[folder], 'sw.js'), 'utf8'))[1]);
    return until(async () => {
      const list = Object.entries(await stored(page)).find(([key]) => key.startsWith(`cache ${name}-`));
      const there = list ? list[1].split(' ') : [];
      return there.length === files.length + 1 && files.every((file) => there.includes(folder + file));
    });
  };
  const finish = async () => {
    await browser.close();
    await site.stop();
    console.log(lines.join('\n'));
    console.log(problems.length ? `\nPROBLEMS:\n${problems.map((line) => `  ${line}`).join('\n')}` : '\npreview: no problems');
    process.exit(problems.length ? 1 : 0);
  };
  const shot = async (page, name) => { if (shots) { fs.mkdirSync(shots, { recursive: true }); await page.evaluate(() => document.fonts.ready); await page.screenshot({ path: path.join(shots, name) }); } };

  // --- the real app, used a little: a session begun, the piano, the light look and five sessions a week chosen, a key, a song of one's own ---
  const real = await open('/guardian/app/');
  await real.evaluate(() => { localStorage.setItem('guitair.look', 'light'); localStorage.setItem('guitair.instrument', 'piano'); localStorage.setItem('guitair.apiKey', 'not-a-real-key'); localStorage.setItem('guitair.goal', '5'); });
  await real.evaluate(() => new Promise((done, fail) => {
    const request = indexedDB.open('guitair', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('songs', { keyPath: 'id' });
    request.onerror = fail;
    request.onsuccess = () => { const work = request.result.transaction('songs', 'readwrite'); work.objectStore('songs').put({ id: 'my-1', title: 'A song of my own' }); work.oncomplete = () => { request.result.close(); done(); }; };
  }));
  await real.locator('[data-do=new]').click();
  await real.locator('[data-do=leave]').first().waitFor();
  ok(await whole(real, REAL, '/guardian/app/'), 'The real app has stored its files for use without a connection');
  const before = only(await stored(real), REAL);
  ok(Object.keys(before).some((key) => key === 'local guitair.lessons') && /A song of my own/.test(before['database guitair'] || ''), 'It holds a practice record and a song', Object.keys(before).join(', '));

  // --- the preview beside it ---
  const preview = await open('/guardian/preview/');
  const first = (await preview.locator('.bp-place:visible').first().innerText()).replace(/\s+/g, ' ');
  ok(/Where do you begin\?/.test(first) && /a pick and a tuner/.test(first), 'The preview starts as a new player on the guitar: it does not see what was chosen in the real app', first.slice(0, 120));
  ok((await preview.evaluate(() => document.documentElement.dataset.look)) !== 'light', 'It does not take the look that was chosen there either');
  ok((await preview.title()) === 'MusicAI preview' && (await preview.evaluate(() => getComputedStyle(document.querySelector('.wordmark'), '::after').content)) === '"preview"', 'Its name says that it is a preview, in the tab and beside the name');
  await shot(preview, 'preview-first.png');
  if (problems.length) return finish(); // it is not a separate app, so there is nothing more to learn by using it
  // It is used: a place is looked for, a song is played, the look is changed, a key is typed.
  const next = async (what) => { await preview.locator(what).first().click(); await preview.waitForTimeout(700); }; // a tap right after a change of page is not taken
  await next('[data-do=plays]:visible');
  await next('main:visible [data-tile]:enabled');
  await next('main:visible [data-do=show]');
  await next('main:visible [data-do=use]');
  await preview.reload();
  await preview.locator('.bp-top:visible').first().waitFor();
  await preview.locator('[data-do=songs]:visible').click();
  await preview.locator('.bp-list [data-song]').first().waitFor();
  await preview.evaluate(() => document.querySelector('.bp-list [data-song]').click());
  await preview.locator('.bp-stage').waitFor();
  await shot(preview, 'preview-song.png');
  await preview.locator('.bp-desk [data-do=play]').click();
  await preview.waitForTimeout(1500);
  ok(await preview.locator('.bp-stage.on').count() === 1, 'A song plays in the preview');
  await preview.locator('.bp-stage').click({ position: { x: 500, y: 300 } });
  await preview.waitForTimeout(500);
  await preview.locator('[data-do=leave]:visible').first().click();
  await preview.locator('.bp-list:visible').waitFor();
  await preview.waitForTimeout(700); // a tap that follows a change of page at once is not taken, as with a finger that is still down
  await preview.locator('[data-do=settings]:visible').click();
  await preview.locator('.settings').waitFor();
  const goal = preview.locator('.settings .choice[aria-label="Sessions a week, guitar"] button');
  const chosen = await goal.filter({ has: preview.locator('xpath=self::*[@aria-pressed="true"]') }).innerText();
  await goal.filter({ hasText: '2' }).click();
  await preview.getByRole('button', { name: 'Light', exact: true }).click();
  await preview.waitForTimeout(300);
  ok((await preview.evaluate(() => document.documentElement.dataset.look)) === 'light', 'The look can be changed in the preview');
  await shot(preview, 'preview-settings-light.png');
  ok(await whole(preview, OWN, '/guardian/preview/'), 'The preview has stored its files for use without a connection');

  const after = await stored(preview);
  ok(same(only(after, REAL), before), 'Nothing of the real app was changed by using the preview', Object.keys(before).filter((key) => only(after, REAL)[key] !== before[key]).join(', '));
  const mine = only(after, OWN);
  ok(chosen === '3' && mine['local musicai-preview.goal'] === '2' && after['local guitair.goal'] === '5', 'The sessions of a week are a number of its own', JSON.stringify([chosen, mine['local musicai-preview.goal'], after['local guitair.goal']]));
  ok(Object.keys(mine).some((key) => key.startsWith('local musicai-preview.lessons')) && mine['local musicai-preview.look'] === 'light' && 'database musicai-preview' in mine, 'What the preview stores has names of its own', Object.keys(mine).join(', '));
  ok(Object.keys(after).every((key) => key in mine || key in before), 'Nothing is stored under any other name', Object.keys(after).filter((key) => !(key in mine) && !(key in before)).join(', '));

  // --- each clears only its own old files: the service workers are started afresh, which is when they tidy up ---
  for (const [page, name] of [[real, 'the real app'], [preview, 'the preview']]) {
    await page.evaluate(async () => { const kept = await navigator.serviceWorker.getRegistration(); await kept.unregister(); });
    await page.reload();
    await page.locator('.bp-top:visible').first().waitFor();
    await page.evaluate(() => navigator.serviceWorker.ready);
    await until(() => page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.active && !!navigator.serviceWorker.controller), 10);
    const now = await stored(page);
    ok(same(only(now, REAL), before) && same(only(now, OWN), only(await stored(preview), OWN)) && Object.keys(only(now, OWN)).some((key) => key.startsWith('cache ')), `When ${name} starts its service worker afresh, the files of the other stay`, Object.keys(now).filter((key) => key.startsWith('cache ')).join(', '));
  }

  // --- without a connection both still open, each as itself ---
  site.pause();
  await preview.reload();
  await preview.locator('.bp-top:visible').first().waitFor({ timeout: 15000 });
  ok((await preview.title()) === 'MusicAI preview' && (await preview.evaluate(() => document.documentElement.dataset.look)) === 'light' && (await preview.evaluate(() => document.fonts.ready.then(() => document.fonts.check('700 40px "Literata Variable"') || document.fonts.check('700 40px Literata')))), 'Without a connection the preview opens, in its look and with its letters');
  await shot(preview, 'preview-offline-light.png');
  await real.reload();
  await real.locator('.bp-top:visible').first().waitFor({ timeout: 15000 });
  ok((await real.title()) === 'MusicAI' && (await real.evaluate(() => document.documentElement.dataset.look)) === 'light' && (await real.evaluate(() => getComputedStyle(document.querySelector('.wordmark'), '::after').content)) !== '"preview"', 'Without a connection the real app opens as itself');
  site.resume();
  ok(same(only(await stored(real), REAL), before), 'At the end the real app holds exactly what it held at the start');
  ok(!said.filter((line) => !/Failed to load resource|net::ERR/.test(line)).length, 'Neither page reported an error', said.join(' | '));

  return finish();
})().catch((error) => { console.error(String(error.message || error).split('\n').slice(0, 4).join('\n')); process.exit(1); });
