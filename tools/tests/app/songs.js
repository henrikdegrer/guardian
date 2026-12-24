// What belongs to the player: their own songs, the backup and what goes into it, deleting, starting over, and the look.
const fs = require('fs');
const { KEY, ground } = require('./kit');

const own = (id, title) => ({ id, title, meta: 'Nobody · 4/4', shelf: 'mine', beats: 4, tempo: 90, strum: 'D-DU-UDU', chords: ['G', 'C', 'D', 'G'], pick: [], tab: [], imported: true, addedAt: 1 });
const lessons = { done: { sit: { at: 1000, how: 'lesson' } }, sessions: [{ at: 2000, step: 'sit', minutes: 20, long: true }], changes: { 'A–D': [{ at: 3000, n: 22 }] }, start: 'nothing' };

module.exports = async ({ ok, newPage }) => {
  const { page, context, open, goTo, useKey, seen, layoutFaults, nameless, violations, shot } = await newPage();
  const restore = (name, content) => page.locator('.settings input[type=file]').setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(typeof content === 'string' ? content : JSON.stringify(content)) });
  const makeBackup = async () => {
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Make a backup' }).click()]);
    const text = fs.readFileSync(await download.path(), 'utf8');
    return { name: download.suggestedFilename(), text, data: JSON.parse(text) };
  };
  const kept = (key) => page.evaluate((name) => JSON.parse(localStorage.getItem(name) || 'null'), key);
  const inList = async (title) => { await goTo('songs'); const n = await page.locator('.bp-list [data-song]', { hasText: title }).count(); await goTo('settings'); return n > 0; };

  await open('settings');
  ok(await page.getByRole('button', { name: 'Make a backup' }).isDisabled(), 'Without songs and lessons there is nothing to back up');

  // --- backups of GuitAIr ---
  await restore('list.json', [own('my-1', 'The First One')]);
  ok(await seen('Added from the backup: 1 song.'), 'The oldest backups, a list of songs, still work');
  await restore('guitair-backup.json', { app: 'GuitAIr', version: 1, songs: [own('my-2', 'The Second One'), { id: 7, title: 'broken' }, null], lessons });
  ok(await seen('Added from the backup: 1 song and your place in the lessons. 2 songs could not be read and were left out.'), 'A backup with songs and lessons works too, and damaged songs are left out');
  ok(await inList('The First One') && await inList('The Second One'), 'Restoring adds and deletes nothing');
  ok((await kept('guitair.lessons')).sessions.length === 1, 'The lessons are back');
  await restore('notes.json', '{"hello": 1}');
  ok(await seen('That file is not a backup of this app.'), 'Another file is turned down');
  await restore('photo.json', 'not even JSON');
  ok(await seen('That file is not a backup of this app.'), 'So is one that is no data at all');

  // --- a backup of this app ---
  await page.evaluate(() => {
    localStorage.setItem('guitair.fingers', JSON.stringify({ A: 'A 1-2-3' }));
    localStorage.setItem('guitair.played', JSON.stringify({ 'my-1': { at: 5000, times: 3, tempo: 70 } }));
  });
  await useKey();
  await goTo('settings');
  const backup = await makeBackup();
  const today = await page.evaluate(() => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-'); });
  ok(backup.name === `musicai-backup-${today}.json`, 'The file is named after the app and the day', backup.name);
  ok(backup.data.songs.length === 2 && backup.data.lessons.sessions.length === 1 && backup.data.played['my-1'].times === 3 && backup.data.fingers.join() === 'A 1-2-3', 'It holds the songs, the lessons, how songs were left and the chosen fingerings');
  ok(!backup.text.includes(KEY), 'It does not hold the API key');
  ok(await seen('It holds 2 songs and your place in the lessons'), 'The page says what is in it');
  const faults = await layoutFaults();
  ok(faults.length === 0 && (await nameless()) === 0, 'The settings can be read and tapped', faults.join(', '));
  await shot('settings.png');

  // --- starting over and deleting ask first ---
  await page.getByRole('button', { name: 'Start the lessons over' }).click();
  await page.getByRole('button', { name: 'Keep them' }).click();
  ok((await kept('guitair.lessons')).sessions.length === 1, 'Starting over asks first');
  await page.getByRole('button', { name: 'Start the lessons over' }).click();
  await page.getByRole('button', { name: 'Start over', exact: true }).click();
  ok((await kept('guitair.lessons')).sessions.length === 0, 'Then the lessons begin again');
  await page.getByRole('button', { name: 'Delete my own songs' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  ok(await seen('Your own songs were deleted') && !(await inList('The First One')), 'All own songs can be deleted, after a second tap');

  // --- on another device ---
  const other = await newPage();
  await other.open('settings');
  await other.page.evaluate(() => localStorage.setItem('guitair.fingers', JSON.stringify({ G: 'G 1-2-3' })));
  await other.page.reload();
  await other.goTo('settings');
  await other.page.locator('.settings input[type=file]').setInputFiles({ name: backup.name, mimeType: 'application/json', buffer: Buffer.from(backup.text) });
  ok(await other.seen('Added from the backup: 2 songs and your place in the lessons.'), 'The backup can be restored on another device');
  const there = await other.page.evaluate(() => ({ fingers: JSON.parse(localStorage.getItem('guitair.fingers')), played: JSON.parse(localStorage.getItem('guitair.played')) }));
  ok(there.fingers.A === 'A 1-2-3' && there.fingers.G === 'G 1-2-3' && there.played['my-1'].tempo === 70, 'With the fingerings and how the songs were left, beside what was there');
  await other.context.close();

  // --- the look, and the name ---
  await page.getByRole('button', { name: 'Light', exact: true }).click();
  ok((await page.evaluate(() => getComputedStyle(document.body).backgroundColor)) === ground('light'), 'The light look comes with one tap');
  await page.reload();
  ok((await page.evaluate(() => document.documentElement.dataset.look)) === 'light', 'And it stays');
  const manifest = await page.evaluate(async () => (await fetch('manifest.webmanifest')).json());
  ok((await page.title()) === 'MusicAI' && manifest.name === 'MusicAI' && (await page.locator('.bp-top:visible .wordmark b').innerText()) === 'AI', 'The app is called MusicAI');
  ok((await violations()).length === 0, 'Nothing was blocked by the page’s content policy', (await violations()).join(', '));
  await context.close();
};
