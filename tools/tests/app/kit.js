// What every part of the app test needs: a small web server for the built app, a simulated Claude,
// and a page with a few helpers. Every part has its own, so the parts can run at the same time.
const fs = require('fs');
const http = require('http');
const path = require('path');
const { createRequire } = require('module');
const { pathToFileURL } = require('url');

const root = path.resolve(__dirname, '../../..');
// APP names the folder of another build, to test it before it is published.
const built = path.resolve(process.env.APP || path.join(root, 'docs/app'));
const library = JSON.parse(fs.readFileSync(path.join(root, 'app/src/data/library.json'), 'utf8'));
const DEFAULT_MODEL = /DEFAULT_MODEL = '([^']+)'/.exec(fs.readFileSync(path.join(root, 'app/src/lib/claude.ts'), 'utf8'))[1];
const KEY = 'test-key-123'; // not a real key
/** The ground of the page in the dark or the light look, as the browser names a colour. It is --bg in theme.css. */
const ground = (look) => {
  const names = (look === 'light' ? /\n:root\[data-look='light'\] \{([\s\S]*?)\n\}/ : /\n:root \{([\s\S]*?)\n\}/).exec(fs.readFileSync(path.join(root, 'app/src/music/theme.css'), 'utf8'))[1];
  const hex = /--bg:\s*#([0-9a-f]{6})/.exec(names)[1];
  return `rgb(${[0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;
};
/** Is something of brass among these colours and grounds? Brass is every colour called --accent... in theme.css, in either look, and the shine of a plate. */
const BRASS = [...fs.readFileSync(path.join(root, 'app/src/music/theme.css'), 'utf8').matchAll(/--accent[a-z-]*:\s*#([0-9a-f]{6})/g)]
  .map(([, hex]) => `rgb(${[0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`);
const brassy = (colours) => colours.some((one) => /gradient/.test(one) || BRASS.includes(one));
const shots = process.env.SHOTS || '';
const shotScale = Number(process.env.SHOTS_SCALE) || 1;

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };

/** Serves the built app. `use(folder)` puts another build in its place, as an update does. */
function serve() {
  const sockets = new Set();
  let folder = built;
  let gone = false;
  const server = http.createServer((request, response) => {
    if (gone) return request.socket.destroy();
    let file = path.join(folder, decodeURIComponent(new URL(request.url, 'http://x').pathname).replace(/^\/app(?=\/)/, ''));
    if (!file.startsWith(folder)) return response.writeHead(403).end();
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!fs.existsSync(file)) return response.writeHead(404).end('not found');
    response.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    fs.createReadStream(file).pipe(response);
  });
  server.on('connection', (socket) => { sockets.add(socket); socket.on('close', () => sockets.delete(socket)); });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => {
    resolve({
      url: `http://127.0.0.1:${server.address().port}/app/`,
      use: (other) => { folder = other; },
      stop: () => new Promise((done) => { for (const socket of sockets) socket.destroy(); server.close(done); }),
      /** The connection is gone, and comes back. */
      pause: () => { gone = true; for (const socket of sockets) socket.destroy(); },
      resume: () => { gone = false; },
    });
  }));
}

// ---------- the simulated Claude ----------

