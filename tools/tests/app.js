// Checks the built app in Chromium. Claude is simulated: no request leaves this machine and no API key is needed.
// Build first (cd app && npm run build), then run from the repo root:
//   node tools/tests/app.js                   every part, side by side
//   node tools/tests/app.js camera import     only these parts (last: the last page of a session and the sessions of a week; read: a step read on the Road;
//                                             sofar: the player's own numbers over the weeks; full: the full screen with the fingers)
// It tests docs/app. APP=/some/folder tests a build in another folder, before it is published.
// OLD=/some/folder with an earlier build lets the part "offline" try the update from that one.
// To keep screenshots for a look:  SHOTS=/some/folder node tools/tests/app.js   (add SHOTS_SCALE=2 for sharp ones)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { openPart } = require('./app/kit');

const all = fs.readdirSync(path.join(__dirname, 'app')).filter((file) => file.endsWith('.js') && file !== 'kit.js').map((file) => file.slice(0, -3));
const wanted = process.argv.slice(2);
const unknown = wanted.filter((name) => !all.includes(name));
if (unknown.length) {
  console.error(`There is no part called ${unknown.join(', ')}. The parts are: ${all.join(', ')}.`);
  process.exit(1);
}

(async () => {
  const browser = await chromium.launch();
  const failed = [];
  await Promise.all((wanted.length ? wanted : all).map(async (name) => {
    const started = Date.now();
    const part = await openPart(browser);
    try {
      await require(`./app/${name}`)(part);
    } catch (error) {
      part.ok(false, 'The part runs to its end', error.stack || String(error));
    }
    await part.close();
    // Each part is printed in one piece, so the parts do not run through each other.
    console.log(`\n--- ${name}: ${part.count()} checks, ${Math.round((Date.now() - started) / 1000)} s ---\n${part.lines.join('\n')}`);
    failed.push(...part.problems.map((problem) => `${name}: ${problem}`));
  }));
  await browser.close();
  console.log(failed.length ? `\nPROBLEMS:\n${failed.join('\n')}` : '\nno problems');
  process.exit(failed.length ? 1 : 0);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
