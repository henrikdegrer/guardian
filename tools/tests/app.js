// Checks the built app (docs/app) in Chromium. Claude is simulated: no request leaves this machine
// and no API key is needed.
// Build first (cd app && npm run build), then run from the repo root:  node tools/tests/app.js
// To keep screenshots for a look:  SHOTS=/some/folder node tools/tests/app.js   (add SHOTS_SCALE=2 for sharp ones)
const { chromium } = require('playwright');
const fs = require('fs');
const http = require('http');
const path = require('path');

const root = path.resolve(__dirname, '../..');
const docs = path.join(root, 'docs');
const library = JSON.parse(fs.readFileSync(path.join(root, 'app/src/data/library.json'), 'utf8'));
const DEFAULT_MODEL = /DEFAULT_MODEL = '([^']+)'/.exec(fs.readFileSync(path.join(root, 'app/src/lib/claude.ts'), 'utf8'))[1];
const shots = process.env.SHOTS || '';
const shotScale = Number(process.env.SHOTS_SCALE) || 1;
const KEY = 'test-key-123'; // not a real key

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };

function serve() {
  const sockets = new Set();
  const server = http.createServer((request, response) => {
    let file = path.join(docs, decodeURIComponent(new URL(request.url, 'http://x').pathname));
    if (!file.startsWith(docs)) return response.writeHead(403).end();
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!fs.existsSync(file)) return response.writeHead(404).end('not found');
    response.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    fs.createReadStream(file).pipe(response);
  });
  server.on('connection', (socket) => { sockets.add(socket); socket.on('close', () => sockets.delete(socket)); });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({
    url: `http://127.0.0.1:${server.address().port}/app/`,
    stop: () => new Promise((done) => { for (const socket of sockets) socket.destroy(); server.close(done); }),
  })));
}

// ---------- the simulated Claude ----------

const note = (string, fret, beats, text = '') => ({ string, fret, beats, text });
// A made-up tune in 3/4. Bar 3 has two chords, bar 5 is marked unsure, bar 6 has half a beat too much,
// bar 7 uses a slash chord and bar 8 a chord the app has no box for.
const SHEET = {
  found: true, title: 'Test Waltz', artist: 'Nobody', key: 'G major', beats_per_bar: 3, beat_unit: 'quarter', tempo: 96, capo: 2, strum: 'D-DU-DU', has_tab: true,
  pickup: [note(3, 0, 1, 'Oh')],
  bars: [
    { chords: 'G', notes: [note(2, 0, 1, 'one'), note(2, 1, 1, 'two'), note(1, 0, 1, 'three')], unsure: false, why: '' },
    { chords: '', notes: [note(1, 3, 2, 'long'), note(0, 0, 1)], unsure: false, why: '' },
    { chords: 'C  D7', notes: [note(2, 1, 1, 'la'), note(2, 3, 1, 'la'), note(1, 2, 1, 'la')], unsure: false, why: '' },
    { chords: 'G', notes: [note(1, 3, 3, 'home')], unsure: false, why: '' },
    { chords: 'Em', notes: [note(2, 0, 1.5, 'slow'), note(3, 2, 0.5, 'and'), note(3, 0, 1, 'low')], unsure: true, why: 'smudged fret numbers' },
    { chords: 'Am', notes: [note(3, 2, 1, 'a'), note(2, 1, 1, 'b'), note(2, 0, 1.5, 'c')], unsure: false, why: '' },
    { chords: 'D/F#', notes: [note(2, 3, 1, 'x'), note(1, 2, 1, 'y'), note(2, 3, 1, 'z')], unsure: false, why: '' },
    { chords: 'Gsus2', notes: [note(1, 3, 3, 'end')], unsure: false, why: '' },
  ],
  remarks: 'The last line of the page was cut off.',
};
const CHORDS_ONLY = { ...SHEET, title: 'Chord Sheet Song', has_tab: false, pickup: [], beats_per_bar: 4, bars: ['G', 'C', 'D', 'G', 'Em', 'C', 'D7', 'G'].map((chords) => ({ chords, notes: [], unsure: false, why: '' })), remarks: '' };
const NOT_MUSIC = { ...SHEET, found: false, title: '', artist: '', key: '', pickup: [], bars: [], remarks: '', has_tab: false };

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-expose-headers': '*' };
const errorBody = (type, message) => JSON.stringify({ type: 'error', error: { type, message }, request_id: 'req_test' });