const note = (string, fret, beats, text = '') => ({ string, fret, beats, text });
// A made-up tune in 3/4. Bar 3 has two chords, bar 5 is marked unsure, bar 6 has half a beat too much,
// bar 7 uses a slash chord and bar 8 a chord the app has no box for.
const SHEET = {
  found: true, title: 'Test Waltz', artist: 'Nobody', key: 'G major', beats_per_bar: 3, beat_unit: 'quarter', tempo: 96, capo: 2, strum: 'D-DU-DU', has_tab: true,
  pickup: [note(3, 0, 1, 'Oh')],
  bars: [
    { chords: 'G', notes: [note(2, 0, 1, 'one'), note(2, 1, 1, 'two'), note(1, 0, 1, 'three')], why: '', unsure: false },
    { chords: '', notes: [note(1, 3, 2, 'long'), note(0, 0, 1)], why: '', unsure: false },
    { chords: 'C  D7', notes: [note(2, 1, 1, 'la'), note(2, 3, 1, 'la'), note(1, 2, 1, 'la')], why: '', unsure: false },
    { chords: 'G', notes: [note(1, 3, 3, 'home')], why: '', unsure: false },
    { chords: 'Em', notes: [note(2, 0, 1.5, 'slow'), note(3, 2, 0.5, 'and'), note(3, 0, 1, 'low')], why: 'smudged fret numbers', unsure: true },
    { chords: 'Am', notes: [note(3, 2, 1, 'a'), note(2, 1, 1, 'b'), note(2, 0, 1.5, 'c')], why: '', unsure: false },
    { chords: 'D/F#', notes: [note(2, 3, 1, 'x'), note(1, 2, 1, 'y'), note(2, 3, 1, 'z')], why: '', unsure: false },
    { chords: 'Gsus2', notes: [note(1, 3, 3, 'end')], why: '', unsure: false },
  ],
  remarks: 'The last line of the page was cut off.',
};
/** At the piano: `keys` sound together, and those in `held` are not struck again. */
const keys = (keys, beats, { held = '', fingers = '', text = '' } = {}) => ({ keys, held, beats, fingers, text });
const pianoBar = (chords, right, left, why = '') => ({ chords, right, left, why, unsure: !!why });
// A made-up waltz for two hands. The tie goes from bar 3 to bar 4, bar 5 is marked unsure, and in bar 6 the left hand has a beat too little.
const PIANO = {
  found: true, title: 'Test Waltz for Two Hands', composer: 'Nobody', key: 'G major', beats_per_bar: 3, beat_unit: 'quarter', tempo: 96,
  pickup_right: [keys('D5', 1, { fingers: '5', text: 'Oh' })], pickup_left: [],
  bars: [
    pianoBar('G', [keys('B4', 2, { text: 'one' }), keys('G4', 1, { text: 'two' })], [keys('G2', 1), keys('B2 D3', 1), keys('B2 D3', 1)]),
    pianoBar('D7', [keys('A4', 1, { fingers: '2' }), keys('C5', 1), keys('E5', 1)], [keys('F#2', 1), keys('C3 D3', 1), keys('C3 D3', 1)]),
    pianoBar('G', [keys('D5', 3)], [keys('G2', 1), keys('B2 D3', 1), keys('B2 D3', 1)]),
    pianoBar('A7', [keys('D5', 2, { held: 'D5' }), keys('C#5', 1)], [keys('A2', 1), keys('C#3 G3', 1), keys('C#3 G3', 1)]),
    pianoBar('D7', [keys('C5', 1.5), keys('B4', 0.5), keys('A4', 1)], [keys('D3', 1), keys('F#3 C4', 2)], 'smudged notes'),
    pianoBar('G', [keys('G4 B4', 3)], [keys('G2', 1), keys('D3', 1)]),
    pianoBar('D7', [keys('F#4', 1), keys('A4', 1), keys('C5', 1)], [keys('D3', 3)]),
    pianoBar('G', [keys('G4', 2)], [keys('G2 D3', 2)]),
  ],
  remarks: 'The last line of the page was cut off.',
};
const ANSWERS = {
  piano: PIANO,
  'piano-long': { ...PIANO, title: 'Long Waltz', bars: [...PIANO.bars, ...PIANO.bars] },
  ok: SHEET,
  chords: { ...SHEET, title: 'Chord Sheet Song', has_tab: false, pickup: [], beats_per_bar: 4, bars: ['G', 'C', 'D', 'G', 'Em', 'C', 'D7', 'G'].map((chords) => ({ chords, notes: [], why: '', unsure: false })), remarks: '' },
  // Printed notes without chord names, as in a book of melodies.
  melody: { ...SHEET, title: 'Melody Only', capo: 0, bars: SHEET.bars.map((bar) => ({ ...bar, chords: '' })), remarks: '' },
  // Many bars, as from several pages: a bar cut off at the edge (9), an empty one (15), a change of time (31 to 40) and a dozen unclear ones.
  long: {
    ...SHEET, title: 'Long Song', beats_per_bar: 4, pickup: [], remarks: '',
    bars: Array.from({ length: 64 }, (_, i) => ({
      chords: i % 2 ? 'C' : 'G',
      notes: i === 14 ? [] : Array.from({ length: i === 8 || i === 63 ? 3 : i >= 30 && i < 40 ? 6 : 4 }, () => note(2, 1, 1, 'la')),
      why: i >= 44 && i < 56 ? 'in shadow' : '',
      unsure: i >= 44 && i < 56,
    })),
  },
  'no-bars': { ...SHEET, bars: [] },
  'not-music': { ...SHEET, found: false, title: '', artist: '', key: '', pickup: [], bars: [], remarks: '', has_tab: false },
  blurred: { ...SHEET, found: false, title: '', artist: '', key: '', pickup: [], bars: [], remarks: 'Page 2 is too blurred to read.', has_tab: false },
};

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

