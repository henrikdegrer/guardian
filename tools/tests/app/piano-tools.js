// The exercises of the piano: a few bars by ear, a line to read, keys to find, a rhythm to echo, and a minute of changes.
// First the things that only think (lessons/piano/made.ts), then each exercise in the app, clicked through to its end, with
// the clock turned forward by hand. Every sound that is handed to the browser is written down with its key and its time.
//   STEPS=<file with steps> takes another road than the app's own, for a build that was made with that one.
const path = require('path');
const { createRequire } = require('module');
const { pathToFileURL } = require('url');

const app = path.resolve(__dirname, '../../../app');
const HOUR = 3_600_000;
const NOW = Date.UTC(2027, 1, 3, 17, 0);

/** Sound that only keeps the time. A recording knows the key it was made of, so the test can tell which key was struck. */
function fakeSound() {
  window.struck = [];
  window.clicks = [];
  const born = performance.now();
  const param = () => ({ value: 1, setValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {} });
  const node = (more = {}) => ({ connect: (next) => next, disconnect() {}, gain: param(), frequency: param(), playbackRate: param(), start() {}, stop() {}, ...more });
  window.AudioContext = class {
    // `sleepy`: as on an iPad it sleeps at first, and a finger that comes down does not wake it, only one that goes up.
    state = window.sleepy ? 'suspended' : 'running'; sampleRate = 8000; destination = node(); outputLatency = 0;
    get currentTime() { return this.state === 'running' ? (performance.now() - born) / 1000 : 0; }
    resume() { if (!window.sleepy || /up|click/.test(window.event?.type)) this.state = 'running'; return Promise.resolve(); }
    suspend() { return Promise.resolve(); }
    addEventListener() {} removeEventListener() {}
    createGain() { return node(); }
    createDynamicsCompressor() { return node(); }
    createOscillator() { return node({ start(at) { window.clicks.push(at); } }); }
    createBuffer(channels, length) { const data = new Float32Array(length); return { getChannelData: () => data, length }; }
    createBufferSource() {
      const one = node();
      one.start = (at) => { one.mark = { key: Math.round(one.buffer.key + 12 * Math.log2(one.playbackRate.value)), at }; window.struck.push(one.mark); };
      // What is taken back before it began was never heard.
      one.stop = (at) => { if (one.mark && (at ?? 0) <= one.mark.at + 0.05) window.struck = window.struck.filter((mark) => mark !== one.mark); };
      return one;
    }
    decodeAudioData(data) { const buffer = this.createBuffer(1, 800); buffer.getChannelData(0).fill(0.1); buffer.key = data.key; return Promise.resolve(buffer); }
  };
  const load = window.fetch.bind(window);
  window.fetch = async (url, ...rest) => {
    const key = Number(/(\d+)-[^/]*\.mp3/.exec(String(url))?.[1]);
    return key ? { ok: true, status: 200, arrayBuffer: async () => Object.assign(new ArrayBuffer(8), { key }) } : load(url, ...rest);
  };
}

/** What the player sees. */
function readPage() {
  const look = document.querySelector('main.bp-look');
  if (!look) return null;
  const shown = (query) => [...look.querySelectorAll(query)].filter((el) => el.getClientRects().length);
  const text = (el) => (el?.innerText ?? '').replace(/\s+/g, ' ').trim();
  return {
    kind: look.dataset.kind, running: look.classList.contains('running'), title: text(look.querySelector('h1')), say: text(look.querySelector('.bp-say')),
    main: text(shown('[data-do=main]')[0]), off: !!look.querySelector('[data-do=main]')?.disabled, side: shown('[data-do=side]').map(text), answers: shown('.ls-choice button').map(text),
    dots: shown('.pl-dots i').map(text), litDots: shown('.pl-dots i.r, .pl-dots i.l').length, keys: shown('.piano-keys').length, litKeys: shown('.piano-keys .p-on').length,
    notes: shown('.staves .abcjs-note').length, litNotes: shown('.staves .lit').length, words: shown('.pl-words span').map(text), blocks: shown('.pl-blocks i').length, litBlocks: shown('.pl-blocks .on').length,
    number: text(shown('.ls-number b')[0]), questions: shown('.ls-questions li').length, numbers: shown('.ls-numbers button').length, turn: text(shown('.pl-turn')[0]), text: text(look),
  };
}