function stream(text, stopReason, model) {
  const cut = Math.ceil(text.length / 3);
  const events = [
    { type: 'message_start', message: { id: 'msg_test', type: 'message', role: 'assistant', model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1834, output_tokens: 1 } } },
    { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } },
    ...[text.slice(0, cut), text.slice(cut, 2 * cut), text.slice(2 * cut)].filter(Boolean).map((part) => ({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: part } })),
    { type: 'content_block_stop', index: 0 },
    { type: 'message_delta', delta: { stop_reason: stopReason, stop_sequence: null }, usage: { output_tokens: 912 } },
    { type: 'message_stop' },
  ];
  return events.map((event) => `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`).join('');
}

const capable = (adaptive) => ({
  image_input: { supported: true }, pdf_input: { supported: true }, structured_outputs: { supported: true }, batch: { supported: true }, citations: { supported: true },
  code_execution: { supported: true }, thinking: { supported: true, types: { adaptive: { supported: adaptive }, enabled: { supported: !adaptive } } },
});
const MODELS = {
  data: [
    { type: 'model', id: DEFAULT_MODEL, display_name: 'The Default Model', created_at: '2026-01-01T00:00:00Z', max_input_tokens: 1000000, max_tokens: 128000, capabilities: capable(true) },
    { type: 'model', id: 'example-small-model', display_name: 'Example Small', created_at: '2026-01-01T00:00:00Z', max_input_tokens: 1000000, max_tokens: 64000, capabilities: capable(true) },
    { type: 'model', id: 'example-old-model', display_name: 'Example Old', created_at: '2024-01-01T00:00:00Z', max_input_tokens: 200000, max_tokens: 8000, capabilities: capable(false) },
  ],
  has_more: false, first_id: DEFAULT_MODEL, last_id: 'example-old-model',
};

/** What the simulated Claude does next, and what it was asked. */
const claude = { models: 'ok', messages: 'ok', calls: [], hold: null, after: 'ok' };

async function answer(route) {
  const request = route.request();
  const url = new URL(request.url());
  if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
  let body = null;
  try { body = request.postDataJSON(); } catch { body = null; }
  claude.calls.push({ method: request.method(), path: url.pathname + url.search, headers: request.headers(), body });
  const json = (status, text) => route.fulfill({ status, headers: { ...CORS, 'content-type': 'application/json' }, body: text });
  if (url.pathname === '/v1/models') {
    if (claude.models === '401') return json(401, errorBody('authentication_error', 'invalid x-api-key'));
    return json(200, JSON.stringify(MODELS));
  }
  if (url.pathname === '/v1/messages') {
    let mode = claude.messages;
    if (mode === 'hold') {
      await claude.hold;
      mode = claude.after;
    }
    if (mode === '401') return json(401, errorBody('authentication_error', 'invalid x-api-key'));
    if (mode === '529') return route.fulfill({ status: 529, headers: { ...CORS, 'content-type': 'application/json', 'retry-after-ms': '50' }, body: errorBody('overloaded_error', 'Overloaded') });
    if (mode === 'offline') return route.abort('internetdisconnected');
    const text = JSON.stringify(mode === 'chords' ? CHORDS_ONLY : mode === 'not-music' ? NOT_MUSIC : SHEET);
    const sse =
      mode === 'refusal' ? stream('', 'refusal', DEFAULT_MODEL)
      : mode === 'max_tokens' ? stream(text.slice(0, 300), 'max_tokens', DEFAULT_MODEL)
      : mode === 'garbled' ? stream('{"found": "maybe"}', 'end_turn', DEFAULT_MODEL)
      : stream(text, 'end_turn', body && body.model);
    return route.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'text/event-stream' }, body: sse }).catch(() => {});
  }
  return json(404, errorBody('not_found_error', 'no such route in the test'));
}