/** A Claude that answers as it is told: set `messages` to what it should do next. `calls` holds what it was asked. */
function simulateClaude() {
  const claude = { models: 'ok', messages: 'ok', calls: [] };
  let release = () => {};
  let held = null;
  let after = 'ok';
  /** Makes Claude wait. `release(mode)` lets it answer. */
  claude.hold = () => {
    held = new Promise((resolve) => { release = resolve; });
    claude.messages = 'hold';
  };
  claude.release = (mode = 'ok') => { after = mode; release(); };
  /** The body of the last request to read a sheet, and the parts of its message. */
  claude.lastRead = () => {
    const call = claude.calls.filter((c) => c.path.startsWith('/v1/messages')).pop();
    const body = (call && call.body) || {};
    return { call, body, blocks: (body.messages && body.messages[0] && body.messages[0].content) || [] };
  };
  claude.answer = async (route) => {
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
        await held;
        mode = after;
      }
      if (mode === '401') return json(401, errorBody('authentication_error', 'invalid x-api-key'));
      if (mode === '529') return route.fulfill({ status: 529, headers: { ...CORS, 'content-type': 'application/json', 'retry-after-ms': '50' }, body: errorBody('overloaded_error', 'Overloaded') });
      if (mode === 'offline') return route.abort('internetdisconnected');
      const text = JSON.stringify(ANSWERS[mode] || SHEET);
      const sse =
        mode === 'refusal' ? stream('', 'refusal', DEFAULT_MODEL)
        : mode === 'max_tokens' ? stream(text.slice(0, 300), 'max_tokens', DEFAULT_MODEL)
        : mode === 'garbled' ? stream('{"found": "maybe"}', 'end_turn', DEFAULT_MODEL)
        : mode === 'odd-end' ? stream(text, 'stop_sequence', DEFAULT_MODEL)
        : mode === 'broken-off' ? `${stream(text, 'end_turn', DEFAULT_MODEL).split('event: content_block_stop')[0]}event: error\ndata: ${errorBody('overloaded_error', 'Overloaded')}\n\n`
        : stream(text, 'end_turn', body && body.model);
      return route.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'text/event-stream' }, body: sse }).catch(() => {});
    }
    return json(404, errorBody('not_found_error', 'no such route in the test'));
  };
  return claude;
}

// ---------- pages ----------