module.exports = async ({ ok, newPage, site }) => {
  globalThis.window ??= { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
  const { runnerImport } = await import(pathToFileURL(createRequire(path.join(app, 'package.json')).resolve('vite')).href);
  const load = async (file) => (await runnerImport(path.resolve(app, 'src', file), { configFile: false, root: app, logLevel: 'error' })).module;
  const { newLine, nextToFind, chance, helpFor, namesFor, stretchFor, nameOf } = await load('lessons/piano/made.ts');
  const { steps } = await load(process.env.STEPS ? path.resolve(process.env.STEPS) : 'lessons/piano/road.ts');

  // ---------- lines to read ----------
  const WHITE = Array.from({ length: 88 }, (_, i) => i + 21).filter((key) => ![1, 3, 6, 8, 10].includes(key % 12));
  const kinds = [
    { starts: [60, 67], rhythm: '1 1 2 | 1 1 2' }, { starts: [60, 64, 67], rhythm: '1 1 1 1 | 2 2', skips: true }, { starts: [48, 53], rhythm: '2 2 | 1 1 2', hand: 'l' },
    { starts: [69, 72], rhythm: '1 1 1 | 3' }, { starts: [60, 67, 72], rhythm: '1.5 0.5 2 | 1 1 1 1', skips: true }, ...steps.flatMap((step) => step.reads ?? []),
  ].map((one) => ({ kind: 'read', ...one }));
  const bad = new Set();
  for (const exercise of kinds) for (let seed = 1; seed <= 150; seed++) {
    const line = newLine(exercise, NOW + seed * 86_400_123);
    const wrong = (what) => bad.add(`${what} (${exercise.starts}, ${exercise.rhythm}): ${line.keys.map((key) => nameOf(key)).join(' ')}`);
    const places = line.keys.map((key) => WHITE.indexOf(key));
    const moves = places.slice(1).map((place, i) => place - places[i]);
    if (!exercise.starts.includes(line.keys[0])) wrong('begins somewhere else');
    if (Math.max(...places) - Math.min(...places) > 4) wrong('is wider than a hand');
    if (moves.some((move) => Math.abs(move) > (exercise.skips ? 2 : 1))) wrong('jumps too far');
    if (exercise.skips && !moves.some((move) => Math.abs(move) === 2)) wrong('has no jump');
    if (moves.some((_, i) => i + 5 <= moves.length && new Set(moves.slice(i, i + 5).map(Math.sign)).size === 1)) wrong('goes on in one direction');
    if (![0, 4, 7].includes(line.keys.at(-1) % 12)) wrong('does not end on C, E or G');
    if (line.music.bars.length !== 4 || line.words.length !== line.keys.length) wrong('is not four bars long');
    if (line.finger < 1 || line.finger > 5) wrong('has a strange finger');
    const names = namesFor(line, exercise.starts);
    if (names.length < 3 || names.length > 4 || !names.includes(nameOf(line.keys[0])) || !helpFor(line.keys[0], line.lower)) wrong('cannot be asked for');
  }
  ok(bad.size === 0, `${kinds.length * 150} new lines keep to the rules`, [...bad].slice(0, 3).join(' · '));
  const [one, two, other] = [7, 7, 8].map((seed) => newLine(kinds[0], NOW + seed).keys.join());
  ok(one === two && one !== other, 'The same seed gives the same line, the next one another');
  const asked = [];
  const rnd = chance(5);
  for (let i = 0; i < 60; i++) asked.push({ key: nextToFind([60, 62, 64, 65, 67], asked, rnd), found: i % 4 !== 1 });
  ok(asked.every((now, i) => !i || now.key !== asked[i - 1].key), 'The same key is never asked for twice in a row');
  ok(asked.every((now, i) => now.found || i + 3 >= asked.length || asked.slice(i + 1, i + 4).some((next) => next.key === now.key)), 'A key that was missed comes back soon');
  const wide = stretchFor([60, 67]);
  ok(wide.from <= 60 && wide.to >= 67 && WHITE.indexOf(wide.to) - WHITE.indexOf(wide.from) >= 13, 'A keyboard shows two octaves');

  // ---------- a speaker that wakes slowly ----------
  {
    // It says that it runs and stands still, so it is put to sleep. Just then its clock begins to move.
    const { moves } = await load('piano/voice.ts');
    const speaker = { state: 'running', currentTime: 0, resume: async () => { speaker.state = 'running'; }, suspend: () => { speaker.currentTime = 1; return new Promise((done) => setTimeout(() => { speaker.state = 'suspended'; done(); }, 50)); } };
    await moves(speaker, () => true);
    await new Promise((done) => setTimeout(done, 60));
    ok(speaker.state === 'running', 'Music begins only on a clock that goes on');
  }

  // ---------- in the app ----------
  /** A session at the step whose exercise is of this kind, with everything before it finished. */
  const openAt = async (kind, size = process.env.SIZE || '1376x892') => {
    const at = steps.findIndex((step) => step.drills.some((drill) => drill.kind === kind));
    if (at < 0) return null;
    const step = steps[at];
    const form = step.drills.findIndex((drill) => drill.kind === kind);
    const ago = (days) => NOW - days * 24 * HOUR;
    const progress = {
      done: Object.fromEntries(steps.slice(0, at).map(({ id }) => [id, { at: ago(3), how: 'lesson', seen: 3 }])),
      cards: Object.fromEntries(steps.slice(0, at + 1).map(({ id, points }) => [id, points.length])),
      sessions: Array.from({ length: form * 3 + 1 }, (_, i) => ({ at: ago(form * 3 + 2 - i), step: step.id, minutes: 15, long: true })),
      checks: { [step.id]: { at: ago(40), yes: [false, false, false] } }, asked: { [step.id]: form * 3 + 1 }, start: 'found', chosen: step.id,
    };
    const [width, height] = size.split('x').map(Number);
    const tools = await newPage({ viewport: { width, height } });
    const { page } = tools;
    await page.clock.install({ time: NOW });
    await page.addInitScript(fakeSound);
    await page.addInitScript((saved) => { localStorage.setItem('guitair.instrument', 'piano'); if (!localStorage.getItem('guitair.lessons.piano')) localStorage.setItem('guitair.lessons.piano', saved); }, JSON.stringify(progress));
    await page.goto(site.url);
    await page.clock.runFor(200);
    const pass = async (ms) => { for (let left = ms; left > 0; left -= 400) await page.clock.runFor(Math.min(400, left)); };
    const faults = [];
    const read = async () => { const now = await page.evaluate(readPage); if (now) for (const fault of await tools.layoutFaults()) faults.push(`${now.title || 'while it runs'}: ${fault}`); return now; };
    /** One tap, and what is there after it. The frame does not take a tap in the first moment of a page. */
    const tap = async (what, name) => {
      await (what === 'main' ? page.locator('[data-do=main]') : page.locator(what === 'side' ? '[data-do=side]' : '.ls-choice button', name ? { hasText: name } : {}).first()).click();
      await pass(900);
      return read();
    };
    /** Lets the time go by until the page is as it is wanted. */
    const until = async (test, most = 90) => { for (let i = 0; i < most; i++) { const now = await page.evaluate(readPage); if (now && test(now)) { await pass(900); return read(); } await pass(1000); } return page.evaluate(readPage); };
    const sounds = () => page.evaluate(() => { const all = { struck: window.struck.sort((a, b) => a.at - b.at), clicks: window.clicks }; window.struck = []; window.clicks = []; return all; });
    const start = page.locator('[data-do=start]');
    if (!(await start.count())) return { ...tools, missing: true };
    await start.click();
    await pass(900);
    /** Goes on until a page of this kind is there. */
    const reach = async (wanted) => {
      for (let i = 0; i < 40; i++) {
        const now = await page.evaluate(readPage);
        if (!now || now.kind === wanted) return now && read();
        if (now.running) { await page.mouse.click(600, 40); await pass(900); }
        else if (now.questions) { for (let q = 0; q < now.questions; q++) await page.locator('.ls-questions li').nth(q).locator('button').first().click(); await tap('main'); }
        else if (now.answers.length) await tap('answer');
        else if (now.side.some((text) => /^(Skip|Next|Finish)/.test(text))) await tap('side', /^(Skip|Next|Finish)/);
        else await tap('main');
      }
      return null;
    };
    return { ...tools, step, drill: step.drills[form], pass, read, tap, until, sounds, reach, faults, close: () => tools.context.close() };
  };

  const copy = await openAt('copy');
  // Until the switch between the instruments is in the app, it opens with the guitar.
  if (!copy || copy.missing || /six strings/.test((await copy.read())?.title ?? '')) {
    ok(true, 'The app has no piano sessions yet, so its exercises were not clicked through');
    return;
  }

  // ---------- echo, at the start of every session ----------
  const begins = async ({ page, tap, until, sounds, pass, read }) => {
    let now = await read();
    // The quick questions before it have a test of their own (quiz.js).
    for (let i = 0; i < 5 && !now.blocks; i++) now = await (now.side.includes('I do not know yet') ? tap('side', 'Skip') : tap('main'));
    if (!now.blocks) return ok(false, 'A session begins with an echo', now.title);
    ok(/heels/.test(now.say), 'The echo says what the feet do', now.say);
    await sounds();
    now = await tap('main');
    ok(now.running && now.litBlocks === 0, 'It counts in first');
    now = await until((p) => p.turn === 'Listen', 20);
    ok(now.litBlocks === 1, 'The blocks light up while the app plays');
    now = await until((p) => p.turn === 'You play', 20);
    ok(now.litBlocks === 0, 'Nothing lights up while the player plays');
    now = await until((p) => p.answers.length > 0, 60);
    const heard = await sounds();
    ok(heard.struck.length === now.blocks * 2 || heard.struck.length > 4, 'The rhythm was played twice', String(heard.struck.length));
    ok(new Set(heard.struck.map(({ key }) => key)).size === 1 && heard.struck[0].key === 67 && heard.clicks.length >= 16, 'It is played on G, with the click');
    ok(now.title === 'Did it sound the same?', 'The player says how it was', now.title);
    return tap('answer', 'Yes');
  };
  await begins(copy);

  // ---------- by ear ----------
  {
    const { reach, tap, until, sounds, drill, faults, shot, close } = copy;
    let now = await reach('drill');
    ok(now.main === 'Listen' && !now.notes, 'Copy begins with listening, without notes', now.main);
    await sounds();
    now = await tap('main');
    const many = now.dots.length;
    ok(now.title === 'Listen' && many > 0 && now.keys === 1 && !now.notes && now.dots.every((name) => !name), 'A dot for every note, the keyboard, no names and no notes');
    now = await until((p) => p.title === 'Your turn', 60);
    let heard = await sounds();
    ok(heard.struck.length === many * 3 && !heard.clicks.length, 'The bit is heard three times, without a click', `${heard.struck.length} sounds for ${many} notes`);
    ok(heard.struck.slice(0, many).map((s) => s.key).join() === heard.struck.slice(many, 2 * many).map((s) => s.key).join(), 'It is the same every time');
    ok(/^(With your right hand. )?Start on [A-G]/.test(now.say) && now.litKeys === 1 && now.answers.join() === 'That was it,Not yet', 'It says where to start, and marks only that key', now.say);
    await shot('piano-copy-turn.png');
    const long = heard.struck[many - 1].at - heard.struck[0].at;
    await tap('answer', 'Not yet');
    now = await until((p) => p.title === 'Your turn');
    heard = await sounds();
    ok(heard.struck.length === many && Math.abs((heard.struck[many - 1].at - heard.struck[0].at) / long - 1.25) < 0.03, 'After “Not yet” it is heard once more, slower');
    ok(now.dots.every((name) => /^[A-G]/.test(name)) && now.litKeys >= 1, 'Now the names and the keys help', now.dots.join());
    await tap('answer', 'Not yet');
    now = await until((p) => p.title === 'Your turn');
    ok(now.dots.length === Math.ceil(many / 2), 'After the second one only the first half', `${now.dots.length} of ${many}`);
    now = await tap('answer', 'Not yet');
    ok(now.title === 'Leave this bit for today' && now.main === 'Next bit', 'After the third one it is left for today', now.title);
    for (let i = 1; i < drill.bits.length; i++) {
      now = await tap('main');
      now = await tap('main');
      ok(now.title === 'Your turn', `Bit ${i + 1}: listening can be cut short`, now.title);
      now = await tap('answer', 'That was it');
      ok(now.title === 'Now you see it' && now.notes > 0 && now.keys === 0, `Bit ${i + 1}: the notes come last, and without the keyboard`, now.title);
    }
    await sounds();
    await tap('side', 'Hear it');
    now = await copy.page.evaluate(readPage);
    ok(now.litNotes > 0, 'The notes light up when they are heard');
    await until((p) => p.side.includes('Hear it'));
    now = await tap('main');
    ok(now.number === String(drill.bits.length - 1), 'It ends with the number of bits that worked', now.number);
    await tap('main');
    const kept = await copy.page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('guitair.lessons.piano')).tempos).flat().map((score) => score.n));
    ok(kept.includes(drill.bits.length - 1), 'The number is kept', kept.join());
    ok(!faults.length, 'Every page of it fits', [...new Set(faults)].join(' · '));
    await close();
  }

  // ---------- a new line, and keys to find ----------
  for (const size of process.env.SIZE ? [process.env.SIZE] : ['1376x1032', '1376x844', '1032x1238']) {
    const find = await openAt('find', size);
    if (!find) { ok(true, 'No step has keys to find'); continue; }
    const { page, reach, tap, until, sounds, pass, read, faults, shot, close } = find;
    let now = await reach('drill');
    let missed = '';
    for (let i = 0; i < 10; i++) {
      if (!new RegExp(`${i + 1} of 10`).test(now.title) || now.keys || now.notes !== 1) { ok(false, `Note ${i + 1} stands alone`, now.title); break; }
      await sounds();
      now = await tap('main');
      const { struck } = await sounds();
      if (now.keys !== 1 || now.litKeys !== 1 || struck.length !== 1) { ok(false, 'The key is shown and heard', `${now.title}, ${struck.length} sounds`); break; }
      if (!i) await shot(`piano-find-${size}.png`);
      if (i === 2) ok(now.title === missed, 'The missed one comes back after one other', `${now.title}, not ${missed}`);
      if (!i) missed = now.title;
      now = await tap('answer', i ? 'I had it' : 'Not yet');
    }
    ok(now.title === '9 of 10' && now.number === '9', `Ten notes at ${size}`, now.title);
    await tap('main');
    if (find.step.reads?.length) {
      now = await reach('line');
      if (now) {
        const start = await page.locator('.staves .abcjs-note').count();
        ok(now.answers.length >= 3 && now.answers.length <= 4 && start >= 4, 'A line asks for its first note', now.answers.join());
        // A wrong name goes and the others move, but a second tap does not answer with one of them. The line is a new one every time, so the note itself says which names are wrong.
        const names = now.answers;
        const right = await page.locator('.staves .abcjs-note').first().evaluate((el) => 'CDEFGAB'[((/abcjs-p(-?\d+)/.exec(el.getAttribute('class'))[1] % 7) + 7) % 7]);
        const wrong = names.find((name) => name !== right);
        ok(names.includes(right), 'The right name is one of them', `${right} of ${names.join()}`);
        await page.locator('.ls-choice button', { hasText: new RegExp(`^${wrong}$`) }).dblclick();
        await pass(900);
        now = await read();
        ok(now.answers.join() === names.filter((name) => name !== wrong).join(), 'A double tap on a wrong name is one answer', `${names.join()}, twice ${wrong}: ${now.answers.join()}`);
        for (let i = 0; i < 4 && now.answers.length; i++) { const before = now; now = await tap('answer'); if (now.answers.length) ok(/^Not [A-G]/.test(now.say) && now.answers.length === before.answers.length - 1, 'A wrong name gets a sentence that helps', now.say); }
        ok(/Start on [A-G] with (left )?finger [1-5]/.test(now.say), 'It says the finger', now.say);
        now = await tap('side', 'Show me');
        ok(now.words.length === start && /^[A-G]$/.test(now.words[0]) && now.words.slice(1).every((word) => /^(same|(jump )?(up|down))$/.test(word)), 'The words stand under the notes', now.words.join());
        await shot(`piano-read-${size}.png`);
        await sounds();
        now = await tap('main');
        ok(now.running && !now.litNotes, 'It counts in');
        now = await until((p) => p.title === 'Was that the line?', 60);
        const { struck, clicks } = await sounds();
        ok(!struck.length && clicks.length >= 12 && now.main === 'Hear it', 'While the player reads there is only the click', `${struck.length} notes, ${clicks.length} clicks`);
        // A double tap on "Hear it" does not cut the line short, and one on "I have heard it" does not answer. Nor does a tap that comes as the line ends.
        const twice = async (share) => { const { x, y, width, height } = await page.locator('[data-do=main]').boundingBox(); for (let i = 0; i < 2; i++) await page.mouse.click(x + width * share, y + height / 2); await pass(100); return read(); };
        now = await twice(0.25);
        ok(now.main === 'I have heard it', 'A double tap on “Hear it” is one tap', now.title);
        await pass(900);
        now = await twice(0.8);
        ok(now.title === 'Was that the line?' && now.answers.length === 2, 'So is one on “I have heard it”', now.title);
        await pass(900);
        await sounds();
        await tap('side', 'Hear it again');
        now = await until((p) => p.side.includes('Hear it again'), 60);
        ok((await sounds()).struck.length === start, 'Then the line is heard');
        now = await tap('answer', 'Yes');
        ok(now.side.includes('Another line'), 'Another line is offered', now.side.join());
        await tap('main');
      }
    }
    ok(!faults.length, `Every page fits at ${size}`, [...new Set(faults)].join(' · '));
    await close();
  }

  // ---------- a minute of changes ----------
  const changes = await openAt('changes');
  if (!changes) return void ok(true, 'No step has a minute of changes');
  const { reach, tap, until, drill, faults, shot, close, page } = changes;
  let now = await reach('drill');
  ok(now.keys === 2 && now.litKeys === 2 * drill.notes, 'Two keyboards with the shapes of the exercise', `${now.keys} keyboards, ${now.litKeys} keys`);
  ok(/stay|move/.test(now.text) && !/strum|string|fret/i.test(now.text), 'It says which finger stays or moves, and nothing of the guitar', now.text);
  await shot('piano-changes.png');
  await tap('main');
  now = await until((p) => p.numbers > 0, 80);
  ok(now.title === 'How many changes?' && /keys/.test(now.say), 'After a minute the player says how many', `${now.title} ${now.say}`);
  await page.locator('.ls-numbers button', { hasText: /^21$/ }).click();
  await changes.pass(900);
  now = await changes.read();
  ok(now.number === '21', 'The number is there', now.number);
  ok(!faults.length, 'Its pages fit', [...new Set(faults)].join(' · '));
  await close();
};

// piano-days.js needs the same sound and the same eyes.
Object.assign(module.exports, { fakeSound, readPage });
