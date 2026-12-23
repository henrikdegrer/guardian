// Every song of the library, beside the list and at full width: nothing overlaps and nothing sticks out.
const { library } = require('./kit');

module.exports = async ({ ok, newPage, site }) => {
  const look = async (wide) => {
    const { page, context, openSong, layoutFaults, shot } = await newPage();
    await page.goto(site.url);
    await page.locator('.song h2').waitFor();
    await page.evaluate(() => document.fonts.ready);
    if (wide) await page.getByRole('button', { name: 'Full width' }).click();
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
    if (wide) await shot('songs-wide.png');
    await context.close();
  };
  await Promise.all([look(false), look(true)]);
};