/** Opens what one part of the test needs. */
async function openPart(browser) {
  const site = await serve();
  const lines = [];
  const problems = [];
  let count = 0;
  let stopped = false;
  const ok = (condition, label, detail = '') => {
    count += 1;
    lines.push((condition ? 'ok   ' : 'FAIL ') + label + (condition || !detail ? '' : ' — ' + detail));
    if (!condition) problems.push(label + (detail ? ' — ' + detail : ''));
  };

  /** A fresh page with its own storage and its own Claude. `tablet` makes it a touch device whose file buttons can open a camera. */
  async function newPage({ tablet = false, ...options } = {}) {
    const claude = simulateClaude();
    const context = await browser.newContext({ viewport: { width: 1376, height: 1032 }, hasTouch: tablet, deviceScaleFactor: shotScale, acceptDownloads: true, serviceWorkers: 'block', ...options });
    await context.route('https://api.anthropic.com/**', claude.answer);
    // The browser of a tablet has this property, that of a computer does not.
    if (tablet) await context.addInitScript(() => Object.defineProperty(HTMLInputElement.prototype, 'capture', { value: '', writable: true, configurable: true }));
    await context.addInitScript(() => {
      window.__violations = [];
      document.addEventListener('securitypolicyviolation', (event) => window.__violations.push(`${event.violatedDirective}: ${event.blockedURI}`));
      // Counts the requests to keep the screen on that are in force. Like Safari, it says no until the player has tapped something.
      window.__screenOn = 0;
      let allowed = false;
      if (!navigator.wakeLock) Object.defineProperty(navigator, 'wakeLock', { value: {} });
      navigator.wakeLock.request = async () => {
        allowed = allowed || navigator.userActivation.isActive;
        if (!allowed) throw new DOMException('Not without a tap.', 'NotAllowedError');
        window.__screenOn += 1;
        return { release: async () => { window.__screenOn -= 1; } };
      };
    });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    // A failed request that the test caused on purpose shows up as a console error; anything else is a problem.
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) problems.push('console: ' + m.text()); });
    page.on('pageerror', (e) => problems.push('page error: ' + e.message));
    page.on('response', (r) => { if (r.url().startsWith(site.url) && r.status() >= 400) problems.push(`${r.status()} for ${r.url()}`); });

    /** Goes to a place by its button in the bar on top: home, road, songs or settings. `add` is reached through the songs. */
    const goTo = async (place) => {
      await page.locator(`.bp-top:visible [data-do=${place === 'add' ? 'songs' : place}]`).click();
      if (place === 'add') await page.locator('.bp-add').click();
    };
    return {
      context,
      page,
      claude,
      goTo,
      /** Opens the app, at the start or at another place. */
      open: async (place) => {
        await page.goto(site.url);
        await page.locator('.bp-top:visible').waitFor();
        if (place) await goTo(place);
      },
      shot: async (name) => { if (shots) await page.screenshot({ path: path.join(shots, name), scale: 'device' }); },
      seen: (text, timeout = 5000) => page.getByText(text, { exact: false }).first().waitFor({ state: 'visible', timeout }).then(() => true, () => false),
      /** What the mark at Songs says, or an empty text when there is none. */
      mark: async () => ((await page.locator('.bp-top:visible .bp-mark').count()) ? page.locator('.bp-top:visible .bp-mark').getAttribute('aria-label') : ''),
      waitForMark: (text) => page.locator(`.bp-top .bp-mark[aria-label="${text}"]`).first().waitFor({ timeout: 8000 }).then(() => true, () => false),
      /** Puts a key in the app, as if it was typed in Settings before. */
      useKey: async () => {
        await page.evaluate((key) => localStorage.setItem('guitair.apiKey', key), KEY);
        await page.reload();
        await page.locator('.bp-top:visible').waitFor();
      },
      /** What the page's content policy blocked. */
      violations: () => page.evaluate(() => window.__violations),
      /** Controls a screen reader could not name. */
      nameless: () => page.evaluate(() => [...document.querySelectorAll('button, input, select')].filter((el) => !(el.getAttribute('aria-label') || el.textContent.trim() || (el.labels && el.labels.length) || el.getAttribute('placeholder'))).length),
      /** What sticks out of the screen, cannot be tapped with a finger, or is too small to read from a stand. */
      layoutFaults: () => page.evaluate(() => {
        const faults = new Set();
        const name = (el) => `"${(el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 30)}"`;
        const inScroller = (el) => { for (let at = el.parentElement; at; at = at.parentElement) if (/auto|scroll/.test(getComputedStyle(at).overflowY)) return true; return false; };
        for (const el of document.querySelectorAll('button, label, input, select, h1, h2, p, li')) {
          const box = el.getBoundingClientRect();
          if (!box.width || el.closest('[hidden]') || getComputedStyle(el).visibility === 'hidden') continue;
          if (box.left < -1 || box.right > innerWidth + 1) faults.add(`${name(el)} sticks out at the side`);
          if (!inScroller(el) && (box.top < -1 || box.bottom > innerHeight + 1)) faults.add(`${name(el)} sticks out above or below`);
          if (el.closest('.bp-tools')?.getBoundingClientRect().right < box.right - 1) faults.add(`${name(el)} is cut off by its box`);
          if (el.matches('button') && !el.closest('svg')) {
            // The words themselves, not the box around them: a line too many hangs out of a button of fixed height. Signs may
            // reach over the edge, and words that are cut by a box of their own end where that box ends.
            const texts = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
            for (let text = texts.nextNode(); text; text = texts.nextNode()) {
              if (!text.data.trim() || text.parentElement.closest('svg')) continue;
              let cut = text.parentElement; while (cut !== el && getComputedStyle(cut).overflowY === 'visible') cut = cut.parentElement;
              const range = document.createRange(); range.selectNodeContents(text);
              const words = (cut === el ? range : cut).getBoundingClientRect();
              if (!words.width) continue; // hidden: only the sign is seen
              if (words.top < box.top - 1 || words.bottom > box.bottom + 1 || words.left < box.left - 1 || words.right > box.right + 1) { faults.add(`the words of ${name(el)} hang out of the button`); break; }
            }
          }
          if (el.matches('button, select, .file') && !el.closest('svg') && box.height < 55.5) faults.add(`${name(el)} is ${Math.round(box.height)} px high`);
          if (el.childNodes.length && [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(el).fontSize) < 20) faults.add(`${name(el)} is set in ${getComputedStyle(el).fontSize}`);
        }
        // The bar over a page of a session, and over a step to read, reaches across the page, and every part of it is seen.
        for (const way of document.querySelectorAll('nav.bp-way')) {
          if (!way.getClientRects().length) continue;
          const bar = way.querySelector('ol').getBoundingClientRect();
          if (bar.width < way.clientWidth - 100 || [...way.querySelectorAll('li i')].some((one) => one.getBoundingClientRect().width < 30)) faults.add(`the bar of the parts is ${Math.round(bar.width)} px wide`);
        }
        if (document.documentElement.scrollWidth > innerWidth) faults.add('the page scrolls sideways');
        return [...faults];
      }),
    };
  }

  const stop = async () => { if (!stopped) { stopped = true; await site.stop(); } };
  return { ok, newPage, site: { ...site, stop }, lines, problems, count: () => count, close: stop };
}