// ---------- the checks ----------

(async () => {
  const site = await serve();
  const browser = await chromium.launch();
  const problems = [];
  const ok = (condition, label, detail = '') => {
    console.log((condition ? 'ok   ' : 'FAIL ') + label + (condition || !detail ? '' : ' — ' + detail));
    if (!condition) problems.push(label + (detail ? ' — ' + detail : ''));
  };

  async function newPage(options = {}) {
    const context = await browser.newContext({ viewport: { width: 1376, height: 1032 }, deviceScaleFactor: shotScale, acceptDownloads: true, serviceWorkers: 'block', ...options });
    await context.route('https://api.anthropic.com/**', answer);
    await context.addInitScript(() => {
      window.__violations = [];
      document.addEventListener('securitypolicyviolation', (event) => window.__violations.push(`${event.violatedDirective}: ${event.blockedURI}`));
      // Counts how often the app asks to keep the screen on, and answers as a device that agrees.
      window.__screenOn = 0;
      if (!navigator.wakeLock) Object.defineProperty(navigator, 'wakeLock', { value: {} });
      navigator.wakeLock.request = async () => { window.__screenOn += 1; return { release: async () => { window.__screenOn -= 1; } }; };
    });
    const page = await context.newPage();
    // A failed request that the test caused on purpose shows up as a console error; anything else is a problem.
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) problems.push('console: ' + m.text()); });
    page.on('pageerror', (e) => problems.push('page error: ' + e.message));
    page.on('response', (r) => { if (r.url().startsWith(site.url) && r.status() >= 400) problems.push(`${r.status()} for ${r.url()}`); });
    return { context, page };
  }

  const { context, page } = await newPage();
  const shot = async (name) => { if (shots) await page.screenshot({ path: path.join(shots, name), scale: 'device' }); };
  const seen = (text, timeout = 5000) => page.getByText(text, { exact: false }).first().waitFor({ state: 'visible', timeout }).then(() => true, () => false);
  const status = () => page.locator('.song .status').innerText();
  const rail = (name) => page.locator('.rail').getByRole('button', { name });
  const openSong = async (shelf, title) => {
    await page.locator('.shelves').getByRole('button', { name: shelf, exact: true }).click();
    await page.locator('.song-item', { hasText: title }).first().click();
  };
  // Words under the notes must not run into each other, and nothing may stick out of its bar or the screen.
  const layoutFaults = () => page.evaluate(() => {
    const faults = [];
    const area = document.querySelector('.tab-rows');
    if (area) {
      const edge = area.getBoundingClientRect().right;
      for (const row of area.querySelectorAll('.tab-row')) {
        const words = [...row.querySelectorAll('.tab-word')].filter((w) => w.textContent).map((w) => w.getBoundingClientRect());
        for (let i = 1; i < words.length; i++) if (words[i].left < words[i - 1].right - 0.5) faults.push('words overlap');
        if (row.querySelector('.tab-staff').getBoundingClientRect().right > edge + 1) faults.push('row wider than the screen');
        for (const bar of row.querySelectorAll('.tab-bar')) {
          const box = bar.getBoundingClientRect();
          for (const column of bar.querySelectorAll('.tab-note')) {
            const r = column.getBoundingClientRect();
            if (r.left < box.left - 1 || r.right > box.right + 1) faults.push('note outside its bar');
          }
        }
      }
    }
    for (const bar of document.querySelectorAll('.chart-bar')) {
      if (bar.querySelector('.chart-chord').getBoundingClientRect().width > bar.getBoundingClientRect().width - 4) faults.push('chord name wider than its box');
    }
    if (document.documentElement.scrollWidth > window.innerWidth) faults.push('page scrolls sideways');
    return [...new Set(faults)];
  });

  // --- the songs ---
  await page.goto(site.url);
  await page.locator('.song h2').waitFor();
  await page.evaluate(() => document.fonts.ready);
  ok(await page.evaluate(() => document.fonts.check('16px Inter') && document.fonts.check('700 16px "Space Grotesk"')), 'The app’s own fonts load');
  ok((await page.locator('.wordmark').innerText()) === 'GuitAIr' && (await page.locator('.wordmark b').innerText()) === 'AI', 'The name shows as GuitAIr with AI set apart');
  ok((await page.evaluate(() => window.__screenOn)) === 1, 'The screen is kept on while a song is open');

  for (const [shelf, label] of [['mine', 'My songs'], ['xmas', 'Christmas'], ['famous', 'Famous']]) {
    await page.locator('.shelves').getByRole('button', { name: label, exact: true }).click();
    const want = library.songs.filter((s) => s.shelf === shelf).length;
    const got = await page.locator('.song-item:not(.add)').count();
    ok(got === want && want > 0, `${label} lists its ${want} songs`, `got ${got}`);
  }

  await openSong('Christmas', 'Jingle Bells');
  const jingle = library.songs.find((s) => s.title === 'Jingle Bells');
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

  // Sound: the count-in, then the notes light up one after another.
  for (let i = 0; i < 50; i++) await page.getByRole('button', { name: 'Faster' }).click();
  ok(/220 bpm/.test(await page.locator('.tempo').innerText()), 'The tempo goes up to 220');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  ok(/Count-in/.test(await status()), 'Play starts with a count-in');
  ok(await seen('Playing · bar 2 of'), 'The music moves on to bar 2');
  ok((await page.locator('.tab-cell.lit').count()) === 1 && (await page.locator('.tab-bar.here').count()) === 1, 'The note and the bar that sound are lit');
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  ok(/press play/.test(await status()) && (await page.locator('.tab-cell.lit').count()) === 0, 'Stop stops it');

  // Loop: the hard bars, round after round.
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
  await page.getByRole('button', { name: 'Loop' }).click();

  // Following the music: a late bar is scrolled into view while it plays.
  const long = [...library.songs].sort((a, b) => b.tab.length - a.tab.length)[0];
  await openSong(long.shelf === 'xmas' ? 'Christmas' : long.shelf === 'famous' ? 'Famous' : 'My songs', long.title);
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

  // A song with chords only: the chart, the shapes, and a picking pattern made from them.
  await openSong('Famous', 'Wonderwall');
  const wonder = library.songs.find((s) => s.title === 'Wonderwall');
  const names = new Set(wonder.chords.flatMap((bar) => bar.replace('*', '').split(' ').filter(Boolean)));
  ok((await page.locator('.chart-bar').count()) === wonder.chords.length, `A chord chart shows its ${wonder.chords.length} bars`);
  ok((await page.locator('.chord-box').count()) === names.size, `It shows the ${names.size} chord shapes it uses`);
  await shot('songs-chords.png');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  ok(await seen('Playing · bar 1 of'), 'The chords can be played');
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await page.locator('.song .segment').getByRole('button', { name: 'Picking', exact: true }).click();
  ok(await seen('A picking pattern made from the chords'), 'A chord chart also gives a picking pattern');
  ok((await page.locator('.tab-bar').count()) === wonder.chords.length, 'The pattern has one bar per bar of the chart');
  await shot('songs-picking.png');

  // Every song, with the list beside it and at full width.
  for (const wide of [false, true]) {
    const crowded = [];
    for (const [shelf, label] of [['mine', 'My songs'], ['xmas', 'Christmas'], ['famous', 'Famous']]) {
      for (const song of library.songs.filter((s) => s.shelf === shelf)) {
        if (wide) await page.getByRole('button', { name: 'Show the list' }).click();
        await openSong(label, song.title);
        if (wide) await page.getByRole('button', { name: 'Full width' }).click();
        const views = song.tab.length ? ['tab'] : ['chords', 'tab'];
        for (const view of views) {
          if (view === 'tab' && !song.tab.length) await page.locator('.song .segment button').nth(1).click();
          const faults = await layoutFaults();
          if (faults.length) crowded.push(`${song.title} (${view}: ${faults.join(', ')})`);
        }
        if (song.tab.length) {
          await page.locator('.song .segment').getByRole('button', { name: 'Chords', exact: true }).click();
          const faults = await layoutFaults();
          if (faults.length) crowded.push(`${song.title} (chords: ${faults.join(', ')})`);
        }
      }
    }
    ok(crowded.length === 0, `All ${library.songs.length} songs are readable ${wide ? 'at full width' : 'beside the list'}`, crowded.slice(0, 6).join('; '));
    if (wide) await page.getByRole('button', { name: 'Show the list' }).click();
    else { await page.getByRole('button', { name: 'Full width' }).click(); await shot('songs-wide.png'); }
  }

  // --- settings: the key ---
  await rail('Add a song').click();
  ok(await seen('One step first'), 'Without a key the Add a song screen says what is missing');
  ok((await page.evaluate(() => window.__screenOn)) === 0, 'Away from the songs the screen may dim again');
  ok(await page.getByRole('button', { name: 'Read with Claude' }).isDisabled(), 'Read is off until there is a key and a file');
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

  // --- add a song from a picture ---
  const picture = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 3000; canvas.height = 2000;
    const c = canvas.getContext('2d');
    c.fillStyle = '#fff'; c.fillRect(0, 0, 3000, 2000);
    c.fillStyle = '#000'; for (let i = 0; i < 6; i++) c.fillRect(100, 300 + i * 40, 2800, 3);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await rail('Add a song').click();
  await page.locator('.import input[type=file]').setInputFiles({ name: 'photo of a sheet.png', mimeType: 'image/png', buffer: Buffer.from(picture, 'base64') });
  ok(await seen('photo of a sheet.png · '), 'The chosen file is named, with its size');
  await page.getByPlaceholder('For example').fill('only the melody line');
  await shot('import-choose.png');
  claude.calls.length = 0;
  claude.messages = 'ok';
  await page.getByRole('button', { name: 'Read with Claude' }).click();
  ok(await seen('Here’s what Claude found'), 'Claude’s answer opens the review');
  const call = claude.calls.find((c) => c.path.startsWith('/v1/messages'));
  const sent = (call && call.body) || {};
  const blocks = (sent.messages && sent.messages[0] && sent.messages[0].content) || [];
  ok(call && call.method === 'POST' && call.path.split('?')[0] === '/v1/messages' && call.headers.authorization === `Bearer ${KEY}`, 'The read goes to the Messages API with the key', call && call.path);
  ok(call && /server-side-fallback-2026-07-01/.test(call.headers['anthropic-beta'] || '') && sent.fallbacks === 'default', 'The request allows a fallback if the model declines');
  ok(sent.model === DEFAULT_MODEL && sent.stream === true && sent.max_tokens === 64000, 'It asks the default model for a streamed answer');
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
  await page.locator('.song h2').waitFor();
  ok((await page.locator('.song h2').innerText()) === 'My Test Waltz', 'After a reload the song is still there, and the app opens where it was');
  ok(/132 bpm/.test(await page.locator('.tempo').innerText()), 'It kept the corrected tempo');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  ok(await seen('Playing · pickup') || await seen('Playing · bar 1 of 8'), 'The imported song plays');
  await page.getByRole('button', { name: 'Stop', exact: true }).click();

  // --- add a song from a PDF with chords only ---
  const pdf = Buffer.from('%PDF-1.4\n% a stand-in for a real file; the simulated Claude does not read it\n');
  await rail('Add a song').click();
  await page.locator('.import input[type=file]').setInputFiles({ name: 'chords.pdf', mimeType: 'application/pdf', buffer: pdf });
  ok(await seen('a one-page PDF costs least'), 'A PDF comes with a word about its size');
  claude.calls.length = 0;
  claude.messages = 'chords';
  await page.getByRole('button', { name: 'Read with Claude' }).click();
  ok(await seen('Chords only, so the app shows a picking pattern'), 'A chord sheet is reviewed as chords');
  const pdfBlock = ((claude.calls.find((c) => c.path.startsWith('/v1/messages')) || {}).body || { messages: [{ content: [{}] }] }).messages[0].content[0];
  ok(pdfBlock.type === 'document' && pdfBlock.source.media_type === 'application/pdf' && Buffer.from(pdfBlock.source.data, 'base64').equals(pdf), 'The PDF is sent whole and unchanged');
  ok((await page.locator('.preview .chart-bar').count()) === 8, 'Its chart has the eight bars');

  // The review waits while another screen is open.
  await rail('Songs').click();
  ok((await page.locator('.rail .badge.ready').count()) === 1, 'The menu shows that a song is waiting to be checked');
  await rail('Add a song').click();
  ok(await seen('Chord Sheet Song') || (await page.locator('.fields input').nth(0).inputValue()) === 'Chord Sheet Song', 'The review is still there after a look at another screen');
  await page.getByRole('button', { name: 'Discard' }).click();
  const backAtStart = await page.locator('.import h1', { hasText: 'Add a song from a PDF or photo' }).waitFor({ timeout: 4000 }).then(() => true, () => false);
  await page.locator('.rail .badge').waitFor({ state: 'detached', timeout: 2000 }).catch(() => {});
  ok(backAtStart && (await page.locator('.rail .badge').count()) === 0, 'Discard goes back to the start', `heading ${backAtStart}, marks ${await page.locator('.rail .badge').count()}`);

  // --- when a read goes wrong ---
  const tryRead = async (mode, expect, label) => {
    claude.messages = mode;
    await page.getByRole('button', { name: 'Read with Claude' }).click();
    ok(await seen(expect, 15000), label);
  };
  await tryRead('refusal', 'Claude declined to read this file', 'A declined read is reported as declined');
  await tryRead('max_tokens', 'too long to read in one go', 'An answer that was cut off is reported as too long');
  await tryRead('not-music', 'did not find sheet music', 'A page without music is reported');
  await tryRead('garbled', 'not in a form the app can use', 'An answer in the wrong form is reported');
  await tryRead('529', 'Claude is busy or had a problem', 'A busy Claude is reported');
  await tryRead('offline', 'Claude could not be reached', 'No connection is reported');
  await tryRead('401', 'Claude did not accept the API key', 'A rejected key is reported, with a way to Settings');
  ok(await page.locator('.notice.bad').getByRole('button', { name: 'Open Settings' }).isVisible(), 'The message offers Settings');
  ok((await page.locator('.fields').count()) === 0 && (await page.locator('.rail .badge').count()) === 0, 'A failed read leaves nothing to save');
  await shot('import-failed.png');

  // Stop, and a read that goes on in the background.
  let release;
  claude.hold = new Promise((resolve) => { release = resolve; });
  claude.messages = 'hold';
  await page.getByRole('button', { name: 'Read with Claude' }).click();
  ok(await seen('Claude is reading'), 'A read in progress says so');
  await rail('Songs').click();
  ok((await page.locator('.rail .badge.reading').count()) === 1, 'The menu shows that Claude is still reading');
  await rail('Add a song').click();
  ok(await seen('Claude is reading'), 'Coming back shows the read still going');
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  ok(await page.getByRole('button', { name: 'Read with Claude' }).isVisible() && (await page.locator('.notice.bad').count()) === 0, 'Stop ends the read without an error');
  release();

  claude.hold = new Promise((resolve) => { release = resolve; });
  await page.getByRole('button', { name: 'Read with Claude' }).click();
  await rail('Settings').click();
  claude.after = 'chords';
  release();
  await page.locator('.rail .badge.ready').waitFor({ timeout: 8000 }).catch(() => {});
  ok((await page.locator('.rail .badge.ready').count()) === 1, 'A read that finishes while another screen is open waits in the menu');
  await rail('Add a song').click();
  await page.getByRole('button', { name: 'Save to My songs' }).click();
  await page.locator('.songs').waitFor();
  ok((await page.locator('.song h2').innerText()) === 'Chord Sheet Song' && (await page.locator('.song-item .tag.mine').count()) === 2, 'The second song is saved next to the first');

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

  // --- no part of the page breaks its own rules, and every button has a name ---
  ok((await page.evaluate(() => window.__violations)).length === 0, 'Nothing was blocked by the page’s content policy', (await page.evaluate(() => window.__violations)).join(', '));
  for (const name of ['Songs', 'Add a song', 'Settings']) {
    await rail(name).click();
    const nameless = await page.evaluate(() => [...document.querySelectorAll('button, input, select')].filter((el) => !(el.getAttribute('aria-label') || el.textContent.trim() || (el.labels && el.labels.length) || el.getAttribute('placeholder'))).length);
    ok(nameless === 0, `Every control on ${name} has a name`, `${nameless} without`);
  }
  ok(claude.calls.every((c) => !JSON.stringify(c.body || '').includes(KEY)), 'The key is never put in the body of a request');

  // --- a narrow window ---
  await page.setViewportSize({ width: 700, height: 900 });
  await rail('Songs').click();
  await openSong('Christmas', 'Silent Night');
  const narrow = await page.evaluate(() => ({ sideways: document.documentElement.scrollWidth > window.innerWidth, menuAtBottom: document.querySelector('.rail').getBoundingClientRect().top > window.innerHeight / 2 }));
  ok(!narrow.sideways && narrow.menuAtBottom && (await layoutFaults()).length === 0, 'In a narrow window the menu moves to the bottom and the tab still fits', (await layoutFaults()).join(', '));
  await shot('narrow.png');
  await page.setViewportSize({ width: 1032, height: 1376 });
  ok((await layoutFaults()).length === 0, 'The tab fits with the iPad upright', (await layoutFaults()).join(', '));
  await shot('portrait.png');
  await context.close();

  // --- without a connection ---
  const offline = await newPage({ serviceWorkers: 'allow' });
  await offline.page.goto(site.url);
  await offline.page.locator('.song h2').waitFor();
  const stored = await offline.page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    for (let i = 0; i < 100; i++) {
      const names = (await caches.keys()).filter((name) => name.startsWith('guitair-'));
      if (names.length === 1 && navigator.serviceWorker.controller) return (await (await caches.open(names[0])).keys()).length;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    return 0;
  });
  ok(stored >= 8, 'The app stores its files on the device after the first visit', `${stored} files`);
  await site.stop();
  await offline.page.reload();
  await offline.page.locator('.song h2').waitFor({ timeout: 10000 }).catch(() => {});
  ok((await offline.page.locator('.song h2').count()) === 1, 'With the server gone, the app still opens');
  await offline.page.evaluate(() => document.fonts.ready);
  ok(await offline.page.evaluate(() => document.fonts.check('16px Inter')), 'Its fonts come from the device too');
  await offline.page.getByRole('button', { name: 'Play', exact: true }).click();
  ok(await offline.page.getByText('Playing · ', { exact: false }).first().waitFor({ timeout: 8000 }).then(() => true, () => false), 'Songs play without a connection');
  await offline.context.close();

  console.log(problems.length ? '\nPROBLEMS:\n' + problems.join('\n') : '\nno problems');
  await browser.close();
  process.exit(problems.length ? 1 : 0);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
