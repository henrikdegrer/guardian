// Walks through the drafts like a player and reports what does not work or does not fit.
//   node app/drafts/check.cjs [a b c] [--size 1376x1032] [--pictures <folder>] [--look light] [--only guitar|piano]
// Needs the built drafts in docs/drafts. The names it looks for are in README.md, "Names for the check".
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');

const args = process.argv.slice(2);
const option = (name, otherwise) => { const i = args.indexOf(`--${name}`); return i < 0 ? otherwise : args.splice(i, 2)[1]; };
const root = option('root', path.join(__dirname, '../../docs/drafts'));
const pictures = option('pictures', null);
const look = option('look', 'dark');
const only = option('only', null);
const [width, height] = option('size', '1376x1032').split('x').map(Number);
const drafts = args.length ? args : ['a', 'b', 'c'];

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = http.createServer((q, r) => {
  let file = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (file.endsWith('/')) file += 'index.html';
  fs.readFile(file, (error, data) => { if (error) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' }); r.end(data); } });
});

/** Runs in the page: what sticks out, is covered, is cut off or is too small. */
function inspect() {
  const found = [];
  const app = document.querySelector('.draft-app');
  // A full screen also covers the grey strip above the app.
  const area = (app.querySelector('[data-full]') ?? app).getBoundingClientRect();
  const name = (el) => `<${el.tagName.toLowerCase()}${el.dataset?.do ? ` data-do=${el.dataset.do}` : ''}> "${(el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)}"`;
  const doc = document.scrollingElement;
  if (doc.scrollWidth > innerWidth + 1 || doc.scrollHeight > innerHeight + 1) found.push(`the page scrolls: ${doc.scrollWidth}x${doc.scrollHeight} in ${innerWidth}x${innerHeight}`);
  const shown = (el) => { const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && Number(s.opacity) > 0.01 && el.checkVisibility({ opacityProperty: true, visibilityProperty: true }); };
  /** The part of an element that its scrolling or clipping parents leave visible. */
  const visible = (el) => {
    let r = el.getBoundingClientRect(); let box = { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    for (let p = el.parentElement; p; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (/(auto|scroll|hidden|clip)/.test(s.overflow + s.overflowX + s.overflowY)) { const c = p.getBoundingClientRect(); box = { left: Math.max(box.left, c.left), top: Math.max(box.top, c.top), right: Math.min(box.right, c.right), bottom: Math.min(box.bottom, c.bottom) }; }
    }
    return box.right - box.left > 1 && box.bottom - box.top > 1 ? box : null;
  };
  const inList = (el) => { for (let p = el.parentElement; p && p !== app; p = p.parentElement) if (/(auto|scroll)/.test(getComputedStyle(p).overflowY + getComputedStyle(p).overflowX) && (p.scrollHeight > p.clientHeight + 1 || p.scrollWidth > p.clientWidth + 1)) return true; return false; };

  for (const el of app.querySelectorAll('button, a[href], input, select')) {
    if (!shown(el)) continue;
    const r = el.getBoundingClientRect(); const seen = visible(el);
    if (!seen) { if (!inList(el)) found.push(`out of sight: ${name(el)}`); continue; }
    if (!inList(el) && (r.left < area.left - 1 || r.right > area.right + 1 || r.top < area.top - 1 || r.bottom > area.bottom + 1)) found.push(`sticks out of the screen: ${name(el)}`);
    if (!el.closest('.barmap') && (r.width < 44 || r.height < 44)) found.push(`small to hit (${Math.round(r.width)}x${Math.round(r.height)}): ${name(el)}`);
    if (seen.right - seen.left > 20 && seen.bottom - seen.top > 20 && !el.disabled) {
      const hit = document.elementFromPoint((seen.left + seen.right) / 2, (seen.top + seen.bottom) / 2);
      if (hit && !el.contains(hit) && !hit.contains(el)) found.push(`covered by ${name(hit).slice(0, 60)}: ${name(el)}`);
    }
  }
  const texts = [];
  for (const el of app.querySelectorAll('*')) {
    if (el.closest('svg') || el.closest('.staves') || !shown(el)) continue;
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!own) continue;
    const s = getComputedStyle(el); const size = parseFloat(s.fontSize);
    if (size < 14) found.push(`small letters (${size}): ${name(el)}`);
    if (/(hidden|clip)/.test(s.overflowX) && el.scrollWidth > el.clientWidth + 1) found.push(`cut off: ${name(el)}`);
    if (visible(el)) texts.push(el);
  }
  // Words that lie on top of other words.
  const boxOf = (el) => { const range = document.createRange(); range.selectNodeContents(el); return range.getBoundingClientRect(); };
  const boxes = texts.map((el) => ({ el, r: boxOf(el) })).filter((x) => x.r.width && x.r.height);
  for (let i = 0; i < boxes.length; i++) for (let k = i + 1; k < boxes.length; k++) {
    const a = boxes[i], b = boxes[k];
    if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
    const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
    if (w > 3 && h > 5 && !inList(a.el) && !inList(b.el)) found.push(`on top of each other: ${name(a.el)} and ${name(b.el)}`);
  }
  return [...new Set(found)];
}

/** Runs in the page: how large the music is. */
function music() {
  const app = document.querySelector('.draft-app').getBoundingClientRect();
  const box = [...document.querySelectorAll('.draft-app .page, .draft-app .line')].filter((el) => el.checkVisibility()).map((el) => el.getBoundingClientRect()).sort((a, b) => b.width * b.height - a.width * a.height)[0];
  if (!box) return null;
  const out = { share: Math.round((100 * box.width * box.height) / (app.width * app.height)), box: `${Math.round(box.width)}x${Math.round(box.height)}` };
  const strings = [...document.querySelectorAll('.tab .string')].map((el) => el.getBoundingClientRect().top).sort((a, b) => a - b);
  const gaps = strings.slice(1).map((y, i) => y - strings[i]).filter((d) => d > 4);
  if (gaps.length) { out.strings = `${Math.min(...gaps).toFixed(0)} px between strings`; const digit = document.querySelector('.tab .fret'); if (digit) out.digits = `${(parseFloat(getComputedStyle(digit).fontSize) * (digit.getBoundingClientRect().height ? 1 : 1)).toFixed(0)} px digits`; }
  const staff = document.querySelector('.staves .abcjs-staff');
  if (staff) out.staff = `staff ${staff.getBoundingClientRect().height.toFixed(0)} px high`;
  const chord = document.querySelector('.chart .chordbig');
  if (chord) out.chords = `chord names ${parseFloat(chord.getAttribute('font-size') || getComputedStyle(chord).fontSize).toFixed(0)} px`;
  const seen = new Set([...document.querySelectorAll('.draft-app .bar, .draft-app .staffbar')].filter((el) => { const r = el.getBoundingClientRect(); return r.width > 20 && r.right > box.left + 20 && r.left < box.right - 20 && r.bottom > box.top + 20 && r.top < box.bottom - 20; }));
  out.bars = seen.size;
  return out;
}

async function walk(browser, draft, instrument) {
  const tag = `${draft.toUpperCase()} ${instrument}`;
  const problems = []; const notes = [];
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true });
  await page.addInitScript((wanted) => {
    localStorage.setItem('musicai-drafts.look', wanted);
    // Listens to what reaches the speaker.
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (to, ...rest) {
      if (to instanceof AudioDestinationNode) {
        const ctx = this.context;
        if (!ctx.meter) { ctx.meter = ctx.createAnalyser(); ctx.meter.fftSize = 8192; window.meter = ctx.meter; }
        connect.call(this, ctx.meter);
      }
      return connect.call(this, to, ...rest);
    };
  }, look);
  page.on('pageerror', (e) => problems.push(`error in the page: ${e.message.slice(0, 200)}`));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`error in the console: ${m.text().slice(0, 200)}`); });
  const seen = new Set();
  const see = async (name) => {
    await page.waitForTimeout(450);
    for (const f of await page.evaluate(inspect)) if (!seen.has(f)) { seen.add(f); problems.push(`${name}: ${f}`); }
    if (pictures) await page.screenshot({ path: path.join(pictures, `${draft}-${instrument}-${name}.png`) });
  };
  const it = (what) => page.locator(`.draft-app [data-do~="${what}"]:visible`).first();
  const press = async (what, where) => {
    try { await it(what).click({ timeout: 2500 }); return true; } catch { problems.push(`${where}: no button "${what}" that can be pressed`); return false; }
  };
  const now = () => page.evaluate(() => document.querySelector('.draft-app [data-now]')?.dataset.now ?? null);
  const loudness = async () => {
    let most = 0;
    for (let i = 0; i < 12; i++) {
      most = Math.max(most, await page.evaluate(() => { if (!window.meter) return 0; const d = new Float32Array(window.meter.fftSize); window.meter.getFloatTimeDomainData(d); return Math.sqrt(d.reduce((s, x) => s + x * x, 0) / d.length); }));
      await page.waitForTimeout(60);
    }
    return most;
  };
  const playing = () => page.evaluate(() => !!document.querySelector('.draft-app [data-playing="true"]'));
  /** Plays, looks, taps the music to pause. */
  const playHere = async (name, short) => {
    // In a practice that goes on by itself the music may start without a tap, after a rest.
    await page.waitForFunction(() => { const b = document.querySelector('.draft-app [data-do~="play"]'); return (b && b.checkVisibility()) || document.querySelector('.draft-app [data-playing="true"]'); }, null, { timeout: 12000 }).catch(() => {});
    if (!(await playing()) && !(await press('play', name))) return;
    await page.waitForTimeout(500);
    if (!short) await see(`${name}-1-counting`);
    if (!(await playing())) problems.push(`${name}: play does not start the music (no data-playing="true")`);
    // The count-in lasts one bar or more. After it, three seconds of music.
    await page.waitForFunction(() => !document.querySelector('.draft-app .count-in'), null, { timeout: 12000 }).catch(() => problems.push(`${name}: the count-in does not end`));
    await page.waitForTimeout(3000);
    const loud = await loudness();
    if (loud < 0.004) problems.push(`${name}: no sound (${loud.toFixed(4)})`);
    await see(`${name}-2-playing`);
    notes.push(`${name} playing: ${JSON.stringify(await page.evaluate(music))}`);
    const box = await page.locator('.draft-app .page:visible, .draft-app .line:visible').first().boundingBox();
    if (!box) { problems.push(`${name}: no music in view while playing`); return; }
    await page.touchscreen.tap(box.x + box.width * 0.5, box.y + box.height * 0.45);
    await page.waitForTimeout(300);
    if (await playing()) { problems.push(`${name}: a tap on the music does not pause it`); await press('play', name); }
    if (!short) { await see(`${name}-3-paused`); notes.push(`${name} paused: ${JSON.stringify(await page.evaluate(music))}`); }
  };

  await page.goto(`${base}${draft}.html`);
  await page.waitForTimeout(600);
  await press(instrument, 'home');
  await see('home');

  // The guided session from start to end.
  if (await press('start', 'home')) {
    for (const kind of ['ready', 'new', 'drill', 'hard', 'song', 'fun']) {
      await page.waitForTimeout(350);
      const at = await now();
      if (at !== kind) { problems.push(`session: expected the part "${kind}", found "${at}"`); if (at === null) break; }
      if (['drill', 'hard', 'song', 'fun'].includes(kind)) { await see(`session-${kind}-0`); await playHere(`session-${kind}`, kind !== 'song'); } else await see(`session-${kind}`);
      if (!(await press('next', `session-${kind}`))) break;
    }
    await page.waitForTimeout(350);
    if ((await now()) !== 'over') problems.push(`session: after the last part expected data-now="over", found "${await now()}"`);
    await see('session-over');
    await press('leave', 'session-over');
  }
  // Leaving halfway.
  await page.waitForTimeout(300);
  if (await it('start').isVisible().catch(() => false)) {
    await press('start', 'home again'); await page.waitForTimeout(300); await press('leave', 'session');
    await page.waitForTimeout(300);
    if (await now()) problems.push('session: "leave" does not close the session');
  } else problems.push('home: "start" is not there after the session');

  // The songs.
  if (await press('songs', 'home')) {
    await see('songs');
    const count = await page.locator('.draft-app [data-song]').count();
    if (count < 60) problems.push(`songs: only ${count} songs can be found`);
    const wanted = instrument === 'guitar' ? ['ag', 'hr'] : ['silent', 'hr'];
    for (const id of wanted) {
      const row = page.locator(`.draft-app [data-song="${id}"]`).first();
      try { await row.scrollIntoViewIfNeeded({ timeout: 1500 }); await row.click({ timeout: 2500 }); } catch { problems.push(`songs: the song ${id} cannot be opened`); continue; }
      await see(`song-${id}-0`);
      await playHere(`song-${id}`, false);
      // The full screen of the notes, where a draft has one: it fills the screen, stands still and leads back.
      if (await it('full').isVisible().catch(() => false)) {
        await press('full', `song-${id}`);
        await see(`song-${id}-4-full`);
        notes.push(`song-${id} full screen: ${JSON.stringify(await page.evaluate(music))}`);
        if (await page.evaluate(() => { const r = document.querySelector('[data-playing]')?.getBoundingClientRect(); return !r || r.width < innerWidth || r.height < innerHeight; })) problems.push(`song-${id}: the full screen does not fill the screen`);
        await page.touchscreen.tap(width * 0.8, height * 0.4);
        await page.waitForTimeout(200);
        if (await playing()) problems.push(`song-${id}: a tap on the full screen starts the music`);
        await press('leave', `song-${id} full screen`);
        await page.waitForTimeout(250);
        if (!(await it('full').isVisible().catch(() => false))) problems.push(`song-${id}: the full screen does not lead back to the song`);
      }
      await press('leave', `song-${id}`);
      await page.waitForTimeout(250);
    }
  }
  if (await press('road', 'songs')) await see('road');
  if (!(await press('home', 'road'))) problems.push('no way home from the road');
  await page.close();
  return { tag, problems, notes };
}

let base = '';
if (pictures) fs.mkdirSync(pictures, { recursive: true });
server.listen(0, async () => {
  base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const jobs = drafts.flatMap((d) => ['guitar', 'piano'].filter((i) => !only || i === only).map((i) => walk(browser, d, i).catch((e) => ({ tag: `${d} ${i}`, problems: [`the check itself stopped: ${e.message.slice(0, 300)}`], notes: [] }))));
  const results = await Promise.all(jobs);
  let bad = 0;
  for (const { tag, problems, notes } of results) {
    console.log(`\n== ${tag}, ${width}x${height}, ${look} ==`);
    for (const n of notes) console.log(`   ${n}`);
    for (const p of problems) { bad++; console.log(`!! ${p}`); }
    if (!problems.length) console.log('   no problems');
  }
  await browser.close(); server.close();
  process.exitCode = bad ? 1 : 0;
});