/** What the list of songs says about melodies: which songs have the sign, and whatever is wrong with it on the page. */
const signsIn = (page) => page.locator('.bp-list:visible').evaluate((list) => {
  const rows = [...list.querySelectorAll('[data-song]')].map((row) => ({ id: row.dataset.song, name: row.querySelector('b').getBoundingClientRect(), row: row.getBoundingClientRect(), signs: [...row.querySelectorAll('[aria-label="with melody"]')] }));
  const wrong = [];
  for (const { id, name, row, signs } of rows) {
    if (Math.abs(name.left - row.left - (rows[0].name.left - rows[0].row.left)) > 0.5) wrong.push(`${id}: its name does not stand in line with the others`);
    if (signs.length > 1) wrong.push(`${id}: ${signs.length} signs`);
    for (const sign of signs.map((one) => one.getBoundingClientRect())) if (sign.width < 12 || sign.height < 22 || sign.left < row.left - 0.5 || sign.right > name.left || sign.top < row.top || sign.bottom > row.bottom) wrong.push(`${id}: the sign is not in front of its name`);
  }
  return { all: rows.map(({ id }) => id), marked: rows.filter(({ signs }) => signs.length).map(({ id }) => id), wrong };
});

/** The questions about the ticks of "Place me again", by the name of their tile. The app's own files say what is right. */
let asked;
async function questionsOfTicks() {
  const app = path.resolve(__dirname, '../../../app');
  globalThis.window ??= { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
  const { runnerImport } = await import(pathToFileURL(createRequire(path.join(app, 'package.json')).resolve('vite')).href);
  const load = async (file) => (await runnerImport(path.join(app, 'src', file), { configFile: false, root: app, logLevel: 'error' })).module;
  const [{ TILES }, { pageOf }] = await Promise.all(['lessons/tiles.ts', 'lessons/thingPages.ts'].map(load));
  return new Map(Object.values(TILES).flat().filter(({ ask }) => ask).map(({ name, ask }) => [name, pageOf(ask)]));
}
/** After "Show my place" come quick questions about the new ticks. This answers all of them, right or with "I do not know yet", and gives back how many they were. */
async function answerTicks(page, knows = true) {
  asked ??= await questionsOfTicks();
  const ticks = page.locator('.bp-ticks');
  let n = 0;
  while (await ticks.count()) {
    const main = ticks.locator('[data-do=main]');
    if (await main.count()) await main.click();
    else {
      if (++n > 12) throw new Error('The questions about the ticks do not end');
      const { keys, boxes, right } = asked.get(/“(.+?)”/.exec(await ticks.locator('.bp-say').innerText())[1]);
      if (!knows) await ticks.locator('[data-do=side]').click();
      else if (boxes) await ticks.locator(`[data-box="${boxes[0]}"]`).click();
      else if (!keys?.right) await ticks.locator('.pl-answers button').filter({ hasText: new RegExp(`^${right}$`) }).click();
      else for (const key of keys.right) {
        // Low on the key, where no black one lies.
        const { x, y, width, height } = await ticks.locator(`[data-key="${key}"] rect`).first().boundingBox();
        await page.mouse.click(x + width / 2, y + height * 0.85);
      }
    }
    await page.clock.runFor(900);
  }
  return n;
}

/** Puts songs of one's own among those that the device keeps. The app reads them when it is opened again. */
const keepSongs = (page, songs) => page.evaluate((list) => new Promise((done, fail) => {
  const opening = indexedDB.open('guitair', 1);
  opening.onupgradeneeded = () => opening.result.createObjectStore('songs', { keyPath: 'id' });
  opening.onerror = fail;
  opening.onsuccess = () => {
    const work = opening.result.transaction('songs', 'readwrite');
    for (const song of list) work.objectStore('songs').put(song);
    work.oncomplete = () => { opening.result.close(); done(); };
  };
}), songs);

module.exports = { openPart, library, built, DEFAULT_MODEL, KEY, ground, brassy, signsIn, answerTicks, keepSongs };
