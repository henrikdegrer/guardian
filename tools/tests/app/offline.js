// Without a connection: the app opens from what it stored on the device, and still plays.
module.exports = async ({ ok, newPage, site }) => {
  const { page, context, seen } = await newPage({ serviceWorkers: 'allow' });
  await page.goto(site.url);
  await page.locator('.song h2').waitFor();
  const stored = await page.evaluate(async () => {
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
  await page.reload();
  await page.locator('.song h2').waitFor({ timeout: 10000 }).catch(() => {});
  ok((await page.locator('.song h2').count()) === 1, 'With the server gone, the app still opens');
  await page.evaluate(() => document.fonts.ready);
  ok(await page.evaluate(() => document.fonts.check('16px Inter')), 'Its fonts come from the device too');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  ok(await seen('Playing · ', 8000), 'Songs play without a connection');
  await context.close();
};
